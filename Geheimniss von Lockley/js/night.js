/* Nebelband – Blut & Asche: Nachtwelt, viktorianische Bauten, Gaslaternen und Licht */
(function () {
  'use strict';
  const NB = (window.NB = window.NB || {});
  const Art = NB.Art;
  const T = Art.T;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const rng = Art.rng;
  T.STREET = 24;

  /* ===== 1) NACHTFÄRBUNG: Mondlicht über der ganzen Welt ===== */
  // Multipliziert jede Farbe mit Nachtblau und hebt die Schatten ins Blaugrüne.
  function nightify(src, tint) {
    const m = tint || [0.40, 0.45, 0.62, 8, 10, 28];
    const c = mk(src.width, src.height), x = c.getContext('2d');
    x.imageSmoothingEnabled = false; x.drawImage(src, 0, 0);
    const img = x.getImageData(0, 0, c.width, c.height), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      d[i] = Math.min(255, d[i] * m[0] + m[3]); d[i + 1] = Math.min(255, d[i + 1] * m[1] + m[4]); d[i + 2] = Math.min(255, d[i + 2] * m[2] + m[5]);
    }
    x.putImageData(img, 0, 0); return c;
  }

  function tile32(seed, draw) {
    const c = mk(32, 32), x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    const P = {
      r(a, b, w, h, col) { x.fillStyle = col; x.fillRect(a, b, w, h); },
      px(a, b, col) { x.fillStyle = col; x.fillRect(a, b, 1, 1); },
      R: rng(seed)
    };
    draw(P); return c;
  }

  /* ===== 2) STRASSENPFLASTER (Kopfsteinpflaster) ===== */
  function tStreet(P) {
    P.r(0, 0, 32, 32, '#6f7286');
    const tones = ['#a7a8b8', '#9c9eb0', '#b2b2c0', '#9396a8', '#a0a0b4'];
    for (let row = 0; row < 4; row++) {
      const y = row * 8, off = row % 2 ? -7 : 0;
      for (let bx = off; bx < 32; bx += 14) {
        const w = 12 + ((P.R() * 2) | 0), x0 = Math.max(1, bx + 1), x1 = Math.min(31, bx + w - 1);
        if (x1 - x0 < 3) continue;
        const col = tones[(P.R() * tones.length) | 0];
        P.r(x0 + 1, y + 1, x1 - x0 - 1, 6, col);
        P.r(x0, y + 2, x1 - x0 + 1, 4, col);
        P.r(x0 + 1, y + 1, x1 - x0 - 1, 1, '#c6c6d2'); P.px(x0, y + 2, '#c6c6d2');
        P.r(x0 + 1, y + 6, x1 - x0 - 1, 1, '#6e7086'); P.r(x0, y + 5, x1 - x0 + 1, 1, '#7e8096');
        if (P.R() > 0.55) P.px(x0 + 3 + ((P.R() * 8) | 0), y + 4, '#7e8096');
        if (P.R() > 0.85) P.px(x0 + 4, y + 3, '#c8c8d4');
      }
    }
  }
  Art.tiles[T.STREET] = [1, 2, 3].map((s) => tile32(s * 211, tStreet));
  Art.decor[T.STREET] = [
    tile32(311, (P) => { // Regenpfütze mit Mondreflex
      P.r(7, 16, 16, 6, '#2e3554'); P.r(5, 18, 20, 3, '#2e3554'); P.r(8, 15, 13, 1, '#3e4a70'); P.r(10, 17, 8, 1, '#7fa8d8'); P.r(17, 19, 4, 1, '#5a7aa8'); P.px(12, 18, '#c8e4ff');
    }),
    tile32(312, (P) => { // nasses Laub
      P.r(9, 12, 4, 2, '#6a5a3a'); P.px(10, 11, '#8a7448'); P.r(19, 21, 4, 2, '#7a4a3e'); P.px(20, 20, '#a86a4e'); P.r(13, 24, 3, 1, '#4a5a3a'); P.px(6, 19, '#8a8a5a');
    })
  ];

  // Bestehende Kacheln, Deko, Baumkronen und Wegränder in Nachtfarben umfärben
  for (const id of Object.keys(Art.tiles)) {
    if (String(id) === String(T.STREET)) continue;
    Art.tiles[id] = Art.tiles[id].map((c) => nightify(c));
  }
  for (const id of Object.keys(Art.decor)) {
    if (String(id) === String(T.STREET)) continue;
    Art.decor[id] = Art.decor[id].map((c) => nightify(c));
  }
  for (const id of Object.keys(Art.canopy)) Art.canopy[id] = Art.canopy[id].map((c) => nightify(c));

  /* ===== 2b) FELSENPLATTFORM (Erhöhung auf den Routen, für Späher und Felsvorsprünge) ===== */
  T.LEDGE = 25;
  function tLedge(P) {
    P.r(0, 0, 32, 32, '#56607f');
    P.r(0, 0, 32, 2, '#8d98b8'); P.r(0, 2, 32, 2, '#6f7a9a'); P.r(0, 29, 32, 3, '#2a3049'); P.r(0, 27, 32, 2, '#3a4160');
    for (const [x, y, w, h, c] of [[3, 6, 11, 9, '#7682a4'], [17, 5, 12, 10, '#727e9f'], [5, 18, 12, 8, '#737fa0'], [19, 18, 10, 8, '#7a86a6']]) {
      P.r(x, y, w, h, c); P.r(x + 1, y + 1, w - 2, h - 3, '#8a96b6'); P.r(x + 1, y + 1, w - 2, 1, '#aab5d2'); P.px(x + w - 2, y + h - 2, '#636e90');
    }
    P.r(15, 4, 2, 24, '#383f5e'); P.r(2, 16, 27, 2, '#383f5e'); P.r(16, 5, 1, 22, '#9aa5c4'); P.r(3, 17, 26, 1, '#9aa5c4');
    const R = P.R; for (let i = 0; i < 5; i++) { const x = 3 + ((R() * 24) | 0), y = 4 + ((R() * 22) | 0); P.r(x, y, 2 + ((R() * 2) | 0), 1, '#3f5c58'); }
    for (let i = 0; i < 4; i++) P.px(2 + ((R() * 28) | 0), 3 + ((R() * 24) | 0), '#c2cce4');
  }
  Art.tiles[T.LEDGE] = [11, 29, 47].map((s) => tile32(s * 173, tLedge));
  Art.decor[T.LEDGE] = [tile32(411, (P) => { P.r(10, 20, 4, 2, '#6f7a9a'); P.r(14, 25, 3, 2, '#5c6788'); P.px(11, 19, '#b6c0da'); })];

  const origEdge = Art.edgeTile;
  const edgeCache = {};
  Art.edgeTile = function (id, mask) {
    const k = id + '_' + mask;
    if (edgeCache[k]) return edgeCache[k];
    edgeCache[k] = nightify(origEdge(id === T.STREET ? T.PLAZA : id, mask));
    return edgeCache[k];
  };

  /* ===== 3) HÄUSER: viktorianische Nachtfassaden mit warmen Fenstern ===== */
  const HP = {
    slate:  { roof: '#242c48', roofD: '#161c30', roofL: '#42507a', wall: '#3c4562', wallD: '#2a314a', wallL: '#58638e', trim: '#6c7696', trimD: '#3c445c', base: '#232a3c', baseL: '#4a5474', baseD: '#151a2a', win: '#ffd078', winL: '#fff3c4', winD: '#c98a3a', door: '#3a2a24', doorL: '#5e4432', doorD: '#1f1614', iron: '#12111c', brass: '#e0b45a', ivy: '#2f5240', ivyD: '#1e362c', ink: '#0c0a16' },
    sand:   { roof: '#3c2632', roofD: '#251720', roofL: '#603e4c', wall: '#5c4c46', wallD: '#3e3234', wallL: '#7e6a5c', trim: '#8e8072', trimD: '#4c423e', base: '#2e2830', baseL: '#5c5262', baseD: '#1a1620', win: '#ffd27a', winL: '#fff4c4', winD: '#c98a3a', door: '#40261e', doorL: '#6a4030', doorD: '#221410', iron: '#14121c', brass: '#e8bc60', ivy: '#314a3a', ivyD: '#20322a', ink: '#0c0a16' },
    brick:  { roof: '#1e2638', roofD: '#121826', roofL: '#384664', wall: '#5a363c', wallD: '#3c232c', wallL: '#7a4e4e', trim: '#7e6c68', trimD: '#443a3c', base: '#27222c', baseL: '#584e5e', baseD: '#15131c', win: '#ffcb70', winL: '#fff0b8', winD: '#c08034', door: '#3a2a20', doorL: '#5e4430', doorD: '#1e1510', iron: '#12111a', brass: '#e2b658', ivy: '#2b4a3a', ivyD: '#1c3028', ink: '#0c0a16' },
    soot:   { roof: '#20222e', roofD: '#14151e', roofL: '#3e4258', wall: '#363b4c', wallD: '#262a38', wallL: '#4e566c', trim: '#60667a', trimD: '#363a4a', base: '#1e2130', baseL: '#464c62', baseD: '#121420', win: '#ffc96c', winL: '#ffeeb4', winD: '#b87c34', door: '#33241e', doorL: '#53392c', doorD: '#1a1210', iron: '#101018', brass: '#dcae54', ivy: '#274436', ivyD: '#1a2e26', ink: '#0b0a14' },
    moss:   { roof: '#2a3c36', roofD: '#1a2824', roofL: '#486450', wall: '#434a4c', wallD: '#2c3337', wallL: '#606c68', trim: '#707c72', trimD: '#3e4842', base: '#22282c', baseL: '#4c565a', baseD: '#141a1e', win: '#ffd078', winL: '#fff2be', winD: '#c48a3a', door: '#342a20', doorL: '#56422e', doorD: '#1a1410', iron: '#0f1214', brass: '#dcae54', ivy: '#3e6642', ivyD: '#27442e', ink: '#0a0c0e' },
    copper: { roof: '#204e48', roofD: '#12322e', roofL: '#3c7a6c', wall: '#39434f', wallD: '#262f39', wallL: '#546270', trim: '#687882', trimD: '#3a4650', base: '#1e2630', baseL: '#485460', baseD: '#121820', win: '#ffcf78', winL: '#fff2c0', winD: '#c98a3a', door: '#33261e', doorL: '#563c2a', doorD: '#1a1210', iron: '#101418', brass: '#e0b45a', ivy: '#2e5246', ivyD: '#1e362e', ink: '#0a0e10' },
    harbor: { roof: '#1c404e', roofD: '#102834', roofL: '#36687c', wall: '#3b465a', wallD: '#283140', wallL: '#56647e', trim: '#6c7c90', trimD: '#3c4858', base: '#1f2836', baseL: '#4a586c', baseD: '#121822', win: '#ffcb6e', winL: '#fff0b8', winD: '#c48434', door: '#2e2622', doorL: '#4e3e34', doorD: '#181210', iron: '#0f1218', brass: '#e0b45a', ivy: '#2c4e46', ivyD: '#1c342e', ink: '#0a0c12' },
    teal:   { roof: '#224852', roofD: '#122c34', roofL: '#3c7282', wall: '#403b4c', wallD: '#2a2735', wallL: '#5e586e', trim: '#727a8a', trimD: '#3e4452', base: '#222634', baseL: '#4c5468', baseD: '#141822', win: '#ffd27a', winL: '#fff4c4', winD: '#c98a3a', door: '#36241e', doorL: '#5a3c2a', doorD: '#1a1210', iron: '#101018', brass: '#e0b45a', ivy: '#2e4a44', ivyD: '#1e322e', ink: '#0a0c12' },
    ice:    { roof: '#2a3c62', roofD: '#1a2742', roofL: '#5a7cae', wall: '#485674', wallD: '#303c55', wallL: '#6c80a2', trim: '#8498b6', trimD: '#485672', base: '#242c40', baseL: '#586888', baseD: '#141a2a', win: '#ffe09a', winL: '#fff8da', winD: '#d09a4a', door: '#2c2c3c', doorL: '#4c4e66', doorD: '#171826', iron: '#10121e', brass: '#d8c07a', ivy: '#3a5670', ivyD: '#243a52', snow: true, ink: '#0a0c16' },
    frost:  { roof: '#263a5c', roofD: '#17263e', roofL: '#38729e', wall: '#3f4b68', wallD: '#2a344a', wallL: '#60769a', trim: '#788aaa', trimD: '#404e68', base: '#20283a', baseL: '#4e5e7e', baseD: '#121828', win: '#ffd98a', winL: '#fff6d0', winD: '#c89444', door: '#2c2a38', doorL: '#4c4a62', doorD: '#161624', iron: '#0f111c', brass: '#d4bc78', ivy: '#3a5874', ivyD: '#243c56', snow: true, ink: '#0a0c16' },
    dune:   { roof: '#1e4658', roofD: '#122c3a', roofL: '#356e84', wall: '#4e5866', wallD: '#343c48', wallL: '#6e7c8c', trim: '#8a98a4', trimD: '#48525e', base: '#262e38', baseL: '#566272', baseD: '#141a22', win: '#ffd688', winL: '#fff4cc', winD: '#c89044', door: '#3a3028', doorL: '#5c4a3a', doorD: '#1e1814', iron: '#0f141a', brass: '#e0b45a', ivy: '#35564c', ivyD: '#223a34', ink: '#0a0e14', kind: 'coast' },
    drift:  { roof: '#22485e', roofD: '#14303e', roofL: '#3c708c', wall: '#4b5262', wallD: '#323846', wallL: '#6a7486', trim: '#8492a2', trimD: '#444e5c', base: '#242c3a', baseL: '#50607a', baseD: '#121822', win: '#ffd688', winL: '#fff4cc', winD: '#c89044', door: '#342e2a', doorL: '#56483c', doorD: '#1a1614', iron: '#0f141a', brass: '#e0b45a', ivy: '#35564c', ivyD: '#223a34', ink: '#0a0e14', kind: 'coast' },
    thatch: { roof: '#6a5a34', roofD: '#463a20', roofL: '#9a8450', wall: '#56504a', wallD: '#3a3532', wallL: '#766c62', trim: '#8a8074', trimD: '#4c453e', base: '#2e2a28', baseL: '#5e5852', baseD: '#1a1716', win: '#ffd27a', winL: '#fff2c4', winD: '#c98a3a', door: '#3c2a1e', doorL: '#604430', doorD: '#1e140e', iron: '#14110f', brass: '#e0b45a', ivy: '#3c5a3c', ivyD: '#263c28', ink: '#0c0a08', kind: 'thatch' },
    heather:{ roof: '#5e5038', roofD: '#3c3222', roofL: '#8c7a52', wall: '#4a464e', wallD: '#322f36', wallL: '#6c6670', trim: '#807a80', trimD: '#443e46', base: '#28262c', baseL: '#585660', baseD: '#161418', win: '#ffd27a', winL: '#fff2c4', winD: '#c98a3a', door: '#382a22', doorL: '#5a4234', doorD: '#1c140e', iron: '#131114', brass: '#e0b45a', ivy: '#40563e', ivyD: '#28382a', ink: '#0b0a0a', kind: 'thatch' },
    basalt: { roof: '#1c1d26', roofD: '#101118', roofL: '#343646', wall: '#2e303c', wallD: '#1e2029', wallL: '#484c5e', trim: '#5a5e70', trimD: '#2c2e3a', base: '#16171e', baseL: '#3c4050', baseD: '#0c0d12', win: '#ffb258', winL: '#ffe2a8', winD: '#c05a20', door: '#241c1c', doorL: '#3e2e2c', doorD: '#120c0c', iron: '#0c0c12', brass: '#ffb258', ivy: '#4a3a32', ivyD: '#2e221c', ink: '#08080c', kind: 'ash' },
    forge:  { roof: '#262028', roofD: '#16121a', roofL: '#463a44', wall: '#3a2f30', wallD: '#261e20', wallL: '#584848', trim: '#6a5c58', trimD: '#342c2a', base: '#1c1518', baseL: '#463a3e', baseD: '#0e0a0c', win: '#ff9a40', winL: '#ffe0a0', winD: '#c04814', door: '#2a1c18', doorL: '#48302a', doorD: '#140c0a', iron: '#0e0c10', brass: '#ffb258', ivy: '#42302c', ivyD: '#281c1a', ink: '#08070a', kind: 'ash' },
    spore:  { roof: '#4a2e66', roofD: '#2c1a42', roofL: '#7a54a0', wall: '#6a6478', wallD: '#484454', wallL: '#8c86a0', trim: '#a29ab4', trimD: '#565264', base: '#34303e', baseL: '#6c6680', baseD: '#1e1c26', win: '#c8f4ff', winL: '#f2feff', winD: '#5ab0c8', door: '#3a2e44', doorL: '#5c4a6a', doorD: '#1e1826', iron: '#14121c', brass: '#e8c878', ivy: '#4a7a72', ivyD: '#2e4e4a', ink: '#0a0912', kind: 'spore' },
    glow:   { roof: '#1e5a58', roofD: '#103634', roofL: '#36908a', wall: '#585c70', wallD: '#3a3e50', wallL: '#7c8298', trim: '#94a0b0', trimD: '#4c5668', base: '#2a2c3a', baseL: '#5c6478', baseD: '#161822', win: '#ffe28a', winL: '#fff6cc', winD: '#c48c3a', door: '#2c3240', doorL: '#48526a', doorD: '#161a26', iron: '#0e1218', brass: '#e8c878', ivy: '#3e6e6a', ivyD: '#284a4a', ink: '#090b12', kind: 'spore' }
  };

  function buildGothicHouse(pal, cols, variant, seed) {
    const W = cols * 16, H = 96, cx = W >> 1;
    return Art.pixelSprite(W, H, (P) => {
      const R = rng(seed);
      const r = (x, y, w, h, c) => P.r(x, y, w, h, c), px = (x, y, c) => P.px(x, y, c);
      /* Schornsteine */
      for (const chx of [Math.floor(W * 0.22), Math.floor(W * 0.72)]) {
        const cy0 = variant === 1 ? 10 : 2;
        r(chx, cy0, 5, 34, pal.wallD); r(chx, cy0, 2, 34, pal.wall); r(chx - 1, cy0 - 1, 7, 2, pal.trim); px(chx + 1, cy0 - 2, pal.roofD);
        if (pal.snow) r(chx - 1, cy0 - 2, 7, 2, '#dbe8f8');
      }
      /* Dach */
      if (variant === 0) {
        const apex = 8, eave = 56;
        for (let y = apex; y < eave; y++) {
          const k = (y - apex) / (eave - apex), hw = Math.round(2 + k * (W / 2 - 1));
          r(cx - hw, y, hw * 2, 1, pal.roof);
          if ((y - apex) % 4 === 0) for (let x = cx - hw + 2; x < cx + hw - 2; x += 5) { px(x + ((y >> 2) & 1 ? 2 : 0), y + 1, pal.roofL); px(x + 2, y + 2, pal.roofD); }
          r(cx - hw, y, Math.max(1, hw >> 2), 1, pal.roofL); r(cx + hw - Math.max(1, hw >> 2), y, Math.max(1, hw >> 2), 1, pal.roofD);
          px(cx - hw - 1, y, pal.trimD); px(cx + hw + 1, y, pal.trimD);
        }
        r(cx - 1, apex - 6, 2, 8, pal.iron); px(cx - 2, apex - 4, pal.iron); px(cx + 2, apex - 6, pal.iron); r(cx - 2, apex - 2, 5, 2, pal.roofD);
        // Ziergiebel-Fenster
        const gy = 28;
        r(cx - 5, gy, 10, 15, pal.trimD); r(cx - 4, gy + 2, 8, 12, pal.winD); r(cx - 4, gy + 2, 8, 4, pal.win); r(cx - 2, gy, 5, 2, pal.trimD);
        r(cx - 1, gy + 2, 1, 12, pal.iron); r(cx - 4, gy + 8, 8, 1, pal.iron); px(cx - 2, gy + 4, pal.winL); px(cx + 1, gy + 9, pal.winL);
        if (pal.snow) { for (let k = 0; k < 5; k++) { const yy = apex + 2 + k * 3, hw = Math.round(2 + (k * 3 / (eave - apex)) * (W / 2 - 1)); r(cx - hw + 1, yy, Math.min(6, hw), 2, '#dbe8f8'); r(cx + hw - 4, yy + 1, 3, 1, '#c8d8ee'); } r(cx - 1, apex - 7, 3, 2, '#f2fbff'); }
      } else if (variant === 1) {
        const top = 14, eave = 56, inset = 6;
        for (let y = top; y < eave; y++) {
          const k = (y - top) / (eave - top), hw = Math.floor(inset + k * (W / 2 - inset));
          r(cx - hw, y, hw * 2, 1, pal.roof);
          if ((y - top) % 3 === 0) for (let x = cx - hw + 2; x < cx + hw - 2; x += 6) r(x, y, 2, 1, (((x >> 3) & 1) ? pal.roofD : pal.roofL));
          r(cx - hw, y, 2, 1, pal.roofL); r(cx + hw - 2, y, 2, 1, pal.roofD);
        }
        r(cx - Math.floor(W / 2 - inset), top, Math.floor(W - inset * 2), 2, pal.trimD); r(cx - Math.floor(W / 2 - inset), top, Math.floor(W - inset * 2), 1, pal.roofL);
        r(inset - 1, eave - 2, W - 2 * (inset - 1), 3, pal.trim); r(inset - 1, eave, W - 2 * (inset - 1), 1, pal.trimD);
        const dw = cols === 4 ? 14 : 12;
        for (let k = 0; k < 5; k++) r(cx - (dw >> 1) + k, 33 - k, dw - 2 * k, 1, k < 2 ? pal.roofL : pal.roofD);
        r(cx - (dw >> 1) + 1, 34, dw - 2, 14, pal.wallD); r(cx - 4, 36, 8, 9, pal.win); r(cx - 4, 36, 8, 2, pal.winL); r(cx, 36, 1, 9, pal.iron); r(cx - 4, 41, 8, 1, pal.iron);
        r(cx - 1, 6, 2, 8, pal.iron); r(cx - 4, 9, 3, 1, pal.iron); r(cx + 2, 9, 3, 1, pal.iron);
        if (pal.snow) { r(cx - Math.floor(W / 2 - inset) + 1, top, Math.floor(W - inset * 2) - 2, 2, '#dbe8f8'); r(cx - (dw >> 1), 33, dw, 1, '#eef8ff'); for (let x = 3; x < W - 4; x += 8) r(x, 32 - ((x * 7 + seed) % 5), 5, 1, '#dbe8f8'); }
      } else {
        for (let y = 22; y < 56; y++) { const k = (y - 22) / 34, hw = Math.round(4 + k * (W / 2 - 2)); r(cx - hw, y, hw * 2, 1, pal.roof); if (y % 4 === 0) for (let x = cx - hw + 2; x < cx + hw - 2; x += 6) px(x, y + 1, pal.roofL); r(cx - hw, y, 2, 1, pal.roofL); r(cx + hw - 2, y, 2, 1, pal.roofD); }
        r(2, 55, W - 4, 2, pal.trimD); r(cx - 1, 14, 2, 9, pal.iron); px(cx - 3, 17, pal.iron); px(cx + 3, 16, pal.iron);
        // Eckturm
        const tx = 2, tw = 14, tcx = tx + 7;
        r(tx, 34, tw, 61, pal.wall); r(tx, 34, tw, 1, pal.wallL); r(tx + tw - 2, 36, 2, 59, pal.wallD); r(tx, 34, 2, 61, pal.wallL);
        for (let k = 0; k < 8; k++) { r(tx + 1 - Math.min(k, 1), 33 - k, tw - 2 + 2 * Math.min(k, 1), 1, pal.roof); if (k % 2 === 0) px(tx + 3 + k, 33 - k, pal.roofL); }
        r(tcx - 1, 7, 2, 19, pal.iron); px(tcx - 3, 10, pal.iron); px(tcx + 3, 12, pal.iron); r(tcx - 4, 24, 9, 2, pal.roofD);
        r(tcx - 3, 44, 6, 12, pal.win); r(tcx - 3, 44, 6, 2, pal.winL); r(tcx, 44, 1, 12, pal.iron); r(tcx - 3, 49, 6, 1, pal.iron);
        if (pal.snow) { r(tx + 1, 31, tw - 2, 2, '#dbe8f8'); r(tcx - 3, 11, 6, 2, '#dbe8f8'); }
      }
      /* Mauerwerk */
      const wallTop = 56;
      r(1, wallTop, W - 2, H - wallTop - 1, pal.wall);
      for (let y = wallTop + 5; y < H - 3; y += 6) r(1, y, W - 2, 1, pal.wallD);
      for (let y = wallTop + 2; y < H - 3; y += 6) for (let x = 3 + ((y / 6 | 0) % 2 ? 4 : 0); x < W - 3; x += 10) px(x, y, pal.wallD);
      for (let i = 0; i < 18; i++) px(2 + ((R() * (W - 4)) | 0), wallTop + 2 + ((R() * (H - wallTop - 6)) | 0), R() > 0.5 ? pal.wallL : pal.wallD);
      // Traufe
      r(0, wallTop - 2, W, 3, pal.trim); r(0, wallTop, W, 1, pal.trimD); r(1, wallTop + 1, W - 2, 2, pal.wallD);
      if (pal.snow) { r(0, wallTop - 3, W, 1, '#dbe8f8'); for (let x = 2; x < W - 2; x += 5) px(x, wallTop - 2, '#f2fbff'); }
      // Sockel
      r(1, H - 9, W - 2, 8, pal.base); r(1, H - 9, W - 2, 1, pal.baseL); r(1, H - 3, W - 2, 2, pal.baseD);
      // Spitzbogenfenster
      const winTop = 64, winBot = 87;
      const archWindow = (wx, ww) => {
        const wh = winBot - winTop;
        r(wx, winTop + 3, ww, wh - 3, pal.trim); r(wx + 1, winTop + 2, ww - 2, 1, pal.trim); r(wx + 2, winTop + 1, ww - 4, 1, pal.trim); r(wx + 3, winTop, ww - 6, 1, pal.trim);
        r(wx + 2, winTop + 3, ww - 4, wh - 6, pal.winD); r(wx + 2, winTop + 3, ww - 4, 4, pal.win); r(wx + 3, winTop + 2, ww - 6, 1, pal.winL);
        r(wx + (ww >> 1), winTop + 2, 1, wh - 4, pal.iron); r(wx + 2, winTop + 10, ww - 4, 1, pal.iron); r(wx + 2, winTop + 16, ww - 4, 1, pal.iron);
        px(wx + 3, winTop + 5, pal.winL); px(wx + 4, winTop + 6, pal.winL); px(wx + ww - 4, winTop + 11, pal.win); px(wx + 3, winTop + 13, pal.winL);
        r(wx - 1, winBot - 2, ww + 2, 2, pal.iron); r(wx - 1, winBot - 2, ww + 2, 1, pal.trimD);
        if (pal.snow) r(wx - 1, winBot - 3, ww + 2, 1, '#eef8ff');
      };
      if (cols === 4) { archWindow(7, 12); archWindow(W - 19, 12); }
      else { archWindow(4, 11); archWindow(W - 15, 11); }
      // Tür mit Bogen, Oberlicht und Laterne
      const doorW = 12, dx = cx - 6, dy = 66;
      r(dx - 2, dy - 2, doorW + 4, 31, pal.trim); r(dx - 1, dy - 3, doorW + 2, 1, pal.trim); r(dx - 3, dy - 4, doorW + 6, 2, pal.trimD);
      r(dx, dy + 2, doorW, 27, pal.door); r(dx + 1, dy + 1, doorW - 2, 1, pal.door); r(dx + 2, dy, doorW - 4, 1, pal.door);
      r(dx, dy + 3, 2, 26, pal.doorL); r(dx + doorW - 2, dy + 3, 2, 26, pal.doorD); r(dx + (doorW >> 1) - 1, dy + 3, 2, 26, pal.doorD); r(dx, dy + 15, doorW, 1, pal.doorD);
      r(dx + 2, dy + 5, doorW - 4, 6, pal.win); r(dx + 2, dy + 5, doorW - 4, 2, pal.winL); r(dx + (doorW >> 1) - 1, dy + 5, 1, 6, pal.iron);
      px(dx + doorW - 4, dy + 20, pal.brass); r(dx + 1, dy + 28, doorW - 2, 1, pal.doorD);
      r(cx, dy - 10, 1, 4, pal.iron); r(cx - 3, dy - 6, 7, 6, pal.iron); r(cx - 2, dy - 5, 5, 4, pal.win); r(cx, dy - 5, 1, 4, pal.iron); px(cx - 1, dy - 4, pal.winL);
      r(dx - 4, 92, doorW + 8, 2, pal.baseL); r(dx - 6, 94, doorW + 12, 2, pal.baseD);
      // Efeu an einer Seite
      const ivyX = variant === 0 ? 4 : W - 6, ivyTop = wallTop + 5 + ((R() * 8) | 0);
      for (let k = 0; k < 20; k++) { const iy = ivyTop + k * 2, ix = ivyX - ((R() * 4) | 0); if (iy < H - 12) { r(ix, iy, 2, 2, k % 3 ? pal.ivy : pal.ivyD); if (R() > 0.5) px(ix - 1, iy + 1, pal.ivy); } }
      // Besondere Bauweisen der vier neuen Städte
      if (pal.kind === 'coast') {
        for (let y = wallTop + 4; y < H - 10; y += 5) r(2, y, W - 4, 1, pal.wallD);
        for (let y = wallTop + 6; y < H - 10; y += 5) for (let x = 3; x < W - 4; x += 7) px(x, y, pal.wallL);
        r(W - 12, wallTop + 10, 5, 5, pal.brass); r(W - 11, wallTop + 11, 3, 3, pal.iron);
        r(cx - 3, 58, 2, 3, pal.iron); r(cx + 2, 58, 2, 3, pal.iron); r(cx - 4, 60, 9, 1, pal.iron);
      } else if (pal.kind === 'thatch') {
        for (let y = 20; y < 55; y += 3) for (let x = 2 + ((y >> 1) & 3); x < W - 3; x += 6) r(x, y, 3, 1, (y % 2 ? pal.roofL : pal.roofD));
        for (let x = 1; x < W - 2; x += 3) r(x, 56, 2, 1 + ((x * 7 + seed) % 2), pal.roofD);
        r(3, wallTop + 8, W - 6, 1, pal.wallD); r(3, wallTop + 16, W - 6, 1, pal.wallD); r(3, wallTop + 24, W - 6, 1, pal.wallD);
        for (let y = wallTop + 2; y < H - 10; y += 8) for (let x = 4 + (((y / 8) | 0) % 2 ? 5 : 0); x < W - 4; x += 10) { r(x, y, 1, 8, pal.wallD); px(x, y, pal.wallL); }
      } else if (pal.kind === 'ash') {
        for (let i = 0; i < 5; i++) { const ex = 4 + ((R() * (W - 8)) | 0), ey = wallTop + 4 + ((R() * (H - wallTop - 16)) | 0); let xx = ex, yy = ey; for (let k = 0; k < 7; k++) { px(xx, yy, k < 3 ? '#ff9a3a' : '#ffcf6a'); px(xx + (k % 2), yy, '#ff7a2a'); xx += R() > 0.5 ? 1 : 0; yy += 1; } }
        for (let y = wallTop + 3; y < H - 12; y += 8) r(2, y, W - 4, 1, '#1a1418');
        for (const dx of [Math.floor(W * 0.2), Math.floor(W * 0.75)]) { r(dx, 2, 4, 30, pal.base); r(dx, 2, 1, 30, pal.baseL); r(dx - 1, 1, 6, 2, pal.trim); px(dx + 1, 3, '#ff8a3a'); }
      } else if (pal.kind === 'spore') {
        const capBase = 58;
        for (let y = 16; y < capBase; y++) { const k = (y - 16) / (capBase - 16), hw = Math.round(3 + Math.sqrt(Math.max(0, 1 - Math.pow(1 - k, 2))) * (W / 2 + 1)); r(cx - hw, y, hw * 2, 1, k < 0.3 ? pal.roofL : (y % 4 === 0 ? pal.roofD : pal.roof)); r(cx - hw, y, 2, 1, pal.roofL); r(cx + hw - 2, y, 2, 1, pal.roofD); }
        r(cx - (W >> 1) - 1, capBase - 3, W + 2, 3, pal.roofD); r(cx - (W >> 1) - 2, capBase - 1, W + 4, 2, pal.wallD);
        for (const [dx2, dy, sr] of [[-W * 0.26, 38, 4], [W * 0.22, 30, 3], [W * 0.05, 46, 3], [W * 0.34, 46, 2], [-W * 0.36, 48, 2]]) {
          const sx = Math.round(cx + dx2), sy = Math.round(dy);
          for (let y = -sr; y <= sr; y++) for (let x = -sr; x <= sr; x++) if (x * x + y * y <= sr * sr) px(sx + x, sy + y, x * x + y * y < sr * sr * 0.4 ? '#d8fff6' : '#8fe6d8');
        }
        for (let y = wallTop + 6; y < H - 10; y += 9) r(2, y, W - 4, 1, pal.wallD);
        for (let k = 0; k < 5; k++) { const mx = 3 + ((R() * (W - 6)) | 0), my = wallTop + 2 + ((R() * (H - wallTop - 14)) | 0); r(mx, my, 1, 2, pal.ivy); px(mx, my, '#8fe6d8'); }
      }
      // Ecken
      r(1, wallTop, 1, H - wallTop - 1, pal.ink); r(W - 2, wallTop, 1, H - wallTop - 1, pal.ink);
    }, '#0c0a16');
  }

  /* ===== 4) WAHRZEICHEN: Kathedrale, Abtei, Gilde mit Uhr, Eisenzitadelle ===== */
  function buildLandmark(id) {
    const pal = id === 'nebelhain' ? HP.slate : id === 'kiefernklamm' ? HP.moss : id === 'moorfurt' ? HP.harbor : HP.ice;
    return Art.pixelSprite(128, 160, (P) => {
      const R = rng(900 + id.length * 17);
      const r = (x, y, w, h, c) => P.r(x, y, w, h, c), px = (x, y, c) => P.px(x, y, c);
      /* Stufen und Sockel */
      r(6, 150, 116, 3, pal.baseL); r(4, 153, 120, 3, pal.base); r(2, 156, 124, 3, pal.baseD); r(2, 156, 124, 1, pal.trimD);
      /* Seitenschiffe */
      const wallTop = 92;
      r(20, wallTop, 88, 60, pal.wall);
      for (let y = wallTop + 4; y < 150; y += 6) r(20, y, 88, 1, pal.wallD);
      for (let i = 0; i < 70; i++) px(22 + ((R() * 84) | 0), wallTop + 2 + ((R() * 54) | 0), R() > 0.5 ? pal.wallL : pal.wallD);
      for (const bx of [18, 40, 82, 104]) { r(bx, wallTop + 2, 6, 58, pal.wallD); r(bx, wallTop + 2, 2, 58, pal.wallL); r(bx - 1, wallTop - 2, 8, 4, pal.trim); r(bx + 1, wallTop - 2, 1, 4, pal.trimD); }
      for (const [rx, rw] of [[16, 28], [84, 28]]) { for (let k = 0; k < 10; k++) r(rx + (k >> 1), wallTop - 16 + k * 2, rw - k, 2, k % 2 ? pal.roofD : pal.roof); r(rx + 2, wallTop - 17, rw - 4, 2, pal.roofL); }
      /* Seitentürme mit Spitzhelmen */
      const towerTop = id === 'kiefernklamm' ? 56 : 44;
      for (const [tx, tw] of [[8, 26], [94, 26]]) {
        const cxT = tx + (tw >> 1);
        r(tx, towerTop, tw, 152 - towerTop, pal.wall); r(tx, towerTop, tw, 2, pal.trim); r(tx, towerTop, 2, 152 - towerTop, pal.wallL); r(tx + tw - 2, towerTop, 2, 152 - towerTop, pal.wallD);
        for (let y = towerTop + 6; y < 150; y += 7) r(tx + 1, y, tw - 2, 1, pal.wallD);
        for (let i = 0; i < 16; i++) px(tx + 3 + ((R() * (tw - 6)) | 0), towerTop + 4 + ((R() * (144 - towerTop)) | 0), R() > 0.5 ? pal.wallL : pal.wallD);
        r(tx - 2, towerTop - 3, tw + 4, 4, pal.trim); r(tx - 2, towerTop - 1, tw + 4, 2, pal.trimD);
        for (let bx = tx - 2; bx < tx + tw + 1; bx += 5) r(bx, towerTop - 6, 3, 3, pal.trim);
        const spTop = towerTop - 46, spBase = towerTop - 4;
        for (let y = spTop; y < spBase; y++) { const k = (y - spTop) / (spBase - spTop), hw = Math.round(1 + k * (tw / 2 - 2)); r(cxT - hw, y, hw * 2, 1, pal.roof); r(cxT - hw, y, Math.max(1, hw >> 1), 1, pal.roofL); r(cxT + hw - Math.max(1, hw >> 1), y, Math.max(1, hw >> 1), 1, pal.roofD); if ((y - spTop) % 4 === 0) for (let x = cxT - hw + 2; x < cxT + hw - 2; x += 5) px(x, y + 1, pal.roofD); }
        r(cxT - 1, spTop - 8, 2, 9, pal.iron); px(cxT - 3, spTop - 5, pal.iron); px(cxT + 3, spTop - 6, pal.iron); px(cxT, spTop - 9, pal.brass);
        if (pal.snow) { r(cxT - 3, spTop + 3, 7, 2, '#dbe8f8'); r(tx - 1, towerTop - 5, tw + 2, 2, '#dbe8f8'); }
        for (const wy of [towerTop + 12, towerTop + 34, towerTop + 56, towerTop + 78].filter((y) => y < 138)) {
          const ww = 6, wx = cxT - 3;
          r(wx - 1, wy, ww + 2, 12, pal.trimD); r(wx, wy + 2, ww, 10, pal.winD); r(wx, wy + 2, ww, 4, pal.win); r(wx + 1, wy + 1, ww - 2, 1, pal.win); r(wx + 1, wy, ww - 2, 1, pal.trim);
          r(wx + 2, wy + 2, 1, 10, pal.iron); r(wx, wy + 7, ww, 1, pal.iron); px(wx + 1, wy + 4, pal.winL);
        }
      }
      /* Zentralturm */
      const ct = 44, cw = 40, ccx = 64;
      r(ct, 30, cw, 122, pal.wall); r(ct, 30, cw, 2, pal.trim); r(ct, 30, 2, 122, pal.wallL); r(ct + cw - 2, 30, 2, 122, pal.wallD);
      for (let y = 38; y < 150; y += 7) r(ct + 1, y, cw - 2, 1, pal.wallD);
      for (let i = 0; i < 24; i++) px(ct + 3 + ((R() * (cw - 6)) | 0), 34 + ((R() * 114) | 0), R() > 0.5 ? pal.wallL : pal.wallD);
      r(ct - 3, 26, cw + 6, 5, pal.trim); r(ct - 3, 29, cw + 6, 2, pal.trimD);
      for (let bx = ct - 3; bx < ct + cw + 1; bx += 6) r(bx, 21, 3, 5, pal.trim);
      const topSpire = id === 'kiefernklamm' ? 0 : (id === 'graugrat' ? 2 : 4), baseSpire = 22;
      for (let y = topSpire; y < baseSpire; y++) { const k = (y - topSpire) / (baseSpire - topSpire), hw = Math.round(1 + k * (cw / 2 - 3)); r(ccx - hw, y, hw * 2, 1, pal.roof); r(ccx - hw, y, Math.max(1, hw >> 1), 1, pal.roofL); r(ccx + hw - Math.max(1, hw >> 1), y, Math.max(1, hw >> 1), 1, pal.roofD); if ((y - topSpire) % 4 === 0) for (let x = ccx - hw + 2; x < ccx + hw - 2; x += 5) px(x, y + 1, pal.roofD); }
      r(ccx - 1, topSpire - 2, 2, 8, pal.iron); px(ccx - 4, topSpire + 3, pal.iron); px(ccx + 4, topSpire + 4, pal.iron); px(ccx, topSpire - 3, pal.brass);
      if (pal.snow) { r(ccx - 5, topSpire + 6, 11, 2, '#dbe8f8'); r(ct - 2, 22, cw + 4, 2, '#dbe8f8'); }
      for (const dx of [-12, 0, 12]) { const wx = ccx + dx - 2; r(wx - 1, 40, 6, 14, pal.trimD); r(wx, 42, 4, 12, pal.winD); r(wx, 42, 4, 5, pal.win); r(wx + 1, 41, 2, 1, pal.win); r(wx + 1, 42, 1, 12, pal.iron); px(wx + 1, 44, pal.winL); }
      if (id === 'moorfurt') {
        /* Große Uhr */
        const ux = ccx, uy = 82;
        for (let dy = -15; dy <= 15; dy++) for (let dx = -15; dx <= 15; dx++) {
          const d2 = dx * dx + dy * dy; if (d2 > 225) continue;
          px(ux + dx, uy + dy, d2 >= 144 ? pal.trim : d2 >= 120 ? pal.trimD : d2 > 86 ? '#ffe8a8' : d2 > 40 ? '#ffd478' : '#fff2c0');
        }
        r(ux, uy - 12, 2, 13, pal.iron); r(ux, uy - 1, 2, 2, pal.iron); r(ux, uy, 11, 2, pal.iron); px(ux + 9, uy - 1, pal.iron); px(ux - 4, uy - 5, pal.iron); px(ux + 5, uy + 6, pal.iron); px(ux, uy, pal.brass);
      } else {
        /* Rosette */
        const ux = ccx, uy = 84, rr2 = 15;
        const gc = id === 'graugrat' ? ['#8fd8ff', '#c8f0ff', '#3a86c8'] : ['#ffb85c', '#ffe6a8', '#c9792e'];
        for (let dy = -rr2; dy <= rr2; dy++) for (let dx = -rr2; dx <= rr2; dx++) {
          const d2 = dx * dx + dy * dy, ang = Math.atan2(dy, dx);
          if (d2 > rr2 * rr2) continue;
          let c;
          if (d2 >= (rr2 - 1.5) * (rr2 - 1.5)) c = pal.trim;
          else if (d2 >= (rr2 - 4) * (rr2 - 4)) c = pal.trimD;
          else { const spoke = Math.abs(Math.sin(ang * 4)) < 0.16 || Math.abs(Math.sin(ang * 4)) > 0.98; c = spoke ? pal.iron : (d2 < 16 ? gc[1] : (d2 < 40 ? gc[0] : gc[2])); if (!spoke && Math.abs(d2 - 58) < 5) c = pal.iron; }
          px(ux + dx, uy + dy, c);
        }
        px(ux - 1, uy - 1, '#ffffff'); px(ux + 1, uy - 1, '#ffffff');
      }
      /* Schmale Spitzbogenfenster neben der Rosette */
      for (const fx of [37, 84]) {
        const wx = fx; r(wx - 1, 98, 8, 30, pal.trimD); r(wx, 100, 6, 26, pal.winD); r(wx, 100, 6, 8, pal.win); r(wx + 1, 99, 4, 1, pal.win); r(wx + 2, 100, 1, 26, pal.iron); r(wx, 108, 6, 1, pal.iron); r(wx, 118, 6, 1, pal.iron); px(wx + 1, 103, pal.winL); px(wx + 4, 113, pal.winL); r(wx - 1, 128, 8, 2, pal.trim);
      }
      /* Portale */
      const portal = (px0, w, yTop) => {
        r(px0 - 3, yTop - 6, w + 6, 3, pal.trim); r(px0 - 2, yTop - 3, w + 4, 2, pal.trimD);
        for (let k = 0; k < 8; k++) r(px0 + k, yTop + 2 - k, w - 2 * k, 1, pal.trim);
        for (let k = 0; k < 8; k++) r(px0 + k + 2, yTop + 3 - k, w - 2 * k - 4, 1, (k < 2) ? pal.winL : pal.win);
        r(px0, yTop + 3, w, 150 - (yTop + 3), pal.door); r(px0, yTop + 3, 4, 147 - yTop, pal.doorL); r(px0 + w - 4, yTop + 3, 4, 147 - yTop, pal.doorD);
        for (let x = px0 + 9; x < px0 + w - 4; x += 9) r(x, yTop + 3, 1, 147 - yTop, pal.iron);
        r(px0, yTop + 16, w, 2, pal.trimD); r(px0 + 2, yTop + 4, w - 4, 5, pal.winD); px(px0 + 4, yTop + 6, pal.winL);
        r(px0 - 4, 150, w + 8, 2, pal.baseL);
      };
      portal(53, 22, 128); portal(29, 14, 136); portal(85, 14, 136);
      /* Treppe zum Hauptportal */
      r(46, 154, 36, 2, pal.baseL); r(42, 156, 44, 2, pal.base); r(38, 158, 52, 2, pal.baseD);
      /* Ranken, Eis, Goldschmuck */
      if (id === 'kiefernklamm') {
        for (let i = 0; i < 90; i++) { const ix = (R() < 0.5 ? 8 + ((R() * 26) | 0) : 94 + ((R() * 26) | 0)), iy = 70 + ((R() * 80) | 0); px(ix, iy, R() > 0.4 ? '#3f6a48' : '#2a4a36'); }
        for (let i = 0; i < 30; i++) px(22 + ((R() * 84) | 0), 96 + ((R() * 46) | 0), R() > 0.5 ? '#3f6a48' : '#2a4a36');
      }
      if (id === 'graugrat') {
        for (let i = 0; i < 16; i++) { const ix = 22 + ((R() * 84) | 0); r(ix, 92, 2, 4 + ((R() * 6) | 0), '#c8e0f4'); px(ix, 92, '#f2fbff'); }
        r(20, 90, 88, 2, '#dbe8f8');
        for (let i = 0; i < 10; i++) { const ix = 10 + ((R() * 20) | 0); r(ix, 42, 2, 4 + ((R() * 4) | 0), '#dbe8f8'); r(ix + 96, 42, 2, 4 + ((R() * 4) | 0), '#dbe8f8'); }
      }
      if (id === 'nebelhain') {
        for (const gx of [44, 84]) for (let k = 0; k < 5; k++) px(gx, 60 + k * 3, pal.brass);
        r(ccx - 4, 102, 9, 2, pal.brass); px(ccx - 6, 103, pal.brass); px(ccx + 6, 103, pal.brass);
        for (let k = 0; k < 5; k++) { px(ccx - 8, 68 + k * 3, pal.brass); px(ccx + 8, 68 + k * 3, pal.brass); }
      }
      r(6, 150, 116, 1, pal.ink);
    }, '#08070f');
  }

  /* ===== 5) GASLATERNE ===== */
  function buildLamp(frame) {
    return Art.pixelSprite(12, 28, (P) => {
      const r = (x, y, w, h, c) => P.r(x, y, w, h, c), px = (x, y, c) => P.px(x, y, c);
      r(2, 25, 8, 2, '#1a1926'); r(3, 24, 6, 1, '#44435e'); r(3, 22, 6, 2, '#2c2b3e'); r(4, 20, 4, 2, '#1f1e2e');
      r(5, 10, 2, 11, '#222132'); r(5, 10, 1, 11, '#4a4866');
      r(2, 15, 8, 1, '#222132'); px(2, 14, '#3c3a56'); px(9, 14, '#3c3a56'); px(1, 13, '#222132'); px(10, 13, '#222132');
      r(4, 18, 4, 1, '#2c2b40');
      r(3, 2, 6, 8, '#252436'); r(2, 3, 8, 1, '#252436'); r(2, 8, 8, 1, '#252436'); r(2, 9, 8, 1, '#181724');
      r(4, 1, 4, 1, '#2c2b40'); r(5, 0, 2, 1, '#d8b45c');
      r(4, 3, 4, 5, frame ? '#ffdf8a' : '#ffd070'); r(5, 3, 2, 4, '#fff6c8'); px(4, 7, '#ffe6a0'); px(7, 4, '#ffb85c');
      r(5, 3, 1, 5, '#252436'); r(4, 6, 4, 1, '#252436');
    }, '#0a0812');
  }

  /* ===== 6) NACHTBRUNNEN (2 Bilder, fließendes Wasser) ===== */
  function buildFountainN(frame) {
    return Art.pixelSprite(32, 32, (P) => {
      const r = (x, y, w, h, c) => P.r(x, y, w, h, c), px = (x, y, c) => P.px(x, y, c);
      const f = frame ? 1 : 0;
      r(4, 29, 24, 2, '#10121e'); r(2, 27, 28, 2, '#181c2e');
      r(2, 21, 28, 7, '#2a3148'); r(3, 26, 26, 2, '#1c2234'); r(2, 21, 28, 1, '#4a5674');
      r(1, 17, 30, 5, '#3c4866'); r(2, 16, 28, 1, '#6a7898'); r(1, 20, 30, 1, '#1c2234');
      r(4, 17, 24, 2, '#245078'); r(6 + (f ? 3 : 0), 17, 7, 1, '#6fc8e4'); r(19 - (f ? 4 : 0), 18, 6, 1, '#58a8cc'); px(9 + (f ? 2 : 0), 17, '#c8f0ff'); px(22, 18, '#a8e4ff');
      // Becken und Säule
      r(13, 12, 6, 6, '#343c56'); r(14, 12, 2, 6, '#5a6688'); r(10, 11, 12, 2, '#3c4866'); r(10, 11, 12, 1, '#6a7898');
      // Steinerner Wächter (Wasserspeier-Figur)
      r(14, 3, 4, 8, '#48547a'); r(15, 2, 2, 1, '#6a7898'); r(15, 3, 1, 4, '#7a88ac');
      r(9, 5, 5, 2, '#3a4464'); r(18, 5, 5, 2, '#3a4464'); r(8, 4, 3, 1, '#556288'); r(21, 4, 3, 1, '#556288'); px(9, 6, '#5a688e'); px(21, 6, '#5a688e');
      r(13, 8, 6, 1, '#2c3450'); r(14, 1, 4, 1, '#d8b45c'); px(15, 0, '#fff0b0');
      // Wasserstrahlen
      const d = f ? 1 : 0;
      r(12, 12 + d, 1, 5, '#5ab4d8'); r(19, 13 - d, 1, 5, '#5ab4d8'); r(15, 11, 2, 6, '#7fd8f0'); px(16, 12, '#d8f8ff');
      px(11, 16 + d, '#bfeaff'); px(20, 16 - d, '#bfeaff'); px(8, 15, '#8fdcf4'); px(23, 15, '#8fdcf4');
      px(f ? 6 : 21, 12, '#fff2b0'); px(f ? 24 : 7, 13, '#fff2b0');
    }, '#0a0812');
  }

  /* ===== 7) PALETTEN, SÄTZE UND OBJEKTE ===== */
  const TOWN_PALS = {
    nebelhain: ['slate', 'sand', 'soot', 'slate', 'sand', 'brick', 'soot', 'slate', 'sand'],
    kiefernklamm: ['moss', 'copper', 'moss', 'brick', 'soot', 'moss', 'copper', 'slate', 'moss'],
    moorfurt: ['harbor', 'teal', 'brick', 'harbor', 'soot', 'teal', 'copper', 'brick', 'harbor'],
    graugrat: ['ice', 'frost', 'ice', 'frost', 'ice', 'frost', 'ice', 'frost', 'ice'],
    blackwater: ['dune', 'drift', 'dune', 'drift', 'dune', 'drift', 'dune', 'drift', 'dune'],
    thornbury: ['thatch', 'heather', 'thatch', 'heather', 'thatch', 'heather', 'thatch', 'heather', 'thatch'],
    ashford: ['basalt', 'forge', 'basalt', 'forge', 'basalt', 'forge', 'basalt', 'forge', 'basalt'],
    toadwick: ['spore', 'glow', 'spore', 'glow', 'spore', 'glow', 'spore', 'glow', 'spore']
  };
  const HOUSE_COLS = [4, 4, 3, 4, 4, 3, 4, 4, 4];
  const VIC = (Art.VIC = { houseSets: {}, roofCols: {}, houseCols: {}, lamp: [buildLamp(0), buildLamp(1)] });
  let seed = 400;
  for (const townId of Object.keys(TOWN_PALS)) {
    VIC.houseSets[townId] = [];
    TOWN_PALS[townId].forEach((palKey, i) => {
      const key = 'v_' + townId + '_' + i, cols = HOUSE_COLS[i], pal = HP[palKey];
      seed += 7;
      Art.objects.houses[key] = buildGothicHouse(pal, cols, i % 3, seed);
      VIC.houseSets[townId].push(key);
      VIC.roofCols[key] = [pal.roofL, pal.roofD];
      VIC.houseCols[key] = cols;
    });
  }
  for (const id of ['nebelhain', 'kiefernklamm', 'moorfurt', 'graugrat']) {
    Art.objects.houses['lm_' + id] = buildLandmark(id);
    const pal = id === 'nebelhain' ? HP.slate : id === 'kiefernklamm' ? HP.moss : id === 'moorfurt' ? HP.harbor : HP.ice;
    VIC.roofCols['lm_' + id] = [pal.roofL, pal.roofD];
    VIC.houseCols['lm_' + id] = 8;
  }
  Art.objects.fountain = [buildFountainN(0), buildFountainN(1)];
  Art.objects.sign = nightify(Art.objects.sign);

  /* ===== 8) LICHT, NEBEL UND VIGNETTE ===== */
  function radialSprite(size, stops) {
    const c = mk(size, size), x = c.getContext('2d');
    const g = x.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    for (const [p, col] of stops) g.addColorStop(p, col);
    x.fillStyle = g; x.fillRect(0, 0, size, size); return c;
  }
  VIC.lightWarm = radialSprite(128, [[0, 'rgba(255,214,140,0.82)'], [0.38, 'rgba(255,170,74,0.34)'], [0.72, 'rgba(200,110,40,0.1)'], [1, 'rgba(0,0,0,0)']]);
  VIC.lightCool = radialSprite(128, [[0, 'rgba(170,228,255,0.8)'], [0.4, 'rgba(80,150,210,0.28)'], [1, 'rgba(0,0,0,0)']]);
  VIC.vignette = (function () {
    const c = mk(480, 270), x = c.getContext('2d');
    const g = x.createRadialGradient(240, 138, 70, 240, 138, 300);
    g.addColorStop(0, 'rgba(6,5,20,0)'); g.addColorStop(0.62, 'rgba(6,5,20,0.16)'); g.addColorStop(1, 'rgba(4,3,16,0.66)');
    x.fillStyle = g; x.fillRect(0, 0, 480, 270);
    const t = x.createLinearGradient(0, 0, 0, 34); t.addColorStop(0, 'rgba(10,9,34,0.42)'); t.addColorStop(1, 'rgba(10,9,34,0)'); x.fillStyle = t; x.fillRect(0, 0, 480, 34);
    const b = x.createLinearGradient(0, 236, 0, 270); b.addColorStop(0, 'rgba(8,7,28,0)'); b.addColorStop(1, 'rgba(8,7,28,0.5)'); x.fillStyle = b; x.fillRect(0, 236, 480, 34);
    return c;
  })();
  VIC.fogBand = (function () {
    const c = mk(260, 64), x = c.getContext('2d');
    const g = x.createRadialGradient(130, 34, 6, 130, 34, 120);
    g.addColorStop(0, 'rgba(168,180,230,0.26)'); g.addColorStop(0.5, 'rgba(140,155,215,0.1)'); g.addColorStop(1, 'rgba(140,155,215,0)');
    x.save(); x.translate(130, 34); x.scale(1, 0.32); x.translate(-130, -34); x.fillStyle = g; x.fillRect(0, 0, 260, 64); x.restore();
    return c;
  })();

  /* ===== 9) KAMPFHINTERGRÜNDE IN DER NACHT ===== */
  const SC = Art.SCENES, TW = 960, TH = 540;
  for (const k of ['wiese', 'wald', 'moor', 'schnee', 'grat']) {
    const orig = SC[k];
    const fn = function (x) {
      const t = mk(TW, TH), tx = t.getContext('2d'); tx.imageSmoothingEnabled = false;
      if (orig.hd) orig(tx); else { tx.scale(2, 2); orig(tx); }
      x.drawImage(t, 0, 0);
      x.save();
      x.globalCompositeOperation = 'multiply'; x.fillStyle = '#5964a8'; x.fillRect(0, 0, TW, TH);
      let g = x.createLinearGradient(0, 0, 0, TH);
      g.addColorStop(0, 'rgba(8,8,34,0.44)'); g.addColorStop(0.45, 'rgba(8,8,34,0.12)'); g.addColorStop(1, 'rgba(6,6,26,0.5)');
      x.fillStyle = g; x.fillRect(0, 0, TW, TH);
      x.globalCompositeOperation = 'screen';
      g = x.createRadialGradient(742, 84, 10, 742, 84, 310);
      g.addColorStop(0, 'rgba(204,204,255,0.4)'); g.addColorStop(0.35, 'rgba(120,130,220,0.17)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.fillRect(0, 0, TW, TH);
      x.restore();
      const R = rng(77 + k.length * 13);
      for (let i = 0; i < 30; i++) {
        const gx = 20 + R() * (TW - 40), gy = 80 + R() * (TH - 130), warm = i % 3 === 0;
        x.fillStyle = warm ? 'rgba(255,214,140,0.75)' : 'rgba(150,220,255,0.5)';
        x.fillRect(Math.round(gx), Math.round(gy), 2, 2);
      }
    };
    fn.hd = true;
    SC[k] = fn;
  }

  /* ===== 10) TITELBILD: dunkle viktorianische Stadt im Licht eines roten Blutmonds ===== */
  function paintTitleScene(x) {
    const DW = 960, DH = 540, R = rng(90210);
    const lin = (x0, y0, x1, y1, stops) => { const g = x.createLinearGradient(x0, y0, x1, y1); for (const [p, c] of stops) g.addColorStop(p, c); return g; };
    const rad = (cx, cy, r, col, a, mode) => {
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.save(); x.globalCompositeOperation = mode || 'source-over'; x.globalAlpha = a == null ? 1 : a; x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); x.restore();
    };
    const ell = (cx, cy, rx, ry, col, rot) => { x.fillStyle = col; x.beginPath(); x.ellipse(cx, cy, rx, ry, rot || 0, 0, Math.PI * 2); x.fill(); };
    const cloudBand = (cx, cy, w, h, n, seed) => {
      const r = rng(seed);
      for (let i = 0; i < n; i++) {
        const px = cx - w / 2 + r() * w, py = cy + (r() - 0.5) * h, rx = w * (0.09 + r() * 0.2), ry = h * (0.22 + r() * 0.36);
        ell(px + rx * 0.06, py - ry * 0.5, rx * 1.05, ry * 0.9, 'rgba(172,44,46,0.10)');
        ell(px, py, rx, ry, 'rgba(34,5,13,0.72)');
        ell(px + rx * 0.12, py + ry * 0.42, rx * 0.78, ry * 0.55, 'rgba(11,2,8,0.62)');
      }
    };

    // 1) Blutroter Nachthimmel mit Sternen
    x.fillStyle = lin(0, 0, 0, 404, [[0, '#040106'], [.3, '#0e020a'], [.55, '#23040d'], [.76, '#450912'], [.9, '#671116'], [1, '#8a1c1a']]);
    x.fillRect(0, 0, DW, 410);
    for (let i = 0; i < 190; i++) {
      const sx = R() * DW, sy = R() * 330, k = R();
      x.fillStyle = i % 6 === 0 ? 'rgba(255,200,170,0.8)' : 'rgba(226,140,136,0.5)';
      if (k > 0.86) x.fillRect(sx, sy, 2, 2); else if (k > 0.3) x.fillRect(sx, sy, 1, 1);
    }

    // 2) Der rote Blutmond mit Hof, Kratern und Schattenrand
    rad(706, 150, 380, 'rgba(214,34,40,0.42)');
    rad(706, 150, 230, 'rgba(255,92,62,0.3)');
    x.save(); x.beginPath(); x.arc(706, 150, 116, 0, Math.PI * 2); x.clip();
    const mg = x.createRadialGradient(672, 108, 8, 706, 150, 132);
    mg.addColorStop(0, '#ffd6ac'); mg.addColorStop(0.22, '#ff9a72'); mg.addColorStop(0.5, '#ff5b48'); mg.addColorStop(0.78, '#dc1f2b'); mg.addColorStop(1, '#890b1c');
    x.fillStyle = mg; x.fillRect(580, 24, 260, 260);
    for (const [cx, cy, rx, ry, rot] of [[652, 116, 27, 21, 0.3], [742, 170, 33, 25, -0.2], [688, 196, 18, 13, 0.2], [766, 112, 16, 12, 0.5], [708, 88, 11, 8, 0], [634, 166, 13, 10, -0.4], [784, 150, 9, 7, 0.1], [670, 150, 7, 6, 0], [726, 140, 6, 5, 0.3]]) {
      x.fillStyle = 'rgba(118,9,25,0.52)'; x.beginPath(); x.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2); x.fill();
      x.fillStyle = 'rgba(255,156,116,0.3)'; x.beginPath(); x.ellipse(cx - 2.5, cy - 2.5, rx * 0.7, ry * 0.6, rot, 0, Math.PI * 2); x.fill();
    }
    const sg = x.createRadialGradient(668, 106, 58, 706, 150, 130);
    sg.addColorStop(0, 'rgba(0,0,0,0)'); sg.addColorStop(0.68, 'rgba(56,4,14,0.14)'); sg.addColorStop(1, 'rgba(36,2,10,0.62)');
    x.fillStyle = sg; x.fillRect(580, 24, 260, 260);
    x.restore();
    x.strokeStyle = 'rgba(255,170,128,0.38)'; x.lineWidth = 2; x.beginPath(); x.arc(706, 150, 115.5, 0, Math.PI * 2); x.stroke();
    // Wolkenbänder vor dem Mond
    cloudBand(706, 212, 430, 34, 15, 71);
    cloudBand(690, 86, 300, 24, 10, 72);
    cloudBand(150, 132, 400, 30, 11, 73);
    cloudBand(900, 246, 300, 28, 9, 74);
    cloudBand(520, 334, 760, 38, 17, 75);

    // 3) Ferne Silhouette: Kathedrale, Glockenturm, Schornsteine
    const farHouse = (cx, base, w, h, roofH) => {
      x.fillRect(cx - w / 2, base - h, w, h);
      x.beginPath(); x.moveTo(cx - w / 2 - 2, base - h + 1); x.lineTo(cx, base - h - roofH); x.lineTo(cx + w / 2 + 2, base - h + 1); x.closePath(); x.fill();
    };
    x.fillStyle = '#2a0712';
    x.fillRect(0, 358, DW, 44);
    for (let bx = -8; bx < DW;) {
      const w = 16 + R() * 26, h = 12 + R() * 30, roof = 9 + R() * 16;
      farHouse(bx + w / 2, 364, w, h, roof);
      if (R() > 0.6) x.fillRect(bx + w * 0.3, 364 - h - roof * 0.7, 5, 16);
      bx += w + 1 + R() * 7;
    }
    // Schornsteine mit Rauch
    x.fillStyle = '#2a0712';
    for (const [cx, ch] of [[122, 78], [146, 60], [198, 92], [222, 52]]) {
      x.fillRect(cx, 364 - 40 - ch, 8, ch + 40); x.fillRect(cx - 2, 364 - 40 - ch, 12, 5);
      for (let k = 0; k < 5; k++) ell(cx + 8 + k * 9 + (k % 2) * 4, 364 - 44 - ch - k * 11, 12 + k * 3, 7 + k * 2.2, 'rgba(58,16,24,' + (0.34 - k * 0.055).toFixed(2) + ')');
    }
    // Kathedrale mit zwei Spitztürmen (Blickfang links vom Mond)
    x.fillStyle = '#23050e';
    x.fillRect(388, 292, 112, 84);
    x.beginPath(); x.moveTo(380, 294); x.lineTo(444, 244); x.lineTo(508, 294); x.closePath(); x.fill();
    for (const tx of [384, 464]) {
      x.fillRect(tx, 206, 30, 170);
      x.beginPath(); x.moveTo(tx - 4, 208); x.lineTo(tx + 15, 132); x.lineTo(tx + 34, 208); x.closePath(); x.fill();
      x.fillRect(tx + 13, 114, 4, 22); x.fillRect(tx + 6, 122, 18, 3);
      x.fillStyle = 'rgba(255,96,64,0.34)'; x.fillRect(tx + 27, 208, 3, 168); x.fillRect(tx + 15, 134, 3, 72); x.fillStyle = '#23050e';
      x.fillStyle = '#12030a'; x.fillRect(tx + 10, 236, 9, 16); x.fillStyle = '#23050e';
    }
    for (const [px, py] of [[374, 292], [514, 292]]) { x.fillRect(px - 4, py - 26, 8, 26); x.beginPath(); x.moveTo(px - 6, py - 26); x.lineTo(px, py - 58); x.lineTo(px + 6, py - 26); x.closePath(); x.fill(); }
    x.fillStyle = '#3c0a14'; ell(444, 314, 17, 17, '#3c0a14'); ell(444, 314, 13, 13, '#c22a30');
    x.fillStyle = '#32070f'; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; x.fillRect(444 + Math.cos(a) * 6 - 1, 314 + Math.sin(a) * 6 - 1, 2, 2); }
    rad(444, 314, 44, 'rgba(255,84,60,0.4)', 0.8, 'lighter');
    // Glockenturm weiter rechts
    x.fillStyle = '#27060f'; x.fillRect(584, 246, 26, 128);
    x.beginPath(); x.moveTo(580, 248); x.lineTo(597, 190); x.lineTo(614, 248); x.closePath(); x.fill(); x.fillRect(595, 178, 4, 16);
    ell(597, 266, 9, 9, '#1c040c'); ell(597, 266, 6.5, 6.5, '#ffb268'); x.fillStyle = '#3a0a12'; x.fillRect(596, 261, 2, 6); x.fillRect(597, 265, 4, 2);
    rad(597, 266, 26, 'rgba(255,170,100,0.35)', 0.7, 'lighter');

    // 4) Nähere Dächersilhouette mit erleuchteten Fenstern
    const nearBase = 398;
    x.fillStyle = '#14030a';
    for (let bx = -14; bx < DW;) {
      const w = 22 + R() * 30, h = 24 + R() * 34, roof = 16 + R() * 20, cx = bx + w / 2;
      if (cx > 372 && cx < 520) { bx += w + 4; continue; } // Platz für die Kathedrale lassen
      farHouse(cx, nearBase, w, h, roof);
      if (R() > 0.45) { const chx = bx + w * 0.22; x.fillRect(chx, nearBase - h - roof * 0.6, 6, 22); x.fillRect(chx - 1, nearBase - h - roof * 0.6, 8, 3); }
      const winN = 2 + ((R() * 3) | 0);
      for (let k = 0; k < winN; k++) {
        if (R() < 0.32) continue;
        const wx = bx + 4 + R() * (w - 10), wy = nearBase - 6 - R() * (h - 14);
        x.fillStyle = R() > 0.35 ? 'rgba(255,176,104,0.9)' : 'rgba(255,96,72,0.85)'; x.fillRect(Math.round(wx), Math.round(wy), 3, 4);
        x.fillStyle = '#14030a';
      }
      bx += w + 3 + R() * 10;
    }
    // Kirchturmspitze links
    x.fillStyle = '#12030a'; x.fillRect(58, 292, 28, 106);
    x.beginPath(); x.moveTo(52, 294); x.lineTo(72, 218); x.lineTo(92, 294); x.closePath(); x.fill();
    x.fillRect(70, 202, 4, 20); x.fillRect(63, 210, 18, 3);
    ell(72, 318, 7, 10, '#0d0208'); ell(72, 318, 4, 6.5, 'rgba(255,170,96,0.75)');

    // 5) Horizontglut und Nebel über den Dächern
    rad(706, 398, 320, 'rgba(235,72,52,0.5)', 0.55, 'lighter');
    rad(340, 404, 240, 'rgba(180,40,40,0.4)', 0.35, 'lighter');

    // 6) Kopfsteinpflasterstraße mit Blutmond-Reflex
    x.save(); x.beginPath(); x.rect(0, 402, DW, 140); x.clip();
    x.fillStyle = '#180610'; x.fillRect(0, 402, DW, 140);
    const st = Art.tiles[T.STREET] || [];
    if (st.length) {
      for (let row = 0; row < 3; row++) for (let col = 0; col < 16; col++) {
        const c = st[(row * 3 + col * 5 + 1) % st.length]; if (!c) continue;
        x.globalAlpha = 0.62 - row * 0.08; x.drawImage(c, col * 64 - (row % 2 ? 26 : 0) - 8, 404 + row * 47, 64, 47);
      }
    }
    x.globalAlpha = 1;
    x.fillStyle = lin(0, 402, 0, 540, [[0, 'rgba(34,5,12,0.6)'], [.35, 'rgba(24,4,11,0.34)'], [1, 'rgba(5,1,6,0.76)']]); x.fillRect(0, 402, DW, 140);
    // Mondreflex zerfließt auf dem nassen Pflaster
    for (let i = 0; i < 30; i++) {
      const yy = 408 + i * 4.3, w = 36 + R() * 92, xx = 700 + (R() - 0.5) * 54 - w / 2;
      x.fillStyle = 'rgba(255,88,62,' + (0.05 + (1 - i / 30) * 0.2).toFixed(3) + ')'; x.fillRect(Math.round(xx), Math.round(yy), Math.round(w), 2);
    }
    x.restore();

    // 7) Mittlere Häuserreihe (1:1) mit warmen Fenstern an beiden Straßenseiten
    const hs = VIC.houseSets.nebelhain, grau = VIC.houseSets.graugrat, OBJ = Art.objects.houses;
    const midRow = (list, x0, step, base) => {
      let px = x0;
      for (const key of list) {
        const c = OBJ[key]; if (!c) continue;
        x.drawImage(c, px, base - c.height); px += step;
      }
    };
    midRow([hs[1], grau[0], hs[4], grau[3], hs[6]], 6, 70, 421);
    midRow([hs[7], grau[4], hs[0], grau[6], hs[3]], 596, 70, 421);
    // warme Lichtpunkte in der mittleren Reihe
    for (const [gx, gy] of [[62, 386], [128, 388], [206, 384], [272, 386], [656, 388], [726, 384], [792, 386], [858, 388], [922, 384]]) {
      rad(gx, gy, 16, 'rgba(255,178,96,0.5)', 0.6, 'lighter');
    }

    // 8) Vordergrundhäuser (2:1) als Rahmen
    const big = (key, px, base) => { const c = OBJ[key]; if (c) x.drawImage(c, px, base - c.height * 2, c.width * 2, c.height * 2); };
    big(hs[0], -34, 516); big(hs[4], 86, 498); big(hs[8], 204, 522);
    big(hs[3], 682, 512); big(hs[7], 812, 528); big(hs[2], 884, 506);

    // 9) Gaslaternen im Vordergrund mit Lichtkreis und Spiegelung
    const lampAt = (px, base, sc) => {
      const l = VIC.lamp[0], w = 12 * sc, h = 28 * sc;
      x.drawImage(l, px, base - h, w, h);
      const cy = base - h + 6 * sc;
      rad(px + w / 2, cy, 78 * sc / 2, 'rgba(255,196,120,0.5)', 0.85, 'lighter');
      rad(px + w / 2, cy, 12 * sc, 'rgba(255,244,200,0.85)', 0.8, 'lighter');
      for (let k = 0; k < 5; k++) { x.fillStyle = 'rgba(255,180,104,' + (0.16 - k * 0.026).toFixed(2) + ')'; x.fillRect(px + w / 2 - 5 - k * 2, base + 4 + k * 7, 10 + k * 4, 2); }
    };
    lampAt(336, 504, 2); lampAt(628, 500, 2);
    lampAt(574, 418, 1); lampAt(944, 420, 1);

    // 10) Krumme, kahlen Äste als dunkler Rahmen
    const twig = (x0, y0, ang, len, depth, wdt) => {
      if (depth <= 0 || len < 3) return;
      const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len;
      x.strokeStyle = '#090206'; x.lineWidth = wdt; x.lineCap = 'round';
      x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke();
      const n = depth > 2 ? 2 : 3;
      for (let i = 0; i < n; i++) {
        const da = (i === 0 ? -1 : i === 1 ? 1 : 0.15) * (0.34 + R() * 0.24);
        twig(x1, y1, ang + da, len * (0.62 + R() * 0.16), depth - 1, Math.max(1, wdt * 0.66));
      }
    };
    twig(-8, 516, -0.72, 78, 6, 9); twig(-4, 468, -1.05, 58, 5, 6);
    twig(972, 512, Math.PI + 0.78, 82, 6, 10); twig(958, 430, Math.PI + 0.5, 54, 5, 6);

    // 11) Fledermäuse vor dem Mond
    const bat = (bx, by, s, flap) => {
      x.fillStyle = '#0c0207';
      x.beginPath(); x.moveTo(bx, by);
      x.quadraticCurveTo(bx - s * 0.55, by - s * flap, bx - s, by - s * 0.12);
      x.quadraticCurveTo(bx - s * 0.5, by + s * 0.1, bx - s * 0.12, by + s * 0.3);
      x.quadraticCurveTo(bx - s * 0.06, by + s * 0.16, bx, by + s * 0.22);
      x.quadraticCurveTo(bx + s * 0.06, by + s * 0.16, bx + s * 0.12, by + s * 0.3);
      x.quadraticCurveTo(bx + s * 0.5, by + s * 0.1, bx + s, by - s * 0.12);
      x.quadraticCurveTo(bx + s * 0.55, by - s * flap, bx, by); x.fill();
    };
    for (const [bx, by, s, fl, a] of [[566, 92, 9, 0.9, 1], [600, 62, 6, 0.6, 0.9], [804, 94, 8, 1, 1], [836, 58, 5, 0.55, 0.85], [522, 168, 7, 0.8, 0.95], [858, 178, 9, 0.75, 1], [640, 242, 6, 0.6, 0.85], [470, 58, 6, 0.7, 0.8], [902, 122, 5, 0.6, 0.8]]) {
      x.save(); x.globalAlpha = a; x.translate(bx, by); x.rotate(-0.12); bat(0, 0, s, fl); x.restore();
    }

    // 12) Bodennebel, Glutfunken, Vignette und dunkler Saum für die Schrift
    x.save(); x.globalCompositeOperation = 'lighter';
    x.globalAlpha = 0.3; x.drawImage(VIC.fogBand, 40, 368, 540, 66); x.globalAlpha = 0.24; x.drawImage(VIC.fogBand, 470, 386, 480, 58); x.globalAlpha = 0.2; x.drawImage(VIC.fogBand, -60, 398, 420, 50);
    x.restore();
    cloudBand(300, 446, 520, 22, 10, 76); cloudBand(760, 438, 360, 18, 8, 77);
    for (let i = 0; i < 44; i++) {
      const ex = 40 + R() * (DW - 80), ey = 250 + R() * 270;
      x.fillStyle = i % 3 ? 'rgba(255,150,90,' + (0.2 + R() * 0.5).toFixed(2) + ')' : 'rgba(255,84,60,' + (0.2 + R() * 0.5).toFixed(2) + ')';
      x.fillRect(Math.round(ex), Math.round(ey), 2, 2);
    }
    // Vignette
    const vg = x.createRadialGradient(520, 285, 180, 520, 285, 650);
    vg.addColorStop(0, 'rgba(6,1,6,0)'); vg.addColorStop(0.62, 'rgba(6,1,6,0.2)'); vg.addColorStop(1, 'rgba(3,0,4,0.8)');
    x.fillStyle = vg; x.fillRect(0, 0, DW, DH);
    // dunkler Saum links (Titel und Menü) und unten (Lautstärke, Credits)
    x.fillStyle = lin(0, 0, 560, 0, [[0, 'rgba(5,1,8,0.84)'], [0.42, 'rgba(6,1,8,0.52)'], [1, 'rgba(6,1,8,0)']]); x.fillRect(0, 0, DW, DH);
    x.fillStyle = lin(0, 380, 0, 540, [[0, 'rgba(4,1,6,0)'], [1, 'rgba(4,1,6,0.78)']]); x.fillRect(0, 380, DW, 160);
    x.fillStyle = lin(0, 0, 0, 110, [[0, 'rgba(4,1,6,0.6)'], [1, 'rgba(4,1,6,0)']]); x.fillRect(0, 0, DW, 110);
  }
  Art.SCENES.title = paintTitleScene; Art.SCENES.title.hd = true;
})();
