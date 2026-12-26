/* Geheimnis von Lockley – rundenbasierter Kampf mit Pixel-Animation und Monsterschreien (js/cries.js) */
(function () {
  'use strict';
  const NB = (window.NB = window.NB || {});
  const D = NB.Data, Art = NB.Art, HD = Art.HD;
  const Battle = (NB.Battle = {});
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const BACK = { back: true };

  let G = null, state = null, battle = null, view = null, raf = 0, lastTs = 0;
  let keyHandler = null, skipResolve = null, cmdActive = false;
  let L = null, resizeBound = false, loopN = 0, starting = false;
  // 0.29.0: Eigene Angriffsanimationen je Attacke (z. B. Abyssal Hierophant). Art und Schrei richten sich weiter nach der Attackenart.
  const MOVE_ANIM = {
    hierophant: { federfluch: 'umbraltriad', abgrundglocke: 'forbiddenrevelation', seelenraub: 'voidgate' }
  };

  /* ---------- Werte & Regeln ---------- */
  function speciesOf(id) { return D.SPECIES[id]; }
  function unlockedMoves(speciesId, level) {
    const sp = speciesOf(speciesId);
    const out = [];
    for (const l of sp.learnset) if (l.lvl <= level) { const i = out.indexOf(l.move); if (i >= 0) out.splice(i, 1); out.push(l.move); }
    return out.slice(-4);
  }
  function stats(m) {
    const sp = speciesOf(m.species), out = {};
    for (const k of D.STAT_KEYS) out[k] = Math.floor(sp.base[k] + sp.growth[k] * (m.level - 1));
    return out;
  }
  const MAX_LEVEL = 100;
  // EP-Kurve an einer Stelle: Bedarf = base + quad·L² + cubic·L³, Gewinn = gainBase + gainQuad·L².
  // Früh etwa 2 Kämpfe pro Level, später langsam mehr (auf Level 100 rund 3,6) – so bleibt Level 100 ohne endloses Grinden erreichbar.
  const XP_CURVE = { base: 40, quad: 5, cubic: 0.04, gainBase: 10, gainQuad: 2.5 };
  function xpToNext(level) { return Math.round(XP_CURVE.base + XP_CURVE.quad * level * level + XP_CURVE.cubic * level * level * level); }
  function xpGain(speciesId, level, mult) {
    const sp = speciesOf(speciesId);
    const rar = { common: 1, uncommon: 1.3, rare: 1.7, boss: 4 }[sp.rarity] || 1;
    return Math.max(1, Math.round((XP_CURVE.gainBase + XP_CURVE.gainQuad * level * level) * rar * (mult || 1)));
  }
  // Level-Cap: hängt am ersten noch nicht besiegten Wegweiser-Miniboss (D.MINIBOSSES, in Reise-Reihenfolge).
  // Nach dem letzten Miniboss ist Level 100 frei.
  function nextMiniboss(st) {
    const s = st || state || (NB.Game && NB.Game.state) || null;
    const fl = (s && s.flags) || {};
    for (const b of (D.MINIBOSSES || [])) if (!fl[b.flag]) return b;
    return null;
  }
  function levelCap(st) {
    const mb = nextMiniboss(st);
    return Math.min(MAX_LEVEL, mb ? (mb.cap || MAX_LEVEL) : MAX_LEVEL);
  }
  function goldGain(speciesId, level, mult) {
    const sp = speciesOf(speciesId);
    if (sp.rarity === 'boss') return 0;
    const rar = sp.rarity === 'rare' ? 1.3 : 1;
    return Math.round((5 + level * 4) * rar * (mult || 1));
  }
  // Mana: Der Normale Angriff kostet kein Mana. Alle Spezialangriffe (physisch, magisch, Status) kosten Mana.
  function maxMana(m) { return stats(m).mana; }
  function moveCost(mv) { return mv && !mv.basic ? (mv.cost || 0) : 0; }
  function canUseMove(m, id) { return moveCost(D.MOVES[id]) <= (m.mana || 0); }
  function typeEff(atkType, defType) {
    const row = D.TYPE_CHART[atkType];
    return (row && row[defType]) || 1;
  }
  function stageMult(s) { return [0.5, 0.67, 1, 1.5, 2][Math.max(0, Math.min(4, (s || 0) + 2))]; }
  function activeAlly() { return state.party[battle.allyIndex]; }
  function effStat(m, key, side) {
    const st = stats(m); let v = st[key];
    if (key === 'atk' && m.status && m.status.id === 'burn') v *= 0.7;
    return Math.max(1, Math.floor(v * stageMult(battle.stages[side][key] || 0)));
  }
  function hpColor(p) { return p > 0.5 ? '#5de06a' : p > 0.25 ? '#ffd95e' : '#ff5d5d'; }
  function statusLabel(st) { return st ? ({ burn: 'BRAND', poison: 'GIFT', sleep: 'SCHLAF' }[st.id] || '') : ''; }
  function abilityLabel(mv) { return mv.cat === 'spec' ? 'Magisch' : mv.cat === 'status' ? 'Status' : 'Physisch'; }
  Battle.MAX_LEVEL = MAX_LEVEL; Battle.XP_CURVE = XP_CURVE; Battle.xpGain = xpGain;
  Battle.levelCap = levelCap; Battle.nextMiniboss = nextMiniboss;
  Battle.stats = stats; Battle.xpToNext = xpToNext; Battle.unlockedMoves = unlockedMoves; Battle.typeEff = typeEff;
  Battle.maxMana = maxMana; Battle.moveCost = moveCost;
  Battle.activeSpeciesName = function () { return battle && state.party[battle.allyIndex] ? speciesOf(state.party[battle.allyIndex].species).name : ''; };

  /* ---------- DOM ---------- */
  function $(id) { return document.getElementById(id); }
  function setMsg(text) { const el = $('b-msg'); if (el) el.textContent = text; }
  function setLog(text) { const el = $('b-log-text'); if (el) el.textContent = text || ''; }
  // logText: eigener Text fuers Kampflog (null = Log unveraendert lassen, z. B. fuer Zusatzsaetze wie "Das ist sehr effektiv!") 
  function say(text, ms, logText) {
    if (logText !== null) setLog(logText === undefined ? text : logText);
    setMsg(text);
    return new Promise((res) => {
      let done = false;
      const finish = () => {
        if (done) return; done = true; clearTimeout(tm);
        const el = $('b-msg'); if (el) el.removeEventListener('click', finish);
        if (skipResolve === finish) skipResolve = null;
        res();
      };
      const tm = setTimeout(finish, ms == null ? 800 : ms);
      skipResolve = finish;
      $('b-msg').addEventListener('click', finish);
    });
  }
  function updateHud() {
    if (!battle) return;
    const foe = battle.foe, ally = activeAlly();
    if (foe) {
      const max = stats(foe).hp, p = Math.max(0, foe.hp / max);
      $('b-foe-name').textContent = foe.name;
      $('b-foe-lv').textContent = 'Lv ' + foe.level;
      const fsp = speciesOf(foe.species);
      $('b-foe-type').textContent = D.TYPES[fsp.type].name;
      $('b-foe-type').style.background = D.TYPES[fsp.type].color;
      $('b-foe-bar').style.width = (p * 100) + '%'; $('b-foe-bar').style.background = hpColor(p);
      $('b-foe-hp').textContent = Math.max(0, foe.hp) + ' / ' + max;
      $('b-foe-status').textContent = statusLabel(foe.status);
      const fMaxMana = maxMana(foe), fMana = Math.max(0, Math.min(fMaxMana, foe.mana == null ? fMaxMana : foe.mana));
      $('b-foe-mpbar').style.width = (fMana / fMaxMana * 100) + '%';
      $('b-foe-mp').textContent = 'Mana ' + fMana + ' / ' + fMaxMana;
    } else {
      $('b-foe-name').textContent = ''; $('b-foe-bar').style.width = '0%'; $('b-foe-hp').textContent = ''; $('b-foe-status').textContent = ''; $('b-foe-type').textContent = ''; $('b-foe-type').style.background = '';
      $('b-foe-mpbar').style.width = '0%'; $('b-foe-mp').textContent = '';
    }
    if (ally) {
      const sp = speciesOf(ally.species), st = stats(ally), max = st.hp, p = Math.max(0, ally.hp / max);
      const cap = levelCap(), capped = ally.level >= cap;
      const need = xpToNext(ally.level), xpP = capped ? 1 : Math.max(0, Math.min(1, ally.xp / need));
      $('b-ally-name').textContent = sp.name;
      $('b-ally-lv').textContent = 'Lv ' + ally.level;
      $('b-ally-type').textContent = D.TYPES[sp.type].name;
      $('b-ally-type').style.background = D.TYPES[sp.type].color;
      $('b-ally-bar').style.width = (p * 100) + '%'; $('b-ally-bar').style.background = hpColor(p);
      $('b-ally-hp').textContent = Math.max(0, ally.hp) + ' / ' + max;
      $('b-ally-status').textContent = statusLabel(ally.status);
      const aMaxMana = maxMana(ally), aMana = Math.max(0, Math.min(aMaxMana, ally.mana == null ? aMaxMana : ally.mana));
      $('b-ally-mpbar').style.width = (aMana / aMaxMana * 100) + '%';
      $('b-ally-mp').textContent = 'Mana ' + aMana + ' / ' + aMaxMana;
      $('b-ally-xpbar').style.width = (xpP * 100) + '%';
      $('b-ally-xp').textContent = ally.level >= MAX_LEVEL ? 'EP MAX' : (capped ? 'LEVEL-CAP Lv ' + cap : 'EP ' + ally.xp + ' / ' + need);
    }
    if (L && L.portrait) placeHud();
  }

  /* ---------- Zeichnen & Animation ---------- */
  function pixelEllipse(ctx, cx, cy, rx, ry, color) {
    ctx.fillStyle = color;
    for (let dy = -ry; dy <= ry; dy += 2) {
      const k = Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry + 0.001))), hw = Math.round(rx * k);
      ctx.fillRect(Math.round(cx - hw), Math.round(cy + dy), hw * 2, 2);
    }
  }
  // Weicher, runder Schatten für schwebende Monster: halbtransparent in der Mitte, nach außen ausblendend.
  function softShadow(ctx, cx, cy, rx, ry) {
    if (rx <= 0 || ry <= 0) return;
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
    g.addColorStop(0, 'rgba(8,6,18,0.42)');
    g.addColorStop(0.55, 'rgba(8,6,18,0.26)');
    g.addColorStop(1, 'rgba(8,6,18,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // Fußpunkt auf der Plattform: Grundstellung in der Kreismitte, Schwebe-Arten um einen festen Abstand darüber.
  function standPoint(pl, size, hover) {
    return { x: pl.x, y: pl.y - 2 - (hover ? Math.round(size * 0.1) : 0) };
  }
  /* ---------- Kampf-Layout: Querformat und Hochformat mit schraeg gegenueberstehenden Monstern (Gegner oben rechts, Partner unten links) ---------- */
  function isPortraitBattle() {
    return !!(window.matchMedia && window.matchMedia('(orientation: portrait) and (max-width: 820px), (orientation: portrait) and (pointer: coarse)').matches);
  }
  function makeLayout(W, H, portrait) {
    if (!portrait) {
      // Querformat wie bei Pokemon: Gegner kleiner oben rechts (Status oben links), eigener Partner gross unten links (Status unten rechts).
      // Beide Felder halten Abstand zu den Statusanzeigen; Plattformen, Schatten, Ringe, Ballziel und Grasbueschel werden aus den Monsterpositionen abgeleitet.
      const foe = { x: 320, y: 18, s: 104 }, ally = { x: 44, y: 58, s: 140 };
      const foeFx = { x: Math.round(foe.x + foe.s * 0.5), y: Math.round(foe.y + foe.s * 0.5) };
      const allyFx = { x: Math.round(ally.x + ally.s * 0.5), y: Math.round(ally.y + ally.s * 0.5) };
      const foePlat = { x: Math.round(foe.x + foe.s * 0.5), y: Math.round(foe.y + foe.s * 0.91), rx: Math.round(foe.s * 0.43), ry: Math.round(foe.s * 0.095) };
      const allyPlat = { x: Math.round(ally.x + ally.s * 0.5), y: Math.round(ally.y + ally.s * 0.92), rx: Math.round(ally.s * 0.45), ry: Math.round(ally.s * 0.095) };
      for (const pl of [allyPlat, foePlat]) { pl.rxB = Math.round(pl.rx * 0.88); pl.ryB = Math.round(pl.ry * 0.8); pl.rx2 = Math.round(pl.rx * 0.76); pl.ry2 = Math.round(pl.ry * 0.6); }
      const tufts = [], tufts2 = [];
      for (const pl of [allyPlat, foePlat]) {
        for (const [fx, fy] of [[-0.78, 0.4], [-0.55, -0.4], [-0.18, 0.5], [0.2, -0.3], [0.52, 0.5], [0.76, -0.2]]) tufts.push([Math.round(pl.x + fx * pl.rx), Math.round(pl.y - 4 + fy * 5)]);
        for (const [fx, fy] of [[-0.45, -1], [0.34, -0.8]]) tufts2.push([Math.round(pl.x + fx * pl.rx), Math.round(pl.y - 5 + fy * 5)]);
      }
      return {
        portrait: false, W: 480, H: 270, foe, ally, foeFx, allyFx,
        allyLunge: { x: Math.round(ally.s * 0.23), y: -Math.round(ally.s * 0.08) }, foeLunge: { x: -Math.round(foe.s * 0.24), y: Math.round(foe.s * 0.06) },
        allyPlat, foePlat,
        foeShadow: { x: foePlat.x, y: foePlat.y + 2, rx: Math.round(foe.s * 0.27), ry: Math.round(foe.s * 0.055) },
        allyShadow: { x: allyPlat.x, y: allyPlat.y + 2, rx: Math.round(ally.s * 0.263), ry: Math.round(ally.s * 0.05) },
        foeRing: { x: foePlat.x, y: Math.round(foe.y + foe.s * 0.71) }, allyRing: { x: allyPlat.x, y: Math.round(ally.y + ally.s * 0.74) },
        tufts, tufts2
      };
    }
    const s = Math.round(W * 0.47);
    const foe = { x: Math.round(W - s - W * 0.05), y: Math.round(H * 0.135), s };
    const ally = { x: Math.round(W * 0.05), y: Math.round(H - s - H * 0.04), s };
    const foeFx = { x: Math.round(foe.x + s * 0.52), y: Math.round(foe.y + s * 0.5) };
    const allyFx = { x: Math.round(ally.x + s * 0.5), y: Math.round(ally.y + s * 0.5) };
    const foePlat = { x: Math.round(foe.x + s * 0.57), y: Math.round(foe.y + s * 0.93), rx: Math.round(s * 0.42), ry: Math.round(s * 0.095) };
    const allyPlat = { x: Math.round(ally.x + s * 0.45), y: Math.round(ally.y + s * 0.93), rx: Math.round(s * 0.45), ry: Math.round(s * 0.1) };
    for (const pl of [foePlat, allyPlat]) { pl.rxB = Math.round(pl.rx * 0.88); pl.ryB = Math.round(pl.ry * 0.8); pl.rx2 = Math.round(pl.rx * 0.76); pl.ry2 = Math.round(pl.ry * 0.6); }
    const tufts = [], tufts2 = [];
    for (const pl of [allyPlat, foePlat]) {
      for (const [fx, fy] of [[-0.78, 0.4], [-0.55, -0.4], [-0.18, 0.5], [0.2, -0.3], [0.52, 0.5], [0.76, -0.2]]) tufts.push([Math.round(pl.x + fx * pl.rx), Math.round(pl.y - 4 + fy * 5)]);
      for (const [fx, fy] of [[-0.45, -1], [0.34, -0.8]]) tufts2.push([Math.round(pl.x + fx * pl.rx), Math.round(pl.y - 5 + fy * 5)]);
    }
    return {
      portrait: true, W, H, foe, ally, foeFx, allyFx,
      allyLunge: { x: Math.round(s * 0.2), y: -Math.round(s * 0.24) }, foeLunge: { x: -Math.round(s * 0.2), y: Math.round(s * 0.24) },
      allyPlat, foePlat,
      foeShadow: { x: foePlat.x, y: foePlat.y + 3, rx: Math.round(s * 0.27), ry: Math.round(s * 0.05) },
      allyShadow: { x: allyPlat.x + Math.round(s * 0.02), y: allyPlat.y + 3, rx: Math.round(s * 0.28), ry: Math.round(s * 0.05) },
      foeRing: { x: Math.round(foe.x + s * 0.52), y: Math.round(foe.y + s * 0.76) },
      allyRing: { x: Math.round(ally.x + s * 0.48), y: Math.round(ally.y + s * 0.76) },
      tufts, tufts2
    };
  }
  function placeHud() {
    const scene = $('battle-scene');
    if (!scene || !L) return;
    if (!L.portrait) { scene.style.removeProperty('--ally-hud-top'); return; }
    if (scene.clientHeight < 40) return;
    const allyTop = (L.ally.y / L.H) * scene.clientHeight;
    const hud = $('b-ally-hud'), hh = hud ? hud.offsetHeight : 56;
    scene.style.setProperty('--ally-hud-top', Math.max(6, Math.round(allyTop - hh - 8)) + 'px');
  }
  function syncBattleLayout() {
    const scene = $('battle-scene'), canvas = $('battle-canvas');
    const portrait = isPortraitBattle();
    let W = 480, H = 270;
    if (portrait) {
      const r = scene ? scene.getBoundingClientRect() : null;
      W = 360;
      H = r && r.width > 10 && r.height > 10 ? Math.max(320, Math.min(640, Math.round(W * r.height / r.width))) : 500;
    }
    // Zeichenflaeche in HD-Aufloesung, Layout bleibt logisch (W x H)
    if (canvas && (canvas.width !== W * HD || canvas.height !== H * HD)) { canvas.width = W * HD; canvas.height = H * HD; }
    L = makeLayout(W, H, portrait);
    placeHud();
  }
  function fxAt(side) { return side === 'ally' ? L.allyFx : L.foeFx; }
  // Schwebende Ambient-Partikel je Kampfgebiet (Blüten, Glühwürmchen, Schnee, Rissfunken)
  function drawAmbient(ctx, biome, t) {
    const W = L.W, H = L.H;
    const kinds = {
      wiese: ['#f2ffb0', '#ffffff', '#ffd0e0'], wald: ['#9fe07c', '#d8ffe0', '#e8f8d0'], moor: ['#8ff0dc', '#d8fff6', '#b8e07a'],
      schnee: ['#ffffff', '#dcecf8', '#e8f2fa'], grat: ['#ffffff', '#b8c8ff', '#e8f0ff'], riss: ['#ff8fe0', '#8ff0ff', '#b48cff'],
      kueste: ['#e8f4ff', '#fff2c0', '#b8dce8'], heide: ['#d0a8e8', '#f0e0a0', '#e8c8f0'], asche: ['#ff9a44', '#ffd078', '#c85a2a'],
      pilz: ['#8fe6d8', '#d8fff6', '#b48cff'], schloss: ['#c8a0ff', '#8fa8e0', '#ffe2a0'],
      mb_nebelhain: ['#d8c8a8', '#fff0d0', '#ffd98a'], mb_kiefernklamm: ['#c8d4e8', '#e8eef8', '#b8c8dc'], mb_toadwick: ['#ffd8a0', '#e8a0b8', '#fff0c8'], mb_ashford: ['#ff9a44', '#ffd078', '#ffe6a0'], mb_thornbury: ['#d0a8e8', '#f0e0a0', '#b8a0d8'], mb_blackwater: ['#cfe8f8', '#9fb8cc', '#e8f4fc'], mb_moorfurt: ['#7ff0d0', '#d8fff6', '#a8e8c8'], mb_graugrat: ['#ffffff', '#dce8f8', '#a8c8ff'],
      mb_hierophant: ['#d8a8f0', '#ffb0c8', '#ffe0a8'], mb_eldritch: ['#ff8ab0', '#c08aff', '#ffd0e0']
    };
    const cols = kinds[biome] || kinds.wiese;
    const snowy = biome === 'schnee' || biome === 'grat' || biome === 'kueste' || biome === 'mb_blackwater' || biome === 'mb_graugrat';
    const rising = biome === 'moor' || biome === 'riss' || biome === 'wald' || biome === 'asche' || biome === 'pilz' || biome === 'schloss' || biome === 'heide' || biome === 'mb_ashford' || biome === 'mb_moorfurt' || biome === 'mb_toadwick' || biome === 'mb_kiefernklamm' || biome === 'mb_nebelhain' || biome === 'mb_thornbury' || biome === 'mb_hierophant' || biome === 'mb_eldritch';
    const area = Math.max(0.8, Math.min(1.35, (W * H) / (480 * 270)));
    const n = Math.round((snowy ? 26 : (biome === 'riss' || biome === 'asche') ? 22 : 16) * area);
    for (let i = 0; i < n; i++) {
      const speed = snowy ? 16 + (i % 5) * 4 : 7 + (i % 4) * 3;
      const baseX = (i * 61.7 + biome.length * 37) % W, baseY = (i * 43.3 + biome.length * 19) % H;
      let px, py; const alpha = 0.55 + 0.35 * Math.sin(t / 700 + i * 1.3);
      if (rising) {
        px = baseX + Math.sin(t / 1100 + i * 2.1) * 14; py = baseY - ((t * speed / 100) % 60) * 0.3 + Math.cos(t / 900 + i) * 8;
      } else {
        px = baseX + t * speed / 100 + Math.sin(t / 800 + i) * 18;
        py = baseY + t * speed * (snowy ? 1.6 : 0.5) / 100 + Math.sin(t / 600 + i * 1.9) * 10;
      }
      px = ((px % W) + W) % W; py = ((py % H) + H) % H;
      const sz = snowy ? (i % 3 ? 2 : 3) : 2;
      ctx.fillStyle = cols[i % cols.length]; ctx.globalAlpha = Math.max(0, Math.min(0.85, alpha));
      if (biome === 'riss' || biome === 'moor' || biome === 'asche') { ctx.globalAlpha *= 0.45; ctx.fillRect(Math.round(px) - 1, Math.round(py) - 1, sz + 2, sz + 2); ctx.globalAlpha = Math.max(0, Math.min(0.85, alpha)); }
      ctx.fillRect(Math.round(px), Math.round(py), sz, sz);
    }
    ctx.globalAlpha = 1;
  }
  function initView(biome) {
    view = { biome: biome || 'wiese', t: 0, foeHidden: false, allyHidden: false, foeX: 0, allyScale: 1, allyAlpha: 1, smoke: [], hitFoe: 0, hitAlly: 0, hitFoeMax: 0, hitAllyMax: 0, atkFoe: 0, atkAlly: 0, atkKindFoe: 'atk', atkKindAlly: 'atk', atkProcMs: 0, faintFoe: 0, faintFoeMax: 0, faintAlly: 0, faintAllyMax: 0, cryFoe: 0, cryAlly: 0, cryFoeMax: 0, cryAllyMax: 0, cryFoeStart: 0, cryAllyStart: 0, lungeAlly: 0, lungeFoe: 0, shake: 0, floats: [], particles: [], flash: 0, ringAlly: 0, ringFoe: 0, endFade: 0 };
  }
  function addFloat(text, x, y, color, size, vy) {
    view.floats.push({ text, x, y, color: color || '#fff6e0', size: size || 13, life: 950, max: 950, vy: vy == null ? -20 : vy });
  }
  function addParticles(x, y, color, n, opt) {
    opt = opt || {};
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = (opt.speed || 80) * (0.4 + Math.random() * 0.9);
      view.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + (opt.up || 0), g: opt.g == null ? 140 : opt.g, life: 480 + Math.random() * 320, max: 800, color: Array.isArray(color) ? color[(Math.random() * color.length) | 0] : color, size: opt.size || (2 + ((Math.random() * 2) | 0)) });
    }
  }
  function burst(x, y, type, n) {
    const c = D.TYPES[type] ? D.TYPES[type].color : '#fff6e0', cd = D.TYPES[type] ? D.TYPES[type].dark : '#333';
    addParticles(x, y, [c, c, cd, '#ffffff'], n || 14, { speed: 110, up: -30 });
  }
  function tween(ms, fn) {
    return new Promise((res) => {
      const t0 = performance.now();
      function step(now) { const p = Math.min(1, (now - t0) / Math.max(1, ms)); fn(p); if (p < 1) requestAnimationFrame(step); else res(); }
      requestAnimationFrame(step);
    });
  }
  // 0.26.0: Prozedur-Angriff für Gegner ohne eigene Angriffsbilder (Elie-Gratis-Pakete).
  function procColor(style, kind) {
    const c = { hierophant: ['#c88aff', '#ff7a9a'], eldritch: ['#ff5a8a', '#b06aff'], ghost: ['#a8e8ff', '#d8f6ff'], plague: ['#b8e05a', '#7a9a3a'], brute: ['#ffb24a', '#ff6a3a'], slash: ['#ffd8c8', '#ff8a7a'], machine: ['#ffd27a', '#b8c8d8'], ice: ['#a8e0ff', '#ffffff'], dragon: ['#ff7a5a', '#ffd06a'] }[style] || ['#fff2b0', '#ffd27a'];
    return kind === 'magic' ? [c[1], c[0]] : c;
  }
  function drawProcFx(ctx, proc, p, plat, size) {
    if (p < 0.22 || p > 0.86) return;
    const q = (p - 0.22) / 0.64, fade = Math.sin(q * Math.PI), cols = procColor(proc.style, proc.kind);
    const cx = plat.x - size * 0.18, cy = plat.y - size * 0.42;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (proc.kind === 'magic') {
      ctx.globalAlpha = 0.7 * fade; ctx.strokeStyle = cols[0]; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(cx, cy + size * 0.12, 12 + q * size * 0.5, 5 + q * size * 0.2, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = cols[1]; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(cx, cy + size * 0.12, 6 + q * size * 0.38, 3 + q * size * 0.14, 0, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + q * 1.4, r0 = size * 0.12, r1 = size * (0.26 + q * 0.3); ctx.globalAlpha = 0.55 * fade; ctx.strokeStyle = i % 2 ? cols[0] : cols[1]; ctx.lineWidth = i % 3 === 0 ? 2.5 : 1.5; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.75); ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.75); ctx.stroke(); }
    } else {
      for (let k = 0; k < (proc.style === 'eldritch' ? 3 : 2); k++) {
        const rad = size * (0.34 + q * 0.2) + k * 9;
        ctx.globalAlpha = (0.8 - k * 0.2) * fade; ctx.strokeStyle = cols[k % 2]; ctx.lineWidth = 3 - k * 0.5;
        ctx.beginPath(); ctx.arc(cx, cy, rad, Math.PI * 0.66 + q * 0.5, Math.PI * (1.28 + k * 0.06) + q * 0.5); ctx.stroke();
      }
      if (proc.style === 'machine' || proc.style === 'brute' || proc.style === 'dragon') {
        ctx.globalAlpha = 0.5 * fade; ctx.fillStyle = cols[1];
        for (let i = 0; i < 5; i++) { const a = -0.4 + i * 0.55 + q, r = size * (0.28 + q * 0.35); ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * 0.7), 3, 3); }
      }
    }
    ctx.restore();
  }
  function drawFoeProc(ctx, foe, proc, fs, fa, sh, blink, t) {
    const p = Math.max(0, Math.min(1, 1 - Math.max(0, view.atkFoe) / Math.max(1, view.atkProcMs || proc.ms)));
    // 0..0.3 Ausholen (zurück, zusammensinken, dunkler), 0.3..0.65 Zuschlagen (vor, größer, heller), 0.65..1 zurückgleiten.
    const s = p < 0.3 ? -(p / 0.3) : p < 0.65 ? Math.sin(((p - 0.3) / 0.35) * Math.PI * 0.5) : Math.cos(((p - 0.65) / 0.35) * Math.PI * 0.5);
    const lx = proc.kind === 'magic' ? 10 : 30, ly = proc.kind === 'magic' ? 6 : 24;
    const dx = Math.round(-lx * s * 0.85), dy = Math.round(ly * s * (proc.kind === 'magic' ? 0.4 : 1));
    let sc = 1;
    if (p < 0.3) sc = 1 - 0.08 * (p / 0.3);
    else if (p < 0.65) sc = 1 + 0.15 * Math.sin(((p - 0.3) / 0.35) * Math.PI * 0.5);
    else sc = 1.15 - 0.15 * ((p - 0.65) / 0.35);
    if (proc.kind === 'magic') sc *= 1.03 + 0.04 * Math.sin(p * Math.PI);
    const dark = p < 0.3 ? 1 - 0.26 * (p / 0.3) : p < 0.65 ? 0.74 + 0.32 * ((p - 0.3) / 0.35) : 1;
    const size = Math.round(L.foe.s * sc);
    const px = Math.round(fs.x - fa.x * size) + Math.round(view.foeX || 0) + sh + dx;
    const py = Math.round(fs.y - fa.y * size) + dy;
    drawProcFx(ctx, proc, p, L.foePlat, L.foe.s);
    if (!blink) {
      ctx.save();
      if (dark < 0.995) ctx.filter = 'brightness(' + dark.toFixed(2) + ') saturate(1.18)';
      Art.drawSpeciesAnim(ctx, foe.species, 'idle', Art.animIndex(foe.species, t, 0), px, py, size, false);
      ctx.restore();
    }
  }
  function drawStage() {
    const canvas = $('battle-canvas'); if (!canvas || !view) return;
    if (!L) syncBattleLayout();
    const ctx = canvas.getContext('2d'); ctx.imageSmoothingEnabled = false;
    ctx.setTransform(HD, 0, 0, HD, 0, 0); // HD: Layout bleibt in logischen Pixeln
    const t = view.t, W = L.W, H = L.H;
    ctx.save();
    if (view.shake > 0) ctx.translate(Math.round((Math.random() - 0.5) * view.shake * 0.35), Math.round((Math.random() - 0.5) * view.shake * 0.3));
    // Hintergrund: Querformat wie gehabt, Hochformat als Ausschnitt ohne Verzerrung
    if (L.portrait) {
      const sc = Math.max(W / 480, H / 270), dw = 480 * sc, dh = 270 * sc;
      ctx.drawImage(Art.backdrop(view.biome), Math.round((W - dw) / 2), Math.round((H - dh) / 2), Math.round(dw), Math.round(dh));
    } else {
      ctx.drawImage(Art.backdrop(view.biome), -8, -8, 496, 286);
    }
    drawAmbient(ctx, view.biome, t);
    const pcs = Art.platformColors(view.biome);
    const platCol = (i) => pcs[i] || pcs[0];
    // Plattformen mit Rand, Lichtkante und Grasbuescheln (Farben aus dem Hintergrund abgeleitet)
    [L.allyPlat, L.foePlat].forEach((pl, i) => {
      const pc = platCol(i);
      pixelEllipse(ctx, pl.x, pl.y + 4, pl.rx + 6, pl.ry + 1, 'rgba(10,8,24,0.22)');
      pixelEllipse(ctx, pl.x, pl.y, pl.rx, pl.ry, pc[0]); pixelEllipse(ctx, pl.x, pl.y - 2, pl.rxB, pl.ryB, pc[1]); pixelEllipse(ctx, pl.x, pl.y - 4, pl.rx2, pl.ry2, pc[2]);
    });
    L.tufts.forEach(([px, py], i) => { ctx.fillStyle = platCol(i < L.tufts.length / 2 ? 0 : 1)[0]; ctx.fillRect(px, py, 3, 2); });
    L.tufts2.forEach(([px, py], i) => { ctx.fillStyle = platCol(i < L.tufts2.length / 2 ? 0 : 1)[2]; ctx.fillRect(px, py, 2, 2); });
    // weiche Schatten unter den Monstern (Gegnerschatten blendet beim Einlaufen ein, Partnerschatten wächst mit);
    // schwebende Arten bekommen einen kleinen, runden Schatten auf dem Kreis, der beim Besiegtwerden mit verschwindet.
    const foe = battle && battle.foe, ally = battle && activeAlly();
    if (foe && !view.foeHidden) {
      const sa = view.foeX ? Math.max(0, Math.min(1, 1 - view.foeX / 60)) : 1;
      const fk = view.faintFoe > 0 ? Math.max(0, view.faintFoe / view.faintFoeMax) : 1;
      if (sa > 0.02 && fk > 0.02) {
        ctx.globalAlpha = sa * fk;
        if (Art.isHover(foe.species)) softShadow(ctx, L.foePlat.x, L.foePlat.y, Math.round(L.foe.s * 0.2), Math.round(L.foe.s * 0.052));
        else pixelEllipse(ctx, L.foeShadow.x, L.foeShadow.y, L.foeShadow.rx, L.foeShadow.ry, 'rgba(10,8,24,0.22)');
        ctx.globalAlpha = 1;
      }
    }
    if (ally && !view.allyHidden) {
      const as = Math.max(0, Math.min(1, view.allyAlpha == null ? 1 : view.allyAlpha)), sc0 = view.allyScale == null ? 1 : view.allyScale;
      const ak = view.faintAlly > 0 ? Math.max(0, view.faintAlly / view.faintAllyMax) : 1;
      if (as > 0.02 && ak > 0.02) {
        ctx.globalAlpha = as * ak;
        if (Art.isHover(ally.species)) softShadow(ctx, L.allyPlat.x, L.allyPlat.y, Math.max(3, Math.round(L.ally.s * 0.2 * sc0)), Math.max(1, Math.round(L.ally.s * 0.052 * sc0)));
        else pixelEllipse(ctx, L.allyShadow.x, L.allyShadow.y, Math.max(2, Math.round(L.allyShadow.rx * sc0)), Math.max(1, Math.round(L.allyShadow.ry * sc0)), 'rgba(10,8,24,0.22)');
        ctx.globalAlpha = 1;
      }
    }
    // Gegner
    if (foe && !view.foeHidden) {
      // Schrei: Das Monster zittert und spielt seine Angriffsanimation, solange der Ruf läuft (als Schleife, falls der Ruf länger ist als die Animation).
      // Danach: Angriff (je nach Attacke normal/physisch/magisch), Treffer und Besiegt als eigene Animationen, sonst die Ruheanimation.
      const cryOn = view.cryFoe > 0, cryInfo = (cryOn || view.atkFoe > 0) ? Art.attackAnim(foe.species, false, 'atk') : null;
      const cryAnim = cryOn && view.atkFoe <= 0 && !!cryInfo;
      const atkInfo = view.atkFoe > 0 ? Art.attackAnim(foe.species, false, view.atkKindFoe) : null;
      const proc = (view.atkFoe > 0 && !atkInfo && Art.procAttack) ? Art.procAttack(foe.species, view.atkKindFoe) : null;
      const faintInfo = view.faintFoe > 0 ? Art.animInfo(foe.species, 'south', 'faint') : null;
      const hitInfo = view.hitFoe > 0 && !faintInfo ? Art.animInfo(foe.species, 'south', 'hit') : null;
      let anim = 'idle', fr;
      if (faintInfo) { anim = 'faint'; fr = Art.animFrame(foe.species, 'south', 'faint', view.faintFoeMax - view.faintFoe); }
      else if (hitInfo) { anim = 'hit'; fr = Art.animFrame(foe.species, 'south', 'hit', view.hitFoeMax - view.hitFoe); }
      else if (cryAnim) { anim = 'atk'; fr = Art.attackIndex(foe.species, Math.max(0, view.cryFoeMax - view.cryFoe) % cryInfo.ms, false, 'atk'); }
      else if (atkInfo) { anim = view.atkKindFoe; fr = Art.attackIndex(foe.species, atkInfo.ms - view.atkFoe, false, view.atkKindFoe); }
      else fr = Art.animIndex(foe.species, t, 0);
      const usingAnim = anim !== 'idle';
      const bob = Art.frameCount(foe.species) > 2 || usingAnim ? 0 : (fr ? -2 : 0);
      const blink = !hitInfo && view.hitFoe > 0 && Math.floor(t / 55) % 2 === 0;
      const sh = (!hitInfo && view.hitFoe > 0 ? Math.round(Math.sin(Math.max(0, view.hitFoeMax - view.hitFoe) / 18) * 3) : 0) + (cryOn && !faintInfo ? Math.round(Math.sin(t / 13) * 2.5) : 0);
      const tr = cryOn && !faintInfo ? Math.round(Math.cos(t / 10) * 1.5) : 0;
      // Über den gemessenen Fußpunkt platzieren, damit die Füße auf dem Kreis stehen (Schwebe-Arten darüber).
      const fa = Art.spriteAnchor(foe.species, false), fs = standPoint(L.foePlat, L.foe.s, Art.isHover(foe.species));
      const x = Math.round(fs.x - fa.x * L.foe.s) + Math.round(view.foeX || 0) + Math.round(view.lungeFoe * L.foeLunge.x) + sh;
      const y = Math.round(fs.y - fa.y * L.foe.s) + bob + tr + Math.round(view.lungeFoe * L.foeLunge.y);
      if (view.ringFoe > 0) {
        const p = 1 - view.ringFoe / 350;
        ctx.strokeStyle = '#fff2b0'; ctx.lineWidth = 2; ctx.globalAlpha = 1 - p;
        ctx.beginPath(); ctx.ellipse(L.foeRing.x, L.foeRing.y, 20 + p * 50, 7 + p * 18, 0, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
      }
            if (proc) drawFoeProc(ctx, foe, proc, fs, fa, sh, blink, t);
      else if (!blink) Art.drawSpeciesAnim(ctx, foe.species, anim, fr, x, y, L.foe.s, false);
    }

    // Verbündeter
    if (ally && !view.allyHidden) {
      const cryOn = view.cryAlly > 0, cryInfo = (cryOn || view.atkAlly > 0) ? Art.attackAnim(ally.species, true, 'atk') : null;
      const cryAnim = cryOn && view.atkAlly <= 0 && !!cryInfo;
      const atkInfo = view.atkAlly > 0 ? Art.attackAnim(ally.species, true, view.atkKindAlly) : null;
      const faintInfo = view.faintAlly > 0 ? Art.animInfo(ally.species, 'north', 'faint') : null;
      const hitInfo = view.hitAlly > 0 && !faintInfo ? Art.animInfo(ally.species, 'north', 'hit') : null;
      let anim = 'idle', fr;
      if (faintInfo) { anim = 'faint'; fr = Art.animFrame(ally.species, 'north', 'faint', view.faintAllyMax - view.faintAlly); }
      else if (hitInfo) { anim = 'hit'; fr = Art.animFrame(ally.species, 'north', 'hit', view.hitAllyMax - view.hitAlly); }
      else if (cryAnim) { anim = 'atk'; fr = Art.attackIndex(ally.species, Math.max(0, view.cryAllyMax - view.cryAlly) % cryInfo.ms, true, 'atk'); }
      else if (atkInfo) { anim = view.atkKindAlly; fr = Art.attackIndex(ally.species, atkInfo.ms - view.atkAlly, true, view.atkKindAlly); }
      else fr = Art.animIndex(ally.species, t, 1);
      const usingAnim = anim !== 'idle';
      const bob = Art.frameCount(ally.species) > 2 || usingAnim ? 0 : (fr ? -2 : 0);
      const blink = !hitInfo && view.hitAlly > 0 && Math.floor(t / 55) % 2 === 0;
      const sh = (!hitInfo && view.hitAlly > 0 ? Math.round(Math.sin(Math.max(0, view.hitAllyMax - view.hitAlly) / 18) * 3) : 0) + (cryOn && !faintInfo ? Math.round(Math.sin(t / 13 + 1) * 2.5) : 0);
      const tr = cryOn && !faintInfo ? Math.round(Math.cos(t / 10 + 1) * 1.5) : 0;
      const aa = Art.spriteAnchor(ally.species, true), as0 = standPoint(L.allyPlat, L.ally.s, Art.isHover(ally.species));
      const x = Math.round(as0.x - aa.x * L.ally.s) + Math.round(view.lungeAlly * L.allyLunge.x) + sh;
      const y = Math.round(as0.y - aa.y * L.ally.s) + bob + tr + Math.round(view.lungeAlly * L.allyLunge.y);
      if (view.ringAlly > 0) {
        const p = 1 - view.ringAlly / 350;
        ctx.strokeStyle = '#8ff0dc'; ctx.lineWidth = 2; ctx.globalAlpha = 1 - p;
        ctx.beginPath(); ctx.ellipse(L.allyRing.x, L.allyRing.y, 20 + p * 54, 7 + p * 20, 0, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
      }
      if (!blink) {
        // Beim Erscheinen aus der Rauchwolke wächst das Monster an seinem Platz und wird dabei sichtbar.
        const sc = view.allyScale == null ? 1 : view.allyScale, al = view.allyAlpha == null ? 1 : view.allyAlpha;
        if (sc !== 1 || al < 1) {
          const size = Math.max(1, Math.round(L.ally.s * sc));
          const ax = Math.round(as0.x - aa.x * size) + sh + Math.round(view.lungeAlly * L.allyLunge.x);
          const ay = Math.round(as0.y - aa.y * size) + bob + tr + Math.round(view.lungeAlly * L.allyLunge.y);
          ctx.globalAlpha = Math.max(0, Math.min(1, al));
          Art.drawSpeciesAnim(ctx, ally.species, anim, fr, ax, ay, size, true);
          if (al < 1) {
            // Solange das Monster noch halb durchsichtig ist, leuchtet es kurz wie ein Lichtschein auf.
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = Math.max(0, Math.min(1, (1 - al) * 0.9));
            Art.drawSpeciesAnim(ctx, ally.species, anim, fr, ax, ay, size, true);
            ctx.globalCompositeOperation = 'source-over';
          }
          ctx.globalAlpha = 1;
        } else Art.drawSpeciesAnim(ctx, ally.species, anim, fr, x, y, L.ally.s, true);
      }
    }
    // Rauchwolke: das eigene Monster erscheint
    for (const p of view.smoke) {
      const a = Math.max(0, Math.min(1, p.life / (p.max * 0.5)));
      ctx.globalAlpha = a * 0.92;
      pixelEllipse(ctx, Math.round(p.x), Math.round(p.y), Math.max(1, Math.round(p.r)), Math.max(1, Math.round(p.r * 0.82)), p.color);
    }
    ctx.globalAlpha = 1;
    // Partikel
    for (const p of view.particles) { ctx.fillStyle = p.color; ctx.globalAlpha = Math.max(0, Math.min(1, p.life / 260)); ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size); }
    ctx.globalAlpha = 1;
    // Schwebetexte
    for (const f of view.floats) {
      const a = Math.max(0, Math.min(1, f.life / 300)); ctx.globalAlpha = a;
      ctx.font = 'bold ' + f.size + 'px "Spectral", "DejaVu Sans", "Segoe UI Symbol", serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = '#120c1a'; ctx.strokeText(f.text, Math.round(f.x), Math.round(f.y));
      ctx.fillStyle = f.color; ctx.fillText(f.text, Math.round(f.x), Math.round(f.y));
    }
    ctx.globalAlpha = 1;
    if (view.flash > 0) { ctx.fillStyle = view.flashColor || '#ffffff'; ctx.globalAlpha = Math.min(0.85, view.flash / 300); ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    ctx.restore();
  }
  function loop(ts) {
    if (!view) return;
    const dt = Math.min(48, lastTs ? ts - lastTs : 16); lastTs = ts; view.t = ts;
    if (battle && battle.active && (loopN++ % 30 === 0)) syncBattleLayout();
    for (const p of view.particles) { p.x += p.vx * dt / 1000; p.y += p.vy * dt / 1000; p.vy += p.g * dt / 1000; p.life -= dt; }
    view.particles = view.particles.filter((p) => p.life > 0 && p.y < L.H + 90 && p.x > -50 && p.x < L.W + 50);
    for (const s of view.smoke) { s.x += s.vx * dt / 1000; s.y += s.vy * dt / 1000; s.vx *= 1 - Math.min(0.5, dt * 0.0014); s.vy += 22 * dt / 1000; s.r += s.grow * dt / 1000; s.life -= dt; }
    view.smoke = view.smoke.filter((s) => s.life > 0);
    for (const f of view.floats) { f.y += f.vy * dt / 1000; f.life -= dt; }
    view.floats = view.floats.filter((f) => f.life > 0);
    view.hitFoe = Math.max(0, view.hitFoe - dt); view.hitAlly = Math.max(0, view.hitAlly - dt);
    view.atkFoe = Math.max(0, view.atkFoe - dt); view.atkAlly = Math.max(0, view.atkAlly - dt);
    view.faintFoe = Math.max(0, view.faintFoe - dt); view.faintAlly = Math.max(0, view.faintAlly - dt);
    // Schrei-Restzeit an der echten Uhr messen, damit Zittern und Angriffsanimation genau mit dem Ruf enden.
    const nowMs = performance.now();
    if (view.cryFoe > 0) view.cryFoe = Math.max(0, view.cryFoeMax - (nowMs - view.cryFoeStart));
    if (view.cryAlly > 0) view.cryAlly = Math.max(0, view.cryAllyMax - (nowMs - view.cryAllyStart));
    view.shake = Math.max(0, view.shake - dt * 0.045); view.flash = Math.max(0, view.flash - dt);
    view.ringFoe = Math.max(0, view.ringFoe - dt); view.ringAlly = Math.max(0, view.ringAlly - dt);
    drawStage();
    raf = requestAnimationFrame(loop);
  }

  /* ===== BATTLE2: Menüs, Attacken, Rundenlogik ===== */
  function renderButtons(list) {
    return new Promise((resolve) => {
      const wrap = $('b-cmd'); wrap.innerHTML = ''; wrap.scrollTop = 0;
      // Optionen fuellen den Menue-Platz: normale Buttons teilen sich die Hoehe, der Zurueck-Knopf bleibt eine schmale Zeile
      const hasBack = list.some((b) => b.back);
      wrap.classList.toggle('b-submenu', hasBack);
      // Spaltenzahl aus dem Layout lesen: im Hochformat sind die Hauptbefehle einspaltig (volle Breite für die Namen).
      const cols = Math.max(1, getComputedStyle(wrap).gridTemplateColumns.split(' ').filter(Boolean).length);
      const rowCount = Math.max(1, Math.ceil((list.length - (hasBack ? 1 : 0)) / cols));
      wrap.style.gridTemplateRows = 'repeat(' + rowCount + ', minmax(min-content, 1fr))' + (hasBack ? ' auto' : '');
      list.forEach((b) => {
        const el = document.createElement('button');
        el.type = 'button'; el.className = 'b-btn' + (b.cls ? ' ' + b.cls : '') + (b.back ? ' b-back' : '');
        if (b.disabled) el.disabled = true;
        if (b.style) el.style.setProperty('--type-color', b.style);
        if (b.img) { const ico = document.createElement('img'); ico.className = 'b-btn-ico'; ico.src = b.img; ico.alt = ''; ico.draggable = false; el.appendChild(ico); }
        const main = document.createElement('span'); main.className = 'b-btn-main'; main.textContent = b.label; el.appendChild(main);
        if (b.dmg) {
          // Schadensangabe zuerst (golden), danach die übrigen Angaben in derselben Zeile
          const sub = document.createElement('span'); sub.className = 'b-btn-sub has-dmg';
          const dm = document.createElement('span'); dm.className = 'b-btn-dmg'; dm.textContent = b.dmg; sub.appendChild(dm);
          if (b.det) { const det = document.createElement('span'); det.className = 'b-btn-det'; det.textContent = ' · ' + b.det; sub.appendChild(det); }
          el.appendChild(sub);
        } else if (b.sub) { const sub = document.createElement('span'); sub.className = 'b-btn-sub'; sub.textContent = b.sub; el.appendChild(sub); }
        el.addEventListener('click', () => { if (el.disabled) return; resolve(b.back ? BACK : b.value); });
        wrap.appendChild(el);
      });
      wrap.scrollTop = 0; cmdActive = true;
    });
  }
  function resetStages(side) { battle.stages[side] = { atk: 0, spa: 0, def: 0, mdef: 0, spd: 0 }; }

  async function pickSpecial() {
    const ally = activeAlly(), sp = speciesOf(ally.species);
    const moves = (ally.moves && ally.moves.length ? ally.moves : unlockedMoves(ally.species, ally.level));
    if (moves.length > 4) ally.moves = moves.slice(-4);
    if (!moves.length) { setMsg(sp.name + ' hat noch keine Spezialangriffe.'); await sleep(950); return BACK; }
    setMsg('Welchen Spezialangriff soll ' + sp.name + ' einsetzen?');
    const list = moves.slice(0, 4).map((id) => {
      const mv = D.MOVES[id], cost = moveCost(mv);
      const est = estimateDamage(ally, battle.foe, mv, 'ally', 'foe');
      const dmg = (mv.cat === 'status' || !(mv.power > 0)) ? 'kein Schaden' : 'ca. ' + est + ' Schaden';
      return { label: mv.name, dmg: dmg, det: D.TYPES[mv.type].name + ' · ' + abilityLabel(mv) + ' · ' + cost + ' Mana', value: { type: 'move', move: id }, style: D.TYPES[mv.type].color, disabled: cost > (ally.mana || 0) };
    });
    list.push({ label: '◀ Zurück', back: true });
    return renderButtons(list);
  }

  async function pickBag() {
    while (true) {
      const ally = activeAlly(), max = stats(ally).hp;
      const items = Object.keys(state.items).filter((id) => state.items[id] > 0 && D.ITEMS[id] && D.ITEMS[id].battle);
      if (!items.length) { setMsg('Dein Beutel hat keine passenden Items.'); await sleep(950); return BACK; }
      setMsg('Welches Item möchtest du benutzen?');
      const list = items.map((id) => {
        const it = D.ITEMS[id];
        return { label: it.name + ' ×' + state.items[id], img: Art.itemURL ? Art.itemURL(id) : '', sub: it.kind === 'heal' ? ('Heilt ' + it.value + ' Leben') : it.kind === 'mana' ? ('Füllt ' + it.value + ' Mana') : ('Stärkung im Kampf'), value: { type: 'item', item: id }, style: it.kind === 'heal' ? '#e0606a' : it.kind === 'mana' ? '#6f8cff' : '#ffb23a' };
      });
      list.push({ label: '◀ Zurück', back: true });
      const r = await renderButtons(list);
      if (r === BACK) return BACK;
      const id = r.item, it = D.ITEMS[id];
      if (it.kind === 'mana') {
        const mm = maxMana(ally);
        if ((ally.mana || 0) >= mm) { setMsg(speciesOf(ally.species).name + ' hat schon volles Mana.'); await sleep(950); continue; }
        return { type: 'item', item: id };
      }
      if (it.kind === 'heal') {
        const cured = (id === 'nebelkraut' && ally.status && ally.status.id === 'sleep');
        if (ally.hp >= max && !cured) { setMsg(speciesOf(ally.species).name + ' hat schon volle Leben.'); await sleep(950); continue; }
        return { type: 'item', item: id };
      }
      if (it.kind === 'buff') {
        const cur = battle.stages.ally[it.stat] || 0;
        if (cur >= 2) { setMsg(D.STAT_NAMES[it.stat] + ' kann nicht weiter steigen!'); await sleep(950); continue; }
        return { type: 'item', item: id };
      }
      return { type: 'item', item: id };
    }
  }

  async function chooseAction() {
    while (true) {
      const ally = activeAlly(), sp = speciesOf(ally.species);
      setMsg('Was soll ' + sp.name + ' tun?');
      const normal = D.MOVES.normaler_angriff;
      const normalEst = estimateDamage(ally, battle.foe, normal, 'ally', 'foe');
      const r = await renderButtons([
        { label: normal.name, dmg: normalEst > 0 ? 'ca. ' + normalEst + ' Schaden' : 'kein Schaden', det: 'Physisch', value: { type: 'move', move: 'normaler_angriff' }, cls: 'b-primary', style: D.TYPES.normal.color },
        { label: 'Spezialangriffe', sub: 'Mana-Attacken', value: 'special' },
        { label: 'Beutel', sub: 'Items', value: 'bag' },
        { label: 'Flucht', sub: battle.canRun ? 'Entkommen' : 'nicht möglich', value: 'run' }
      ]);
      if (r === 'special') { const mv = await pickSpecial(); if (mv !== BACK) return mv; }
      else if (r === 'bag') { const it = await pickBag(); if (it !== BACK) return it; }
      else if (r === 'run') {
        if (!battle.canRun) { setMsg('Vor einem Trainer kann man nicht fliehen!'); await sleep(950); continue; }
        return { type: 'run' };
      } else if (r && r.type === 'move') return r;
    }
  }

  // Gemeinsamer Schadensteil: Angriff/Verteidigung mit Zustands- und Stufenboni, Typenstärke (STAB) und Typentabelle.
  function baseDamage(attacker, defender, mv, side, defSide) {
    const physical = mv.cat !== 'spec';
    const A = effStat(attacker, physical ? 'atk' : 'spa', side);
    const Df = Math.max(1, effStat(defender, physical ? 'def' : 'mdef', defSide));
    let dmg = Math.floor(((2 * attacker.level / 5 + 2) * mv.power * A / Df) / 25) + 3;
    if (mv.type === speciesOf(attacker.species).type) dmg = Math.floor(dmg * 1.2);
    const eff = typeEff(mv.type, speciesOf(defender.species).type);
    dmg = Math.floor(dmg * eff);
    return { dmg, eff };
  }
  function calcDamage(attacker, defender, mv, side, defSide) {
    const b = baseDamage(attacker, defender, mv, side, defSide);
    const crit = Math.random() < 0.0625;
    let dmg = b.dmg;
    if (crit) dmg = Math.floor(dmg * 1.5);
    dmg = Math.floor(dmg * (0.85 + Math.random() * 0.15));
    return { dmg: Math.max(1, dmg), eff: b.eff, crit };
  }
  // Erwarteter Schaden für die Anzeige am Kampfbefehl ("ca. X Schaden"): gleiche Formel wie calcDamage,
  // aber ohne Volltreffer und mit dem mittleren Zufallsfaktor 0,925 (echte Treffer liegen bei 85 % bis 100 % davon).
  function estimateDamage(attacker, defender, mv, side, defSide) {
    if (!attacker || !defender || !mv || mv.cat === 'status' || !(mv.power > 0)) return 0;
    const r = baseDamage(attacker, defender, mv, side, defSide);
    return Math.max(1, Math.round(r.dmg * 0.925));
  }
  Battle.calcDamage = calcDamage; Battle.estimateDamage = estimateDamage;

  async function applyStatus(side, mon, id, turns) {
    const name = side === 'ally' ? speciesOf(mon.species).name : foeLabel(mon);
    if (mon.status) { await say(name + ' leidet bereits unter ' + statusLabel(mon.status) + '!', 700); return; }
    mon.status = id === 'sleep' ? { id, turns: turns || 2 } : { id };
    updateHud();
    const col = id === 'burn' ? ['#ff8a3d', '#ffd84a'] : id === 'poison' ? ['#c0e060', '#8f3aa8'] : ['#b48cff', '#8fb8ff'];
    const fp = fxAt(side);
    addParticles(fp.x, fp.y + 16, col, 12, { speed: 55, up: -50, g: -20 });
    addFloat(id === 'burn' ? 'BRAND!' : id === 'poison' ? 'GIFT!' : 'SCHLAF!', fp.x, fp.y - 12, id === 'burn' ? '#ff9b5a' : id === 'poison' ? '#d8f070' : '#c8b8ff', 12);
    await say(id === 'burn' ? name + ' wurde verbrannt!' : id === 'poison' ? name + ' wurde vergiftet!' : name + ' schläft ein!', 780);
  }

  async function sleepCheck(mon, name) {
    mon.status.turns--;
    if (mon.status.turns <= 0) { mon.status = null; updateHud(); await say(name + ' ist aufgewacht!', 760); return false; }
    updateHud(); await say(name + ' schläft tief und fest.', 820); return true;
  }

  async function performMove(side, mv) {
    const attacker = side === 'ally' ? activeAlly() : battle.foe;
    const defender = side === 'ally' ? battle.foe : activeAlly();
    if (!attacker || attacker.hp <= 0 || !defender || defender.hp <= 0) return;
    const aSp = speciesOf(attacker.species), dSp = speciesOf(defender.species);
    const aName = side === 'ally' ? aSp.name : foeLabel(attacker);
    const dName = dSp.name;
    const aSide = side, dSide = side === 'ally' ? 'foe' : 'ally';
    if (attacker.status && attacker.status.id === 'sleep' && await sleepCheck(attacker, aName)) return;
    const cost = moveCost(mv);
    if (cost > (attacker.mana || 0)) { await say(aName + ' hat nicht genug Mana!', 760); return; }
    await say(aName + (mv.basic ? ' greift mit ' + mv.name + ' an!' : ' setzt ' + mv.name + ' ein!'), 640);
    if (cost) { attacker.mana = Math.max(0, (attacker.mana || 0) - cost); updateHud(); }
    // Eine Aktion beendet das Schrei-Bild: Zittern und Angriffsanimation laufen nur, solange der Ruf andauert.
    view.cryFoe = 0; view.cryFoeMax = 0; view.cryAlly = 0; view.cryAllyMax = 0;
    if (Math.random() * 100 > mv.acc) { await say('Aber die Attacke ging daneben!', 760); return; }
    const aFx = side === 'ally' ? L.allyFx : L.foeFx, dFx = side === 'ally' ? L.foeFx : L.allyFx, dFy = dFx.y + (side === 'ally' ? 10 : 14);
    if (mv.cat === 'status') {
      if (side === 'ally') await tween(260, (p) => { view.lungeAlly = Math.sin(p * Math.PI) * 0.5; }); else await tween(260, (p) => { view.lungeFoe = Math.sin(p * Math.PI) * 0.5; });
      view.lungeAlly = 0; view.lungeFoe = 0;
      const ef = mv.effect || {};
      if (ef.heal) {
        const max = stats(attacker).hp;
        if (attacker.hp >= max) { await say('Aber es hatte keine Wirkung.', 760); return; }
        const heal = Math.min(max - attacker.hp, Math.max(1, Math.floor(max * ef.heal)));
        attacker.hp += heal; updateHud();
        addFloat('+' + heal, aFx.x, aFx.y - 8, '#7ff0a0', 14); addParticles(aFx.x, aFx.y + 16, ['#7ff0a0', '#d8fff0', '#8ff0dc'], 14, { speed: 40, up: -70, g: -30 });
        await say(aName + ' heilt ' + heal + ' Leben!', 820);
      } else if (ef.status) {
        if (Math.random() * 100 > (ef.chance == null ? 100 : ef.chance)) { await say('Aber es hatte keine Wirkung.', 760); return; }
        await applyStatus(dSide, defender, ef.status, ef.turns);
      } else if (ef.stat) {
        const tSide = ef.target === 'self' ? aSide : dSide;
        const tName = ef.target === 'self' ? aName : dName, fx = ef.target === 'self' ? aFx : dFx;
        const cur = battle.stages[tSide][ef.stat] || 0, next = Math.max(-2, Math.min(2, cur + ef.stages));
        if (next === cur) { await say(D.STAT_NAMES[ef.stat] + ' von ' + tName + ' kann nicht ' + (ef.stages > 0 ? 'weiter steigen' : 'weiter sinken') + '!', 800); return; }
        battle.stages[tSide][ef.stat] = next;
        addFloat(D.STAT_SHORT[ef.stat] + (ef.stages > 0 ? ' ▲' : ' ▼'), fx.x, fx.y - 8, ef.stages > 0 ? '#ffd95e' : '#8fb8ff', 12);
        addParticles(fx.x, fx.y + 20, ef.stages > 0 ? ['#ffd95e', '#ffb23a', '#fff6c0'] : ['#8fb8ff', '#b48cff', '#d8e8ff'], 10, { speed: 50, up: -60, g: -30 });
        await say(D.STAT_NAMES[ef.stat] + ' von ' + tName + ' ' + (ef.stages > 0 ? 'steigt' : 'sinkt') + '!', 800);
      }
      updateHud(); await sleep(160); return;
    }
    const r = calcDamage(attacker, defender, mv, aSide, dSide);
    const typeCol = D.TYPES[mv.type] ? D.TYPES[mv.type].color : '#ffffff';
    // Animationsart der Attacke: normaler Angriff, Spezialangriff physisch oder magisch. Bild-Monster spielen ihre eigene Animation,
    // der Sprung dauert so lange wie sie; ohne eigene Animation bleibt es bei 250 ms.
    const kind = mv.basic ? 'atk' : mv.cat === 'phys' ? 'phys' : mv.cat === 'spec' ? 'magic' : 'atk';
    const animKind = (MOVE_ANIM[attacker.species] && MOVE_ANIM[attacker.species][mv.id]) || kind;
    const atkAnim = Art.attackAnim(attacker.species, side === 'ally', animKind);
    const proc = !atkAnim && side === 'foe' && Art.procAttack ? Art.procAttack(attacker.species, kind) : null;
    const lungeMs = atkAnim ? atkAnim.ms : proc ? proc.ms : 250;
    playEventSfx(attacker.species, kind);
    if (!atkAnim && proc) { view.atkKindFoe = kind; view.atkProcMs = proc.ms; view.atkFoe = proc.ms; await tween(proc.ms, () => {}); view.lungeFoe = 0; view.atkFoe = 0; view.atkProcMs = 0; }
    else if (side === 'ally') { view.atkKindAlly = animKind; if (atkAnim) view.atkAlly = lungeMs; await tween(lungeMs, (p) => { view.lungeAlly = Math.sin(p * Math.PI); }); view.lungeAlly = 0; view.atkAlly = 0; }
    else { view.atkKindFoe = animKind; if (atkAnim) view.atkFoe = lungeMs; await tween(lungeMs, (p) => { view.lungeFoe = Math.sin(p * Math.PI); }); view.lungeFoe = 0; view.atkFoe = 0; }
    defender.hp = Math.max(0, defender.hp - r.dmg);
    playEventSfx(defender.species, 'hit');
    setHitTimer(dSide, Art.hitMs(defender.species, dSide === 'ally') || 380);
    view.shake = r.crit || r.eff > 1 ? 16 : 9;
    view.flash = r.eff > 1 ? 150 : 0; view.flashColor = typeCol;
    burst(dFx.x, dFy, mv.type, r.crit || r.eff > 1 ? 20 : 12);
    addFloat('-' + r.dmg, dFx.x, dFy - 22, r.eff > 1 ? '#ffe45c' : '#ffffff', r.crit ? 16 : 14);
    updateHud();
    await sleep(430);
    // Zusatzsaetze zur Attacke nicht ins Kampflog schreiben: dort bleibt die letzte Handlung ("X setzt Y ein!") stehen
    if (r.crit) await say('Ein Volltreffer!', 600, null);
    if (r.eff > 1) await say('Das ist sehr effektiv!', 650, null);
    else if (r.eff < 1) await say('Das ist nicht sehr effektiv…', 650, null);
    if (defender.hp > 0 && mv.effect) {
      const ef = mv.effect;
      if (ef.drain) {
        const max = stats(attacker).hp, heal = Math.min(max - attacker.hp, Math.max(1, Math.floor(r.dmg * ef.drain)));
        if (heal > 0) { attacker.hp += heal; updateHud(); addFloat('+' + heal, aFx.x, aFx.y - 8, '#7ff0a0', 12); addParticles(aFx.x, aFx.y + 16, ['#ff8fb0', '#d8fff0'], 8, { speed: 40, up: -60, g: -20 }); await say(aName + ' raubt Lebenskraft!', 720); }
      }
      if (defender.hp > 0 && ef.status && !defender.status && Math.random() * 100 <= (ef.chance || 0)) await applyStatus(dSide, defender, ef.status, ef.turns);
      if (defender.hp > 0 && ef.stat && Math.random() * 100 <= (ef.chance || 0)) {
        const cur = battle.stages[dSide][ef.stat] || 0, next = Math.max(-2, Math.min(2, cur + ef.stages));
        if (next !== cur) { battle.stages[dSide][ef.stat] = next; addFloat(D.STAT_SHORT[ef.stat] + (ef.stages > 0 ? ' ▲' : ' ▼'), dFx.x, dFx.y - 12, ef.stages > 0 ? '#ffd95e' : '#8fb8ff', 11); await say(D.STAT_NAMES[ef.stat] + ' von ' + dName + ' ' + (ef.stages > 0 ? 'steigt' : 'sinkt') + '!', 740); }
      }
    }
    updateHud(); await sleep(180);
  }

  async function endTurnEffects() {
    for (const side of ['ally', 'foe']) {
      const mon = side === 'ally' ? activeAlly() : battle.foe;
      if (!mon || mon.hp <= 0 || !mon.status) continue;
      if (mon.status.id === 'burn' || mon.status.id === 'poison') {
        const max = stats(mon).hp, dmg = Math.max(1, Math.floor(max / (mon.status.id === 'burn' ? 16 : 8)));
        mon.hp = Math.max(0, mon.hp - dmg);
        const name = side === 'ally' ? speciesOf(mon.species).name : foeLabel(mon), fp = fxAt(side);
        setHitTimer(side, Art.hitMs(mon.species, side === 'ally') || 260);
        addFloat('-' + dmg, fp.x, fp.y + 10, mon.status.id === 'burn' ? '#ff9b5a' : '#c0e060', 12);
        addParticles(fp.x, fp.y + 18, mon.status.id === 'burn' ? ['#ff8a3d', '#ffd84a'] : ['#c0e060', '#8f3aa8'], 10, { speed: 50, up: -40 });
        updateHud();
        await say(mon.status.id === 'burn' ? name + ' leidet unter der Verbrennung!' : name + ' leidet unter dem Gift!', 800);
        await sleep(220);
      }
    }
  }

  function chooseEnemyMove() {
    const foe = battle.foe, ally = activeAlly();
    const allIds = (foe.moves && foe.moves.length ? foe.moves : unlockedMoves(foe.species, foe.level));
    const ids = allIds.filter((id) => canUseMove(foe, id));
    // Ohne genug Mana oder ohne Spezialangriff greift der Gegner mit dem Normalen Angriff an.
    if (!ids.length) return D.MOVES.normaler_angriff;
    const aSp = speciesOf(ally.species), fSp = speciesOf(foe.species), fMax = stats(foe).hp, aMax = stats(ally).hp;
    let best = null, bestScore = -999;
    for (const id of ids) {
      const mv = D.MOVES[id]; let score = 0;
      if (mv.cat === 'status') {
        const ef = mv.effect || {};
        if (ef.heal) score = foe.hp < fMax * 0.5 ? 72 - (foe.hp / fMax) * 40 : 2;
        else if (ef.status) score = ally.status ? 1 : 16;
        else if (ef.stat) score = 10 + Math.random() * 8;
        else score = 3;
      } else {
        const eff = typeEff(mv.type, aSp.type), stab = mv.type === fSp.type ? 1.2 : 1;
        const A = mv.cat === 'phys' ? effStat(foe, 'atk', 'foe') : effStat(foe, 'spa', 'foe');
        const Df = effStat(ally, 'def', 'ally');
        score = mv.power * eff * stab * (A / Math.max(1, Df)) * 0.05 + (eff > 1 ? 10 : 0);
        if (ally.hp < aMax * 0.4 && eff >= 1) score += 14;
        score *= 0.85 + Math.random() * 0.3;
      }
      if (score > bestScore) { bestScore = score; best = id; }
    }
    return D.MOVES[best] || D.MOVES[ids[0]];
  }

  async function capHint() {
    if (levelCap() >= MAX_LEVEL) return '';
    const mb = nextMiniboss();
    return mb ? ' Besiege den Wegweiser-Boss ' + mb.name + ' (Lv ' + mb.level + ') in ' + mb.townName + ', um das Level-Cap zu erhöhen.' : '';
  }
  async function giveXp(m, amount, announce) {
    const name = speciesOf(m.species).name;
    const cap = levelCap();
    if (m.level >= cap) {
      m.xp = 0;
      if (announce) await say(name + ' ist am Level-Cap (Lv ' + cap + ')!' + (cap >= MAX_LEVEL ? ' Höchstes Level erreicht.' : await capHint()), cap >= MAX_LEVEL ? 1200 : 2000);
      return;
    }
    m.xp += amount;
    if (announce) await say(name + ' erhält ' + amount + ' EP!', 800);
    let ups = 0;
    while (m.level < cap && m.level < MAX_LEVEL && m.xp >= xpToNext(m.level)) {
      m.xp -= xpToNext(m.level);
      const oldMax = stats(m).hp, oldMana = maxMana(m), oldMoves = unlockedMoves(m.species, m.level);
      m.level++; const newMax = stats(m).hp, newMana = maxMana(m); m.hp = Math.min(newMax, m.hp + (newMax - oldMax)); m.mana = Math.min(newMana, (m.mana || 0) + (newMana - oldMana));
      const newMoves = unlockedMoves(m.species, m.level); m.moves = newMoves; ups++;
      updateHud();
      addFloat('LEVEL UP!', L.allyFx.x, L.allyFx.y - 16, '#ffe45c', 11, -16);
      addParticles(L.allyFx.x, L.allyFx.y + 16, ['#ffe45c', '#fff6c0', '#8ff0dc', '#ffd95e'], 20, { speed: 70, up: -100, g: -40 });
      await say(name + ' steigt auf Level ' + m.level + '!', 950);
      await sleep(200);
      const learned = newMoves.filter((x) => !oldMoves.includes(x));
      for (const mvId of learned) await say(name + ' erlernt ' + D.MOVES[mvId].name + '!', 950);
    }
    if (m.level >= cap) {
      m.xp = 0; updateHud();
      if (cap < MAX_LEVEL) await say('Level-Cap Lv ' + cap + ' erreicht! Weitere EP verfallen, bis du den Miniboss der Stadt besiegst.' + await capHint(), 1800);
      else if (m.level >= MAX_LEVEL) await say(name + ' hat das höchste Level 100 erreicht!', 1300);
    }
    if (ups) { updateHud(); await sleep(150); }
  }
  async function awardXp(foeSpeciesId, level, mult) {
    const gain = xpGain(foeSpeciesId, level, mult);
    const ally = activeAlly();
    if (ally && ally.hp > 0) await giveXp(ally, gain, true);
  }

  async function doItem(id) {
    const it = D.ITEMS[id], ally = activeAlly(), sp = speciesOf(ally.species), max = stats(ally).hp;
    state.items[id] = (state.items[id] || 0) - 1; if (state.items[id] <= 0) delete state.items[id];
    if (it.kind === 'heal') {
      const heal = Math.min(it.value, max - ally.hp); ally.hp += heal;
      let cured = false;
      if (id === 'nebelkraut' && ally.status && ally.status.id === 'sleep') { ally.status = null; cured = true; }
      addFloat('+' + heal, L.allyFx.x, L.allyFx.y - 12, '#7ff0a0', 14); addParticles(L.allyFx.x, L.allyFx.y + 12, ['#7ff0a0', '#d8fff0', '#5de06a'], 12, { speed: 40, up: -70, g: -30 });
      updateHud();
      await say(sp.name + ' nutzt ' + it.name + '.' + (heal > 0 ? ' +' + heal + ' Leben!' : '') + (cured ? ' Schlaf vertrieben!' : ''), 880);
    } else if (it.kind === 'mana') {
      const mm = maxMana(ally), gain = Math.min(it.value, mm - (ally.mana || 0));
      ally.mana = (ally.mana || 0) + gain;
      addFloat('+' + gain + ' Mana', L.allyFx.x, L.allyFx.y - 12, '#9bb0ff', 13); addParticles(L.allyFx.x, L.allyFx.y + 12, ['#6f8cff', '#b48cff', '#d8e8ff'], 12, { speed: 40, up: -70, g: -30 });
      updateHud();
      await say(sp.name + ' nutzt ' + it.name + '.' + (gain > 0 ? ' +' + gain + ' Mana!' : ''), 880);
    } else if (it.kind === 'buff') {
      battle.stages.ally[it.stat] = Math.min(2, (battle.stages.ally[it.stat] || 0) + 1);
      addFloat((it.stat === 'atk' ? 'ANG ▲' : 'VER ▲'), L.allyFx.x, L.allyFx.y - 8, '#ffd95e', 12); addParticles(L.allyFx.x, L.allyFx.y + 22, ['#ffd95e', '#ffb23a', '#fff6c0'], 12, { speed: 45, up: -80, g: -40 });
      updateHud();
      await say(sp.name + ' nutzt ' + it.name + '. ' + D.STAT_NAMES[it.stat] + ' steigt!', 880);
    }
    await sleep(200);
  }

  async function resolveFoeFaint() {
    const foe = battle.foe; foe.hp = 0; view.hitFoe = 0; updateHud();
    // Besiegt-Animation: Der Gegner bricht sichtbar zusammen, bevor er ausgeblendet wird (ohne Animation wie bisher sofort ausblenden).
    const fm = Art.faintMs(foe.species, false), t0 = performance.now();
    // 0.26.0: Auch ohne eigene Besiegt-Bilder (Elie-Gratis-Pakete) ertönt der Besiegt-Klang.
    playEventSfx(foe.species, 'faint');
    if (fm) { view.faintFoe = fm; view.faintFoeMax = fm; } else view.foeHidden = true;
    await say(battle.wild ? 'Wildes ' + foe.name + ' wurde besiegt!' : foe.name + ' wurde besiegt!', Math.max(880, Math.round(fm * 0.9)));
    if (fm) { const rest = Math.min(600, fm - (performance.now() - t0)); if (rest > 0) await sleep(rest); view.foeHidden = true; view.faintFoe = 0; }
    const mult = battle.kind === 'wild' ? 1 : 1.35;
    // 0.27.0: Stadt-Encounter in Ravenshollow geben einen EP-Bonus (opts.xpMult), Gold bleibt wie bei wilden Kämpfen.
    const xpMult = battle.kind === 'wild' ? (battle.opts.xpMult || 1) : mult;
    const gold = goldGain(foe.species, foe.level, mult);
    if (gold > 0) { state.gold += gold; battle.goldEarned += gold; }
    battle.defeated.push({ species: foe.species, level: foe.level, wild: battle.wild });
    await awardXp(foe.species, foe.level, xpMult);
    if (gold > 0) await say('Du erhältst ' + gold + ' Gold!', 800);
    if (battle.foeIndex + 1 < battle.opts.enemyTeam.length) {
      battle.foeIndex++; battle.foe = makeFoe(battle.opts.enemyTeam[battle.foeIndex]); resetStages('foe'); view.foeHidden = false; view.faintFoe = 0; view.faintFoeMax = 0; view.ringFoe = 350; updateHud();
      const trainerName = battle.opts.trainerName || 'Gegner';
      const cry = playCry(battle.foe.species, 'foe');
      await say(battle.kind === 'wild' ? 'Ein weiteres wildes ' + battle.foe.name + ' erscheint!' : trainerName + ' setzt ' + battle.foe.name + ' ein!', Math.max(880, Math.round(cry * 1000) + 100));
      return true;
    }
    return false;
  }


  /* ===== BATTLE3: Start, Ablauf, Ende ===== */
  function makeFoe(entry) {
    const id = entry.species, lvl = entry.level;
    // 0.8.0: Gegner wie Tiamat oder der Rotdrache Erzunterweltler behalten ihren Namen, auch wenn die Art im Glut-Weg anders heißt.
    const foe = { species: id, name: entry.name || speciesOf(id).name, level: lvl, xp: 0, hp: 0, moves: unlockedMoves(id, lvl), status: null };
    foe.hp = stats(foe).hp;
    foe.mana = maxMana(foe);
    return foe;
  }
  function foeLabel(foe) { return battle.wild ? 'Wildes ' + foe.name : foe.name; }

  function onKey(e) {
    if (!battle || !battle.active) return;
    if (e.key === 'Enter' || e.key === ' ') {
      if (skipResolve) { e.preventDefault(); skipResolve(); }
      return;
    }
    if (/^[1-9]$/.test(e.key)) {
      const btns = document.querySelectorAll('#b-cmd .b-btn:not([disabled])');
      const el = btns[parseInt(e.key, 10) - 1];
      if (el) { e.preventDefault(); el.click(); }
    }
    if (e.key === 'Escape' || e.key === 'Backspace') {
      const back = document.querySelector('#b-cmd .b-back:not([disabled])');
      if (back) { e.preventDefault(); back.click(); }
    }
  }

  function initBattle(opts) {
    G = NB.Game; state = G.state;
    const wild = opts.kind === 'wild';
    for (const m of state.party) {
      const st = stats(m);
      if (!m.moves || !m.moves.length) m.moves = unlockedMoves(m.species, m.level);
      m.moves = m.moves.slice(-4);
      m.status = null; if (m.xp == null) m.xp = 0;
      if (m.hp == null || m.hp > st.hp) m.hp = st.hp;
      const mm = maxMana(m); if (m.mana == null || m.mana > mm) m.mana = mm;
    }
    let idx = state.active != null ? state.active : 0;
    if (!state.party[idx] || state.party[idx].hp <= 0) idx = state.party.findIndex((m) => m.hp > 0);
    if (idx < 0) idx = 0;
    battle = {
      opts, kind: opts.kind, wild, canRun: wild, boss: !!opts.boss, foeIndex: 0, foe: null, allyIndex: idx,
      stages: { ally: { atk: 0, spa: 0, def: 0, mdef: 0, spd: 0 }, foe: { atk: 0, spa: 0, def: 0, mdef: 0, spd: 0 } },
      goldEarned: 0, defeated: [], active: true, trainerName: opts.trainerName || '', biome: opts.biome || 'wiese'
    };
    battle.foe = makeFoe(opts.enemyTeam[0]);
    initView(battle.biome);
    // Beide Monster und ihre Statusanzeigen treten erst im Intro auf.
    view.foeHidden = true; view.allyHidden = true;
    const bScene = $('battle-scene'); if (bScene) bScene.classList.add('foe-hud-off', 'ally-hud-off');
    // Alte Befehle des vorherigen Kampfes verschwinden, damit während des Intros keine toten Knöpfe sichtbar sind.
    const cmdWrap = $('b-cmd'); if (cmdWrap) { cmdWrap.innerHTML = ''; cmdWrap.style.gridTemplateRows = ''; cmdWrap.classList.remove('b-submenu'); }
    cmdActive = false;
    setLog('Noch keine Aktion.');
    if (!keyHandler) keyHandler = onKey;
    document.addEventListener('keydown', keyHandler);
    if (!resizeBound) {
      resizeBound = true;
      window.addEventListener('resize', () => { if (battle && battle.active) syncBattleLayout(); });
      window.addEventListener('orientationchange', () => setTimeout(() => { if (battle && battle.active) syncBattleLayout(); }, 180));
    }
    if (G.enterBattle) G.enterBattle(battle);
    syncBattleLayout(); updateHud();
    requestAnimationFrame(() => { if (battle && battle.active) syncBattleLayout(); });
  }

  async function runBattle() {
    while (true) {
      const action = await chooseAction();
      const ally = activeAlly();
      const slept = action.type !== 'move' && ally && ally.status && ally.status.id === 'sleep' ? await sleepCheck(ally, speciesOf(ally.species).name) : false;
      if (slept) {
        if (battle.foe.hp > 0) await performMove('foe', chooseEnemyMove());
      } else if (action.type === 'move') {
        const foeMove = chooseEnemyMove(), allyMove = D.MOVES[action.move];
        const sAlly = effStat(ally, 'spd', 'ally'), sFoe = effStat(battle.foe, 'spd', 'foe');
        const first = allyMove.priority > foeMove.priority || (allyMove.priority === foeMove.priority && (sAlly > sFoe || (sAlly === sFoe && Math.random() < 0.5)));
        if (first) {
          await performMove('ally', allyMove);
          if (battle.foe.hp > 0) await performMove('foe', foeMove);
        } else {
          await performMove('foe', foeMove);
          if (activeAlly().hp > 0) await performMove('ally', allyMove);
        }
      } else if (action.type === 'item') {
        await doItem(action.item);
        if (battle.foe.hp > 0) await performMove('foe', chooseEnemyMove());
      } else if (action.type === 'run') {
        if (Math.random() < 0.8) { await say('Du bist entkommen!', 880); return { outcome: 'ran' }; }
        await say('Die Flucht ist misslungen!', 820);
        if (battle.foe.hp > 0) await performMove('foe', chooseEnemyMove());
      }
      if (battle.foe.hp > 0 && activeAlly().hp > 0) await endTurnEffects();
      if (battle.foe.hp <= 0) {
        const more = await resolveFoeFaint();
        if (!more) return { outcome: 'win' };
      }
      if (activeAlly().hp <= 0) {
        activeAlly().status = null; updateHud();
        // Besiegt-Animation des eigenen Drachen, bevor der Kampf endet.
        const lost = activeAlly(), fm = Art.faintMs(lost.species, true), t0 = performance.now();
        if (fm && view) { view.faintAlly = fm; view.faintAllyMax = fm; playEventSfx(lost.species, 'faint'); }
        await say(speciesOf(lost.species).name + ' kann nicht mehr kämpfen!', Math.max(900, Math.round(fm * 0.9)));
        if (fm && view) { const rest = Math.min(600, fm - (performance.now() - t0)); if (rest > 0) await sleep(rest); }
        return { outcome: 'lose' };
      }
    }
  }

  async function finish(result) {
    starting = false;
    if (!battle) return;
    battle.active = false; cmdActive = false;
    const bScene = $('battle-scene'); if (bScene) bScene.classList.remove('foe-hud-off', 'ally-hud-off');
    if (NB.Cries && NB.Cries.stop) { try { NB.Cries.stop(); } catch (e) { /* egal */ } }
    if (result.outcome !== 'ran') await sleep(340);
    cancelAnimationFrame(raf); raf = 0; lastTs = 0;
    if (keyHandler) document.removeEventListener('keydown', keyHandler);
    skipResolve = null; view = null;
    for (const m of state.party) { m.status = null; const st = stats(m); if (m.hp > st.hp) m.hp = st.hp; }
    const aliveIdx = state.party.findIndex((m) => m.hp > 0);
    if (aliveIdx >= 0) state.active = (battle.allyIndex >= 0 && state.party[battle.allyIndex] && state.party[battle.allyIndex].hp > 0) ? battle.allyIndex : aliveIdx;
    else state.active = 0;
    if (result.outcome === 'win' && battle.boss) state.flags[battle.opts.bossFlag || 'bossDefeated'] = true;
    const payload = { outcome: result.outcome, opts: battle.opts, defeated: battle.defeated.slice(), goldEarned: battle.goldEarned, kind: battle.kind, boss: battle.boss };
    const B = battle; battle = null;
    if (G.leaveBattle) G.leaveBattle(B);
    if (G.onBattleEnd) await G.onBattleEnd(payload);
  }

  // Klang zur Aktion (Klaue/Biss/Feuer, magischer Spezialangriff, Treffer, Besiegt): Rezepte stehen in js/cries.js als CRY-Einträge <art>#<art-der-Aktion>.
  function playEventSfx(speciesId, kind) {
    try { if (NB.Cries && NB.Cries.playEvent) NB.Cries.playEvent(speciesId, kind); } catch (e) { /* ohne Ton weiter */ }
  }
  // Trefferzeit setzen: mit Trefferanimation so lange wie diese, sonst die bisherigen 380 ms (Blinken + Zittern).
  function setHitTimer(dSide, ms) {
    if (dSide === 'foe') { view.hitFoe = ms; view.hitFoeMax = ms; } else { view.hitAlly = ms; view.hitAllyMax = ms; }
  }
  // Monsterschrei abspielen (Länge in Sekunden); der Kampftext bleibt so lange stehen, bis der Ruf verklungen ist.
  // Das rufende Monster (side 'foe' oder 'ally') zittert und zeigt seine Angriffsanimation für die Dauer des Rufs.
  function playCry(speciesId, side) {
    let d = 0;
    try { if (NB.Cries && NB.Cries.play) d = NB.Cries.play(speciesId) || 0; } catch (e) { /* ohne Ton weiter */ }
    if (!d) { try { d = (NB.Cries && NB.Cries.duration && NB.Cries.duration(speciesId)) || 0; } catch (e) { /* egal */ } }
    if (view && (side === 'foe' || side === 'ally')) {
      const ms = Math.round(d * 1000), nowMs = performance.now();
      if (side === 'ally') { view.cryFoe = 0; view.cryFoeMax = 0; view.cryAllyStart = nowMs; view.cryAlly = ms; view.cryAllyMax = ms; }
      else { view.cryAlly = 0; view.cryAllyMax = 0; view.cryFoeStart = nowMs; view.cryFoe = ms; view.cryFoeMax = ms; }
    }
    return d;
  }

  /* ---------- Kampfbeginn: Alarmton + Blitz auf der Weltkarte, dann treten beide Monster nacheinander auf ---------- */
  const ENCOUNTER_FLASH_MS = 700;
  // Der Alarmton startet noch vor dem Kampfbildschirm; währenddessen blitzt die Weltkarte kurz weiß auf.
  function startEncounterFlash() {
    try { if (G && G.sound && G.sound.encounter) G.sound.encounter(); } catch (e) { /* ohne Ton weiter */ }
    try {
      const el = $('enc-flash');
      if (el) { el.style.setProperty('--enc-flash-ms', ENCOUNTER_FLASH_MS + 'ms'); el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); }
    } catch (e) { /* egal */ }
  }
  function foeIntroText() {
    if (battle.wild) return 'Ein wildes ' + battle.foe.name + ' erscheint!';
    if (battle.boss) return battle.foe.name + ' stellt sich dir entgegen!';
    return battle.trainerName + ' fordert dich heraus!';
  }
  // Rauchwolken-Puffs rund um den Platz des eigenen Monsters
  function spawnSmoke(x, y, n, power) {
    const cols = ['#ffffff', '#f4efe4', '#e4ded2', '#d0c9be', '#bdb5a9'];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * L.ally.s * 0.2 * power;
      const sp = (20 + Math.random() * 48) * power, life = 560 + Math.random() * 420;
      view.smoke.push({
        x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.75,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.45 - 16 - Math.random() * 14,
        r: 4 + Math.random() * 5, grow: 16 + Math.random() * 30,
        life, max: life, color: cols[(Math.random() * cols.length) | 0]
      });
    }
  }
  async function playBattleIntro() {
    const foe = battle.foe, ally = activeAlly(), sp = speciesOf(ally.species);
    const scene = $('battle-scene');
    // 1) Der Gegner kommt von rechts hereingelaufen (schnell anlaufend, sanft ausrollend)
    const txt = foeIntroText();
    setMsg(txt); setLog(txt);
    const off = Math.max(40, L.W - L.foe.x + 14);
    view.foeHidden = false; view.foeX = off;
    await tween(900, (p) => { const e = 1 - Math.pow(1 - p, 3); view.foeX = Math.round(off * (1 - e)); });
    view.foeX = 0; view.shake = 5;
    addParticles(L.foePlat.x, L.foePlat.y - 3, ['#efe6d2', '#d4cab4', '#fff8ec'], 9, { speed: 34, up: -22, g: 70, size: 2 });
    if (scene) scene.classList.remove('foe-hud-off');
    await sleep(180);
    // 2) Der Gegner ruft: er zittert und zeigt seine Angriffsanimation, solange der Schrei läuft
    const foeCry = playCry(foe.species, 'foe');
    await sleep(Math.max(620, Math.round(foeCry * 1000)) + 170);
    // 3) Eigenes Monster: Es erscheint in einer Rauchwolke auf seinem Platz
    const allyTxt = 'Los, ' + sp.name + '!';
    setMsg(allyTxt); setLog(allyTxt);
    await sleep(130);
    const to = { x: L.allyFx.x, y: L.allyFx.y + Math.round(L.ally.s * 0.02) };
    view.flash = 150; view.flashColor = '#ffffff'; view.shake = 7;
    burst(to.x, to.y, 'licht', 14);
    spawnSmoke(to.x, to.y, 12, 1);
    await sleep(130);
    // 4) Das Monster wächst aus der Rauchwolke hervor
    view.allyHidden = false; view.allyScale = 0.42; view.allyAlpha = 0;
    spawnSmoke(to.x, to.y, 9, 0.85);
    await tween(440, (p) => { const e = 1 - Math.pow(1 - p, 2.4); view.allyScale = 0.42 + 0.58 * e; view.allyAlpha = Math.min(1, p * 1.9); });
    view.allyScale = 1; view.allyAlpha = 1;
    if (scene) scene.classList.remove('ally-hud-off');
    await sleep(160);
    // 5) Der eigene Partner ruft: er zittert und zeigt seine Angriffsanimation
    const allyCry = playCry(ally.species, 'ally');
    await sleep(Math.max(620, Math.round(allyCry * 1000)) + 170);
    await sleep(160);
  }
  async function start(opts) {
    G = NB.Game;
    // Vor dem Kampfbildschirm: Alarmton und kurzer Blitz auf der Weltkarte (wie beim Aufeinandertreffen im hohen Gras).
    starting = true;
    try {
      startEncounterFlash();
      await sleep(ENCOUNTER_FLASH_MS);
      initBattle(opts);
    } finally { starting = false; }
    cancelAnimationFrame(raf); lastTs = 0; raf = requestAnimationFrame(loop);
    updateHud();
    let result;
    try {
      try {
        await playBattleIntro();
      } catch (introErr) {
        // Ein Fehler im Intro darf den Kampf nicht abbrechen: dann stehen beide Monster sofort da.
        console.error('Intro-Fehler:', introErr);
        if (view) { view.foeHidden = false; view.allyHidden = false; view.foeX = 0; view.allyScale = 1; view.allyAlpha = 1; view.smoke = []; }
        const scene = $('battle-scene'); if (scene) scene.classList.remove('foe-hud-off', 'ally-hud-off');
      }
      result = await runBattle();
    } catch (err) {
      console.error('Kampffehler:', err);
      result = { outcome: 'ran' };
    }
    await finish(result);
    return result;
  }

  Battle.start = start;
  Battle.isActive = () => starting || !!(battle && battle.active);
  Battle.current = () => battle;
})();
