'use client';

import type { Auth } from 'firebase/auth';
import type { FirebaseApp } from 'firebase/app';
import type { EpisodeAlertInput } from '@/lib/notifications-server';

const TOKEN_STORAGE_KEY = 'waqfah_fcm_token';
const PUSH_ENABLED_KEY = 'waqfah_push_enabled';
const SW_PATH = '/firebase-messaging-sw.js';
const SW_SCOPE = '/firebase-cloud-messaging-push-scope';

export type ForegroundPushPayload = {
  title: string;
  body: string;
  href: string;
  type?: string;
  thumbnailUrl?: string;
};

export function isCapacitorEnvironment(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean((window as any).Capacitor?.isNativePlatform?.());
}

export function isWebPushSupported(): boolean {
  if (typeof window === 'undefined') return false;
  if (isCapacitorEnvironment()) return false;
  return (
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window
  );
}

export function getNotificationPermissionState(): NotificationPermission | 'unsupported' {
  if (!isWebPushSupported()) return 'unsupported';
  return Notification.permission;
}

export function getStoredPushToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function isPushSubscriptionActive(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return (
      Notification?.permission === 'granted' &&
      localStorage.getItem(PUSH_ENABLED_KEY) === '1' &&
      Boolean(localStorage.getItem(TOKEN_STORAGE_KEY))
    );
  } catch {
    return false;
  }
}

async function getOptionalAuthHeader(auth?: Auth | null): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const token = await auth?.currentUser?.getIdToken?.();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // Ignore auth header errors for guest subscribers
  }
  return headers;
}

async function ensureMessagingServiceWorker(): Promise<ServiceWorkerRegistration> {
  const registration = await navigator.serviceWorker.register(SW_PATH, {
    scope: SW_SCOPE,
  });

  if (registration.installing) {
    await new Promise<void>((resolve) => {
      const worker = registration.installing!;
      const timeout = setTimeout(resolve, 4000);
      worker.addEventListener('statechange', () => {
        if (worker.state === 'activated' || worker.state === 'redundant') {
          clearTimeout(timeout);
          resolve();
        }
      });
    });
  }

  return registration;
}

export async function enableWebPushNotifications(options: {
  app: FirebaseApp | null;
  auth?: Auth | null;
  programIds?: string[];
  includeAllEpisodes?: boolean;
}): Promise<{
  ok: boolean;
  token?: string;
  reason?: string;
  message?: string;
}> {
  if (!isWebPushSupported()) {
    return {
      ok: false,
      reason: 'UNSUPPORTED',
      message: 'متصفحك أو هذا الوضع لا يدعم إشعارات الدفع الفورية للويب.',
    };
  }

  if (!options.app) {
    return {
      ok: false,
      reason: 'FIREBASE_NOT_READY',
      message: 'خدمة Firebase لم تكتمل تهيئتها بعد، حاول بعد لحظة.',
    };
  }

  try {
    const permission =
      Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission();

    if (permission !== 'granted') {
      return {
        ok: false,
        reason: 'PERMISSION_DENIED',
        message: 'لم يتم منح إذن الإشعارات في المتصفح. يمكنك تفعيله من إعدادات الموقع في شريط العنوان.',
      };
    }

    const { getMessaging, getToken, isSupported } = await import('firebase/messaging');
    const messagingSupported = await isSupported().catch(() => false);
    if (!messagingSupported) {
      return {
        ok: false,
        reason: 'MESSAGING_UNSUPPORTED',
        message: 'إشعارات الخلفية غير مدعومة في هذا المتصفح (جرب Chrome أو Edge أو تثبيت التطبيق PWA).',
      };
    }

    const registration = await ensureMessagingServiceWorker();
    const messaging = getMessaging(options.app);
    const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;

    const token = await getToken(messaging, {
      serviceWorkerRegistration: registration,
      ...(vapidKey ? { vapidKey } : {}),
    });

    if (!token) {
      return {
        ok: false,
        reason: 'TOKEN_EMPTY',
        message: vapidKey
          ? 'تعذر الحصول على رمز إشعارات المتصفح.'
          : 'مطلوب إضافة NEXT_PUBLIC_FIREBASE_VAPID_KEY من إعدادات Cloud Messaging في Firebase.',
      };
    }

    const headers = await getOptionalAuthHeader(options.auth);
    const res = await fetch('/api/notifications/subscribe', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        token,
        action: 'subscribe',
        includeAllEpisodes: options.includeAllEpisodes ?? true,
        programIds: options.programIds || [],
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!data?.success) {
      return {
        ok: false,
        reason: data?.code || 'SERVER_SUBSCRIBE_FAILED',
        message:
          data?.message ||
          'تعذر تسجيل الاشتراك على الخادم (تأكد من إعداد FIREBASE_SERVICE_ACCOUNT).',
      };
    }

    localStorage.setItem(TOKEN_STORAGE_KEY, token);
    localStorage.setItem(PUSH_ENABLED_KEY, '1');

    return { ok: true, token };
  } catch (err: any) {
    const errMsg = String(err?.message || err || '');
    const needsVapid =
      err?.code === 'messaging/invalid-vapid-key' ||
      errMsg.toLowerCase().includes('applicationserverkey') ||
      errMsg.toLowerCase().includes('vapid');

    return {
      ok: false,
      reason: err?.code || 'PUSH_ENABLE_ERROR',
      message: needsVapid
        ? 'يتطلب المتصفح تعيين مفتاح Web Push (NEXT_PUBLIC_FIREBASE_VAPID_KEY) في إعدادات المشروع.'
        : errMsg || 'حدث خطأ أثناء تفعيل إشعارات المتصفح.',
    };
  }
}

