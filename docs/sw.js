const CACHE = 'gazette-1';
const BASE = ['./', 'style.css', 'app.js', 'coffre.js', 'manifest.webmanifest', 'icons/icone-192.png', 'icons/icone-180.png',
  'fonts/unifrakturcook-latin-700-normal.woff2', 'fonts/old-standard-tt-latin-400-normal.woff2', 'fonts/old-standard-tt-latin-400-italic.woff2',
  'fonts/old-standard-tt-latin-700-normal.woff2', 'fonts/playfair-display-latin-900-normal.woff2'];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(l => Promise.all(l.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));

// Réseau d'abord, copie locale si le téléphone est hors ligne.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const r = await fetch(e.request, { cache: 'no-cache' });
      if (r.ok) await cache.put(e.request, r.clone());
      return r;
    } catch (err) {
      const r = await cache.match(e.request, { ignoreSearch: true });
      if (r) return r;
      throw err;
    }
  })());
});

self.addEventListener('push', e => {
  let m = {};
  try { m = e.data.json(); } catch { /* message sans contenu */ }
  e.waitUntil(Promise.all([
    self.registration.showNotification(m.titre || 'La Gazette du matin', {
      body: m.texte || 'Votre édition est prête.', icon: 'icons/icone-192.png', tag: 'edition', lang: 'fr' }),
    self.navigator.setAppBadge?.(1)?.catch?.(() => {})
  ]));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const l = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (l[0]) { await l[0].focus(); l[0].postMessage('actualiser'); } else await self.clients.openWindow('./');
  })());
});
