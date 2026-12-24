import { initializeAdminApp } from '@/lib/firebase-admin';
import { getVideoIdFromUrl } from '@/lib/utils';
import { Timestamp as AdminTimestamp } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';

export const GLOBAL_EPISODES_TOPIC = 'all_new_episodes';

export interface EpisodeAlertInput {
  id?: string;
  title: string;
  slug: string;
  programId?: string;
  programName?: string;
  youtubeUrl?: string;
  thumbnailUrl?: string;
}

/**
 * Resolves a fast, reliable HTTPS thumbnail URL (preferring YouTube hqdefault 480x360)
 * so Android Chrome Web Push loads it well inside its short image fetch timeout.
 */
export function resolveEpisodeThumbnailUrl(ep?: {
  thumbnailUrl?: string;
  youtubeUrl?: string;
}): string | undefined {
  if (!ep) return undefined;
  if (typeof ep.thumbnailUrl === 'string' && /^https:\/\//i.test(ep.thumbnailUrl.trim())) {
    return ep.thumbnailUrl
      .trim()
      .replace(/\/(maxresdefault|sddefault)\.jpg(\?.*)?$/i, '/hqdefault.jpg$2');
  }
  const videoId = getVideoIdFromUrl(ep.youtubeUrl);
  if (videoId) {
    return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  }
  return undefined;
}

export interface NotificationDispatchResult {
  dispatched: boolean;
  reason?: string;
  inboxWritten: number;
  pushSent: number;
  pushTopics?: string[];
}

export function getProgramPushTopic(programId: string): string {
  const safe = programId.replace(/[^a-zA-Z0-9-_.~%]/g, '_').slice(0, 180);
  return `program_${safe}`;
}

function sanitizeDocId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || 'item';
}

function buildPushCopy(group: EpisodeAlertInput[]): {
  title: string;
  body: string;
  href: string;
  programId?: string;
  programName?: string;
  thumbnailUrl?: string;
} {
  const lead = group[0];
  const progLabel = lead.programName ? ` • ${lead.programName}` : '';
  const href = lead.slug ? `/lectures/${lead.slug}` : '/lectures';
  const thumbnailUrl = resolveEpisodeThumbnailUrl(lead);

  if (group.length === 1) {
    return {
      title: `حلقة جديدة${progLabel}`,
      body: lead.title,
      href,
      programId: lead.programId,
      programName: lead.programName,
      thumbnailUrl,
    };
  }

  return {
    title: `${group.length} حلقات جديدة${progLabel}`,
    body: `أحدثها: ${lead.title}`,
    href,
    programId: lead.programId,
    programName: lead.programName,
    thumbnailUrl,
  };
}

/**
 * Resolves follower UIDs for a program who have not disabled notifications.
 * Gracefully returns an empty set if the collectionGroup index is not configured yet.
 */
async function findProgramFollowerUids(
  adminDb: FirebaseFirestore.Firestore,
  programId: string
): Promise<Set<string>> {
  const uids = new Set<string>();
  try {
    const snap = await adminDb
      .collectionGroup('following')
      .where('programId', '==', programId)
      .get();

    for (const docSnap of snap.docs) {
      const data = docSnap.data();
      if (data?.notificationsEnabled === false) continue;
      const uid = docSnap.ref.parent.parent?.id;
      if (uid) uids.add(uid);
    }
  } catch (err: any) {
    console.warn('[notifications-server] collectionGroup(following) lookup skipped:', err?.message || err);
  }
  return uids;
}

/**
 * Resolves UIDs that explicitly opted into global new episode notifications (`allNewEpisodes === true`).
 */
async function findAllEpisodeSubscriberUids(
  adminDb: FirebaseFirestore.Firestore
): Promise<Set<string>> {
  const uids = new Set<string>();
  try {
    const snap = await adminDb
      .collection('users')
      .where('notificationSettings.allNewEpisodes', '==', true)
      .select()
      .limit(1000)
      .get();

    for (const docSnap of snap.docs) {
      uids.add(docSnap.id);
    }
  } catch (err: any) {
    console.warn('[notifications-server] allNewEpisodes query skipped:', err?.message || err);
  }
  return uids;
}

/**
 * Writes personal notification documents in batches (<= 450 operations per commit).
 */
