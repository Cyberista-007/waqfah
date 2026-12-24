import { NextRequest, NextResponse } from 'next/server';
import { initializeAdminApp } from '@/lib/firebase-admin';
import {
  EpisodeAlertInput,
  notifyNewEpisodes,
  sendTestEpisodePush,
} from '@/lib/notifications-server';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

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
      pushConfigured: Boolean(app && firestore),
      hasVapidKey: Boolean(process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY),
    },
    { status: 200, headers: corsHeaders }
  );
}

export async function POST(req: NextRequest) {
  try {
    const { app, auth, firestore } = initializeAdminApp();
    if (!app || !auth || !firestore) {
      return NextResponse.json(
        {
          dispatched: false,
          reason: 'FIREBASE_SERVICE_ACCOUNT_MISSING',
          inboxWritten: 0,
          pushSent: 0,
        },
        { status: 200, headers: corsHeaders }
      );
    }

    const idToken = req.headers.get('Authorization')?.split('Bearer ')[1];
    if (!idToken) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401, headers: corsHeaders });
    }

    const decodedToken = await auth.verifyIdToken(idToken);
    const body = await req.json().catch(() => ({}));

    // Self-test push alert: any signed-in user may test notifications on their own device
    if (body?.isTest) {
      const token = typeof body?.token === 'string' ? body.token.trim() : undefined;
      const result = await sendTestEpisodePush({
        uid: decodedToken.uid,
        token,
        title: typeof body?.title === 'string' ? body.title : undefined,
        body: typeof body?.body === 'string' ? body.body : undefined,
        href: typeof body?.href === 'string' ? body.href : undefined,
        thumbnailUrl: typeof body?.thumbnailUrl === 'string' ? body.thumbnailUrl : undefined,
      });
      return NextResponse.json(result, { status: 200, headers: corsHeaders });
    }

    // Broadcasting new episode alerts requires admin privileges
    let isAdmin = decodedToken.role === 'admin';
    if (!isAdmin) {
      const userDoc = await firestore.collection('users').doc(decodedToken.uid).get();
      isAdmin = userDoc.exists && userDoc.data()?.role === 'admin';
    }
    if (!isAdmin) {
      return NextResponse.json({ message: 'Forbidden: Admin required.' }, { status: 403, headers: corsHeaders });
    }

    const rawEpisodes = Array.isArray(body?.episodes) ? body.episodes : [];
    const episodes: EpisodeAlertInput[] = rawEpisodes
      .filter((ep: any) => ep && typeof ep.title === 'string' && typeof ep.slug === 'string')
      .map((ep: any) => ({
        id: typeof ep.id === 'string' ? ep.id : undefined,
        title: ep.title,
        slug: ep.slug,
        programId: typeof ep.programId === 'string' ? ep.programId : undefined,
        programName: typeof ep.programName === 'string' ? ep.programName : undefined,
        youtubeUrl: typeof ep.youtubeUrl === 'string' ? ep.youtubeUrl : undefined,
        thumbnailUrl: typeof ep.thumbnailUrl === 'string' ? ep.thumbnailUrl : undefined,
      }));

    const result = await notifyNewEpisodes(episodes);
    return NextResponse.json(result, { status: 200, headers: corsHeaders });
  } catch (error: any) {
    console.error('[api/notifications/new-episode Error]:', error);
    return NextResponse.json(
      { dispatched: false, error: error?.message || 'Notification dispatch failed.' },
      { status: 500, headers: corsHeaders }
    );
  }
}
