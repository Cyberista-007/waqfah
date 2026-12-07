/* eslint-disable no-undef */
importScripts('https://www.gstatic.com/firebasejs/11.9.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/11.9.1/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'AIzaSyBNGvKogSh0ASEWf0hG5yUTaVD1b6J2ED4',
  authDomain: 'studio-2429347890-4a52c.firebaseapp.com',
  projectId: 'studio-2429347890-4a52c',
  storageBucket: 'studio-2429347890-4a52c.appspot.com',
  messagingSenderId: '698667694166',
  appId: '1:698667694166:web:b46b59176030753ab7a3f7',
});

const messaging = firebase.messaging();

// Display notification manually only for data-only payloads to avoid duplicates when `notification` is set.
messaging.onBackgroundMessage((payload) => {
  if (payload?.notification) return;
  const data = payload?.data || {};
  const title = data.title || 'وقفة - حلقة جديدة';
  const options = {
    body: data.body || 'تم نشر حلقة جديدة على منصة وقفة.',
    icon: '/icons/icon-192x192.png',
    badge: '/icons/icon-96x96.png',
    dir: 'rtl',
    lang: 'ar',
    tag: data.programId ? `program_${data.programId}` : 'waqfah-new-episode',
    data: { href: data.href || '/lectures' },
  };
  self.registration.showNotification(title, options);
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification?.data || {};
  const rawHref =
    data.FCM_MSG?.data?.href ||
    data.href ||
    '/lectures';

  const targetUrl = new URL(rawHref, self.location.origin).href;

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          return client.focus().then((focused) => {
            if (focused && 'navigate' in focused) {
              return focused.navigate(targetUrl);
            }
            return focused;
          });
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
