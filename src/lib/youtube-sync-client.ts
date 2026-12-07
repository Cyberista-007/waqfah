'use client';

import {
  collection,
  doc,
  increment,
  setDoc,
  Timestamp,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import type {
  PendingLectureDraft,
  PendingProgramUpdate,
} from '@/lib/youtube-sync';

export interface SyncApiResponse {
  success?: boolean;
  totalImported?: number;
  syncedProgramsCount?: number;
  totalProgramsCount?: number;
  timedOutEarly?: boolean;
  websubRenewedCount?: number;
  needsClientWrite?: boolean;
  pendingLectures?: PendingLectureDraft[];
  pendingProgramUpdates?: PendingProgramUpdate[];
  diagnostics?: {
    hasAdminSdk?: boolean;
    hasYoutubeApiKey?: boolean;
    hasCronSecret?: boolean;
    webhookUrl?: string | null;
    elapsedMs?: number;
  };
  results?: Array<{
    programName: string;
    importedCount: number;
    importedLectures?: string[];
    skipped?: boolean;
    reason?: string;
    error?: string;
  }>;
  error?: string;
}

/**
 * Commits pending lectures and program sync markers returned by `/api/cron/youtube-sync`
 * using the signed-in admin's authenticated Firestore client SDK when `FIREBASE_SERVICE_ACCOUNT` is absent.
 */
export async function commitPendingSyncToFirestore(
  firestore: Firestore,
  syncResponse: SyncApiResponse
): Promise<{ committedLectures: number; committedUpdates: number }> {
  const pendingLectures = syncResponse.pendingLectures || [];
  const pendingProgramUpdates = syncResponse.pendingProgramUpdates || [];

  let committedLectures = 0;
  for (let i = 0; i < pendingLectures.length; i += 400) {
    const slice = pendingLectures.slice(i, i + 400);
    const batch = writeBatch(firestore);
    for (const draft of slice) {
      const { publishedAtIso, ...rest } = draft;
      const pubDate = publishedAtIso ? new Date(publishedAtIso) : new Date();
      const safePubDate = isNaN(pubDate.getTime()) ? new Date() : pubDate;
      const docRef = doc(collection(firestore, 'lectures'));
      batch.set(docRef, {
        ...rest,
        createdAt: Timestamp.now(),
        publishedAt: Timestamp.fromDate(safePubDate),
      });
    }
    await batch.commit();
    committedLectures += slice.length;
  }

  if (committedLectures > 0) {
    await setDoc(
      doc(firestore, 'stats', 'global'),
      { lectures: increment(committedLectures) },
      { merge: true }
    );
  }

  let committedUpdates = 0;
  for (let i = 0; i < pendingProgramUpdates.length; i += 400) {
    const slice = pendingProgramUpdates.slice(i, i + 400);
    const batch = writeBatch(firestore);
    for (const item of slice) {
      if (!item.programId || !item.updates || Object.keys(item.updates).length === 0) continue;
      batch.set(doc(firestore, 'programs', item.programId), item.updates, { merge: true });
      committedUpdates++;
    }
    await batch.commit();
  }

  return { committedLectures, committedUpdates };
}
