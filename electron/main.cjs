'use strict';

/*
 * Electron-Hauptprozess für die Windows-App von „Geheimnis von Lockley“.
 *
 * Die Spiel-Dateien liegen in dist-web/ (wird von scripts/build-web.mjs erzeugt) und
 * werden über das eigene Protokoll lockley://app/... ausgeliefert. Damit funktionieren
 * fetch(), Web-Audio, localStorage und Spielstände genau wie im Browser – ganz ohne
 * Server und ohne Internet.
 *
 * Testmodus (ohne Fenster): Umgebungsvariable LOCKLEY_SMOKE=1 setzen. Dann prüft die App
 * das Laden der Spiel-Dateien, Spielstand-Speicher und Musik und schreibt das Ergebnis
 * als JSON nach LOCKLEY_SMOKE_OUT (Pfad) bzw. in die Konsole.
 */

const { app, BrowserWindow, protocol, Menu, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const APP_ROOT = path.join(__dirname, '..', 'dist-web');
const SCHEME = 'lockley';
const HOST = 'app';
const START_URL = `${SCHEME}://${HOST}/index.html`;
const SMOKE = process.env.LOCKLEY_SMOKE === '1';
const SMOKE_OUT = process.env.LOCKLEY_SMOKE_OUT || '';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.txt': 'text/plain; charset=utf-8'
};

// Eigene, sichere und fetch-fähige URL für das Spiel (nötig, damit fetch() und localStorage gehen).
protocol.registerSchemesAsPrivileged([
  {
    scheme: SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      corsEnabled: true,
      codeCache: true
    }
  }
]);

function resolveAssetPath(rawUrl) {
  let rel;
  try {
    const u = new URL(rawUrl);
    if (u.hostname !== HOST) return null;
    rel = decodeURIComponent(u.pathname);
  } catch (e) {
    return null;
  }
  if (!rel || rel === '/') rel = '/index.html';
  const full = path.normalize(path.join(APP_ROOT, rel));
  if (full !== APP_ROOT && !full.startsWith(APP_ROOT + path.sep)) return null;
  return full;
}

function registerProtocol() {
  protocol.handle(SCHEME, async (request) => {
    const file = resolveAssetPath(request.url);
    if (!file) return new Response('Forbidden', { status: 403 });
    try {
      const data = await fs.promises.readFile(file);
      const ext = path.extname(file).toLowerCase();
      return new Response(new Uint8Array(data), {
        status: 200,
        headers: {
          'Content-Type': MIME[ext] || 'application/octet-stream',
          'Cache-Control': 'no-cache',
          'X-Content-Type-Options': 'nosniff'
        }
      });
    } catch (e) {
      return new Response('Not Found', { status: 404 });
    }
  });
}

let mainWindow = null;

function createWindow() {
  const iconPath = path.join(__dirname, '..', 'build', 'icon.ico');
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 800,
    minHeight: 450,
    show: false,
    backgroundColor: '#07050c',
    title: 'Geheimnis von Lockley',
    autoHideMenuBar: true,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false
    }
  });

  mainWindow.once('ready-to-show', () => {
    if (!SMOKE) mainWindow.show();
  });

  // Keine externen Fenster oder Navigationen zulassen – das Spiel bleibt komplett offline.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(`${SCHEME}://${HOST}/`)) event.preventDefault();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  if (SMOKE) runSmokeTest(mainWindow);
  mainWindow.loadURL(START_URL);
}

/* ---------- Rauchtest (LOCKLEY_SMOKE=1): prüft die App ohne sichtbares Fenster ---------- */

function finishSmoke(result) {
  const text = JSON.stringify(result, null, 2);
  if (SMOKE_OUT) {
    try {
      fs.writeFileSync(SMOKE_OUT, text, 'utf8');
    } catch (e) {
      console.error('SMOKE_OUT konnte nicht geschrieben werden:', e);
    }
  }
  console.log('SMOKE_RESULT ' + text);
  app.exit(result.ok ? 0 : 1);
}

