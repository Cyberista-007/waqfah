'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  onSnapshot,
  getDocs,
  DocumentData,
  FirestoreError,
  QuerySnapshot,
  collection,
  collectionGroup,
  query,
  orderBy,
  limit,
  where,
  QueryConstraint,
} from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';
import { useFirestore } from '../provider';

export type WithId<T> = T & { id: string };

export interface UseCollectionResult<T> {
  data: WithId<T>[] | null;
  isLoading: boolean;
  error: FirestoreError | Error | null;
}

export interface CollectionOptions {
  orderBy?: [string, 'asc' | 'desc'];
  limit?: number;
  where?: [
    string,
    '==' | '!=' | '<' | '<=' | '>' | '>=' | 'in' | 'not-in' | 'array-contains' | 'array-contains-any',
    any
  ];
  silent?: boolean;
  /** Read once via getDocs instead of keeping a live WebSocket/snapshot listener */
  once?: boolean;
}

const MAX_CACHE_ENTRIES = 80;
const STALE_TIME_MS = 2 * 60 * 1000; // 2 minutes fresh window for `once` queries
const collectionCache = new Map<string, { data: any[]; timestamp: number }>();
const inFlightOnceQueries = new Map<string, Promise<any[]>>();

type CollectionSubscriber = {
  onData: (results: any[]) => void;
  onError: (err: FirestoreError) => void;
};

const activeCollectionListeners = new Map<
  string,
  {
    subscribers: Set<CollectionSubscriber>;
    unsubscribe: () => void;
  }
>();

function writeCollectionCache(key: string, data: any[]) {
  if (collectionCache.size >= MAX_CACHE_ENTRIES && !collectionCache.has(key)) {
    const oldestKey = collectionCache.keys().next().value;
    if (oldestKey) collectionCache.delete(oldestKey);
  }
  collectionCache.set(key, { data, timestamp: Date.now() });
}

/**
 * React hook to subscribe to a Firestore collection or query.
 * Includes an in-memory cache, in-flight `once` deduplication, and shared `onSnapshot`
 * listener multiplexing so multiple consumers (e.g., FavoriteButton) share a single listener.
 */
export function useCollection<T = any>(
  path: string | null,
  options?: CollectionOptions
): UseCollectionResult<T> {
  type ResultItemType = WithId<T>;
  type StateDataType = ResultItemType[] | null;

  const firestore = useFirestore();
  const memoizedOptionsJSON = useMemo(() => JSON.stringify(options), [options]);
  const cacheKey = path ? `${path}::${memoizedOptionsJSON || ''}` : null;

  const [data, setData] = useState<StateDataType>(() => {
    if (!cacheKey) return null;
    return (collectionCache.get(cacheKey)?.data as StateDataType) ?? null;
  });
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    if (!cacheKey) return false;
    return !collectionCache.has(cacheKey);
  });
  const [error, setError] = useState<FirestoreError | Error | null>(null);

  useEffect(() => {
    if (!path || !firestore || !cacheKey) {
      if (!path) {
        setData(null);
        setIsLoading(false);
        setError(null);
      }
      return;
    }

    const cached = collectionCache.get(cacheKey);
    if (cached) {
      setData(cached.data as StateDataType);
      setIsLoading(false);
    } else {
      setIsLoading(true);
    }
    setError(null);

    const constraints: QueryConstraint[] = [];
    if (options?.orderBy) {
      constraints.push(orderBy(...options.orderBy));
    }
    if (options?.where) {
      if (options.where[2] === undefined) {
        setData(null);
        setIsLoading(true);
        setError(null);
        return;
      }
      constraints.push(where(...options.where));
    }
    if (options?.limit) {
      constraints.push(limit(options.limit));
    }

    const isCollectionGroup = path === 'playlists';
    let isMounted = true;

    try {
      const ref = isCollectionGroup ? collectionGroup(firestore, path) : collection(firestore, path);
      const q = query(ref, ...constraints);

      if (options?.once) {
        if (cached && Date.now() - cached.timestamp < STALE_TIME_MS) {
          return;
        }

        let pending = inFlightOnceQueries.get(cacheKey);
        if (!pending) {
          pending = getDocs(q)
            .then((snapshot: QuerySnapshot<DocumentData>) => {
              const results: ResultItemType[] = snapshot.docs.map((d) => ({ ...(d.data() as T), id: d.id }));
              writeCollectionCache(cacheKey, results);
              return results;
            })
            .finally(() => {
              inFlightOnceQueries.delete(cacheKey);
            });
          inFlightOnceQueries.set(cacheKey, pending);
        }

        pending
          .then((results) => {
            if (!isMounted) return;
            setData(results as StateDataType);
            setError(null);
            setIsLoading(false);
          })
          .catch((err: FirestoreError) => {
            if (!isMounted) return;
            const contextualError = err.message.includes('requires an index')
              ? err
              : new FirestorePermissionError({ operation: 'list', path });
            if (!options?.silent) {
              console.warn(`Firestore useCollection(once) warning at [${path}]:`, err.message);
            }
            setError(contextualError);
            setIsLoading(false);
          });

        return () => {
          isMounted = false;
        };
      }

      const subscriber: CollectionSubscriber = {
        onData: (results) => {
          if (!isMounted) return;
          setData(results as StateDataType);
          setError(null);
          setIsLoading(false);
        },
        onError: (err: FirestoreError) => {
          if (!isMounted) return;
          const contextualError = err.message.includes('requires an index')
            ? err
            : new FirestorePermissionError({ operation: 'list', path });

          if (!options?.silent) {
            console.warn(`Firestore useCollection warning at [${path}]:`, err.message);
          }
          setError(contextualError);
          if (!cached) setData(null);
          setIsLoading(false);
          if (!options?.silent && contextualError instanceof FirestorePermissionError) {
            errorEmitter.emit('permission-error', contextualError);
          }
        },
      };

      let entry = activeCollectionListeners.get(cacheKey);
      if (!entry) {
        const subscribers = new Set<CollectionSubscriber>([subscriber]);
        const unsubscribe = onSnapshot(
          q,
          (snapshot: QuerySnapshot<DocumentData>) => {
            const results: ResultItemType[] = snapshot.docs.map((d) => ({ ...(d.data() as T), id: d.id }));
            writeCollectionCache(cacheKey, results);
            subscribers.forEach((sub) => sub.onData(results));
          },
          (err: FirestoreError) => {
            subscribers.forEach((sub) => sub.onError(err));
          }
        );
        entry = { subscribers, unsubscribe };
        activeCollectionListeners.set(cacheKey, entry);
      } else {
        entry.subscribers.add(subscriber);
      }

      return () => {
        isMounted = false;
        const currentEntry = activeCollectionListeners.get(cacheKey);
        if (currentEntry) {
          currentEntry.subscribers.delete(subscriber);
          if (currentEntry.subscribers.size === 0) {
            activeCollectionListeners.delete(cacheKey);
            try {
              currentEntry.unsubscribe();
            } catch {
              // ignore
            }
          }
        }
      };
    } catch (err: any) {
      console.error(`Firestore initial subscription error at [${path}]:`, err.message);
      setError(err);
      setIsLoading(false);
    }

    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firestore, path, cacheKey]);

  return { data, isLoading, error };
}
