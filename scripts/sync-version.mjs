// Schreibt die Version aus der Root-package.json in die Spieldateien.
// Aufruf: node scripts/sync-version.mjs
// Wird von build-web.mjs, electron:start und den GitHub-Actions-Workflows aufgerufen.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const GAME_DIR = path.join(ROOT, 'Geheimniss von Lockley');
export const PKG_PATH = path.join(ROOT, 'package.json');
export const ANDROID_GRADLE = path.join(ROOT, 'android', 'app', 'build.gradle');

const SEMVER = /^(\d+)\.(\d+)\.(\d+)(?:[-+][0-9A-Za-z.-]+)?$/;

function readPkg() {
  return JSON.parse(fs.readFileSync(PKG_PATH, 'utf8'));
}

export function readVersion() {
  const v = String(readPkg().version || '').trim();
  if (!SEMVER.test(v)) {
    throw new Error(`Ungültige Version in package.json: "${v}" (erwartet z. B. 0.5.0)`);
  }
  return v;
}

// Anzeige-Text fürs Spiel, z. B. "v0.5.0 Beta" (versionLabel in package.json, optional).
export function readVersionLabel() {
  const pkg = readPkg();
  const v = readVersion();
  const suffix = String(pkg.versionLabel || '').trim();
  return 'v' + v + (suffix ? ' ' + suffix : '');
}

export function androidVersionCode(version) {
  const m = SEMVER.exec(version);
  return Number(m[1]) * 10000 + Number(m[2]) * 100 + Number(m[3]);
}

export function syncVersion() {
  const version = readVersion();
  const label = readVersionLabel();

  // 1) Version fürs Spiel (Titelbildschirm + Menü): Geheimniss von Lockley/js/version.js
  const versionJs = `/* Diese Datei wird von scripts/sync-version.mjs aus package.json erzeugt. Nicht von Hand ändern. */
(function (g) {
  g.NB_VERSION = '${version}';
  g.NB_VERSION_LABEL = '${label}';
  var fill = function () {
    var els = document.querySelectorAll('.js-version');
    for (var i = 0; i < els.length; i++) els[i].textContent = g.NB_VERSION_LABEL || ('v' + g.NB_VERSION);
  };
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fill); else fill();
  }
})(typeof window !== 'undefined' ? window : self);
`;
  fs.writeFileSync(path.join(GAME_DIR, 'js', 'version.js'), versionJs, 'utf8');

  // 2) Android-Projekt (falls schon vorhanden): versionName + versionCode in build.gradle
  if (fs.existsSync(ANDROID_GRADLE)) {
    let gradle = fs.readFileSync(ANDROID_GRADLE, 'utf8');
    const before = gradle;
    gradle = gradle.replace(/versionName\s+"[^"]*"/, `versionName "${version}"`);
    gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${androidVersionCode(version)}`);
    if (gradle !== before) fs.writeFileSync(ANDROID_GRADLE, gradle, 'utf8');
  }

  return version;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const version = syncVersion();
  console.log(`Version ${readVersionLabel()} → js/version.js${fs.existsSync(ANDROID_GRADLE) ? ' + android/app/build.gradle' : ''}`);
}
