// Prüft, ob package.json, js/version.js, sw.js und (falls gesetzt) der Git-Tag zusammenpassen.
// Aufruf: node scripts/check-version.mjs [v1.0.0]
// In GitHub Actions wird GITHUB_REF_NAME als Tag übergeben (z. B. v1.0.0).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GAME_DIR, readVersion } from './sync-version.mjs';

const version = readVersion();
const problems = [];

const versionJs = fs.readFileSync(path.join(GAME_DIR, 'js', 'version.js'), 'utf8');
if (!versionJs.includes(`g.NB_VERSION = '${version}'`)) {
  problems.push(`js/version.js passt nicht zu package.json (${version}). Bitte "npm run version:sync" ausführen.`);
}

const swPath = path.join(GAME_DIR, 'sw.js');
if (!fs.existsSync(swPath)) {
  problems.push('sw.js fehlt. Bitte "npm run build:web" ausführen.');
} else {
  const sw = fs.readFileSync(swPath, 'utf8');
  if (!sw.includes(`const VERSION = '${version}';`)) {
    problems.push(`sw.js passt nicht zu package.json (${version}). Bitte "npm run build:web" ausführen.`);
  }
}

const pkg = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'package.json'), 'utf8'));
if ((pkg.name || '') !== 'geheimnis-von-lockley') {
  problems.push('package.json hat einen unerwarteten Namen.');
}

// Tag prüfen: Argument oder Umgebungsvariable (nur bei Tag-Builds gesetzt).
const tag = (process.argv[2] || process.env.TAG_NAME || '').trim();
if (tag) {
  const expected = 'v' + version;
  if (tag !== expected) {
    problems.push(`Git-Tag "${tag}" passt nicht zur Version in package.json (erwartet: ${expected}).`);
  }
}

if (problems.length) {
  for (const p of problems) console.error('FEHLER: ' + p);
  process.exit(1);
}
console.log(`Version OK: ${version}${tag ? ` (Tag ${tag})` : ''}`);
