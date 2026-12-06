'use client';

import { useState, useEffect } from 'react';
import {
  DocumentReference,
  onSnapshot,
  getDoc,
  DocumentData,
  FirestoreError,
  DocumentSnapshot,
  doc,
} from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';
import { useFirestore } from '../provider';

type WithId<T> = T & { id: string };

export interface UseDocResult<T> {
  data: WithId<T> | null;
  isLoading: boolean;
  error: FirestoreError | Error | null;
}

export interface DocOptions {
  /** Read once via getDoc (with in-memory cache) instead of keeping a live snapshot listener */
  once?: boolean;
  silent?: boolean;
}

const MAX_DOC_CACHE = 120;
const STALE_TIME_MS = 2 * 60 * 1000;
const docCache = new Map<string, { data: any; timestamp: number }>();
const inFlightDocReads = new Map<string, Promise<any>>();

type DocSubscriber = {
  onData: (data: any) => void;
  onError: (err: FirestoreError) => void;
};

const activeDocListeners = new Map<
  string,
  {
    subscribers: Set<DocSubscriber>;
    unsubscribe: () => void;
  }
>();

function writeDocCache(key: string, data: any) {
  if (docCache.size >= MAX_DOC_CACHE && !docCache.has(key)) {
    const oldest = docCache.keys().next().value;
    if (oldest) docCache.delete(oldest);
  }
  docCache.set(key, { data, timestamp: Date.now() });
}

function getCacheKey(
  pathOrRef: string | DocumentReference<DocumentData> | null | undefined
): string | null {
  if (!pathOrRef) return null;
  return typeof pathOrRef === 'string' ? pathOrRef : pathOrRef.path;
}

function normalizeDocSnapshot<T>(
  snapshot: DocumentSnapshot<DocumentData>,
  path: string
): WithId<T> | null {
  if (!snapshot.exists()) return null;
  const docData = { ...(snapshot.data() as T), id: snapshot.id } as any;
  if (path.startsWith('users/') && docData.role === 'admin' && !docData.donationTier) {
    docData.donationTier = 'gold';
  }
  return docData as WithId<T>;
}

/**
 * React hook to subscribe to or read a single Firestore document,
 * with instant memory cache hydration and shared listener deduplication.
 */
export function useDoc<T = any>(
  pathOrRef: string | DocumentReference<DocumentData> | null | undefined,
  options?: DocOptions
): UseDocResult<T> {
  type StateDataType = WithId<T> | null;

  const firestore = useFirestore();
  const cacheKey = getCacheKey(pathOrRef);
  const once = options?.once === true;
  const silent = options?.silent === true;

  const [data, setData] = useState<StateDataType>(() => {
    if (!cacheKey) return null;
    const hit = docCache.get(cacheKey);
    return hit ? (hit.data as StateDataType) : null;
  });
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    if (!cacheKey) return false;
    return !docCache.has(cacheKey);
  });
  const [error, setError] = useState<FirestoreError | Error | null>(null);

  useEffect(() => {
    if (!pathOrRef || !firestore || !cacheKey) {
      if (!pathOrRef) {
        setData(null);
        setIsLoading(false);
        setError(null);
      }
      return;
    }

    const cached = docCache.get(cacheKey);
    if (cached) {
      setData(cached.data as StateDataType);
      setIsLoading(false);
    } else {
      setIsLoading(true);
    }
    setError(null);

    let docRef: DocumentReference<DocumentData>;
    try {
      docRef = typeof pathOrRef === 'string' ? doc(firestore, pathOrRef) : pathOrRef;
    } catch (e: any) {
      setError(e);
      setIsLoading(false);
      return;
    }

    let isMounted = true;

    if (once) {
      if (cached && Date.now() - cached.timestamp < STALE_TIME_MS) {
        return;
      }

      let pending = inFlightDocReads.get(cacheKey);
      if (!pending) {
        pending = getDoc(docRef)
          .then((snapshot) => {
            const docData = normalizeDocSnapshot<T>(snapshot, docRef.path);
            writeDocCache(cacheKey, docData);
            return docData;
          })
          .finally(() => {
            inFlightDocReads.delete(cacheKey);
          });
        inFlightDocReads.set(cacheKey, pending);
      }

      pending
        .then((docData) => {
          if (!isMounted) return;
          setData(docData as StateDataType);
          setError(null);
          setIsLoading(false);
        })
        .catch((err: FirestoreError) => {
          if (!isMounted) return;
          const contextualError = new FirestorePermissionError({
            operation: 'get',
            path: docRef.path,
          });
          if (!silent) {
            console.error(`Firestore useDoc(once) error at [${docRef.path}]:`, err.message);
          }
          setError(contextualError);
          if (!cached) setData(null);
          setIsLoading(false);
        });

      return () => {
        isMounted = false;
      };
    }

    const subscriber: DocSubscriber = {
      onData: (docData) => {
        if (!isMounted) return;
        setData(docData as StateDataType);
        setError(null);
        setIsLoading(false);
      },
      onError: (err: FirestoreError) => {
        if (!isMounted) return;
        const contextualError = new FirestorePermissionError({
          operation: 'get',
          path: docRef.path,
        });
        if (!silent) {
          console.error(`Firestore useDoc error at [${docRef.path}]:`, err.message);
          errorEmitter.emit('permission-error', contextualError);
        }
        setError(contextualError);
        if (!cached) setData(null);
        setIsLoading(false);
      },
    };

    let entry = activeDocListeners.get(cacheKey);
    if (!entry) {
      const subscribers = new Set<DocSubscriber>([subscriber]);
      const unsubscribe = onSnapshot(
        docRef,
        (snapshot: DocumentSnapshot<DocumentData>) => {
          const docData = normalizeDocSnapshot<T>(snapshot, docRef.path);
          writeDocCache(cacheKey, docData);
          subscribers.forEach((sub) => sub.onData(docData));
        },
        (err: FirestoreError) => {
          subscribers.forEach((sub) => sub.onError(err));
        }
      );
      entry = { subscribers, unsubscribe };
      activeDocListeners.set(cacheKey, entry);
    } else {
      entry.subscribers.add(subscriber);
    }

    return () => {
      isMounted = false;
      const currentEntry = activeDocListeners.get(cacheKey);
      if (currentEntry) {
        currentEntry.subscribers.delete(subscriber);
        if (currentEntry.subscribers.size === 0) {
          activeDocListeners.delete(cacheKey);
          const toUnsub = currentEntry.unsubscribe;
          setTimeout(() => {
            try {
              toUnsub();
            } catch {
              // ignore
            }
          }, 0);
        }
      }
    };
  }, [firestore, pathOrRef, cacheKey, once, silent]);

  return { data, isLoading, error };
}
