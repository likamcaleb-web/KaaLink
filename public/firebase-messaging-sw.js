/* KaaLink Firebase Cloud Messaging Service Worker */
/* Note: Sensitive private residence documents are never cached in browser SW storage. */

function sanitizeNotificationPath(rawUrl) {
  if (typeof rawUrl !== 'string') return '/student';
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  return '/student';
}

self.addEventListener('push', (event) => {
  if (!event.data) return;
  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { notification: { title: 'KaaLink Update', body: event.data.text() } };
  }
  const title = payload?.notification?.title || payload?.data?.title || 'KaaLink Residence Update';
  const options = {
    body: payload?.notification?.body || payload?.data?.body || 'You have a new update in your residence.',
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    data: { url: sanitizeNotificationPath(payload?.data?.url) },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = sanitizeNotificationPath(event.notification?.data?.url);
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.focus();
          if ('navigate' in client) {
            return client.navigate(targetUrl);
          }
          return client;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
