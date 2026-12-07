'use client';

import { useEffect, useRef } from 'react';
import { doc } from 'firebase/firestore';
import {
  useAuth,
  useDoc,
  useFirestore,
  useMemoFirebase,
  useUser,
} from '@/firebase';
import type { UserProfile } from '@/lib/types';
import {
  commitPendingSyncToFirestore,
  type SyncApiResponse,
} from '@/lib/youtube-sync-client';

const SYNC_INTERVAL_MS = 4 * 60 * 60 * 1000; // Check every 4 hours when admin is active
const LAST_SYNC_KEY = 'waqfah_last_youtube_sync_timestamp';

export function ClientAutoSync() {
  const { user } = useUser();
  const auth = useAuth();
  const firestore = useFirestore();
  const isSyncingRef = useRef(false);

  const userDocRef = useMemoFirebase(
    () => (user && firestore ? doc(firestore, 'users', user.uid) : null),
    [user, firestore]
  );
  const { data: userProfile } = useDoc<UserProfile>(userDocRef);
  const isAdmin = userProfile?.role === 'admin';

  useEffect(() => {
    if (!isAdmin || !firestore || !auth?.currentUser) return;

    const checkAndTriggerSync = async () => {
      if (isSyncingRef.current) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;

      try {
        const lastSyncStr = localStorage.getItem(LAST_SYNC_KEY);
        const now = Date.now();
        if (lastSyncStr && now - parseInt(lastSyncStr, 10) < SYNC_INTERVAL_MS) {
          return;
        }

        isSyncingRef.current = true;
        const idToken = await auth.currentUser?.getIdToken().catch(() => null);
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (idToken) {
          headers.Authorization = `Bearer ${idToken}`;
        }

        const res = await fetch('/api/cron/youtube-sync', {
          method: 'POST',
          headers,
          body: JSON.stringify({ renewWebSub: false }),
          cache: 'no-store',
        });

        if (!res.ok) {
          console.warn('[AutoSync] YouTube sync returned status:', res.status);
          return;
        }

        const data: SyncApiResponse = await res.json();
        if (data.needsClientWrite && firestore) {
          const { committedLectures } = await commitPendingSyncToFirestore(firestore, data);
          if (committedLectures > 0) {
            console.info(`[AutoSync] Committed ${committedLectures} new lectures via admin session.`);
          }
        }

        if (data.success) {
          localStorage.setItem(LAST_SYNC_KEY, Date.now().toString());
        }
      } catch (err) {
        console.warn('[AutoSync] Automatic YouTube sync error:', err);
      } finally {
        isSyncingRef.current = false;
      }
    };

    const timer = setTimeout(() => {
      void checkAndTriggerSync();
    }, 6000);

    const interval = setInterval(() => {
      void checkAndTriggerSync();
    }, 60 * 60 * 1000);

    return () => {
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, [isAdmin, firestore, auth]);

  return null;
}