function runSmokeTest(win) {
  const errors = [];
  const result = { ok: false, version: null, checks: {}, errors };

  win.webContents.on('console-message', (event) => {
    const level = typeof event === 'object' && event.level !== undefined ? event.level : arguments[1];
    const message = typeof event === 'object' && event.message !== undefined ? event.message : arguments[2];
    if (level === 'error' || level === 3) errors.push(String(message));
  });
  win.webContents.on('render-process-gone', (_e, details) => {
    errors.push('render-process-gone: ' + (details && details.reason));
    finishSmoke(result);
  });
  win.webContents.on('did-fail-load', (_e, code, desc) => {
    errors.push('did-fail-load: ' + code + ' ' + desc);
    finishSmoke(result);
  });

  win.webContents.once('did-finish-load', async () => {
    const timer = setTimeout(() => {
      errors.push('Zeitüberschreitung beim Rauchtest');
      finishSmoke(result);
    }, 45000);
    try {
      const info = await win.webContents.executeJavaScript(`(async () => {
        const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        const out = {};
        out.protocol = location.protocol;
        out.href = location.href;
        for (let i = 0; i < 120; i++) {
          if (window.NB && NB.WorldAssets && NB.WorldAssets.ready) break;
          await sleep(100);
        }
        out.version = window.NB_VERSION || null;
        out.versionLabel = window.NB_VERSION_LABEL || null;
        out.titleVersion = (document.querySelector('.title-version') || {}).textContent || null;
        out.title = document.title;
        out.screen = (document.querySelector('.screen.on') || {}).id || null;
        out.assetsReady = !!(window.NB && NB.WorldAssets && NB.WorldAssets.ready);
        out.worldAssets = !!(window.NB && NB.World);
        out.hasGame = !!(window.NB && NB.Game);
        try {
          const r = await fetch('assets/images/world/tilesets/pilz.json');
          out.tilesetFetch = r.ok ? 'ok' : 'http-' + r.status;
        } catch (e) { out.tilesetFetch = 'err:' + e.message; }
        try {
          const r = await fetch('assets/audio/music/nebelhain.mp3');
          const buf = await r.arrayBuffer();
          out.musicFetch = r.ok && buf.byteLength > 100000 ? 'ok:' + buf.byteLength : 'bad:' + r.status + ':' + buf.byteLength;
        } catch (e) { out.musicFetch = 'err:' + e.message; }
        try {
          const r = await fetch('assets/audio/cries/banshee-shriek.ogg');
          const buf = await r.arrayBuffer();
          out.cryFetch = r.ok && buf.byteLength > 1000 ? 'ok:' + buf.byteLength : 'bad:' + r.status + ':' + buf.byteLength;
        } catch (e) { out.cryFetch = 'err:' + e.message; }
        try {
          localStorage.setItem('lockley.smoke.test', 'gespeichert');
          out.storage = localStorage.getItem('lockley.smoke.test') === 'gespeichert' ? 'ok' : 'bad';
          localStorage.removeItem('lockley.smoke.test');
        } catch (e) { out.storage = 'err:' + e.message; }
        out.storageOrigin = location.origin;
        return out;
      })()`);
      clearTimeout(timer);
      result.version = info.version;
      result.checks = info;
      const versionOk = !!info.version && info.titleVersion.trim() === 'Version ' + (info.versionLabel || ('v' + info.version));
      result.ok = info.protocol === 'lockley:'
        && info.assetsReady && info.hasGame
        && info.screen === 'title-screen'
        && info.tilesetFetch === 'ok'
        && String(info.musicFetch).startsWith('ok:')
        && String(info.cryFetch).startsWith('ok:')
        && info.storage === 'ok'
        && versionOk
        && errors.length === 0;
      if (!versionOk) errors.push('Versionsanzeige stimmt nicht: ' + info.titleVersion);
      finishSmoke(result);
    } catch (e) {
      clearTimeout(timer);
      errors.push('executeJavaScript: ' + (e && e.message ? e.message : String(e)));
      finishSmoke(result);
    }
  });
}

/* ---------- App-Start ---------- */

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    registerProtocol();
    Menu.setApplicationMenu(null);
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
