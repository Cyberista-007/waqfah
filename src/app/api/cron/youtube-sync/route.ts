import { NextRequest, NextResponse } from 'next/server';
import { collection, getDocs } from 'firebase/firestore';
import { initializeAdminApp } from '@/lib/firebase-admin';
import {
  createYoutubeClient,
  fetchChannelRssVideos,
  getPublicOrigin,
  getSyncDb,
  importNewChannelVideos,
  incrementGlobalLectureStat,
  needsWebSubRenewal,
  resolveChannelAndPlaylist,
  subscribeChannelToWebSub,
  updateProgramSyncMarkers,
  type PendingLectureDraft,
  type PendingProgramUpdate,
  type SyncVideoCandidate,
} from '@/lib/youtube-sync';
import { notifyNewEpisodes, type EpisodeAlertInput } from '@/lib/notifications-server';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const BATCH_CONCURRENCY = 6;
const TIME_BUDGET_MS = 48_000;

async function isAuthorizedRequest(req: NextRequest, allowPreviewWhenNoAdmin: boolean): Promise<boolean> {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get('authorization');
  const querySecret = req.nextUrl.searchParams.get('secret');

  if (!cronSecret) return true;
  if (authHeader === `Bearer ${cronSecret}` || querySecret === cronSecret) return true;

  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const { auth, firestore } = initializeAdminApp();

  if (bearerToken && auth) {
    try {
      const decoded = await auth.verifyIdToken(bearerToken);
      if (decoded.role === 'admin') return true;
      if (firestore) {
        const userDoc = await firestore.collection('users').doc(decoded.uid).get();
        if (userDoc.exists && userDoc.data()?.role === 'admin') return true;
      }
    } catch {
      return false;
    }
  }

  // If Admin SDK is unconfigured on this environment and caller requests read-only RSS preview, allow safely
  if (allowPreviewWhenNoAdmin && !firestore) {
    return true;
  }

  return false;
}

