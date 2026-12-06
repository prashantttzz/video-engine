// Studio service worker: keeps the app installable and shows phone notifications.
// A push carries no text; the worker fetches the latest notice (needs the signed-in cookie) and shows it.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
self.addEventListener('push', (e) => {
  e.waitUntil((async () => {
    let n = { title: 'Studio', body: 'Something needs you. Open the app.', url: '/app/' };
    try { const r = await fetch('/web/push/latest', { credentials: 'same-origin' }); if (r.ok) n = await r.json(); } catch {}
    await self.registration.showNotification(n.title || 'Studio', { body: n.body || '', tag: n.tag || 'studio', data: { url: n.url || '/app/' }, icon: '/app/icon-180.png', badge: '/app/icon-180.png' });
  })());
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/app/';
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) if (c.url.includes('/app/')) { await c.focus(); if ('navigate' in c) await c.navigate(url); return; }
    await self.clients.openWindow(url);
  })());
});