async function writeInboxNotifications(
  adminDb: FirebaseFirestore.Firestore,
  targets: Array<{ uid: string; episodes: EpisodeAlertInput[] }>
): Promise<number> {
  const operations: Array<{
    ref: FirebaseFirestore.DocumentReference;
    data: Record<string, any>;
  }> = [];

  for (const { uid, episodes } of targets) {
    // Cap per-batch fan-out at 5 individual items per user to prevent inbox flooding during bulk imports
    const itemsToWrite = episodes.length <= 5 ? episodes : [episodes[0]];
    const isGrouped = episodes.length > 5;

    for (const ep of itemsToWrite) {
      const docKey = sanitizeDocId(`ep_${ep.id || ep.slug}`);
      const ref = adminDb.collection('users').doc(uid).collection('notifications').doc(docKey);
      const progLabel = ep.programName ? ` • ${ep.programName}` : '';

      const thumbnailUrl = resolveEpisodeThumbnailUrl(ep) || null;
      operations.push({
        ref,
        data: {
          title: isGrouped
            ? `${episodes.length} حلقات جديدة${progLabel}`
            : `حلقة جديدة${progLabel}`,
          body: isGrouped ? `أحدثها: ${ep.title}` : ep.title,
          href: ep.slug ? `/lectures/${ep.slug}` : '/lectures',
          lectureId: ep.id || null,
          programId: ep.programId || null,
          programName: ep.programName || null,
          thumbnailUrl,
          isRead: false,
          type: 'new_lecture',
          createdAt: AdminTimestamp.now(),
        },
      });
    }
  }

  let written = 0;
  for (let i = 0; i < operations.length; i += 450) {
    const batch = adminDb.batch();
    const chunk = operations.slice(i, i + 450);
    for (const op of chunk) {
      batch.set(op.ref, op.data, { merge: false });
    }
    await batch.commit();
    written += chunk.length;
  }
  return written;
}

function resolvePublicSiteUrl(): string | null {
  const candidate =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : null) ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null);
  if (!candidate) return null;
  return /^https:\/\//i.test(candidate) ? candidate.replace(/\/+$/, '') : null;
}

export async function sendTestEpisodePush(options: {
  uid?: string;
  token?: string;
  title?: string;
  body?: string;
  href?: string;
  thumbnailUrl?: string;
}): Promise<{ ok: boolean; reason?: string }> {
  const { app, firestore: adminDb } = initializeAdminApp();
  if (!app || !adminDb) {
    return { ok: false, reason: 'FIREBASE_SERVICE_ACCOUNT_MISSING' };
  }

  const title = options.title || 'تجربة إشعارات وقفة 🔔';
  const body = options.body || 'تم تفعيل تنبيهات الحلقات الجديدة بنجاح على هذا الجهاز.';
  const href = options.href || '/lectures';
  const thumbnailUrl = resolveEpisodeThumbnailUrl({ thumbnailUrl: options.thumbnailUrl });
  const siteUrl = resolvePublicSiteUrl();

  if (options.uid) {
    await adminDb
      .collection('users')
      .doc(options.uid)
      .collection('notifications')
      .add({
        title,
        body,
        href,
        thumbnailUrl: thumbnailUrl || null,
        isRead: false,
        type: 'update',
        createdAt: AdminTimestamp.now(),
      });
  }

  if (options.token) {
    const messaging = getMessaging(app);
    await messaging.send({
      token: options.token,
      notification: {
        title,
        body,
        ...(thumbnailUrl ? { imageUrl: thumbnailUrl } : {}),
      },
      data: {
        type: 'update',
        title,
        body,
        href,
        thumbnailUrl: thumbnailUrl || '',
      },
      webpush: {
        headers: { Urgency: 'high' },
        notification: {
          title,
          body,
          icon: thumbnailUrl || '/icons/icon-192x192.png',
          ...(thumbnailUrl ? { image: thumbnailUrl } : {}),
          badge: '/icons/badge-monochrome.png',
          dir: 'rtl',
          lang: 'ar',
        },
        ...(siteUrl ? { fcmOptions: { link: `${siteUrl}${href}` } } : {}),
      },
    });
  }

  return { ok: true };
}

/**
 * Dispatches both Firestore inbox notifications and FCM Web Push notifications
 * whenever one or more new episodes are imported or published.
 */
