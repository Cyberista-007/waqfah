import { createHash } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getMessaging } from 'firebase-admin/messaging';
import { Timestamp as AdminTimestamp } from 'firebase-admin/firestore';
import { initializeAdminApp } from '@/lib/firebase-admin';
import { getProgramPushTopic, GLOBAL_EPISODES_TOPIC } from '@/lib/notifications-server';

export const dynamic = 'force-dynamic';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

export async function GET() {
  const { app, firestore } = initializeAdminApp();
  return NextResponse.json(
    {
      pushServerReady: Boolean(app && firestore),
      hasVapidKey: Boolean(process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY),
    },
    { status: 200, headers: corsHeaders }
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const token = typeof body?.token === 'string' ? body.token.trim() : '';
    const action = body?.action === 'unsubscribe' ? 'unsubscribe' : 'subscribe';
    const includeAllEpisodes = body?.includeAllEpisodes !== false;
    const programIds: string[] = Array.isArray(body?.programIds)
      ? body.programIds.filter((id: unknown): id is string => typeof id === 'string' && id.trim().length > 0).slice(0, 100)
      : [];
    const unsubscribeProgramIds: string[] = Array.isArray(body?.unsubscribeProgramIds)
      ? body.unsubscribeProgramIds.filter((id: unknown): id is string => typeof id === 'string' && id.trim().length > 0).slice(0, 100)
      : [];

    if (!token) {
      return NextResponse.json(
        { success: false, message: 'FCM token is required.' },
        { status: 400, headers: corsHeaders }
      );
    }

    const { app, auth, firestore } = initializeAdminApp();
    if (!app) {
      return NextResponse.json(
        {
          success: false,
          code: 'ADMIN_NOT_CONFIGURED',
          message: 'إشعارات الدفع تحتاج إعداد FIREBASE_SERVICE_ACCOUNT على السيرفر.',
        },
        { status: 200, headers: corsHeaders }
      );
    }

    const messaging = getMessaging(app);

    if (action === 'unsubscribe') {
      const topicsToLeave = [GLOBAL_EPISODES_TOPIC, ...programIds.map(getProgramPushTopic)];
      await Promise.allSettled(
        topicsToLeave.map((topic) => messaging.unsubscribeFromTopic([token], topic))
      );
    } else {
      if (includeAllEpisodes) {
        await messaging.subscribeToTopic([token], GLOBAL_EPISODES_TOPIC);
      } else {
        await messaging.unsubscribeFromTopic([token], GLOBAL_EPISODES_TOPIC).catch(() => {});
      }

      if (programIds.length > 0) {
        await Promise.allSettled(
          programIds.map((pid) => messaging.subscribeToTopic([token], getProgramPushTopic(pid)))
        );
      }

      if (unsubscribeProgramIds.length > 0) {
        await Promise.allSettled(
          unsubscribeProgramIds.map((pid) => messaging.unsubscribeFromTopic([token], getProgramPushTopic(pid)))
        );
      }
    }

    // Optionally persist token metadata on user's profile when signed in
    const idToken = req.headers.get('Authorization')?.split('Bearer ')[1];
    if (idToken && auth && firestore) {
      try {
        const decoded = await auth.verifyIdToken(idToken);
        const tokenHash = createHash('sha256').update(token).digest('hex').slice(0, 24);
        const tokenRef = firestore.collection('users').doc(decoded.uid).collection('fcmTokens').doc(tokenHash);
        if (action === 'unsubscribe') {
          await tokenRef.delete().catch(() => {});
        } else {
          await tokenRef.set(
            {
              token,
              includeAllEpisodes,
              programIds,
              updatedAt: AdminTimestamp.now(),
            },
            { merge: true }
          );
        }
      } catch {
        // Guest or expired token: topic subscription still succeeded above
      }
    }

    return NextResponse.json(
      {
        success: true,
        action,
        subscribedAll: action === 'subscribe' && includeAllEpisodes,
        programCount: programIds.length,
      },
      { status: 200, headers: corsHeaders }
    );
  } catch (error: any) {
    console.error('[api/notifications/subscribe Error]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Subscription failed.' },
      { status: 500, headers: corsHeaders }
    );
  }
}