async function runYoutubeSync(req: NextRequest, targetProgramId?: string, forceResubscribe = false) {
  const startedAt = Date.now();
  const db = getSyncDb();
  const youtube = createYoutubeClient();
  const origin = getPublicOrigin(req);
  const canWriteOnServer = Boolean(db.adminDb);

  try {
    let programs: any[] = [];
    if (db.adminDb) {
      const snap = await db.adminDb.collection('programs').get();
      programs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } else if (db.clientDb) {
      const snap = await getDocs(collection(db.clientDb, 'programs'));
      programs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    }

    if (targetProgramId) {
      programs = programs.filter((p) => p.id === targetProgramId);
    }

    if (programs.length === 0) {
      return NextResponse.json(
        {
          success: true,
          message: 'لا توجد برامج للمزامنة.',
          totalImported: 0,
          syncedProgramsCount: 0,
          websubRenewedCount: 0,
          needsClientWrite: false,
          pendingLectures: [],
          pendingProgramUpdates: [],
          results: [],
        },
        { status: 200 }
      );
    }

    // Prioritize unchecked / oldest-checked programs so partial runs rotate through every channel cleanly
    programs.sort((a, b) => (Number(a.lastCheckedAt) || 0) - (Number(b.lastCheckedAt) || 0));

    const syncResults: any[] = [];
    let totalImported = 0;
    let websubRenewedCount = 0;
    let checkedProgramsCount = 0;
    let timedOutEarly = false;
    const allImportedEpisodes: EpisodeAlertInput[] = [];
    const pendingLectures: PendingLectureDraft[] = [];
    const pendingProgramUpdates: PendingProgramUpdate[] = [];

    const syncOneProgram = async (program: any) => {
      const pendingUpdates: Record<string, any> = { lastCheckedAt: Date.now() };
      let resolvedChannelId: string | null = program.channelId || null;

      const { channelId, explicitPlaylistId } = await resolveChannelAndPlaylist(
        program,
        youtube,
        async (newChannelId) => {
          resolvedChannelId = newChannelId;
          pendingUpdates.channelId = newChannelId;
        }
      );

      if (channelId && !program.channelId) {
        resolvedChannelId = channelId;
        pendingUpdates.channelId = channelId;
      }

      const shouldRenewWebSub = Boolean(
        resolvedChannelId && origin && (forceResubscribe || needsWebSubRenewal(program.websubSubscribedAt))
      );

      let candidates: SyncVideoCandidate[] = [];
      let usedRss = false;
      let subscribedNow = false;

      if (resolvedChannelId && !explicitPlaylistId) {
        const [rssResult, websubResult] = await Promise.allSettled([
          fetchChannelRssVideos(resolvedChannelId),
          shouldRenewWebSub ? subscribeChannelToWebSub(resolvedChannelId, origin!) : Promise.resolve(false),
        ]);

        if (websubResult.status === 'fulfilled' && websubResult.value) {
          subscribedNow = true;
          websubRenewedCount++;
          pendingUpdates.websubSubscribedAt = Date.now();
        }

        if (rssResult.status === 'fulfilled') {
          candidates = rssResult.value;
          usedRss = true;
        } else {
          console.warn(`RSS check failed for ${program.name}:`, rssResult.reason);
        }
      } else if (shouldRenewWebSub && resolvedChannelId && origin) {
        subscribedNow = await subscribeChannelToWebSub(resolvedChannelId, origin);
        if (subscribedNow) {
          websubRenewedCount++;
          pendingUpdates.websubSubscribedAt = Date.now();
        }
      }

      // Fast early-exit: top RSS video matches lastSyncedVideoId -> zero Firestore lecture queries!
      const newestCandidateId = candidates[0]?.videoId;
      if (usedRss && newestCandidateId && program.lastSyncedVideoId === newestCandidateId) {
        if (canWriteOnServer) {
          await updateProgramSyncMarkers(db, program.id, pendingUpdates);
        } else {
          pendingProgramUpdates.push({ programId: program.id, updates: pendingUpdates });
        }
        return;
      }

      if (!usedRss) {
        if (!youtube) {
          syncResults.push({
            programName: program.name,
            importedCount: 0,
            skipped: true,
            reason: 'تعذر قراءة RSS بدون YOUTUBE_API_KEY',
          });
          return;
        }

        let playlistId = explicitPlaylistId;
        if (!playlistId && resolvedChannelId) {
          const chRes = await youtube.channels.list({
            part: ['contentDetails'],
            id: [resolvedChannelId],
          });
          playlistId =
            chRes.data.items?.[0]?.contentDetails?.relatedPlaylists?.uploads ||
            (resolvedChannelId.startsWith('UC') ? 'UU' + resolvedChannelId.substring(2) : null);
        }

        if (!playlistId) {
          syncResults.push({
            programName: program.name,
            importedCount: 0,
            skipped: true,
            reason: 'تعذر تحديد معرف القناة أو قائمة التشغيل',
          });
          return;
        }

        const playlistItemsRes = await youtube.playlistItems.list({
          part: ['contentDetails', 'snippet'],
          playlistId,
          maxResults: 15,
        });

        candidates = (playlistItemsRes.data.items || [])
          .map((item) => ({
            videoId: item.contentDetails?.videoId || '',
            channelId: resolvedChannelId || undefined,
            title: item.snippet?.title || '',
            description: item.snippet?.description || '',
            publishedAt: item.snippet?.publishedAt || new Date().toISOString(),
          }))
          .filter(
            (c) =>
              Boolean(c.videoId) &&
              Boolean(c.title) &&
              c.title !== 'Private video' &&
              c.title !== 'Deleted video'
          );

        if (candidates[0]?.videoId && program.lastSyncedVideoId === candidates[0].videoId) {
          if (canWriteOnServer) {
            await updateProgramSyncMarkers(db, program.id, pendingUpdates);
          } else {
            pendingProgramUpdates.push({ programId: program.id, updates: pendingUpdates });
          }
          return;
        }
      }

      const {
        importedTitles,
        importedEpisodes,
        pendingLectures: programPending,
      } = await importNewChannelVideos(db, program, candidates, youtube, {
        previewOnly: !canWriteOnServer,
      });

      if (candidates[0]?.videoId && candidates[0].videoId !== program.lastSyncedVideoId) {
        pendingUpdates.lastSyncedVideoId = candidates[0].videoId;
      }

      if (canWriteOnServer) {
        totalImported += importedTitles.length;
        if (importedEpisodes.length > 0) {
          allImportedEpisodes.push(...importedEpisodes);
        }
        await updateProgramSyncMarkers(db, program.id, pendingUpdates);
      } else {
        if (programPending.length > 0) {
          pendingLectures.push(...programPending);
        }
        pendingProgramUpdates.push({ programId: program.id, updates: pendingUpdates });
      }

      const countForReport = canWriteOnServer ? importedTitles.length : programPending.length;
      if (countForReport > 0) {
        syncResults.push({
          programName: program.name,
          importedCount: countForReport,
          importedLectures: canWriteOnServer ? importedTitles : programPending.map((p) => p.title),
        });
      }
    };

    for (let i = 0; i < programs.length; i += BATCH_CONCURRENCY) {
      if (Date.now() - startedAt > TIME_BUDGET_MS) {
        timedOutEarly = true;
        break;
      }

      const slice = programs.slice(i, i + BATCH_CONCURRENCY);
      const settled = await Promise.allSettled(slice.map((prog) => syncOneProgram(prog)));
      checkedProgramsCount += slice.length;

      settled.forEach((res, idx) => {
        if (res.status === 'rejected') {
          const failedProg = slice[idx];
          console.error(`Failed syncing program ${failedProg.name}:`, res.reason);
          syncResults.push({
            programName: failedProg.name,
            importedCount: 0,
            error: res.reason?.message || 'فشل جلب الحلقات',
          });
        }
      });
    }

    if (canWriteOnServer && totalImported > 0) {
      await incrementGlobalLectureStat(db, totalImported);
      await notifyNewEpisodes(allImportedEpisodes).catch((err) => {
        console.warn('[YouTube Cron Sync] notification dispatch failed:', err);
      });
    }

    return NextResponse.json(
      {
        success: true,
        totalImported,
        syncedProgramsCount: checkedProgramsCount,
        totalProgramsCount: programs.length,
        timedOutEarly,
        websubRenewedCount,
        needsClientWrite: !canWriteOnServer && (pendingLectures.length > 0 || pendingProgramUpdates.length > 0),
        pendingLectures,
        pendingProgramUpdates,
        diagnostics: {
          hasAdminSdk: canWriteOnServer,
          hasYoutubeApiKey: Boolean(youtube),
          hasCronSecret: Boolean(process.env.CRON_SECRET),
          webhookUrl: origin ? `${origin}/api/youtube/webhook` : null,
          elapsedMs: Date.now() - startedAt,
        },
        results: syncResults,
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('YouTube Cron Sync Error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'An unexpected error occurred during sync.',
      },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  const ok = await isAuthorizedRequest(req, true);
  if (!ok) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const renew = req.nextUrl.searchParams.get('renew') === '1';
  const programId = req.nextUrl.searchParams.get('programId') || undefined;
  return runYoutubeSync(req, programId, renew);
}

export async function POST(req: NextRequest) {
  const ok = await isAuthorizedRequest(req, true);
  if (!ok) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const programId = typeof body?.programId === 'string' ? body.programId : undefined;
    const renew = Boolean(body?.renewWebSub);
    return runYoutubeSync(req, programId, renew);
  } catch {
    return runYoutubeSync(req);
  }
}
