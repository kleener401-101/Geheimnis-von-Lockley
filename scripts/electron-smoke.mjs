// Startet die gebaute Electron-App im Testmodus (ohne sichtbares Fenster) und prüft das Ergebnis.
// Aufruf: node scripts/electron-smoke.mjs

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

let electronPath;
try {
  electronPath = require('electron');
} catch (e) {
  console.error('Electron ist nicht installiert. Bitte zuerst "npm install" ausführen.');
  process.exit(1);
}
if (typeof electronPath !== 'string') {
  console.error('Electron-Pfad konnte nicht ermittelt werden.');
  process.exit(1);
}

const outFile = path.join(os.tmpdir(), `lockley-smoke-${process.pid}.json`);
fs.rmSync(outFile, { force: true });

console.log('Starte Electron-Rauchtest (ohne Fenster) …');
const child = spawn(electronPath, [ROOT], {
  cwd: ROOT,
  env: { ...process.env, LOCKLEY_SMOKE: '1', LOCKLEY_SMOKE_OUT: outFile, ELECTRON_ENABLE_LOGGING: '0' },
  stdio: ['ignore', 'pipe', 'pipe'],
  windowsHide: true
});

let stdout = '';
let stderr = '';
child.stdout.on('data', (d) => { stdout += d.toString(); });
child.stderr.on('data', (d) => { stderr += d.toString(); });

const timeout = setTimeout(() => {
  console.error('Zeitüberschreitung (120 s). Electron-Rauchtest abgebrochen.');
  try { child.kill(); } catch (e) { /* egal */ }
  process.exit(1);
}, 120000);

child.on('exit', (code) => {
  clearTimeout(timeout);
  let result = null;
  try {
    result = JSON.parse(fs.readFileSync(outFile, 'utf8'));
  } catch (e) {
    if (stdout.trim()) console.log(stdout.trim());
    if (stderr.trim()) console.error(stderr.trim());
    console.error('Kein Testergebnis erhalten (Exit-Code ' + code + ').');
    process.exit(1);
  }
  fs.rmSync(outFile, { force: true });

  const c = result.checks || {};
  console.log('Ergebnis:');
  console.log('  Version im Spiel:     ' + c.titleVersion + ' (package.json: ' + pkg.version + (pkg.versionLabel ? ' ' + pkg.versionLabel : '') + ')');
  console.log('  Protokoll:            ' + c.protocol + '  ' + c.href);
  console.log('  Startbildschirm:      ' + c.screen + ' / Titel: ' + c.title);
  console.log('  Assets geladen:       ' + (c.assetsReady ? 'ja' : 'nein') + ' (NB.World: ' + (c.worldAssets ? 'ja' : 'nein') + ', NB.Game: ' + (c.hasGame ? 'ja' : 'nein') + ')');
  console.log('  Tileset (fetch):      ' + c.tilesetFetch);
  console.log('  Musik (fetch):        ' + c.musicFetch);
  console.log('  Monsterschrei (fetch): ' + c.cryFetch);
  console.log('  Speicher (localStorage): ' + c.storage + ' @ ' + c.storageOrigin);
  if (result.errors && result.errors.length) {
    console.log('  Fehler in der Konsole:');
    for (const err of result.errors) console.log('    - ' + err);
  }
  if (result.ok) {
    console.log('RAUCHTEST BESTANDEN');
    process.exit(0);
  } else {
    if (stderr.trim()) console.error(stderr.trim());
    console.error('RAUCHTEST FEHLGESCHLAGEN');
    process.exit(1);
  }
});
