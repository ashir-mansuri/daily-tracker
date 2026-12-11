/*
  Daily tracker service worker.
  It only shows reminder notifications and brings the app forward when one is
  tapped. It caches nothing and makes no network requests.
*/
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

const TABS = ['today', 'calendar', 'groceries', 'skin-hair', 'gym', 'salah', 'body', 'products', 'money'];

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const tab = TABS.includes(event.notification.data && event.notification.data.tab) ? event.notification.data.tab : 'today';
  const url = new URL(`./#${tab}`, self.registration.scope).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const open = windows.find((c) => c.url.startsWith(self.registration.scope));
      if (open) {
        await open.focus();
        open.postMessage({ type: 'open-tab', tab });
        return;
      }
      await self.clients.openWindow(url);
    })(),
  );
});
