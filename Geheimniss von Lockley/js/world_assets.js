/* Geheimnis von Lockley – PixelLab Welt-Assets: lädt Kachelsätze, Wahrzeichen, Häuser und Requisiten aus assets/images/world/. */
(function () {
  'use strict';
  const NB = (window.NB = window.NB || {});
  const Art = NB.Art, T = Art.T;
  const BASE = 'assets/images/world/';

  const WA = (NB.WorldAssets = {
    ready: false,
    tiles: {},      // tileId -> true sobald PixelLab-Kacheln geladen sind
    wang: {},       // tilesetName -> { lower, upper, byMask }
    landmarks: {},  // 'lm_<town>' -> Image
    houses: {},     // '<town>' -> [Image, Image]
    props: {},      // propKey -> { img, dw, dh }
    npcSprites: {}, // npcId -> { down:[img,img,img], up:[...], left:[...], right:[...] }
    townList: ['nebelhain', 'kiefernklamm', 'moorfurt', 'graugrat', 'blackwater', 'thornbury', 'ashford', 'toadwick']
  });

  function loadImg(url) {
    return new Promise((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }

  function loadJson(url) {
    return fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  }

  function slice32(img, box, flipX, flipY) {
    const c = document.createElement('canvas');
    c.width = 32; c.height = 32;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    if (flipX || flipY) {
      x.save();
      x.translate(flipX ? 32 : 0, flipY ? 32 : 0);
      x.scale(flipX ? -1 : 1, flipY ? -1 : 1);
      x.drawImage(img, box.x, box.y, box.width, box.height, 0, 0, 32, 32);
      x.restore();
    } else {
      x.drawImage(img, box.x, box.y, box.width, box.height, 0, 0, 32, 32);
    }
    return c;
  }

  function makeVariants(img, box, allowFlipY) {
    const arr = [slice32(img, box, false, false), slice32(img, box, true, false)];
    if (allowFlipY) arr.push(slice32(img, box, false, true));
    return arr;
  }

  function buildWangMap(img, meta) {
    if (!img || !meta || !meta.tileset_data || !meta.tileset_data.tiles) return null;
    const byMask = {};
    let lowerBox = null, upperBox = null;
    for (const t of meta.tileset_data.tiles) {
      const cc = t.corners;
      if (!cc) continue;
      // Bitmask: NW=8, NE=4, SW=2, SE=1 (1 = upper, 0 = lower)
      const mask = (cc.NW === 'upper' ? 8 : 0) | (cc.NE === 'upper' ? 4 : 0) | (cc.SW === 'upper' ? 2 : 0) | (cc.SE === 'upper' ? 1 : 0);
      byMask[mask] = slice32(img, t.bounding_box, false, false);
      if (mask === 0) lowerBox = t.bounding_box;
      if (mask === 15) upperBox = t.bounding_box;
    }
    return { byMask, lowerBox, upperBox };
  }

  // PixelLab-Requisiten mit logischen Zielmaßen (HD = 2 -> bis zu 2x schärfer auf dem Canvas)
  const PROP_SPECS = {
    bigTree:       { dw: 44, dh: 66 },
    deadTree:      { dw: 42, dh: 62 },
    mushroomTree:  { dw: 46, dh: 66 },
    ruinArch:      { dw: 48, dh: 60 },
    obelisk:       { dw: 26, dh: 52 },
    gravestone:    { dw: 32, dh: 38 },
    scarecrow:     { dw: 30, dh: 42 },
    shipwreck:     { dw: 58, dh: 46 },
    boulder:       { dw: 38, dh: 28 },
    crystals:      { dw: 32, dh: 44 },
    statue:        { dw: 30, dh: 52 },
    well:          { dw: 34, dh: 44 },
    cart:          { dw: 44, dh: 38 },
    lavaVent:      { dw: 40, dh: 30 },
    standingStone: { dw: 24, dh: 44 },
    sign:          { dw: 20, dh: 26 },
    lamp:          { dw: 18, dh: 36 },
    fountain:      { dw: 36, dh: 36 },
    gate:          { dw: 38, dh: 56 },
    // Neue stadt-eigene Requisiten (PixelLab)
    ravenPost:     { dw: 22, dh: 38 },
    crowCage:      { dw: 22, dh: 38 },
    shrine:        { dw: 24, dh: 40 },
    coffin:        { dw: 22, dh: 38 },
    woodPile:      { dw: 34, dh: 28 },
    treeStump:     { dw: 30, dh: 26 },
    herbRack:      { dw: 32, dh: 34 },
    rowboat:       { dw: 46, dh: 26 },
    fishRack:      { dw: 28, dh: 40 },
    moorCross:     { dw: 18, dh: 36 },
    brazier:       { dw: 20, dh: 34 },
    sled:          { dw: 36, dh: 26 },
    iceSpikes:     { dw: 26, dh: 38 },
    anchor:        { dw: 28, dh: 40 },
    traps:         { dw: 30, dh: 30 },
    buoy:          { dw: 20, dh: 36 },
    beeSkep:       { dw: 24, dh: 36 },
    peatStack:     { dw: 32, dh: 28 },
    sundial:       { dw: 22, dh: 38 },
    anvil:         { dw: 30, dh: 28 },
    coalPile:      { dw: 36, dh: 26 },
    moltenPot:     { dw: 30, dh: 30 },
    brewCauldron:  { dw: 30, dh: 30 },
    glowShrooms:   { dw: 28, dh: 36 },
    frogStatue:    { dw: 24, dh: 36 }
  };

  function mirrorImage(img) {
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    x.translate(img.width, 0); x.scale(-1, 1); x.drawImage(img, 0, 0);
    return c;
  }

  function npcSpriteSet(img, dir) {
    const base = [img, img, img];
    if (dir === 'left' || dir === 'right') {
      const mir = [mirrorImage(img), mirrorImage(img), mirrorImage(img)];
      return dir === 'left'
        ? { down: base, up: base, left: base, right: mir }
        : { down: base, up: base, right: base, left: mir };
    }
    return { down: base, up: base, left: base, right: base };
  }

  // Kachelsatz-Zuordnung zu den bestehenden Kachel-IDs
  const TILESET_MAP = [
    { name: 'wiesen',  lower: [T.STREET, T.PLAZA, T.PATH], upper: [T.GRASS], flipY: true },
    { name: 'wald',    lower: [], upper: [T.DARKGRASS], flipY: true },
    { name: 'moor',    lower: [T.WATER], upper: [T.MARSH], flipY: false },
    { name: 'schnee',  lower: [T.SNOW_PLAZA, T.SNOW_PATH], upper: [T.SNOW], flipY: true },
    { name: 'kueste',  lower: [], upper: [T.SAND], flipY: true },
    { name: 'heide',   lower: [T.HEATH_STREET], upper: [T.HEATHER], flipY: true },
    { name: 'asche',   lower: [T.LAVA], upper: [T.ASH], flipY: false },
    { name: 'pilz',    lower: [T.MYCEL_STREET], upper: [T.MYCEL], flipY: true },
    { name: 'schloss', lower: [T.CFLOOR], upper: [T.CCARPET], flipY: false }
  ];

  // ===== Hohes Gras: aus der PixelLab-Bodenkachel + passenden Halmen, an offenen Rändern ausgefranst =====
  const TALL_THEMES = {
    wiesen: { floor: T.GRASS,     tall: T.TALL,         type: 'grass' },
    wald:   { floor: T.DARKGRASS, tall: T.TALL,         type: 'grass' },
    moor:   { floor: T.MARSH,     tall: T.MARSH_TALL,   type: 'reed' },
    schnee: { floor: T.SNOW,      tall: T.SNOW_TALL,    type: 'frost' },
    kueste: { floor: T.SAND,      tall: T.DUNE_TALL,    type: 'dune' },
    heide:  { floor: T.HEATHER,   tall: T.HEATHER_TALL, type: 'heather' },
    asche:  { floor: T.ASH,       tall: T.ASH_TALL,     type: 'ash' },
    pilz:   { floor: T.MYCEL,     tall: T.MYCEL_TALL,   type: 'spore' }
  };
  WA.tallGrass = {}; // theme -> { floorTile, tallTile, frames: [variante][maske] }
  const upperSrc = {};

  function rng32(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash2(a, b, c) {
    let h = (a * 374761393 + b * 668265263 + c * 1274126177) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function rgbHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
    if (mx === mn) return [0, 0, l];
    const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h / 6, s, l];
  }
  function hsl(h, s, l, a) {
    const hh = Math.round((((h % 1) + 1) % 1) * 360);
    const ss = Math.round(Math.min(1, Math.max(0, s)) * 100);
    const ll = Math.round(Math.min(1, Math.max(0, l)) * 100);
    return a == null ? 'hsl(' + hh + ',' + ss + '%,' + ll + '%)' : 'hsla(' + hh + ',' + ss + '%,' + ll + '%,' + a + ')';
  }

  // Farbpalette aus der durchschnittlichen Bodenfarbe des Kachelsatzes ableiten, damit die Halme zum Untergrund passen
  function tallPalette(avg, type) {
    const [h, s, l] = rgbHsl(avg[0], avg[1], avg[2]);
    const P = {
      deep:   hsl(h - 0.01, s * 1.1 + 0.04, Math.max(0.04, l * 0.44)),
      shadow: hsl(h - 0.01, s * 1.15 + 0.05, Math.max(0.07, l * 0.66)),
      mid:    hsl(h,        s * 1.25 + 0.07, Math.min(0.9, l + 0.055)),
      light:  hsl(h + 0.01, s * 1.2 + 0.07, Math.min(0.94, l * 1.1 + 0.13)),
      tip:    hsl(h + 0.02, s * 1.05 + 0.07, Math.min(0.97, l * 1.25 + 0.27))
    };
    if (type === 'heather') { P.tip = '#ffc8ee'; P.bloom = '#d98ae0'; P.bloom2 = '#ff9fd8'; }
    if (type === 'ash') { P.tip = hsl(h, 0.1, Math.min(0.85, l * 1.5 + 0.2)); P.ember = '#ff9a44'; P.ember2 = '#ffd27a'; }
    if (type === 'spore') { P.tip = '#9fe8dc'; P.glow = '#8fe6d8'; }
    if (type === 'frost') { P.tip = '#f4fbff'; }
    if (type === 'reed') { P.head = '#8a6038'; P.head2 = '#5f4226'; P.tip = '#c9a35a'; }
    if (type === 'dune') { P.tip = hsl(0.11, s * 0.9 + 0.12, Math.min(0.95, l * 1.3 + 0.25)); }
    return P;
  }

  function tallClumps(seed, type) {
    const rnd = rng32(seed), out = [];
    const count = type === 'reed' ? 10 : type === 'heather' ? 14 : 13;
    for (let i = 0; i < 40 && out.length < count; i++) {
      const bx = 2 + rnd() * 27, by = 10 + rnd() * 20;
      const hgt = type === 'reed' ? 11 + rnd() * 7 : type === 'heather' ? 4 + rnd() * 4 : type === 'dune' ? 8 + rnd() * 6 : 6 + rnd() * 7;
      out.push({ bx, by, h: hgt, n: 3 + ((rnd() * 4) | 0), lean: (rnd() - 0.5) * 5, seed: (rnd() * 2147483647) | 0 });
    }
    out.sort((a, b) => a.by - b.by);
    return out;
  }

  function edgeDist(x, y, mask) {
    let d = 32;
    if (mask & 1) d = Math.min(d, y);
    if (mask & 2) d = Math.min(d, 31 - x);
    if (mask & 4) d = Math.min(d, 31 - y);
    if (mask & 8) d = Math.min(d, x);
    return d;
  }

  function paintClump(g, c, pal, type) {
    const r = rng32(c.seed | 0), n = c.n, tips = [];
    for (let k = 0; k < n; k++) {
      const kk = k - (n - 1) / 2;
      const rootX = c.bx + kk * 1.1 + (r() - 0.5) * 0.8;
      const rootY = c.by + Math.abs(kk) * 0.35;
      const len = Math.max(3, c.h * (1 - Math.abs(kk) * 0.08) * (0.82 + r() * 0.36));
      const fan = kk * 1.9 + c.lean * (len / c.h);
      const tipX = rootX + fan * 1.25, tipY = rootY - len;
      const cx = rootX + (tipX - rootX) * 0.18, cy = rootY - len * 0.6;
      const steps = Math.max(5, Math.round(len * 1.4));
      for (let s = 0; s <= steps; s++) {
        const u = s / steps, iu = 1 - u;
        const px = Math.round(iu * iu * rootX + 2 * iu * u * cx + u * u * tipX);
        const py = Math.round(iu * iu * rootY + 2 * iu * u * cy + u * u * tipY);
        const col = u < 0.32 ? pal.shadow : u < 0.64 ? pal.mid : u < 0.9 ? pal.light : pal.tip;
        g.fillStyle = col; g.fillRect(px, py, 1, 1);
        if (u < 0.42) { g.fillStyle = pal.deep; g.fillRect(px + 1, py, 1, 1); }
      }
      tips.push({ x: Math.round(tipX), y: Math.round(tipY), len });
    }
    // Themenspezifische Spitzen (Katzenschweife, Glocken, Glut, Sporen …)
    if (type === 'reed') {
      for (let t = 0; t < Math.min(2, tips.length); t++) {
        const tp = tips[tips.length - 1 - t];
        g.fillStyle = pal.head2; g.fillRect(tp.x - 1, tp.y + 1, 3, 5);
        g.fillStyle = pal.head; g.fillRect(tp.x - 1, tp.y + 1, 2, 4);
        g.fillStyle = pal.tip; g.fillRect(tp.x, tp.y, 1, 1);
      }
    } else if (type === 'heather') {
      for (let t = 0; t < Math.min(2, tips.length); t++) {
        const tp = tips[t];
        g.fillStyle = pal.bloom; g.fillRect(tp.x - 1, tp.y, 3, 2);
        g.fillStyle = pal.bloom2; g.fillRect(tp.x, tp.y - 1, 1, 1); g.fillRect(tp.x - 1, tp.y + 1, 1, 1);
      }
    } else if (type === 'ash') {
      const tp = tips[tips.length - 1];
      g.fillStyle = pal.ember; g.fillRect(tp.x, tp.y - 1, 1, 2);
      g.fillStyle = pal.ember2; g.fillRect(tp.x, tp.y - 1, 1, 1);
    } else if (type === 'spore') {
      const tp = tips[tips.length - 1];
      g.fillStyle = pal.glow; g.fillRect(tp.x, tp.y, 1, 1);
      g.fillRect(tp.x + 2, tp.y + 3, 1, 1);
    }
  }

  function paintTallFrame(g, clumps, mask, pal, type, vi) {
    // Dichtere, dunklere Basis für Tiefe (nur abseits offener Kanten)
    for (let y = 18; y < 32; y++) for (let x = 0; x < 32; x++) {
      const d = edgeDist(x, y, mask);
      if (d <= 2 + ((hash2(x, y, vi + 5) * 4) | 0)) continue;
      const a = Math.min(0.32, (y - 17) * 0.045);
      g.fillStyle = 'rgba(4,10,10,' + a.toFixed(3) + ')';
      g.fillRect(x, y, 1, 1);
    }
    // Hauptporsten: an offenen Kanten dünnen sie unregelmäßig aus
    for (let idx = 0; idx < clumps.length; idx++) {
      const c = clumps[idx];
      const d = edgeDist(c.bx, c.by, mask);
      if (d < 1.5 + hash2(idx * 7 + 1, mask + 3, vi) * 4.5) continue;
      paintClump(g, c, pal, type);
    }
    // Kleine Saum-Halme direkt an offenen Kanten, damit keine gerade Kante entsteht
    for (let e = 0; e < 4; e++) {
      const bit = 1 << e;
      if (!(mask & bit)) continue;
      for (let k = 0; k < 5; k++) {
        const along = 2 + hash2(e * 17 + k, vi * 5 + 1, mask) * 27;
        const inset = 1.5 + hash2(e * 23 + k, vi * 9 + 2, mask) * 2.5;
        const kind = hash2(e * 29 + k, vi * 11 + 3, mask);
        if (kind < 0.3) continue;
        let bx, by;
        if (e === 0) { bx = along; by = inset + 1.5; }
        else if (e === 1) { bx = 31 - inset - 1; by = along; }
        else if (e === 2) { bx = along; by = 31 - inset; }
        else { bx = inset + 1; by = along; }
        paintClump(g, {
          bx, by, h: 4 + hash2(e * 31 + k, vi * 13 + 4, mask) * 4,
          n: 2 + ((hash2(e * 37 + k, vi * 17 + 5, mask) * 2) | 0),
          lean: (hash2(e * 41 + k, vi * 19 + 6, mask) - 0.5) * 4,
          seed: ((hash2(e * 43 + k, vi * 23 + 7, mask) * 2147483647) | 0)
        }, pal, type === 'reed' || type === 'heather' ? 'grass' : type);
      }
    }
  }

  function buildTallTheme(upperCanvas, cfg) {
    const d = upperCanvas.getContext('2d').getImageData(0, 0, 32, 32).data;
    let r = 0, g = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
    const n = d.length / 4;
    const pal = tallPalette([r / n, g / n, b / n], cfg.type);
    const frames = [];
    for (let vi = 0; vi < 4; vi++) {
      const clumps = tallClumps(500 + vi * 977 + cfg.floor * 53, cfg.type);
      const masks = [];
      for (let m = 0; m < 16; m++) {
        const c = document.createElement('canvas');
        c.width = 32; c.height = 32;
        const x = c.getContext('2d');
        x.imageSmoothingEnabled = false;
        paintTallFrame(x, clumps, m, pal, cfg.type, vi);
        masks.push(c);
      }
      frames.push(masks);
    }
    return { floorTile: cfg.floor, tallTile: cfg.tall, frames };
  }

  // ===== BÄUME: transparente, organische Baumkronen, die mit dem PixelLab-Boden und mit Nachbarbäumen verschmelzen =====
  const TREE_THEMES = {
    wiesen: { hue: 0.40, sat: 0.36, lum: 0.20 },
    wald:   { hue: 0.44, sat: 0.34, lum: 0.18 },
    moor:   { hue: 0.33, sat: 0.30, lum: 0.19 },
    kueste: { hue: 0.30, sat: 0.26, lum: 0.20 },
    heide:  { hue: 0.38, sat: 0.30, lum: 0.19 },
    asche:  { hue: 0.26, sat: 0.12, lum: 0.20, glow: '#ff9a44' },
    pilz:   { hue: 0.46, sat: 0.38, lum: 0.19, glow: '#8fe6d8' },
    schnee: { hue: 0.50, sat: 0.22, lum: 0.26 }
  };
  WA.trees = {};   // theme -> { frames: [variante][maske], trunk }
  WA.mush = null;  // [variante] transparente Leuchtpilz-Overlays für T.MUSH
  WA.flowers = null; // [variante] transparente Blumen-Overlays für T.FLOWER auf Wiesenboden

  function treePal(th) {
    const h = th.hue, s = th.sat, l = th.lum;
    return {
      edge:  hsl(h - 0.02, s + 0.05, l * 0.34),
      dark:  hsl(h - 0.01, s + 0.03, l * 0.60),
      mid:   hsl(h,        s,        l),
      light: hsl(h + 0.015, s + 0.03, l * 1.22 + 0.045),
      hi:    hsl(h + 0.03, s + 0.02, l * 1.42 + 0.10),
      glow:  th.glow || null,
      trunkDk: '#2a1c14', trunk: '#5b3f28', trunkHi: '#8a6238', shadow: 'rgba(4,8,10,.34)'
    };
  }

  // Blobs der Krone: Kern + organische Ausbuchtungen; an Seiten mit Nachbarbaum reicht die Krone bis an den Rand
  function treeBlobs(vi, mask, root) {
    const rnd = rng32(4100 + vi * 613);
    const j = () => (rnd() - 0.5) * 2.2;
    const b = [{ x: 16, y: root ? 13.4 : 15.6, r: root ? 9.4 : 10.4 }];
    b.push({ x: 7.8 + j(), y: 8.8 + j(), r: 5.8 + rnd() });
    b.push({ x: 24.2 + j(), y: 9.6 + j(), r: 5.6 + rnd() });
    b.push({ x: 9.6 + j(), y: 19.4 + j(), r: 5.8 + rnd() });
    b.push({ x: 22.4 + j(), y: 19.8 + j(), r: 5.5 + rnd() });
    if (mask & 1) b.push({ x: 16, y: 1.2, r: 10.6 }, { x: 7, y: 2.2, r: 7.4 }, { x: 25, y: 2.2, r: 7.4 });
    if (mask & 4) b.push({ x: 16, y: 30.4, r: 10.2 }, { x: 8, y: 29, r: 7.0 }, { x: 24, y: 29, r: 7.0 });
    if (mask & 8) b.push({ x: 1.2, y: 15.8, r: 10.4 }, { x: 2.2, y: 7, r: 7.2 }, { x: 2.2, y: 25, r: 7.2 });
    if (mask & 2) b.push({ x: 30.8, y: 15.8, r: 10.4 }, { x: 29.8, y: 7, r: 7.2 }, { x: 29.8, y: 25, r: 7.2 });
    if ((mask & 3) === 3) b.push({ x: 1.5, y: 1.5, r: 9.6 });
    if ((mask & 6) === 6) b.push({ x: 30.5, y: 1.5, r: 9.6 });
    if ((mask & 12) === 12) b.push({ x: 1.5, y: 30.5, r: 9.4 });
    if ((mask & 9) === 9) b.push({ x: 30.5, y: 30.5, r: 9.4 });
    return b;
  }

  function paintTreeCrown(g, blobs, pal, vi, mask) {
    const inside = (cx, cy, min) => {
      let m = -99;
      for (let k = 0; k < blobs.length; k++) {
        const b = blobs[k], dx = cx - b.x, dy = cy - b.y;
        const d = b.r - Math.sqrt(dx * dx + dy * dy);
        if (d > m) m = d;
      }
      return m >= min;
    };
    for (let py = 0; py < 32; py++) for (let px = 0; px < 32; px++) {
      const cx = px + 0.5, cy = py + 0.5;
      let m = -99;
      for (let k = 0; k < blobs.length; k++) {
        const b = blobs[k], dx = cx - b.x, dy = cy - b.y;
        const d = b.r - Math.sqrt(dx * dx + dy * dy);
        if (d > m) m = d;
      }
      if (m < -0.4) continue;
      const n = hash2(px, py, 31 + vi * 7), n2 = hash2(px >> 1, py >> 1, 57 + vi * 11);
      // lockere, ausgefranste Blattspitzen am Rand (kein gerader Kachelrand)
      if (m < 0.8) {
        if (m < -0.4 + n * 1.2 || n > 0.42 + m * 0.35) continue;
        g.globalAlpha = 0.7; g.fillStyle = pal.edge; g.fillRect(px, py, 1, 1); g.globalAlpha = 1;
        continue;
      }
      const light = ((16 - cx) * 0.55 + (18 - cy) * 0.85) / 24;
      const v = m / 10.5 + light * 0.52 + (n - 0.5) * 0.28 + (n2 - 0.5) * 0.20;
      let col;
      if (m < 1.7 || v < 0.04) col = pal.edge;
      else if (v < 0.22) col = pal.dark;
      else if (v < 0.56) col = pal.mid;
      else if (v < 0.88) col = pal.light;
      else col = pal.hi;
      if (m >= 1.7 && n > 0.955 && v > 0.34 && v < 0.82) col = pal.hi;
      else if (m >= 1.7 && n2 < 0.08 && v > 0.4) col = pal.dark;
      g.fillStyle = col; g.fillRect(px, py, 1, 1);
    }
    // Glut- bzw. Sporenpunkte im Laub (Asche, Pilzwald)
    if (pal.glow) {
      const rnd = rng32(8800 + vi * 97 + mask * 13);
      for (let k = 0; k < 4; k++) {
        const gx = 5 + ((rnd() * 22) | 0), gy = 5 + ((rnd() * 20) | 0);
        if (inside(gx + 0.5, gy + 0.5, 1.8)) { g.fillStyle = pal.glow; g.fillRect(gx, gy, 1, 1); }
      }
    }
  }

  function buildTrunk(pal) {
    const c = document.createElement('canvas'); c.width = 32; c.height = 32;
    const g = c.getContext('2d');
    // weicher Bodenschatten
    for (let py = 28; py < 32; py++) for (let px = 4; px < 29; px++) {
      const dx = (px + 0.5 - 16.5) / 10.5, dy = (py + 0.5 - 30) / 2.6;
      const d = dx * dx + dy * dy;
      if (d < 1 && hash2(px, py, 77) > d * 0.55) { g.fillStyle = pal.shadow; g.fillRect(px, py, 1, 1); }
    }
    // Stamm mit Wurzelansatz
    for (let py = 11; py < 32; py++) {
      const t = (py - 11) / 20;
      const cx = 16.2 + Math.sin(t * 2.4) * 0.7;
      const hw = 2.0 + t * 1.1 + (py >= 28 ? (py - 27) * 1.1 : 0);
      const x0 = Math.round(cx - hw), x1 = Math.round(cx + hw);
      for (let px = x0; px <= x1; px++) {
        if (py === 31 && (px === x0 || px === x1)) continue;
        let col = pal.trunk;
        if (px <= x0 + 1) col = pal.trunkHi;
        else if (px >= x1 - 1) col = pal.trunkDk;
        if (hash2(px, py, 19) > 0.86) col = pal.trunkDk;
        g.fillStyle = col; g.fillRect(px, py, 1, 1);
      }
    }
    return c;
  }

  function buildTreeTheme(th) {
    const pal = treePal(th), trunk = buildTrunk(pal), frames = [];
    for (let vi = 0; vi < 3; vi++) {
      const masks = [];
      for (let m = 0; m < 16; m++) {
        const c = document.createElement('canvas'); c.width = 32; c.height = 32;
        const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
        paintTreeCrown(g, treeBlobs(vi, m, !(m & 4)), pal, vi, m);
        masks.push(c);
      }
      frames.push(masks);
    }
    return { frames, trunk };
  }

  // ===== LEUCHTPILZE (T.MUSH in Toadwick): transparenter Pilz mit Schatten und Myzel am Fuß =====
  function buildMush() {
    const out = [];
    for (let vi = 0; vi < 3; vi++) {
      const c = document.createElement('canvas'); c.width = 32; c.height = 32;
      const g = c.getContext('2d');
      const rnd = rng32(5200 + vi * 733);
      const px = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
      const rect = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
      // ausgefranster Bodenschatten
      for (let y = 26; y < 32; y++) for (let x = 2; x < 30; x++) {
        const dx = (x + 0.5 - 16) / 11.5, dy = (y + 0.5 - 29.6) / 3.2;
        const d = dx * dx + dy * dy;
        if (d < 1 && hash2(x, y, 41 + vi) > d * 0.5) { g.fillStyle = 'rgba(3,8,10,.42)'; g.fillRect(x, y, 1, 1); }
      }
      // leuchtendes Myzel / Grasbüschel am Fuß
      for (let k = 0; k < 12; k++) {
        const ax = Math.round(3 + rnd() * 26), ay = Math.round(27 + rnd() * 4);
        px(ax, ay, rnd() > 0.45 ? '#2f7f7c' : '#59b8ae');
        if (rnd() > 0.6) px(ax + (rnd() > 0.5 ? 1 : -1), ay - 1, rnd() > 0.55 ? '#8fe6d8' : '#3a9a94');
      }
      // kleine Begleitpilze
      const mini = (mx, my, capCol, dotCol) => {
        rect(mx, my + 2, 2, 4, '#a8a2c2'); px(mx, my + 2, '#d2cde6'); px(mx + 1, my + 5, '#6b6588');
        rect(mx - 2, my, 5, 2, capCol); rect(mx - 1, my - 1, 3, 1, capCol);
        px(mx - 1, my, dotCol); px(mx + 1, my + 1, '#241a3a');
      };
      if (vi !== 1) mini(6, 22, '#5a3a86', '#8fe6d8');
      if (vi !== 0) mini(23, 23, '#2e6e6c', '#d8fff6');
      // Hauptstamm
      for (let y = 12; y < 31; y++) {
        const t = (y - 12) / 18;
        const cx = 16 + Math.sin(t * 2.2) * 0.6;
        const hw = 2.2 + t * 1.2 + (y >= 27 ? (y - 26) * 0.9 : 0);
        const x0 = Math.round(cx - hw), x1 = Math.round(cx + hw);
        for (let x = x0; x <= x1; x++) {
          let col = '#a8a2c2';
          if (x <= x0 + 1) col = '#d6d1ea';
          else if (x >= x1 - 1) col = '#6b6588';
          if (hash2(x, y, 23 + vi) > 0.88) col = '#8a84a0';
          rect(x, y, 1, 1, col);
        }
      }
      // Kappe (Dom mit flacher Unterseite)
      const ccx = 16 + (vi === 1 ? 0.4 : vi === 2 ? -0.4 : 0), ccy = 11.6 + (vi === 1 ? 0.5 : 0);
      const rx = 11.4 - (vi === 2 ? 0.9 : 0), ry = 8.6;
      for (let y = 2; y <= 13; y++) for (let x = 3; x <= 29; x++) {
        const dx = (x + 0.5 - ccx) / rx, dy = (y + 0.5 - ccy) / ry;
        const d = dx * dx + dy * dy;
        if (d > 1 + (hash2(x, y, 61 + vi) - 0.5) * 0.12) continue;
        if (d > 0.72 && y > ccy + 1) continue;
        const lightv = (-dx * 0.55 - dy * 0.8);
        let col = '#6a4a9e';
        if (lightv > 0.45) col = '#9674d2';
        else if (lightv > 0.05) col = '#7d5cb6';
        else if (lightv > -0.4) col = '#5c3f8e';
        else col = '#452e72';
        if (hash2(x, y, 67 + vi) > 0.9 && d < 0.85) col = lightv > 0 ? '#a888e0' : '#523878';
        rect(x, y, 1, 1, col);
      }
      // Kappenunterseite / Lamellen
      rect(7, 13, 18, 1, '#241a3a');
      for (let x = 8; x < 24; x += 2) px(x, 14, '#3a2c5c');
      rect(10, 15, 12, 1, 'rgba(36,26,58,.5)');
      // leuchtende Punkte auf der Kappe
      const spots = vi === 0 ? [[10, 8, 2], [19, 6, 2], [15, 11, 1], [23, 10, 1], [8, 11, 1]]
        : vi === 1 ? [[12, 6, 2], [21, 8, 2], [16, 10, 1], [8, 10, 1], [24, 11, 1]]
        : [[9, 9, 2], [18, 7, 2], [23, 10, 1], [14, 11, 1], [7, 12, 1]];
      for (const [sx, sy, sr] of spots) {
        for (let y = -sr + 1; y <= sr - 1; y++) for (let x = -sr + 1; x <= sr - 1; x++) {
          if (Math.abs(x) + Math.abs(y) > sr) continue;
          rect(sx + x, sy + y, 1, 1, Math.abs(x) + Math.abs(y) >= sr - 1 ? '#8fe6d8' : '#5cc4bc');
        }
        px(sx, sy, '#e4fffa');
      }
      // Glanzkante oben links
      px(9, 6, '#c2a6f0'); px(10, 5, '#c2a6f0'); px(12, 5, '#b596e8'); px(14, 4, '#b596e8'); px(11, 6, '#b596e8');
      out.push(c);
    }
    return out;
  }

  // ===== WIESENBLUMEN (T.FLOWER auf Wiesenrouten): kleine transparente Blumen statt eckiger Kachel =====
  function buildFlowers() {
    const out = [];
    const cols = [['#ffe27a', '#fff4c2', '#c89a3a'], ['#e8f0ff', '#ffffff', '#9fb0d8'], ['#d8b4ff', '#f0e0ff', '#8f6cd0'], ['#ff9fc8', '#ffe0ee', '#d06a9a']];
    for (let vi = 0; vi < 3; vi++) {
      const c = document.createElement('canvas'); c.width = 32; c.height = 32;
      const g = c.getContext('2d');
      const rnd = rng32(6400 + vi * 419);
      for (let k = 0; k < 8; k++) {
        const fx = 3 + ((rnd() * 25) | 0), fy = 6 + ((rnd() * 21) | 0);
        const cc = cols[(rnd() * cols.length) | 0];
        g.fillStyle = '#2e6e5c'; g.fillRect(fx, fy + 2, 1, 3);
        g.fillStyle = '#4a9a7a'; g.fillRect(fx - 1, fy + 4, 1, 1); g.fillRect(fx + 1, fy + 3, 1, 1);
        g.fillStyle = cc[2]; g.fillRect(fx - 1, fy + 1, 1, 1); g.fillRect(fx + 1, fy + 1, 1, 1); g.fillRect(fx, fy + 2, 1, 1);
        g.fillStyle = cc[0]; g.fillRect(fx - 1, fy, 1, 1); g.fillRect(fx + 1, fy, 1, 1); g.fillRect(fx, fy - 1, 1, 1); g.fillRect(fx, fy + 1, 1, 1);
        g.fillStyle = cc[1]; g.fillRect(fx, fy, 1, 1);
      }
      out.push(c);
    }
    return out;
  }

  // Alle Assets asynchron laden und in NB.Art einhängen (prozedurale Kacheln dienen bis dahin als Fallback)
  WA.load = function () {
    const tasks = [];

    for (const ts of TILESET_MAP) {
      tasks.push(Promise.all([
        loadImg(BASE + 'tilesets/' + ts.name + '.png'),
        loadJson(BASE + 'tilesets/' + ts.name + '.json')
      ]).then(([img, meta]) => {
        const wm = buildWangMap(img, meta);
        if (!wm) return;
        WA.wang[ts.name] = wm;
        if (wm.upperBox) upperSrc[ts.name] = slice32(img, wm.upperBox, false, false);
        if (wm.lowerBox) {
          for (const id of ts.lower) {
            Art.tiles[id] = makeVariants(img, wm.lowerBox, ts.flipY && id !== T.WATER && id !== T.LAVA);
            WA.tiles[id] = true;
          }
        }
        if (wm.upperBox) {
          for (const id of ts.upper) {
            Art.tiles[id] = makeVariants(img, wm.upperBox, ts.flipY && id !== T.CCARPET);
            WA.tiles[id] = true;
          }
        }
      }));
    }

    for (const town of WA.townList) {
      tasks.push(loadImg(BASE + 'landmarks/lm_' + town + '.png').then((img) => {
        if (!img) return;
        img.plMeta = { isLandmark: true };
        WA.landmarks['lm_' + town] = img;
        Art.objects.houses['lm_' + town] = img;
      }));
      // Häuser: a-e (5 Varianten pro Stadt, PixelLab)
      tasks.push(Promise.all(['a', 'b', 'c', 'd', 'e'].map((s) => loadImg(BASE + 'houses/' + town + '_' + s + '.png'))).then((imgs) => {
        const list = imgs.filter(Boolean);
        if (!list.length) return;
        WA.houses[town] = list;
        if (Art.VIC && Art.VIC.houseSets && Art.VIC.houseSets[town]) {
          Art.VIC.houseSets[town].forEach((styleKey, idx) => {
            // Jede Hausvariante bekommt mindestens einen Fassadenstil; bei 5 Bildern und 9 Stilen wechseln die Breiten (3/4 Kacheln) durch.
            const chosen = list[idx % list.length];
            Art.objects.houses[styleKey] = chosen;
          });
        }
      }));
    }

    // Ravenshollow: eigene Häuser (a-e) und die gotischen Gebäude von ELIE WORLDSMITH als eigene Stile.
    // Die ELIE-Bilder (256x256) wurden per Nearest-Neighbor auf 128x128 (Wachturm, Kornhof, Sägewerk) bzw. 96x96 (Kapelle) verkleinert.
    const CUSTOM_HOUSES = {
      nh_a: 'houses/nebelhain_a.png', nh_b: 'houses/nebelhain_b.png', nh_c: 'houses/nebelhain_c.png', nh_d: 'houses/nebelhain_d.png', nh_e: 'houses/nebelhain_e.png',
      ws_tower: 'houses/worldsmith/ws_tower.png', ws_chapel: 'houses/worldsmith/ws_chapel.png', ws_farm: 'houses/worldsmith/ws_farm.png', ws_sawmill: 'houses/worldsmith/ws_sawmill.png'
    };
    const CUSTOM_ROOFS = {
      nh_a: ['#4a5a82', '#2a3550'], nh_b: ['#4a5a82', '#2a3550'], nh_c: ['#3c4a72', '#222c48'], nh_d: ['#3c4a72', '#222c48'], nh_e: ['#3c4a72', '#222c48'],
      ws_tower: ['#8a4a58', '#582a3a'], ws_chapel: ['#8a4a58', '#582a3a'], ws_farm: ['#8a4a58', '#582a3a'], ws_sawmill: ['#8a4a58', '#582a3a']
    };
    for (const key of Object.keys(CUSTOM_HOUSES)) {
      tasks.push(loadImg(BASE + CUSTOM_HOUSES[key]).then((img) => {
        if (!img) return;
        Art.objects.houses[key] = img;
        if (Art.VIC && Art.VIC.roofCols) Art.VIC.roofCols[key] = CUSTOM_ROOFS[key];
      }));
    }

    // NPC-Sprites (PixelLab): ein Bild pro NPC in seiner Blickrichtung
    const npcDefs = (NB.Data && NB.Data.NPCS) || {};
    for (const id of Object.keys(npcDefs)) {
      tasks.push(loadImg(BASE + '../npc/' + id + '.png').then((img) => {
        if (!img) return;
        WA.npcSprites[id] = npcSpriteSet(img, npcDefs[id].facing || 'down');
      }));
    }

    for (const key of Object.keys(PROP_SPECS)) {
      const spec = PROP_SPECS[key];
      // Neue Requisiten-Schlüssel sofort anmelden, damit World.build() sie beim ersten Start einplant
      if (Art.VIC && Art.VIC.props && !(key in Art.VIC.props) && key !== 'lamp' && key !== 'fountain' && key !== 'gate' && key !== 'sign') {
        Art.VIC.props[key] = null;
      }
      tasks.push(loadImg(BASE + 'props/' + key + '.png').then((img) => {
        if (!img) return;
        WA.props[key] = { img, dw: spec.dw, dh: spec.dh };
        if (key === 'lamp' && Art.VIC) {
          Art.VIC.lamp = [img, img];
          Art.VIC.lampSize = spec;
        } else if (key === 'fountain') {
          Art.objects.fountain = [img, img];
          Art.objects.fountainSize = spec;
        } else if (key === 'gate') {
          Art.objects.gate = [img, img];
          Art.objects.gateSize = spec;
        } else if (key === 'sign') {
          Art.objects.sign = img;
          Art.objects.signSize = spec;
        } else if (Art.VIC && Art.VIC.props) {
          img.plProp = spec;
          Art.VIC.props[key] = img;
        }
      }));
    }

    return Promise.all(tasks).then(() => {
      for (const key of Object.keys(TALL_THEMES)) {
        if (!upperSrc[key]) continue;
        WA.tallGrass[key] = buildTallTheme(upperSrc[key], TALL_THEMES[key]);
      }
      for (const key of Object.keys(TREE_THEMES)) WA.trees[key] = buildTreeTheme(TREE_THEMES[key]);
      WA.mush = buildMush();
      WA.flowers = buildFlowers();
      WA.ready = true;
    });
  };

  // Sofort beim Laden anstoßen
  if (typeof window !== 'undefined' && document) {
    WA.load();
  }
})();
