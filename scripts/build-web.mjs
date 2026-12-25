// Baut die Web-Fassung (dist-web/) für Windows-App, Android-App, PWA und GitHub Pages.
// Aufruf: node scripts/build-web.mjs           → Startseite in dist-web/ + Spiel in dist-web/spiel/
//          node scripts/build-web.mjs --app      → nur das Spiel direkt in dist-web/ (für Windows- und Android-App)
//
// Schritte:
//  1. Version aus package.json in die Spieldateien schreiben (scripts/sync-version.mjs)
//  2. Spiel-Laufzeitdateien (index.html, js/, styles/, assets/, icons/, manifest.webmanifest) kopieren
//  3. sw.js für das Spiel erzeugen (Liste aller Spiel-Dateien + Versions-Cache)
//     – abgelegt im Spiel-Ausgabeordner und im Quellordner des Spiels (für server.js)
//  4. Ohne --app: Startseite aus landing/ in die Wurzel von dist-web/ kopieren und ihren sw.js erzeugen.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GAME_DIR, syncVersion } from './sync-version.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'dist-web');
const LANDING = path.join(ROOT, 'landing');
const TEMPLATE = path.join(ROOT, 'scripts', 'sw.template.js');
const APP_ONLY = process.argv.includes('--app');

// Alles, was das Spiel im Browser/WebView zur Laufzeit braucht.
// Die großen Quellordner (Musik/, Charaktere/, Monster designs/, Designs/) werden NICHT mitkopiert.
const RUNTIME_ITEMS = ['index.html', 'js', 'styles', 'assets', 'icons', 'manifest.webmanifest'];
const SKIP_NAMES = new Set(['.DS_Store', 'Thumbs.db', 'desktop.ini']);

function walk(dir, base = dir, list = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_NAMES.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, base, list);
    else if (entry.isFile()) list.push(path.relative(base, full).split(path.sep).join('/'));
  }
  return list;
}

function formatMb(bytes) {
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

function buildServiceWorker(templatePath, files, outFile) {
  const precache = ['./', ...files.map((f) => encodeURI(f))];
  const template = fs.readFileSync(templatePath, 'utf8');
  const sw = template
    .replace('__VERSION__', version)
    .replace('__PRECACHE__', JSON.stringify(precache, null, 2));
  fs.writeFileSync(outFile, sw, 'utf8');
}

let version = '';
function main() {
  version = syncVersion();

  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });

  // Spiel-Ausgabeordner: bei --app die Wurzel, sonst dist-web/spiel/
  const gameOut = APP_ONLY ? OUT : path.join(OUT, 'spiel');
  fs.mkdirSync(gameOut, { recursive: true });
  for (const item of RUNTIME_ITEMS) {
    const src = path.join(GAME_DIR, item);
    if (!fs.existsSync(src)) throw new Error(`Fehlende Spiel-Datei: ${item}`);
    fs.cpSync(src, path.join(gameOut, item), { recursive: true });
  }

  // Service Worker für das Spiel (relativ zu seinem Ordner).
  const gameFiles = walk(gameOut).filter((f) => f !== 'sw.js').sort();
  buildServiceWorker(TEMPLATE, gameFiles, path.join(gameOut, 'sw.js'));
  // Gleiche sw.js in den Quellordner legen, damit der lokale Server sie direkt ausliefert.
  fs.writeFileSync(path.join(GAME_DIR, 'sw.js'), fs.readFileSync(path.join(gameOut, 'sw.js'), 'utf8'));

  if (!APP_ONLY) {
    // Startseite in die Wurzel von dist-web/ kopieren (inkl. sw.js-Vorlage).
    fs.cpSync(LANDING, OUT, { recursive: true });
    // Version in die Startseite schreiben.
    const landingIndex = path.join(OUT, 'index.html');
    fs.writeFileSync(landingIndex, fs.readFileSync(landingIndex, 'utf8').replace(/__VERSION__/g, version), 'utf8');
    // Service Worker der Startseite (nur Dateien der Startseite, ohne spiel/).
    const landingFiles = walk(OUT)
      .filter((f) => f !== 'sw.js' && !f.startsWith('spiel/'))
      .sort();
    buildServiceWorker(path.join(LANDING, 'sw.js'), landingFiles, path.join(OUT, 'sw.js'));
  }

  let total = 0;
  const all = walk(OUT);
  for (const f of all) total += fs.statSync(path.join(OUT, f)).size;
  if (APP_ONLY) {
    console.log(`dist-web/ gebaut (App-Modus, Spiel in der Wurzel): ${all.length} Dateien, ${formatMb(total)}, Version ${version}`);
  } else {
    console.log(`dist-web/ gebaut: Startseite + spiel/ (${all.length} Dateien, ${formatMb(total)}, Version ${version})`);
  }
}

main();
