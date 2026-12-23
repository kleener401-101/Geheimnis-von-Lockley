// Baut build/icon.ico aus den PNG-Größen, die scripts/make-icons.ps1 erzeugt hat.
// Aufruf: node scripts/make-ico.mjs
// ICO-Dateien dürfen PNG-Bilder enthalten (Windows Vista und neuer, electron-builder).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(ROOT, 'build');
const SIZES = [256, 128, 64, 48, 32, 16];

const pngs = SIZES.map((size) => {
  const file = path.join(BUILD, `icon-${size}.png`);
  if (!fs.existsSync(file)) throw new Error('Fehlt: ' + file + ' (zuerst scripts/make-icons.ps1 ausführen)');
  return { size, data: fs.readFileSync(file) };
});

const headerSize = 6 + 16 * pngs.length;
const header = Buffer.alloc(headerSize);
header.writeUInt16LE(0, 0); // reserved
header.writeUInt16LE(1, 2); // type: icon
header.writeUInt16LE(pngs.length, 4);

let offset = headerSize;
pngs.forEach(({ size, data }, i) => {
  const o = 6 + i * 16;
  header.writeUInt8(size >= 256 ? 0 : size, o); // width (0 = 256)
  header.writeUInt8(size >= 256 ? 0 : size, o + 1); // height
  header.writeUInt8(0, o + 2); // palette colors
  header.writeUInt8(0, o + 3); // reserved
  header.writeUInt16LE(1, o + 4); // color planes
  header.writeUInt16LE(32, o + 6); // bits per pixel
  header.writeUInt32LE(data.length, o + 8);
  header.writeUInt32LE(offset, o + 12);
  offset += data.length;
});

const out = path.join(BUILD, 'icon.ico');
fs.writeFileSync(out, Buffer.concat([header, ...pngs.map((p) => p.data)]));
console.log('build/icon.ico geschrieben (' + SIZES.join(', ') + ' px)');
