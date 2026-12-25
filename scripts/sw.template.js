/* Service Worker für „Geheimnis von Lockley“ (PWA, Offline-Betrieb).
 * Diese Datei wird von scripts/build-web.mjs aus scripts/sw.template.js erzeugt. Nicht von Hand ändern.
 *
 * Ablauf:
 *  - Bei der Installation wird nur der kleine Kern geladen (Startseite, JS, CSS, Icons, Manifest).
 *    Jede Datei wird einzeln geladen. Ein Fehler oder eine Drosselung (HTTP 429) bricht die Installation nicht ab.
 *  - Die großen Dateien (Bilder, Musik, Schriften) werden danach nach und nach im Hintergrund geladen:
 *    langsam und mit Wiederholung, damit GitHub Pages nicht drosselt. Was das Spiel gerade braucht,
 *    kommt sofort in den Cache (siehe fetch).
 *  - Beim Versionswechsel bleibt der alte Cache als Rückfallquelle erhalten, bis der neue vollständig ist.
 *  - Seitenaufrufe gehen erst ins Netz (frische Version); offline kommt die gespeicherte Startseite.
 *  - Alle Pfade sind relativ, damit der Service Worker auch unter einem Unterpfad (GitHub Pages) läuft.
 */
const VERSION = '__VERSION__';
const CACHE_NAME = 'lockley-v' + VERSION;
const PRECACHE = __PRECACHE__;

const CORE = PRECACHE.filter((u) => u === './' || u === 'index.html' || u === 'manifest.webmanifest' || /^(js|styles|icons)\//.test(u));
const REST = PRECACHE.filter((u) => CORE.indexOf(u) === -1);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function oldCacheKeys() {
  try {
    const keys = await caches.keys();
    return keys.filter((k) => k.indexOf('lockley-v') === 0 && k !== CACHE_NAME);
  } catch (e) {
    return [];
  }
}

async function removeOldCaches() {
  const keys = await oldCacheKeys();
  await Promise.all(keys.map((k) => caches.delete(k)));
}

// Holt eine Anfrage aus dem Netz. Bei Drosselung (429) oder vorübergehendem Serverfehler (5xx) wird kurz gewartet und erneut versucht.
async function fetchWithRetry(req, tries) {
  tries = tries || 3;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(req);
      if (res && res.ok) return res;
      if (res && (res.status === 429 || res.status >= 500) && i < tries - 1) { await sleep(700 * (i + 1)); continue; }
      return res;
    } catch (e) {
      if (i >= tries - 1) throw e;
      await sleep(700 * (i + 1));
    }
  }
  return Response.error();
}

// Lädt eine Adresse einzeln in den Cache. Bei Drosselung (429) oder Serverfehler wird gewartet und erneut versucht.
async function cacheUrl(cache, url, tries) {
  tries = tries || 3;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (res && res.ok) { await cache.put(url, res.clone()); return true; }
      if (res && (res.status === 429 || res.status >= 500)) { await sleep(2500 * (i + 1)); continue; }
      return false;
    } catch (e) {
      await sleep(1200 * (i + 1));
    }
  }
  return false;
}

// Sucht eine Datei im aktuellen oder in einem älteren Cache und übernimmt sie in den aktuellen Cache.
async function matchAny(cache, url) {
  const hit = await cache.match(url, { ignoreSearch: true });
  if (hit) return hit;
  for (const key of await oldCacheKeys()) {
    try {
      const old = await caches.open(key);
      const res = await old.match(url, { ignoreSearch: true });
      if (res) { await cache.put(url, res.clone()); return res; }
    } catch (e) { /* alten Cache weiter versuchen */ }
  }
  return null;
}

// Lädt die großen Dateien nach und nach (gedrosselt). Läuft nur, solange der Browser den Worker am Leben hält.
let fillCursor = 0;
let fillRunning = null;
function fillCache(maxMs, maxFiles) {
  if (fillRunning) return fillRunning;
  fillRunning = (async () => {
    const cache = await caches.open(CACHE_NAME);
    const t0 = Date.now();
    let loaded = 0, failed = 0;
    while (fillCursor < REST.length) {
      const url = REST[fillCursor];
      if (await matchAny(cache, url)) { fillCursor++; continue; }
      if (loaded >= maxFiles || Date.now() - t0 > maxMs) return false;
      if (!(await cacheUrl(cache, url, 2))) failed++;
      fillCursor++;
      loaded++;
      await sleep(110);
    }
    // Erst wenn alle Dateien da sind, den vorherigen Cache löschen. Fehlende Dateien werden später erneut versucht.
    if (failed) { fillCursor = 0; return false; }
    await removeOldCaches();
    return true;
  })().catch(() => false).finally(() => { fillRunning = null; });
  return fillRunning;
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Kern-Dateien mit begrenzter Parallelität laden; einzelne Fehler brechen die Installation nicht ab.
    let i = 0;
    const worker = async () => {
      while (i < CORE.length) {
        const url = CORE[i++];
        if (!(await matchAny(cache, url))) await cacheUrl(cache, url, 4);
        await sleep(40);
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    await self.clients.claim();
    await fillCache(15000, 40);
  })());
});

// Die Seite bittet alle paar Sekunden darum, weitere Dateien nachzuladen (solange sie online geöffnet ist).
self.addEventListener('message', (event) => {
  if (!event.data || event.data.type !== 'fill-cache') return;
  event.waitUntil(fillCache(3800, 40));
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
        return await fetchWithRetry(req, 2);
      } catch (err) {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match('index.html')) || (await cache.match('./')) || Response.error();
      }
    })());
    return;
  }

  // Alle Spieldateien: aus dem Cache (auch aus dem vorherigen Stand), im Hintergrund aktualisieren.
  // Fehlt eine Datei, wird sie aus dem Netz geladen und gespeichert. Nebenbei füllt sich der Cache weiter.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await matchAny(cache, req);
    if (cached) {
      event.waitUntil((async () => {
        try {
          const res = await fetch(req);
          if (res && res.ok) await cache.put(req, res.clone());
        } catch (e) { /* offline: gespeicherte Datei bleibt */ }
        await fillCache(2500, 6);
      })());
      return cached;
    }
    try {
      const res = await fetchWithRetry(req, 3);
      if (res && res.ok) { try { await cache.put(req, res.clone()); } catch (e) { /* Cache voll oder gesperrt */ } }
      return res;
    } catch (err) {
      return Response.error();
    }
  })());
});
