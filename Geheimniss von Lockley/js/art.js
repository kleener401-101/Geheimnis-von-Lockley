/* Nebelband – Pixel-Art-Schmiede (alle Monster sind Bild-Monster aus assets/images/monsters/<id>) */
(function () {
  'use strict';
  const NB = (window.NB = window.NB || {});
  const Art = (NB.Art = {});
  // Globale HD-Aufloesung: Szenen und Figuren werden mit 2x-Pixeldichte gezeichnet (960x540 statt 480x270).
  // Alle Koordinaten im Spiel bleiben logisch (480x270, 16-px-Kacheln); nur die Renderdichte steigt.
  const HD = 2;
  Art.HD = HD;

  /* ---------- Kernwerkzeuge ---------- */
  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function rng(seed) { let s = seed >>> 0 || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function hash2(x, y) { let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  Art.rng = rng; Art.hash2 = hash2;

  function hexRgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }

  // Kleine Pixel-Zeichnung ohne Glättung (direkt 1px)
  function pixelSprite(w, h, drawFn, outlineColor) {
    const c = mk(w, h); const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    const P = {
      r(px, py, pw, ph, col) { x.fillStyle = col; x.fillRect(px, py, pw, ph); },
      px(px, py, col) { x.fillStyle = col; x.fillRect(px, py, 1, 1); }
    };
    drawFn(P, x);
    if (!outlineColor) return c;
    // Außenlinie um undurchsichtige Pixel
    const img = x.getImageData(0, 0, w, h), d = img.data, oc = hexRgb(outlineColor), add = [];
    for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
      if (d[(py * w + px) * 4 + 3] > 128) continue;
      const near = [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => { const nx = px + dx, ny = py + dy; return nx >= 0 && ny >= 0 && nx < w && ny < h && d[(ny * w + nx) * 4 + 3] > 128; });
      if (near) add.push([px, py]);
    }
    for (const [px, py] of add) { const o = (py * w + px) * 4; d[o] = oc[0]; d[o + 1] = oc[1]; d[o + 2] = oc[2]; d[o + 3] = 255; }
    const c2 = mk(w, h); c2.getContext('2d').putImageData(img, 0, 0); return c2;
  }
  Art.pixelSprite = pixelSprite;
  // dunkle Aussenlinie fuer bereits gezeichnete Pixelbilder
  function outlineCanvas(c, col) {
    const w = c.width, h = c.height, x = c.getContext('2d'), img = x.getImageData(0, 0, w, h), d = img.data, oc = hexRgb(col), add = [];
    for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
      if (d[(py * w + px) * 4 + 3] > 128) continue;
      const near = [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => { const nx = px + dx, ny = py + dy; return nx >= 0 && ny >= 0 && nx < w && ny < h && d[(ny * w + nx) * 4 + 3] > 128; });
      if (near) add.push(py * w + px);
    }
    for (const p of add) { const o = p * 4; d[o] = oc[0]; d[o + 1] = oc[1]; d[o + 2] = oc[2]; d[o + 3] = 255; }
    x.putImageData(img, 0, 0); return c;
  }
  Art.outlineCanvas = outlineCanvas;

  /* ===== CREATURES: alle Monster sind Bild-Monster aus assets/images/monsters/<id> ===== */

  /* ===== SPRITE-CACHE ===== */
  // Monster-Auflösung: 160 logische Pixel * HD = 320x320 (im Kampf 1:1 auf der 960x540-Bühne)
  const SPECIES_SIZE = 160 * HD;
  Art.SPECIES_SIZE = SPECIES_SIZE;
  const frameCache = {}, urlCache = {};

  /* ---------- Bild-Monster: Bilder und Animationen aus assets/images/monsters/<art> ---------- */
  // Jede Art hat eine Ruheanimation (idle-<ansicht>-<nr>.png) und meist eine normale Angriffsanimation (attack-<ansicht>-<nr>.png).
  // Zusatzanimationen stehen unter anims: Name -> Bilderzahl je Ansicht; die Dateien heißen <name>-<ansicht>-<nr>.png
  // (oder werden über file() bestimmt). Optionale Dateien: fehlt eine, wird nur diese Animation ausgelassen.
  //   phys  = Spezialangriff (physisch)   magic = Spezialangriff (magisch)   atk = Angriff, wenn er anders heißt (starter2, Evolutionsstufen)
  //   hit   = Treffer   faint = besiegt   walk = Laufen auf der Weltkarte (4 Richtungen)   evolve = Evolutionsübergang (Vorderseite)
  // Ansichten: south = Vorderseite (Gegner, Menüs, Starterwahl), north = Rückseite (eigenes Monster im Kampf), east/west = Laufen zur Seite.
  const DIRS4 = ['south', 'north', 'east', 'west'];
  const imgDef = (id, opt) => Object.assign({ dir: 'assets/images/monsters/' + id + '/', idleFrames: 9, idle: (v, i) => 'idle-' + v + '-' + i + '.png', atk: (v, i) => 'attack-' + v + '-' + i + '.png', atkFrames: { south: 9, north: 9 } }, opt || {});
  // 0.8.0: Die rote Drachenlinie (Glut-Weg) nutzt vollständige PixelLab-Charaktere aus dem Character Tool:
  // Ruhe, normaler Angriff, Spezial physisch/magisch, Treffer, Besiegt und Evolution in Vorder- (süd) und Rückansicht (nord),
  // dazu Laufbilder in vier Richtungen. Alle Bilder einer Ansicht werden gemeinsam zugeschnitten (gleiche Größe und Ausrichtung).
  const dragonLineDef = (id, walkFrames, opt) => imgDef(id, Object.assign({
    anims: {
      phys: { south: 9, north: 9 }, magic: { south: 9, north: 9 }, hit: { south: 7, north: 7 }, faint: { south: 9, north: 9 },
      evolve: { south: 9 }, walk: { south: walkFrames, north: walkFrames, east: walkFrames, west: walkFrames }
    }
  }, opt || {}));
  const IMG_DEFS = {
    seeschlange: imgDef('seeschlange', { idle: (v, i) => 'anim-' + v + '-' + i + '.png', atk: null }),
    zerberus: imgDef('zerberus'),
    uchchaihshravas: imgDef('uchchaihshravas'),
    giftspinne: imgDef('giftspinne'),
    eule: imgDef('eule', { hover: true }),
    ninetails: imgDef('ninetails'),
    werwolf: imgDef('werwolf'),
    waldbaer: imgDef('waldbaer', { atkFrames: { south: 21, north: 27 } }),
    reaper: imgDef('reaper'),
    skelettdrache: imgDef('skelettdrache'),
    odin: imgDef('odin'),
    // 0.23.0: Schwebe-Arten (aus den Sprites abgeleitet: Flügel-/Schwebehaltung ohne Bodenkontakt).
    // Sie stehen nicht auf dem Kreis, sondern schweben darüber und bekommen dort einen kleinen, weichen Schatten.
    archangel: imgDef('archangel', { hover: true }),
    tiamat: dragonLineDef('tiamat', 8, { atkFrames: { south: 13, north: 13 } }),
    ugin: imgDef('ugin', { atkFrames: { south: 29, north: 41 }, hover: true }),
    sirfluffy: imgDef('sirfluffy'),
    ghostofnature: imgDef('ghostofnature', { hover: true }),
    jester: imgDef('jester'),
    chimare: imgDef('chimare'),
    troll: imgDef('troll', { atkFrames: { south: 9, north: 13 } }),
    kinglessknight: imgDef('kinglessknight', { idleFrames: 21 }),
    vampir: imgDef('vampir', { atkFrames: { south: 17, north: 17 } }),
    koenigin: imgDef('koenigin'),
    regenbogen: imgDef('regenbogen', { hover: true }),
    rotdrache: dragonLineDef('rotdrache', 8),
    sternstaub: imgDef('sternstaub', { hover: true }),
    // 0.8.0: Rote Drachenlinie (Glut-Weg): Glutwelpe → Brandschwinge → Schlackenfürst → Weltenreißer.
    drache: dragonLineDef('drache', 8),
    starter2: dragonLineDef('starter2', 17),
    // 0.14.0: Der Kapellenchor (Wegweiser-Miniboss von Ravenshollow): 8 Rotationen, davon Ruhe in Süd/Nord (1 Bild)
    // und ein Angriff in Süd/Nord (5 Bilder). Fehlende Ansichten/Animationen fallen auf Süd/Ruhe/Angriff zurück.
    kapellenchor: imgDef('kapellenchor', { idleFrames: { south: 1, north: 1 }, atkFrames: { south: 5, north: 5 } }),
    // 0.26.0: Elie-Studio-Pakete (Gratis-Teile). Idle aus dem Paket, Laufen wo enthalten; fehlende Angriffsbilder
    // ersetzt die Prozedur-Animation in js/battle.js (Verschieben, Skalieren, Abdunkeln, VFX).
    // 0.29.0: Abyssal Hierophant nutzt das vollstaendige Paket (lila Robe und Schulter-Tentakel) mit eigenen Bildern
    // fuer Angriff (Abyssal Bolt), Void Gate, Umbral Triad, Forbidden Revelation und Tod (Death -> faint).
    hierophant: imgDef('hierophant', {
      idleFrames: { south: 15, north: 15 },
      atk: (v, i) => 'abyssalbolt-' + v + '-' + i + '.png',
      atkFrames: { south: 16, north: 16 },
      anims: {
        voidgate: { south: 19, north: 24 }, umbraltriad: { south: 16, north: 16 }, forbiddenrevelation: { south: 20, north: 24 },
        faint: { south: 16, north: 16 },
        walk: { south: 9, north: 15, east: 15, west: 15 }
      }
    }),
    eldritch: imgDef('eldritch', { atk: null }),
    gruftklage: imgDef('gruftklage', { atk: null, hover: true }),
    pestkriecher: imgDef('pestkriecher', { atk: null, anims: { walk: { south: 8, north: 8, east: 8, west: 8 } } }),
    berserkerwolf: imgDef('berserkerwolf', { atkFrames: { south: 16, north: 18 }, anims: { walk: { south: 8, north: 8, east: 8, west: 8 } } }),
    glutkoloss: imgDef('glutkoloss', { atk: null }),
    blutrichter: imgDef('blutrichter', { atk: null }),
    siechenprediger: imgDef('siechenprediger', { atk: null, anims: { walk: { south: 8, north: 8, east: 8, west: 8 } } }),
    eisenbild: imgDef('eisenbild', { atk: null, anims: { walk: { south: 8, north: 8, east: 8, west: 8 } } }),
    bronzelast: imgDef('bronzelast', { atk: null, anims: { walk: { south: 8, north: 8, east: 8, west: 8 } } }),
    eiswinter: imgDef('eiswinter', { atk: null, anims: { walk: { south: 8, north: 8, east: 8, west: 8 } } }),
    abgrundhetzer: imgDef('abgrundhetzer', { atkFrames: { south: 16, north: 16 }, anims: { walk: { south: 8, north: 8, east: 8, west: 8 } } }),
    karminschwinge: imgDef('karminschwinge', { atk: null, anims: { walk: { south: 8, north: 8, east: 8, west: 8 } } })
  };
  const IMG = {};
  (function loadImgSpecies() {
    // Jeder Satz wird zugeschnitten, sobald alle Bilder einer Ansicht geladen sind (Süden zuerst für Titel, Karten, HUD).
    for (const id of Object.keys(IMG_DEFS)) {
      const def = IMG_DEFS[id], st = { idle: { south: [], north: [] }, atk: { south: [], north: [] }, parts: {}, anims: {}, broken: {}, sq: {}, urls: {}, fail: false };
      IMG[id] = st;
      const ensure = (anim, view) => { if (!st.parts[anim]) st.parts[anim] = {}; if (!st.parts[anim][view]) st.parts[anim][view] = []; return st.parts[anim][view]; };
      const add = (anim, view, idx, file, optional) => {
        const rec = { im: new Image(), ok: false, done: false };
        rec.im.onload = () => { rec.ok = true; rec.done = true; onPartLoaded(id, view); };
        rec.im.onerror = () => {
          rec.done = true;
          if (optional) { st.broken[anim + '|' + view] = true; onPartLoaded(id, view); }
          else if (!st.fail) { st.fail = true; if (window.console) console.warn(id + ': Bild ' + file + ' fehlt – Ersatzzeichnung wird genutzt.'); }
        };
        rec.im.src = def.dir + file; ensure(anim, view)[idx] = rec;
      };
      // idleFrames darf eine Zahl (gilt für Süd und Nord) oder ein Objekt { south, north } sein.
      const idleN = (v) => (typeof def.idleFrames === 'number' ? def.idleFrames : ((def.idleFrames && def.idleFrames[v]) || 0));
      for (const v of ['south', 'north']) for (let i = 0; i < idleN(v); i++) add('idle', v, i, def.idle(v, i), false);
      if (def.atk) for (const v of ['south', 'north']) for (let i = 0; i < def.atkFrames[v]; i++) add('atk', v, i, def.atk(v, i), false);
      // Zusatzanimationen: optionale Dateien, fehlende Bilder lassen nur diese eine Animation entfallen.
      const anims = def.anims || {};
      for (const name of Object.keys(anims)) {
        const spec = anims[name];
        for (const v of DIRS4) {
          const n = spec[v] || 0;
          for (let i = 0; i < n; i++) add(name, v, i, spec.file ? spec.file(v, i) : name + '-' + v + '-' + i + '.png', true);
        }
      }
      st.idle = { south: ensure('idle', 'south'), north: ensure('idle', 'north') };
      st.atk = { south: ensure('atk', 'south'), north: ensure('atk', 'north') };
    }
  })();
  function onPartLoaded(id, view) {
    const st = IMG[id];
    if (!st || st.fail || st.sq[view]) return;
    imgView(id, view);
  }
  Art.IMG_ATTACK_FRAME_MS = 48;
  // Bilddauer der Zusatzanimationen in ms (Ruhe 140 ms, Angriffe 48 ms)
  const ANIM_FRAME_MS = { hit: 85, faint: 110, evolve: 125, walk: 95, voidgate: 48, umbraltriad: 48, forbiddenrevelation: 48 };
  function animMs(anim) { return anim === 'idle' ? 140 : (anim === 'atk' || anim === 'phys' || anim === 'magic') ? Art.IMG_ATTACK_FRAME_MS : (ANIM_FRAME_MS[anim] || 100); }
  // Informationen zu einer Animation in einer Ansicht ('south' = Vorderseite, 'north' = Rückseite): { frames, ms, list } oder null.
  Art.animInfo = function (id, view, anim) {
    const sq = sqOf(id, view); if (!sq) return null;
    const list = pickList(sq, anim); if (!list || !list.length) return null;
    return { frames: list.length, ms: list.length * animMs(anim), list };
  };
  // Bildindex einer Animation zur verstrichenen Zeit (ms), am Ende auf dem letzten Bild.
  Art.animFrame = function (id, view, anim, elapsed) {
    const info = Art.animInfo(id, view, anim); if (!info) return 0;
    return Math.max(0, Math.min(info.frames - 1, Math.floor(Math.max(0, elapsed) / (info.ms / info.frames))));
  };
  Art.animMs = (id, view, anim) => { const i = Art.animInfo(id, view, anim); return i ? i.ms : 0; };
  // Angriffsanimation: kind = 'atk' (normaler Angriff) | 'phys' | 'magic' (Spezialangriffe). Ohne eigene Animation greift die normale Angriffsanimation.
  Art.attackAnim = (id, back, kind) => Art.animInfo(id, back ? 'north' : 'south', kind || 'atk');
  Art.hasAttackAnim = (id, back, kind) => !!Art.attackAnim(id, back, kind);
  Art.attackMs = (id, back, kind) => { const a = Art.attackAnim(id, back, kind); return a ? a.ms : 0; };
  // Bildindex der Angriffsanimation zur verstrichenen Zeit (0..n-1), am Ende auf dem letzten Bild.
  Art.attackIndex = function (id, elapsed, back, kind) {
    const a = Art.attackAnim(id, back, kind), n = a ? a.frames : 1, fms = a ? a.ms / a.frames : Art.IMG_ATTACK_FRAME_MS;
    return Math.max(0, Math.min(n - 1, Math.floor(Math.max(0, elapsed) / fms)));
  };
  Art.hitMs = (id, back) => Art.animMs(id, back ? 'north' : 'south', 'hit');
  Art.faintMs = (id, back) => Art.animMs(id, back ? 'north' : 'south', 'faint');
  Art.evolveMs = (id) => Art.animMs(id, 'south', 'evolve');
  // Zugeschnittene Bilder einer Ansicht; fehlt eine Ansicht (z.B. Osten bei Arten ohne Laufbilder), wird die Vorderseite genutzt.
  function sqOf(id, view) {
    const st = IMG[id];
    if (!IMG_DEFS[id] || !st || st.fail) return null;
    let sq = imgView(id, view);
    if (!sq && view !== 'south') sq = imgView(id, 'south');
    return sq;
  }
  // Bildliste einer Animation innerhalb einer Ansicht (mit Rückfall auf die normale Angriffsanimation).
  function pickList(sq, anim) {
    if (!sq) return null;
    if (anim === 'idle') return (sq.idle && sq.idle.length) ? sq.idle : null;
    if (anim === 'atk') return sq.atk || sq.anims.atk || null;
    if (anim === 'phys' || anim === 'magic') return sq.anims[anim] || sq.atk || sq.anims.atk || null;
    return sq.anims[anim] || null;
  }
  // Grenzen aller nicht-transparenten Pixel einer Bildliste
  function boundsOf(lists) {
    let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
    for (const recs of lists) for (const rec of recs) {
      const im = rec.im, c = mk(im.naturalWidth, im.naturalHeight), cx = c.getContext('2d'); cx.drawImage(im, 0, 0);
      const d = cx.getImageData(0, 0, c.width, c.height).data;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    return x1 < 0 ? null : { x0, y0, x1, y1 };
  }
  // Schneidet eine Bildliste auf eine gemeinsame quadratische Fläche zu (320x320, ohne Glättung),
  // damit das Monster beim Wechsel zwischen den Animationen nicht springt.
  function cropList(recs, b) {
    const w = Math.max(1, b.x1 - b.x0 + 1), h = Math.max(1, b.y1 - b.y0 + 1), side = Math.max(w, h), srcSide = side + Math.round(side * 0.09);
    const sx = Math.round((b.x0 + b.x1 + 1 - srcSide) / 2), sy = Math.round((b.y0 + b.y1 + 1 - srcSide) / 2);
    return recs.map((rec) => {
      const tmp = mk(srcSide, srcSide), tx = tmp.getContext('2d'); tx.imageSmoothingEnabled = false; tx.drawImage(rec.im, -sx, -sy);
      const c = mk(SPECIES_SIZE, SPECIES_SIZE), cx = c.getContext('2d');
      cx.imageSmoothingEnabled = false; cx.drawImage(tmp, 0, 0, srcSide, srcSide, 0, 0, SPECIES_SIZE, SPECIES_SIZE);
      return c;
    });
  }
  // Schneidet alle Bilder einer Ansicht (Ruhe + Angriff + Zusatzanimationen) auf eine gemeinsame quadratische Fläche zu (320x320).
  // Die Evolutionsanimation bekommt einen eigenen Zuschnitt, damit ihre Leuchteffekte die Körpergröße der übrigen Animationen nicht verkleinern.
  function imgView(id, view) {
    const def = IMG_DEFS[id], st = IMG[id];
    if (!def || !st || st.fail) return null;
    if (st.sq[view]) return st.sq[view];
    const body = [], evo = [];
    for (const name of Object.keys(st.parts)) {
      const recs = st.parts[name][view];
      if (!recs || !recs.length) continue;
      if (recs.some((r) => !r.done)) return null; // noch nicht alles geladen
      if (st.broken[name + '|' + view] || recs.some((r) => !r.ok)) { st.broken[name + '|' + view] = true; continue; } // optionale Animation unvollständig -> auslassen
      (name === 'evolve' ? evo : body).push([name, recs]);
    }
    const out = { idle: null, atk: null, anims: {} };
    const put = (name, frames) => { if (name === 'idle' || name === 'atk') out[name] = frames; else out.anims[name] = frames; };
    const base = body.length ? boundsOf(body.map((x) => x[1])) : null;
    if (base) for (const [name, recs] of body) put(name, cropList(recs, base));
    if (evo.length) { const eb = boundsOf(evo.map((x) => x[1])); if (eb) for (const [name, recs] of evo) put(name, cropList(recs, eb)); }
    if (!out.idle && !out.atk && !Object.keys(out.anims).length) return null;
    // Bezugspunkt der Art für diesen Blick (0..1 im Sprite-Quadrat), aus den Ruhebildern gemessen:
    // unterste nicht durchsichtige Zeile = Fußlinie; bei Bodenmonstern zusätzlich die Mitte der Fußzone als x.
    // Schwebe-Arten behalten die Mitte als x, die Fußlinie dient dort als Unterkante über dem Kreis.
    st.anchor = st.anchor || {};
    st.anchor[view] = anchorOf(out.idle, !!def.hover);
    st.sq[view] = out; return out;
  }
  // Misst den Fußpunkt aus den zugeschnittenen Ruhebildern (nur die untersten Zeilen werden gelesen).
  function anchorOf(frames, hover) {
    let bottom = -1, left = SPECIES_SIZE, right = -1;
    const band = Math.round(SPECIES_SIZE * 0.08);
    if (frames && frames.length) {
      for (const c of frames) {
        const d = c.getContext('2d').getImageData(0, 0, SPECIES_SIZE, SPECIES_SIZE).data;
        for (let y = SPECIES_SIZE - 1; y >= 0; y--) {
          const row = y * SPECIES_SIZE * 4;
          let any = false;
          for (let x = 0; x < SPECIES_SIZE; x++) if (d[row + x * 4 + 3] > 24) {
            any = true;
            if (!hover && bottom >= 0 && y >= bottom - band) { if (x < left) left = x; if (x > right) right = x; }
          }
          if (any && bottom < 0) bottom = y;
          if (bottom >= 0 && y < bottom - band) break;
        }
      }
    }
    if (bottom < 0) return { x: 0.5, y: 0.94 };
    const y = (bottom + 1) / SPECIES_SIZE;
    if (hover || right < 0) return { x: 0.5, y };
    const cx = Math.max(0.34, Math.min(0.66, (left + right + 1) / 2 / SPECIES_SIZE));
    return { x: cx, y };
  }
  // 0.26.0: Prozedur-Angriffe für Bild-Monster ohne eigene Angriffsbilder (Gratis-Teile der Elie-Pakete).
  // Der Schaden, das Zielen und die Trefferwirkung bleiben im Kampfsystem; hier kommt nur die Bewegung dazu.
  const PROC = {
    hierophant: { style: 'hierophant', ms: 560 }, eldritch: { style: 'eldritch', ms: 620 },
    gruftklage: { style: 'ghost', ms: 460 }, pestkriecher: { style: 'plague', ms: 460 },
    glutkoloss: { style: 'brute', ms: 560 }, blutrichter: { style: 'slash', ms: 500 },
    siechenprediger: { style: 'plague', ms: 500 }, eisenbild: { style: 'machine', ms: 520 },
    bronzelast: { style: 'machine', ms: 580 }, eiswinter: { style: 'ice', ms: 580 },
    karminschwinge: { style: 'dragon', ms: 520 }
  };
  Art.procAttack = function (id, kind) {
    const p = PROC[id]; if (!p) return null;
    const k = kind === 'phys' || kind === 'magic' ? kind : 'atk';
    return { style: p.style, kind: k, ms: Math.round(p.ms * (k === 'magic' ? 1.15 : k === 'phys' ? 1.05 : 1)) };
  };
  // Gehört die Art zu den schwebenden Monstern?
  Art.isHover = function (id) { return !!(IMG_DEFS[id] && IMG_DEFS[id].hover); };
  // Fußpunkt (x, y) der Art als Anteil der Sprite-Größe (0..1); back = true für die Rückansicht.
  Art.spriteAnchor = function (id, back) {
    const st = IMG[id], v = back ? 'north' : 'south';
    if (st && st.anchor) return st.anchor[v] || st.anchor.south || { x: 0.5, y: 0.94 };
    return { x: 0.5, y: 0.94 };
  };
  // Ersatzzeichnung, falls einmal Bilder fehlen: schlichter Schattenumriss mit zwei Augen (2 Bilder)
  function placeholderFrames(id) {
    if (!frameCache[id]) {
      if (window.console) console.warn('Art: unbekannte oder fehlende Art "' + id + '" – Ersatzzeichnung wird genutzt.');
      frameCache[id] = [0, 1].map((t) => {
        const c = mk(SPECIES_SIZE, SPECIES_SIZE), x = c.getContext('2d'), s = SPECIES_SIZE / 160, bob = t ? -6 : 0;
        x.fillStyle = '#2a1f3a'; x.beginPath(); x.ellipse(80 * s, (108 + bob) * s, 44 * s, 38 * s, 0, 0, Math.PI * 2); x.fill();
        x.fillStyle = '#1a1328'; x.fillRect(52 * s, (46 + bob) * s, 18 * s, 18 * s); x.fillRect(90 * s, (46 + bob) * s, 18 * s, 18 * s);
        x.fillStyle = '#ffd95e'; x.fillRect(57 * s, (51 + bob) * s, 8 * s, 8 * s); x.fillRect(95 * s, (51 + bob) * s, 8 * s, 8 * s);
        return c;
      });
    }
    return frameCache[id];
  }
  Art.speciesFrames = function (id) {
    const st = IMG[id];
    if (IMG_DEFS[id] && st && !st.fail) {
      const sq = imgView(id, 'south');
      if (sq && sq.idle) return sq.idle;
      return st.idle.south.map((r) => r.im);
    }
    return placeholderFrames(id);
  };
  Art.frameCount = (id) => Art.speciesFrames(id).length;
  // Animationsbild zur Zeit t (ms): 9 Bilder bei den Bild-Monstern (Ruheanimation), 2 Bilder bei der Ersatzzeichnung.
  Art.animIndex = function (id, t, offset) {
    const n = Art.frameCount(id);
    return n > 2 ? Math.floor(t / 140 + (offset || 0)) % n : Math.floor(t / 380 + (offset || 0)) % 2;
  };
  Art.speciesFrame = function (id, frame) {
    const fr = Art.speciesFrames(id), n = fr.length, i = ((Math.floor(frame) % n) + n) % n;
    return fr[i];
  };
  Art.speciesURL = function (id, frame) {
    const def = IMG_DEFS[id], st = IMG[id];
    if (def && st && !st.fail) {
      const sq = imgView(id, 'south'), src = (sq && sq.idle) || st.idle.south, n = src.length || 1, i = ((Math.floor(frame) % n) + n) % n;
      if (!sq || !sq.idle) return def.dir + def.idle('south', i);
      if (!st.urls[i]) st.urls[i] = sq.idle[i].toDataURL('image/png');
      return st.urls[i];
    }
    const k = id + '_' + (frame & 1);
    if (!urlCache[k]) urlCache[k] = Art.speciesFrame(id, frame).toDataURL('image/png');
    return urlCache[k];
  };
  // Zeichnet ein Monster mit der Animation anim ('idle', 'atk', 'phys', 'magic', 'hit', 'faint', 'walk', 'evolve') und Bildnummer frame.
  // back = true zeichnet die Rückansicht (Norden), sonst die Vorderseite (Süden).
  Art.drawSpeciesAnim = function (ctx, id, anim, frame, x, y, size, back) {
    ctx.imageSmoothingEnabled = false;
    const px = Math.round(size), st = IMG[id];
    if (IMG_DEFS[id] && st && !st.fail) {
      const sq = sqOf(id, back ? 'north' : 'south'); if (!sq) return;
      const list = pickList(sq, anim) || sq.idle || (sqOf(id, 'south') || {}).idle; if (!list || !list.length) return;
      const n = list.length, i = ((Math.floor(frame) % n) + n) % n;
      ctx.drawImage(list[i], Math.round(x), Math.round(y), px, px);
      return;
    }
    ctx.drawImage(Art.speciesFrame(id, frame), Math.round(x), Math.round(y), px, px);
  };
  // Ältere Schnittstelle: attack = true zeigt die normale Angriffsanimation, sonst die Ruheanimation.
  Art.drawSpecies = function (ctx, id, frame, x, y, size, back, attack) {
    Art.drawSpeciesAnim(ctx, id, attack ? 'atk' : 'idle', frame, x, y, size, back);
  };
  /* ===== KACHELN ===== */
  const T = (Art.T = { GRASS: 0, TALL: 1, PATH: 2, WATER: 3, TREE: 4, ROCK: 5, SNOW: 6, SNOW_TALL: 7, SNOW_PATH: 8, MARSH: 9, MARSH_TALL: 10, RIFT: 11, RIFT_TALL: 12, CLIFF: 13, FLOWER: 14, PLAZA: 15, SNOW_TREE: 16, BRIDGE: 17, DARKGRASS: 18, RIFT_PATH: 19, SNOW_PLAZA: 20, BUILDING: 21, RUIN: 22, ICE: 23 });

  function tile(seed, draw) {
    const c = mk(16, 16), x = c.getContext('2d');
    const P = { r(a, b, w, h, col) { x.fillStyle = col; x.fillRect(a, b, w, h); }, px(a, b, col) { x.fillStyle = col; x.fillRect(a, b, 1, 1); }, R: rng(seed) };
    draw(P); return c;
  }
  function speck(P, n, colors) {
    for (let i = 0; i < n; i++) P.px((P.R() * 16) | 0, (P.R() * 16) | 0, colors[(P.R() * colors.length) | 0]);
  }
  function fill(P, col) { P.r(0, 0, 16, 16, col); }
  function grassBase(P, base, dark, light, tuft, tip) {
    fill(P, base); speck(P, 12, [dark, light, base]);
    for (let i = 0; i < 3; i++) {
      const x = 1 + ((P.R() * 12) | 0), y = 2 + ((P.R() * 11) | 0);
      P.px(x, y, tuft); P.px(x - 1, y + 1, tuft); P.px(x + 1, y + 1, tuft); P.px(x, y + 1, dark); P.px(x, y - 1, tip);
    }
  }
  function grass(P) { grassBase(P, '#6ab652', '#5aa345', '#7cc45e', '#3c7f3c', '#9fe07c'); }
  function snowBase(P) { fill(P, '#dbe9f6'); speck(P, 12, ['#c8daee', '#f2faff', '#c0d4ea']); P.r(3, 4, 3, 1, '#f6fbff'); P.r(10, 11, 3, 1, '#c2d4e8'); }
  function marshBase(P) { fill(P, '#4a6b58'); speck(P, 12, ['#3f5c4e', '#587c64', '#36524a']); for (let i = 0; i < 2; i++) { const x = 2 + ((P.R() * 10) | 0), y = 3 + ((P.R() * 10) | 0); P.r(x, y, 3, 1, '#7fa07e'); P.r(x, y + 1, 3, 1, '#3a5648'); } }
  function riftBase(P) { fill(P, '#3f3760'); speck(P, 12, ['#342c52', '#4c4372', '#2c2548']); P.px(3, 5, '#7a5ab8'); P.px(11, 10, '#a87ae0'); P.r(7, 12, 2, 1, '#2a2344'); }

  Art.tiles = {
    [T.GRASS]: [1, 2, 3, 4].map((s) => tile(s * 11, grass)),
    [T.TALL]: [1, 2, 3].map((s) => tile(s * 23, (P) => {
      grass(P);
      P.r(0, 13, 16, 3, '#2f6f3a'); P.r(0, 12, 16, 1, '#3f8a44');
      const blades = [[2, 14], [5, 15], [8, 13], [11, 15], [13, 14], [3, 8], [6, 9], [9, 7], [12, 8], [14, 6], [4, 3], [8, 2], [11, 3], [1, 10], [7, 12], [10, 11], [15, 11]];
      for (const [bx, by] of blades) {
        const o = (P.R() * 2) | 0;
        P.r(bx - 1 + o, by - 3, 1, 3, '#2a6636'); P.r(bx + o, by - 4, 1, 4, '#3f9148'); P.r(bx + 1 + o, by - 3, 1, 3, '#66c25a'); P.px(bx + o, by - 4, '#a8e87a'); P.px(bx + 1 + o, by - 4, '#4faa4c');
      }
      for (let i = 0; i < 5; i++) P.r((P.R() * 13) | 0, 13 + ((P.R() * 3) | 0), 2, 1, '#2f6f3a');
    })),
    [T.PATH]: [1, 2, 3].map((s) => tile(s * 31, (P) => {
      fill(P, '#e0bd7a'); speck(P, 12, ['#cfa966', '#edd096', '#c49c5a']);
      for (let i = 0; i < 3; i++) { const x = 1 + ((P.R() * 12) | 0), y = 2 + ((P.R() * 12) | 0); P.r(x, y, 2, 1, '#a37c48'); P.px(x, y - 1, '#f6dfa8'); }
      P.r(11, 11, 2, 2, '#c49c5a'); P.px(12, 12, '#a37c48'); P.px(11, 11, '#f6dfa8');
    })),
    [T.WATER]: [1, 2, 3].map((s) => tile(s * 41, (P) => {
      fill(P, '#3183d4'); speck(P, 8, ['#2a74c2', '#3c92e0']);
      for (let i = 0; i < 4; i++) { const y = 1 + i * 4 + ((s + i) % 2); const x = (2 + s * 3 + i * 5) % 11; P.r(x, y, 5, 1, '#4ca2ec'); P.r(x + 1, y + 1, 3, 1, '#2266b2'); P.r(x + 1 + (s % 2), y - 1, 2, 1, '#9fdcfa'); }
      if (s === 2) { P.r(3, 13, 3, 1, '#c8f0ff'); P.px(12, 6, '#dff7ff'); }
      if (s === 3) { P.r(9, 13, 4, 1, '#bfeaff'); P.px(2, 5, '#2266b2'); }
    })),
    [T.TREE]: [1, 2, 3].map((s) => tile(s * 53, (P) => {
      // Baumstamm mit Wurzel und Schatten
      P.r(6, 11, 4, 5, '#5a3a22'); P.r(7, 11, 1, 5, '#8a5c38'); P.r(9, 12, 1, 4, '#3e2614'); P.r(5, 15, 6, 1, '#3a2416'); P.px(4, 15, '#2a4a2c'); P.px(11, 15, '#2a4a2c');
      const o = s === 2 ? 1 : 0;
      // Baumkrone: dunkle Aussenlinie, drei Gruentoene, Licht oben links
      for (const [x, y, w, h] of [[7, 0, 9, 3], [4, 1, 11, 4], [2, 3, 12, 5], [1, 5, 14, 5], [2, 8, 12, 4], [4, 11, 8, 2]]) P.r(x, y + o, w, h, '#1d5a3a');
      P.r(6, 0, 4, 1, '#1d5a3a'); P.r(3, 2, 2, 1, '#1d5a3a'); P.r(1, 9, 2, 1, '#1d5a3a'); P.r(14, 9, 1, 1, '#1d5a3a');
      for (const [x, y, w, h] of [[6, 1, 5, 2], [4, 3, 5, 3], [3, 5, 5, 3], [2, 7, 5, 2], [9, 3, 4, 3], [10, 6, 3, 2]]) P.r(x, y + o, w, h, '#2f7c4a');
      for (const [x, y, w, h] of [[6, 1, 3, 1], [4, 3, 3, 2], [3, 5, 3, 2], [10, 3, 2, 1], [9, 8, 3, 2], [5, 8, 2, 2]]) P.r(x, y + o, w, h, '#49a05c');
      P.r(6, 1, 2, 1, '#7ccc72'); P.r(4, 3, 2, 1, '#7ccc72'); P.r(10, 3, 1, 1, '#7ccc72'); P.px(3, 6, '#7ccc72');
      P.px(11, 9 + o, '#164a30'); P.px(13, 7 + o, '#164a30'); P.px(5, 11 + o, '#164a30'); P.px(8, 4 + o, '#164a30'); P.px(12, 5 + o, '#164a30');
    })),
    [T.ROCK]: [1, 2, 3].map((s) => tile(s * 61, (P) => {
      // dunkle Aussenform
      P.r(3, 7, 10, 8, '#3e4254'); P.r(4, 6, 8, 1, '#3e4254'); P.r(5, 5, 6, 1, '#3e4254');
      // Felskoerper
      P.r(4, 8, 8, 5, '#7c8296'); P.r(5, 7, 6, 1, '#7c8296'); P.r(6, 6, 4, 1, '#7c8296'); P.r(3, 14, 10, 1, '#4a4e62');
      // Licht oben links
      P.r(5, 7, 4, 2, '#a6adbe'); P.r(6, 6, 2, 1, '#d2d8e4'); P.px(5, 7, '#d2d8e4'); P.r(5, 9, 2, 1, '#a6adbe');
      // Schatten und Riss
      P.r(10, 9, 2, 4, '#5a6074'); P.r(4, 11, 6, 2, '#666c82'); P.r(4, 13, 8, 1, '#4a4e62');
      P.px(8, 9, '#3e4254'); P.px(9, 10, '#3e4254'); P.px(8, 11, '#3e4254'); P.px(10, 11, '#4a4e62');
      // Moos
      P.r(4, 10, 2, 1, '#6fae3e'); P.px(4, 9, '#8fd05a'); P.px(12, 13, '#6fae3e'); P.px(7, 14, '#6fae3e');
    })),
    [T.SNOW]: [1, 2, 3].map((s) => tile(s * 71, snowBase)),
    [T.SNOW_TALL]: [1, 2, 3].map((s) => tile(s * 73, (P) => {
      snowBase(P);
      const blades = [[3, 13], [6, 15], [9, 12], [12, 14], [4, 7], [8, 8], [12, 7], [7, 2], [11, 2], [1, 11], [14, 12], [10, 14]];
      for (const [bx, by] of blades) {
        P.r(bx - 1, by - 3, 1, 3, '#4f7fa8'); P.r(bx, by - 5, 1, 5, '#7fb0d8'); P.r(bx + 1, by - 3, 1, 3, '#bfe2f6'); P.px(bx, by - 5, '#ffffff'); P.px(bx + 1, by - 5, '#e8f8ff'); P.px(bx, by - 4, '#5a8ab4');
      }
      for (let i = 0; i < 5; i++) P.r((P.R() * 13) | 0, 13 + ((P.R() * 3) | 0), 2, 1, '#8fb2d2');
    })),
    [T.SNOW_PATH]: [1, 2, 3].map((s) => tile(s * 79, (P) => {
      fill(P, '#aab8cc'); speck(P, 12, ['#98a7bc', '#bccadb', '#8a99b0']);
      P.r(2, 3, 5, 1, '#cfdbe8'); P.r(9, 8, 5, 1, '#cfdbe8'); P.r(4, 12, 4, 1, '#8796ad'); P.r(10, 2, 3, 1, '#e6eef8'); P.px(7, 6, '#8796ad');
    })),
    [T.MARSH]: [1, 2, 3].map((s) => tile(s * 83, (P) => {
      marshBase(P);
      P.r(1, 3, 7, 4, '#284a52'); P.r(2, 4, 4, 2, '#3a6a72'); P.r(2, 4, 2, 1, '#6fa0a0'); P.r(8, 10, 6, 4, '#284a52'); P.r(9, 11, 3, 2, '#3a6a72'); P.px(10, 11, '#8fc0bc');
      for (const [bx, by] of [[6, 14], [12, 7], [3, 13]]) { P.r(bx, by - 4, 1, 4, '#3f7a44'); P.px(bx, by - 5, '#7fc060'); P.px(bx + 1, by - 2, '#5aa04c'); }
      P.r(13, 3, 2, 3, '#6b4a2a'); P.px(13, 2, '#96693c'); P.px(14, 2, '#7d562f');
    })),
    [T.MARSH_TALL]: [1, 2, 3].map((s) => tile(s * 89, (P) => {
      marshBase(P);
      const reeds = [[3, 14, 1], [6, 15, 0], [9, 13, 1], [12, 14, 0], [4, 8, 0], [8, 8, 1], [12, 7, 2], [6, 3, 1], [1, 12, 0], [14, 11, 0]];
      for (const [bx, by, c] of reeds) {
        P.r(bx - 1, by - 4, 1, 4, '#2f6a3c'); P.r(bx, by - 6, 1, 6, '#4a8e46'); P.r(bx + 1, by - 4, 1, 4, '#7fc05a'); P.px(bx, by - 6, '#a8e07c');
        if (c) { P.r(bx - 1, by - 10, 3, 4, '#6b4a2a'); P.r(bx, by - 11, 1, 1, '#9a7044'); P.px(bx - 1, by - 9, '#8a6038'); }
      }
      for (let i = 0; i < 5; i++) P.r((P.R() * 13) | 0, 13 + ((P.R() * 3) | 0), 2, 1, '#223c3e');
    })),
    [T.RIFT]: [1, 2, 3].map((s) => tile(s * 97, (P) => {
      riftBase(P);
      // dezente Bodenrisse statt auffälliger Muster, nur selten ein kleiner Splitter-Glanz
      P.r(2, 4, 4, 1, '#4f4678'); P.r(5, 5, 1, 3, '#4f4678'); P.px(3, 4, '#5c5188');
      if (s === 0) { P.r(6, 8, 4, 1, '#4f4678'); P.px(7, 5, '#c88af0'); P.px(10, 8, '#e87ad0'); }
      if (s === 2) { P.px(11, 2, '#7de8ff'); P.r(12, 3, 1, 2, '#4f7aa8'); P.px(12, 2, '#d8fbff'); }
      P.r(10, 13, 3, 1, '#2a2344'); P.r(11, 12, 1, 1, '#5a4682');
      P.px(2, 11, '#4f4678'); if (s === 1) P.px(13, 6, '#b07ae0');
    })),
    [T.RIFT_TALL]: [1, 2, 3].map((s) => tile(s * 101, (P) => {
      riftBase(P);
      const blades = [[2, 14], [5, 15], [8, 13], [11, 15], [13, 13], [3, 8], [6, 8], [9, 7], [12, 8], [5, 3], [10, 3], [1, 11], [14, 10]];
      for (const [bx, by] of blades) {
        P.r(bx, by - 4, 1, 4, '#5a3a8a'); P.r(bx + 1, by - 3, 1, 3, '#7a4ab8'); P.px(bx, by - 5, '#c88aff'); P.px(bx - 1, by - 2, '#4a3278');
        if (P.R() > 0.55) P.px(bx, by - 6, '#ff9be8');
      }
      for (let i = 0; i < 5; i++) P.r((P.R() * 13) | 0, 13 + ((P.R() * 3) | 0), 2, 1, '#241e38');
    })),
    [T.CLIFF]: [1, 2, 3].map((s) => tile(s * 103, (P) => {
      fill(P, '#6a6478'); speck(P, 8, ['#5a5468', '#7a7488']);
      P.r(0, 0, 16, 2, '#8f88a0'); P.r(0, 0, 16, 1, '#b8b0c8');
      P.r(0, 5, 16, 2, '#4a4560'); P.r(0, 12, 16, 2, '#4a4560');
      P.r(2, 2, 5, 2, '#807a94'); P.r(9, 8, 5, 2, '#807a94'); P.r(3, 9, 4, 1, '#807a94');
      for (const [x, y] of [[4, 3], [11, 4], [7, 8], [13, 10], [2, 13], [9, 13]]) P.px(x, y, '#3a3550');
      P.r(5, 13, 1, 2, '#3a3550'); P.r(11, 2, 1, 3, '#3a3550'); P.r(1, 14, 6, 2, '#544e68');
    })),
    [T.FLOWER]: [1, 2, 3].map((s) => tile(s * 107, (P) => {
      grass(P);
      const cols = [['#ffe45c', '#fff6b0', '#e8a83a'], ['#ff8fb0', '#ffd0e0', '#e05a8a'], ['#8fb8ff', '#d0e0ff', '#5a8ae0']];
      for (let i = 0; i < 3; i++) {
        const x = 3 + ((P.R() * 9) | 0), y = 5 + ((P.R() * 6) | 0), cc = cols[(P.R() * 3) | 0];
        P.px(x - 1, y - 1, cc[2]); P.px(x + 1, y - 1, cc[2]); P.px(x - 1, y + 1, cc[2]); P.px(x + 1, y + 1, cc[2]);
        P.r(x - 1, y, 3, 1, cc[0]); P.r(x, y - 1, 1, 3, cc[0]); P.px(x, y, cc[1]); P.px(x, y - 1, cc[1]);
        P.px(x, y + 2, '#3c7f3c'); P.px(x - 1, y + 3, '#4f9a4c'); P.px(x + 1, y + 2, '#4f9a4c');
      }
    })),
    [T.PLAZA]: [1, 2, 3].map((s) => tile(s * 109, (P) => {
      fill(P, '#8f836e');
      for (let row = 0; row < 2; row++) {
        const y = row * 8, off = row ? -4 : 0;
        for (let bx = off; bx < 16; bx += 8) {
          const c = ['#c9bb9e', '#c0b296', '#cfc1a4'][(P.R() * 3) | 0];
          P.r(bx + 1, y + 1, 7, 6, c);
          P.r(bx + 1, y + 1, 7, 1, '#e4d8bc');
          P.r(bx + 1, y + 1, 1, 6, '#d8ccb0');
          P.r(bx + 1, y + 6, 7, 1, '#a89a80');
          P.r(bx + 7, y + 2, 1, 5, '#9e9078');
          P.px(bx + 3, y + 3, '#b2a488'); P.px(bx + 5, y + 4, '#d8ccb0');
        }
      }
      if (s === 2) { P.px(3, 14, '#7fae5a'); P.px(4, 14, '#6f9e4e'); }
      if (s === 3) { P.px(2, 2, '#d8ccb0'); P.px(10, 13, '#8f836e'); }
    })),
    [T.SNOW_TREE]: [1, 2, 3].map((s) => tile(s * 113, (P) => {
      snowBase(P);
      P.r(6, 10, 4, 6, '#4a3a34'); P.r(7, 10, 1, 6, '#7a6258'); P.r(5, 15, 6, 1, '#3a2c26');
      const o = s === 2 ? 1 : 0;
      for (const [x, y, w, h] of [[6, 0, 4, 3], [4, 2, 8, 3], [2, 5, 12, 3], [3, 8, 10, 3]]) { P.r(x, y + o, w, h, '#1f4f3e'); P.r(x, y + o, w, 1, '#f2faff'); P.px(x, y + o, '#c8dcee'); P.px(x + w - 1, y + o, '#c8dcee'); }
      P.r(4, 4 + o, 3, 1, '#2f6e54'); P.r(9, 7 + o, 4, 1, '#2f6e54'); P.r(4, 10 + o, 4, 1, '#173d30'); P.px(8, 3 + o, '#ffffff'); P.px(11, 6 + o, '#eef8ff'); P.px(5, 9 + o, '#eef8ff'); P.px(13, 10 + o, '#173d30');
    })),
    [T.BRIDGE]: [1, 2, 3].map((s) => tile(s * 127, (P) => {
      fill(P, '#b9854e');
      for (let y = 0; y < 16; y += 4) { P.r(0, y, 16, 1, '#6f4a28'); P.r(0, y + 1, 16, 1, '#d9a468'); P.r(0, y + 3, 16, 1, '#9a6a3a'); }
      P.r(0, 0, 2, 16, '#7a5230'); P.r(14, 0, 2, 16, '#7a5230'); P.r(1, 0, 1, 16, '#c9925a'); P.r(15, 0, 1, 16, '#c9925a');
      P.px(4, 2, '#4a3018'); P.px(11, 6, '#4a3018'); P.px(5, 10, '#4a3018'); P.px(12, 14, '#4a3018'); P.px(8, 2, '#4a3018'); P.px(8, 6, '#4a3018');
    })),
    [T.DARKGRASS]: [1, 2, 3].map((s) => tile(s * 131, (P) => {
      grassBase(P, '#4a8450', '#3e7346', '#58945c', '#2f5e3a', '#78b47a');
      P.px(4, 6, '#b8d47a'); P.px(12, 11, '#b8d47a'); P.px(9, 13, '#8a6a3a'); P.r(2, 12, 3, 1, '#7a5a30');
    })),
    [T.RIFT_PATH]: [1, 2, 3].map((s) => tile(s * 137, (P) => {
      fill(P, '#7a6f96'); speck(P, 12, ['#6a5f86', '#8a7fa8', '#5a5078']);
      P.r(2, 4, 5, 1, '#463c62'); P.r(9, 11, 4, 1, '#463c62'); P.r(6, 7, 1, 3, '#463c62');
      P.px(3, 3, '#b8a8e0'); P.px(11, 12, '#b8a8e0'); P.px(12, 5, '#8ff0ff'); P.px(4, 9, '#ff9be8');
    })),
    [T.SNOW_PLAZA]: [1, 2, 3].map((s) => tile(s * 139, (P) => {
      fill(P, '#7f8ca6');
      for (let row = 0; row < 2; row++) {
        const y = row * 8, off = row ? -4 : 0;
        for (let bx = off; bx < 16; bx += 8) {
          const c = ['#b6c4d8', '#adbbd0', '#c0cee0'][(P.R() * 3) | 0];
          P.r(bx + 1, y + 1, 7, 6, c); P.r(bx + 1, y + 1, 7, 1, '#dfeaf6'); P.r(bx + 1, y + 1, 1, 6, '#d0dcec'); P.r(bx + 1, y + 6, 7, 1, '#95a3bc'); P.r(bx + 7, y + 2, 1, 5, '#8c9ab4');
          if (P.R() > 0.55) P.px(bx + 4, y + 4, '#e6f0fa');
        }
      }
      if (s === 2) { P.px(4, 10, '#f2faff'); P.px(11, 3, '#f2faff'); }
    })),
    [T.BUILDING]: [tile(1, (P) => fill(P, '#3a3442'))],
    [T.RUIN]: [1, 2, 3].map((s) => tile(s * 149, (P) => {
      fill(P, '#4d486e');
      P.r(0, 0, 16, 1, '#6a6494'); P.r(0, 1, 1, 15, '#6a6494'); P.r(0, 8, 16, 1, '#2c2846'); P.r(7, 0, 1, 8, '#2c2846'); P.r(15, 1, 1, 15, '#2c2846'); P.r(0, 15, 16, 1, '#2c2846');
      P.r(2, 3, 3, 1, '#6a6494'); P.r(10, 11, 3, 1, '#6a6494');
      const glow = s === 2 ? '#ff8fe0' : '#8ff0ff';
      P.px(3, 5, glow); P.px(4, 5, glow); P.px(4, 6, glow); P.px(11, 4, glow); P.px(12, 4, glow); P.px(11, 5, glow); P.r(10, 12, 2, 1, s === 1 ? '#ff8fe0' : '#8ff0ff');
    })),
        [T.ICE]: [1, 2, 3].map((s) => tile(s * 151, (P) => {
      fill(P, '#86c8e8'); speck(P, 8, ['#72b8dc', '#9cd6f0']);
      P.r(2, 3, 6, 1, '#d8f4ff'); P.r(10, 8, 4, 1, '#d8f4ff'); P.r(3, 12, 4, 1, '#6aa8cc');
      P.px(8, 4, '#5a98bc'); P.px(9, 5, '#5a98bc'); P.px(10, 6, '#5a98bc'); P.px(9, 11, '#5a98bc'); P.px(8, 12, '#5a98bc'); P.px(13, 2, '#eafcff'); P.px(4, 8, '#eafcff');
    }))
  };

  /* ===== BAUMKRONEN (fuer zusammenhaengende Baumreihen) ===== */
  Art.canopy = {
    [T.TREE]: [1, 2, 3].map((s) => tile(s * 157, (P) => {
      const o = s === 2 ? 1 : 0, j = s === 3 ? 1 : 0;
      // unregelmäßige dunkle Blattränder, damit benachbarte Kronen organisch verschmelzen
      for (const [x, y, w, h] of [[4, 0, 8, 1], [2, 1, 12, 2], [1 + j, 3, 14 - j, 3], [0, 6, 15, 4], [0, 10, 16, 2], [1, 12, 14, 2], [3, 14, 9, 1]]) P.r(x, y + o, w, h, '#1d5a3a');
      for (const [x, y, w, h] of [[5, 1, 7, 2], [3, 3, 10, 3], [2, 6, 11, 4], [1, 10, 12, 2], [5, 12, 7, 2]]) P.r(x, y + o, w, h, '#2a7445');
      for (const [x, y, w, h] of [[5, 2, 5, 2], [3, 5, 5, 4], [9, 4, 4, 4], [6, 9, 4, 3], [10, 9, 2, 2]]) P.r(x, y + o, w, h, '#3f9556');
      for (const [x, y, w, h] of [[6, 2, 2, 1], [4, 5, 2, 2], [10, 5, 1, 2], [7, 9, 2, 2]]) P.r(x, y + o, w, h, '#5cb266');
      P.px(6, 2 + o, '#8fd882'); P.px(4, 5 + o, '#8fd882'); P.px(10, 5 + o, '#8fd882');
      for (const [x, y] of [[7, 7], [12, 8], [4, 10], [9, 12], [2, 8], [13, 5], [6, 13]]) P.px(x, y + o, '#164a30');
    }))
  };

  /* ===== KANTEN FÜR WEGE, WASSER UND PLAETZE ===== */
  const EDGE_STYLE = {
    [T.PATH]: { hi: '#f2d79c', lo: '#b08952', dark: '#8a683c' },
    [T.SNOW_PATH]: { hi: '#e6eef8', lo: '#8e9db4', dark: '#76859c' },
    [T.RIFT_PATH]: { hi: '#a89cd0', lo: '#5a5078', dark: '#463c62' },
    [T.PLAZA]: { hi: '#ded2b6', lo: '#8a7e68', dark: '#6f6452' },
    [T.SNOW_PLAZA]: { hi: '#e6f0fa', lo: '#8f9cb4', dark: '#75829a' },
    [T.WATER]: { hi: '#9fe0fa', lo: '#1f5c9a', dark: '#174a80' },
    [T.ICE]: { hi: '#eafcff', lo: '#4f8fb8', dark: '#3a76a0' }
  };
  const edgeCache = {};
  Art.edgeTile = function (id, mask) {
    const k = id + '_' + mask; if (edgeCache[k]) return edgeCache[k];
    const st = EDGE_STYLE[id] || EDGE_STYLE[T.PATH];
    const c = mk(16, 16), x = c.getContext('2d'), r = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
    const water = id === T.WATER || id === T.ICE;
    const N = mask & 1, E = mask & 2, S = mask & 4, W = mask & 8;
    if (water) {
      if (N) { r(0, 0, 16, 2, st.dark); r(0, 2, 16, 1, st.hi); }
      if (S) { r(0, 14, 16, 2, st.dark); r(0, 13, 16, 1, st.hi); }
      if (W) { r(0, 0, 2, 16, st.dark); r(2, 0, 1, 16, st.hi); }
      if (E) { r(14, 0, 2, 16, st.dark); r(13, 0, 1, 16, st.hi); }
    } else {
      if (N) { r(0, 0, 16, 1, st.dark); r(0, 1, 16, 2, st.lo); r(0, 3, 16, 1, st.hi); }
      if (S) { r(0, 14, 16, 1, st.hi); r(0, 15, 16, 1, st.lo); }
      if (W) { r(0, 0, 1, 16, st.dark); r(1, 0, 2, 16, st.lo); r(3, 0, 1, 16, st.hi); }
      if (E) { r(15, 0, 1, 16, st.dark); r(13, 0, 2, 16, st.lo); r(12, 0, 1, 16, st.hi); }
      if (N && W) { x.clearRect(0, 0, 2, 2); r(2, 2, 2, 2, st.lo); }
      if (N && E) { x.clearRect(14, 0, 2, 2); r(12, 2, 2, 2, st.lo); }
      if (S && W) { x.clearRect(0, 14, 2, 2); r(2, 12, 2, 2, st.lo); }
      if (S && E) { x.clearRect(14, 14, 2, 2); r(12, 12, 2, 2, st.lo); }
    }
    edgeCache[k] = c; return c;
  };

  /* ===== DEKOR (transparente 16x16-Kacheln für Böden) ===== */
  Art.decor = {
    [T.GRASS]: [
      tile(201, (P) => { P.r(4, 11, 1, 3, '#3c7f3c'); P.px(3, 9, '#3c7f3c'); P.px(5, 9, '#3c7f3c'); P.px(4, 8, '#9fe07c'); P.px(3, 10, '#7cc45e'); P.px(5, 10, '#7cc45e'); P.px(4, 10, '#8fd06a'); }),
      tile(202, (P) => { P.r(9, 2, 1, 3, '#ff8fb0'); P.px(8, 1, '#ffd0e0'); P.px(10, 1, '#ffd0e0'); P.px(9, 0, '#ffd0e0'); P.px(9, 1, '#fff6b0'); P.px(9, 4, '#3c7f3c'); P.px(8, 5, '#7cc45e'); }),
      tile(203, (P) => { P.r(10, 12, 3, 2, '#8f9a8c'); P.px(10, 11, '#c2ccbe'); P.px(11, 13, '#6f7a6c'); P.px(3, 3, '#79c45e'); P.px(4, 2, '#9fe07c'); P.px(4, 4, '#4f9a44'); }),
      tile(204, (P) => { P.r(2, 11, 2, 2, '#d94a4a'); P.px(2, 10, '#ff9a8a'); P.px(3, 13, '#fff2d8'); P.r(12, 4, 1, 2, '#3c7f3c'); P.px(11, 5, '#7cc45e'); P.px(13, 5, '#7cc45e'); })
    ],
    [T.DARKGRASS]: [tile(211, (P) => { P.r(5, 4, 1, 3, '#2f5e3a'); P.px(4, 3, '#78b47a'); P.px(6, 3, '#78b47a'); P.px(10, 11, '#b8d47a'); P.px(11, 10, '#d8e89a'); P.px(11, 12, '#b8d47a'); P.px(10, 12, '#8a6a3a'); })],
    [T.SNOW]: [tile(221, (P) => { P.r(4, 3, 3, 1, '#bfd4ea'); P.px(5, 4, '#f2faff'); P.r(11, 10, 2, 1, '#f6fbff'); P.px(9, 13, '#9fb8d4'); })],
    [T.MARSH]: [tile(231, (P) => { P.r(9, 3, 3, 3, '#3f7a5a'); P.px(9, 5, '#8fc06a'); P.px(10, 2, '#6fae4a'); P.px(11, 4, '#2c4a3c'); P.px(4, 10, '#8fc06a'); P.px(4, 11, '#3f7a5a'); })],
    [T.RIFT]: [tile(241, (P) => { P.r(11, 2, 2, 4, '#7de8ff'); P.px(11, 2, '#e0fbff'); P.px(12, 5, '#4a86c8'); P.px(4, 11, '#ff8fe0'); P.px(5, 12, '#a85ad6'); })]
  };


  /* ===== KACHELN HD: 32x32 Pixel, 1:1 auf der 960x540-Buehne ===== */
  // Die Welt zeichnet jede Kachel in ein 16x16-Feld (logisch) = 32x32 Geraete-Pixel.
  // Die Kacheln haben deshalb ein echtes 32x32-Raster mit feinen 1-px-Details.
  const TS = 32;
  function tile32(seed, draw) {
    const c = mk(TS, TS), x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    const P = {
      r(a, b, w, h, col) { x.fillStyle = col; x.fillRect(a, b, w, h); },
      px(a, b, col) { x.fillStyle = col; x.fillRect(a, b, 1, 1); },
      R: rng(seed)
    };
    draw(P); return c;
  }
  const tFill = (P, col) => P.r(0, 0, TS, TS, col);
  function tSpeck(P, n, cols) { for (let i = 0; i < n; i++) P.px((P.R() * TS) | 0, (P.R() * TS) | 0, cols[(P.R() * cols.length) | 0]); }
  function tMottle(P, n, cols) { for (let i = 0; i < n; i++) { const gx = (P.R() * 15) | 0, gy = (P.R() * 15) | 0; P.r(gx * 2, gy * 2, 2, 2, cols[(P.R() * cols.length) | 0]); } }
  function tDisc(P, cx, cy, r, col, col2) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r + r * 0.6) continue;
      P.px(Math.round(cx + dx), Math.round(cy + dy), col2 && dx + dy > 0 ? col2 : col);
    }
  }
  function tBlob(P, cx, cy, rx, ry, col) {
    for (let dy = -ry; dy <= ry; dy++) {
      const k = Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry + 0.001))), hw = Math.round(rx * k);
      P.r(Math.round(cx - hw), Math.round(cy + dy), hw * 2 + 1, 1, col);
    }
  }
  function tTuft(P, bx, by, big, pal) {
    pal = pal || ['#c8f29a', '#9fe07c', '#7cc45e', '#4f9a4c', '#3c7f3c'];
    P.px(bx, by - 1, pal[0]); P.px(bx, by - 2, big ? pal[1] : pal[2]); P.px(bx, by, pal[1]); P.px(bx, by + 1, pal[2]); P.px(bx, by + 2, pal[3]); P.px(bx, by + 3, pal[4]);
    P.px(bx - 1, by + 1, pal[2]); P.px(bx - 1, by + 2, pal[3]); P.px(bx - 2, by + 2, pal[3]); P.px(bx - 2, by + 3, pal[4]);
    P.px(bx + 1, by + 1, pal[2]); P.px(bx + 1, by + 2, pal[3]); P.px(bx + 2, by + 2, pal[3]); P.px(bx + 2, by + 3, pal[4]);
  }
  const DARKPAL = ['#b8e08a', '#8fd06a', '#6fae5e', '#3f7a44', '#2f5e3a'];

  function tGrassBase(P) {
    tFill(P, '#6ab652'); tMottle(P, 10, ['#63ad4c', '#73bd59', '#5fa84a']);
    tSpeck(P, 44, ['#5aa345', '#7cc45e', '#62ad4b', '#8fd06a', '#4f9a44']);
  }
  function tGrass(P) { tGrassBase(P); for (let i = 0; i < 5; i++) tTuft(P, 3 + ((P.R() * 26) | 0), 8 + ((P.R() * 21) | 0), P.R() > 0.5); P.px(1 + ((P.R() * 30) | 0), 1 + ((P.R() * 30) | 0), '#3c7f3c'); }
  function tFlower(P) {
    tGrassBase(P);
    const cols = [['#ffe45c', '#fff6b0', '#e8a83a'], ['#ff8fb0', '#ffd0e0', '#e05a8a'], ['#8fb8ff', '#d0e0ff', '#5a8ae0'], ['#ff7a6a', '#ffd0b8', '#c84a4a']];
    for (let i = 0; i < 4; i++) {
      const fx = 4 + ((P.R() * 23) | 0), fy = 7 + ((P.R() * 19) | 0), cc = cols[(P.R() * cols.length) | 0];
      P.r(fx, fy + 2, 1, 4, '#2f6f34'); P.px(fx - 1, fy + 4, '#5aa34a'); P.px(fx + 1, fy + 5, '#5aa34a'); P.px(fx - 2, fy + 5, '#3f8a40');
      P.px(fx, fy - 1, cc[0]); P.px(fx - 1, fy, cc[0]); P.px(fx + 1, fy, cc[0]); P.px(fx, fy + 1, cc[2]);
      P.px(fx - 1, fy - 1, cc[2]); P.px(fx + 1, fy - 1, cc[2]); P.px(fx, fy, cc[1]); P.px(fx, fy - 2, cc[1]);
    }
  }
  function tTall(P) {
    tGrassBase(P);
    P.r(0, 26, 32, 6, '#2f6f3a'); P.r(0, 25, 32, 1, '#3f8a44');
    for (let i = 0; i < 26; i++) {
      const bx = 2 + ((P.R() * 27) | 0), by = 11 + ((P.R() * 18) | 0), h = 5 + ((P.R() * 4) | 0);
      P.r(bx - 1, by - 1, 1, h, '#2a6636'); P.r(bx, by - 2, 1, h + 1, '#3f9148'); P.r(bx + 1, by, 1, h - 1, '#66c25a');
      P.px(bx, by - h - 1, '#a8e87a'); P.px(bx + 1, by - h, '#8fd06a'); P.px(bx + 2, by + 1, '#2f6f3a');
    }
    for (let i = 0; i < 6; i++) P.r((P.R() * 29) | 0, 28 + ((P.R() * 3) | 0), 3, 1, '#244f2e');
  }
  function tDarkGrass(P) {
    tFill(P, '#4a8450'); tMottle(P, 12, ['#427a4a', '#528c58', '#4c8652']);
    tSpeck(P, 40, ['#3e7346', '#58945c', '#467e4c', '#5f9e62']);
    for (let i = 0; i < 5; i++) tTuft(P, 3 + ((P.R() * 26) | 0), 8 + ((P.R() * 21) | 0), false, DARKPAL);
    const lx = 4 + ((P.R() * 22) | 0), ly = 4 + ((P.R() * 22) | 0);
    P.r(lx, ly, 3, 1, '#b8d47a'); P.px(lx + 1, ly - 1, '#d8e89a'); P.px(lx, ly + 1, '#8a6a3a');
    P.px(24 + ((P.R() * 5) | 0), 20 + ((P.R() * 8) | 0), '#e8d9a8');
  }
  function tPath(P) {
    tFill(P, '#dcb977'); tMottle(P, 14, ['#d2ae6c', '#e6c584', '#d6b271']);
    tSpeck(P, 46, ['#cfa966', '#edd096', '#c49c5a', '#e8c987', '#b8905a']);
    for (let i = 0; i < 6; i++) {
      const cx = 2 + ((P.R() * 25) | 0), cy = 3 + ((P.R() * 25) | 0);
      P.r(cx, cy, 3, 2, '#c49c5a'); P.r(cx, cy, 3, 1, '#f3dfaf'); P.px(cx + 2, cy + 1, '#9a7444'); P.px(cx - 1, cy + 2, '#b08a54');
    }
    for (let i = 0; i < 4; i++) { const cx = 2 + ((P.R() * 25) | 0), cy = 3 + ((P.R() * 25) | 0); P.r(cx, cy, 3, 1, '#b58e54'); P.px(cx + 1, cy + 1, '#a37c48'); P.px(cx + 2, cy + 2, '#a37c48'); }
    for (let i = 0; i < 5; i++) { const ex = P.R() < 0.5 ? ((P.R() * 3) | 0) : 29 + ((P.R() * 3) | 0), ey = (P.R() * 30) | 0; P.px(ex, ey, '#6ab652'); P.px(ex, ey + 1, '#4f9a44'); }
  }
  function tWater(P) {
    tFill(P, '#3183d4'); tMottle(P, 9, ['#2c7bcc', '#3a8ede', '#2f7fce']);
    for (let i = 0; i < 5; i++) {
      const y = 3 + i * 6 + ((P.R() * 2) | 0), x = 2 + ((P.R() * 19) | 0), ww = 7 + ((P.R() * 3) | 0);
      P.r(x, y, ww, 1, '#4ca2ec'); P.r(x + 2, y + 1, ww - 3, 1, '#2266b2'); P.r(x + 2, y - 1, ww - 4, 1, '#9fdcfa'); P.px(x + 1, y - 2, '#c8f0ff'); P.px(x + ww, y + 1, '#5cb4f2');
    }
    for (let i = 0; i < 4; i++) P.px((P.R() * 30) | 0, (P.R() * 30) | 0, '#dff7ff');
    for (let i = 0; i < 3; i++) P.r(3 + ((P.R() * 24) | 0), 26 + ((P.R() * 4) | 0), 4, 1, '#5cb4f2');
  }
  function tIce(P) {
    tFill(P, '#86c8e8'); tMottle(P, 9, ['#7ec1e3', '#90d0ee', '#84c6e6']);
    tSpeck(P, 26, ['#72b8dc', '#9cd6f0', '#a8e0f6']);
    for (let i = 0; i < 3; i++) { let cx = 3 + ((P.R() * 24) | 0), cy = 3 + ((P.R() * 22) | 0); for (let k = 0; k < 5; k++) { P.px(cx, cy, '#5a98bc'); P.px(cx, cy + 1, '#bfe8fa'); cx += P.R() < 0.5 ? 1 : -1; cy += 1; } }
    for (let i = 0; i < 4; i++) { const sx = 2 + ((P.R() * 26) | 0), sy = 2 + ((P.R() * 26) | 0); P.r(sx, sy, 4, 1, '#d8f4ff'); P.px(sx + 1, sy + 1, '#eafcff'); }
  }
  function tTree(P) {
    P.r(7, 29, 18, 2, 'rgba(10,14,24,0.25)');
    P.r(13, 20, 6, 11, '#4e3320'); P.r(14, 20, 2, 11, '#8a5c38'); P.r(17, 21, 1, 10, '#3a2416'); P.r(16, 20, 1, 11, '#6b4528');
    P.r(11, 29, 2, 2, '#4e3320'); P.r(19, 29, 2, 2, '#4e3320'); P.r(12, 31, 8, 1, '#2f1c10');
    P.px(14, 24, '#5c3c22'); P.px(15, 27, '#5c3c22'); P.px(16, 22, '#8a5c38');
    tDisc(P, 17, 14, 14, '#143f2b'); tDisc(P, 16, 13, 14, '#1d5a3a');
    tDisc(P, 13, 11, 10, '#2f7c4a'); tDisc(P, 22, 13, 8, '#2a7445'); tDisc(P, 15, 20, 8, '#2a7445'); tDisc(P, 8, 17, 6, '#2a7445');
    tDisc(P, 12, 9, 7, '#3f9556', '#2f7c4a'); tDisc(P, 8, 15, 4, '#3f9556', '#2f7c4a'); tDisc(P, 19, 7, 4, '#49a05c', '#3f9556');
    tDisc(P, 11, 8, 3, '#49a05c'); tDisc(P, 8, 13, 2, '#66b866'); tDisc(P, 17, 6, 2, '#66b866');
    for (let i = 0; i < 10; i++) { const hx = 6 + ((P.R() * 19) | 0), hy = 4 + ((P.R() * 13) | 0); P.px(hx, hy, P.R() > 0.5 ? '#8fd882' : '#7ccc72'); }
    for (const [lx, ly] of [[20, 10], [24, 14], [16, 22], [11, 21], [6, 18], [23, 19], [14, 16], [18, 18]]) P.px(lx, ly, '#164a30');
    for (const [lx, ly] of [[21, 11], [17, 23], [10, 20], [5, 19]]) P.px(lx, ly, '#0f3624');
    for (let i = 0; i < 6; i++) { const hx = 4 + ((P.R() * 24) | 0), hy = 2 + ((P.R() * 10) | 0); P.px(hx, hy, '#a8e89a'); }
  }
  function tCanopy(P) {
    tFill(P, '#143f2b');
    tDisc(P, 12, 10, 13, '#1d5a3a'); tDisc(P, 23, 13, 12, '#1d5a3a'); tDisc(P, 10, 23, 11, '#1d5a3a'); tDisc(P, 22, 24, 11, '#1d5a3a');
    tDisc(P, 11, 9, 10, '#2f7c4a'); tDisc(P, 23, 12, 9, '#2a7445'); tDisc(P, 9, 22, 8, '#2a7445'); tDisc(P, 22, 23, 8, '#2a7445'); tDisc(P, 16, 16, 8, '#2f7c4a');
    tDisc(P, 10, 8, 6, '#3f9556', '#2f7c4a'); tDisc(P, 21, 10, 5, '#3f9556', '#2f7c4a'); tDisc(P, 7, 18, 4, '#3f9556', '#2f7c4a'); tDisc(P, 18, 20, 5, '#3f9556', '#2f7c4a');
    tDisc(P, 9, 7, 3, '#49a05c'); tDisc(P, 19, 9, 3, '#49a05c'); tDisc(P, 6, 16, 2, '#66b866'); tDisc(P, 16, 18, 2, '#66b866');
    for (let i = 0; i < 16; i++) { const hx = 2 + ((P.R() * 28) | 0), hy = 2 + ((P.R() * 28) | 0); P.px(hx, hy, P.R() > 0.5 ? '#8fd882' : '#7ccc72'); }
    for (const [lx, ly] of [[27, 8], [29, 16], [24, 28], [15, 25], [4, 26], [12, 14], [20, 15], [6, 12], [26, 22], [3, 7], [17, 5], [30, 29]]) P.px(lx, ly, '#164a30');
    for (const [lx, ly] of [[28, 9], [25, 26], [5, 27], [13, 15], [21, 16], [4, 8]]) P.px(lx, ly, '#0f3624');
  }
  function tRock(P) {
    P.r(6, 30, 22, 2, 'rgba(10,14,24,0.22)');
    tDisc(P, 17, 20, 10, '#33374a'); tDisc(P, 15, 17, 10, '#33374a'); P.r(6, 22, 24, 9, '#33374a'); P.r(8, 30, 20, 2, '#33374a'); P.r(11, 31, 14, 1, '#33374a');
    tDisc(P, 16, 18, 8, '#7c8296', '#666c82'); P.r(8, 22, 19, 6, '#7c8296'); P.r(9, 28, 17, 2, '#5a6074'); P.r(10, 30, 15, 1, '#4a4e62');
    tDisc(P, 13, 15, 4, '#a6adbe', '#8e95a8'); P.r(10, 18, 5, 2, '#c2c8d6'); P.r(12, 13, 3, 2, '#d2d8e4'); P.px(11, 15, '#e4e8f0');
    P.r(24, 20, 4, 6, '#5a6074'); P.r(22, 26, 5, 2, '#4f5468'); P.r(9, 24, 8, 2, '#6e7488');
    P.r(17, 18, 1, 4, '#3e4254'); P.r(18, 22, 1, 3, '#3e4254'); P.r(16, 25, 3, 1, '#3e4254'); P.px(19, 20, '#4a4e62');
    for (const [mx, my, mw] of [[7, 27, 4], [22, 28, 5], [12, 30, 3], [25, 26, 3]]) { P.r(mx, my, mw, 1, '#6fae3e'); P.r(mx + 1, my - 1, Math.max(1, mw - 2), 1, '#8fd05a'); P.px(mx + mw - 1, my + 1, '#4f8a34'); }
  }
  function tSnowBase(P) {
    tFill(P, '#dbe9f6'); tMottle(P, 10, ['#d2e2f2', '#e6f1fb', '#d6e5f4']);
    tSpeck(P, 40, ['#c8daee', '#f2faff', '#c0d4ea', '#e8f3fc']);
    for (let i = 0; i < 3; i++) { const sx = 2 + ((P.R() * 20) | 0), sy = 4 + ((P.R() * 24) | 0); P.r(sx, sy, 6, 1, '#f6fbff'); P.r(sx + 1, sy + 1, 5, 1, '#c2d4e8'); P.px(sx - 1, sy, '#e4f0fa'); }
  }
  function tSnow(P) { tSnowBase(P); for (let i = 0; i < 4; i++) { const sx = 2 + ((P.R() * 27) | 0), sy = 2 + ((P.R() * 27) | 0); P.px(sx, sy, '#ffffff'); P.px(sx + 1, sy - 1, '#bfe0f6'); } }
  function tSnowPath(P) {
    tFill(P, '#a9b7cb'); tMottle(P, 12, ['#a0aec2', '#b3c0d3', '#a6b4c8']);
    tSpeck(P, 40, ['#98a7bc', '#bccadb', '#8a99b0', '#c8d4e2']);
    for (let i = 0; i < 4; i++) { const sx = 2 + ((P.R() * 18) | 0), sy = 3 + ((P.R() * 24) | 0); P.r(sx, sy, 8, 1, '#cfdbe8'); P.r(sx + 2, sy + 1, 4, 1, '#8e9db4'); P.r(sx + 1, sy - 1, 3, 1, '#e6eef8'); }
    for (let i = 0; i < 4; i++) { const cx = 3 + ((P.R() * 25) | 0), cy = 3 + ((P.R() * 25) | 0); P.r(cx, cy, 2, 2, '#8a99b0'); P.px(cx, cy, '#d6e0ec'); }
  }
  function tSnowTall(P) {
    tSnowBase(P);
    const blades = [[4, 27], [8, 29], [13, 26], [18, 28], [23, 25], [28, 27], [6, 17], [11, 16], [17, 15], [23, 16], [27, 14], [8, 8], [14, 7], [20, 8], [26, 7]];
    for (const [bx, by] of blades) {
      const h = 5 + ((P.R() * 3) | 0);
      P.r(bx - 1, by - h + 2, 1, h - 1, '#4f7fa8'); P.r(bx, by - h, 1, h + 1, '#7fb0d8'); P.r(bx + 1, by - h + 3, 1, h - 2, '#bfe2f6');
      P.px(bx, by - h - 1, '#ffffff'); P.px(bx + 1, by - h, '#e8f8ff'); P.px(bx + 2, by - 2, '#5a8ab4');
    }
    P.r(0, 28, 32, 4, '#b6c8dc'); P.r(0, 28, 32, 1, '#e8f2fb');
    for (let i = 0; i < 5; i++) P.r((P.R() * 28) | 0, 29 + ((P.R() * 3) | 0), 3, 1, '#8fb2d2');
  }
  function tSnowTree(P) {
    P.r(10, 29, 13, 2, 'rgba(10,14,24,0.2)');
    P.r(14, 24, 4, 8, '#4a3a34'); P.r(15, 24, 1, 8, '#7a6258'); P.r(13, 30, 6, 2, '#3a2c26');
    const tier = (top, base, half) => {
      for (let y = top; y <= base; y++) {
        const k = (y - top) / Math.max(1, base - top), hw = Math.round(1 + k * half);
        P.r(16 - hw, y, hw * 2 + 1, 1, '#1f4f3e');
        P.r(16 - hw, y, Math.max(1, Math.round(hw * 0.7)), 1, '#2a6350');
        if (k > 0.72) P.r(16 - Math.round(hw * 0.5), y, hw + 1, 1, '#173d30');
        if (y <= top + 2) { const sw = Math.round(hw * (y === top ? 0.55 : y === top + 1 ? 0.85 : 0.95)); P.r(16 - sw, y, sw * 2 + 1, 1, y === top ? '#ffffff' : y === top + 1 ? '#f2faff' : '#cfe2f2'); }
        if (y === top + 3 && hw > 3) { P.px(16 - hw + 1, y, '#eef8ff'); P.px(16 + hw - 1, y, '#dbe9f6'); }
      }
      P.px(16 - half - 1, base, '#173d30'); P.px(16 + half + 1, base, '#173d30');
    };
    tier(1, 9, 6); tier(7, 16, 9); tier(13, 22, 11); tier(18, 27, 12);
    P.r(12, 13, 8, 2, '#f6fbff'); P.r(9, 21, 14, 2, '#eef8ff'); P.px(8, 21, '#ffffff'); P.px(17, 6, '#ffffff'); P.px(10, 6, '#dbe9f6');
    P.px(23, 14, '#ffffff'); P.px(7, 27, '#eef8ff'); P.px(26, 26, '#ffffff'); P.px(13, 2, '#ffffff');
    for (let i = 0; i < 6; i++) { const sx = 4 + ((P.R() * 24) | 0), sy = 6 + ((P.R() * 22) | 0); P.px(sx, sy, '#dbe9f6'); }
  }
  function tMarshBase(P) {
    tFill(P, '#4a6b58'); tMottle(P, 12, ['#426150', '#547664', '#4c6e5b']);
    tSpeck(P, 36, ['#3f5c4e', '#587c64', '#36524a', '#5f846c']);
  }
  function tMarsh(P) {
    tMarshBase(P);
    const pools = [[4, 6, 9, 3], [16, 18, 11, 3], [5, 25, 7, 2], [21, 9, 6, 2]];
    for (let i = 0; i < 3; i++) {
      const [x, y, ww, hh] = pools[(i + ((P.R() * 4) | 0)) % pools.length];
      tBlob(P, x + ww / 2, y, ww / 2, hh, '#284a52');
      tBlob(P, x + ww / 2, y - 1, Math.max(1, ww / 2 - 2), Math.max(1, hh - 1), '#3a6a72');
      P.r(x + 1, y - 1, Math.max(2, ww - 5), 1, '#6fa0a0'); P.px(x + 2, y - 2, '#a8d4cc');
    }
    for (let i = 0; i < 4; i++) { const bx = 2 + ((P.R() * 27) | 0), by = 6 + ((P.R() * 22) | 0); P.r(bx, by - 4, 1, 5, '#3f7a44'); P.px(bx, by - 5, '#7fc060'); P.px(bx + 1, by - 1, '#5aa04c'); P.px(bx - 1, by - 2, '#5aa04c'); }
    for (let i = 0; i < 6; i++) { const dx = 2 + ((P.R() * 27) | 0), dy = 3 + ((P.R() * 26) | 0); P.px(dx, dy, '#8fc06a'); P.px(dx + 1, dy, '#6fae4a'); }
    const sx = 4 + ((P.R() * 20) | 0), sy = 20 + ((P.R() * 8) | 0);
    P.r(sx, sy, 6, 3, '#6b4a2a'); P.r(sx, sy, 6, 1, '#96693c'); P.r(sx + 4, sy + 1, 2, 2, '#4a3018'); P.px(sx + 1, sy + 2, '#8a6038');
  }
  function tMarshTall(P) {
    tMarshBase(P);
    const reeds = [[5, 26, 1], [10, 29, 0], [15, 25, 1], [21, 28, 0], [26, 24, 1], [8, 15, 0], [14, 14, 1], [22, 15, 2], [18, 8, 1], [11, 6, 0], [27, 8, 0], [3, 11, 0]];
    for (const [bx, by, c] of reeds) {
      P.r(bx - 1, by - 7, 1, 7, '#2f6a3c'); P.r(bx, by - 10, 2, 11, '#4a8e46'); P.r(bx + 1, by - 7, 1, 7, '#7fc05a'); P.px(bx, by - 11, '#a8e07c'); P.px(bx + 2, by - 2, '#7fc05a'); P.px(bx - 2, by - 4, '#5aa04c');
      if (c) { P.r(bx - 1, by - 16, 4, 6, '#6b4a2a'); P.r(bx - 1, by - 16, 3, 1, '#9a7044'); P.r(bx, by - 12, 3, 1, '#8a6038'); P.px(bx, by - 17, '#c89a60'); P.px(bx + 1, by - 15, '#8a6038'); }
    }
    P.r(0, 28, 32, 4, '#2f4744');
    for (let i = 0; i < 5; i++) P.r((P.R() * 28) | 0, 29 + ((P.R() * 3) | 0), 3, 1, '#223c3e');
  }
  function tRift(P) {
    tFill(P, '#3f3760'); tMottle(P, 12, ['#382f57', '#463d6a', '#3c345c']);
    tSpeck(P, 34, ['#342c52', '#4c4372', '#2c2548', '#514878']);
    let cx = 5 + ((P.R() * 8) | 0), cy = 4 + ((P.R() * 6) | 0);
    for (let k = 0; k < 9; k++) {
      P.px(cx, cy, '#5c5188'); P.px(cx, cy + 1, '#241e38');
      if (k === 3 || k === 6) P.px(cx, cy - 1, k === 3 ? '#7a6ab0' : '#a87ae0');
      cx += P.R() < 0.5 ? 1 : -1; cy += P.R() < 0.7 ? 1 : 0;
    }
    const kx = 4 + ((P.R() * 22) | 0), ky = 5 + ((P.R() * 20) | 0), col = P.R() > 0.5 ? '#8ff0ff' : '#ff8fe0';
    P.r(kx, ky, 2, 4, '#5a4682'); P.r(kx - 1, ky + 1, 4, 2, '#5a4682'); P.px(kx, ky, col); P.px(kx + 1, ky + 1, col); P.px(kx, ky + 2, '#d8fbff');
    P.px(kx - 2, ky, '#4f4678'); P.px(kx + 3, ky + 3, '#4f4678');
  }
  function tRiftTall(P) {
    tFill(P, '#39315a'); tMottle(P, 8, ['#332b50', '#3f3762', '#352d54']);
    const blades = [[4, 27], [8, 29], [13, 26], [18, 28], [23, 25], [28, 27], [6, 16], [11, 15], [17, 14], [23, 16], [27, 13], [8, 7], [14, 6], [20, 7], [25, 6]];
    for (const [bx, by] of blades) {
      const h = 6 + ((P.R() * 3) | 0), tip = P.R() > 0.45 ? '#ff9be8' : '#8ff0ff';
      P.r(bx - 1, by - h + 2, 1, h - 1, '#4a3278'); P.r(bx, by - h, 1, h + 1, '#6a46a8'); P.r(bx + 1, by - h + 3, 1, h - 2, '#8a5ed0');
      P.px(bx, by - h - 1, tip); P.px(bx + 1, by - h, '#c88aff'); P.px(bx + 2, by - 2, '#4a3278');
      if (P.R() > 0.7) P.px(bx - 1, by - h, tip);
    }
    P.r(0, 28, 32, 4, '#241e38');
    for (let i = 0; i < 5; i++) P.r((P.R() * 28) | 0, 29 + ((P.R() * 3) | 0), 3, 1, '#1f1a32');
    for (let i = 0; i < 3; i++) P.px(3 + ((P.R() * 26) | 0), 9 + ((P.R() * 16) | 0), '#ffd0f6');
  }
  function tCliff(P) {
    tFill(P, '#6a6478'); tMottle(P, 12, ['#635d72', '#736d82', '#686278']);
    P.r(0, 0, 32, 3, '#8f88a0'); P.r(0, 0, 32, 1, '#c4bcd6'); P.r(0, 3, 32, 1, '#4a4560');
    P.r(0, 9, 32, 2, '#524c66'); P.r(0, 10, 32, 1, '#7d7690'); P.r(0, 18, 32, 2, '#4a4560'); P.r(0, 19, 32, 1, '#7d7690'); P.r(0, 26, 32, 2, '#4a4560'); P.r(0, 27, 32, 1, '#7d7690');
    for (const [bx, by, bw, bh, bc] of [[3, 5, 7, 3, '#807a94'], [18, 13, 8, 3, '#7a7488'], [6, 21, 7, 3, '#7a7488'], [22, 22, 6, 2, '#807a94'], [12, 6, 4, 2, '#8a849e']]) { P.r(bx, by, bw, bh, bc); P.r(bx, by, bw, 1, '#9a94ae'); P.r(bx + bw - 1, by + 1, 1, bh - 1, '#5a5468'); }
    for (const [rx, ry, len] of [[9, 4, 5], [24, 6, 6], [14, 15, 6], [5, 17, 4], [19, 23, 4]]) { P.r(rx, ry, 1, len, '#3a3550'); P.r(rx + 1, ry + 1, 1, Math.max(1, len - 2), '#575170'); }
    for (const [mx, my] of [[2, 13], [27, 15], [10, 28], [21, 5], [30, 24]]) { P.r(mx, my, 3, 1, '#6fae3e'); P.px(mx + 1, my - 1, '#8fd05a'); }
  }
  function tPlaza(snow) {
    return function (P) {
      const grout = snow ? '#75829a' : '#7a6f5c';
      tFill(P, grout);
      const tones = snow ? ['#b6c4d8', '#adbbd0', '#c0cee0', '#a8b6cc'] : ['#c9bb9e', '#c0b296', '#cfc1a4', '#bfb194'];
      for (let row = 0; row < 4; row++) {
        const y = row * 8, off = row % 2 ? -8 : 0;
        for (let bx = off; bx < 32; bx += 16) {
          const col = tones[(P.R() * tones.length) | 0], x0 = Math.max(0, bx + 1), x1 = Math.min(31, bx + 15);
          if (x1 <= x0) continue;
          P.r(x0, y + 1, x1 - x0 + 1, 6, col);
          const hi = snow ? '#e6f0fa' : '#e4d8bc', lo = snow ? '#8f9cb4' : '#9e9078';
          P.r(x0, y + 1, x1 - x0 + 1, 1, hi); P.r(x0, y + 1, 1, 6, hi); P.r(x0, y + 6, x1 - x0 + 1, 1, lo); P.r(x1, y + 2, 1, 5, lo);
          const mx = x0 + 2 + ((P.R() * 8) | 0), my = y + 3 + ((P.R() * 2) | 0);
          P.px(mx, my, lo); P.px(mx + 1, my, snow ? '#d0dcec' : '#d8ccb0'); if (P.R() > 0.5) P.px(mx - 2, my + 1, lo);
          if (snow && P.R() > 0.55) { P.px(x0 + 1 + ((P.R() * 8) | 0), y + 7, '#f2faff'); P.px(x1 - 1, y, '#eef8ff'); }
          if (!snow && P.R() > 0.82) { P.px(x0 + 2, y + 5, '#6fae3e'); P.px(x0 + 3, y + 5, '#8fd05a'); }
        }
      }
    };
  }
  function tBridge(P) {
    tFill(P, '#b9854e');
    for (let y = 0; y < 32; y += 8) {
      P.r(0, y, 32, 1, '#6f4a28'); P.r(0, y + 1, 32, 1, '#d9a468'); P.r(0, y + 2, 32, 4, '#b9854e'); P.r(0, y + 6, 32, 1, '#9a6a3a'); P.r(0, y + 7, 32, 1, '#4f3220');
      const off = (P.R() * 10) | 0; for (let k = 0; k < 4; k++) P.r(3 + off + k * 7, y + 3 + ((P.R() * 2) | 0), 4, 1, '#a8794a');
      P.px(4 + off, y + 2, '#6f4a28'); P.px(22 - (off >> 1), y + 5, '#6f4a28');
    }
    for (const rx of [0, 28]) {
      P.r(rx, 0, 4, 32, '#7a5230'); P.r(rx, 0, 1, 32, '#c9925a'); P.r(rx + 3, 0, 1, 32, '#4f3220');
      for (const py of [2, 10, 18, 26]) { P.r(rx, py, 4, 4, '#5a3a20'); P.r(rx, py, 4, 1, '#a8794a'); P.px(rx + 1, py + 1, '#2f1c10'); }
    }
  }
  function tRiftPath(P) {
    tFill(P, '#7a6f96'); tMottle(P, 10, ['#72678e', '#8479a2', '#766b92']);
    tSpeck(P, 30, ['#6a5f86', '#8a7fa8', '#5a5078', '#9388b2']);
    for (const [fx, fy, ww, hh] of [[2, 9, 12, 1], [18, 9, 12, 1], [14, 5, 1, 5], [27, 5, 1, 5], [6, 0, 1, 6], [10, 20, 14, 1], [22, 16, 1, 5], [3, 25, 10, 1]]) { P.r(fx, fy, ww, hh, '#463c62'); if (hh === 1) P.r(fx, fy + 1, ww, 1, '#9a8fc0'); }
    const cols = ['#b8a8e0', '#8ff0ff', '#ff9be8', '#d8c8ff'];
    for (let i = 0; i < 5; i++) { const cx = 2 + ((P.R() * 27) | 0), cy = 3 + ((P.R() * 26) | 0); P.px(cx, cy, cols[(P.R() * 4) | 0]); if (P.R() > 0.5) P.px(cx + 1, cy, '#e8dcff'); }
  }
  function tRuin(P) {
    tFill(P, '#4d486e'); tMottle(P, 10, ['#484368', '#565078', '#4b466c']);
    for (let row = 0; row < 2; row++) {
      const y0 = row * 16, off = row ? 8 : 0;
      for (let bx = off; bx < 32; bx += 16) {
        const x0 = Math.max(0, bx), x1 = Math.min(32, bx + 16);
        P.r(x0, y0, 1, 16, '#2c2846'); P.r(x0 + 1, y0 + 1, 1, 15, '#6a6494'); P.r(x0, y0, x1 - x0, 1, '#2c2846'); P.r(x0 + 1, y0 + 1, x1 - x0 - 1, 1, '#6a6494');
        P.px(x0 + 3 + ((P.R() * 9) | 0), y0 + 4 + ((P.R() * 8) | 0), '#3a3558'); P.px(x0 + 3 + ((P.R() * 9) | 0), y0 + 4 + ((P.R() * 8) | 0), '#5f5986');
      }
    }
    const glow = P.R() > 0.5 ? '#ff8fe0' : '#8ff0ff';
    for (const [gx, gy] of [[5, 5], [21, 5], [13, 14], [25, 21], [7, 24]]) {
      const col = P.R() > 0.5 ? glow : (glow === '#ff8fe0' ? '#8ff0ff' : '#ff8fe0');
      P.r(gx, gy, 3, 1, col); P.px(gx + 1, gy - 1, col); P.px(gx + 1, gy + 1, col); P.px(gx, gy + 2, '#b8a8e0'); P.px(gx + 2, gy + 2, col);
    }
    P.r(24, 12, 4, 1, '#5f5986'); P.r(14, 27, 5, 1, '#3a3558');
  }

  Art.tiles = {
    [T.GRASS]: [1, 2, 3, 4].map((s) => tile32(s * 11, tGrass)),
    [T.TALL]: [1, 2, 3].map((s) => tile32(s * 23, tTall)),
    [T.PATH]: [1, 2, 3].map((s) => tile32(s * 31, tPath)),
    [T.WATER]: [1, 2, 3].map((s) => tile32(s * 41, tWater)),
    [T.TREE]: [1, 2, 3].map((s) => tile32(s * 53, tTree)),
    [T.ROCK]: [1, 2, 3].map((s) => tile32(s * 61, tRock)),
    [T.SNOW]: [1, 2, 3].map((s) => tile32(s * 71, tSnow)),
    [T.SNOW_TALL]: [1, 2, 3].map((s) => tile32(s * 73, tSnowTall)),
    [T.SNOW_PATH]: [1, 2, 3].map((s) => tile32(s * 79, tSnowPath)),
    [T.MARSH]: [1, 2, 3].map((s) => tile32(s * 83, tMarsh)),
    [T.MARSH_TALL]: [1, 2, 3].map((s) => tile32(s * 89, tMarshTall)),
    [T.RIFT]: [1, 2, 3].map((s) => tile32(s * 97, tRift)),
    [T.RIFT_TALL]: [1, 2, 3].map((s) => tile32(s * 101, tRiftTall)),
    [T.CLIFF]: [1, 2, 3].map((s) => tile32(s * 103, tCliff)),
    [T.FLOWER]: [1, 2, 3].map((s) => tile32(s * 107, tFlower)),
    [T.PLAZA]: [1, 2, 3].map((s) => tile32(s * 109, tPlaza(false))),
    [T.SNOW_TREE]: [1, 2, 3].map((s) => tile32(s * 113, tSnowTree)),
    [T.BRIDGE]: [1, 2, 3].map((s) => tile32(s * 127, tBridge)),
    [T.DARKGRASS]: [1, 2, 3].map((s) => tile32(s * 131, tDarkGrass)),
    [T.RIFT_PATH]: [1, 2, 3].map((s) => tile32(s * 137, tRiftPath)),
    [T.SNOW_PLAZA]: [1, 2, 3].map((s) => tile32(s * 139, tPlaza(true))),
    [T.BUILDING]: [tile32(1, (P) => tFill(P, '#3a3442'))],
    [T.RUIN]: [1, 2, 3].map((s) => tile32(s * 149, tRuin)),
    [T.ICE]: [1, 2, 3].map((s) => tile32(s * 151, tIce))
  };
  Art.tileSize = TS;

  /* ===== BAUMKRONEN HD (nahtlose 32x32-Kronen fuer Baumreihen) ===== */
  Art.canopy = {
    [T.TREE]: [1, 2, 3].map((s) => tile32(s * 157, tCanopy))
  };

  /* ===== KANTEN HD (32x32) fuer Wege, Wasser und Plaetze ===== */
  Art.edgeTile = function (id, mask) {
    const k = id + '_' + mask; if (edgeCache[k]) return edgeCache[k];
    const st = EDGE_STYLE[id] || EDGE_STYLE[T.PATH];
    const c = mk(32, 32), x = c.getContext('2d'), r = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
    const water = id === T.WATER || id === T.ICE;
    const N = mask & 1, E = mask & 2, S = mask & 4, W = mask & 8;
    if (water) {
      if (N) { r(0, 0, 32, 4, st.dark); r(0, 4, 32, 2, st.hi); r(0, 6, 32, 1, st.lo); }
      if (S) { r(0, 28, 32, 4, st.dark); r(0, 26, 32, 2, st.hi); r(0, 25, 32, 1, st.lo); }
      if (W) { r(0, 0, 4, 32, st.dark); r(4, 0, 2, 32, st.hi); r(6, 0, 1, 32, st.lo); }
      if (E) { r(28, 0, 4, 32, st.dark); r(26, 0, 2, 32, st.hi); r(25, 0, 1, 32, st.lo); }
    } else {
      if (N) { r(0, 0, 32, 2, st.dark); r(0, 2, 32, 4, st.lo); r(0, 6, 32, 2, st.hi); r(0, 8, 32, 1, st.hi); }
      if (S) { r(0, 24, 32, 2, st.hi); r(0, 26, 32, 3, st.lo); r(0, 29, 32, 3, st.dark); }
      if (W) { r(0, 0, 2, 32, st.dark); r(2, 0, 4, 32, st.lo); r(6, 0, 2, 32, st.hi); }
      if (E) { r(30, 0, 2, 32, st.dark); r(26, 0, 4, 32, st.lo); r(24, 0, 2, 32, st.hi); }
      if (N && W) { x.clearRect(0, 0, 4, 4); r(4, 4, 4, 4, st.lo); r(4, 4, 2, 2, st.hi); }
      if (N && E) { x.clearRect(28, 0, 4, 4); r(24, 4, 4, 4, st.lo); r(26, 4, 2, 2, st.hi); }
      if (S && W) { x.clearRect(0, 28, 4, 4); r(4, 24, 4, 4, st.lo); r(4, 26, 2, 2, st.hi); }
      if (S && E) { x.clearRect(28, 28, 4, 4); r(24, 24, 4, 4, st.lo); r(26, 26, 2, 2, st.hi); }
      const R = rng(id * 17 + mask * 31 + 5);
      for (let i = 0; i < 5; i++) { const t = 3 + ((R() * 26) | 0), ww = 2 + ((R() * 3) | 0); if (N) r(t, 7, ww, 2, st.lo); if (S) r(t, 25, ww, 1, st.lo); if (W) r(6, t, 2, ww, st.lo); if (E) r(24, t, 2, ww, st.lo); }
    }
    edgeCache[k] = c; return c;
  };

  /* ===== DEKOR HD (transparente 32x32-Aufsatzstuecke fuer Boeden) ===== */
  Art.decor = {
    [T.GRASS]: [
      tile32(201, (P) => tTuft(P, 16, 18, true)),
      tile32(202, (P) => { P.r(15, 16, 1, 5, '#2f6f34'); P.px(14, 19, '#5aa34a'); P.px(16, 18, '#5aa34a'); P.r(13, 12, 5, 2, '#ff8fb0'); P.r(15, 10, 2, 5, '#ff8fb0'); P.px(12, 13, '#ffd0e0'); P.px(18, 13, '#ffd0e0'); P.px(15, 13, '#fff6b0'); P.px(16, 13, '#fff6b0'); P.px(15, 11, '#ffd0e0'); }),
      tile32(203, (P) => { P.r(14, 20, 5, 3, '#8f9a8c'); P.r(14, 20, 5, 1, '#c2ccbe'); P.r(17, 22, 2, 1, '#6f7a6c'); tTuft(P, 9, 16, false); }),
      tile32(204, (P) => { P.r(16, 17, 1, 5, '#e8dcc0'); P.r(12, 13, 9, 4, '#d94a4a'); P.r(14, 11, 5, 2, '#e86a5a'); P.px(13, 14, '#ff9a8a'); P.px(15, 12, '#ffd0c0'); P.px(19, 15, '#a83a3a'); P.r(13, 19, 7, 1, '#f2ead8'); tTuft(P, 24, 20, false); })
    ],
    [T.DARKGRASS]: [tile32(211, (P) => { tTuft(P, 15, 18, false, DARKPAL); P.r(20, 12, 1, 5, '#2f5e3a'); P.px(21, 11, '#b8d47a'); P.px(19, 10, '#d8e89a'); P.r(9, 22, 4, 1, '#7a5a30'); P.px(13, 21, '#8a6a3a'); })],
    [T.SNOW]: [tile32(221, (P) => { P.r(10, 12, 9, 2, '#c2d6ea'); P.r(12, 11, 5, 1, '#f6fbff'); P.r(21, 21, 4, 1, '#9fb8d4'); P.px(18, 13, '#ffffff'); P.px(8, 14, '#e6f1fb'); P.px(25, 19, '#ffffff'); })],
    [T.MARSH]: [tile32(231, (P) => { P.r(17, 11, 1, 6, '#3f7a5a'); P.px(17, 10, '#8fc06a'); P.px(18, 13, '#6fae4a'); P.px(15, 16, '#8fc06a'); P.r(21, 20, 3, 1, '#284a52'); P.px(22, 19, '#6fa0a0'); P.px(9, 22, '#8fc06a'); P.px(10, 23, '#3f7a5a'); })],
    [T.RIFT]: [tile32(241, (P) => { P.r(16, 12, 2, 6, '#7de8ff'); P.px(16, 12, '#e0fbff'); P.px(17, 16, '#4a86c8'); P.r(15, 15, 4, 1, '#5a4682'); P.px(8, 22, '#ff8fe0'); P.px(9, 23, '#a85ad6'); P.px(9, 22, '#ffd0f6'); })]
  };

  /* ===== OBJEKTE ===== */
  const HOUSE_STYLES = {
    red: { roof: '#b5443a', roofD: '#7d2a28', roofL: '#d96a52', wall: '#e2d2b2', wallD: '#c2ae8a', beam: '#5a3a24', door: '#6b4226', shutter: '#3f6a8a' },
    teal: { roof: '#3a7d86', roofD: '#24565e', roofL: '#5fa8ae', wall: '#ded6c0', wallD: '#bfb498', beam: '#4a3a2a', door: '#5a4630', shutter: '#a8563a' },
    green: { roof: '#547a44', roofD: '#35522c', roofL: '#7aa45e', wall: '#e6d8b8', wallD: '#c8b894', beam: '#4f3824', door: '#6b4a2c', shutter: '#8a5a3a' },
    plum: { roof: '#6f4a7d', roofD: '#4a2f58', roofL: '#946aa4', wall: '#dcd0c2', wallD: '#bcaa98', beam: '#4a3428', door: '#5f3f2c', shutter: '#3f6a6a' },
    gold: { roof: '#b08830', roofD: '#7d5f20', roofL: '#d9b04a', wall: '#e8dcc0', wallD: '#c8b894', beam: '#5a3f22', door: '#6b4522', shutter: '#6a4a8a' },
    snow: { roof: '#46648f', roofD: '#2d4568', roofL: '#6a8ab8', wall: '#c8ccd8', wallD: '#a8aec0', beam: '#454558', door: '#4f3c40', shutter: '#7a5a9a', snow: true }
  };
  function buildHouse(st) {
    return pixelSprite(64, 48, (P) => {
      const s = HOUSE_STYLES[st] || HOUSE_STYLES.red;
      /* --- Schornstein (hinter dem Dach) --- */
      P.r(44, 0, 8, 10, s.roofD); P.r(43, 0, 10, 2, s.beam); P.r(44, 1, 1, 3, s.roofL);
      for (let y = 3; y < 9; y += 3) P.r(45, y, 6, 1, '#0000002e');
      P.r(50, 5, 2, 2, '#00000026');
      if (s.snow) { P.r(42, 0, 12, 3, '#f2faff'); P.r(43, 2, 10, 1, '#c8dcee'); }
      /* --- Dach mit Schindelreihen --- */
      for (let y = 3; y < 24; y++) {
        const inset = Math.max(1, Math.round(15 - ((y - 3) / 20) * 14)), w = 64 - inset * 2, m = (y - 3) % 4, off = (((y - 3) >> 2) & 1) ? 3 : 0;
        P.r(inset, y, w, 1, s.roof);
        if (m === 0) { for (let x = inset + 2 + off; x < 64 - inset - 2; x += 6) P.r(x, y, 2, 1, s.roofL); }
        else if (m === 2) { for (let x = inset + 4 + off; x < 64 - inset - 2; x += 6) P.px(x, y, s.roofD); }
        else if (m === 3) { P.r(inset, y, w, 1, s.roofD); for (let x = inset + 3 + off; x < 64 - inset - 2; x += 6) P.r(x, y, 2, 1, s.roofL); }
        else { P.px(inset + 2, y, s.roofL); }
      }
      // Firstbalken
      P.r(29, 2, 6, 2, s.roofD); P.r(30, 1, 4, 1, s.roofL); P.px(28, 2, s.roofD); P.px(35, 2, s.roofD);
      // Dachkanten
      for (let y = 3; y < 24; y++) { const inset = Math.max(1, Math.round(15 - ((y - 3) / 20) * 14)); P.r(inset, y, 1, 1, s.roofD); P.r(63 - inset, y, 1, 1, s.roofD); }
      P.r(0, 24, 64, 1, s.roofD); P.r(1, 23, 62, 1, '#00000022');
      /* --- Dachgaube mit warmem Licht --- */
      P.r(28, 9, 8, 1, s.roofD); P.r(26, 10, 12, 1, s.roofD); P.r(26, 11, 12, 1, s.roofL);
      P.r(28, 12, 8, 7, s.beam); P.r(29, 13, 6, 5, '#ffe27a'); P.r(29, 13, 6, 2, '#fff3b8'); P.r(31, 13, 1, 5, s.beam);
      if (s.snow) { P.r(28, 9, 8, 1, '#f2faff'); P.r(26, 10, 12, 1, '#eef8ff'); P.r(26, 11, 12, 1, '#dbe9f6'); }
      /* --- Schnee oder Licht auf dem Dach --- */
      if (s.snow) {
        for (let y = 3; y < 10; y++) { const inset = Math.max(1, Math.round(15 - ((y - 3) / 20) * 14)); P.r(inset, y, 64 - inset * 2, 1, y < 8 ? '#f4fbff' : '#dbe9f6'); }
        for (let x = 3; x < 60; x += 6) { P.r(x, 22, 4, 2, '#f2faff'); P.r(x + 1, 23, 3, 1, '#cfe0ee'); }
      } else {
        P.r(30, 2, 10, 1, s.roofL); P.r(12, 22, 5, 1, s.roofL); P.r(44, 20, 6, 1, s.roofL);
      }
      /* --- Wand --- */
      P.r(4, 25, 56, 23, s.wall);
      P.r(4, 25, 56, 2, s.wallD);                       // Schatten unter der Traufe
      for (const [px, py] of [[11, 28], [31, 46], [55, 28], [8, 34], [54, 38], [10, 44], [24, 30], [38, 30], [41, 45], [20, 45], [32, 28]]) P.px(px, py, s.wallD);
      P.r(4, 45, 56, 3, s.wallD);
      for (let x = 6; x < 59; x += 7) P.r(x, 46, 4, 1, '#00000018');
      /* --- Fachwerk --- */
      P.r(4, 25, 56, 2, s.beam);                        // Rähm
      P.r(4, 25, 2, 23, s.beam); P.r(58, 25, 2, 23, s.beam);   // Eckpfosten
      P.r(7, 28, 2, 20, s.beam); P.r(55, 28, 2, 20, s.beam);   // Bundpfosten
      P.r(4, 44, 56, 1, s.beam);                        // Schwelle
      // Kopfbänder an den Ecken
      for (let k = 0; k < 3; k++) { P.px(6 + k, 28 + k, s.beam); P.px(57 - k, 28 + k, s.beam); }
      // Ecken mit Lichtkante
      P.r(4, 25, 1, 22, '#ffffff22'); P.r(7, 28, 1, 18, '#ffffff18');
      /* --- Fenster mit Läden und Blumenkasten --- */
      const drawWindow = (wx, wy) => {
        // Rahmen 16x16 ab (wx, wy)
        P.r(wx, wy, 16, 16, s.beam);
        // Läden innen links und rechts (3px) mit Lamellen
        P.r(wx + 1, wy + 1, 3, 14, s.shutter); P.r(wx + 12, wy + 1, 3, 14, s.shutter);
        for (let k = 0; k < 5; k++) { P.r(wx + 1, wy + 2 + k * 3, 3, 1, '#00000030'); P.r(wx + 12, wy + 2 + k * 3, 3, 1, '#00000030'); P.px(wx + 1, wy + 2 + k * 3, '#ffffff28'); P.px(wx + 12, wy + 2 + k * 3, '#ffffff28'); }
        // Glas 8 breit mit Sprossen
        P.r(wx + 4, wy + 1, 8, 14, '#ffe27a'); P.r(wx + 4, wy + 1, 8, 4, '#fff3b8'); P.r(wx + 4, wy + 1, 8, 1, '#fffbe0');
        P.r(wx + 7, wy + 1, 2, 14, s.beam); P.r(wx + 4, wy + 7, 8, 2, s.beam);
        P.r(wx + 5, wy + 3, 2, 2, '#ffffff'); P.r(wx + 9, wy + 9, 2, 2, '#ffffff'); P.px(wx + 9, wy + 3, '#ffe9a0'); P.px(wx + 5, wy + 9, '#ffe9a0');
        // Blumenkasten
        P.r(wx - 1, wy + 14, 18, 1, s.beam); P.r(wx, wy + 15, 16, 2, '#b9854e'); P.r(wx, wy + 15, 16, 1, '#d9a468'); P.px(wx + 15, wy + 16, '#8a5c38');
        const fc = ['#ff6b7a', '#ffe45c', '#ff8fb0', '#ffe45c', '#a8d0ff', '#ff6b7a'];
        for (let k = 0; k < 6; k++) { const fx = wx + 1 + k * 3; P.px(fx, wy + 13, '#3c7f3c'); P.r(fx - 1, wy + 11, 3, 2, fc[k]); P.px(fx, wy + 12, '#fff6c8'); P.px(fx - 1, wy + 13, '#5aa34a'); }
      };
      drawWindow(10, 27); drawWindow(38, 27);
      /* --- Tür mit Bogen, Fenster und Stufe --- */
      P.r(26, 31, 11, 15, s.beam); P.r(27, 30, 9, 1, s.beam); P.r(28, 29, 7, 1, s.beam);
      P.r(27, 31, 9, 14, s.door); P.r(28, 30, 7, 1, s.door);
      P.r(27, 31, 1, 14, '#ffffff22'); P.r(35, 31, 1, 14, '#00000038');
      P.r(30, 33, 1, 12, '#3a2414'); P.r(33, 33, 1, 12, '#3a2414');
      P.r(28, 32, 6, 4, s.beam); P.r(29, 33, 4, 2, '#ffe27a'); P.px(29, 33, '#fff6d0'); P.r(31, 33, 1, 2, s.beam);
      P.r(34, 39, 2, 2, '#ffd95e'); P.px(34, 39, '#fff6c8');
      P.r(25, 45, 13, 1, '#b0a288'); P.r(24, 46, 15, 2, '#8a7d66'); P.r(24, 46, 15, 1, '#a89a80');
      // kleine Laterne über der Tür
      P.r(31, 24, 1, 2, s.beam); P.r(30, 26, 4, 3, s.beam); P.r(31, 26, 2, 2, '#ffe27a'); P.px(31, 26, '#fffbe0');
      /* --- Efeu an der rechten Wand --- */
      P.r(54, 29, 1, 14, '#3c7f3c'); P.px(53, 31, '#5aa34a'); P.px(53, 35, '#6fbe56'); P.px(54, 33, '#6fbe56'); P.px(55, 30, '#5aa34a'); P.px(53, 39, '#3c7f3c'); P.px(54, 37, '#8fd06a');
      if (s.snow) {
        P.r(4, 45, 13, 2, '#eef8ff'); P.r(38, 45, 22, 2, '#eef8ff'); P.r(9, 44, 6, 1, '#f6fbff'); P.r(42, 44, 10, 1, '#f6fbff'); P.r(4, 47, 8, 1, '#c8dcee'); P.r(40, 47, 20, 1, '#c8dcee');
      }
    }, '#1a1320');
  }
  Art.houseCanvas = function (style) { return buildHouse(style); };

  function buildFountain(frame) {
    return pixelSprite(32, 32, (P) => {
      P.r(3, 24, 26, 3, '#5a5f72'); P.r(4, 26, 24, 4, '#7d8294'); P.r(6, 29, 20, 2, '#4a4e60');
      P.r(1, 18, 30, 6, '#7d8294'); P.r(2, 18, 28, 2, '#a8aec0'); P.r(3, 17, 26, 2, '#c8cedc');
      P.r(4, 19, 24, 4, frame ? '#3a86b8' : '#2e6f9e');
      P.r(6 + (frame ? 3 : 0), 20, 6, 1, '#7cc0e2'); P.r(19 - (frame ? 4 : 0), 21, 5, 1, '#7cc0e2');
      P.r(21, 22, 2, 1, '#bfe6f5'); P.r(9, 22, 2, 1, '#bfe6f5');
      // Mittelsäule
      P.r(14, 9, 4, 11, '#a8aec0'); P.r(15, 9, 1, 11, '#d4dae4'); P.r(13, 8, 6, 2, '#c8cedc');
      P.r(11, 5, 10, 4, '#8f95a8'); P.r(12, 4, 8, 2, '#c8cedc'); P.r(13, 3, 6, 2, '#7cc0e2');
      // Wasserstrahl
      P.r(15, 6, 2, 9, '#7cc0e2'); P.r(16, 8, 1, 6, '#bfe6f5');
      P.r(9, 12 + (frame ? 1 : 0), 2, 4, '#7cc0e2'); P.r(21, 13 - (frame ? 1 : 0), 2, 4, '#7cc0e2');
      P.r(5, 15, 2, 2, '#bfe6f5'); P.r(25, 16, 2, 2, '#bfe6f5');
      // Glanz
      P.r(frame ? 7 : 20, 10, 1, 1, '#fff6c8'); P.r(frame ? 24 : 8, 8, 1, 1, '#fff6c8');
    }, '#1a1320');
  }

  function buildGate(frame) {
    return pixelSprite(32, 48, (P) => {
      // Steinpfeiler
      for (const px of [1, 25]) {
        P.r(px, 10, 6, 36, '#5c5a70'); P.r(px, 10, 2, 36, '#7d7b94'); P.r(px + 4, 10, 2, 36, '#44425a');
        P.r(px - 1, 8, 8, 3, '#8f8ca8'); P.r(px, 14, 6, 1, '#44425a'); P.r(px, 24, 6, 1, '#44425a'); P.r(px, 34, 6, 1, '#44425a');
        P.r(px + 2, 18, 2, 4, '#8ff0ff'); P.r(px + 2, 28, 2, 4, frame ? '#ff8fe0' : '#8ff0ff');
        P.r(px, 43, 6, 3, '#3d3956');
      }
      // Bogen
      P.r(4, 4, 24, 6, '#4a4664'); P.r(4, 4, 24, 2, '#6a6690');
      for (let x = 6; x < 26; x += 4) P.r(x, 7, 2, 2, frame ? '#ff5dc8' : '#8ff0ff');
      P.r(12, 2, 8, 3, '#6a6690'); P.r(14, 1, 4, 2, frame ? '#ffd95e' : '#8ff0ff');
      // Nebelschleier
      const cols = ['#1e4a5a', '#2a7a80', '#49b8ae', '#8ff0dc'];
      for (let y = 12; y < 46; y++) {
        const wave = Math.round(Math.sin((y + (frame ? 3 : 0)) * 0.7) * 2);
        P.r(7, y, 18, 1, cols[(Math.floor((y + (frame ? 2 : 0)) / 5) + wave) & 1 ? 2 : 1]);
        if ((y + (frame ? 0 : 3)) % 5 === 0) P.r(9 + ((y * 3 + (frame ? 2 : 0)) % 10), y, 4, 1, cols[3]);
        if ((y + (frame ? 2 : 0)) % 7 === 0) P.r(11 + ((y * 5 + (frame ? 4 : 0)) % 8), y, 3, 1, '#1e4a5a');
      }
      P.r(7, 27, 18, 2, '#3d3956'); P.r(14, 26, 4, 4, frame ? '#ffd95e' : '#8ff0ff'); P.r(15, 25, 2, 6, frame ? '#ffd95e' : '#8ff0ff');
      for (let i = 0; i < 5; i++) P.r(8 + ((i * 7 + (frame ? 4 : 0)) % 15), 15 + i * 6, 2, 2, '#d8fff6');
    }, '#120c1a');
  }

  function buildSign() {
    return pixelSprite(16, 18, (P) => {
      P.r(7, 8, 2, 10, '#6b4a2c'); P.r(7, 8, 1, 10, '#8f6a40');
      P.r(2, 3, 12, 8, '#b98a52'); P.r(2, 3, 12, 1, '#d9b078'); P.r(2, 10, 12, 1, '#7a5230'); P.r(4, 5, 8, 1, '#5a3a20'); P.r(4, 7, 6, 1, '#5a3a20');
      P.r(3, 3, 1, 2, '#ffe9b8');
    }, '#1a1320');
  }

  function buildRiftHeart(frame) {
    return pixelSprite(32, 32, (P) => {
      P.r(8, 26, 16, 4, '#2a1e4a'); P.r(5, 29, 22, 2, '#1a1230'); P.r(11, 24, 10, 3, '#45307a');
      P.r(10, 8, 12, 16, '#2a1e4a'); P.r(8, 11, 16, 10, '#2a1e4a');
      P.r(11, 10, 10, 12, frame ? '#5a2a8a' : '#45307a'); P.r(9, 13, 14, 6, frame ? '#5a2a8a' : '#45307a');
      P.r(15, 9, 2, 14, frame ? '#ff8fe0' : '#ff5dc8'); P.r(11, 15, 10, 2, frame ? '#ff8fe0' : '#ff5dc8');
      P.r(13, 12, 2, 4, '#8ff0ff'); P.r(17, 17, 2, 4, '#8ff0ff');
      P.r(14, 14, 4, 4, frame ? '#fff2b0' : '#ff5dc8'); P.r(15, 15, 2, 2, '#ffffff');
      // Splitter
      P.r(3, 6 + (frame ? 1 : 0), 3, 5, '#7de8ff'); P.r(26, 5 + (frame ? 0 : 1), 3, 5, '#ff5dc8'); P.r(2, 20 - (frame ? 1 : 0), 2, 4, '#ff5dc8'); P.r(28, 19 + (frame ? 1 : 0), 2, 4, '#7de8ff');
      P.r(14, 2 + (frame ? 1 : 0), 4, 3, '#ff8fe0'); P.r(24, 14, 2, 2, '#fff2b0');
    }, '#120c1a');
  }

  Art.objects = {
    fountain: [buildFountain(0), buildFountain(1)],
    gate: [buildGate(0), buildGate(1)],
    sign: buildSign(),
    riftHeart: [buildRiftHeart(0), buildRiftHeart(1)],
    houses: {}
  };
  for (const k of Object.keys(HOUSE_STYLES)) Art.objects.houses[k] = buildHouse(k);

  /* ===== GEGENSTÄNDE-ICONS ===== */
  const iconCache = {};
  // Eigene Item-Designs (PNG aus assets/images/items) für Tränke, Manaflaschen und Kräuter/Stein
  // 0.20.0: Wutkraut, Schutzstein und Nebelkraut aus dem PixelLab-Konto ergänzt (48x48, transparent).
  const ITEM_IMG = { manaflasche: 'assets/images/items/manaflasche.png', grosse_manaflasche: 'assets/images/items/grosse_manaflasche.png', heiltrank: 'assets/images/items/kleiner_heiltrank.png', grosser_heiltrank: 'assets/images/items/grosser_heiltrank.png', wutkraut: 'assets/images/items/wutkraut.png', schutzstein: 'assets/images/items/schutzstein.png', nebelkraut: 'assets/images/items/nebelkraut.png' };
  const ICONS = {
    wutkraut(P) { P.r(7, 8, 2, 7, '#5a8a3a'); P.r(3, 4, 4, 3, '#d94a2a'); P.r(7, 2, 4, 3, '#e0602a'); P.r(10, 5, 3, 3, '#ff7a3d'); P.r(5, 7, 1, 4, '#3f7a2a'); P.r(10, 8, 1, 4, '#3f7a2a'); P.r(6, 10, 4, 2, '#b98a52'); },
    schutzstein(P) { P.r(4, 4, 8, 9, '#7d8294'); P.r(5, 3, 6, 2, '#a8aec0'); P.r(4, 11, 8, 2, '#5a5f72'); P.r(5, 4, 3, 2, '#c8cedc'); P.r(7, 6, 2, 5, '#8ff0ff'); P.r(6, 8, 4, 2, '#8ff0ff'); },
    nebelkraut(P) { P.r(7, 8, 2, 7, '#3a7a7a'); P.r(4, 5, 4, 3, '#6fd8c8'); P.r(8, 3, 4, 3, '#8ff0dc'); P.r(10, 7, 3, 3, '#4ab8ae'); P.r(5, 8, 1, 4, '#3a8a7a'); P.r(11, 9, 1, 3, '#3a8a7a'); P.r(2, 9, 3, 2, '#bff6ee'); P.r(12, 3, 2, 2, '#d8fff6'); },
    splitter_wald(P) { P.r(7, 1, 2, 2, '#d8ffd0'); P.r(4, 3, 8, 4, '#6fdc62'); P.r(3, 7, 10, 4, '#3fa848'); P.r(5, 11, 6, 2, '#2a7a34'); P.r(6, 13, 4, 1, '#1e5a26'); P.r(5, 5, 2, 4, '#b8ffb0'); },
    splitter_moor(P) { P.r(7, 1, 2, 2, '#d0f4ff'); P.r(4, 3, 8, 4, '#5ac8ff'); P.r(3, 7, 10, 4, '#2f8ad8'); P.r(5, 11, 6, 2, '#1f5f9e'); P.r(6, 13, 4, 1, '#163f70'); P.r(5, 5, 2, 4, '#b8e8ff'); },
    splitter_gipfel(P) { P.r(7, 1, 2, 2, '#ffffff'); P.r(4, 3, 8, 4, '#c8f4ff'); P.r(3, 7, 10, 4, '#8fdcf4'); P.r(5, 11, 6, 2, '#5faed4'); P.r(6, 13, 4, 1, '#3f82a8'); P.r(5, 5, 2, 4, '#ffffff'); }
  };
  // Kleine Pixelgrafiken fuer die HTML-Oberflaeche 2x ausgeben (gleicher Look, feinere Pixel)
  function hdImage(c) {
    const o = mk(c.width * HD, c.height * HD), x = o.getContext('2d');
    x.imageSmoothingEnabled = false; x.drawImage(c, 0, 0, o.width, o.height); return o;
  }
  Art.itemURL = function (id) {
    if (ITEM_IMG[id]) return ITEM_IMG[id];
    if (!urlCache['icon_' + id]) {
      const fn = ICONS[id];
      urlCache['icon_' + id] = fn ? hdImage(pixelSprite(16, 16, fn, '#1a1320')).toDataURL('image/png') : '';
    }
    return urlCache['icon_' + id];
  };
  Art.houseURL = function (style) {
    if (!urlCache['house_' + style]) urlCache['house_' + style] = hdImage(Art.objects.houses[style] || Art.objects.houses.red).toDataURL('image/png');
    return urlCache['house_' + style];
  };

  /* ===== FIGUREN ===== */
  const LOOKS = {
    player: { skin: '#f0c090', hair: '#4a2f2a', top: '#3f78c8', top2: '#2c5aa0', pants: '#3a3f5a', boots: '#4a3020', accent: '#ffd95e', hat: 'none' },
    elder: { skin: '#e8c4a4', hair: '#d8d8e2', top: '#6a4a8a', top2: '#52386e', pants: '#4a3a5a', boots: '#33282a', accent: '#ffd95e', hat: 'hood', long: true, beard: '#e6e6ee' },
    healer: { skin: '#f2c8a8', hair: '#c98a4a', top: '#d8e8f0', top2: '#7ab8c8', pants: '#5a7a8a', boots: '#4a3a3a', accent: '#ff8fb0', hat: 'veil', long: true },
    healer_moor: { skin: '#e0b090', hair: '#3a2a3a', top: '#c8e0d8', top2: '#4a9a9a', pants: '#3f5a5a', boots: '#3a2a2a', accent: '#8ff0dc', hat: 'veil', long: true },
    healer_ice: { skin: '#f2d0b8', hair: '#8fa8c8', top: '#e0eef8', top2: '#6a9ac8', pants: '#4a5f7a', boots: '#3a3a4a', accent: '#bfe8ff', hat: 'veil', long: true },
    merchant: { skin: '#f0c098', hair: '#6b4a2a', top: '#b5643a', top2: '#8a4526', pants: '#4a3a2a', boots: '#33241c', accent: '#ffd95e', hat: 'cap' },
    merchant_moor: { skin: '#e6b896', hair: '#2a2030', top: '#5a5a8a', top2: '#3f3f6a', pants: '#3a3a4a', boots: '#2a2028', accent: '#8ff0dc', hat: 'cap', long: true },
    merchant_ice: { skin: '#f2c8a8', hair: '#b8542a', top: '#6a5a4a', top2: '#4a3f34', pants: '#3a3030', boots: '#2a2020', accent: '#ffd95e', hat: 'cap', beard: '#c87a4a' },
    apothecary: { skin: '#eec2a0', hair: '#8a8a8a', top: '#4a8a5a', top2: '#356a44', pants: '#4a4030', boots: '#332a20', accent: '#e6d6b8', hat: 'none', beard: '#b0b0b0' },
    farmer: { skin: '#e8b488', hair: '#5a3a1a', top: '#6a7a9a', top2: '#4a5a7a', pants: '#6a5a3a', boots: '#4a3524', accent: '#d9b04a', hat: 'straw' },
    washer: { skin: '#f2c4a4', hair: '#7a4a2a', top: '#c87a9a', top2: '#a85a7a', pants: '#5a4a6a', boots: '#3a2c2c', accent: '#f2e6d8', hat: 'veil', long: true },
    poet: { skin: '#f0c8ac', hair: '#2a2038', top: '#3a5a8a', top2: '#2a4068', pants: '#3a3a4a', boots: '#2a2020', accent: '#ff8fb0', hat: 'straw' },
    kid: { skin: '#f2c8a0', hair: '#c07a3a', top: '#ffb84a', top2: '#d98a2a', pants: '#4a6a8a', boots: '#4a3020', accent: '#ff7a3d', hat: 'cap' },
    herbalist: { skin: '#e6b890', hair: '#4a6a2a', top: '#6a8a4a', top2: '#4a6a30', pants: '#5a4a30', boots: '#3a2c1c', accent: '#d95a4a', hat: 'cone', long: true },
    forester: { skin: '#e6b48a', hair: '#3a2a1a', top: '#4a6a44', top2: '#33502f', pants: '#3f3a2a', boots: '#33261a', accent: '#8a6a3a', hat: 'cap' },
    scout: { skin: '#eec09a', hair: '#8a4a2a', top: '#5a7a4a', top2: '#3f5a34', pants: '#4a4030', boots: '#33261a', accent: '#d9b04a', hat: 'hood' },
    fisher: { skin: '#e0a880', hair: '#3a3030', top: '#4a7a8a', top2: '#345a68', pants: '#5a5a4a', boots: '#3a3024', accent: '#d9b04a', hat: 'straw' },
    seer: { skin: '#e8c0a8', hair: '#c8c8e0', top: '#4a3a7a', top2: '#352a5c', pants: '#3a3050', boots: '#2a2030', accent: '#ffd95e', hat: 'cone', long: true, beard: '#e0e0f0' },
    professor: { skin: '#f0c4a0', hair: '#b0b0b8', top: '#e8e4d8', top2: '#b8b0a0', pants: '#5a5a6a', boots: '#3a3028', accent: '#3f8ac8', hat: 'none', long: true },
    mountaineer: { skin: '#e6b48c', hair: '#6a4a3a', top: '#a85a3a', top2: '#7d3f26', pants: '#4a4a5a', boots: '#332c28', accent: '#e8e4d8', hat: 'cap', beard: '#8a6a4a' },
    researcher: { skin: '#f0c8a8', hair: '#2a2a4a', top: '#6a7aa8', top2: '#4a5880', pants: '#3a3f4a', boots: '#2a2626', accent: '#8ff0ff', hat: 'band' },
    traveler: { skin: '#e8bc98', hair: '#5a3a2a', top: '#8a5a3a', top2: '#6a4028', pants: '#4a4a3a', boots: '#33261a', accent: '#d95a4a', hat: 'hood' },
    guardian_green: { skin: '#eec09a', hair: '#7a4a2a', top: '#3f6a4a', top2: '#2a4a32', pants: '#3a3a2a', boots: '#2a2018', accent: '#a6e06a', hat: 'band', long: true },
    guardian_blue: { skin: '#d8a888', hair: '#2a3050', top: '#2f4f8a', top2: '#1f3560', pants: '#2a3048', boots: '#1e1e2a', accent: '#8fd8f2', hat: 'crown', long: true },
    guardian_ice: { skin: '#f2d0b8', hair: '#d8e0ee', top: '#5a7aa0', top2: '#3a5880', pants: '#3a4a60', boots: '#2a3242', accent: '#d8f6ff', hat: 'hood', long: true }
  };

  function tintCol(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
      const o = f > 1 ? v + (255 - v) * (f - 1) : v * f;
      return Math.max(0, Math.min(255, Math.round(o)));
    });
    return '#' + ((1 << 24) + (ch[0] << 16) + (ch[1] << 8) + ch[2]).toString(16).slice(1);
  }

  // GBA-artige Figuren: 16x20 mit Schattierung, Glanzkanten, Frisuren und Aussenlinie
  function drawChar(ctx, L, dir, frame) {
    const r = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
    const px = (x, y, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1); };
    const side = dir === 'left' || dir === 'right', down = dir === 'down', up = dir === 'up';
    const skin = L.skin, skinD = tintCol(L.skin, 0.84), skinL = tintCol(L.skin, 1.2);
    const top = L.top, topD = tintCol(L.top, 0.76), topL = tintCol(L.top, 1.28);
    const hair = L.hair, hairD = tintCol(L.hair, 0.7), hairL = tintCol(L.hair, 1.45);
    const accent = L.accent, accentD = tintCol(L.accent, 0.74), accentL = tintCol(L.accent, 1.22);
    const pants = L.pants, pantsD = tintCol(L.pants, 0.82), pantsL = tintCol(L.pants, 1.25);
    const boot = L.boots, bootL = tintCol(L.boots, 1.4);
    // --- Beine und Stiefel ---
    if (side) {
      const s = frame === 1 ? 1 : frame === 2 ? -1 : 0;
      r(5 - s, 15, 3, 3, pants); r(6 - s, 15, 1, 3, pantsL); r(5 - s, 17, 4, 2, boot); px(5 - s, 17, bootL);
      r(8 + s, 15, 3, 3, pantsD); r(8 + s, 17, 4, 2, boot); px(8 + s, 17, bootL);
      if (frame === 1) r(11, 16, 1, 2, boot);
    } else {
      const lL = frame === 1 ? 1 : 0, lR = frame === 2 ? 1 : 0;
      r(3, 15, 3, 3 - lL, pants); r(4, 15, 1, 3 - lL, pantsL); r(3, 17 - lL, 4, 2, boot); px(3, 17 - lL, bootL);
      r(9, 15, 3, 3 - lR, pantsD); r(9, 17 - lR, 4, 2, boot); px(9, 17 - lR, bootL);
    }
    // --- Torso ---
    const tx = side ? 4 : 3, tw = side ? 8 : 10;
    r(tx, 10, tw, 6, top);
    r(tx, 14, tw, 2, topD);
    r(tx + tw - 2, 10, 2, 6, topD);
    r(tx + 1, 10, 2, 4, topL);
    r(tx, 13, tw, 1, accent); r(tx, 13, 2, 1, accentD); r(tx + 2, 13, 2, 1, accentL);
    if (L.hat === 'hood') r(tx, 10, tw, 1, topD); else r(tx + 2, 10, tw - 4, 1, skinD);
    // --- Arme ---
    if (side) {
      const ax = dir === 'left' ? 4 : 8, sw = frame === 1 ? 1 : frame === 2 ? -1 : 0;
      const ox = ax + (dir === 'left' ? sw : -sw);
      r(ox, 11, 3, 4, topD); r(ox, 15, 2, 2, skin); px(ox, 11, topL);
    } else {
      const swL = frame === 1 ? -1 : 0, swR = frame === 2 ? -1 : 0;
      r(1, 11, 2, 4 + swL, topD); r(1, 15 + swL, 2, 2, skin); px(1, 11, topL);
      r(13, 11, 2, 4 + swR, topD); r(13, 15 + swR, 2, 2, skin); px(13, 11, topL);
    }
    // --- Kopf ---
    r(3, 2, 10, 8, skin);
    r(3, 9, 10, 1, skinD); px(4, 3, skinL); px(5, 3, skinL);
    px(2, 6, skinD); px(13, 6, skinD);
    // --- Haare ---
    if (up) {
      r(2, 1, 12, 8, hair); r(3, 1, 10, 1, hairL); r(4, 2, 3, 1, hairL);
      r(2, 8, 2, L.long ? 5 : 1, hair); r(12, 8, 2, L.long ? 5 : 1, hair);
      px(3, 4, hairD); px(7, 3, hairD); px(10, 5, hairD); px(11, 2, hairD); px(2, 7, hairD); px(13, 7, hairD);
    } else if (side) {
      r(3, 1, 11, 4, hair); r(dir === 'left' ? 9 : 2, 4, 4, 5, hair);
      r(4, 1, 7, 1, hairL); r(5, 2, 2, 1, hairL); px(9, 3, hairD); px(6, 4, hairD);
      r(dir === 'left' ? 9 : 2, 8, 4, L.long ? 4 : 1, L.long ? hair : hairD);
      if (L.long) r(dir === 'left' ? 8 : 3, 5, 1, 6, hairD);
    } else {
      r(2, 1, 12, 4, hair); r(3, 1, 10, 1, hairL); r(4, 2, 3, 1, hairL);
      r(2, 4, 2, 5, hair); r(12, 4, 2, 5, hair);
      r(3, 4, 2, 1, hair); px(7, 4, hair); px(11, 4, hair);
      px(4, 4, hairD); px(9, 4, hairD); px(11, 5, hairD); px(2, 7, hairD); px(13, 7, hairD);
    }
    if (L.long && down) { r(1, 5, 2, 7, hair); r(13, 5, 2, 7, hair); px(1, 11, hairD); px(14, 11, hairD); px(2, 6, hairL); }
    // --- Gesicht ---
    if (down) {
      r(5, 6, 1, 2, '#2a1a20'); r(10, 6, 1, 2, '#2a1a20');
      px(5, 6, '#ffffff'); px(10, 6, '#ffffff');
      px(4, 8, skinD); px(11, 8, skinD);
      px(6, 8, '#c47a6a'); px(7, 8, '#a85a4a'); px(8, 8, '#c47a6a');
    } else if (side) {
      const ex = dir === 'left' ? 5 : 10;
      px(ex, 6, '#2a1a20'); px(ex, 7, '#2a1a20'); px(ex, 6, '#ffffff');
      px(dir === 'left' ? 4 : 11, 7, skinD); px(dir === 'left' ? 5 : 10, 8, '#c47a6a');
      px(dir === 'left' ? 10 : 5, 6, skinD);
    }
    // --- Bart ---
    if (L.beard) {
      const bc = L.beard, bd = tintCol(L.beard, 0.8);
      if (down) { r(4, 8, 2, 2, bc); r(10, 8, 2, 2, bc); r(5, 9, 6, 2, bc); r(6, 11, 4, 1, bc); r(8, 12, 2, 1, bd); px(7, 10, bd); px(9, 10, bd); }
      else if (side) { const bx = dir === 'left' ? 4 : 9; r(bx, 9, 3, 2, bc); r(bx + (dir === 'left' ? 2 : -1), 8, 1, 1, bc); r(bx + (dir === 'left' ? 1 : -1), 11, 1, 1, bd); }
    }
    // --- Kopfbedeckung ---
    const hat = L.hat;
    if (hat === 'straw') {
      r(4, 0, 8, 3, accent); r(5, 0, 6, 1, accentL); r(4, 2, 8, 1, accentD);
      r(1, 3, 14, 1, accent); r(1, 3, 6, 1, accentL); r(2, 4, 12, 1, accentD);
      r(6, 1, 4, 1, topD);
    } else if (hat === 'hood') {
      if (up) { r(1, 0, 14, 9, top); r(2, 0, 12, 1, topL); r(2, 8, 12, 1, topD); r(1, 0, 2, 9, topD); r(13, 0,2, 9, topD); px(7, 5, topD); px(9, 6, topD); }
      else { r(1, 0, 14, 3, top); r(1, 3, 2, 7, top); r(13, 3, 2, 7, top); r(2, 0, 10, 1, topL); r(2, 1, 6, 1, topL); r(3, 1, 10, 2, topD); r(2, 1, 10, 1, top); px(2, 9, topD); px(13, 9, topD); if (down) { px(2, 2, topL); px(13, 2, topL); } }
    } else if (hat === 'cap') {
      r(3, 0, 10, 3, accent); r(4, 0, 5, 1, accentL); r(3, 2, 10, 1, accentD); px(7, 0, accentD);
      if (down) { r(3, 3, 10, 1, topD); r(4, 3, 4, 1, top); }
      else if (up) { r(3, 3, 10, 1, topD); }
      else if (side) { r(dir === 'left' ? 1 : 10, 3, 5, 1, topD); r(dir === 'left' ? 1 : 10, 2, 4, 1, top); }
    } else if (hat === 'cone') {
      r(6, 0, 4, 1, accent); r(5, 1, 6, 1, accent); r(4, 2, 8, 2, accent); r(4, 2, 8, 1, accentL); r(1, 3, 14, 1, topD); r(2, 4, 12, 1, top); px(7, 1, accentD);
    } else if (hat === 'band') {
      r(2, 3, 12, 1, accent); px(2, 3, accentD); px(13, 3, accentD);
      if (side) { px(dir === 'left' ? 2 : 13, 2, accent); px(dir === 'left' ? 1 : 14, 3, accentD); }
      if (up) { px(2, 1, accent); px(3, 2, accentD); }
    } else if (hat === 'crown') {
      r(3, 0, 10, 2, '#ffd95e'); px(3, 0, '#ffe98a'); px(7, 0, '#fff6c8'); px(12, 0, '#ffe98a'); r(3, 2, 10, 1, '#c89a2a'); px(7, 1, '#ff5dc8'); px(4, 1, '#8ff0ff'); px(10, 1, '#8ff0ff');
    } else if (hat === 'veil') {
      r(2, 0, 12, 2, accent); r(3, 0, 8, 1, accentL); r(1, 2, 2, 8, accent); r(13, 2, 2, 8, accent); px(2, 9, accentD); px(13, 9, accentD);
      r(3, 1, 10, 1, topD);
    }
  }

  const charCache = {};
  Art.chars = function (lookKey) {
    if (!charCache[lookKey]) {
      const L = LOOKS[lookKey] || LOOKS.player;
      const set = {};
      for (const dir of ['down', 'up', 'left', 'right']) {
        set[dir] = [0, 1, 2].map((frame) => {
          const c = mk(16, 20), x = c.getContext('2d'); x.imageSmoothingEnabled = false;
          drawChar(x, L, dir, frame);
          return outlineCanvas(c, '#1a1320');
        });
      }
      charCache[lookKey] = set;
    }
    return charCache[lookKey];
  };
  Art.drawChar = function (ctx, lookKey, dir, frame, x, y) {
    const set = Art.chars(lookKey); const d = set[dir] || set.down;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(d[((frame % 3) + 3) % 3], Math.round(x), Math.round(y));
  };

  /* ===== HAUPTCHARAKTERE: Jäger und Jägerin aus Charaktere.zip ===== */
  // Die Bilder wurden auf 26x32 zugeschnitten (Füße unten mittig), damit Stand- und Laufbilder jeder Richtung gleich sitzen.
  const HERO_INFO = {
    male: { dir: 'assets/images/characters/male/', walkFrames: 8 },
    female: { dir: 'assets/images/characters/female/', walkFrames: 9 }
  };
  const HERO_IMGS = {};
  (function loadHeroSprites() {
    for (const id of Object.keys(HERO_INFO)) {
      const def = HERO_INFO[id], set = { idle: {}, walk: {} };
      HERO_IMGS[id] = set;
      for (const d of ['south', 'north', 'east', 'west']) {
        const im = new Image(); im.src = def.dir + 'idle-' + d + '.png'; set.idle[d] = im;
        set.walk[d] = [];
        for (let i = 0; i < def.walkFrames; i++) { const w = new Image(); w.src = def.dir + 'walk-' + d + '-' + i + '.png'; set.walk[d][i] = w; }
      }
    }
  })();
  const HERO_DIR = { down: 'south', up: 'north', left: 'west', right: 'east' };
  Art.HERO_W = 26; Art.HERO_H = 32; Art.HERO_SCALE = 0.75; // Größe der zugeschnittenen Bilder und Maßstab in der Welt (logische Pixel)
  Art.HERO_STRIDE = 7; // Strecke in logischen Pixeln je Laufbild: 16 px Schritt = gut zwei Bilder, jeder Schritt beginnt bei Bild 0
  // Zeichnet einen Ausschnitt des Hauptcharakters in das Rechteck (dx, dy, dw, dh).
  // walkDist == null zeichnet das Standbild, sonst wählt die zurückgelegte Strecke (logische Pixel) das Laufbild der Richtung.
  Art.drawHeroTo = function (ctx, heroId, dir, walkDist, dx, dy, dw, dh) {
    const id = HERO_IMGS[heroId] ? heroId : 'male';
    const set = HERO_IMGS[id]; if (!set) return false;
    const dk = HERO_DIR[dir] || 'south', n = HERO_INFO[id].walkFrames;
    const idx = walkDist == null ? 0 : ((Math.floor(walkDist / Art.HERO_STRIDE) % n) + n) % n;
    const frame = walkDist == null ? set.idle[dk] : (set.walk[dk][idx] || set.idle[dk]);
    if (!frame || !frame.complete || !frame.naturalWidth) return false;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(frame, Math.round(dx), Math.round(dy), Math.round(dw), Math.round(dh));
    return true;
  };
  // Zeichnet den Hauptcharakter in der Welt an derselben Stelle wie die bisherige 16x20-Figur (Füße auf sy+20, Mitte sx+8).
  Art.drawHero = function (ctx, heroId, dir, walkDist, sx, sy) {
    const dw = Math.round(Art.HERO_W * Art.HERO_SCALE), dh = Math.round(Art.HERO_H * Art.HERO_SCALE);
    if (Art.drawHeroTo(ctx, heroId, dir, walkDist, sx + 8 - Math.round(dw / 2), sy + 20 - dh, dw, dh)) return true;
    // Solange das Bild noch lädt, die Ersatzfigur zeigen
    Art.drawChar(ctx, 'player', dir, walkDist == null ? 0 : Math.floor(walkDist / Art.HERO_STRIDE) % 3, sx, sy);
    return false;
  };

  /* ===== HINTERGRUENDE ===== */
  const BW = 480, BH = 270;
  function poly(x, pts, col) { x.fillStyle = col; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.fill(); }

  /* ===== KAMPFHINTERGRUENDE (Gerätepixel 960x540, Detailgrad wie die Seeschlange) ===== */
  const DW = BW * HD, DH = BH * HD;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function mixHex(a, b, t) { const A = hexRgb(a), B = hexRgb(b), c = [0, 1, 2].map((i) => Math.round(A[i] + (B[i] - A[i]) * t)); return '#' + ((1 << 24) | (c[0] << 16) | (c[1] << 8) | c[2]).toString(16).slice(1); }
  // Farbverlauf mit 4x4-Bayer-Dithering: echte Pixel-Art-Stufen statt weicher Verläufe (schreibt Gerätepixel)
  function gradDither(x, x0, y0, w, h, cols, horiz) {
    const n = cols.length, rgb = cols.map(hexRgb), img = x.createImageData(w, h), d = img.data, band = (horiz ? w : h) / (n - 1);
    for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) {
      const f = Math.min(n - 1.0001, Math.max(0, (horiz ? xx : y) / band)), i = Math.floor(f), t = f - i;
      const c = t > (BAYER[((y & 3) << 2) | (xx & 3)] + 0.5) / 16 ? rgb[Math.min(n - 1, i + 1)] : rgb[i], o = (y * w + xx) * 4;
      d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
    }
    x.putImageData(img, x0, y0);
  }
  function speckDev(x, seed, n, x0, y0, x1, y1, cols, w, h) { const R = rng(seed); for (let i = 0; i < n; i++) { x.fillStyle = cols[(R() * cols.length) | 0]; x.fillRect(Math.round(x0 + R() * (x1 - x0)), Math.round(y0 + R() * (y1 - y0)), w || 1, h || 1); } }
  // Gefüllte Pixel-Ellipse ohne Glättung
  function pad(x, cx, cy, rx, ry, col) {
    if (rx <= 0 || ry <= 0) return;
    x.fillStyle = col;
    const Y0 = Math.round(cy - ry), Y1 = Math.round(cy + ry);
    for (let y = Y0; y < Y1; y++) { const dy = (y + 0.5 - cy) / ry, k = 1 - dy * dy; if (k <= 0) continue; const hw = Math.round(rx * Math.sqrt(k)); if (hw > 0) x.fillRect(Math.round(cx - hw), y, hw * 2, 1); }
  }
  // Pixel-Linie (gestempelt) für Äste, Gräser, Runen, Risse
  function pixLine(x, x0, y0, x1, y1, th, col) {
    x.fillStyle = col; const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) { const t = i / n; x.fillRect(Math.round(x0 + (x1 - x0) * t - th / 2), Math.round(y0 + (y1 - y0) * t - th / 2), th, th); }
  }
  // Lichtschein mit Bayer-Dithering: weicher Hof ohne Ringe (blendet direkt in die Gerätepixel)
  function glow(x, cx, cy, r, col, a) {
    const R = Math.ceil(r * 1.3), X0 = Math.max(0, Math.round(cx - R)), Y0 = Math.max(0, Math.round(cy - R)), X1 = Math.min(DW, Math.round(cx + R)), Y1 = Math.min(DH, Math.round(cy + R)), w = X1 - X0, h = Y1 - Y0;
    if (w <= 0 || h <= 0) return;
    const c = hexRgb(col), img = x.getImageData(X0, Y0, w, h), d = img.data;
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
      const dx = X0 + xx - cx, dy = Y0 + yy - cy, dist = Math.sqrt(dx * dx + dy * dy) / R;
      if (dist >= 1) continue;
      const k = (1 - dist) * (1 - dist) * a * 2.2, thr = (BAYER[((yy & 3) << 2) | (xx & 3)] + 0.5) / 16;
      if (k <= thr * 0.85) continue;
      const i = (yy * w + xx) * 4, mk = Math.min(1, k * 0.9);
      d[i] += (c[0] - d[i]) * mk; d[i + 1] += (c[1] - d[i + 1]) * mk; d[i + 2] += (c[2] - d[i + 2]) * mk;
    }
    x.putImageData(img, X0, Y0);
  }
  // Funkelnde Kreuz-Sterne im Nachthimmel
  function starsDev(x, seed, n, yMax) {
    for (let i = 0; i < n; i++) { const R = rng(seed + i), sx = R() * DW, sy = 4 + R() * yMax; x.fillStyle = '#f4f8ff'; x.fillRect(Math.round(sx), Math.round(sy), 1, 5); x.fillRect(Math.round(sx) - 2, Math.round(sy + 2), 5, 1); }
  }
  function cloudDev(x, cx, cy, w, s, pal) {
    const L = [[-0.36, 0.06, 0.24, 0.5], [-0.1, -0.1, 0.32, 0.78], [0.2, -0.03, 0.28, 0.6], [0.42, 0.1, 0.18, 0.4], [-0.52, 0.14, 0.15, 0.34], [0.04, 0.12, 0.34, 0.38]];
    const S = (ox, oy, rw, rh, dx, dy, col) => pad(x, cx + ox * w + dx, cy + oy * w * s + dy, rw * w, rh * w * s, col);
    for (const l of L) S(l[0], l[1], l[2], l[3], 0, 2, pal[0]);
    for (const l of L) S(l[0], l[1], l[2] * 0.86, l[3] * 0.72, -1, -3, pal[1]);
    for (const l of L.slice(0, 5)) S(l[0], l[1] - 0.05, l[2] * 0.58, l[3] * 0.44, -2, -6, pal[2]);
    S(-0.12, -0.3, 0.2, 0.09, -2, -2, pal[3]); S(0.16, -0.2, 0.16, 0.08, -1, -2, pal[3]); S(-0.42, -0.04, 0.1, 0.06, -1, -1, pal[3]);
    x.fillStyle = pal[0]; x.fillRect(Math.round(cx - w * 0.5), Math.round(cy + w * s * 0.2), Math.round(w * 0.9), 3);
  }
  function fogDev(x, seed, n, y0, y1, col, alpha, x0, x1) {
    const R = rng(seed); x.save(); x.fillStyle = col; x.globalAlpha = alpha;
    for (let i = 0; i < n; i++) { const cx = x0 + R() * (x1 - x0), cy = y0 + R() * (y1 - y0), w = 70 + R() * 160; pad(x, cx, cy, w, 5 + R() * 6, col); pad(x, cx - w * 0.2, cy - 5, w * 0.6, 4 + R() * 4, col); }
    x.restore();
  }
  // Polarlicht-Vorhang: welliges Band mit senkrecht herabfallenden Lichtstreifen
  function ribbon(x, cx, cy, w, h, amp, phase, col, alpha, R, drops) {
    x.save(); x.fillStyle = col;
    for (let i = -w / 2; i <= w / 2; i += 5) { const yy = cy + Math.sin((i / w) * Math.PI * 3 + phase) * amp, th = h * (0.5 + 0.5 * Math.cos((i / w) * Math.PI * 2 + phase)), rx = 7 + 3 * Math.sin(i * 0.11 + phase); x.globalAlpha = alpha * (0.55 + 0.45 * Math.sin(i * 0.07 + phase * 2)); pad(x, cx + i, yy - th * 0.35, rx, Math.max(4, th * 0.42), col); }
    for (let i = 0; i < (drops || 0); i++) { const dx = cx + (R() - 0.5) * w, yy = cy + Math.sin(((dx - cx) / w) * Math.PI * 3 + phase) * amp - h * 0.3; x.globalAlpha = alpha * (0.3 + R() * 0.7); x.fillRect(Math.round(dx), Math.round(yy), 2, Math.round(10 + R() * 26)); }
    x.restore();
  }
  function grassTuft(x, gx, gy, s, cols, R) {
    const n = 5 + ((R() * 4) | 0);
    for (let i = 0; i < n; i++) {
      const a = -1.2 + (i / (n - 1)) * 2.4 + (R() - 0.5) * 0.3, len = s * (0.6 + R() * 0.55), col = cols[i % cols.length], bx = gx + (i - (n - 1) / 2) * s * 0.14, tx = bx + Math.sin(a) * len * 0.8, ty = gy - Math.cos(a) * len, th = Math.max(1, Math.round(s * 0.085));
      pixLine(x, bx, gy, (bx + tx) / 2 + Math.sin(a) * 2, (gy + ty) / 2, th, col); pixLine(x, (bx + tx) / 2 + Math.sin(a) * 2, (gy + ty) / 2, tx, ty, th, col);
    }
  }
  function flowerDev(x, fx, fy, col, col2, s) {
    s = s || 3; pixLine(x, fx, fy, fx + 1, fy - s * 2, 1, '#2f5a3c');
    x.fillStyle = col; x.fillRect(Math.round(fx - 1), Math.round(fy - s * 2 - 1), 3, 3); x.fillRect(Math.round(fx - 2), Math.round(fy - s * 2), 5, 1); x.fillRect(Math.round(fx), Math.round(fy - s * 2 - 2), 1, 5);
    x.fillStyle = col2; x.fillRect(Math.round(fx), Math.round(fy - s * 2), 1, 1);
  }
  // Laubiger Busch aus vielen kleinen Blattballen (keine Ringe)
  function bushDev(x, cx, baseY, w, h, pal) {
    const R = rng(Math.round(cx * 13 + w * 7 + h));
    pad(x, cx, baseY - h * 0.3, w * 0.52, h * 0.34, pal[0]);
    for (let i = 0; i < 12; i++) { const a = R() * 6.3, d = Math.sqrt(R()); pad(x, cx + Math.cos(a) * w * 0.44 * d, baseY - h * 0.46 + Math.sin(a) * h * 0.4 * d, w * (0.1 + R() * 0.12), h * (0.14 + R() * 0.14), pal[0]); }
    for (let i = 0; i < 10; i++) { const a = R() * 6.3, d = Math.sqrt(R()); pad(x, cx - w * 0.04 + Math.cos(a) * w * 0.36 * d, baseY - h * 0.52 + Math.sin(a) * h * 0.32 * d, w * (0.08 + R() * 0.1), h * (0.1 + R() * 0.12), i % 3 ? pal[1] : pal[2]); }
    for (let i = 0; i < 6; i++) pad(x, cx - w * 0.1 + (R() - 0.5) * w * 0.5, baseY - h * (0.62 + R() * 0.2), w * (0.05 + R() * 0.06), h * (0.05 + R() * 0.06), pal[2]);
    for (let i = 0; i < 4; i++) pad(x, cx - w * 0.14 + (R() - 0.5) * w * 0.4, baseY - h * (0.72 + R() * 0.14), w * 0.035, h * 0.04, pal[3]);
    for (let i = 0; i < 6; i++) pad(x, cx + (R() - 0.5) * w * 0.8, baseY - h * (0.16 + R() * 0.2), w * 0.06, h * 0.06, '#0a1c1e');
  }
  function rockDev(x, cx, baseY, w, h, cols) {
    poly(x, [[cx - w * 0.5, baseY], [cx - w * 0.42, baseY - h * 0.55], [cx - w * 0.16, baseY - h], [cx + w * 0.12, baseY - h * 0.94], [cx + w * 0.38, baseY - h * 0.62], [cx + w * 0.52, baseY]], cols[0]);
    poly(x, [[cx - w * 0.42, baseY - h * 0.55], [cx - w * 0.16, baseY - h], [cx + w * 0.12, baseY - h * 0.94], [cx + w * 0.05, baseY - h * 0.6], [cx - w * 0.2, baseY - h * 0.35], [cx - w * 0.34, baseY - h * 0.2]], cols[1]);
    poly(x, [[cx - w * 0.42, baseY - h * 0.55], [cx - w * 0.16, baseY - h], [cx - w * 0.02, baseY - h * 0.9], [cx - w * 0.24, baseY - h * 0.5]], cols[2]);
    poly(x, [[cx - w * 0.16, baseY - h], [cx - w * 0.1, baseY - h * 0.96], [cx - w * 0.16, baseY - h * 0.72], [cx - w * 0.23, baseY - h * 0.6]], cols[3]);
    x.fillStyle = cols[0]; x.fillRect(Math.round(cx - w * 0.56), Math.round(baseY - 3), Math.round(w * 1.14), 4);
  }
  function treeDead(x, R, tx, baseY, h, lean, th, col, hi) {
    function br(x0, y0, ang, len, t, d) {
      const x1 = x0 + Math.sin(ang) * len, y1 = y0 - Math.cos(ang) * len;
      pixLine(x, x0, y0, x1, y1, Math.max(1, Math.round(t)), col);
      if (hi) pixLine(x, x0 - t * 0.3, y0, x1 - t * 0.3, y1, Math.max(1, Math.round(t * 0.3)), hi);
      if (d > 0) { const n = 2 + ((R() * 2) | 0); for (let i = 0; i < n; i++) br(x0 + (x1 - x0) * (0.5 + R() * 0.45), y0 + (y1 - y0) * (0.5 + R() * 0.45), ang + (R() - 0.5) * 1.4 + (i ? 0.38 : -0.38), len * (0.5 + R() * 0.22), t * 0.6, d - 1); }
    }
    br(tx, baseY, lean, h * 0.42, th, 3);
  }
  function treeConifer(x, tx, baseY, h, w, pal, snow) {
    x.fillStyle = pal[3]; x.fillRect(Math.round(tx - w * 0.06), Math.round(baseY - h * 0.22), Math.round(w * 0.12), Math.round(h * 0.22));
    for (let i = 0; i < 4; i++) {
      const f = i / 3, ty = baseY - h * (0.16 + 0.7 * f), tw = w * (0.5 - 0.32 * f), th = h * 0.3;
      poly(x, [[tx - tw, ty + th * 0.4], [tx, ty - th * 0.55], [tx + tw, ty + th * 0.4], [tx + tw * 0.5, ty + th * 0.3], [tx, ty + th * 0.44], [tx - tw * 0.5, ty + th * 0.3]], pal[0]);
      poly(x, [[tx - tw, ty + th * 0.4], [tx, ty - th * 0.55], [tx - tw * 0.1, ty + th * 0.3], [tx - tw * 0.5, ty + th * 0.3]], pal[1]);
      poly(x, [[tx - tw * 0.62, ty + th * 0.12], [tx - tw * 0.08, ty - th * 0.46], [tx - tw * 0.2, ty + th * 0.05], [tx - tw * 0.5, ty + th * 0.2]], pal[2]);
      if (snow) poly(x, [[tx - tw * 0.72, ty - th * 0.06], [tx, ty - th * 0.55], [tx + tw * 0.44, ty - th * 0.06], [tx + tw * 0.12, ty - th * 0.16], [tx - tw * 0.16, ty - th * 0.02], [tx - tw * 0.42, ty - th * 0.14]], snow);
    }
  }
  function fern(x, fx, fy, len, dir, col, col2) {
    for (let i = 0; i < len; i += 2) { const t = i / len, px = fx + dir * i * 0.9, py = fy - Math.sin(t * 2.2) * len * 0.62 + t * t * len * 0.2; x.fillStyle = col2 || col; x.fillRect(Math.round(px), Math.round(py), 2, 2); }
    for (let i = 2; i < len; i += 4) { const t = i / len, px = fx + dir * i * 0.9, py = fy - Math.sin(t * 2.2) * len * 0.62 + t * t * len * 0.2, w = Math.round((1 - t * 0.75) * len * 0.17) + 1; x.fillStyle = col; x.fillRect(Math.round(px - w), Math.round(py), w * 2, 2); if (col2 && (i & 7) === 2) { x.fillStyle = col2; x.fillRect(Math.round(px - w + 1), Math.round(py) - 1, w, 1); } }
  }
  function reed(x, rx, baseY, h, lean, col, head) {
    for (let i = 0; i <= h; i += 2) { const t = i / h; x.fillStyle = col; x.fillRect(Math.round(rx + lean * t * t * h * 0.35), Math.round(baseY - i), 2, 2); }
    const px = rx + lean * h * 0.35;
    if (head) { x.fillStyle = mixHex(head, '#000000', 0.35); x.fillRect(Math.round(px) - 1, Math.round(baseY - h - 8), 4, 15); x.fillStyle = head; x.fillRect(Math.round(px), Math.round(baseY - h - 7), 2, 13); x.fillRect(Math.round(px) - 1, Math.round(baseY - h - 10), 4, 3); }
  }
  function crystal(x, cx, baseY, h, w, cols, glowCol) {
    const tipX = cx + w * 0.18, topY = baseY - h, sh = baseY - h * 0.7;
    if (glowCol) glow(x, cx, baseY - h * 0.55, h * 0.62, glowCol, 0.24);
    poly(x, [[cx - w * 0.5, baseY], [cx - w * 0.56, sh], [tipX, topY], [cx + w * 0.56, sh + h * 0.08], [cx + w * 0.5, baseY]], cols[0]);
    poly(x, [[cx - w * 0.56, sh], [tipX, topY], [cx + w * 0.04, sh + h * 0.02], [cx - w * 0.2, sh + h * 0.14]], cols[1]);
    poly(x, [[cx - w * 0.56, sh], [tipX, topY], [cx - w * 0.1, sh + h * 0.06], [cx - w * 0.38, sh + h * 0.14]], cols[2]);
    poly(x, [[tipX, topY], [tipX + w * 0.04, sh + h * 0.02], [cx + w * 0.3, baseY - h * 0.1], [cx + w * 0.12, baseY - h * 0.5]], cols[3]);
    x.fillStyle = cols[3]; x.fillRect(Math.round(tipX - 1), Math.round(topY + 3), 2, Math.round(h * 0.18));
    x.fillStyle = '#ffffff'; x.fillRect(Math.round(tipX), Math.round(topY + 2), 1, 3);
  }
  // Unregelmäßige Schneewehe aus mehreren versetzten Ballen
  function drift(x, cx, cy, rx, ry, light, mid, dark) {
    pad(x, cx, cy, rx, ry, dark); pad(x, cx - rx * 0.42, cy + ry * 0.14, rx * 0.56, ry * 0.72, dark); pad(x, cx + rx * 0.46, cy + ry * 0.12, rx * 0.5, ry * 0.68, dark);
    pad(x, cx - rx * 0.06, cy - ry * 0.22, rx * 0.88, ry * 0.68, mid); pad(x, cx - rx * 0.44, cy - ry * 0.06, rx * 0.46, ry * 0.5, mid); pad(x, cx + rx * 0.4, cy - ry * 0.06, rx * 0.42, ry * 0.46, mid);
    pad(x, cx - rx * 0.16, cy - ry * 0.42, rx * 0.56, ry * 0.36, light); pad(x, cx - rx * 0.46, cy - ry * 0.22, rx * 0.26, ry * 0.24, light); pad(x, cx + rx * 0.34, cy - ry * 0.2, rx * 0.24, ry * 0.22, light);
  }
  function crack(x, R, x0, y0, len, col) {
    let px = x0, py = y0;
    for (let i = 0; i < len; i++) { const nx = px + (R() - 0.35) * 14, ny = py + 2 + R() * 5; pixLine(x, px, py, nx, ny, 2, col); if (R() < 0.3) pixLine(x, nx, ny, nx + (R() - 0.5) * 22, ny + 6 + R() * 8, 2, col); px = nx; py = ny; }
  }
  // Nachbearbeitung: Vignette, Himmel abdunkeln, Boden nach unten abdunkeln (weich, direkt in Gerätepixeln)
  function shadeScene(x, opt) {
    const img = x.getImageData(0, 0, DW, DH), d = img.data, o = opt || {}, v = o.vignette == null ? 0.36 : o.vignette, bot = o.bottom == null ? 0.28 : o.bottom, hz = o.horizon || 258, top = o.top == null ? 0.12 : o.top;
    for (let y = 0; y < DH; y++) for (let xx = 0; xx < DW; xx++) {
      const nx = (xx / DW - 0.5) * 2, ny = (y / DH - 0.5) * 2;
      let k = 1 - v * Math.max(0, Math.sqrt(nx * nx * 0.85 + ny * ny * 0.7) - 0.52) * 1.9;
      if (y < hz) k -= top * (1 - y / hz); else k -= bot * ((y - hz) / (DH - hz)) * 0.8;
      k = Math.max(0.42, Math.min(1, k));
      if (k < 0.999) { const i = (y * DW + xx) * 4; d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; }
    }
    x.putImageData(img, 0, 0);
  }

  // Fachwerkhaus mit warmen Fenstern (Titel: Nachtpalette, Abspann: Morgenpalette)
  function houseDev(x, hx, baseY, w, h, roofH, pal, lights) {
    const cx = hx + w * 0.72;
    x.fillStyle = pal[1]; x.fillRect(Math.round(cx), Math.round(baseY - h - roofH * 0.86), Math.max(4, Math.round(w * 0.1)), Math.round(roofH * 0.62));
    poly(x, [[hx, baseY], [hx, baseY - h], [hx + w, baseY - h], [hx + w, baseY]], pal[0]);
    x.fillStyle = pal[1]; x.fillRect(Math.round(hx), Math.round(baseY - h), Math.max(3, Math.round(w * 0.16)), Math.round(h));
    x.fillStyle = mixHex(pal[0], '#000000', 0.25); x.fillRect(Math.round(hx), Math.round(baseY - h * 0.5), Math.round(w), 2);
    for (const f of [0.3, 0.78]) { x.fillStyle = pal[1]; x.fillRect(Math.round(hx + w * f), Math.round(baseY - h), Math.max(2, Math.round(w * 0.05)), Math.round(h)); }
    poly(x, [[hx - w * 0.14, baseY - h], [hx + w * 0.5, baseY - h - roofH], [hx + w * 1.14, baseY - h], [hx + w * 0.98, baseY - h + 4], [hx + w * 0.02, baseY - h + 4]], pal[2]);
    poly(x, [[hx + w * 0.5, baseY - h - roofH], [hx + w * 1.14, baseY - h], [hx + w * 0.98, baseY - h - 2], [hx + w * 0.52, baseY - h - roofH + 5]], pal[3]);
    x.fillStyle = pal[3]; x.fillRect(Math.round(hx + w * 0.12), Math.round(baseY - h - roofH * 0.3), Math.round(w * 0.2), 2);
    x.fillStyle = mixHex(pal[1], '#000000', 0.3); x.fillRect(Math.round(hx + w * 0.52), Math.round(baseY - h * 0.52), Math.max(5, Math.round(w * 0.14)), Math.round(h * 0.52));
    for (const [fx, fy, fw, fh] of lights) {
      const wx = Math.round(hx + w * fx), wy = Math.round(baseY - h + fy);
      glow(x, wx + fw * 0.5, wy + fh * 0.5, fw * 1.9, pal[4], 0.6);
      x.fillStyle = '#1a1224'; x.fillRect(wx - 2, wy - 2, fw + 4, fh + 4);
      x.fillStyle = pal[4]; x.fillRect(wx, wy, fw, fh);
      x.fillStyle = pal[5]; x.fillRect(wx + 1, wy + 1, Math.max(1, fw - 2), Math.max(1, Math.round(fh * 0.34)));
      x.fillStyle = mixHex(pal[4], '#3a2014', 0.45); x.fillRect(wx + Math.floor(fw / 2), wy, 1, fh); x.fillRect(wx, wy + Math.floor(fh / 2), fw, 1);
    }
    return [cx + 2, baseY - h - roofH * 0.86 - 4];
  }
  function smokeDev(x, anchor, col, n) {
    const sx = anchor[0], sy = anchor[1];
    for (let i = 0; i < (n || 6); i++) { const t = i / (n || 6); pad(x, sx + t * 26 + Math.sin(i * 1.7) * 5, sy - t * 44, 4 + t * 10, 3 + t * 7, col); }
  }
  function miniTreeDev(x, tx, by, h, w, pal, trunk) {
    x.fillStyle = trunk; x.fillRect(Math.round(tx - w * 0.07), Math.round(by - h * 0.45), Math.max(2, Math.round(w * 0.14)), Math.round(h * 0.45));
    pad(x, tx, by - h * 0.62, w * 0.52, h * 0.34, pal[0]); pad(x, tx - w * 0.22, by - h * 0.56, w * 0.36, h * 0.26, pal[0]); pad(x, tx + w * 0.2, by - h * 0.58, w * 0.36, h * 0.26, pal[0]);
    pad(x, tx - w * 0.1, by - h * 0.72, w * 0.34, h * 0.22, pal[1]); pad(x, tx + w * 0.12, by - h * 0.68, w * 0.26, h * 0.18, pal[1]); pad(x, tx - w * 0.16, by - h * 0.8, w * 0.18, h * 0.12, pal[2]);
  }
  // Kreuzsterne mit Randabstand (ein Zufallsstrom, damit keine Sterne am Bildrand kleben)
  function crossStars(x, seed, n, yMin, yMax, bigN) {
    const R = rng(seed);
    for (let i = 0; i < n; i++) { const sx = 24 + R() * (DW - 48), sy = yMin + R() * (yMax - yMin), big = i < (bigN || 0); x.fillStyle = big ? '#ffffff' : '#e4ecff'; x.fillRect(Math.round(sx), Math.round(sy) - 2, 1, 5); x.fillRect(Math.round(sx) - 2, Math.round(sy), 5, 1); if (big) glow(x, sx, sy, 11, '#dfe4ff', 0.45); }
  }

  const SCENES = {};
  SCENES.wiese = function (x) {
    const HZ = 258;
    gradDither(x, 0, 0, DW, HZ, ['#0d1a38', '#152848', '#1f3a62', '#2d4f78', '#446b8c', '#648a96', '#8fa694', '#c8bc8e', '#f0d494'], false);
    speckDev(x, 11, 80, 0, 4, DW, 105, ['#f4ecd8', '#a8c0e4', '#7f9cc8'], 2, 2);
    starsDev(x, 820, 10, 84);
    glow(x, 474, 116, 92, '#f6e0ac', 0.2);
    pad(x, 474, 116, 34, 34, '#ecd8a8'); pad(x, 468, 110, 31, 31, '#f8ecc8'); pad(x, 466, 106, 26, 24, '#fff6dc');
    pad(x, 456, 104, 6, 5, '#ead8ae'); pad(x, 482, 126, 8, 7, '#ecd9ac'); pad(x, 470, 134, 4, 4, '#ecd9ac'); pad(x, 488, 102, 4, 3, '#eedcb2');
    cloudDev(x, 392, 150, 170, 0.24, ['#28405e', '#3c5c7c', '#64869c', '#d8c49c']);
    cloudDev(x, 566, 142, 150, 0.22, ['#243c5c', '#385678', '#5c7e96', '#e8d0a0']);
    cloudDev(x, 208, 196, 170, 0.18, ['#3a5878', '#547492', '#88a0a4', '#f0d298']);
    cloudDev(x, 772, 190, 180, 0.18, ['#3a5878', '#547492', '#88a0a4', '#f0d298']);
    cloudDev(x, 640, 78, 130, 0.2, ['#1d3352', '#2e4c70', '#507492', '#c8b894']);
    const M = '#223a5a', ML = '#3a5a7c';
    poly(x, [[0, HZ], [0, 212], [62, 194], [118, 172], [160, 186], [224, 164], [286, 184], [338, 166], [398, 186], [446, 176], [480, 190], [512, 172], [558, 190], [600, 168], [660, 184], [718, 164], [776, 186], [840, 174], [902, 194], [960, 182], [960, HZ]], M);
    for (const [px, py, w] of [[118, 172, 30], [224, 164, 44], [338, 166, 36], [512, 172, 34], [718, 164, 44], [840, 174, 34], [62, 194, 26]]) poly(x, [[px, py], [px + w, py + 16], [px + w * 0.62, py + 15], [px + w * 0.24, py + 8]], ML);
    for (const [px, py, w] of [[224, 164, 44], [718, 164, 44], [118, 172, 30], [512, 172, 34]]) poly(x, [[px, py], [px + w * 0.2, py + 4], [px + w * 0.34, py + 7], [px + w * 0.2, py + 11], [px + w * 0.06, py + 6]], '#a8b6c4');
    fogDev(x, 21, 22, HZ - 34, HZ + 2, '#f4dca4', 0.16, 0, DW);
    poly(x, [[0, HZ], [0, 232], [80, 222], [170, 230], [270, 218], [360, 230], [470, 220], [560, 232], [660, 220], [760, 230], [850, 220], [960, 232], [960, HZ]], '#1c3a46');
    const R1 = rng(31);
    for (let i = 0; i < 46; i++) { const tx = 8 + i * 21 + R1() * 9, ty = 230 + R1() * 10, th = 9 + R1() * 9; x.fillStyle = '#112b33'; x.fillRect(Math.round(tx), Math.round(ty - th * 0.3), 2, Math.round(th * 0.5)); pad(x, tx + 1, ty - th * 0.55, 4 + R1() * 3, 4 + R1() * 3, '#112b33'); x.fillStyle = '#2a4e42'; x.fillRect(Math.round(tx - 2), Math.round(ty - th * 0.55 - 4), 2, 2); }
    fogDev(x, 27, 14, 236, 252, '#c8cc9c', 0.14, 0, DW);
    poly(x, [[0, HZ], [0, 246], [110, 236], [210, 244], [330, 234], [450, 244], [560, 236], [680, 245], [800, 234], [900, 242], [960, 238], [960, HZ]], '#16323a');
    gradDither(x, 0, HZ, DW, DH - HZ, ['#3c6a50', '#355e4a', '#2e5446', '#274840', '#203c3a', '#1a3234'], false);
    x.save(); x.globalAlpha = 0.14; pad(x, 480, HZ + 10, 430, 26, '#ffe2a0'); x.restore();
    const R2 = rng(41);
    for (let i = 0; i < 420; i++) { const gy = HZ + 4 + R2() * (DH - HZ - 8), gx = R2() * DW, k = 0.35 + (gy - HZ) / (DH - HZ), len = 4 + k * 9, col = ['#24463c', '#2f5a44', '#3f7450', '#1c3a36'][(R2() * 4) | 0]; pixLine(x, gx, gy, gx + (R2() - 0.5) * 8 * k, gy - len, Math.max(1, Math.round(k * 2)), col); }
    x.save(); for (let i = 0; i < 44; i++) { const fx = R2() * DW, fy = HZ + 8 + R2() * 200, fr = 16 + R2() * 38; x.globalAlpha = 0.04 + R2() * 0.045; pad(x, fx, fy, fr, fr * 0.28, i % 2 ? '#8fae78' : '#122a2c'); } x.restore();
    const R3 = rng(51);
    for (let i = 0; i < 46; i++) { const gy = HZ + 6 + R3() * (DH - HZ - 20), gx = R3() * DW, s = 12 + (gy - HZ) * 0.1 + R3() * 8; grassTuft(x, gx, gy, s, ['#1e4038', '#2a5442', '#3a6c4c'], R3); }
    for (let i = 0; i < 30; i++) { const gy = HZ + 12 + R3() * (DH - HZ - 26), gx = 20 + R3() * (DW - 40); flowerDev(x, gx, gy, ['#f4e4b4', '#ffc8d4', '#b8d4f0', '#ffe08a'][i % 4], '#fff6d8', 3 + (gy - HZ) * 0.012); }
    const R4 = rng(61);
    for (const [cx, cw] of [[0, 240], [720, 240]]) for (let i = 0; i < 12; i++) { const gx = cx + R4() * cw, gy = DH - 4 - R4() * 34; grassTuft(x, gx, gy, 28 + R4() * 16, ['#122c2e', '#1c3c36', '#2a5442', '#3f7450'], R4); }
    for (const [bx, bw, bh] of [[28, 150, 76], [934, 160, 82], [250, 90, 44], [716, 96, 46]]) bushDev(x, bx, 470 + (bx % 3) * 10, bw, bh, ['#122c2e', '#1b3a34', '#2a5240', '#487a52']);
    for (const [fx, fy, c] of [[64, 508, '#f4e4b4'], [96, 522, '#ffc8d4'], [880, 506, '#b8d4f0'], [842, 520, '#ffe08a'], [436, 528, '#f4e4b4'], [522, 524, '#ffc8d4']]) flowerDev(x, fx, fy, c, '#fff6d8', 6);
    for (let i = 0; i < 12; i++) { const gx = 30 + R4() * (DW - 60), gy = HZ + 20 + R4() * 170; glow(x, gx, gy, 10, '#ffe9a0', 0.5); x.fillStyle = '#fff8d0'; x.fillRect(Math.round(gx) - 1, Math.round(gy) - 1, 3, 3); }
    shadeScene(x, { horizon: HZ, vignette: 0.36, bottom: 0.32, top: 0.16 });
  };
  SCENES.wiese.hd = true;

  SCENES.wald = function (x) {
    const HZ = 262;
    gradDither(x, 0, 0, DW, HZ + 24, ['#07141f', '#0c2029', '#123038', '#1a4246', '#265a54', '#3c7a64', '#6aa47e', '#a8cc9c'], false);
    glow(x, 480, 150, 150, '#bfe8c0', 0.22); glow(x, 480, 156, 80, '#e8f8d8', 0.24);
    pad(x, 480, 150, 26, 26, '#e8f6d4'); pad(x, 476, 146, 20, 20, '#fbfff0');
    x.save(); x.fillStyle = '#d8f4c8';
    for (const [x1, x2, a] of [[300, 430, 0.10], [420, 560, 0.13], [540, 690, 0.10], [640, 760, 0.07]]) { x.globalAlpha = a; poly(x, [[468, 140], [492, 140], [x2, 420], [x1, 420]], '#d8f4c8'); }
    x.restore();
    for (const [tx, tw, th, ln] of [[300, 18, 162, 6], [332, 12, 134, -4], [662, 16, 152, -6], [630, 11, 124, 5], [382, 10, 104, 3], [586, 10, 108, -3], [200, 26, 182, 8], [770, 28, 176, -8], [40, 34, 192, 10], [920, 36, 186, -10]]) {
      const R = rng(tx);
      poly(x, [[tx - tw * 0.64, HZ + 50], [tx - tw * 0.4 + ln, HZ - th + 42], [tx + tw * 0.4 + ln, HZ - th + 42], [tx + tw * 0.64, HZ + 50]], '#123034');
      poly(x, [[tx - tw * 0.4 + ln, HZ - th + 42], [tx - tw * 0.1 + ln, HZ - th + 42], [tx - tw * 0.14, HZ + 50], [tx - tw * 0.36, HZ + 50]], '#1c4444');
      for (let k = 0; k < 4; k++) { x.fillStyle = '#0c2428'; x.fillRect(Math.round(tx - tw * 0.2 + ln * (1 - k / 4) + R() * tw * 0.4), HZ - th + 52 + k * 22, 2, 10); }
      pad(x, tx + ln, HZ - th + 34, tw * 1.5, 16, '#0e2a2c'); pad(x, tx + ln - tw * 0.9, HZ - th + 42, tw * 1.1, 13, '#0e2a2c'); pad(x, tx + ln + tw * 0.8, HZ - th + 40, tw * 1.0, 12, '#0e2a2c');
      pad(x, tx + ln - 4, HZ - th + 26, tw * 0.9, 10, '#18423a'); pad(x, tx + ln - tw * 0.7, HZ - th + 36, tw * 0.6, 7, '#1c4a3c');
    }
    fogDev(x, 71, 22, HZ - 40, HZ + 10, '#8cc0a8', 0.16, 0, DW);
    gradDither(x, 0, HZ, DW, DH - HZ, ['#254a3c', '#204236', '#1a3830', '#152e2a', '#102624', '#0c1e20', '#08181c'], false);
    // Unregelmäßige Horizontkante: Unterholz und Farnsilhouetten am Waldrand
    const RH = rng(151);
    for (let i = 0; i < 110; i++) { const hx = RH() * DW, hw = 10 + RH() * 22, hh = 6 + RH() * 11, hy = HZ + 4 + RH() * 8; pad(x, hx, hy, hw, hh, i % 3 ? '#102a2a' : '#0c2226'); }
    for (let i = 0; i < 22; i++) { const hx = RH() * DW, hw = 7 + RH() * 12; pad(x, hx, HZ - 1, hw, 4 + RH() * 5, '#173a34'); }
    x.save(); x.fillStyle = '#bfe2a0';
    const RP = rng(131);
    for (let i = 0; i < 70; i++) { const fy = HZ + 8 + RP() * 256, fx = RP() * DW, fall = 1 - Math.max(0, Math.abs(fx - 480) - 120) / 400, rx = (9 + RP() * 24) * (0.6 + (fy - HZ) / 300); x.globalAlpha = (0.03 + RP() * 0.06) * Math.max(0.25, fall); pad(x, fx, fy, rx, rx * 0.3, '#bfe2a0'); }
    x.restore();
    speckDev(x, 17, 300, 0, HZ + 6, DW, DH, ['#1a382e', '#2c5440', '#39684a', '#122c28', '#4c7c50'], 3, 2);
    speckDev(x, 19, 90, 0, HZ + 20, DW, DH, ['#6a8a44', '#8a9a4c', '#a8743c', '#7c5a30'], 3, 2);
    const R2 = rng(27);
    for (let i = 0; i < 12; i++) { const rx0 = R2() * DW, ry0 = HZ + 30 + R2() * 200; pixLine(x, rx0, ry0, rx0 + 60 + R2() * 90, ry0 + (R2() - 0.5) * 24, 4, '#152c28'); pixLine(x, rx0, ry0 - 2, rx0 + 60 + R2() * 90, ry0 + (R2() - 0.5) * 16 - 2, 2, '#24463a'); }
    for (let i = 0; i < 34; i++) { const gy = HZ + 14 + R2() * (DH - HZ - 24), gx = R2() * DW, s = 11 + (gy - HZ) * 0.08 + R2() * 7; grassTuft(x, gx, gy, s, ['#14322c', '#1f4a3a', '#2f6246'], R2); }
    for (const [fx, fy, l, dir] of [[70, 470, 62, 1], [150, 500, 52, -1], [900, 474, 60, -1], [820, 506, 48, 1], [300, 520, 40, 1], [660, 524, 38, -1]]) fern(x, fx, fy, l, dir, '#14382e', '#2c6246');
    for (const [mx, my, ms] of [[120, 420, 1.3], [152, 438, 0.9], [852, 428, 1.2], [884, 446, 0.85], [236, 500, 1.0]]) { x.fillStyle = '#d8cfb8'; x.fillRect(Math.round(mx), Math.round(my - 10 * ms), Math.round(5 * ms), Math.round(11 * ms)); pad(x, mx + 2.5 * ms, my - 11 * ms, 13 * ms, 7 * ms, '#b8443c'); pad(x, mx + 1 * ms, my - 13 * ms, 9 * ms, 4 * ms, '#e0604c'); x.fillStyle = '#fff0d8'; for (const [ox, oy] of [[-6, -2], [2, -4], [7, 0], [-1, 1]]) x.fillRect(Math.round(mx + (ox + 2 * ms) * ms * 0.9), Math.round(my - 11 * ms + oy * ms), Math.max(2, Math.round(2 * ms)), Math.max(2, Math.round(2 * ms))); }
    const bigTrunk = (tx, baseY, topY, tw, lean) => {
      const R = rng(tx);
      poly(x, [[tx - tw * 0.62, baseY], [tx - tw * 0.46 + lean, topY], [tx + tw * 0.46 + lean, topY], [tx + tw * 0.64, baseY]], '#14242c');
      poly(x, [[tx - tw * 0.46 + lean, topY], [tx - tw * 0.3 + lean, topY], [tx - tw * 0.26, baseY], [tx - tw * 0.42, baseY]], '#1e3640');
      poly(x, [[tx - tw * 0.3, baseY - (baseY - topY) * 0.55], [tx - tw * 0.14 + lean * 0.5, topY + 20], [tx - tw * 0.06 + lean * 0.5, topY + 20], [tx - tw * 0.2, baseY - (baseY - topY) * 0.5]], '#2c4e58');
      for (let k = 0; k < 9; k++) { const ry = topY + 24 + R() * (baseY - topY - 60), rw = tw * (0.12 + R() * 0.2); x.fillStyle = k % 2 ? '#0e1c24' : '#1a2e36'; x.fillRect(Math.round(tx - tw * 0.4 + lean * (1 - (ry - topY) / (baseY - topY)) + R() * tw * 0.5), Math.round(ry), Math.round(rw), 3 + Math.round(R() * 6)); }
      for (let k = 0; k < 11; k++) { const my2 = baseY - R() * (baseY - topY) * 0.42, mx = tx - tw * 0.55 + lean * 0.2 + R() * tw * 0.8, mr = 5 + R() * 9; pad(x, mx, my2, mr * 0.95, mr * 1.25, k % 3 ? '#193c30' : '#224a38'); }
      for (let k = 0; k < 5; k++) { const my2 = baseY - R() * (baseY - topY) * 0.36, mx = tx - tw * 0.55 + lean * 0.2 + R() * tw * 0.6; pad(x, mx, my2, 2 + R() * 3, 3 + R() * 4, '#2e6044'); }
      poly(x, [[tx - tw * 0.64, baseY], [tx - tw * 1.15, baseY + 12], [tx - tw * 0.9, baseY + 20], [tx - tw * 0.3, baseY + 8]], '#14242c');
      poly(x, [[tx + tw * 0.66, baseY], [tx + tw * 1.2, baseY + 14], [tx + tw * 0.92, baseY + 22], [tx + tw * 0.3, baseY + 8]], '#14242c');
    };
    bigTrunk(96, 560, 60, 86, 14); bigTrunk(866, 560, 40, 92, -16);
    bigTrunk(236, 330, 100, 40, 8); bigTrunk(724, 336, 90, 44, -10);
    const R3 = rng(37);
    for (let i = 0; i < 16; i++) { const vx = R3() < 0.5 ? 40 + R3() * 280 : 640 + R3() * 280, vy = 60 + R3() * 80, vl = 50 + R3() * 90; pixLine(x, vx, vy, vx + (R3() - 0.5) * 14, vy + vl, 2, '#16382c'); x.fillStyle = '#2f6242'; for (let k = 0; k < vl; k += 12) x.fillRect(Math.round(vx + (R3() - 0.5) * 10), Math.round(vy + k), 4, 3); }
    const leafMass = (cx, cy, w, h, seed) => {
      const R = rng(seed);
      for (let i = 0; i < 18; i++) { const a = R() * 6.3, d = Math.sqrt(R()); pad(x, cx + Math.cos(a) * w * 0.52 * d, cy + Math.sin(a) * h * 0.52 * d, 22 + R() * 26, 16 + R() * 20, '#0c2527'); }
      for (let i = 0; i < 13; i++) { const a = R() * 6.3, d = Math.sqrt(R()); pad(x, cx - w * 0.05 + Math.cos(a) * w * 0.42 * d, cy - h * 0.1 + Math.sin(a) * h * 0.4 * d, 15 + R() * 19, 10 + R() * 13, i % 3 ? '#113330' : '#173e36'); }
      for (let i = 0; i < 10; i++) { pad(x, cx - w * 0.1 + (R() - 0.5) * w * 0.62, cy - h * (0.18 + R() * 0.24), 8 + R() * 12, 5 + R() * 7, '#1d4c3a'); }
      for (let i = 0; i < 7; i++) { pad(x, cx - w * 0.14 + (R() - 0.5) * w * 0.5, cy - h * (0.26 + R() * 0.16), 5 + R() * 6, 3 + R() * 4, '#2e6446'); }
      for (let i = 0; i < 12; i++) { pad(x, cx + (R() - 0.5) * w * 0.9, cy + (R() - 0.2) * h * 0.5, 7 + R() * 9, 4 + R() * 6, '#071a1c'); }
    };
    for (const [cx, cy, cw, ch, sd] of [[90, 46, 210, 110, 11], [260, 26, 190, 92, 12], [40, 128, 140, 80, 13], [410, 20, 110, 56, 14], [566, 10, 92, 44, 15], [680, 28, 170, 86, 16], [850, 52, 210, 112, 17], [900, 138, 130, 76, 18], [130, 196, 100, 56, 19], [860, 206, 96, 52, 20]]) leafMass(cx, cy, cw, ch, sd);
    for (let i = 0; i < 20; i++) { const gx = 30 + R3() * (DW - 60), gy = 150 + R3() * 300; glow(x, gx, gy, 9, '#d8f0a0', 0.42); x.fillStyle = '#f4ffd8'; x.fillRect(Math.round(gx) - 1, Math.round(gy) - 1, 3, 3); }
    shadeScene(x, { horizon: HZ, vignette: 0.4, bottom: 0.34, top: 0.14 });
  };
  SCENES.wald.hd = true;

  SCENES.moor = function (x) {
    const HZ = 256;
    gradDither(x, 0, 0, DW, HZ, ['#0a1226', '#101c36', '#172848', '#203658', '#2b4668', '#385a78', '#4a7288', '#62908e', '#86a898'], false);
    speckDev(x, 3, 70, 0, 4, DW, 110, ['#dfe8f0', '#9fb8d0', '#6f8cae'], 2, 2);
    starsDev(x, 830, 8, 80);
    glow(x, 462, 108, 96, '#bfeee0', 0.2); glow(x, 462, 108, 60, '#e0f8ee', 0.24);
    pad(x, 462, 108, 30, 30, '#cfe6d8'); pad(x, 457, 103, 26, 26, '#e8f8ee'); pad(x, 454, 100, 20, 19, '#f6fff8'); pad(x, 470, 116, 6, 5, '#c8e0d4'); pad(x, 452, 110, 4, 3, '#c8e0d4');
    cloudDev(x, 400, 138, 180, 0.2, ['#1e3450', '#2c4a68', '#4a7088', '#a8c4b8']);
    cloudDev(x, 560, 92, 140, 0.2, ['#1a2e4a', '#284460', '#426884', '#b8d0c0']);
    cloudDev(x, 210, 170, 170, 0.17, ['#2c4866', '#3e6080', '#5c8494', '#c0cdb4']);
    cloudDev(x, 780, 164, 170, 0.17, ['#2c4866', '#3e6080', '#5c8494', '#c0cdb4']);
    poly(x, [[0, HZ], [0, 228], [120, 218], [240, 226], [360, 216], [470, 226], [600, 216], [720, 226], [840, 216], [960, 226], [960, HZ]], '#172c40');
    fogDev(x, 9, 30, 226, 258, '#9cc4b8', 0.15, 0, DW);
    for (const [tx, ty, th, lean] of [[150, 230, 46, 0.15], [240, 226, 40, -0.2], [330, 230, 52, 0.1], [610, 228, 44, -0.12], [700, 226, 50, 0.2], [800, 230, 40, -0.15]]) treeDead(x, rng(tx), tx, ty, th, lean, 5, '#122638', null);
    gradDither(x, 0, HZ, DW, 44, ['#2c4a62', '#243e56', '#1c3348', '#162a3c'], false);
    x.save(); x.globalAlpha = 0.22; pad(x, 462, HZ + 12, 34, 6, '#cfe6d0'); x.restore();
    for (let i = 0; i < 24; i++) { const R = rng(500 + i); x.fillStyle = i % 2 ? '#3e6878' : '#6c9a94'; x.fillRect(Math.round(R() * DW), HZ + 4 + Math.round(R() * 36), 14 + Math.round(R() * 26), 2); }
    fogDev(x, 19, 26, HZ - 10, HZ + 26, '#b4d8cc', 0.13, 0, DW);
    gradDither(x, 0, HZ + 38, DW, DH - HZ - 38, ['#1f3a36', '#1b3433', '#173030', '#132a2e', '#10242a', '#0c1e26', '#0a1a22'], false);
    const pool = (cx, cy, rx, ry, hi) => { pad(x, cx, cy, rx, ry, '#0e2a34'); pad(x, cx, cy + 1, rx * 0.9, ry * 0.78, '#164450'); pad(x, cx - rx * 0.12, cy - ry * 0.12, rx * 0.66, ry * 0.44, '#236272'); x.fillStyle = hi; x.fillRect(Math.round(cx - rx * 0.4), Math.round(cy - ry * 0.24), Math.round(rx * 0.5), 2); x.fillStyle = '#8fdcd4'; x.fillRect(Math.round(cx - rx * 0.18), Math.round(cy - ry * 0.32), Math.round(rx * 0.2), 2); x.fillStyle = '#0c222c'; pad(x, cx + rx * 0.3, cy + ry * 0.2, rx * 0.26, ry * 0.4, '#0c222c'); };
    pool(150, 312, 120, 22, '#3a8a90'); pool(790, 326, 130, 24, '#3a8a90'); pool(500, 356, 150, 26, '#3e8e92'); pool(270, 420, 140, 28, '#2e7480'); pool(720, 432, 150, 28, '#2e7480'); pool(490, 486, 200, 32, '#2a6a78');
    for (const [px, py] of [[120, 306], [182, 318], [470, 356], [520, 362], [760, 320], [826, 330], [240, 418], [690, 430], [440, 482], [548, 490]]) { pad(x, px, py, 12, 5, '#1c5244'); pad(x, px - 2, py - 1, 8, 3, '#2f7a58'); x.fillStyle = '#1c5244'; x.fillRect(Math.round(px), Math.round(py - 3), 2, 6); if ((px + py) % 3 === 0) { x.fillStyle = '#f2e4d0'; x.fillRect(Math.round(px - 3), Math.round(py - 5), 4, 3); x.fillStyle = '#ffc0d0'; x.fillRect(Math.round(px - 2), Math.round(py - 5), 2, 2); } }
    speckDev(x, 23, 240, 0, HZ + 44, DW, DH, ['#1d3a34', '#27483c', '#122c2c', '#345a44', '#0e2426'], 4, 2);
    const R2 = rng(43);
    for (let i = 0; i < 34; i++) { const gy = HZ + 46 + R2() * (DH - HZ - 60), gx = R2() * DW; if ((Math.abs(gy - 312) < 28 && Math.abs(gx - 150) < 130) || (Math.abs(gy - 326) < 30 && Math.abs(gx - 790) < 140) || (Math.abs(gy - 356) < 32 && Math.abs(gx - 500) < 160)) continue; grassTuft(x, gx, gy, 12 + (gy - HZ) * 0.07 + R2() * 8, ['#12302e', '#1e4438', '#2c5c44', '#3f7450'], R2); }
    treeDead(x, rng(211), 96, 560, 420, 0.22, 26, '#0e1e28', '#1e3a40');
    treeDead(x, rng(223), 880, 560, 400, -0.2, 24, '#0e1e28', '#1e3a40');
    treeDead(x, rng(227), 250, 520, 190, 0.3, 12, '#122630', '#22424a'); treeDead(x, rng(229), 760, 512, 200, -0.25, 13, '#122630', '#22424a');
    for (let i = 0; i < 26; i++) { const vx = R2() < 0.5 ? 30 + R2() * 190 : 760 + R2() * 180, vy = 230 + R2() * 150, vl = 22 + R2() * 46; pixLine(x, vx, vy, vx + (R2() - 0.5) * 8, vy + vl, 2, '#2c4e44'); x.fillStyle = '#3f6e58'; x.fillRect(Math.round(vx), Math.round(vy + vl - 4), 5, 4); }
    for (const [rx0, rw0] of [[0, 230], [740, 220]]) for (let i = 0; i < 22; i++) { const rx = rx0 + R2() * rw0, rh = 60 + R2() * 110; reed(x, rx, DH - 2, rh, (R2() - 0.35) * 1.3, ['#0e2828', '#143430', '#1c4438', '#254e3c'][i % 4], i % 3 === 0 ? '#5a4630' : null); }
    for (let i = 0; i < 26; i++) { const gx = 20 + R2() * (DW - 40), gy = 190 + R2() * 300, big = i % 4 === 0; glow(x, gx, gy, big ? 14 : 8, '#8ff0dc', big ? 0.6 : 0.42); x.fillStyle = big ? '#e0fff8' : '#b8f8ea'; x.fillRect(Math.round(gx) - 1, Math.round(gy) - 1, big ? 3 : 2, big ? 3 : 2); }
    for (const [gx, gy] of [[178, 300], [208, 282], [836, 314], [806, 296], [300, 444], [664, 458]]) { glow(x, gx, gy, 12, '#8ff0dc', 0.55); pad(x, gx, gy, 5, 5, '#c8fff2'); x.fillStyle = '#ffffff'; x.fillRect(gx - 1, gy - 1, 2, 2); }
    fogDev(x, 31, 26, 280, 400, '#9cc8c0', 0.14, 0, DW); fogDev(x, 35, 18, 420, 520, '#7fb4b0', 0.1, 0, DW);
    shadeScene(x, { horizon: HZ, vignette: 0.42, bottom: 0.34, top: 0.14 });
  };
  SCENES.moor.hd = true;

  SCENES.schnee = function (x) {
    const HZ = 258;
    gradDither(x, 0, 0, DW, HZ, ['#0a1630', '#10224a', '#182e5a', '#223e70', '#305488', '#446c9c', '#6088b0', '#86a8c4', '#b4ccdc', '#dbe6e8'], false);
    speckDev(x, 5, 60, 0, 4, DW, 100, ['#eef4f8', '#b8cce4', '#88a4c8'], 2, 2);
    starsDev(x, 840, 8, 80);
    glow(x, 470, 196, 130, '#c8d8e8', 0.22); pad(x, 470, 200, 46, 30, '#e6eef2');
    cloudDev(x, 250, 130, 190, 0.16, ['#25406a', '#3a5a86', '#6286aa', '#c8d4dc']);
    cloudDev(x, 720, 118, 180, 0.16, ['#25406a', '#3a5a86', '#6286aa', '#c8d4dc']);
    poly(x, [[0, HZ], [0, 216], [70, 190], [128, 204], [196, 150], [252, 182], [312, 128], [356, 164], [402, 140], [452, 186], [486, 168], [522, 190], [572, 136], [612, 168], [668, 118], [724, 164], [776, 140], [836, 190], [900, 162], [960, 186], [960, HZ]], '#2c486e');
    const snowCap = (px, py, w, h) => poly(x, [[px, py], [px + w * 0.3, py + h * 0.36], [px + w * 0.16, py + h * 0.32], [px + w * 0.05, py + h * 0.46], [px - w * 0.1, py + h * 0.3], [px - w * 0.26, py + h * 0.34]], '#e4eef6');
    snowCap(312, 128, 70, 36); snowCap(196, 150, 60, 32); snowCap(668, 118, 66, 36); snowCap(776, 140, 56, 30); snowCap(402, 140, 54, 30); snowCap(572, 136, 52, 30); snowCap(900, 162, 48, 26);
    poly(x, [[312, 128], [356, 164], [326, 154], [306, 170], [276, 160]], '#5478a0'); poly(x, [[668, 118], [724, 164], [690, 152], [672, 162], [638, 150]], '#5478a0'); poly(x, [[196, 150], [252, 182], [224, 172], [202, 180], [168, 168]], '#5478a0'); poly(x, [[776, 140], [836, 190], [800, 174], [782, 182], [748, 170]], '#5478a0');
    poly(x, [[0, HZ], [0, 232], [84, 214], [160, 226], [244, 206], [310, 224], [388, 210], [460, 228], [540, 212], [610, 226], [700, 206], [772, 222], [850, 210], [910, 224], [960, 216], [960, HZ]], '#1e3656');
    for (const [px, py, w] of [[244, 206, 54], [700, 206, 54], [388, 210, 44], [540, 212, 44]]) poly(x, [[px, py], [px + w * 0.3, py + 12], [px + w * 0.08, py + 9], [px - w * 0.16, py + 12]], '#9cb8d0');
    fogDev(x, 39, 26, HZ - 30, HZ + 10, '#dce8f0', 0.24, 0, DW);
    gradDither(x, 0, HZ, DW, DH - HZ, ['#b6cadc', '#aac2d8', '#9ebad4', '#92b0ce', '#86a6c8', '#7a9cc0', '#6e90b6'], false);
    // Sanfte Schneewehen-Kante am Horizont (kein gerader Schnitt)
    poly(x, [[0, HZ + 12], [0, HZ + 2], [70, HZ - 2], [150, HZ + 4], [230, HZ - 3], [320, HZ + 3], [410, HZ - 2], [500, HZ + 4], [590, HZ - 3], [680, HZ + 2], [770, HZ - 3], [860, HZ + 3], [960, HZ - 1], [960, HZ + 12]], '#a4bfdb');
    poly(x, [[0, HZ + 2], [70, HZ - 2], [150, HZ + 4], [230, HZ - 3], [320, HZ + 3], [410, HZ - 2], [500, HZ + 4], [590, HZ - 3], [680, HZ + 2], [770, HZ - 3], [860, HZ + 3], [960, HZ - 1], [960, HZ + 1], [860, HZ + 1], [770, HZ - 1], [680, HZ + 4], [590, HZ - 1], [500, HZ + 6], [410, HZ], [320, HZ + 5], [230, HZ - 1], [150, HZ + 6], [70, HZ], [0, HZ + 4]], '#d2e2f0');
    const R2 = rng(59);
    for (let i = 0; i < 16; i++) { const dx0 = R2() * DW, dy0 = HZ + 14 + R2() * 240, rx = 70 + R2() * 120, ry = 10 + R2() * 14 + (dy0 - HZ) * 0.04; drift(x, dx0, dy0, rx, ry, '#dce8f4', '#c2d6e8', '#8caac8'); }
    for (let i = 0; i < 120; i++) { const sx = R2() * DW, sy = HZ + 8 + R2() * 260; x.fillStyle = i % 3 ? '#eef6fc' : '#ffffff'; x.fillRect(Math.round(sx), Math.round(sy), 2, 2); }
    for (const [tx, th, w] of [[60, 40, 26], [120, 52, 32], [190, 36, 24], [300, 30, 22], [360, 36, 24], [630, 34, 24], [700, 42, 28], [760, 34, 24]]) treeConifer(x, tx, HZ + 10, th + 40, w + 16, ['#16323e', '#1f464a', '#2f6058', '#102630'], '#dce8f4');
    treeConifer(x, 70, 368, 286, 150, ['#122c38', '#1b4246', '#2a5c52', '#0e222c'], '#e2eef6'); treeConifer(x, 160, 336, 196, 104, ['#163440', '#214c4e', '#34685a', '#102a32'], '#dce8f4');
    treeConifer(x, 900, 372, 300, 156, ['#122c38', '#1b4246', '#2a5c52', '#0e222c'], '#e2eef6'); treeConifer(x, 812, 330, 170, 92, ['#163440', '#214c4e', '#34685a', '#102a32'], '#dce8f4');
    { const hx = 846, hy = 280; glow(x, hx + 26, hy + 22, 46, '#ffc870', 0.32);
      poly(x, [[hx, hy + 14], [hx + 60, hy + 8], [hx + 62, hy + 44], [hx, hy + 48]], '#2a1c1c');
      for (let k = 0; k < 5; k++) { x.fillStyle = k % 2 ? '#3c2a24' : '#2e201e'; x.fillRect(hx + 1, hy + 16 + k * 7, 59, 5); }
      poly(x, [[hx - 8, hy + 16], [hx + 30, hy - 12], [hx + 70, hy + 10], [hx + 64, hy + 16], [hx + 30, hy - 4], [hx - 2, hy + 20]], '#1a141e');
      poly(x, [[hx - 8, hy + 15], [hx + 30, hy - 13], [hx + 70, hy + 9], [hx + 66, hy + 12], [hx + 30, hy - 8], [hx - 4, hy + 17]], '#dce8f2');
      x.fillStyle = '#ffcf68'; x.fillRect(hx + 32, hy + 24, 14, 12); x.fillStyle = '#ffe9a8'; x.fillRect(hx + 34, hy + 26, 10, 8); x.fillStyle = '#2a1c1c'; x.fillRect(hx + 38, hy + 26, 2, 8); x.fillRect(hx + 34, hy + 29, 10, 2);
      x.fillStyle = '#4a2e20'; x.fillRect(hx + 12, hy + 30, 10, 18); x.fillStyle = '#1a141e'; x.fillRect(hx + 12, hy + 30, 10, 2);
      pad(x, hx + 30, hy + 50, 62, 8, '#e4eef8'); pad(x, hx + 26, hy + 48, 44, 5, '#f4fafd'); }
    pad(x, 40, 548, 300, 56, '#6c8eb6'); pad(x, 26, 538, 230, 40, '#a8c2da'); pad(x, 10, 526, 130, 20, '#dce8f4');
    pad(x, 930, 548, 300, 58, '#6c8eb6'); pad(x, 944, 536, 220, 38, '#a8c2da'); pad(x, 950, 524, 120, 18, '#dce8f4');
    for (const [gx, gy, gc] of [[70, 512, '#3c5a72'], [110, 528, '#2e4860'], [870, 512, '#3c5a72'], [834, 526, '#2e4860'], [430, 528, '#3c5a72'], [540, 524, '#2e4860']]) { for (let k = 0; k < 5; k++) pixLine(x, gx + k * 3, gy, gx + k * 3 + (k - 2) * 4, gy - 16 - (k % 2) * 8, 2, gc); }
    for (let i = 0; i < 150; i++) { const sx = R2() * DW, sy = R2() * DH, sz = i % 4 === 0 ? 3 : 2; x.fillStyle = i % 3 ? '#ffffff' : '#d0e4f4'; x.globalAlpha = 0.55 + R2() * 0.4; x.fillRect(Math.round(sx), Math.round(sy), sz, sz); } x.globalAlpha = 1;
    shadeScene(x, { horizon: HZ, vignette: 0.34, bottom: 0.26, top: 0.12 });
  };
  SCENES.schnee.hd = true;

  SCENES.grat = function (x) {
    const HZ = 256;
    gradDither(x, 0, 0, DW, HZ, ['#070d22', '#0c1532', '#121e44', '#182856', '#203468', '#2a4278', '#385488', '#4c6c98', '#6888a8'], false);
    speckDev(x, 2, 150, 0, 4, DW, 170, ['#e8ecff', '#a8b8e8', '#fff2c0', '#7f94c8'], 2, 2);
    starsDev(x, 850, 12, 120);
    const RA = rng(61);
    ribbon(x, 380, 102, 640, 42, 20, 0.4, '#54e0c0', 0.17, RA, 70); ribbon(x, 330, 82, 430, 32, 16, 2.1, '#7cf0d0', 0.15, RA, 40); ribbon(x, 600, 122, 580, 46, 18, 4.0, '#8a6ce0', 0.17, RA, 60); ribbon(x, 520, 68, 360, 26, 14, 1.2, '#b090f0', 0.14, RA, 30); ribbon(x, 250, 136, 380, 30, 12, 5.2, '#3ab8a8', 0.12, RA, 24);
    poly(x, [[0, HZ], [0, 214], [48, 190], [104, 206], [176, 168], [236, 196], [298, 176], [360, 204], [420, 190], [470, 210], [510, 196], [560, 210], [610, 186], [668, 208], [724, 164], [780, 196], [836, 178], [898, 204], [960, 184], [960, HZ]], '#1a2348');
    for (const [px, py, w, h] of [[176, 168, 60, 26], [724, 164, 62, 28], [836, 178, 46, 22], [48, 190, 46, 20], [298, 176, 44, 20]]) { poly(x, [[px, py], [px + w * 0.28, py + h * 0.4], [px + w * 0.06, py + h * 0.34], [px - w * 0.18, py + h * 0.4]], '#c8d6e6'); poly(x, [[px, py], [px + w, py + h], [px + w * 0.42, py + h * 0.72], [px + w * 0.14, py + h * 0.5]], '#3c4e7e'); }
    poly(x, [[210, HZ + 8], [262, 128], [292, 176], [322, 152], [372, 226], [400, HZ + 8]], '#26325a');
    poly(x, [[262, 128], [292, 176], [276, 170], [252, 198], [236, 186]], '#3e5284'); poly(x, [[262, 128], [276, 152], [262, 162], [250, 150]], '#c8d4e2');
    poly(x, [[560, HZ + 8], [610, 150], [642, 186], [676, 138], [734, 226], [760, HZ + 8]], '#26325a');
    poly(x, [[676, 138], [734, 226], [700, 208], [676, 190], [654, 200]], '#3e5284'); poly(x, [[676, 138], [692, 160], [678, 172], [664, 158]], '#c8d4e2');
    fogDev(x, 47, 24, HZ - 34, HZ + 6, '#9cb4d8', 0.2, 0, DW);
    gradDither(x, 0, HZ, DW, DH - HZ, ['#47557c', '#3f4d72', '#374568', '#303d5e', '#293654', '#222e4a', '#1c2740'], false);
    const R2 = rng(67);
    for (let i = 0; i < 34; i++) { const sx = R2() * DW, sy = HZ + 10 + R2() * 250, sw = 46 + R2() * 90 + (sy - HZ) * 0.2, sh = 10 + R2() * 12 + (sy - HZ) * 0.03; poly(x, [[sx, sy], [sx + sw, sy - 4], [sx + sw + 8, sy + sh * 0.6], [sx + sw * 0.7, sy + sh], [sx - 4, sy + sh * 0.7]], i % 3 === 0 ? '#3a486c' : i % 3 === 1 ? '#4c5b82' : '#2e3b5c'); x.fillStyle = i % 2 ? '#5a6c94' : '#606f98'; x.fillRect(Math.round(sx + sw * 0.12), Math.round(sy), Math.round(sw * 0.5), 2); }
    speckDev(x, 71, 160, 0, HZ + 8, DW, DH, ['#55648a', '#2c3858', '#465478', '#1e2944'], 3, 2);
    for (let i = 0; i < 9; i++) crack(x, R2, 20 + R2() * (DW - 80), HZ + 26 + R2() * 200, 4 + ((R2() * 5) | 0), '#1c2742');
    for (let i = 0; i < 8; i++) { const sx = R2() * DW, sy = HZ + 24 + R2() * 210, rx = 18 + R2() * 56, ry = 3 + R2() * 6; pad(x, sx, sy, rx, ry, '#586c92'); pad(x, sx - rx * 0.3, sy - 1, rx * 0.62, ry * 0.7, '#748aac'); pad(x, sx + rx * 0.36, sy + 1, rx * 0.5, ry * 0.6, '#6680a2'); pad(x, sx - rx * 0.24, sy - 2, rx * 0.34, ry * 0.36, '#9caec8'); for (let k = 0; k < 9; k++) { x.fillStyle = k % 2 ? '#8ea2c0' : '#aebcd2'; x.fillRect(Math.round(sx + (R2() - 0.5) * rx * 2.6), Math.round(sy + (R2() - 0.5) * ry * 2.6), 2, 2); } }
    for (let i = 0; i < 26; i++) { const gx = R2() * DW, gy = HZ + 20 + R2() * 200; grassTuft(x, gx, gy, 10 + (gy - HZ) * 0.05 + R2() * 6, ['#2a3858', '#3e5072', '#58708c'], R2); }
    const menhir = (mx, baseY, mh, mw, lean, runes) => {
      const le = lean * mh;
      glow(x, mx + le, baseY - mh * 0.58, mh * 0.42, '#7ff0e0', 0.2);
      poly(x, [[mx - mw * 0.56, baseY], [mx - mw * 0.44 + le * 0.3, baseY - mh * 0.78], [mx - mw * 0.2 + le, baseY - mh], [mx + mw * 0.24 + le, baseY - mh * 0.96], [mx + mw * 0.42 + le * 0.3, baseY - mh * 0.74], [mx + mw * 0.58, baseY]], '#232e4c');
      poly(x, [[mx - mw * 0.44 + le * 0.3, baseY - mh * 0.78], [mx - mw * 0.2 + le, baseY - mh], [mx + mw * 0.04 + le, baseY - mh * 0.96], [mx - mw * 0.02 + le * 0.6, baseY - mh * 0.44], [mx - mw * 0.2, baseY - mh * 0.1]], '#33426a');
      poly(x, [[mx - mw * 0.2 + le, baseY - mh], [mx + mw * 0.24 + le, baseY - mh * 0.96], [mx + mw * 0.04 + le, baseY - mh * 0.9], [mx - mw * 0.1 + le * 0.8, baseY - mh * 0.82]], '#546592');
      poly(x, [[mx - mw * 0.44 + le * 0.3, baseY - mh * 0.78], [mx - mw * 0.2 + le, baseY - mh], [mx - mw * 0.16 + le, baseY - mh * 0.86], [mx - mw * 0.36 + le * 0.25, baseY - mh * 0.62]], '#7082ac');
      pad(x, mx + le, baseY - mh * 0.99, mw * 0.3, 5, '#d0dbe8');
      let ry = baseY - mh * 0.72;
      for (const [rx, rw, rh] of runes) {
        x.fillStyle = '#0e2438'; x.fillRect(Math.round(mx + rx - rw * 0.5 - 2 + le * 0.3), Math.round(ry - 2), Math.round(rw + 4), rh + 4); x.fillRect(Math.round(mx + rx - 2 + le * 0.3), Math.round(ry - 2), 6, rh + 4);
        x.fillStyle = '#8ff4e4'; x.fillRect(Math.round(mx + rx + le * 0.3), Math.round(ry), 2, rh); x.fillRect(Math.round(mx + rx - rw * 0.5 + le * 0.3), Math.round(ry + rh * 0.3), Math.round(rw), 2); if (rh > 16) x.fillRect(Math.round(mx + rx - rw * 0.5 + le * 0.3), Math.round(ry + rh * 0.66), Math.round(rw), 2);
        ry += rh + 12;
      }
      pad(x, mx, baseY + 2, mw * 0.9, 8, 'rgba(8,12,28,0.55)');
    };
    menhir(92, 372, 190, 58, 0.05, [[0, 14, 22], [-2, 10, 16], [2, 12, 18]]); menhir(198, 336, 96, 34, -0.05, [[0, 8, 14], [0, 8, 10]]);
    menhir(874, 366, 178, 54, -0.06, [[0, 14, 22], [2, 10, 16], [-2, 12, 18]]); menhir(770, 330, 88, 32, 0.05, [[0, 8, 14], [0, 8, 10]]);
    for (const [cx, by] of [[286, 366], [688, 356]]) { rockDev(x, cx, by, 34, 22, ['#1e2944', '#2c395a', '#465882', '#6a7ca6']); rockDev(x, cx + 4, by - 16, 24, 16, ['#1e2944', '#2c395a', '#465882', '#6a7ca6']); rockDev(x, cx - 2, by - 28, 14, 11, ['#1e2944', '#2c395a', '#465882', '#6a7ca6']); }
    fogDev(x, 51, 26, 300, 420, '#9cb4d8', 0.12, 0, DW);
    for (let i = 0; i < 90; i++) { const sx = R2() * DW, sy = R2() * DH; x.fillStyle = i % 3 ? '#eef4ff' : '#b8c8e4'; x.globalAlpha = 0.5 + R2() * 0.4; x.fillRect(Math.round(sx), Math.round(sy), i % 5 === 0 ? 5 : 3, 1); } x.globalAlpha = 1;
    rockDev(x, 40, 548, 230, 110, ['#141c34', '#222e4e', '#3a4c76', '#5d70a0']); rockDev(x, 130, 546, 120, 54, ['#141c34', '#222e4e', '#3a4c76', '#5d70a0']);
    rockDev(x, 926, 548, 230, 118, ['#141c34', '#222e4e', '#3a4c76', '#5d70a0']); rockDev(x, 830, 546, 116, 50, ['#141c34', '#222e4e', '#3a4c76', '#5d70a0']);
    shadeScene(x, { horizon: HZ, vignette: 0.4, bottom: 0.3, top: 0.14 });
  };
  SCENES.grat.hd = true;

  SCENES.riss = function (x) {
    const HZ = 254;
    gradDither(x, 0, 0, DW, HZ, ['#08061c', '#110a2c', '#1b0f40', '#281458', '#381c72', '#4e248c', '#6a30a2', '#8a3eb0', '#b04eb8', '#d064c0'], false);
    speckDev(x, 4, 70, 0, 4, DW, 150, ['#ff9ce0', '#8ff0ff', '#e8d8ff', '#b48cff'], 2, 2);
    starsDev(x, 860, 12, 130);
    glow(x, 494, 128, 150, '#ff4fc0', 0.26); glow(x, 494, 128, 84, '#ffb0ec', 0.24);
    const rift = [[498, 6], [516, 6], [532, 38], [562, 58], [544, 78], [572, 112], [604, 150], [560, 140], [530, 116], [540, 96], [510, 82], [522, 62], [480, 48], [506, 36], [486, 18]];
    const inner = [[504, 8], [512, 8], [524, 38], [548, 58], [534, 76], [558, 108], [580, 138], [556, 132], [534, 112], [544, 94], [518, 80], [528, 62], [492, 46], [512, 34], [494, 18]];
    const core = [[507, 10], [511, 10], [520, 38], [538, 58], [528, 74], [546, 102], [556, 122], [544, 114], [532, 100], [538, 88], [518, 74], [526, 60], [500, 44], [514, 32], [500, 18]];
    poly(x, rift, '#ff4fc0'); poly(x, inner, '#ffa8ec'); poly(x, core, '#8ff0ff');
    poly(x, [[508, 20], [514, 20], [524, 46], [516, 62], [524, 74], [512, 70], [504, 50], [512, 40]], '#e8ffff');
    const R1 = rng(83);
    for (let i = 0; i < 16; i++) { const rx = 430 + R1() * 190, ry = 20 + R1() * 120, rl = 8 + R1() * 18; pixLine(x, rx, ry, rx + (R1() - 0.5) * 20, ry + rl, 2, i % 3 ? '#ff8fe0' : '#8ff0ff'); }
    for (let i = 0; i < 26; i++) { x.fillStyle = i % 2 ? '#ff9ce0' : '#9cf4ff'; x.fillRect(Math.round(300 + R1() * 440), Math.round(R1() * 190), 2, 2); }
    poly(x, [[0, HZ], [0, 218], [36, 184], [64, 206], [108, 166], [140, 200], [176, 178], [216, 214], [262, 190], [300, 216], [340, 196], [372, 220], [420, 202], [460, 222], [520, 206], [560, 224], [610, 198], [650, 218], [690, 182], [724, 208], [766, 170], [800, 200], [848, 172], [886, 206], [924, 188], [960, 214], [960, HZ]], '#1a1038');
    for (const [px, py, c] of [[108, 166, '#ff8fe0'], [766, 170, '#8ff0ff'], [848, 172, '#ff8fe0'], [690, 182, '#8ff0ff'], [36, 184, '#ff8fe0'], [176, 178, '#8ff0ff']]) { poly(x, [[px, py], [px + 8, py + 16], [px + 2, py + 11]], c === '#ff8fe0' ? '#7a3aa0' : '#3a5a98'); pixLine(x, px + 2, py + 1, px + 2, py - 14, 2, c); }
    fogDev(x, 63, 22, HZ - 26, HZ + 6, '#c060c0', 0.16, 0, DW);
    const island = (cx, cy, w, h, pal) => { glow(x, cx, cy + h * 0.5, w * 0.62, pal[3], 0.22); poly(x, [[cx - w * 0.5, cy], [cx - w * 0.2, cy - h * 0.42], [cx + w * 0.16, cy - h * 0.5], [cx + w * 0.46, cy - h * 0.2], [cx + w * 0.3, cy + h * 0.34], [cx - w * 0.06, cy + h * 0.72], [cx - w * 0.34, cy + h * 0.3]], pal[0]); poly(x, [[cx - w * 0.5, cy], [cx - w * 0.2, cy - h * 0.42], [cx + w * 0.16, cy - h * 0.5], [cx + w * 0.02, cy - h * 0.14], [cx - w * 0.22, cy + h * 0.04]], pal[1]); poly(x, [[cx - w * 0.2, cy - h * 0.42], [cx + w * 0.16, cy - h * 0.5], [cx + w * 0.04, cy - h * 0.36], [cx - w * 0.14, cy - h * 0.3]], pal[2]); poly(x, [[cx - w * 0.06, cy + h * 0.72], [cx + w * 0.3, cy + h * 0.34], [cx + w * 0.1, cy + h * 0.5]], pal[3]); pad(x, cx - w * 0.1, cy - h * 0.42, w * 0.26, 4, pal[2]); };
    island(140, 132, 120, 62, ['#241a4a', '#3a2c6c', '#5a4694', '#8a4ab8']); island(232, 82, 62, 34, ['#241a4a', '#3a2c6c', '#5a4694', '#8a4ab8']);
    island(818, 118, 132, 66, ['#241a4a', '#3a2c6c', '#5a4694', '#8a4ab8']); island(896, 198, 68, 36, ['#241a4a', '#3a2c6c', '#5a4694', '#8a4ab8']);
    for (const [px, py] of [[96, 224], [748, 232], [668, 76], [372, 60]]) { poly(x, [[px, py], [px + 14, py - 8], [px + 30, py - 2], [px + 22, py + 8], [px + 6, py + 7]], '#2e2256'); poly(x, [[px, py], [px + 14, py - 8], [px + 24, py - 5], [px + 10, py - 2]], '#4c3c82'); }
    gradDither(x, 0, HZ, DW, DH - HZ, ['#3c2c60', '#342654', '#2c2048', '#251a3e', '#1e1434', '#180f2a', '#120a20'], false);
    // Niedriger Kraterrand bricht die Horizontlinie auf (dunkle Kante mit magenta Lichtsaum)
    poly(x, [[0, HZ + 8], [0, HZ - 4], [60, HZ - 8], [130, HZ - 2], [210, HZ - 10], [290, HZ - 4], [360, HZ - 12], [430, HZ - 2], [500, HZ - 8], [580, HZ - 2], [660, HZ - 12], [740, HZ - 4], [820, HZ - 10], [900, HZ - 3], [960, HZ - 8], [960, HZ + 8]], '#241646');
    poly(x, [[0, HZ - 4], [60, HZ - 8], [130, HZ - 2], [210, HZ - 10], [290, HZ - 4], [360, HZ - 12], [430, HZ - 2], [500, HZ - 8], [580, HZ - 2], [660, HZ - 12], [740, HZ - 4], [820, HZ - 10], [900, HZ - 3], [960, HZ - 8], [960, HZ - 5], [900, HZ], [820, HZ - 7], [740, HZ - 1], [660, HZ - 9], [580, HZ + 1], [500, HZ - 5], [430, HZ + 1], [360, HZ - 9], [290, HZ - 1], [210, HZ - 7], [130, HZ + 1], [60, HZ - 5], [0, HZ - 1]], '#6a3a94');
    x.save(); x.fillStyle = '#ff5dc8';
    for (const [fx, fy, rx, ry, a] of [[480, HZ + 12, 250, 8, 0.09], [500, HZ + 36, 190, 10, 0.07], [468, HZ + 72, 150, 9, 0.05], [520, HZ + 116, 120, 8, 0.04]]) { x.globalAlpha = a; pad(x, fx, fy, rx, ry, '#ff5dc8'); }
    x.restore();
    const R2 = rng(87);
    for (let i = 0; i < 34; i++) { const sx = R2() * DW, sy = HZ + 8 + R2() * 250, sw = 40 + R2() * 80 + (sy - HZ) * 0.2, sh = 8 + R2() * 10; poly(x, [[sx, sy], [sx + sw, sy - 4], [sx + sw + 6, sy + sh * 0.6], [sx + sw * 0.72, sy + sh], [sx - 4, sy + sh * 0.7]], i % 3 === 0 ? '#33265a' : i % 3 === 1 ? '#2c204e' : '#3e2e68'); x.fillStyle = i % 2 ? '#4c3a7c' : '#584490'; x.fillRect(Math.round(sx + sw * 0.14), Math.round(sy), Math.round(sw * 0.46), 2); }
    speckDev(x, 89, 150, 0, HZ + 8, DW, DH, ['#2a1f4e', '#463574', '#1e1638', '#5a4690'], 3, 2);
    // Glühende Risse: dünner heller Kern mit schmalem Glimmsaum, kantige Segmente
    const crackGlow = (x0, y0, len) => { let px = x0, py = y0; for (let i = 0; i < len; i++) { const nx = px + (R2() - 0.3) * 28, ny = py + 4 + R2() * 9; pixLine(x, px, py, nx, ny, 3, '#5a2a8c'); pixLine(x, px, py, nx, ny, 2, '#c048c0'); pixLine(x, px, py, nx, ny, 1, i % 2 ? '#ff9ce6' : '#9cf4ff'); if (R2() < 0.45) { const bx = px + (nx - px) * 0.5, by = py + (ny - py) * 0.5; pixLine(x, bx, by, bx + (R2() - 0.5) * 20, by + 7 + R2() * 7, 2, '#c048c0'); pixLine(x, bx, by, bx + (R2() - 0.5) * 12, by + 5 + R2() * 5, 1, '#ff9ce6'); } px = nx; py = ny; } };
    crackGlow(120, 330, 5); crackGlow(820, 344, 5); crackGlow(300, 420, 6); crackGlow(620, 436, 6); crackGlow(470, 352, 4); crackGlow(180, 470, 5); crackGlow(760, 478, 5);
    for (let i = 0; i < 26; i++) { const sx = R2() * DW, sy = HZ + 14 + R2() * 240; glow(x, sx, sy, 7, i % 2 ? '#ff8fe0' : '#8ff0ff', 0.5); x.fillStyle = '#fff4ff'; x.fillRect(Math.round(sx) - 1, Math.round(sy) - 1, 3, 3); }
    const colA = ['#241a4e', '#3c2c78', '#6a4eb2', '#8ff0ff'], colB = ['#241a4e', '#44287c', '#7c40b8', '#ff9ce8'], colC = ['#1e1642', '#34246a', '#5a3fa0', '#b48cff'];
    for (const [cx, by, h, w, cols, gc] of [[52, 552, 214, 62, colA, '#8ff0ff'], [112, 548, 146, 44, colB, '#ff8fe0'], [164, 550, 92, 30, colC, '#b48cff'], [14, 550, 108, 38, colB, '#ff8fe0'], [910, 552, 206, 62, colB, '#ff8fe0'], [850, 548, 142, 44, colA, '#8ff0ff'], [800, 550, 88, 30, colC, '#b48cff'], [948, 550, 104, 38, colA, '#8ff0ff'], [252, 540, 60, 20, colA, '#8ff0ff'], [716, 540, 62, 20, colB, '#ff8fe0']]) crystal(x, cx, by, h, w, cols, gc);
    for (const [cx, by, h, w, cols, gc] of [[292, 372, 44, 16, colC, '#b48cff'], [682, 364, 46, 16, colC, '#b48cff'], [216, 346, 30, 12, colA, '#8ff0ff'], [752, 350, 30, 12, colB, '#ff8fe0']]) crystal(x, cx, by, h, w, cols, gc);
    for (let i = 0; i < 30; i++) { const sx = R2() * DW, sy = 160 + R2() * 330; x.fillStyle = i % 2 ? '#ff9ce6' : '#9cf4ff'; x.globalAlpha = 0.6; x.fillRect(Math.round(sx), Math.round(sy), 2, 2); } x.globalAlpha = 1;
    fogDev(x, 67, 20, 380, 520, '#a050c0', 0.14, 0, DW);
    shadeScene(x, { horizon: HZ, vignette: 0.44, bottom: 0.34, top: 0.12 });
  };
  SCENES.riss.hd = true;
  /* Titelbild: Lockley unter dem Blutmond – Kathedrale, Uhrturm, Gassen und Nebel */
  SCENES.title = function (x) {
    const HZ = 372;
    gradDither(x, 0, 0, DW, HZ, ['#06051a', '#0a0824', '#100d30', '#17133e', '#201a4e', '#2b2260', '#382c70', '#48367e', '#5c4088', '#744c90', '#8e5a96', '#aa6c98'], false);
    // Sterne, Milchstraßen-Band und helle Kreuzsterne
    speckDev(x, 11, 240, 0, 4, DW, 250, ['#f4f0ff', '#c8d0ff', '#ffe9a8', '#8fb0e8', '#ffffff'], 2, 2);
    speckDev(x, 12, 150, 0, 252, DW, 344, ['#5a60a8', '#747cc0', '#4a5494'], 2, 2);
    crossStars(x, 113, 18, 18, 238, 5);
    // Nordlicht-Bänder
    const RA = rng(161);
    ribbon(x, 600, 92, 760, 42, 22, 0.6, '#49c8b8', 0.13, RA, 46);
    ribbon(x, 700, 120, 560, 36, 18, 3.4, '#8a6ce0', 0.12, RA, 34);
    ribbon(x, 330, 74, 420, 28, 14, 2.2, '#6a9cf0', 0.1, RA, 22);
    // Riss im Himmel (Mitte oben) mit Splittern und schwebenden Trümmern
    glow(x, 506, 86, 124, '#ff4fc0', 0.2); glow(x, 506, 86, 66, '#ffb0ec', 0.22);
    poly(x, [[478, 16], [512, 10], [528, 36], [554, 50], [540, 66], [566, 94], [588, 124], [556, 116], [530, 98], [542, 80], [514, 70], [526, 54], [490, 46], [504, 34], [470, 24]], '#3a1450');
    poly(x, [[494, 16], [508, 14], [518, 36], [542, 50], [528, 66], [550, 92], [574, 122], [544, 114], [520, 96], [530, 80], [504, 70], [514, 54], [482, 44], [500, 34], [486, 22]], '#ff4fc0');
    poly(x, [[498, 18], [506, 16], [514, 36], [534, 50], [522, 64], [542, 88], [558, 112], [540, 106], [524, 92], [534, 76], [510, 66], [520, 52], [490, 44], [506, 34], [492, 22]], '#ffa8ec');
    poly(x, [[500, 20], [504, 18], [512, 38], [526, 50], [518, 62], [534, 84], [542, 100], [534, 94], [524, 84], [530, 72], [512, 62], [520, 50], [496, 42], [508, 32], [496, 22]], '#8ff0ff');
    poly(x, [[500, 28], [504, 26], [511, 42], [506, 52], [512, 62], [504, 58], [498, 46], [504, 38]], '#eaffff');
    const R1 = rng(163);
    for (let i = 0; i < 18; i++) { const rx = 438 + R1() * 150, ry = 22 + R1() * 100, rl = 6 + R1() * 14; pixLine(x, rx, ry, rx + (R1() - 0.5) * 16, ry + rl, 2, i % 3 ? '#ff8fe0' : '#8ff0ff'); }
    for (let i = 0; i < 22; i++) { x.fillStyle = i % 2 ? '#ff9ce0' : '#9cf4ff'; x.fillRect(Math.round(360 + R1() * 300), Math.round(18 + R1() * 150), 2, 2); }
    for (const [px, py, pw] of [[432, 118, 22], [600, 74, 18], [460, 50, 14], [576, 140, 16]]) { poly(x, [[px, py], [px + pw * 0.5, py - 6], [px + pw, py - 2], [px + pw * 0.72, py + 7], [px + pw * 0.2, py + 6]], '#241a4c'); poly(x, [[px, py], [px + pw * 0.5, py - 6], [px + pw * 0.8, py - 4], [px + pw * 0.34, py - 1]], '#4a3a86'); poly(x, [[px + pw * 0.2, py + 6], [px + pw * 0.72, py + 7], [px + pw * 0.5, py + 3]], '#8a4ab8'); }
    // Großer Mond mit Hof und Kratern
    glow(x, 728, 158, 150, '#c8b8f0', 0.18); glow(x, 728, 158, 96, '#f6e2b4', 0.22);
    pad(x, 728, 158, 56, 56, '#d8c8a4'); pad(x, 722, 152, 52, 52, '#f2e2b8'); pad(x, 718, 146, 46, 44, '#fbf0cf'); pad(x, 714, 140, 36, 34, '#fff8e2');
    pad(x, 700, 136, 10, 9, '#e6d2a4'); pad(x, 700, 136, 7, 6, '#f4e4bc'); pad(x, 736, 166, 12, 10, '#e2cea0'); pad(x, 737, 166, 8, 7, '#eeddb2'); pad(x, 714, 180, 7, 6, '#e4d0a2'); pad(x, 746, 136, 7, 6, '#e8d6ac'); pad(x, 684, 162, 5, 5, '#e8d6ac'); pad(x, 726, 148, 5, 4, '#f2e2b8'); pad(x, 760, 172, 4, 4, '#e8d6ac');
    // Wolkenbänder vor Mond und Himmel
    cloudDev(x, 690, 198, 170, 0.2, ['#221c4a', '#34295e', '#51407c', '#a890b8']);
    cloudDev(x, 878, 98, 120, 0.17, ['#1e1844', '#2e2656', '#483a70', '#b898bc']);
    cloudDev(x, 520, 206, 180, 0.16, ['#2a2254', '#3e3070', '#5c4886', '#c098b0']);
    cloudDev(x, 300, 150, 200, 0.16, ['#1c1640', '#2c2454', '#44366c', '#9c84b0']);
    cloudDev(x, 128, 240, 190, 0.14, ['#342a60', '#4a3a7c', '#6a5492', '#c89ab0']);
    cloudDev(x, 880, 250, 170, 0.14, ['#342a60', '#4a3a7c', '#6a5492', '#c89ab0']);
    // Ferne Gebirgskette mit Mondlichtkanten
    const MB = '#1b1840', ML = '#3b3470', MS = '#8a86c0';
    poly(x, [[0, HZ], [0, 292], [54, 268], [112, 236], [158, 258], [220, 214], [268, 242], [318, 226], [372, 262], [420, 288], [470, 270], [524, 292], [580, 262], [640, 286], [700, 246], [756, 276], [820, 226], [872, 262], [916, 244], [960, 268], [960, HZ]], MB);
    for (const [px, py, w] of [[112, 236, 46], [220, 214, 50], [580, 262, 44], [700, 246, 54], [820, 226, 52], [916, 244, 44], [54, 268, 40]]) poly(x, [[px, py], [px + w, py + 22], [px + w * 0.6, py + 20], [px + w * 0.24, py + 10]], ML);
    for (const [px, py, w] of [[220, 214, 50], [820, 226, 52], [700, 246, 54], [112, 236, 46], [916, 244, 44]]) poly(x, [[px, py], [px + w * 0.2, py + 5], [px + w * 0.34, py + 9], [px + w * 0.2, py + 14], [px + w * 0.06, py + 8]], MS);
    fogDev(x, 171, 26, HZ - 40, HZ + 4, '#b488aa', 0.16, 0, DW);
    // Mittlere Waldkette
    poly(x, [[0, HZ], [0, 330], [70, 318], [150, 330], [250, 314], [340, 328], [430, 320], [520, 332], [620, 318], [710, 330], [800, 316], [880, 328], [960, 318], [960, HZ]], '#131c3c');
    const RT = rng(173);
    for (let i = 0; i < 42; i++) { const tx = 8 + i * 23 + RT() * 8, ty = 322 + RT() * 12, th = 20 + RT() * 20; treeConifer(x, tx, ty + 8, th, th * 0.62, ['#0e1a34', '#14243e', '#1e3450', '#0c162c'], null); }
    // Wiesenboden vor dem Dorf
    gradDither(x, 0, HZ, DW, DH - HZ, ['#1c3444', '#18303f', '#142a3a', '#102434', '#0d1e2e', '#0a1828', '#081320'], false);
    // Baumreihen am Horizont (Lücken für Dorf, Pfad und Wächterstein)
    for (let i = 0; i < 30; i++) { const tx = 6 + i * 16.5 + RT() * 6; if (tx > 418 && tx < 706) continue; if (tx > 796 && tx < 904) continue; const th = 24 + RT() * 16; treeConifer(x, tx, HZ + 14 + RT() * 6, th, th * 0.6, ['#0c1a30', '#12223a', '#1c3048', '#0a1428'], null); }
    for (let i = 0; i < 18; i++) { const tx = 14 + i * 28 + RT() * 10; if (tx > 400 && tx < 720) continue; if (tx > 790 && tx < 912) continue; const th = 30 + RT() * 20;     treeConifer(x, tx, HZ + 28 + RT() * 10, th, th * 0.62, ['#122438', '#1c344a', '#2c4a60', '#0e1a2c'], null); }
    // Grasstruktur der Wiese
    const R2 = rng(175);
    for (let i = 0; i < 200; i++) { const gy = HZ + 6 + R2() * 96, gx = R2() * DW, k = 0.4 + (gy - HZ) / 120; pixLine(x, gx, gy, gx + (R2() - 0.5) * 7, gy - 4 - k * 6, Math.max(1, Math.round(k * 2)), ['#1e3a44', '#264850', '#16303c'][i % 3]); }
    // Dorf Nebelhain mit warmen Fenstern
    glow(x, 566, 392, 130, '#ffb45c', 0.16);
    const NIGHT = ['#221c3c', '#141026', '#181430', '#4a3a78', '#ffd45e', '#fff2b0'];
    const NIGHT2 = ['#2a2244', '#16122a', '#1a1534', '#54407e', '#ffcf58', '#fff0a8'];
    smokeDev(x, houseDev(x, 448, 404, 52, 26, 17, NIGHT, [[0.2, 4, 8, 7], [0.66, 4, 8, 7]]), 'rgba(150,140,190,0.24)', 6);
    houseDev(x, 506, 408, 44, 22, 15, NIGHT2, [[0.22, 3, 7, 7]]);
    smokeDev(x, houseDev(x, 558, 403, 58, 30, 19, NIGHT, [[0.17, 5, 9, 8], [0.66, 5, 9, 8]]), 'rgba(150,140,190,0.22)', 7);
    houseDev(x, 626, 407, 42, 22, 14, NIGHT2, [[0.24, 3, 7, 6], [0.62, 3, 6, 6]]);
    // Kapellenturm mit Spitzdach
    houseDev(x, 678, 404, 30, 46, 30, NIGHT, [[0.34, 6, 6, 12]]);
    x.fillStyle = '#181430'; x.fillRect(Math.round(678 + 11), Math.round(404 - 46 - 30 - 12), 4, 12);
    x.fillStyle = '#8a7ac0'; x.fillRect(Math.round(678 + 15), Math.round(404 - 46 - 30 - 8), 4, 2); x.fillRect(Math.round(678 + 21), Math.round(404 - 46 - 30 - 6), 4, 2);
    // Zaun vor dem Dorf
    for (let fx = 438; fx < 712; fx += 12) { x.fillStyle = '#141226'; x.fillRect(fx, 405, 3, 9); x.fillStyle = '#3c3266'; x.fillRect(fx, 405, 3, 2); }
    x.fillStyle = '#1e1a3a'; x.fillRect(438, 408, 274, 2);
    // Bäume am Dorfrand
    miniTreeDev(x, 420, 410, 46, 40, ['#0e1c34', '#182c44', '#2a465c'], '#121a30'); miniTreeDev(x, 722, 412, 52, 44, ['#0e1c34', '#182c44', '#2a465c'], '#121a30'); miniTreeDev(x, 376, 404, 36, 32, ['#0c1a30', '#15283e', '#243e54'], '#121a30');
    bushDev(x, 744, 416, 46, 24, ['#0e1c34', '#162a42', '#243e56', '#3a5c78']);
    // Pfad vom Dorf in den Vordergrund
    poly(x, [[548, 414], [568, 414], [536, 434], [486, 452], [420, 468], [330, 486], [372, 492], [446, 474], [516, 456], [562, 438], [586, 418]], '#22364a');
    for (let i = 0; i < 12; i++) { const t = i / 12; x.fillStyle = '#3a556a'; x.fillRect(Math.round(560 - t * 210 + (i % 2) * 14), Math.round(420 + t * 62), 10, 2); }
    // Wächterstein: geborstener Monolith mit leuchtendem Riss
    { const mx = 852, by = 408, tw = 62;
      glow(x, mx, by - 72, 64, '#4fd8d0', 0.18);
      poly(x, [[mx - tw * 0.55, by], [mx - tw * 0.46, by - 76], [mx - tw * 0.3, by - 116], [mx - tw * 0.02, by - 96], [mx + tw * 0.06, by - 70], [mx + tw * 0.2, by - 78], [mx + tw * 0.34, by - 128], [mx + tw * 0.52, by - 88], [mx + tw * 0.6, by]], '#141a32');
      poly(x, [[mx - tw * 0.46, by - 76], [mx - tw * 0.3, by - 116], [mx - tw * 0.02, by - 96], [mx - tw * 0.08, by - 52], [mx - tw * 0.24, by - 20], [mx - tw * 0.4, by - 40]], '#26325a');
      poly(x, [[mx - tw * 0.46, by - 76], [mx - tw * 0.3, by - 116], [mx - tw * 0.16, by - 102], [mx - tw * 0.28, by - 70], [mx - tw * 0.38, by - 56]], '#465a92');
      poly(x, [[mx + tw * 0.06, by - 70], [mx + tw * 0.2, by - 78], [mx + tw * 0.34, by - 128], [mx + tw * 0.52, by - 88], [mx + tw * 0.6, by], [mx + tw * 0.1, by]], '#1c2546');
      poly(x, [[mx + tw * 0.34, by - 128], [mx + tw * 0.52, by - 88], [mx + tw * 0.36, by - 78], [mx + tw * 0.26, by - 100]], '#3f5288');
      poly(x, [[mx - tw * 0.06, by - 102], [mx + tw * 0.02, by - 78], [mx - tw * 0.04, by - 44], [mx + tw * 0.04, by - 16], [mx + tw * 0.12, by], [mx - tw * 0.02, by], [mx - tw * 0.12, by - 30], [mx - tw * 0.1, by - 70]], '#0a0c1c');
      pixLine(x, mx - tw * 0.02, by - 98, mx - tw * 0.04, by - 66, 3, '#49d8c8'); pixLine(x, mx - tw * 0.04, by - 66, mx + tw * 0.04, by - 44, 3, '#7ff0e0'); pixLine(x, mx + tw * 0.04, by - 44, mx - tw * 0.02, by - 22, 2, '#b8fff4'); pixLine(x, mx - tw * 0.02, by - 22, mx + tw * 0.08, by - 6, 2, '#7ff0e0');
      for (const [fx, fy, fs] of [[mx - 18, by - 134, 10], [mx + 30, by - 148, 8], [mx + 6, by - 158, 6], [mx + 44, by - 110, 7]]) { poly(x, [[fx, fy], [fx + fs, fy - fs * 0.6], [fx + fs * 1.5, fy], [fx + fs * 0.9, fy + fs * 0.8], [fx + fs * 0.1, fy + fs * 0.6]], '#1a2244'); poly(x, [[fx, fy], [fx + fs, fy - fs * 0.6], [fx + fs * 1.2, fy - fs * 0.2], [fx + fs * 0.4, fy + fs * 0.1]], '#3a4c86'); glow(x, fx + fs * 0.7, fy + fs * 1.1, fs * 1.4, '#7ff0e0', 0.22); }
      pad(x, mx, by + 2, tw * 0.9, 9, '#0c1424'); pad(x, mx - 4, by, tw * 0.7, 5, '#1c2a44');
    }
    // Vordergrund-Hügel mit Rahmenbäumen und Gräsern
    const crest = [[0, 462], [90, 450], [200, 462], [320, 450], [450, 460], [590, 448], [700, 460], [820, 450], [910, 458], [960, 450]];
    poly(x, [[0, DH], ...crest, [960, DH]], '#0a1424');
    for (let i = 0; i < crest.length - 1; i++) pixLine(x, crest[i][0], crest[i][1] + 1, crest[i + 1][0], crest[i + 1][1] + 1, 3, '#17293e');
    treeDead(x, rng(183), 52, 540, 250, 0.16, 17, '#070e1c', '#12203a');
    treeDead(x, rng(181), 924, 530, 300, -0.14, 20, '#070e1c', '#12203a');
    const R3 = rng(185);
    for (const [cx, cw] of [[0, 260], [700, 260]]) for (let i = 0; i < 14; i++) { const gx = cx + R3() * cw, gy = DH - 4 - R3() * 46; grassTuft(x, gx, gy, 26 + R3() * 18, ['#0e1e30', '#16293c', '#223a4c', '#33546a'], R3); }
    for (let i = 0; i < 18; i++) { const gx = 240 + R3() * 480, gy = 500 + R3() * 38; grassTuft(x, gx, gy, 18 + R3() * 12, ['#0e1e30', '#16293c', '#223a4c'], R3); }
    bushDev(x, 300, 486, 120, 60, ['#0a1828', '#122436', '#1e364a', '#3a5a70']); bushDev(x, 660, 492, 130, 64, ['#0a1828', '#122436', '#1e364a', '#3a5a70']);
    for (const [fx, fy, c] of [[250, 520, '#c8c0e8'], [640, 524, '#c8c0e8'], [70, 528, '#a8b4e0'], [880, 524, '#a8b4e0']]) flowerDev(x, fx, fy, c, '#fff6e0', 4);
    // Nebelschwaden und Lichter
    fogDev(x, 191, 24, 392, 440, '#9a86c8', 0.1, 0, DW);
    fogDev(x, 193, 18, 452, 522, '#6a78b8', 0.09, 0, DW);
    for (let i = 0; i < 26; i++) { const gx = 20 + R3() * (DW - 40), gy = 396 + R3() * 130, warm = i % 3 === 0; glow(x, gx, gy, warm ? 10 : 7, warm ? '#ffd98a' : '#8ff0dc', warm ? 0.5 : 0.42); x.fillStyle = warm ? '#fff2c0' : '#d8fff6'; x.fillRect(Math.round(gx) - 1, Math.round(gy) - 1, 2, 2); }
    shadeScene(x, { horizon: HZ, vignette: 0.4, bottom: 0.38, top: 0.22 });
  };
  SCENES.title.hd = true;

  /* Abspann: Sonnenaufgang über Lockley – das Band hält, die Stadt liegt im warmen Licht */
  SCENES.ending = function (x) {
    const HZ = 318;
    gradDither(x, 0, 0, DW, HZ, ['#161640', '#1e1c50', '#2a2462', '#3a2c76', '#4e3488', '#683e94', '#84489a', '#a2549a', '#c06294', '#da7488', '#ee8c7e', '#f8a878', '#ffc488', '#ffdfa0'], false);
    speckDev(x, 201, 60, 0, 4, DW, 90, ['#fff2e0', '#ffd0c0', '#c8c8ff', '#ffffff'], 2, 2);
    crossStars(x, 203, 7, 16, 78, 0);
    // Das Nebelband: Lichtband über dem Himmel
    const RB = rng(211);
    ribbon(x, 400, 62, 620, 28, 18, 0.8, '#8ff0dc', 0.11, RB, 20);
    ribbon(x, 540, 50, 540, 24, 15, 2.6, '#ffd98a', 0.12, RB, 22);
    // Sonne am rechten Drittel mit Hof und Strahlen
    glow(x, 770, 236, 200, '#ffd8a0', 0.24); glow(x, 770, 236, 126, '#fff0c0', 0.28);
    pad(x, 770, 236, 57, 57, '#ffcf88'); pad(x, 770, 234, 50, 50, '#ffe0a0'); pad(x, 768, 232, 41, 41, '#fff0bc'); pad(x, 766, 230, 30, 30, '#fffbe4');
    x.save();
    for (const [x1, x2, a] of [[470, 545, 0.08], [600, 710, 0.1], [820, 935, 0.09], [735, 764, 0.05], [370, 420, 0.05]]) { x.globalAlpha = a; poly(x, [[764, 234], [776, 234], [x2, HZ + 10], [x1, HZ + 10]], '#fff2c0'); }
    x.restore();
    // Morgenwolken
    cloudDev(x, 250, 128, 200, 0.2, ['#5a3c80', '#8a5092', '#c46a90', '#ffd098']);
    cloudDev(x, 520, 96, 170, 0.18, ['#4a3278', '#7a4a8e', '#b86690', '#ffe0a8']);
    cloudDev(x, 908, 150, 150, 0.18, ['#5a3c80', '#8a5092', '#c46a90', '#ffd098']);
    cloudDev(x, 612, 190, 180, 0.14, ['#6a4080', '#9c5690', '#d67c8c', '#ffe4b0']);
    cloudDev(x, 110, 206, 180, 0.14, ['#6a4080', '#9c5690', '#d67c8c', '#ffe4b0']);
    cloudDev(x, 430, 230, 150, 0.1, ['#7a4884', '#b0628e', '#e88a84', '#ffe8b8']);
    // Vögel
    for (const [bx, by, bs] of [[300, 160, 7], [330, 146, 6], [352, 166, 5], [580, 150, 6], [604, 138, 5], [880, 100, 6], [904, 112, 5]]) { pixLine(x, bx - bs, by - 2, bx, by, 2, '#2a1c44'); pixLine(x, bx, by, bx + bs, by - 2, 2, '#2a1c44'); }
    // Ferne Gebirgskette mit Sonnenkanten
    poly(x, [[0, HZ], [0, 260], [60, 240], [120, 212], [176, 236], [240, 196], [286, 224], [340, 250], [392, 232], [444, 258], [500, 240], [556, 262], [612, 236], [664, 258], [716, 232], [768, 254], [826, 222], [876, 250], [922, 234], [960, 256], [960, HZ]], '#3c3268');
    for (const [px, py, w] of [[120, 212, 50], [240, 196, 54], [612, 236, 46], [826, 222, 52], [922, 234, 46], [444, 258, 40]]) poly(x, [[px, py], [px + w, py + 20], [px + w * 0.62, py + 18], [px + w * 0.24, py + 10]], '#6a5090');
    for (const [px, py, w] of [[240, 196, 54], [826, 222, 52], [120, 212, 50], [612, 236, 46], [922, 234, 46], [716, 232, 52]]) poly(x, [[px, py], [px + w * 0.5, py + 10], [px + w, py + 22], [px + w * 0.7, py + 16], [px + w * 0.34, py + 12]], '#f0a488');
    for (const [px, py, w] of [[240, 196, 54], [826, 222, 52], [120, 212, 50]]) poly(x, [[px, py], [px + w * 0.16, py + 4], [px + w * 0.28, py + 8], [px + w * 0.16, py + 11], [px + w * 0.05, py + 6]], '#ffe0b8');
    fogDev(x, 215, 28, HZ - 36, HZ + 4, '#ffd0a0', 0.22, 0, DW);
    // Mittlere Hügel mit Nadelwald
    poly(x, [[0, HZ], [0, 286], [80, 274], [170, 286], [270, 270], [360, 284], [470, 272], [560, 286], [660, 270], [750, 284], [840, 268], [920, 282], [960, 274], [960, HZ]], '#33386a');
    const R1 = rng(217);
    for (let i = 0; i < 34; i++) { const tx = 6 + i * 29 + R1() * 10, ty = 284 + R1() * 14, th = 20 + R1() * 18; treeConifer(x, tx, ty + 8, th, th * 0.62, ['#1e3450', '#284458', '#3c5e68', '#16283c'], null); }
    // Talboden: Wiesen im Morgenlicht
    gradDither(x, 0, HZ, DW, DH - HZ, ['#6a8a62', '#5c7e5a', '#507254', '#46664e', '#3c5a48', '#334e42', '#2c443c', '#253a36'], false);
    glow(x, 770, HZ + 24, 190, '#ffe2a0', 0.2); glow(x, 770, HZ + 74, 130, '#ffd890', 0.13);
    // Grasstruktur der Wiese
    const R2 = rng(219);
    for (let i = 0; i < 260; i++) { const gy = HZ + 6 + R2() * 150, gx = R2() * DW, k = 0.35 + (gy - HZ) / 200; pixLine(x, gx, gy, gx + (R2() - 0.5) * 8 * k, gy - 4 - k * 7, Math.max(1, Math.round(k * 2)), ['#3f624e', '#53785a', '#6a9266', '#2e4c42'][(R2() * 4) | 0]); }
    // Fluss von der Dorfseite zur Sonne (goldene Spiegelung)
    const riverPts = [[600, HZ], [612, 334], [634, 358], [652, 386], [648, 416], [668, 452], [716, 492], [768, 548]], riverW = [5, 8, 12, 17, 24, 34, 48, 64];
    for (let i = 0; i < riverPts.length - 1; i++) { const [ax, ay] = riverPts[i], [bx, by] = riverPts[i + 1], aw = riverW[i], bw = riverW[i + 1]; poly(x, [[ax - aw, ay], [ax + aw, ay], [bx + bw, by], [bx - bw, by]], '#3e5e86'); poly(x, [[ax - aw, ay], [ax - aw * 0.72, ay], [bx - bw * 0.72, by], [bx - bw, by]], '#2c4a60'); poly(x, [[ax + aw * 0.72, ay], [ax + aw, ay], [bx + bw, by], [bx + bw * 0.72, by]], '#2c4a60'); }
    const RR = rng(221);
    for (let i = 0; i < 54; i++) { const t = RR(), fi = Math.min(riverPts.length - 2, Math.floor(t * (riverPts.length - 1))), ft = t * (riverPts.length - 1) - fi, [ax, ay] = riverPts[fi], [bx, by] = riverPts[fi + 1], aw = riverW[fi], bw = riverW[fi + 1], cxr = ax + (bx - ax) * ft, cyr = ay + (by - ay) * ft, wr = (aw + (bw - aw) * ft) * 0.72, len = 4 + wr * 0.5 * RR(), ox = (RR() - 0.5) * wr * 1.4; x.fillStyle = ['#ffd088', '#ffe8b0', '#ff9e88', '#c8e0e8'][i % 4]; x.fillRect(Math.round(cxr + ox - len / 2), Math.round(cyr - 1 + RR() * 3), Math.round(len), 2); }
    // Dorf Nebelhain im Morgenlicht
    const MORN = ['#4a3a60', '#2e2444', '#33284e', '#8a5a80', '#ffe08a', '#fff6c8'];
    const MORN2 = ['#54406a', '#34284c', '#3a2c56', '#96648a', '#ffd980', '#fff4c0'];
    smokeDev(x, houseDev(x, 82, 358, 48, 24, 17, MORN, [[0.14, 4, 9, 8], [0.62, 4, 9, 8]]), 'rgba(255,220,200,0.3)', 6);
    houseDev(x, 144, 362, 40, 21, 14, MORN2, [[0.22, 3, 8, 7]]);
    smokeDev(x, houseDev(x, 190, 355, 56, 28, 19, MORN, [[0.14, 5, 10, 9], [0.63, 5, 10, 9]]), 'rgba(255,220,200,0.28)', 7);
    houseDev(x, 254, 360, 38, 20, 13, MORN2, [[0.25, 3, 8, 7]]);
    glow(x, 176, 350, 110, '#ffc878', 0.15);
    // Zaun
    for (let fx = 74; fx < 300; fx += 12) { x.fillStyle = '#33284c'; x.fillRect(fx, 359, 3, 9); x.fillStyle = '#8a6488'; x.fillRect(fx, 359, 3, 2); }
    x.fillStyle = '#3a2c50'; x.fillRect(74, 363, 226, 2);
    // Wächterstein (geheilt): steht ruhig am Dorfrand, das Band glimmt sanft
    { const mx = 336, by = 358;
      glow(x, mx, by - 48, 50, '#8ff0dc', 0.3);
      poly(x, [[mx - 20, by], [mx - 17, by - 46], [mx - 9, by - 78], [mx + 8, by - 76], [mx + 16, by - 44], [mx + 21, by]], '#3a3662');
      poly(x, [[mx - 17, by - 46], [mx - 9, by - 78], [mx + 1, by - 74], [mx - 2, by - 30], [mx - 11, by - 9]], '#5a568e');
      poly(x, [[mx - 9, by - 78], [mx + 8, by - 76], [mx + 3, by - 64], [mx - 5, by - 66]], '#ffd9a0');
      x.fillStyle = '#8ff0dc'; x.fillRect(mx - 1, by - 60, 2, 23); x.fillRect(mx - 7, by - 50, 14, 2); x.fillStyle = '#e0fff8'; x.fillRect(mx - 1, by - 55, 2, 9);
      pad(x, mx, by + 2, 32, 6, '#2e3a44');
    }
    miniTreeDev(x, 54, 366, 46, 40, ['#263c46', '#38564e', '#5c7a5a'], '#2e2838'); miniTreeDev(x, 380, 362, 50, 42, ['#263c46', '#38564e', '#5c7a5a'], '#2e2838'); miniTreeDev(x, 508, 342, 40, 34, ['#22384a', '#34524e', '#58745c'], '#2e2838');
    // Blumen und Gräser im Mittelfeld (nicht im Fluss, hinter den Rahmenbäumen)
    const inRiver = (px, py) => { for (let i = 0; i < riverPts.length - 1; i++) { const [ax, ay] = riverPts[i], [bx, by] = riverPts[i + 1]; if (py >= ay && py <= by) { const t = (py - ay) / (by - ay), c = ax + (bx - ax) * t, w = riverW[i] + (riverW[i + 1] - riverW[i]) * t; return Math.abs(px - c) < w + 7; } } return false; };
    const R4 = rng(236);
    for (let i = 0; i < 80; i++) { const gy = 334 + R4() * 136, gx = 30 + R4() * (DW - 60); if (inRiver(gx, gy)) continue; flowerDev(x, gx, gy, ['#ffe08a', '#ffc0d0', '#b8d4f0', '#fff6e0', '#ff9e88'][i % 5], '#fff6d8', 2.4 + (gy - 330) * 0.012); }
    for (let i = 0; i < 56; i++) { const gy = 334 + R4() * 130, gx = 16 + R4() * (DW - 32); if (inRiver(gx, gy)) continue; const k = 0.5 + (gy - 330) / 190; grassTuft(x, gx, gy, 10 + k * 10, ['#3a604e', '#4c7658', '#5e8c64', '#2f5044'], R4); }
    // Große Rahmenbäume links und rechts
    const bigTree = (tx, baseY, th, tw, bark, pal, seed) => {
      poly(x, [[tx - tw * 0.1, baseY], [tx - tw * 0.06, baseY - th * 0.55], [tx + tw * 0.06, baseY - th * 0.55], [tx + tw * 0.12, baseY]], bark[0]);
      poly(x, [[tx - tw * 0.06, baseY - th * 0.55], [tx - tw * 0.02, baseY - th * 0.55], [tx - tw * 0.02, baseY], [tx - tw * 0.07, baseY]], bark[1]);
      poly(x, [[tx - tw * 0.2, baseY], [tx - tw * 0.06, baseY - th * 0.1], [tx - tw * 0.04, baseY]], bark[0]); poly(x, [[tx + tw * 0.24, baseY], [tx + tw * 0.07, baseY - th * 0.12], [tx + tw * 0.05, baseY]], bark[0]);
      pixLine(x, tx, baseY - th * 0.55, tx - tw * 0.3, baseY - th * 0.72, Math.max(4, Math.round(tw * 0.08)), bark[0]); pixLine(x, tx, baseY - th * 0.5, tx + tw * 0.32, baseY - th * 0.7, Math.max(4, Math.round(tw * 0.08)), bark[0]);
      const R = rng(seed), cy = baseY - th * 0.78, cr = tw * 0.5;
      for (let i = 0; i < 18; i++) { const a = R() * 6.3, d = Math.sqrt(R()); pad(x, tx + Math.cos(a) * cr * 1.05 * d, cy + Math.sin(a) * cr * 0.74 * d, cr * (0.26 + R() * 0.22), cr * (0.2 + R() * 0.18), pal[0]); }
      for (let i = 0; i < 13; i++) { const a = R() * 6.3, d = Math.sqrt(R()); pad(x, tx - cr * 0.05 + Math.cos(a) * cr * 0.82 * d, cy - cr * 0.12 + Math.sin(a) * cr * 0.58 * d, cr * (0.18 + R() * 0.16), cr * (0.14 + R() * 0.12), i % 3 ? pal[1] : pal[2]); }
      for (let i = 0; i < 9; i++) pad(x, tx - cr * 0.1 + (R() - 0.5) * cr * 1.2, cy - cr * (0.28 + R() * 0.28), cr * (0.08 + R() * 0.1), cr * (0.06 + R() * 0.07), pal[2]);
      for (let i = 0; i < 6; i++) pad(x, tx - cr * 0.14 + (R() - 0.5) * cr * 1.0, cy - cr * (0.4 + R() * 0.22), cr * 0.05, cr * 0.045, pal[3]);
      for (let i = 0; i < 10; i++) pad(x, tx + (R() - 0.3) * cr * 1.6, cy + cr * (0.3 + R() * 0.4), cr * 0.1, cr * 0.08, pal[0]);
    };
    bigTree(934, 544, 326, 196, ['#2a2a48', '#3e4066'], ['#1e3a44', '#2b5248', '#42705a', '#a8b47c'], 231);
    bigTree(44, 546, 264, 168, ['#2a2a48', '#3e4066'], ['#1e3a44', '#2b5248', '#42705a', '#a8b47c'], 233);
    // Vordergrundwiese: Gräser, Blumen, Büsche, Schmetterlinge und Lichtfunken
    bushDev(x, 258, 514, 150, 72, ['#2b5146', '#3a6a52', '#4f8460', '#9ab878']); bushDev(x, 636, 520, 160, 76, ['#2b5146', '#3a6a52', '#4f8460', '#9ab878']);
    const R3 = rng(235);
    for (let i = 0; i < 40; i++) { const gy = 468 + R3() * 70, gx = 150 + R3() * 660; if (inRiver(gx, gy)) continue; grassTuft(x, gx, gy, 16 + R3() * 12, ['#22403c', '#2f5848', '#44705a', '#5e8a62'], R3); }
    for (let i = 0; i < 26; i++) { const gy = 470 + R3() * 66, gx = 150 + R3() * 660; if (inRiver(gx, gy)) continue; flowerDev(x, gx, gy, ['#ffe08a', '#ffc0d0', '#b8d4f0', '#fff6e0', '#ff9e88'][i % 5], '#fff6d8', 3 + (gy - 460) * 0.02); }
    for (const [cx, cw] of [[60, 180], [740, 170]]) for (let i = 0; i < 10; i++) { const gx = cx + R3() * cw, gy = DH - 4 - R3() * 30; if (inRiver(gx, gy)) continue; grassTuft(x, gx, gy, 24 + R3() * 14, ['#1a343a', '#264844', '#365e50', '#4c7860'], R3); }
    for (const [bx, by, c1, c2] of [[360, 470, '#ffe08a', '#ff9e88'], [432, 492, '#ffc0d0', '#ffe08a'], [540, 464, '#b8d4f0', '#ffffff'], [608, 486, '#ffe08a', '#ffffff']]) { pad(x, bx - 5, by - 1, 5, 4, c1); pad(x, bx + 5, by - 1, 5, 4, c2); x.fillStyle = '#3a2c44'; x.fillRect(bx - 1, by - 2, 2, 5); }
    for (let i = 0; i < 18; i++) { const gx = 40 + R3() * (DW - 80), gy = 400 + R3() * 130; glow(x, gx, gy, 8, '#ffe6a8', 0.45); x.fillStyle = '#fff8d8'; x.fillRect(Math.round(gx) - 1, Math.round(gy) - 1, 2, 2); }
    fogDev(x, 237, 18, 420, 500, '#ffe2b8', 0.12, 0, DW);
    shadeScene(x, { horizon: HZ, vignette: 0.3, bottom: 0.22, top: 0.1 });
  };
  SCENES.ending.hd = true;

  /* 0.19.0: Acht eigene Kampfhintergruende fuer die Wegweiser-Minibosse (Code gezeichnet, HD-Geraetepixel). */
  SCENES.mb_nebelhain = function (x) {
    const HZ = 300;
    gradDither(x, 0, 0, DW, HZ, ['#070b14', '#0c1420', '#121e2c', '#1a2a38', '#243a44', '#35524c'], false);
    starsDev(x, 812, 10, 120); glow(x, 720, 96, 120, '#cfd8e8', 0.16);
    pad(x, 720, 96, 34, 34, '#dbe2ec'); pad(x, 714, 90, 28, 28, '#eef2f8'); pad(x, 726, 104, 8, 7, '#cfd8e6');
    cloudDev(x, 520, 150, 200, 0.18, ['#16222e', '#223442', '#344c58', '#8fa0a8']);
    cloudDev(x, 840, 170, 170, 0.16, ['#16222e', '#223442', '#344c58', '#8fa0a8']);
    poly(x, [[60, HZ], [60, 190], [120, 150], [180, 190], [180, HZ]], '#0d1822');
    poly(x, [[96, HZ], [96, 214], [124, 190], [152, 214], [152, HZ]], '#132430');
    glow(x, 124, 232, 26, '#ffd98a', 0.28); pad(x, 124, 232, 8, 16, '#ffd98a'); pad(x, 124, 232, 3, 12, '#fff2c0');
    poly(x, [[780, HZ], [780, 200], [840, 166], [900, 200], [900, HZ]], '#0b141e');
    glow(x, 840, 236, 22, '#8fd8e8', 0.24); pad(x, 840, 236, 7, 14, '#8fd8e8');
    for (const [tx, h, w] of [[200, 80, 46], [270, 62, 38], [340, 72, 42], [420, 54, 34], [500, 84, 46], [580, 60, 36], [660, 74, 42], [736, 56, 36], [936, 82, 46], [20, 70, 42]]) treeConifer(x, tx, HZ + 16, h, w, ['#0a1820', '#10262a', '#1a3a38', '#071218'], null);
    fogDev(x, 71, 26, HZ - 40, HZ + 10, '#9cb8c0', 0.16, 0, DW);
    gradDither(x, 0, HZ, DW, DH - HZ, ['#132a2c', '#102426', '#0c1e20', '#09181c', '#061216']);
    const R = rng(711);
    for (let i = 0; i < 90; i++) { const gy = HZ + 8 + R() * 200, gx = R() * DW, s = 10 + R() * 14; grassTuft(x, gx, gy, s, ['#10282a', '#183a34', '#235040'], R); }
    for (const [gx, gy, gh, gw] of [[110, 392, 34, 22], [186, 404, 28, 20], [300, 382, 38, 24], [420, 398, 30, 20], [560, 388, 36, 22], [700, 402, 28, 18], [820, 388, 34, 22], [902, 404, 26, 18]]) {
      pad(x, gx, gy, gw, 6, '#0a1418'); poly(x, [[gx - gw / 2, gy], [gx - gw / 2 + 2, gy - gh], [gx - 4, gy - gh - 4], [gx + 4, gy - gh - 4], [gx + gw / 2 - 2, gy - gh], [gx + gw / 2, gy]], '#26343c'); poly(x, [[gx - gw / 2 + 2, gy - 2], [gx - gw / 2 + 4, gy - gh], [gx - 2, gy - gh - 2], [gx - 2, gy - 2]], '#3a4a52');
      pixLine(x, gx - 2, gy - gh - 2, gx - 2, gy - gh - 16, 3, '#2e3e46'); pixLine(x, gx - 10, gy - gh - 10, gx + 6, gy - gh - 10, 3, '#2e3e46');
    }
    treeDead(x, rng(721), 46, 552, 330, 0.14, 20, '#0a161a', '#1a3034'); treeDead(x, rng(723), 920, 552, 320, -0.16, 20, '#0a161a', '#1a3034');
    for (const [bx, by, bw, bh] of [[60, 500, 130, 62], [900, 504, 140, 66], [470, 530, 190, 50]]) bushDev(x, bx, by, bw, bh, ['#0a1a1c', '#10282a', '#183a30', '#2a5444']);
    for (let i = 0; i < 20; i++) { const fx = R() * DW, fy = HZ + 20 + R() * 200; glow(x, fx, fy, 8, '#ffd98a', 0.4); x.fillStyle = '#fff0c0'; x.fillRect(Math.round(fx), Math.round(fy), 2, 2); }
    for (const [cx, cy] of [[250, 470], [264, 476], [672, 466], [686, 472]]) { glow(x, cx, cy - 10, 22, '#ffd27a', 0.45); x.fillStyle = '#e8dcc0'; x.fillRect(cx - 2, cy - 8, 4, 10); x.fillStyle = '#fff2b0'; x.fillRect(cx - 1, cy - 12, 2, 4); }
    fogDev(x, 73, 18, 360, 520, '#7f9aa4', 0.14, 0, DW);
    shadeScene(x, { horizon: HZ, vignette: 0.42, bottom: 0.36, top: 0.16 });
  };
  SCENES.mb_nebelhain.hd = true;

  SCENES.mb_kiefernklamm = function (x) {
    const HZ = 300;
    gradDither(x, 0, 0, DW, HZ, ['#0a0f1e', '#121a30', '#1c2842', '#283a58', '#3a5068'], false);
    starsDev(x, 822, 12, 120);
    glow(x, 700, 100, 150, '#c8d4e8', 0.22); glow(x, 700, 100, 80, '#e8eef8', 0.28);
    pad(x, 700, 100, 44, 44, '#d8e0ee'); pad(x, 692, 92, 36, 36, '#eef2fa'); pad(x, 706, 112, 10, 8, '#c0cade'); pad(x, 684, 114, 6, 5, '#c8d0e0');
    cloudDev(x, 420, 130, 200, 0.2, ['#16203a', '#243450', '#3c5068', '#a8b4c0']);
    cloudDev(x, 880, 150, 160, 0.16, ['#16203a', '#243450', '#3c5068', '#a8b4c0']);
    poly(x, [[60, HZ], [60, 196], [150, 150], [240, 196], [240, HZ]], '#0d1626');
    poly(x, [[60, 196], [150, 150], [240, 196], [224, 194], [150, 160], [76, 194]], '#1a2840');
    poly(x, [[128, 196], [128, 96], [150, 70], [172, 96], [172, 196]], '#101c2e');
    poly(x, [[128, 96], [150, 70], [172, 96], [150, 84]], '#233450');
    pixLine(x, 150, 70, 150, 48, 3, '#2a3a54'); pixLine(x, 142, 56, 158, 56, 3, '#2a3a54');
    glow(x, 150, 128, 18, '#ffd88a', 0.5); pad(x, 150, 128, 6, 10, '#ffd88a');
    glow(x, 196, 226, 26, '#ffd88a', 0.4); pad(x, 196, 226, 9, 16, '#ffd88a'); pad(x, 196, 226, 4, 12, '#fff0b8');
    x.fillStyle = '#101a28'; x.fillRect(240, HZ - 26, DW - 240, 26);
    for (let i = 240; i < DW; i += 34) { x.fillStyle = '#1c2a3c'; x.fillRect(i, HZ - 30, 22, 6); x.fillStyle = '#0c1420'; x.fillRect(i + 22, HZ - 26, 12, 26); }
    fogDev(x, 131, 28, HZ - 44, HZ + 8, '#9fb0c8', 0.18, 0, DW);
    gradDither(x, 0, HZ, DW, DH - HZ, ['#17242e', '#13202a', '#0f1a24', '#0b151e', '#081018', '#060c12']);
    const R = rng(733);
    for (const [gx, gy, gh, gw] of [[290, 372, 40, 24], [370, 388, 30, 20], [470, 368, 46, 26], [580, 384, 32, 22], [670, 366, 42, 24], [770, 382, 34, 22], [860, 374, 38, 22], [140, 420, 44, 26], [920, 414, 40, 24]]) {
      pad(x, gx, gy + 2, gw * 1.1, 6, '#0a1218');
      poly(x, [[gx - gw / 2, gy], [gx - gw / 2 + 2, gy - gh], [gx - 5, gy - gh - 5], [gx + 5, gy - gh - 5], [gx + gw / 2 - 2, gy - gh], [gx + gw / 2, gy]], '#263646');
      poly(x, [[gx - gw / 2 + 3, gy - 2], [gx - gw / 2 + 5, gy - gh + 2], [gx - 1, gy - gh - 2], [gx - 1, gy - 2]], '#3c4e60');
      pixLine(x, gx - 2, gy - gh - 2, gx - 2, gy - gh - 18, 3, '#2e4050'); pixLine(x, gx - 11, gy - gh - 11, gx + 7, gy - gh - 11, 3, '#2e4050');
    }
    for (let i = 0; i < 9; i++) { const fx = 800 + i * 16; x.fillStyle = '#16222e'; x.fillRect(fx, 330, 3, 40 + (i % 3) * 6); x.fillStyle = '#0e181f'; x.fillRect(fx - 2, 326 + (i % 3) * 6, 7, 3); }
    x.fillStyle = '#16222e'; x.fillRect(796, 350, 150, 3);
    for (let i = 0; i < 80; i++) { const gy = HZ + 8 + R() * 210, gx = R() * DW, s = 10 + R() * 12; if (gx > 790 && gx < 950 && gy > 330 && gy < 400) continue; grassTuft(x, gx, gy, s, ['#12202a', '#1a3038', '#24424a'], R); }
    treeDead(x, rng(741), 40, 552, 360, 0.16, 24, '#0a131c', '#1a2a38'); treeDead(x, rng(743), 930, 552, 340, -0.14, 22, '#0a131c', '#1a2a38');
    for (let i = 0; i < 14; i++) { const fx = R() * DW, fy = 200 + R() * 200; glow(x, fx, fy, 8, '#ffe0a0', 0.42); x.fillStyle = '#fff2c8'; x.fillRect(Math.round(fx), Math.round(fy), 2, 2); }
    fogDev(x, 133, 22, 360, 520, '#7c8fa8', 0.15, 0, DW); fogDev(x, 137, 16, 250, 330, '#a8b8c8', 0.12, 0, DW);
    shadeScene(x, { horizon: HZ, vignette: 0.44, bottom: 0.36, top: 0.16 });
  };
  SCENES.mb_kiefernklamm.hd = true;

  SCENES.mb_toadwick = function (x) {
    const HZ = 318;
    gradDither(x, 0, 0, DW, HZ, ['#0d0614', '#180a22', '#261033', '#381640', '#4c1e48'], false);
    poly(x, [[80, HZ], [80, 120], [200, 60], [480, 30], [760, 60], [880, 120], [880, HZ]], '#1c0d26');
    poly(x, [[140, HZ], [140, 150], [240, 96], [480, 70], [720, 96], [820, 150], [820, HZ]], '#2a1236');
    for (let i = 0; i < 7; i++) { const bx = 170 + i * 100; poly(x, [[bx, HZ], [bx, 170 + (i % 3) * 14], [bx + 28, 158 + (i % 3) * 14], [bx + 56, 170 + (i % 3) * 14], [bx + 56, HZ]], '#160a1e'); }
    gradDither(x, 0, HZ, DW, DH - HZ, ['#3a2418', '#301c14', '#26160f', '#1c100c', '#140b09'], false);
    for (let i = 0; i < 14; i++) { const py = HZ + 10 + i * 16; x.fillStyle = i % 2 ? '#1c100c' : '#4a3020'; x.globalAlpha = 0.5; x.fillRect(0, py, DW, 2); x.globalAlpha = 1; }
    for (let i = 0; i < 22; i++) { const px = (i * 173) % DW; pixLine(x, px, HZ + 6, px + (i % 2 ? 20 : -16), DH, 2, '#1a0e0a'); }
    const drape = (side) => {
      const x0 = side ? 0 : DW, dir = side ? 1 : -1;
      for (let i = 0; i < 8; i++) { const w = 96 - i * 7, botY = 400 - i * 18; poly(x, [[x0, 0], [x0 + dir * (w + 60), 0], [x0 + dir * (w - 30), botY - 60], [x0 + dir * 26, botY], [x0, botY + 20]], i % 2 ? '#5a0e1c' : '#741424'); poly(x, [[x0, 0], [x0 + dir * (w * 0.4), 0], [x0 + dir * (w * 0.16), botY - 30], [x0 + dir * 40, botY + 6]], i % 2 ? '#8a1c2c' : '#6c1220'); }
    };
    drape(true); drape(false);
    x.strokeStyle = '#b08a3e'; x.lineWidth = 4; x.beginPath(); x.moveTo(96, HZ); x.quadraticCurveTo(480, -40, 864, HZ); x.stroke();
    for (const [mx, my, mc] of [[260, 170, '#e6dcc4'], [480, 130, '#d8c8a8'], [700, 176, '#e6dcc4']]) {
      pixLine(x, mx, 40, mx, my - 26, 2, '#3c2438'); glow(x, mx, my, 34, '#ffd8a0', 0.2);
      pad(x, mx, my, 22, 28, mc); pad(x, mx - 8, my - 6, 5, 7, '#1a0e1a'); pad(x, mx + 8, my - 6, 5, 7, '#1a0e1a'); pad(x, mx, my + 14, 8, 4, '#4a1420');
    }
    for (let i = 0; i < 9; i++) { const fx = 150 + i * 82; glow(x, fx, HZ + 2, 30, '#ffb45a', 0.36); pad(x, fx, HZ + 2, 10, 4, '#3a2014'); pad(x, fx, HZ - 2, 6, 4, '#ffd27a'); }
    const R = rng(751);
    for (let i = 0; i < 26; i++) { const fx = R() * DW, fy = 80 + R() * 320; glow(x, fx, fy, 6, '#ffe0a8', 0.4); x.fillStyle = '#fff0c8'; x.fillRect(Math.round(fx), Math.round(fy), 2, 2); }
    fogDev(x, 151, 16, 300, 420, '#a878a0', 0.12, 0, DW);
    shadeScene(x, { horizon: HZ, vignette: 0.42, bottom: 0.32, top: 0.14 });
  };
  SCENES.mb_toadwick.hd = true;

  // 0.26.0: Eigener Kampfhintergrund für den Abyssal Hierophant (Pinecliff). Versunkene Abtei unter rotem Mond,
  // gotische Bögen, schwingende Glocke, Kerzen im Wasser – Farben wie das Monster (Elfenbein, Karmin, Violett).
  SCENES.mb_hierophant = function (x) {
    const HZ = 306;
    gradDither(x, 0, 0, DW, HZ, ['#07050e', '#100a1e', '#1a0f30', '#2a1242', '#40163e', '#551a3a'], false);
    starsDev(x, 861, 12, 140);
    // Roter Mond mit dunklem Kern (Eklipse)
    glow(x, 742, 96, 150, '#c83a5a', 0.2); glow(x, 742, 96, 92, '#ff7090', 0.16);
    pad(x, 742, 96, 46, 46, '#6a1e3a'); pad(x, 742, 96, 40, 40, '#3a1024'); pad(x, 744, 94, 35, 35, '#120816');
    pad(x, 738, 86, 36, 34, '#180b20');
    cloudDev(x, 330, 128, 210, 0.18, ['#1a0e28', '#2a163a', '#42204a', '#8a5a78']);
    cloudDev(x, 900, 152, 170, 0.16, ['#1a0e28', '#2a163a', '#42204a', '#8a5a78']);
    // Gotische Abtei-Silhouette mit hohen Bögen
    x.fillStyle = '#120a1e'; x.fillRect(0, 180, DW, HZ - 180);
    for (const [tx, tw, th] of [[40, 34, 160], [150, 28, 130], [250, 30, 150], [610, 30, 150], [700, 28, 130], [818, 34, 160]]) {
      poly(x, [[tx, HZ], [tx, HZ - th], [tx + tw * 0.5, HZ - th - 34], [tx + tw, HZ - th], [tx + tw, HZ]], '#150c22');
      poly(x, [[tx + 2, HZ - 4], [tx + 2, HZ - th + 4], [tx + tw * 0.5, HZ - th - 24], [tx + tw - 2, HZ - th + 4], [tx + tw - 2, HZ - 4]], '#1e1230');
    }
    // Große Spitzbögen mit violettem Licht dazwischen
    for (const [ax, aw, ah] of [[310, 96, 150], [430, 110, 176], [560, 96, 150]]) {
      glow(x, ax + aw * 0.5, HZ - ah * 0.45, aw * 0.9, '#8a4ad8', 0.16);
      poly(x, [[ax, HZ], [ax, HZ - ah + 24], [ax + aw * 0.5, HZ - ah - 26], [ax + aw, HZ - ah + 24], [ax + aw, HZ]], '#0d0716');
      poly(x, [[ax + 6, HZ], [ax + 6, HZ - ah + 28], [ax + aw * 0.5, HZ - ah - 14], [ax + aw - 6, HZ - ah + 28], [ax + aw - 6, HZ]], '#2a1646');
      poly(x, [[ax + 10, HZ], [ax + 10, HZ - ah + 32], [ax + aw * 0.5, HZ - ah - 4], [ax + aw - 10, HZ - ah + 32], [ax + aw - 10, HZ]], '#3c1c5c');
    }
    // Rosette im Mittelfenster
    glow(x, 485, 176, 40, '#ff7aa8', 0.3); pad(x, 485, 176, 14, 14, '#ff9ac0'); pad(x, 485, 176, 7, 7, '#2a0f2e');
    for (const [dx, dy] of [[-20, 0], [20, 0], [0, -20], [0, 20], [-14, -14], [14, 14], [-14, 14], [14, -14]]) pad(x, 485 + dx, 176 + dy, 5, 5, '#c8547a');
    // Glocke an langer Kette
    pixLine(x, 485, 0, 485, 108, 3, '#3a2430'); pixLine(x, 481, 104, 489, 104, 3, '#5a3a3c');
    glow(x, 485, 128, 34, '#ff8860', 0.18);
    pad(x, 485, 124, 8, 15, '#6a4a3e'); pad(x, 485, 142, 18, 12, '#8a6248'); pad(x, 485, 152, 22, 7, '#4a3430'); pad(x, 485, 160, 5, 6, '#2a1a1c');
    pad(x, 477, 136, 3, 8, '#c89a6a');
    // Boden: überschwemmte Kirche, dunkles Wasser mit Spiegelstreifen
    gradDither(x, 0, HZ, DW, DH - HZ, ['#241434', '#1c102a', '#150c22', '#10081a', '#0a0612', '#07040c'], false);
    for (let i = 0; i < 16; i++) { const py = HZ + 8 + i * 17; x.fillStyle = i % 2 ? '#3a1c50' : '#12091e'; x.globalAlpha = 0.45; x.fillRect(0, py, DW, 2); x.globalAlpha = 1; }
    const R = rng(863);
    for (let i = 0; i < 24; i++) { const wx = R() * DW, wy = HZ + 12 + R() * 190, wl = 20 + R() * 50; glow(x, wx, wy, 12, '#a05ad8', 0.16); pixLine(x, wx - wl * 0.5, wy, wx + wl * 0.5, wy, 2, i % 3 ? '#5a3a8a' : '#c08ad8'); }
    for (const [cx2, cy2, ch] of [[90, 336, 34], [140, 342, 26], [360, 330, 30], [590, 332, 32], [650, 340, 24], [880, 334, 30], [920, 342, 24], [260, 350, 22], [760, 348, 24]]) {
      glow(x, cx2, cy2 - 12, 18, '#ffd27a', 0.45); x.fillStyle = '#fff0c0'; x.fillRect(cx2 - 2, cy2 - 14, 4, 14); x.fillStyle = '#e8b860'; x.fillRect(cx2 - 3, cy2 - 2, 6, 3); x.fillStyle = '#fff6d8'; x.fillRect(cx2 - 1, cy2 - 18, 2, 4);
    }
    // Kerzen auf Steinblöcken und ein Altar in der Mitte
    pad(x, 486, 380, 56, 10, '#1a1024'); pad(x, 486, 368, 46, 8, '#2e1c40'); pad(x, 486, 358, 30, 6, '#4a2a5a');
    glow(x, 486, 344, 24, '#c85a9a', 0.3); pad(x, 486, 344, 9, 14, '#d8b090');
    for (let i = 0; i < 26; i++) { const fx = R() * DW, fy = 160 + R() * 190; glow(x, fx, fy, 6, i % 2 ? '#ffb0c8' : '#b07ae8', 0.4); x.fillStyle = i % 2 ? '#ffe0ec' : '#dcc0ff'; x.fillRect(Math.round(fx), Math.round(fy), 2, 2); }
    fogDev(x, 865, 20, HZ - 40, HZ + 10, '#8a6ab0', 0.16, 0, DW); fogDev(x, 867, 14, 360, 520, '#6a4a90', 0.14, 0, DW);
    shadeScene(x, { horizon: HZ, vignette: 0.46, bottom: 0.36, top: 0.16 });
  };
  SCENES.mb_hierophant.hd = true;

  // 0.26.0: Eigener Kampfhintergrund für den Eldritch Horror (Toadwick). Fleischlicher Schlund im Violett-Rot,
  // Tentakel, Augen im Dunkeln und ein leuchtender Riss – passend zu Karmin und Violett des Monsters.
  SCENES.mb_eldritch = function (x) {
    const HZ = 302;
    gradDither(x, 0, 0, DW, HZ, ['#0a0410', '#170618', '#2a0820', '#440c26', '#5e102c', '#3a0a24'], false);
    // Zentraler Riss mit violettem Licht
    glow(x, 480, 150, 190, '#8a3ac8', 0.22); glow(x, 480, 150, 120, '#ff4a7a', 0.2);
    poly(x, [[452, 40], [474, 92], [466, 150], [488, 214], [476, 300], [504, 300], [492, 214], [514, 150], [504, 92], [520, 40]], '#1a0820');
    poly(x, [[468, 70], [482, 108], [477, 152], [492, 210], [485, 270], [496, 270], [490, 208], [505, 150], [496, 108], [506, 70]], '#b04ae0');
    poly(x, [[480, 104], [487, 150], [482, 206], [490, 206], [495, 150], [489, 104]], '#ffd0f0');
    // Riesige Tentakel von links, rechts und oben
    const tent = (pts, col, col2) => { for (let i = 0; i < pts.length - 1; i++) { const [x0, y0, r0] = pts[i], [x1, y1, r1] = pts[i + 1]; for (let s = 0; s <= 6; s++) { const t2 = s / 6, cx2 = x0 + (x1 - x0) * t2, cy2 = y0 + (y1 - y0) * t2, cc = s % 2 ? col : col2; pad(x, cx2 + 2, cy2 + 3, r0 + (r1 - r0) * t2, (r0 + (r1 - r0) * t2) * 0.82, '#12061a'); } for (let s = 0; s <= 5; s++) { const t2 = s / 6, cx2 = x0 + (x1 - x0) * t2, cy2 = y0 + (y1 - y0) * t2, cc = s % 2 ? col : col2; pad(x, cx2, cy2, (r0 + (r1 - r0) * t2) * 0.82, (r0 + (r1 - r0) * t2) * 0.68, cc); } } };
    tent([[-20, 330, 34], [70, 280, 28], [130, 220, 22], [110, 150, 16], [60, 120, 10], [20, 140, 5]], '#5a1030', '#7a183c');
    tent([[-10, 190, 28], [60, 170, 22], [140, 185, 18], [210, 150, 12], [220, 100, 7], [200, 70, 4]], '#6a1438', '#8a2044');
    tent([[980, 340, 34], [900, 290, 28], [840, 230, 22], [870, 160, 16], [920, 130, 10], [950, 150, 5]], '#5a1030', '#7a183c');
    tent([[990, 200, 28], [910, 180, 22], [830, 195, 18], [760, 160, 12], [750, 108, 7], [770, 76, 4]], '#6a1438', '#8a2044');
    tent([[300, 20, 26], [340, 70, 22], [400, 90, 18], [430, 60, 12], [420, 20, 6]], '#4a0e2c', '#6a1638');
    tent([[670, 20, 26], [630, 72, 22], [570, 96, 18], [540, 62, 12], [550, 20, 6]], '#4a0e2c', '#6a1638');
    // Augen im Dunkeln
    for (const [ex, ey, er, col] of [[150, 100, 11, '#ffd05a'], [815, 112, 9, '#ffd05a'], [310, 150, 8, '#ff7aa8'], [660, 138, 12, '#ff7aa8'], [250, 60, 6, '#c8ff8a'], [730, 54, 7, '#c8ff8a']]) {
      glow(x, ex, ey, er * 2.6, col, 0.34); pad(x, ex, ey, er, er * 0.72, '#1a0810'); pad(x, ex, ey, er * 0.62, er * 0.58, col); x.fillStyle = '#1a0810'; x.fillRect(Math.round(ex - 1), Math.round(ey - Math.round(er * 0.58)), 2, Math.round(er * 1.16));
    }
    // Fleischboden mit Adern
    gradDither(x, 0, HZ, DW, DH - HZ, ['#3a0c22', '#321020', '#2a0e1c', '#220a18', '#1a0812', '#12050c'], false);
    const R = rng(867);
    for (let i = 0; i < 18; i++) { const yv = HZ + 12 + R() * 200; x.fillStyle = i % 2 ? '#4a1430' : '#160610'; x.globalAlpha = 0.5; x.fillRect(0, yv, DW, 3 + (i % 2)); x.globalAlpha = 1; }
    for (let i = 0; i < 20; i++) { const vx = R() * DW, vy = HZ + 8 + R() * 170; pixLine(x, vx, vy, vx + (R() - 0.5) * 120, vy + 20 + R() * 40, 2, i % 3 ? '#7a1c40' : '#a82a58'); if (i % 4 === 0) glow(x, vx, vy, 12, '#d84a7a', 0.2); }
    for (const [px2, py2, pr] of [[120, 410, 26], [230, 430, 18], [780, 416, 28], [870, 438, 18], [480, 470, 34]]) { pad(x, px2, py2, pr * 2.2, pr * 0.42, '#160610'); pad(x, px2, py2 - 2, pr, pr * 0.6, '#5a1434'); pad(x, px2 - pr * 0.2, py2 - pr * 0.3, pr * 0.5, pr * 0.3, '#8a2450'); }
    for (let i = 0; i < 34; i++) { const fx = R() * DW, fy = 80 + R() * 300, col = i % 3 ? '#ff7aa8' : '#c08aff'; glow(x, fx, fy, 7, col, 0.4); x.fillStyle = col; x.fillRect(Math.round(fx), Math.round(fy), 2, 2); }
    fogDev(x, 869, 20, HZ - 40, HZ + 14, '#a04ad0', 0.15, 0, DW); fogDev(x, 871, 14, 360, 520, '#7a2a9a', 0.14, 0, DW);
    shadeScene(x, { horizon: HZ, vignette: 0.46, bottom: 0.36, top: 0.16 });
  };
  SCENES.mb_eldritch.hd = true;

  SCENES.mb_ashford = function (x) {
    const HZ = 300;
    gradDither(x, 0, 0, DW, HZ, ['#120705', '#1e0c08', '#2e120b', '#401a0e', '#531e10', '#632212', '#38140c'], false);
    glow(x, 480, HZ - 30, 300, '#ff8a3c', 0.1);
    cloudDev(x, 300, 100, 260, 0.2, ['#120a08', '#22120e', '#3a1c14', '#7a3c20']);
    cloudDev(x, 640, 80, 280, 0.2, ['#120a08', '#22120e', '#3a1c14', '#7a3c20']);
    cloudDev(x, 860, 180, 200, 0.16, ['#140c0a', '#261410', '#42201a', '#8a4622']);
    const house = (hx, baseY, w, h, roofH, col, col2) => { poly(x, [[hx, baseY], [hx, baseY - h], [hx + w, baseY - h], [hx + w, baseY]], col); poly(x, [[hx - w * 0.1, baseY - h], [hx + w * 0.5, baseY - h - roofH], [hx + w * 1.1, baseY - h]], col2); };
    house(0, HZ, 190, 210, 70, '#1a0d0a', '#2a1410'); house(170, HZ, 150, 170, 56, '#150a08', '#24110e'); house(760, HZ, 200, 220, 74, '#1a0d0a', '#2a1410'); house(690, HZ, 120, 150, 48, '#150a08', '#24110e');
    for (const [wx, wy, ww, wh] of [[52, 210, 22, 30], [104, 230, 18, 24], [206, 240, 20, 26], [806, 200, 24, 32], [872, 230, 20, 26], [722, 250, 16, 22]]) { glow(x, wx + ww / 2, wy + wh / 2, 44, '#ffb04a', 0.55); x.fillStyle = '#ffd27a'; x.fillRect(wx, wy, ww, wh); x.fillStyle = '#fff0b0'; x.fillRect(wx + 2, wy + 2, ww - 4, wh * 0.4); x.fillStyle = '#3a1a10'; x.fillRect(wx + ww / 2, wy, 2, wh); x.fillRect(wx, wy + wh / 2, ww, 2); }
    for (let i = 0; i < 12; i++) { const fx = [30, 80, 140, 220, 260, 330, 640, 700, 760, 840, 900, 930][i], fy = HZ - 6 - (i % 3) * 8, fh = 26 + (i % 4) * 14; glow(x, fx, fy - fh / 2, fh, '#ff9a3c', 0.5); poly(x, [[fx - 12, fy], [fx - 5, fy - fh * 0.6], [fx, fy - fh], [fx + 5, fy - fh * 0.7], [fx + 12, fy]], '#e8641e'); poly(x, [[fx - 6, fy], [fx - 2, fy - fh * 0.5], [fx + 1, fy - fh * 0.75], [fx + 5, fy - fh * 0.3], [fx + 7, fy]], '#ffc04a'); poly(x, [[fx - 2, fy], [fx, fy - fh * 0.4], [fx + 3, fy]], '#fff0a8'); }
    fogDev(x, 171, 22, HZ - 40, HZ + 12, '#b06a3c', 0.16, 0, DW);
    gradDither(x, 0, HZ, DW, DH - HZ, ['#3a1e12', '#32180f', '#28120c', '#1e0d09', '#160a07', '#100705'], false);
    const R = rng(761);
    for (let i = 0; i < 180; i++) { const gy = HZ + 6 + R() * 230, gx = R() * DW; x.fillStyle = i % 4 ? '#4a2818' : '#6a3a20'; x.fillRect(Math.round(gx), Math.round(gy), 3 + Math.round(R() * 4), 2); }
    for (let i = 0; i < 10; i++) { const gy = HZ + 18 + i * 22; x.fillStyle = '#24120c'; x.fillRect(i % 2 ? 0 : 26, gy, DW, 3); }
    poly(x, [[40, HZ + 20], [190, HZ + 14], [220, HZ + 30], [70, HZ + 40]], '#1a0d0a'); poly(x, [[770, HZ + 18], [900, HZ + 12], [930, HZ + 28], [800, HZ + 38]], '#1a0d0a');
    for (let i = 0; i < 26; i++) { const gx = 20 + R() * (DW - 40), gy = HZ + 30 + R() * 200; glow(x, gx, gy, 12 + R() * 16, '#ff7a2a', 0.32); x.fillStyle = i % 3 ? '#ffb04a' : '#ffe08a'; x.fillRect(Math.round(gx), Math.round(gy), 3, 2); }
    for (let i = 0; i < 46; i++) { const fx = R() * DW, fy = 120 + R() * 380; glow(x, fx, fy, 6, '#ffb04a', 0.5); x.fillStyle = '#ffe6a0'; x.fillRect(Math.round(fx), Math.round(fy), 2, 2); }
    pixLine(x, 20, 552, 130, 430, 16, '#100806'); pixLine(x, 940, 556, 842, 428, 16, '#100806'); pixLine(x, 0, 500, 70, 486, 12, '#180c09');
    fogDev(x, 173, 16, 380, 520, '#8a4a28', 0.16, 0, DW);
    shadeScene(x, { horizon: HZ, vignette: 0.4, bottom: 0.34, top: 0.14 });
  };
  SCENES.mb_ashford.hd = true;

  SCENES.mb_thornbury = function (x) {
    const HZ = 306;
    gradDither(x, 0, 0, DW, HZ, ['#100c22', '#1a1432', '#262046', '#352c5c', '#4a3e70', '#665688', '#8a789c'], false);
    starsDev(x, 842, 10, 110); glow(x, 180, 96, 120, '#d8c8f0', 0.18);
    pad(x, 180, 96, 30, 30, '#e0d4f0'); pad(x, 174, 90, 24, 24, '#f2ecfa'); pad(x, 186, 102, 7, 6, '#d0c0e0');
    cloudDev(x, 520, 130, 240, 0.16, ['#241c44', '#382c5c', '#54447a', '#b0a0c0']);
    cloudDev(x, 820, 170, 190, 0.14, ['#241c44', '#382c5c', '#54447a', '#b0a0c0']);
    poly(x, [[0, HZ], [0, 246], [120, 228], [260, 240], [400, 220], [540, 236], [700, 216], [840, 234], [960, 224], [960, HZ]], '#221c40');
    const dolmen = (cx, by) => {
      glow(x, cx, by - 60, 120, '#b8a0d8', 0.14);
      poly(x, [[cx - 96, by], [cx - 88, by - 86], [cx - 58, by - 92], [cx - 52, by]], '#302a50');
      poly(x, [[cx + 50, by], [cx + 56, by - 88], [cx + 88, by - 84], [cx + 96, by]], '#2a2446');
      poly(x, [[cx - 112, by - 82], [cx - 98, by - 122], [cx + 84, by - 128], [cx + 104, by - 86], [cx + 84, by - 76], [cx - 92, by - 70]], '#3c345e');
      poly(x, [[cx - 112, by - 82], [cx - 98, by - 122], [cx + 10, by - 124], [cx - 4, by - 78]], '#4e4474');
      poly(x, [[cx - 98, by - 122], [cx + 84, by - 128], [cx + 70, by - 116], [cx - 88, by - 112]], '#6c5e94');
      for (const [rx, ry] of [[cx - 34, by - 104], [cx + 8, by - 108], [cx + 46, by - 102]]) { glow(x, rx, ry, 18, '#9a8ad8', 0.35); pixLine(x, rx - 4, ry - 7, rx - 4, ry + 6, 2, '#b8a8e8'); pixLine(x, rx - 4, ry - 6, rx + 3, ry - 1, 2, '#b8a8e8'); pixLine(x, rx + 3, ry - 1, rx - 1, ry + 6, 2, '#b8a8e8'); }
    };
    dolmen(250, HZ + 44);
    for (const [sx, sy, sh, sw] of [[520, HZ + 4, 42, 26], [580, HZ + 8, 36, 22], [650, HZ + 4, 44, 26], [720, HZ + 10, 32, 20], [790, HZ + 6, 40, 24], [870, HZ + 12, 30, 20]]) { glow(x, sx, sy - sh * 0.5, 20, '#a898d8', 0.16); poly(x, [[sx - sw / 2, sy], [sx - sw * 0.36, sy - sh], [sx + sw * 0.3, sy - sh - 3], [sx + sw / 2, sy]], '#2e284a'); poly(x, [[sx - sw / 2, sy], [sx - sw * 0.36, sy - sh], [sx - sw * 0.08, sy - sh + 2], [sx - sw * 0.14, sy]], '#463c68'); }
    fogDev(x, 181, 26, HZ - 34, HZ + 10, '#b0a0cc', 0.16, 0, DW);
    gradDither(x, 0, HZ, DW, DH - HZ, ['#332a48', '#2b2440', '#241e38', '#1d1830', '#17132a', '#120f22'], false);
    const R = rng(771);
    for (let i = 0; i < 210; i++) { const gy = HZ + 6 + R() * 230, gx = R() * DW, s = 8 + R() * 12; grassTuft(x, gx, gy, s, ['#3a3058', '#4a3a6a', '#2a2444', '#5c4a7a'], R); if (i % 5 === 0) { x.fillStyle = i % 2 ? '#b088d0' : '#d0a8e8'; x.fillRect(Math.round(gx + s * 0.5), Math.round(gy - s * 0.7), 3, 3); } }
    speckDev(x, 27, 500, 0, HZ + 4, DW, DH, ['#4c3a6c', '#3c3058', '#6a4e88', '#2a2444'], 3, 2);
    rockDev(x, 60, 556, 150, 92, ['#1a1630', '#2a2446', '#3c345e', '#4e4474']);
    rockDev(x, 906, 558, 160, 100, ['#1a1630', '#2a2446', '#3c345e', '#4e4474']);
    for (let i = 0; i < 14; i++) { const fx = 30 + R() * (DW - 60), fy = 240 + R() * 240; glow(x, fx, fy, 8, '#d8b8f0', 0.4); x.fillStyle = '#f2e0ff'; x.fillRect(Math.round(fx), Math.round(fy), 2, 2); }
    fogDev(x, 183, 18, 340, 520, '#8a78a8', 0.16, 0, DW);
    shadeScene(x, { horizon: HZ, vignette: 0.4, bottom: 0.32, top: 0.14 });
  };
  SCENES.mb_thornbury.hd = true;

  SCENES.mb_blackwater = function (x) {
    const HZ = 300;
    gradDither(x, 0, 0, DW, HZ, ['#060b16', '#0b1424', '#111f34', '#182c44', '#223c54', '#305068', '#47687c'], false);
    cloudDev(x, 240, 80, 300, 0.24, ['#101c2c', '#1c2c40', '#2e4458', '#6c8494']);
    cloudDev(x, 620, 60, 320, 0.24, ['#0e1828', '#1a283c', '#2a3e54', '#647c8c']);
    cloudDev(x, 880, 150, 240, 0.2, ['#0e1828', '#1a283c', '#2a3e54', '#647c8c']);
    glow(x, 300, 160, 150, '#b8d8ff', 0.2);
    poly(x, [[296, 60], [286, 128], [306, 126], [282, 196], [316, 142], [296, 142], [312, 92]], '#d8e8ff');
    poly(x, [[560, HZ], [566, 236], [640, 236], [660, HZ]], '#101a26'); pixLine(x, 604, 236, 604, 140, 6, '#101a26'); poly(x, [[608, 150], [660, 214], [608, 214]], '#2a3a4c'); poly(x, [[600, 158], [568, 214], [600, 214]], '#223244'); pixLine(x, 612, 214, 704, 252, 4, '#16222e');
    poly(x, [[760, HZ + 20], [780, 200], [820, 150], [880, 168], [940, 130], [960, 136], [960, HZ + 20]], '#101a26');
    poly(x, [[850, 160], [856, 82], [878, 82], [884, 160]], '#1c2a3a'); poly(x, [[850, 84], [867, 62], [884, 84]], '#2a3a4c');
    glow(x, 867, 74, 80, '#ffe0a0', 0.35); pad(x, 867, 74, 10, 8, '#ffe6a8');
    x.globalAlpha = 0.25; poly(x, [[864, 74], [960, 52], [960, 92]], '#ffe6a8'); x.globalAlpha = 1;
    poly(x, [[0, 390], [40, 350], [120, 300], [200, 330], [260, 300], [330, 360], [380, 430], [430, 540], [0, 540]], '#0e1824');
    poly(x, [[0, 390], [40, 350], [120, 300], [200, 330], [180, 350], [110, 328], [50, 372], [0, 420]], '#1c2c3c');
    poly(x, [[760, 540], [790, 420], [830, 330], [890, 260], [960, 240], [960, 540]], '#0e1824');
    gradDither(x, 0, HZ, DW, DH - HZ, ['#1a3248', '#172c42', '#14263a', '#101e30', '#0c1828', '#081220'], false);
    for (let i = 0; i < 34; i++) { const wy = HZ + 8 + i * 7, ww = 30 + (i % 5) * 24, wx = ((i * 137) % (DW - 80)); x.fillStyle = i % 3 ? '#3c6078' : '#6c94a8'; x.globalAlpha = 0.5; x.fillRect(wx, wy, ww, 2); x.globalAlpha = 1; }
    for (let i = 0; i < 22; i++) { const fx = 30 + (i % 8) * 34, fy = 440 + (i % 4) * 20; glow(x, fx, fy, 20, '#cfe8f8', 0.3); pad(x, fx, fy, 14, 4, '#e8f4fc'); }
    const RR = rng(790); for (let i = 0; i < 110; i++) { const rx = RR() * DW, ry = RR() * DH; pixLine(x, rx, ry, rx - 10, ry + 26, 1, '#9fb8cc'); }
    poly(x, [[0, 540], [0, 470], [70, 492], [150, 536]], '#0a121c'); poly(x, [[960, 540], [960, 452], [900, 486], [840, 540]], '#0a121c');
    fogDev(x, 191, 24, 300, 430, '#8aa8bc', 0.18, 0, DW); fogDev(x, 193, 14, 430, 530, '#6c8ca4', 0.16, 0, DW);
    shadeScene(x, { horizon: HZ, vignette: 0.38, bottom: 0.3, top: 0.14 });
  };
  SCENES.mb_blackwater.hd = true;

  SCENES.mb_moorfurt = function (x) {
    const HZ = 300;
    gradDither(x, 0, 0, DW, HZ, ['#050c14', '#0a1620', '#10222c', '#163038', '#1e4244'], false);
    starsDev(x, 852, 8, 100);
    glow(x, 760, 92, 110, '#bfe8e0', 0.2); pad(x, 760, 92, 34, 34, '#cfe8e0'); pad(x, 748, 86, 28, 28, '#07101a');
    cloudDev(x, 420, 140, 220, 0.16, ['#0c1a24', '#162c34', '#26464c', '#7ca0a0']);
    cloudDev(x, 840, 180, 180, 0.14, ['#0c1a24', '#162c34', '#26464c', '#7ca0a0']);
    poly(x, [[0, HZ], [0, 250], [140, 240], [280, 248], [420, 236], [560, 246], [700, 234], [840, 246], [960, 238], [960, HZ]], '#0c1c24');
    for (const [tx, ty, th, lean] of [[130, 252, 54, 0.12], [210, 248, 44, -0.18], [330, 250, 58, 0.1], [610, 246, 48, -0.12], [700, 244, 54, 0.16], [820, 250, 44, -0.14]]) treeDead(x, rng(tx), tx, ty, th, lean, 5, '#0a1820', '#1c3038');
    fogDev(x, 201, 28, HZ - 36, HZ + 10, '#7ca8a0', 0.18, 0, DW);
    gradDither(x, 0, HZ, DW, DH - HZ, ['#122a2a', '#0f2426', '#0c1e22', '#0a181e', '#071418', '#050f14'], false);
    const pool = (cx, cy, rx, ry) => { pad(x, cx, cy, rx, ry, '#081820'); pad(x, cx, cy + 2, rx * 0.9, ry * 0.78, '#0f2e34'); pad(x, cx - rx * 0.1, cy - ry * 0.12, rx * 0.6, ry * 0.4, '#1b4c52'); x.fillStyle = '#3f7a78'; x.fillRect(Math.round(cx - rx * 0.36), Math.round(cy - ry * 0.22), Math.round(rx * 0.42), 2); x.fillStyle = '#7fc8bc'; x.fillRect(Math.round(cx - rx * 0.12), Math.round(cy - ry * 0.32), Math.round(rx * 0.18), 2); };
    pool(180, 372, 140, 24); pool(640, 392, 160, 26); pool(430, 442, 190, 30); pool(800, 470, 150, 26); pool(140, 492, 160, 28);
    const R = rng(801);
    for (let i = 0; i < 90; i++) { const gy = HZ + 8 + R() * 220, gx = R() * DW, s = 10 + R() * 12; grassTuft(x, gx, gy, s, ['#0e2428', '#16343a', '#20464a'], R); }
    for (const [rx0, rw0] of [[0, 240], [720, 240]]) for (let i = 0; i < 24; i++) { const rx = rx0 + R() * rw0, rh = 54 + R() * 120; reed(x, rx, DH - 2, rh, (R() - 0.4) * 1.2, ['#0c2026', '#122e30', '#1a3e3c', '#245048'][i % 4], i % 3 === 0 ? '#4a3a28' : null); }
    treeDead(x, rng(811), 66, 560, 420, 0.2, 26, '#081218', '#182c30'); treeDead(x, rng(813), 900, 560, 400, -0.18, 24, '#081218', '#182c30');
    for (const [wx, wy] of [[150, 300], [196, 282], [240, 310], [310, 268], [460, 250], [520, 274], [640, 254], [700, 286], [760, 262], [820, 300], [860, 280], [300, 430], [560, 470], [720, 420]]) { glow(x, wx, wy, 34, '#7ff0d0', 0.4); glow(x, wx, wy, 12, '#d8fff6', 0.6); pad(x, wx, wy, 4, 4, '#e8fff8'); x.fillStyle = '#ffffff'; x.fillRect(Math.round(wx) - 1, Math.round(wy) - 1, 2, 2); }
    for (let i = 0; i < 22; i++) { const fx = R() * DW, fy = 260 + R() * 260; glow(x, fx, fy, 6, '#8ff0dc', 0.45); x.fillStyle = '#c8fff2'; x.fillRect(Math.round(fx), Math.round(fy), 2, 2); }
    poly(x, [[470, 512], [540, 528], [610, 512], [596, 536], [484, 536]], '#0a1418'); pixLine(x, 540, 520, 552, 468, 3, '#0e1c20');
    fogDev(x, 203, 22, 360, 520, '#7fb0a8', 0.16, 0, DW); fogDev(x, 205, 16, 250, 360, '#8cc0b8', 0.12, 0, DW);
    shadeScene(x, { horizon: HZ, vignette: 0.4, bottom: 0.32, top: 0.14 });
  };
  SCENES.mb_moorfurt.hd = true;

  SCENES.mb_graugrat = function (x) {
    const HZ = 310;
    gradDither(x, 0, 0, DW, HZ, ['#050a18', '#0a1228', '#101c3a', '#1a2c50', '#263e68', '#385480', '#527098'], false);
    starsDev(x, 862, 14, 140);
    ribbon(x, 520, 96, 520, 100, 22, 0.6, '#5cffd0', 0.16, rng(861), 20);
    ribbon(x, 280, 118, 320, 70, 16, 2.1, '#8f9cff', 0.12, rng(863), 12);
    glow(x, 700, 90, 110, '#c8d8f0', 0.2); pad(x, 700, 90, 30, 30, '#d8e2f2'); pad(x, 694, 84, 24, 24, '#f0f4fc'); pad(x, 708, 104, 7, 6, '#c8d4e8');
    poly(x, [[0, HZ], [0, 224], [80, 186], [150, 210], [230, 152], [300, 190], [380, 130], [440, 172], [500, 150], [560, 194], [640, 142], [700, 184], [780, 148], [850, 198], [920, 170], [960, 200], [960, HZ]], '#2a4264');
    const cap = (px, py, w, h) => poly(x, [[px, py], [px + w * 0.28, py + h * 0.36], [px + w * 0.12, py + h * 0.32], [px + w * 0.02, py + h * 0.46], [px - w * 0.14, py + h * 0.3], [px - w * 0.26, py + h * 0.34]], '#dce8f4');
    cap(380, 130, 76, 40); cap(640, 142, 70, 38); cap(230, 152, 64, 34); cap(780, 148, 60, 32); cap(500, 150, 52, 30);
    fogDev(x, 211, 26, HZ - 36, HZ + 10, '#c8d8ec', 0.2, 0, DW);
    gradDither(x, 0, HZ, DW, DH - HZ, ['#c0d2e2', '#b2c8dc', '#a6bcd4', '#98b0cc', '#8aa4c2', '#7c98b8'], false);
    const stone = (sx, sy, sh, sw, lean) => {
      glow(x, sx, sy - sh * 0.5, sh * 0.6, '#7ab8ff', 0.16);
      poly(x, [[sx - sw * 0.5, sy], [sx - sw * 0.36 + lean, sy - sh], [sx + sw * 0.3 + lean, sy - sh - 4], [sx + sw * 0.52, sy]], '#263a54');
      poly(x, [[sx - sw * 0.5, sy], [sx - sw * 0.36 + lean, sy - sh], [sx - sw * 0.04 + lean, sy - sh + 2], [sx - sw * 0.12, sy]], '#3c5674');
      poly(x, [[sx - sw * 0.44, sy - sh * 0.86], [sx + sw * 0.32 + lean, sy - sh - 2], [sx + sw * 0.26 + lean, sy - sh - 9], [sx - sw * 0.4, sy - sh * 0.94]], '#dce8f4');
      for (let k = 0; k < 3; k++) { const ry = sy - sh * (0.28 + k * 0.22), rx = sx + lean * (0.3 + k * 0.2); glow(x, rx, ry, 16, '#8fc8ff', 0.4); pixLine(x, rx - 6, ry - 8, rx - 6, ry + 8, 2, '#a8dcff'); pixLine(x, rx - 6, ry - 8, rx + 5, ry - 2, 2, '#a8dcff'); pixLine(x, rx - 6, ry, rx + 5, ry + 6, 2, '#a8dcff'); }
    };
    stone(160, HZ + 56, 118, 54, 4); stone(214, HZ + 74, 92, 44, -3); stone(806, HZ + 62, 126, 58, -5); stone(748, HZ + 82, 86, 40, 4); stone(470, HZ + 18, 70, 34, 2); stone(560, HZ + 22, 62, 30, -2);
    const R = rng(871);
    for (let i = 0; i < 14; i++) { const dx0 = R() * DW, dy0 = HZ + 18 + R() * 200; drift(x, dx0, dy0, 70 + R() * 120, 10 + R() * 12, '#dce8f4', '#c2d6e8', '#8caac8'); }
    for (let i = 0; i < 100; i++) { const sx2 = R() * DW, sy2 = HZ + 8 + R() * 220; x.fillStyle = i % 3 ? '#eef6fc' : '#ffffff'; x.fillRect(Math.round(sx2), Math.round(sy2), 2, 2); }
    treeConifer(x, 44, 470, 210, 112, ['#122c38', '#1b4246', '#2a5c52', '#0e222c'], '#e2eef6'); treeConifer(x, 918, 480, 230, 120, ['#122c38', '#1b4246', '#2a5c52', '#0e222c'], '#e2eef6');
    treeConifer(x, 100, HZ + 14, 70, 40, ['#16323e', '#1f464a', '#2f6058', '#102630'], '#dce8f4'); treeConifer(x, 890, HZ + 16, 74, 42, ['#16323e', '#1f464a', '#2f6058', '#102630'], '#dce8f4');
    pad(x, 40, 550, 300, 54, '#7c98b8'); pad(x, 26, 540, 220, 38, '#b0c6dc'); pad(x, 930, 550, 300, 56, '#7c98b8'); pad(x, 946, 538, 220, 38, '#b0c6dc');
    for (const [bx, by, bw] of [[420, 110, 12], [446, 132, 9], [640, 168, 10]]) { pixLine(x, bx - bw, by, bx - bw * 0.3, by - 6, 2, '#0a1018'); pixLine(x, bx - bw * 0.3, by - 6, bx, by, 2, '#0a1018'); pixLine(x, bx, by, bx + bw * 0.4, by - 6, 2, '#0a1018'); pixLine(x, bx + bw * 0.4, by - 6, bx + bw, by, 2, '#0a1018'); }
    for (let i = 0; i < 160; i++) { const sx2 = R() * DW, sy2 = R() * DH, sz = i % 4 === 0 ? 3 : 2; x.fillStyle = i % 3 ? '#ffffff' : '#d0e4f4'; x.globalAlpha = 0.5 + R() * 0.4; x.fillRect(Math.round(sx2), Math.round(sy2), sz, sz); } x.globalAlpha = 1;
    shadeScene(x, { horizon: HZ, vignette: 0.36, bottom: 0.28, top: 0.12 });
  };
  SCENES.mb_graugrat.hd = true;

  const bgCache = {};
  function bgKind(kind) { return SCENES[kind] ? kind : 'wiese'; }
  Art.backdrop = function (kind) {
    const key = bgKind(kind);
    if (!bgCache[key]) {
      const fn = SCENES[key], c = mk(BW * HD, BH * HD), x = c.getContext('2d');
      x.imageSmoothingEnabled = false;
      if (fn.hd) fn(x); else { x.scale(HD, HD); fn(x); }
      bgCache[key] = c;
    }
    return bgCache[key];
  };
  Art.backdropURL = function (kind) { return Art.backdrop(kind).toDataURL('image/png'); };
  // Plattformfarben aus dem Hintergrund ableiten (Grundton in der Naehe der beiden Kampffelder, Querformat-Layout: Partner unten links, Gegner oben rechts)
  const platCache = {};
  Art.platformColors = function (biome) {
    const key = bgKind(biome);
    if (platCache[key]) return platCache[key];
    const src = Art.backdrop(key), sx = src.getContext('2d'), out = [];
    for (const [lx, ly] of [[114, 188], [372, 140]]) {
      const px = Math.round((lx + 8) / 496 * src.width), py = Math.round((ly + 8) / 286 * src.height);
      const d = sx.getImageData(Math.max(0, px - 18), Math.max(0, py - 4), 36, 10).data; let r = 0, g = 0, b = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
      const base = '#' + ((1 << 24) | (Math.round(r / n) << 16) | (Math.round(g / n) << 8) | Math.round(b / n)).toString(16).slice(1);
      out.push([mixHex(base, '#0a0818', 0.42), mixHex(base, '#ffffff', 0.05), mixHex(base, '#ffffff', 0.2)]);
    }
    platCache[key] = out; return out;
  };
  Art.BW = BW; Art.BH = BH; Art.SCENES = SCENES;
})();
