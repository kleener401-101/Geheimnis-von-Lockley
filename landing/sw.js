/* Service Worker für die Startseite von „Geheimnis von Lockley“ (PWA).
 * Diese Datei wird von scripts/build-web.mjs aus landing/sw.js erzeugt. Nicht von Hand ändern.
 *
 * Aufgaben:
 *  - Startseite (HTML, CSS, JS, Schriften, Icons, Vorschaubilder) im Cache halten, damit sie offline startet.
 *  - Seitenaufrufe der Startseite: erst Netz (frische Version), offline der gespeicherte Start.
 *  - Alles unterhalb von ./spiel/ bleibt unberührt: dort hat der eigene Service Worker des Spiels seinen Scope.
 *  - Alle Pfade sind relativ, damit der Service Worker unter dem GitHub-Pages-Unterpfad läuft.
 */
const VERSION = '__VERSION__';
const CACHE_NAME = 'lockley-start-v' + VERSION;
const PRECACHE = __PRECACHE__;

const SCOPE_PATH = new URL('./', self.location.href).pathname;
const GAME_PATH = SCOPE_PATH + 'spiel/';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function cacheUrl(cache, url, tries) {
  tries = tries || 3;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (res && res.ok) { await cache.put(url, res.clone()); return true; }
      if (res && (res.status === 429 || res.status >= 500)) { await sleep(700 * (i + 1)); continue; }
      return false;
    } catch (e) {
      await sleep(700 * (i + 1));
    }
  }
  return false;
}

async function removeOldCaches() {
  try {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.indexOf('lockley-start-') === 0 && k !== CACHE_NAME).map((k) => caches.delete(k)));
  } catch (e) { /* egal */ }
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    let i = 0;
    const worker = async () => {
      while (i < PRECACHE.length) {
        const url = PRECACHE[i++];
        if (!(await cache.match(url, { ignoreSearch: true }))) await cacheUrl(cache, url, 3);
        await sleep(30);
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    await removeOldCaches();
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

  // Das Spiel (./spiel/...) hat seinen eigenen Service Worker (Scope ./spiel/). Ist eine Spielseite ausnahmsweise
  // von dieser Startseite aus geöffnet und dadurch hier gelandet, greifen wir auf den Spiel-Cache (lockley-v…) zu.
  if (url.pathname.indexOf(GAME_PATH) === 0) {
    event.respondWith((async () => {
      // Seitenaufruf des Spiels: erst Netz, offline die gespeicherte Spiel-Startseite aus dem Spiel-Cache.
      if (req.mode === 'navigate') {
        try {
          return await fetch(req);
        } catch (err) {
          try {
            const gameIndex = new URL(GAME_PATH + 'index.html', self.location.href).href;
            for (const key of await caches.keys()) {
              if (key.indexOf('lockley-v') !== 0) continue;
              const c = await caches.open(key);
              const hit = (await c.match(req.url, { ignoreSearch: true })) || (await c.match(gameIndex, { ignoreSearch: true }));
              if (hit) return hit;
            }
          } catch (e) { /* egal */ }
          return Response.error();
        }
      }
      // Spieldateien: zuerst im Spiel-Cache nachsehen, sonst aus dem Netz.
      try {
        for (const key of await caches.keys()) {
          if (key.indexOf('lockley-v') !== 0) continue;
          const c = await caches.open(key);
          const hit = await c.match(req, { ignoreSearch: true });
          if (hit) return hit;
        }
      } catch (e) { /* egal */ }
      try {
        return await fetch(req);
      } catch (err) {
        return Response.error();
      }
    })());
    return;
  }

  // Seitenaufruf der Startseite: erst Netz, offline der gespeicherte Start.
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

  // Schriften, Bilder, Styles, Skripte: aus dem Cache, sonst aus dem Netz (und dann hinein damit).
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res && res.ok) { try { await cache.put(req, res.clone()); } catch (e) { /* Cache voll oder gesperrt */ } }
      return res;
    } catch (err) {
      return Response.error();
    }
  })());
});