export async function disableWebPushNotifications(options: {
  app?: FirebaseApp | null;
  auth?: Auth | null;
  programIds?: string[];
}): Promise<{ ok: boolean }> {
  const token = getStoredPushToken();
  try {
    if (token) {
      const headers = await getOptionalAuthHeader(options.auth);
      await fetch('/api/notifications/subscribe', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          token,
          action: 'unsubscribe',
          programIds: options.programIds || [],
        }),
      }).catch(() => {});
    }

    if (options.app && isWebPushSupported()) {
      const { getMessaging, deleteToken, isSupported } = await import('firebase/messaging');
      if (await isSupported().catch(() => false)) {
        const messaging = getMessaging(options.app);
        await deleteToken(messaging).catch(() => {});
      }
    }
  } finally {
    try {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.setItem(PUSH_ENABLED_KEY, '0');
    } catch {
      // Ignore storage errors
    }
  }
  return { ok: true };
}

export async function syncPushTopicSubscriptions(options: {
  auth?: Auth | null;
  includeAllEpisodes?: boolean;
  programIds?: string[];
  unsubscribeProgramIds?: string[];
}): Promise<void> {
  const token = getStoredPushToken();
  if (!token || !isPushSubscriptionActive()) return;

  try {
    const headers = await getOptionalAuthHeader(options.auth);
    await fetch('/api/notifications/subscribe', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        token,
        action: 'subscribe',
        includeAllEpisodes: options.includeAllEpisodes ?? true,
        programIds: options.programIds || [],
        unsubscribeProgramIds: options.unsubscribeProgramIds || [],
      }),
    });
  } catch {
    // Non-blocking topic sync
  }
}

export async function subscribeForegroundMessages(
  app: FirebaseApp | null,
  onPayload: (payload: ForegroundPushPayload) => void
): Promise<() => void> {
  if (!app || !isWebPushSupported()) return () => {};
  try {
    const { getMessaging, onMessage, isSupported } = await import('firebase/messaging');
    const supported = await isSupported().catch(() => false);
    if (!supported) return () => {};

    const messaging = getMessaging(app);
    return onMessage(messaging, (raw) => {
      const title = raw.notification?.title || raw.data?.title || 'حلقة جديدة على وقفة';
      const body = raw.notification?.body || raw.data?.body || '';
      const href = raw.data?.href || '/lectures';
      const thumbnailUrl = raw.data?.thumbnailUrl || raw.notification?.image || undefined;
      onPayload({ title, body, href, type: raw.data?.type, thumbnailUrl });
    });
  } catch {
    return () => {};
  }
}

export async function sendSelfTestNotification(auth: Auth | null): Promise<{ ok: boolean; reason?: string }> {
  if (!auth?.currentUser) return { ok: false, reason: 'AUTH_REQUIRED' };
  const idToken = await auth.currentUser.getIdToken();
  const res = await fetch('/api/notifications/new-episode', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      isTest: true,
      token: getStoredPushToken() || undefined,
    }),
  });
  return res.json().catch(() => ({ ok: false }));
}

export async function sendAdminNewEpisodeNotifications(
  auth: Auth | null | undefined,
  episodes: EpisodeAlertInput[]
): Promise<void> {
  if (!episodes.length || !auth?.currentUser) return;
  try {
    const idToken = await auth.currentUser.getIdToken();
    await fetch('/api/notifications/new-episode', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ episodes }),
    });
  } catch {
    // Never interrupt admin save flow if notification dispatch fails
  }
}
