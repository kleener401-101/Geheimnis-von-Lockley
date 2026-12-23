/* Nebelband – Viktorianische Stadtbevölkerung (26x32, gleicher Massstab, Look und Aussenlinie wie Jäger & Jägerin) */
(function () {
  'use strict';
  const NB = (window.NB = window.NB || {});
  const Art = (NB.Art = NB.Art || {});
  const W = 26, H = 32, SCALE = 0.75, INK = '#0e0a12';

  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16), ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
      const o = f > 1 ? v + (255 - v) * (f - 1) : v * f;
      return Math.max(0, Math.min(255, Math.round(o)));
    });
    return '#' + ((1 << 24) + (ch[0] << 16) + (ch[1] << 8) + ch[2]).toString(16).slice(1);
  }

  // Blut & Asche: dunkle Mäntel, Kautschuk- und Nachtblau, Messing, Ocker, Knochenweiss, blasse Gesichter
  const LOOKS = {
    player: { skin: '#d9b69c', hair: '#3a2c26', outfit: 'coat', coat: '#26232e', coat2: '#3a3444', shirt: '#c8c0b4', pants: '#22202a', boots: '#16141a', accent: '#b08a4a', hat: 'widebrim', hatCol: '#2a2630', hairStyle: 'short' },
    elder: { skin: '#c9b2a8', hair: '#b9b4c2', outfit: 'dress', coat: '#3b2c4a', coat2: '#8a7a62', shirt: '#d8cfc0', dress: '#2b2238', boots: '#1a161c', accent: '#b58b4a', hat: 'bonnet', hatCol: '#44355a', shawl: true, hairStyle: 'bun' },
    healer: { skin: '#e6cfc2', hair: '#c98a4a', outfit: 'dress', coat: '#d6d0c6', coat2: '#8a9aa8', shirt: '#e2ddd4', dress: '#3a3f56', apron: '#e6e0d8', boots: '#241f26', accent: '#9a3a44', hat: 'veil', hatCol: '#e2ddd4', hairStyle: 'long', long: true },
    healer_moor: { skin: '#d8c2b4', hair: '#2a2230', outfit: 'dress', coat: '#c4ccc8', coat2: '#3f5a5c', shirt: '#dce2dc', dress: '#2e4650', apron: '#d8dcd4', boots: '#1e1e24', accent: '#3f8a8a', hat: 'veil', hatCol: '#d2d8d2', hairStyle: 'long', long: true },
    healer_ice: { skin: '#e4d4c8', hair: '#a8b0c4', outfit: 'dress', coat: '#d8e0e8', coat2: '#6a86a8', shirt: '#e8ecef', dress: '#4a5c78', apron: '#e4e8ec', boots: '#222834', accent: '#7aa8d0', hat: 'veil', hatCol: '#e0e6ec', hairStyle: 'long', long: true },
    merchant: { skin: '#d8b094', hair: '#5a4030', outfit: 'dress', coat: '#5a3a2a', coat2: '#b98a4a', shirt: '#d0c0a0', dress: '#3a2836', boots: '#1c1618', accent: '#d0a050', hat: 'bonnet', hatCol: '#6d4a30', shawl: true, hairStyle: 'bun' },
    merchant_moor: { skin: '#d4ae94', hair: '#221c28', outfit: 'dress', coat: '#2f3a52', coat2: '#8a6a4a', shirt: '#c8c0b0', dress: '#242e44', boots: '#181a22', accent: '#c8a04a', hat: 'bonnet', hatCol: '#33495a', shawl: true, hairStyle: 'bun' },
    merchant_ice: { skin: '#d8b498', hair: '#b8542a', outfit: 'coat', coat: '#3c322a', coat2: '#2a2420', shirt: '#b8a98a', pants: '#24201e', boots: '#151212', accent: '#d0a050', hat: 'furcap', hatCol: '#5a4638', beard: '#a85a38', hairStyle: 'short', fur: true },
    apothecary: { skin: '#c8b8a8', hair: '#6a6a68', outfit: 'coat', coat: '#23201e', coat2: '#3a3430', shirt: '#b8a98a', pants: '#1e1c1e', boots: '#131214', accent: '#8a6a3a', hat: 'plague', hatCol: '#2a2522', beak: '#d6cbb8', hairStyle: 'short' },
    farmer: { skin: '#d2a888', hair: '#5a3a1a', outfit: 'coat', coat: '#4a3a2c', coat2: '#5c4a34', shirt: '#b8a98a', pants: '#2e2a28', boots: '#1e1814', accent: '#a8823e', hat: 'cap', hatCol: '#463a2e', beard: '#6a4a30', hairStyle: 'short' },
    washer: { skin: '#e0bea4', hair: '#7a4a2a', outfit: 'dress', coat: '#5a3040', dress: '#3e2434', coat2: '#c8b8a0', shirt: '#d6cdc0', apron: '#d2c9bc', boots: '#221c20', accent: '#e0d4c0', hat: 'bonnet', hatCol: '#cfc2b0', hairStyle: 'bun' },
    poet: { skin: '#dcbca4', hair: '#221a26', outfit: 'coat', coat: '#26324e', coat2: '#3a4a6a', shirt: '#d6cdbc', pants: '#22242e', boots: '#17161c', accent: '#8f2f3f', hat: 'none', hairStyle: 'wild' },
    kid: { skin: '#e2c2aa', hair: '#8a5a3a', outfit: 'dress', coat: '#6a3a4a', dress: '#4a3a5a', coat2: '#b89a6a', shirt: '#d8cdbc', boots: '#1e1a1e', accent: '#c8a05a', hat: 'bonnet', hatCol: '#b89a6a', hairStyle: 'long', long: true, small: true },
    herbalist: { skin: '#cdb4a0', hair: '#4a4a32', outfit: 'dress', coat: '#3a4432', dress: '#2c3328', coat2: '#5a6a44', shirt: '#c8bca0', boots: '#16160f', accent: '#b0763a', hat: 'hood', hatCol: '#3f4a34', shawl: true, hairStyle: 'long' },
    forester: { skin: '#d0ac90', hair: '#3a2f24', outfit: 'coat', coat: '#2f3a2e', coat2: '#3e4c38', shirt: '#9a8a6a', pants: '#24261f', boots: '#16140f', accent: '#8a6a3a', hat: 'widebrim', hatCol: '#2e3328', beard: '#6a5a44', hairStyle: 'short' },
    scout: { skin: '#d6b498', hair: '#4a3626', outfit: 'coat', coat: '#2e3d34', coat2: '#49604a', shirt: '#b8a888', pants: '#252a26', boots: '#161612', accent: '#c08a3e', hat: 'hood', hatCol: '#33443a', cape: true, hairStyle: 'short' },
    fisher: { skin: '#c8a488', hair: '#5a5a58', outfit: 'coat', coat: '#27383c', coat2: '#34494e', shirt: '#8a8a7a', pants: '#202426', boots: '#141416', accent: '#c8a04a', hat: 'souwester', hatCol: '#3a4e48', beard: '#8a8a84', hairStyle: 'short' },
    seer: { skin: '#c8bcb8', hair: '#c4c0cc', outfit: 'robe', coat: '#2a2344', robe: '#221c38', coat2: '#4a3a6a', shirt: '#c8c0d0', boots: '#15121c', accent: '#c8a85a', hat: 'band', blindfold: '#b8b0b8', hairStyle: 'long', long: true },
    professor: { skin: '#dcc0ac', hair: '#a8a4ac', outfit: 'dress', coat: '#2e2a36', dress: '#25222c', coat2: '#4a4558', shirt: '#d0c4a8', boots: '#17141a', accent: '#9a7a3e', hat: 'none', glasses: true, hairStyle: 'bun' },
    mountaineer: { skin: '#d0aa8e', hair: '#4a3628', outfit: 'coat', coat: '#4a3a30', coat2: '#2f2620', shirt: '#8a7a64', pants: '#2a2420', boots: '#191512', accent: '#b08a4a', hat: 'furcap', hatCol: '#5a4638', beard: '#7a6a5a', hairStyle: 'short', fur: true },
    researcher: { skin: '#d8bca8', hair: '#242a44', outfit: 'coat', coat: '#2f3a4a', coat2: '#44546a', shirt: '#c8c0b0', pants: '#242832', boots: '#15161c', accent: '#7ab8c8', hat: 'cap', hatCol: '#2f3c4a', glasses: true, hairStyle: 'short' },
    traveler: { skin: '#d4b296', hair: '#4a3628', outfit: 'coat', coat: '#3a2f2a', coat2: '#54443a', shirt: '#b8a888', pants: '#262220', boots: '#151210', accent: '#a83a34', hat: 'widebrim', hatCol: '#33281f', cape: true, satchel: true, hairStyle: 'short' },
    guardian_green: { skin: '#d6b498', hair: '#6a3a2a', outfit: 'coat', coat: '#243a2e', coat2: '#3d5c42', shirt: '#c8bfa8', pants: '#1c241e', boots: '#12140f', accent: '#b08a3e', hat: 'tricorn', hatCol: '#26382c', cape: true, hairStyle: 'long', long: true },
    guardian_blue: { skin: '#d2b094', hair: '#22222e', outfit: 'coat', coat: '#1f2c44', coat2: '#334666', shirt: '#d0c8b8', pants: '#181e2c', boots: '#0f1118', accent: '#c8a24a', hat: 'tricorn', hatCol: '#1d2940', cape: true, hairStyle: 'bun' },
    guardian_ice: { skin: '#e0d0c8', hair: '#c8d0de', outfit: 'robe', coat: '#c8ccd8', robe: '#9aa2b6', coat2: '#5a647a', shirt: '#e8e4dc', boots: '#242833', accent: '#9ab4d8', hat: 'crown', hatCol: '#c8ccd8', hairStyle: 'long', long: true, fur: true }
  };

  function palette(L) {
    const base = L.dress || L.robe || L.coat;
    const coat2 = L.coat2 || shade(L.coat, 1.3);
    return {
      skin: L.skin, skinD: shade(L.skin, 0.78), skinL: shade(L.skin, 1.16),
      hair: L.hair, hairD: shade(L.hair, 0.64), hairL: shade(L.hair, 1.44),
      coat: L.coat, coatD: shade(L.coat, 0.62), coatL: shade(L.coat, 1.34),
      coat2, coat2L: shade(coat2, 1.3), coat2D: shade(coat2, 0.66),
      shirt: L.shirt || '#cfc6b4', shirtD: shade(L.shirt || '#cfc6b4', 0.76),
      pants: L.pants || '#22202a', pantsD: shade(L.pants || '#22202a', 0.7),
      boots: L.boots || '#15131a', bootL: shade(L.boots || '#15131a', 1.55),
      accent: L.accent || '#b08a4a', accentD: shade(L.accent || '#b08a4a', 0.66), accentL: shade(L.accent || '#b08a4a', 1.32),
      hat: L.hatCol || L.coat, hatD: shade(L.hatCol || L.coat, 0.64), hatL: shade(L.hatCol || L.coat, 1.36),
      base, baseD: shade(base, 0.66), baseL: shade(base, 1.28),
      beard: L.beard || null, beardD: L.beard ? shade(L.beard, 0.72) : null, beardL: L.beard ? shade(L.beard, 1.25) : null
    };
  }

  function pen(x) {
    return {
      R: (a, b, w, h, c) => { x.fillStyle = c; x.fillRect(a, b, w, h); },
      P: (a, b, c) => { x.fillStyle = c; x.fillRect(a, b, 1, 1); }
    };
  }

  /* ---------- Köpfe, Haare, Gesichter ---------- */
  function hairDown(P, L, C) {
    const st = L.hairStyle || 'short';
    if (st === 'bald') { P.R(9, 5, 8, 3, C.skinL); P.R(8, 7, 1, 3, C.hair); P.R(17, 7, 1, 3, C.hair); return; }
    if (st === 'wild') {
      P.R(8, 4, 10, 4, C.hair); P.P(7, 5, C.hair); P.P(18, 5, C.hair); P.P(7, 6, C.hairD); P.P(18, 6, C.hairD);
      P.R(9, 4, 4, 1, C.hairL); P.P(8, 5, C.hairL); P.P(11, 4, C.hairL); P.R(8, 8, 1, 4, C.hair); P.R(17, 8, 1, 4, C.hairD);
      P.P(10, 8, C.hair); P.P(12, 8, C.hair); P.P(14, 8, C.hair); P.P(16, 8, C.hairD); P.P(13, 6, C.hairD);
      return;
    }
    if (st === 'bun') {
      P.R(11, 2, 4, 3, C.hair); P.R(12, 2, 2, 1, C.hairL); P.P(15, 4, C.hairD);
      P.R(8, 5, 10, 3, C.hair); P.R(9, 5, 4, 1, C.hairL); P.R(8, 8, 1, 4, C.hair); P.R(17, 8, 1, 4, C.hairD);
      P.P(10, 8, C.hair); P.P(13, 8, C.hair); P.P(16, 8, C.hairD); return;
    }
    // short / long: Haarkappe mit Glanzkante
    P.R(8, 5, 10, 3, C.hair); P.R(9, 5, 4, 1, C.hairL); P.P(8, 6, C.hairL); P.P(14, 5, C.hairD); P.P(16, 6, C.hairD);
    P.R(8, 8, 1, 4, C.hair); P.R(17, 8, 1, 4, C.hairD);
    // Pony in den Stirnansatz
    P.P(10, 8, C.hair); P.P(11, 8, C.hair); P.P(13, 8, C.hair); P.P(15, 8, C.hair); P.P(16, 8, C.hairD);
  }
  function hairLongBack(P, L, C) {
    if (!(L.long || L.hairStyle === 'long')) return;
    P.R(6, 7, 3, 11, C.hair); P.R(17, 7, 3, 11, C.hair);
    P.P(7, 10, C.hairL); P.P(8, 15, C.hairD); P.P(18, 14, C.hairL); P.P(17, 16, C.hairD); P.P(6, 17, C.hairD); P.P(19, 17, C.hairD);
  }
  function faceDown(P, L, C) {
    P.R(9, 8, 8, 6, C.skin); P.R(9, 13, 8, 1, C.skinD); P.P(9, 10, C.skinD); P.P(16, 10, C.skinD);
    P.P(11, 8, C.skinL); P.P(12, 8, C.skinL);
    if (L.hat !== 'band') {
      // Brauen und Augen (dunkler, müder Blick)
      P.P(10, 9, C.hairD); P.P(11, 9, C.hairD); P.P(14, 9, C.hairD); P.P(15, 9, C.hairD);
      P.P(10, 10, '#ece4dc'); P.P(11, 10, '#17121a'); P.P(14, 10, '#17121a'); P.P(15, 10, '#ece4dc');
      if (L.glasses) { P.P(9, 10, '#c8b070'); P.P(12, 10, '#c8b070'); P.P(13, 10, '#c8b070'); P.P(16, 10, '#c8b070'); }
    }
    P.P(12, 11, C.skinD); P.P(13, 11, C.skinD);
    P.P(12, 12, '#7a4a48'); P.P(13, 12, '#7a4a48'); P.P(11, 13, C.skinD); P.P(14, 13, C.skinD);
  }
  function faceSide(P, L, C) {
    P.R(11, 8, 6, 6, C.skin); P.R(11, 13, 6, 1, C.skinD);
    P.R(16, 10, 1, 2, C.skin); P.P(16, 11, C.skinD); // Nase
    P.P(11, 8, C.skinL); P.P(12, 8, C.skinL);
    if (L.hat !== 'band') {
      P.P(13, 9, C.hairD); P.P(14, 9, C.hairD);
      P.P(13, 10, '#ece4dc'); P.P(14, 10, '#17121a');
      if (L.glasses) { P.P(12, 10, '#c8b070'); P.P(15, 10, '#c8b070'); }
    }
    P.P(15, 12, '#7a4a48'); P.P(14, 13, C.skinD);
  }
  function hairFrameSide(P, L, C) {
    const st = L.hairStyle || 'short';
    if (st === 'bald') { P.R(9, 5, 7, 3, C.skinL); P.R(8, 7, 2, 4, C.hair); return; }
    if (st === 'bun') { P.R(6, 3, 4, 4, C.hair); P.R(7, 3, 2, 1, C.hairL); P.R(8, 5, 8, 3, C.hair); P.R(9, 5, 4, 1, C.hairL); P.R(8, 8, 2, 4, C.hair); return; }
    P.R(8, 5, 9, 3, C.hair); P.R(9, 5, 4, 1, C.hairL); P.R(8, 8, 3, 5, C.hair); P.P(8, 12, C.hairD);
    if (st === 'wild') { P.P(8, 4, C.hair); P.P(11, 4, C.hair); P.P(15, 4, C.hair); P.P(7, 6, C.hair); P.P(15, 8, C.hair); }
    else { P.P(11, 8, C.hair); P.P(14, 8, C.hairD); }
    if (st === 'long' || L.long) P.R(7, 8, 3, 10, C.hair);
  }
  function hairBackUp(P, L, C) {
    const st = L.hairStyle || 'short';
    if (st === 'bald') { P.R(9, 6, 8, 7, C.skin); P.R(8, 7, 1, 5, C.hair); P.R(17, 7, 1, 5, C.hairD); return; }
    P.R(8, 5, 10, 8, C.hair); P.R(9, 5, 4, 1, C.hairL); P.P(8, 6, C.hairL); P.P(14, 6, C.hairD); P.P(15, 9, C.hairD); P.P(10, 9, C.hairD); P.P(13, 12, C.hairD);
    if (st === 'bun') { P.R(11, 2, 4, 3, C.hair); P.R(12, 2, 2, 1, C.hairL); }
    if (st === 'long' || L.long) { P.R(7, 7, 3, 11, C.hair); P.R(16, 7, 3, 11, C.hair); P.P(8, 11, C.hairL); P.P(18, 13, C.hairL); P.P(8, 17, C.hairD); P.P(18, 17, C.hairD); }
  }

  /* ---------- Kopfbedeckungen ---------- */
  function hatDown(P, L, C) {
    const h = L.hat, H = C.hat, HD = C.hatD, HL = C.hatL, A = C.accent, AD = C.accentD, AL = C.accentL;
    if (h === 'tophat') {
      P.R(8, 1, 10, 6, H); P.R(8, 1, 10, 1, HL); P.R(10, 1, 4, 1, HL); P.R(8, 2, 1, 4, HL); P.R(16, 2, 2, 4, HD);
      P.R(8, 6, 10, 1, A); P.R(9, 6, 4, 1, AL);
      P.R(5, 7, 16, 2, H); P.R(5, 7, 7, 1, HL); P.P(4, 7, H); P.P(21, 7, H); P.R(5, 9, 16, 1, HD);
    } else if (h === 'bowler') {
      P.R(10, 3, 6, 1, H); P.R(9, 4, 8, 3, H); P.R(10, 3, 4, 1, HL); P.R(9, 4, 2, 2, HL); P.R(16, 4, 1, 3, HD);
      P.R(9, 6, 8, 1, A); P.P(10, 6, AL); P.P(13, 6, AL);
      P.R(6, 7, 14, 2, H); P.R(6, 7, 6, 1, HL); P.P(5, 7, H); P.P(20, 7, H); P.R(6, 9, 14, 1, HD);
    } else if (h === 'widebrim') {
      P.R(11, 2, 4, 1, H); P.R(10, 3, 6, 1, H); P.R(9, 4, 8, 3, H); P.R(10, 3, 4, 1, HL); P.R(9, 4, 2, 2, HL); P.R(16, 5, 1, 2, HD);
      P.R(9, 6, 8, 1, A); P.R(10, 6, 4, 1, AL);
      P.R(4, 7, 18, 2, H); P.R(3, 6, 2, 2, H); P.R(21, 6, 2, 2, H); P.R(5, 7, 8, 1, HL); P.R(4, 9, 18, 1, HD); P.P(3, 8, HD); P.P(22, 8, HD);
    } else if (h === 'souwester') {
      P.R(10, 3, 6, 1, H); P.R(9, 4, 8, 3, H); P.R(10, 3, 4, 1, HL); P.R(9, 4, 2, 2, HL); P.R(16, 6, 1, 1, HD);
      P.R(7, 6, 12, 1, H); P.R(4, 7, 18, 2, H); P.R(5, 7, 8, 1, HL); P.R(3, 9, 20, 1, HD); P.P(3, 8, H); P.P(22, 8, H);
      P.R(4, 9, 3, 1, H); P.R(19, 9, 3, 1, H);
    } else if (h === 'tricorn') {
      P.R(10, 3, 6, 1, H); P.R(9, 4, 8, 2, H); P.R(10, 3, 4, 1, HL); P.R(9, 4, 2, 1, HL); P.R(9, 6, 8, 1, A); P.P(11, 6, AL);
      P.R(3, 5, 3, 2, H); P.R(20, 5, 3, 2, H); P.R(4, 7, 18, 2, H); P.R(5, 9, 16, 1, HD); P.R(11, 9, 4, 1, H); P.R(12, 10, 2, 1, HD);
      P.R(3, 5, 2, 1, HL); P.R(20, 5, 3, 1, HL); P.P(4, 7, A); P.P(21, 7, A); P.P(12, 7, A);
    } else if (h === 'cap') {
      P.R(8, 4, 10, 2, H); P.R(9, 4, 4, 1, HL); P.R(8, 5, 10, 1, HD); P.R(8, 6, 10, 1, A); P.R(9, 6, 4, 1, AL);
      P.R(7, 7, 12, 2, H); P.R(7, 7, 5, 1, HL); P.R(7, 9, 12, 1, HD); P.P(6, 7, HD); P.P(19, 7, HD);
    } else if (h === 'bonnet') {
      P.R(7, 4, 12, 2, H); P.R(6, 5, 2, 8, H); P.R(18, 5, 2, 8, H); P.R(7, 3, 12, 1, HL); P.R(8, 3, 6, 1, HL);
      P.P(6, 5, HL); P.P(7, 5, HL); P.R(19, 5, 1, 7, HD); P.R(7, 12, 2, 2, H); P.R(17, 12, 2, 2, HD);
      for (let y = 6; y < 13; y++) { P.P(8, y, HL); P.P(17, y, C.shirtD); }
      P.R(10, 14, 6, 1, A); P.P(9, 14, AD); P.P(16, 14, AD); P.R(12, 15, 2, 1, AD);
    } else if (h === 'hood') {
      P.R(9, 2, 8, 2, H); P.R(7, 3, 12, 3, H); P.R(6, 5, 3, 9, H); P.R(17, 5, 3, 9, H);
      P.R(9, 2, 5, 1, HL); P.R(7, 3, 4, 2, HL); P.R(18, 6, 2, 7, HD); P.P(19, 12, HD);
      P.R(6, 13, 4, 3, H); P.R(16, 13, 4, 3, H); P.R(6, 15, 4, 1, HD); P.R(16, 15, 4, 1, HD);
      P.R(9, 7, 8, 1, HD); P.P(9, 8, HD); P.P(16, 8, HD); P.P(9, 12, HD); P.P(16, 12, HD);
      P.P(11, 5, HD); P.P(14, 5, HD);
    } else if (h === 'veil') {
      P.R(9, 3, 8, 2, H); P.R(8, 5, 10, 1, H); P.R(10, 3, 4, 1, HL); P.R(9, 5, 8, 1, A);
      const v1 = 'rgba(232,226,214,0.72)', v2 = 'rgba(232,226,214,0.42)';
      P.R(8, 6, 10, 1, v2);
      for (let y = 6; y <= 12; y++) { P.P(8, y, v1); P.P(17, y, v1); if (y % 2 === 0) { P.P(9, y, v2); P.P(16, y, v2); } }
    } else if (h === 'furcap') {
      P.R(8, 2, 10, 4, H); P.R(7, 3, 12, 3, H); P.R(8, 2, 5, 2, HL); P.R(17, 3, 2, 3, HD);
      for (const [fx, fy, c] of [[8, 4, HL], [10, 3, HD], [12, 4, HL], [15, 3, HD], [18, 4, HL], [9, 5, HD], [13, 5, HL], [16, 5, HD], [19, 2, HD], [7, 5, HD]]) P.P(fx, fy, c);
      P.R(7, 6, 2, 3, H); P.R(19, 6, 2, 3, H); P.P(7, 9, HD); P.P(20, 9, HD);
    } else if (h === 'crown') {
      P.R(8, 6, 10, 2, '#c8a44a'); P.R(9, 5, 2, 1, '#e0c060'); P.R(12, 4, 2, 2, '#e0c060'); P.R(15, 5, 2, 1, '#e0c060');
      P.R(8, 7, 10, 1, '#8a6a2a'); P.P(12, 6, '#8ff0ff'); P.P(13, 6, '#8ff0ff'); P.P(10, 6, '#b04a4a'); P.P(15, 6, '#b04a4a');
      P.P(9, 6, '#fff0b0'); P.P(16, 6, '#fff0b0');
    } else if (h === 'band') {
      const b = L.blindfold || '#b8b0b8', bD = shade(b, 0.74), bL = shade(b, 1.15);
      P.R(8, 10, 10, 2, b); P.R(8, 10, 10, 1, bL); P.P(10, 11, bD); P.P(15, 11, bD); P.R(7, 10, 1, 2, bD); P.R(18, 10, 1, 2, bD);
    } else if (h === 'plague') {
      const bk = L.beak || '#d6cbb8', bkD = shade(bk, 0.76), bkL = shade(bk, 1.1);
      P.R(8, 2, 10, 3, H); P.R(7, 4, 12, 4, H); P.R(7, 2, 6, 1, HL); P.R(17, 5, 2, 3, HD);
      P.R(10, 8, 6, 4, bk); P.R(11, 12, 4, 2, bk); P.R(12, 13, 2, 2, bk); P.R(10, 8, 6, 1, bkL); P.P(15, 10, bkD); P.P(13, 12, bkD); P.P(13, 14, bkD);
      P.R(10, 9, 2, 2, '#1a1c22'); P.P(10, 9, '#9ec8d8'); P.R(14, 9, 2, 2, '#1a1c22'); P.P(14, 9, '#9ec8d8');
      P.R(8, 9, 2, 1, '#2a241e'); P.R(16, 9, 2, 1, '#2a241e');
    }
  }
  function hatSide(P, L, C) {
    const h = L.hat, H = C.hat, HD = C.hatD, HL = C.hatL, A = C.accent, AD = C.accentD, AL = C.accentL;
    if (h === 'tophat') {
      P.R(9, 1, 8, 6, H); P.R(9, 1, 8, 1, HL); P.R(11, 1, 3, 1, HL); P.R(9, 2, 1, 4, HL); P.R(16, 2, 1, 4, HD);
      P.R(9, 6, 8, 1, A); P.R(10, 6, 3, 1, AL);
      P.R(5, 7, 16, 2, H); P.R(5, 7, 6, 1, HL); P.R(19, 7, 3, 1, H); P.R(5, 9, 16, 1, HD);
    } else if (h === 'bowler') {
      P.R(10, 3, 6, 1, H); P.R(9, 4, 8, 3, H); P.R(10, 3, 3, 1, HL); P.R(9, 4, 2, 2, HL); P.R(16, 4, 1, 3, HD);
      P.R(9, 6, 8, 1, A); P.P(11, 6, AL);
      P.R(6, 7, 14, 2, H); P.R(6, 7, 5, 1, HL); P.R(20, 7, 2, 1, H); P.R(6, 9, 14, 1, HD);
    } else if (h === 'widebrim') {
      P.R(11, 2, 4, 1, H); P.R(10, 3, 6, 1, H); P.R(9, 4, 8, 3, H); P.R(10, 3, 3, 1, HL); P.R(9, 4, 2, 2, HL); P.R(16, 5, 1, 2, HD);
      P.R(9, 6, 8, 1, A); P.R(10, 6, 3, 1, AL);
      P.R(4, 7, 18, 2, H); P.R(21, 6, 2, 2, H); P.R(5, 7, 8, 1, HL); P.R(4, 9, 18, 1, HD); P.P(22, 8, HD); P.R(3, 8, 1, 1, H);
    } else if (h === 'souwester') {
      P.R(10, 3, 6, 1, H); P.R(9, 4, 8, 3, H); P.R(10, 3, 3, 1, HL); P.R(9, 4, 2, 2, HL);
      P.R(7, 6, 10, 1, H); P.R(4, 7, 18, 2, H); P.R(5, 7, 7, 1, HL); P.R(3, 8, 4, 2, H); P.R(4, 9, 18, 1, HD);
    } else if (h === 'tricorn') {
      P.R(10, 3, 6, 1, H); P.R(9, 4, 8, 2, H); P.R(10, 3, 3, 1, HL); P.R(9, 4, 2, 1, HL); P.R(9, 6, 8, 1, A); P.P(11, 6, AL);
      P.R(3, 5, 3, 2, H); P.R(21, 5, 2, 2, H); P.R(4, 7, 18, 2, H); P.R(5, 9, 16, 1, HD); P.R(20, 9, 3, 1, HD);
      P.R(3, 5, 2, 1, HL); P.P(4, 7, A); P.P(21, 7, A);
    } else if (h === 'cap') {
      P.R(9, 4, 8, 2, H); P.R(10, 4, 3, 1, HL); P.R(9, 5, 8, 1, HD); P.R(9, 6, 8, 1, A);
      P.R(8, 7, 8, 1, H); P.R(16, 6, 5, 2, H); P.R(16, 6, 4, 1, HL); P.R(9, 8, 12, 1, HD);
    } else if (h === 'bonnet') {
      P.R(7, 3, 11, 2, H); P.R(6, 5, 3, 8, H); P.R(7, 12, 10, 2, H); P.R(7, 3, 8, 1, HL); P.R(6, 5, 1, 7, HD);
      for (let y = 6; y < 12; y++) { P.P(9, y, HL); P.P(16, y, C.shirtD); }
      P.R(11, 14, 6, 1, A); P.P(10, 14, AD); P.P(16, 14, AD); P.P(12, 15, AD); P.P(13, 15, AD);
    } else if (h === 'hood') {
      P.R(9, 2, 8, 2, H); P.R(7, 3, 10, 3, H); P.R(6, 5, 4, 9, H); P.R(7, 13, 5, 3, H);
      P.R(9, 2, 4, 1, HL); P.R(7, 3, 3, 2, HL); P.R(6, 5, 1, 8, HD); P.R(7, 15, 5, 1, HD);
      P.R(15, 5, 2, 3, H); P.P(16, 8, HD); P.P(10, 8, HD); P.R(10, 7, 6, 1, HD); P.P(9, 12, HD);
    } else if (h === 'veil') {
      P.R(9, 3, 8, 2, H); P.R(8, 5, 9, 1, H); P.R(10, 3, 4, 1, HL); P.R(9, 5, 8, 1, A);
      const v1 = 'rgba(232,226,214,0.72)', v2 = 'rgba(232,226,214,0.42)';
      P.R(8, 6, 10, 1, v2);
      for (let y = 6; y <= 12; y++) { P.P(8, y, v1); P.P(17, y, v1); if (y % 2 === 0) { P.P(10, y, v2); } }
    } else if (h === 'furcap') {
      P.R(8, 2, 10, 4, H); P.R(7, 3, 12, 3, H); P.R(8, 2, 4, 2, HL); P.R(17, 3, 2, 3, HD);
      for (const [fx, fy, c] of [[8, 4, HL], [10, 3, HD], [12, 4, HL], [15, 3, HD], [18, 4, HL], [9, 5, HD], [13, 5, HL], [16, 5, HD], [19, 2, HD], [7, 5, HD]]) P.P(fx, fy, c);
      P.R(9, 6, 2, 3, H); P.P(9, 9, HD); P.P(10, 8, HD);
    } else if (h === 'crown') {
      P.R(8, 6, 10, 2, '#c8a44a'); P.R(9, 5, 2, 1, '#e0c060'); P.R(12, 4, 2, 2, '#e0c060'); P.R(15, 5, 2, 1, '#e0c060');
      P.R(8, 7, 10, 1, '#8a6a2a'); P.P(12, 6, '#8ff0ff'); P.P(13, 6, '#8ff0ff'); P.P(10, 6, '#b04a4a'); P.P(16, 6, '#fff0b0');
    } else if (h === 'band') {
      const b = L.blindfold || '#b8b0b8', bD = shade(b, 0.74), bL = shade(b, 1.15);
      P.R(8, 10, 9, 2, b); P.R(8, 10, 9, 1, bL); P.P(11, 11, bD); P.P(15, 11, bD); P.R(7, 10, 1, 2, bD);
    } else if (h === 'plague') {
      const bk = L.beak || '#d6cbb8', bkD = shade(bk, 0.76), bkL = shade(bk, 1.1);
      P.R(8, 2, 10, 3, H); P.R(7, 4, 10, 4, H); P.R(7, 2, 5, 1, HL); P.R(16, 5, 2, 3, HD);
      P.R(12, 8, 6, 4, bk); P.R(17, 10, 4, 3, bk); P.R(21, 11, 1, 2, bk); P.R(12, 8, 5, 1, bkL); P.P(18, 12, bkD); P.P(22, 12, bkD); P.P(15, 12, bkD);
      P.R(14, 9, 2, 2, '#1a1c22'); P.P(14, 9, '#9ec8d8'); P.R(8, 9, 4, 1, '#2a241e');
    }
  }
  function hatUp(P, L, C) {
    // Rückansicht: dieselben Hüte, ohne Gesichtsdetails
    hatDown(P, L, C);
  }

  /* ---------- Extras ---------- */
  function extrasDown(P, L, C) {
    if (C.beard) {
      P.R(10, 12, 6, 2, C.beard); P.R(11, 14, 4, 2, C.beard); P.P(12, 15, C.beardD); P.P(13, 15, C.beardD);
      P.P(10, 11, C.beard); P.P(15, 11, C.beard); P.R(12, 11, 2, 1, C.beardD); P.P(12, 12, C.beardL);
    }
    if (L.hat === 'plague') { /* Maske liegt über dem Bart */ }
  }
  function extrasSide(P, L, C) {
    if (C.beard) {
      P.R(11, 12, 5, 3, C.beard); P.R(12, 14, 3, 2, C.beard); P.P(14, 15, C.beardD); P.R(14, 11, 2, 1, C.beardD); P.P(12, 12, C.beardL);
    }
    if (L.satchel) {
      P.R(8, 20, 6, 4, '#4a3626'); P.R(8, 20, 6, 1, '#6a5038'); P.P(11, 22, '#c8a04a'); P.R(9, 15, 1, 5, '#4a3626');
    }
  }

  /* ---------- Vorderansicht (down) ---------- */
  function drawDown(x, L, dir, frame) {
    const PN = pen(x), R = PN.R, P = PN.P, C = palette(L), up = dir === 'up';
    const fL = frame === 1 ? 1 : 0, fR = frame === 2 ? 1 : 0;
    // Umhang hinter der Figur
    if (L.cape) { R(5, 15, 16, 14, C.coatD); R(4, 20, 18, 10, C.coatD); P(4, 20, C.coat); P(21, 20, C.coat); P(5, 29, C.coatD); P(20, 29, C.coatD); }
    // Beine / Untergewand
    if (L.outfit === 'coat') {
      R(9, 24, 3, 5, C.pants); R(14, 24, 3, 5, C.pants); P(11, 26, C.pantsD); P(14, 25, C.pantsD);
      R(8, 28 + fL, 4, 3, C.boots); R(14, 28 + fR, 4, 3, C.boots);
      P(9, 28 + fL, C.bootL); P(15, 28 + fR, C.bootL); P(10, 29 + fL, C.boots); R(8, 30 + fL, 4, 1, INK); R(14, 30 + fR, 4, 1, INK);
      // langer Mantel / Rockschöße
      R(7, 22, 5, 7, C.coat); R(8, 27, 4, 2, C.coat); R(14, 22, 5, 7, C.coat); R(14, 27, 4, 2, C.coat);
      P(8, 23, C.coatL); P(8, 26, C.coatD); P(17, 23, C.coatD); P(17, 26, C.coatD); P(11, 23, C.coatD); P(14, 23, C.coatD);
      R(7, 28, 5, 1, C.coatD); R(14, 28, 5, 1, C.coatD);
    } else if (L.outfit === 'dress') {
      R(8, 21, 10, 3, C.base); R(7, 23, 12, 4, C.base); R(6, 27, 14, 3, C.base); R(6, 29, 14, 1, C.baseD);
      P(9, 25, C.baseD); P(9, 26, C.baseD); P(13, 27, C.baseD); P(16, 25, C.baseD); P(16, 26, C.baseD);
      R(9, 23, 2, 1, C.baseL); P(8, 25, C.baseL); P(11, 28, C.baseL); P(15, 24, C.baseL);
      R(6, 28, 14, 1, C.accentD); for (let k = 7; k < 19; k += 2) P(k, 28, C.accent);
      R(10, 29, 3, 2, C.boots); R(14, 29, 3, 2, C.boots); P(10, 29, C.bootL); P(14, 29, C.bootL);
      if (L.apron) {
        R(9, 19, 8, 3, C.shirt); R(8, 22, 10, 3, C.shirt); R(7, 25, 12, 4, C.shirt);
        R(7, 28, 12, 1, C.shirtD); P(11, 24, C.shirtD); P(15, 26, C.shirtD); P(10, 27, C.shirtD); P(9, 20, C.shirtD); P(16, 20, C.shirtD);
      }
    } else {
      R(8, 20, 10, 4, C.base); R(7, 24, 12, 5, C.base); R(6, 29, 14, 2, C.base); R(6, 30, 14, 1, C.baseD);
      P(9, 24, C.baseD); P(16, 24, C.baseD); P(12, 26, C.baseD); P(13, 28, C.baseD); P(8, 27, C.baseL); P(11, 22, C.baseL);
      R(6, 28, 14, 1, C.accentD); P(10, 28, C.accent); P(15, 28, C.accent);
      R(10, 30, 2, 1, C.boots); R(14, 30, 2, 1, C.boots);
    }
    // Oberkörper
    if (L.outfit !== 'robe') {
      R(8, 15, 10, 8, L.outfit === 'coat' ? C.coat : C.base); R(8, 15, 10, 1, L.outfit === 'coat' ? C.coatL : C.baseL);
      R(8, 16, 1, 6, C.coatD); R(17, 16, 1, 6, C.coatD);
      if (L.outfit === 'coat') {
        if (!up) {
          R(11, 15, 4, 3, C.shirt); P(12, 17, C.shirtD); P(13, 17, C.shirtD);
          R(10, 16, 1, 3, C.coatL); R(15, 16, 1, 3, C.coatL); P(10, 15, C.coatL); P(15, 15, C.coatL);
          R(12, 15, 2, 2, C.accent); P(12, 15, C.accentL);
          P(12, 19, C.accent); P(12, 21, C.accent); P(12, 23, C.accent);
        } else {
          R(12, 16, 2, 7, C.coatD); R(8, 22, 10, 1, C.coatD); P(12, 22, C.accent); P(8, 16, C.coatL);
        }
      } else if (!up) {
        R(11, 15, 4, 2, C.shirt); P(12, 16, C.accent); P(13, 16, C.accentD);
        R(12, 18, 2, 4, C.coatD); P(12, 19, C.accent); P(13, 21, C.accent); P(13, 20, C.coat2);
        if (L.shawl) {
          R(7, 14, 12, 4, C.coat2); R(6, 16, 14, 2, C.coat2); R(7, 14, 12, 1, C.coat2L);
          P(9, 17, C.coat2D); P(14, 17, C.coat2D); P(16, 16, C.coat2D); P(8, 16, C.coat2L); P(17, 17, C.coat2D);
          for (let k = 6; k < 20; k += 2) P(k, 18, C.coat2D);
        }
      } else {
        R(11, 15, 4, 2, C.shirt); P(12, 16, C.accent);
        for (let y = 18; y < 23; y += 2) { P(12, y, C.coatD); P(13, y, C.coatD); }
      }
    } else {
      R(8, 15, 10, 6, C.base); R(8, 15, 10, 1, C.baseL); R(8, 16, 1, 5, C.baseD); R(17, 16, 1, 5, C.baseD);
      if (!up) { R(11, 15, 4, 3, C.shirt); R(12, 16, 2, 4, C.accentD); P(12, 18, C.accent); P(13, 20, C.accent); P(13, 22, C.accent); }
      else { R(12, 16, 2, 4, C.accentD); P(12, 18, C.accent); }
      R(8, 21, 10, 1, C.coat2); P(12, 21, C.accent); P(13, 21, C.accent);
      if (L.fur) { R(6, 14, 14, 3, C.coat2); R(7, 14, 5, 1, C.coat2L); for (const [fx, fy] of [[7, 15], [10, 16], [13, 15], [16, 16], [18, 15]]) P(fx, fy, C.coat2D); }
    }
    // Arme
    if (!L.cape) {
      const sL = frame === 1 ? 1 : 0, sR = frame === 2 ? 1 : 0;
      R(6, 16, 3, 8, C.coatD); R(17, 16, 3, 8, L.outfit === 'coat' ? C.coat : C.base);
      P(6, 16, C.coat); P(7, 16, C.coatL); P(19, 16, C.coatD);
      R(6, 23 + sL, 3, 1, C.shirtD); R(17, 23 + sR, 3, 1, C.shirtD);
      R(6, 24 + sL, 3, 2, C.skin); R(17, 24 + sR, 3, 2, C.skin); P(7, 25 + sL, C.skinD); P(18, 25 + sR, C.skinD);
      if (L.fur) { R(5, 15, 4, 3, C.coat2); R(17, 15, 4, 3, C.coat2); P(5, 17, C.coat2D); P(20, 17, C.coat2D); P(6, 15, C.coat2L); P(18, 15, C.coat2L); }
    } else {
      R(5, 15, 3, 12, C.coat2); R(18, 15, 3, 12, C.coat2); R(5, 15, 3, 1, C.coat2L); P(5, 26, C.coat2D); P(20, 26, C.coat2D); P(6, 25, C.coat2D); P(19, 25, C.coat2D);
      P(8, 17, C.accent); P(17, 17, C.accent); if (!up) { P(8, 18, C.accentD); P(17, 18, C.accentD); }
      R(6, 25, 2, 2, C.skin); R(18, 25, 2, 2, C.skin); P(6, 26, C.skinD); P(19, 26, C.skinD);
    }
    if (L.satchel && !up) { R(17, 21, 4, 4, '#4a3626'); R(17, 21, 4, 1, '#6a5038'); P(18, 22, '#c8a04a'); for (let k = 0; k < 6; k++) P(8 + k, 15 + k, '#4a3626'); }
    // Hals, Kopf, Haare
    R(11, 14, 4, 1, C.skinD);
    if (up) {
      hairBackUp(PN, L, C);
    } else {
      hairLongBack(PN, L, C);
      hairDown(PN, L, C);
      faceDown(PN, L, C);
    }
    // Hinten liegende Haare bei up über Schultern
    if (up && (L.long || L.hairStyle === 'long')) {
      R(7, 8, 3, 10, C.hair); R(16, 8, 3, 10, C.hair); P(8, 12, C.hairL); P(18, 14, C.hairL); P(8, 17, C.hairD); P(18, 17, C.hairD);
    }
    if (!up) { extrasDown(PN, L, C); if (L.fur) { P(8, 13, C.coat2); P(17, 13, C.coat2); } }
    // Kopfbedeckung
    if (up) hatUp(PN, L, C); else hatDown(PN, L, C);
    if (L.hat === 'none' && up) { R(11, 6, 1, 1, C.hairL); R(13, 9, 1, 1, C.hairD); }
  }

  /* ---------- Seitenansicht (right; left wird gespiegelt) ---------- */
  function drawSide(x, L, frame) {
    const PN = pen(x), R = PN.R, P = PN.P, C = palette(L);
    const fw = frame === 1 ? 1 : 0, bw = frame === 2 ? 1 : 0;
    if (L.cape) { R(5, 15, 12, 14, C.coatD); R(4, 21, 13, 9, C.coatD); P(4, 21, C.coat); P(15, 28, C.coatD); }
    if (L.outfit === 'coat') {
      // Beine: vorderes Bein x=12..14, hinteres x=9..11
      R(12, 24, 3, 5, C.pants); R(9, 24, 3, 5, C.pantsD);
      R(11 + fw, 28, 6 - fw, 3, C.boots); R(8 + bw, 28, 5 - bw, 3, C.boots);
      P(12 + fw, 28, C.bootL); P(9 + bw, 28, C.bootL); R(11 + fw, 30, 6 - fw, 1, INK); R(8 + bw, 30, 5 - bw, 1, INK);
      // Mantelschöße
      R(7, 22, 11, 7, C.coat); R(7, 27, 9, 2, C.coat); P(8, 23, C.coatL); P(17, 23, C.coatD); P(9, 26, C.coatD); P(9, 28, C.coatD); R(7, 29, 9, 1, C.coatD);
      P(15, 24, C.coatD); P(15, 26, C.coatD);
    } else if (L.outfit === 'dress') {
      R(9, 21, 7, 3, C.base); R(8, 23, 10, 4, C.base); R(7, 27, 12, 3, C.base); R(7, 29, 12, 1, C.baseD);
      P(10, 25, C.baseD); P(12, 27, C.baseD); P(15, 25, C.baseD); R(10, 23, 2, 1, C.baseL); P(9, 28, C.baseL);
      R(7, 28, 12, 1, C.accentD); P(10, 28, C.accent); P(15, 28, C.accent);
      R(11, 29, 5, 2, C.boots); P(12, 29, C.bootL); P(11, 30, INK); P(15, 30, INK);
      if (L.apron) { R(13, 19, 4, 9, C.shirt); R(12, 25, 6, 4, C.shirt); R(12, 28, 6, 1, C.shirtD); P(14, 23, C.shirtD); }
    } else {
      R(9, 20, 7, 4, C.base); R(8, 24, 9, 5, C.base); R(7, 29, 11, 2, C.base); R(7, 30, 11, 1, C.baseD);
      P(10, 24, C.baseD); P(14, 26, C.baseD); P(9, 27, C.baseL); R(7, 28, 11, 1, C.accentD); P(10, 28, C.accent);
      R(11, 30, 3, 1, C.boots);
      if (L.fur) { R(6, 14, 13, 3, C.coat2); R(7, 14, 5, 1, C.coat2L); P(8, 16, C.coat2D); P(12, 15, C.coat2D); P(16, 16, C.coat2D); }
    }
    // Oberkörper (Seitenansicht, leicht nach rechts gedreht)
    if (L.outfit === 'coat') {
      R(8, 15, 9, 8, C.coat); R(8, 15, 9, 1, C.coatL); R(8, 16, 1, 6, C.coatD); R(16, 16, 1, 6, C.coatD);
      R(14, 15, 3, 3, C.shirt); P(15, 17, C.shirtD); R(15, 15, 1, 3, C.coatL);
      R(14, 15, 2, 2, C.accent); P(14, 15, C.accentL);
      P(15, 19, C.accent); P(15, 21, C.accent); R(8, 22, 9, 1, C.coatD); P(15, 22, C.accent);
    } else if (L.outfit === 'dress') {
      R(8, 15, 9, 7, C.base); R(8, 15, 9, 1, C.baseL); R(8, 16, 1, 6, C.coatD); R(16, 16, 1, 5, C.coatD);
      R(12, 15, 4, 2, C.shirt); P(14, 16, C.accent); R(14, 18, 2, 4, C.coatD); P(15, 19, C.accent);
      if (L.shawl) { R(7, 14, 11, 4, C.coat2); R(6, 16, 13, 2, C.coat2); R(7, 14, 11, 1, C.coat2L); P(9, 17, C.coat2D); P(14, 17, C.coat2D); P(16, 16, C.coat2D); for (let k = 6; k < 19; k += 2) P(k, 18, C.coat2D); }
    } else {
      R(8, 15, 9, 6, C.base); R(8, 15, 9, 1, C.baseL); R(8, 16, 1, 5, C.baseD); R(16, 16, 1, 5, C.baseD);
      R(13, 15, 3, 3, C.shirt); R(14, 16, 2, 4, C.accentD); P(14, 18, C.accent); R(8, 21, 9, 1, C.coat2); P(14, 21, C.accent);
      if (L.fur) { R(6, 14, 13, 3, C.coat2); R(7, 14, 5, 1, C.coat2L); P(8, 16, C.coat2D); P(12, 15, C.coat2D); P(16, 16, C.coat2D); }
    }
    // Arme (seitlich sichtbar, schwingen mit)
    if (!L.cape) {
      const sw = frame === 1 ? 1 : frame === 2 ? -1 : 0;
      R(10 + sw, 16, 4, 8, L.outfit === 'coat' ? C.coatD : C.base); P(10 + sw, 16, C.coatL); P(13 + sw, 17, C.coatD);
      R(10 + sw, 23, 4, 1, C.shirtD); R(10 + sw, 24, 4, 2, C.skin); P(11 + sw, 25, C.skinD);
      if (L.fur) { R(9 + sw, 15, 6, 3, C.coat2); P(9 + sw, 17, C.coat2D); P(14 + sw, 17, C.coat2D); P(10 + sw, 15, C.coat2L); }
    } else {
      R(8, 15, 4, 12, C.coat2); P(8, 15, C.coat2L); P(8, 26, C.coat2D); P(11, 25, C.coat2D); P(9, 17, C.accent);
      R(11, 25, 2, 2, C.skin); P(12, 26, C.skinD);
    }
    if (L.satchel) { R(16, 21, 4, 4, '#4a3626'); R(16, 21, 4, 1, '#6a5038'); P(17, 22, '#c8a04a'); P(8, 15, '#4a3626'); P(9, 16, '#4a3626'); }
    // Hals & Kopf im Profil
    R(11, 14, 4, 1, C.skinD);
    hairFrameSide(PN, L, C);
    faceSide(PN, L, C);
    if (L.beard) { R(11, 12, 5, 3, C.beard); R(12, 14, 3, 2, C.beard); P(14, 15, C.beardD); R(14, 11, 2, 1, C.beardD); P(12, 12, C.beardL); }
    if (L.long || L.hairStyle === 'long') { R(6, 8, 3, 10, C.hair); P(7, 12, C.hairL); P(6, 17, C.hairD); P(8, 16, C.hairD); }
    hatSide(PN, L, C);
    if (L.hat === 'none') { P(11, 6, C.hairL); P(10, 8, C.hairD); }
  }

  function buildCanvas(L, dir, frame) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    if (dir === 'left') { x.save(); x.translate(W, 0); x.scale(-1, 1); drawSide(x, L, frame); x.restore(); }
    else if (dir === 'right') drawSide(x, L, frame);
    else drawDown(x, L, dir, frame);
    // Dunkle Aussenlinie wie bei den Jäger-Sprites
    const img = x.getImageData(0, 0, W, H), d = img.data, oc = [14, 10, 18], add = [];
    for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
      if (d[(py * W + px) * 4 + 3] > 128) continue;
      const near = [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => { const nx = px + dx, ny = py + dy; return nx >= 0 && ny >= 0 && nx < W && ny < H && d[(ny * W + nx) * 4 + 3] > 128; });
      if (near) add.push(py * W + px);
    }
    for (const p of add) { const o = p * 4; d[o] = oc[0]; d[o + 1] = oc[1]; d[o + 2] = oc[2]; d[o + 3] = 255; }
    x.putImageData(img, 0, 0);
    return c;
  }

  const cache = {};
  Art.NPC_LOOKS = LOOKS;
  Art.chars = function (lookKey) {
    // PixelLab-Sprites (world_assets.js) haben Vorrang vor den gezeichneten Figuren
    const gen = NB.WorldAssets && NB.WorldAssets.npcSprites && NB.WorldAssets.npcSprites[lookKey];
    if (gen) return gen;
    if (!cache[lookKey]) {
      const L = LOOKS[lookKey] || LOOKS.player, set = {};
      for (const dir of ['down', 'up', 'left', 'right']) set[dir] = [0, 1, 2].map((frame) => buildCanvas(L, dir, frame));
      cache[lookKey] = set;
    }
    return cache[lookKey];
  };
  // Zeichnet eine Figur an derselben Stelle und im selben Maßstab wie Jäger und Jägerin (26x32 auf 20x24, Füße auf y+20, Mitte x+8).
  // PixelLab-NPCs sind 64x64-Bilder und werden auf 27x28 Weltpixel (Füße auf y+21, Mitte x+8) skaliert.
  Art.drawChar = function (ctx, lookKey, dir, frame, x, y) {
    const gen = NB.WorldAssets && NB.WorldAssets.npcSprites && NB.WorldAssets.npcSprites[lookKey];
    if (gen) {
      const img = (gen[dir] || gen.down)[0];
      const gw = 27, gh = 28;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, Math.round(x + 8 - gw / 2), Math.round(y + 21 - gh), gw, gh);
      return;
    }
    const set = Art.chars(lookKey), d = set[dir] || set.down;
    const dw = Math.round(W * SCALE), dh = Math.round(H * SCALE);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(d[((frame % 3) + 3) % 3], Math.round(x + 8 - Math.round(dw / 2)), Math.round(y + 20 - dh), dw, dh);
  };
})();
