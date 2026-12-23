// Baut die Web-Fassung (dist-web/) für Windows-App, Android-App und PWA.
// Aufruf: node scripts/build-web.mjs
//
// Schritte:
//  1. Version aus package.json in die Spieldateien schreiben (scripts/sync-version.mjs)
//  2. Nur die Laufzeit-Dateien des Spiels nach dist-web/ kopieren
//     (index.html, js/, styles/, assets/, icons/, manifest.webmanifest)
//  3. sw.js für PWA-Offline-Betrieb erzeugen (Liste aller Dateien + Versions-Cache)
//     – abgelegt in dist-web/ und im Quellordner des Spiels (für server.js / GitHub Pages)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GAME_DIR, syncVersion } from './sync-version.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'dist-web');
const TEMPLATE = path.join(ROOT, 'scripts', 'sw.template.js');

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

function main() {
  const version = syncVersion();

  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });

  for (const item of RUNTIME_ITEMS) {
    const src = path.join(GAME_DIR, item);
    if (!fs.existsSync(src)) throw new Error(`Fehlende Spiel-Datei: ${item}`);
    fs.cpSync(src, path.join(OUT, item), { recursive: true });
  }

  // Service-Worker-Vorlage nach dist-web kopieren und Precache-Liste erzeugen.
  const files = walk(OUT).filter((f) => f !== 'sw.js').sort();
  const precache = ['./', ...files.map((f) => encodeURI(f))];
  const template = fs.readFileSync(TEMPLATE, 'utf8');
  const sw = template
    .replace('__VERSION__', version)
    .replace('__PRECACHE__', JSON.stringify(precache, null, 2));
  fs.writeFileSync(path.join(OUT, 'sw.js'), sw, 'utf8');
  // Gleiche sw.js in den Quellordner legen, damit der lokale Server und GitHub Pages sie direkt ausliefern.
  fs.writeFileSync(path.join(GAME_DIR, 'sw.js'), sw, 'utf8');

  let total = 0;
  for (const f of walk(OUT)) total += fs.statSync(path.join(OUT, f)).size;
  console.log(`dist-web/ gebaut: ${files.length + 1} Dateien, ${formatMb(total)}, Version ${version}`);
}

main();