export async function notifyNewEpisodes(
  episodes: EpisodeAlertInput[]
): Promise<NotificationDispatchResult> {
  if (!episodes.length) {
    return { dispatched: false, reason: 'NO_EPISODES', inboxWritten: 0, pushSent: 0 };
  }

  const { app, firestore: adminDb } = initializeAdminApp();
  if (!app || !adminDb) {
    return {
      dispatched: false,
      reason: 'FIREBASE_SERVICE_ACCOUNT_MISSING',
      inboxWritten: 0,
      pushSent: 0,
    };
  }

  const siteUrl = resolvePublicSiteUrl();

  // Group episodes by programId so each program triggers a clean consolidated Push alert
  const groups = new Map<string, EpisodeAlertInput[]>();
  for (const ep of episodes) {
    const key = ep.programId || '__standalone__';
    const arr = groups.get(key) || [];
    arr.push(ep);
    groups.set(key, arr);
  }

  const globalSubscriberUids = await findAllEpisodeSubscriberUids(adminDb);
  const userEpisodeMap = new Map<string, EpisodeAlertInput[]>();

  const addUserEpisodes = (uid: string, list: EpisodeAlertInput[]) => {
    const existing = userEpisodeMap.get(uid) || [];
    userEpisodeMap.set(uid, [...existing, ...list]);
  };

  for (const [programKey, groupEpisodes] of groups.entries()) {
    const targetedUids = new Set<string>(globalSubscriberUids);
    if (programKey !== '__standalone__') {
      const followers = await findProgramFollowerUids(adminDb, programKey);
      followers.forEach((uid) => targetedUids.add(uid));
    }
    targetedUids.forEach((uid) => addUserEpisodes(uid, groupEpisodes));
  }

  const inboxTargets = Array.from(userEpisodeMap.entries()).map(([uid, list]) => ({
    uid,
    episodes: list,
  }));
  const inboxWritten = await writeInboxNotifications(adminDb, inboxTargets);

  let pushSent = 0;
  const pushTopics: string[] = [];
  const messaging = getMessaging(app);

  for (const [programKey, groupEpisodes] of groups.entries()) {
    const copy = buildPushCopy(groupEpisodes);
    let thumbnailUrl = copy.thumbnailUrl;

    // Fallback: if caller omitted thumbnailUrl/youtubeUrl, look up the lead lecture's youtubeUrl
    if (!thumbnailUrl && groupEpisodes[0]?.id) {
      try {
        const leadDoc = await adminDb.collection('lectures').doc(groupEpisodes[0].id).get();
        const leadData = leadDoc.exists ? leadDoc.data() : null;
        if (leadData) {
          thumbnailUrl = resolveEpisodeThumbnailUrl({
            thumbnailUrl: typeof leadData.thumbnailUrl === 'string' ? leadData.thumbnailUrl : undefined,
            youtubeUrl: typeof leadData.youtubeUrl === 'string' ? leadData.youtubeUrl : undefined,
          });
        }
      } catch {
        // Non-blocking fallback lookup
      }
    }

    const programTopic = programKey !== '__standalone__' ? getProgramPushTopic(programKey) : null;
    const condition = programTopic
      ? `'${GLOBAL_EPISODES_TOPIC}' in topics || '${programTopic}' in topics`
      : `'${GLOBAL_EPISODES_TOPIC}' in topics`;

    try {
      await messaging.send({
        condition,
        notification: {
          title: copy.title,
          body: copy.body,
          ...(thumbnailUrl ? { imageUrl: thumbnailUrl } : {}),
        },
        data: {
          type: 'new_lecture',
          title: copy.title,
          body: copy.body,
          href: copy.href,
          programId: copy.programId || '',
          thumbnailUrl: thumbnailUrl || '',
        },
        webpush: {
          headers: {
            Urgency: 'high',
          },
          notification: {
            title: copy.title,
            body: copy.body,
            icon: thumbnailUrl || '/icons/icon-192x192.png',
            ...(thumbnailUrl ? { image: thumbnailUrl } : {}),
            badge: '/icons/badge-monochrome.png',
            dir: 'rtl',
            lang: 'ar',
            tag: programTopic || GLOBAL_EPISODES_TOPIC,
          },
          ...(siteUrl && copy.href.startsWith('/')
            ? { fcmOptions: { link: `${siteUrl}${copy.href}` } }
            : {}),
        },
      });
      pushSent++;
      pushTopics.push(programTopic || GLOBAL_EPISODES_TOPIC);
    } catch (pushErr: any) {
      console.warn('[notifications-server] FCM topic send failed:', pushErr?.message || pushErr);
    }
  }

  return {
    dispatched: true,
    inboxWritten,
    pushSent,
    pushTopics,
  };
}
