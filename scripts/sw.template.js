/* Service Worker für „Geheimnis von Lockley“ (PWA, Offline-Betrieb).
 * Diese Datei wird von scripts/build-web.mjs aus scripts/sw.template.js erzeugt. Nicht von Hand ändern.
 */
const VERSION = '__VERSION__';
const CACHE_NAME = 'lockley-v' + VERSION;
const PRECACHE = __PRECACHE__;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // In kleinen Paketen laden, damit große Musikdateien den Download nicht blockieren.
    const chunk = 30;
    for (let i = 0; i < PRECACHE.length; i += chunk) {
      await cache.addAll(PRECACHE.slice(i, i + chunk));
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter((k) => k.startsWith('lockley-v') && k !== CACHE_NAME).map((k) => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try {
    url = new URL(req.url);
  } catch (e) {
    return;
  }
  if (url.origin !== self.location.origin) return;

  // Seitenaufruf: erst Netz (frische Version), offline dann der gespeicherte Start.
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        return await fetch(req);
      } catch (err) {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match('index.html')) || (await cache.match('./')) || Response.error();
      }
    })());
    return;
  }

  // Alle Spieldateien: sofort aus dem Cache (offline), im Hintergrund aktualisieren wenn online.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(req, { ignoreSearch: true });
    if (cached) {
      event.waitUntil(
        fetch(req)
          .then((res) => {
            if (res && res.ok) return cache.put(req, res.clone());
          })
          .catch(() => {})
      );
      return cached;
    }
    try {
      const res = await fetch(req);
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      return Response.error();
    }
  })());
});
