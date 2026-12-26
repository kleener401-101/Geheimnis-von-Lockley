/* Geheimnis von Lockley – Spielsteuerung: Welt, Dialoge, Geschichten, Menü, Speichern */
(function () {
  'use strict';
  const NB = window.NB, D = NB.Data, Art = NB.Art, World = NB.World, Battle = NB.Battle;
  const $ = (id) => document.getElementById(id);
  const SAVE_KEY = 'nebelband.save.v1';
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const HEROES = [
    { id: 'male', name: 'Jäger', tag: 'Männlich', desc: 'Ein Jäger im langen schwarzen Mantel und breitkrempigen Hut. Die Umhängetasche trägt seine Vorräte, das Schwert auf dem Rücken ist immer griffbereit.' },
    { id: 'female', name: 'Jägerin', tag: 'Weiblich', desc: 'Eine Jägerin mit langem blonden Haar, hellem Mantel und einem Rapier an der Seite. Elegant, wachsam und schnell auf den Beinen.' }
  ];
  const HEALERS = { nebelhain: 'Quellhüterin Lia', kiefernklamm: 'Quellhüterin Iona', moorfurt: 'Quellhüterin Mareike', graugrat: 'Quellhüterin Senna', blackwater: 'Quellhüterin Maris', thornbury: 'Quellhüterin Briar', ashford: 'Quellhüterin Hedda', toadwick: 'Quellhüterin Nixe' };

  let state = null, uiMode = 'title';
  let menuKind = null, menuTab = 'evolution', shopTown = null, lastFocus = null, debugLevel = 20, evoPick = null;
  let dlg = null, dialogActive = false, modalOpen = false;
  let toastTimer = 0, charAnim = 0, menuAnim = 0;
  let charPick = null, starterPick = null, introIndex = 0, endingIdx = 0;
  // walkDist = zurückgelegte Strecke seit dem Losgehen (logische Pixel); daran hängt der Laufzyklus des Hauptcharakters.
  let P = { x: 0, y: 0, tx: 0, ty: 0, px: 0, py: 0, dir: 'up', frame: 0, moving: false, fromX: 0, fromY: 0, t0: 0, dur: 150, walkDist: 0, walkStart: 0 };

  /* ---------- Standardzustand & Speichern ---------- */
  function defaultState() {
    return {
      version: 1, stage: 0, character: 'male', played: 0,
      flags: { heroChosen: false, elderTalked: false, ilseTalked: false, osttorOpen: true, nebelschleierOpen: false, bossDefeated: false, uginDefeated: false, dragon_regenbogen: false, dragon_rotdrache: false, dragon_sternstaub: false, endingSeen: false, miniboss_nebelhain: false, miniboss_kiefernklamm: false, miniboss_toadwick: false, miniboss_ashford: false, miniboss_thornbury: false, miniboss_blackwater: false, miniboss_moorfurt: false, miniboss_graugrat: false, rare_werwolf: false, rare_jester: false, rare_gruftklage: false, rare_berserkerwolf: false, rare_pestkriecher: false, rare_glutkoloss: false, rare_blutrichter: false, rare_karminschwinge: false, rare_eisenbild: false, rare_siechenprediger: false, rare_eiswinter: false, rare_abgrundhetzer: false, rare_bronzelast: false },
      gold: 60, items: { heiltrank: 2, manaflasche: 2 }, party: [], active: 0, nextUid: 1,
      starter: null, evolution: { path: null, stage: 0 },
      quests: {}, defeatedTrainers: {}, lastTown: 'nebelhain', visited: {}, area: 'nebelhain',
      player: { x: 15, y: 19, dir: 'up' }, steps: 0
    };
  }
  function normalizeMonster(m) {
    if (!m || !D.SPECIES[m.species]) return null;
    const level = Math.max(1, Math.min(Battle.MAX_LEVEL, Math.floor(m.level || 1)));
    const o = { uid: Math.floor(m.uid || 0), species: m.species, level, xp: Math.max(0, Math.floor(m.xp || 0)), moves: [], hp: 0, status: null };
    const base = Battle.unlockedMoves(o.species, level);
    o.moves = base.slice(-4);
    const max = Battle.stats(o).hp;
    o.hp = Math.max(0, Math.min(max, m.hp == null ? max : Math.floor(m.hp)));
    const maxMana = Battle.maxMana(o);
    o.mana = Math.max(0, Math.min(maxMana, m.mana == null ? maxMana : Math.floor(m.mana)));
    return o;
  }
  function makeMonster(species, level) {
    const m = { uid: state.nextUid++, species, level, xp: 0, moves: Battle.unlockedMoves(species, level), hp: 0, mana: 0, status: null };
    m.hp = Battle.stats(m).hp;
    m.mana = Battle.maxMana(m);
    return m;
  }
  function healParty() { for (const m of state.party) { const st = Battle.stats(m); m.hp = st.hp; m.mana = st.mana; m.status = null; } }
  /* ---------- Evolution: Hilfsfunktionen ---------- */
  function evoBranch(id) { return D.EVOLUTION.branches.find((b) => b.id === id) || null; }
  function evoStateOf(s) {
    const br = evoBranch(s && s.path);
    const stage = Math.max(0, Math.min(3, Math.floor((s && s.stage) || 0)));
    // 0.8.0: Nur der Glut-Weg ist spielbar; alte Pfade gestrichener Wege (Nordlicht, Knochen, Sturm) werden zurückgesetzt.
    if (!br || br.coming || stage === 0) return { path: null, stage: 0 };
    return { path: br.id, stage };
  }
  function evoSpeciesAt(path, stage) {
    if (!path || stage < 1) return D.EVOLUTION.starter;
    const br = evoBranch(path);
    return br && !br.coming ? (br.species[stage - 1] || D.EVOLUTION.starter) : D.EVOLUTION.starter;
  }
  function makeStarter(level, xp) {
    const m = makeMonster(D.EVOLUTION.starter, Math.max(1, Math.min(Battle.MAX_LEVEL, level || 5)));
    if (xp) m.xp = Math.max(0, Math.floor(xp));
    return m;
  }
  function hasFighter() { return !!(state && state.party.some((m) => m && D.SPECIES[m.species] && m.hp > 0)); }
  function addItem(id, n) { state.items[id] = Math.max(0, (state.items[id] || 0) + n); if (!state.items[id]) delete state.items[id]; }
  function itemCount(id) { return state.items[id] || 0; }
  // 0.19.0: Die acht Wegweiser-Minibosse tragen je eine Seele. Alle acht öffnen den Nebelschleier vor Schloss Duskcrown.
  function soulCount() { const f = state.flags; return (D.MINIBOSSES || []).filter((b) => f[b.flag]).length; }
  function missingSouls() { const f = state.flags; return (D.MINIBOSSES || []).filter((b) => !f[b.flag]); }
  function nextSoul(missing) { return missing && missing.length ? missing[0] : null; }
  function mainQuestDesc() {
    const stage = D.MAIN[state.stage] || D.MAIN[0];
    let desc = stage.desc;
    if (state.stage === 1) {
      const missing = missingSouls(), n = 8 - missing.length;
      desc = 'Seelen: ' + n + ' / 8. ';
      if (missing.length) desc += 'Nächste Seele: ' + missing[0].name + ' (Lv ' + missing[0].level + ') in ' + missing[0].townName + '.';
      else desc += 'Alle acht Seelen sind beisammen. Öffne den Nebelschleier am Nordtor von Greyfell.';
    }
    if (state.stage === 2) desc = 'Der Nebelschleier ist offen. Steig durch Schloss Duskcrown bis aufs Dach und stelle dich Tiamat.';
    return desc;
  }
  function syncMainStage() {
    if (!state) return 0;
    const f = state.flags; let st;
    if (!f.heroChosen || !f.elderTalked) st = 0;
    else if (f.bossDefeated) st = 3;
    else if (f.nebelschleierOpen) st = 2;
    else st = 1;
    state.stage = st;
    return st;
  }
  function biomeForTown(townId) { return { nebelhain: 'wiese', kiefernklamm: 'wald', moorfurt: 'moor', graugrat: 'schnee', blackwater: 'kueste', thornbury: 'heide', ashford: 'asche', toadwick: 'pilz' }[townId] || 'wiese'; }

  function saveGame() {
    if (!state || !state.flags.heroChosen || !state.starter || !state.party.length) return;
    try { state.player = { x: P.x, y: P.y, dir: P.dir }; state.savedAt = Date.now(); localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { /* Speicher voll oder gesperrt */ }
  }
  function readSaveRaw() {
    try { const raw = localStorage.getItem(SAVE_KEY); if (!raw) return null; const s = JSON.parse(raw); if (!s || s.version !== 1 || !s.flags || !(s.flags.heroChosen || s.flags.starterChosen) || !Array.isArray(s.party) || !s.party.every((m) => m && typeof m.species === 'string')) return null; return s; } catch (e) { return null; } }
  function hasSave() { return !!readSaveRaw(); }
  function loadGame() {
    const s = readSaveRaw(); if (!s) return false;
    const d = defaultState();
    const st = Object.assign({}, d, s);
    if (st.character !== 'female') st.character = 'male'; // alte Spielstände ohne Charakter laufen als Jäger weiter
    st.flags = Object.assign({}, d.flags, s.flags || {});
    if (st.flags.starterChosen) { st.flags.heroChosen = true; delete st.flags.starterChosen; } // alte Spielstände von vor der Charakterwahl
    delete st.flags.startersGift;
    if (st.flags.hydraDefeated) { st.flags.uginDefeated = true; delete st.flags.hydraDefeated; }
    // 0.19.0: Rissplitter-Weg entfallen; das Osttor von Ravenshollow ist frei, alte Splitter-Flags werden entfernt.
    for (const k of ['splitter_wald', 'splitter_moor', 'splitter_gipfel']) delete st.flags[k];
    st.flags.osttorOpen = true;
    delete st.flags.minibossOld;
    st.items = Object.assign({}, s.items || {});
    if (st.items.grosser_trank) { st.items.grosser_heiltrank = (st.items.grosser_heiltrank || 0) + st.items.grosser_trank; delete st.items.grosser_trank; }
    if (st.items.fangglas) { st.items.manaflasche = (st.items.manaflasche || 0) + st.items.fangglas; delete st.items.fangglas; }
    if (st.items.edelfangglas) { st.items.grosse_manaflasche = (st.items.grosse_manaflasche || 0) + st.items.edelfangglas; delete st.items.edelfangglas; }
    for (const k of Object.keys(st.items)) if (st.items[k] !== 0 && !D.ITEMS[k]) delete st.items[k];
    st.quests = s.quests || {}; st.defeatedTrainers = s.defeatedTrainers || {}; st.visited = s.visited || {};
    let uid = Math.max(1, Math.floor(s.nextUid || 1));
    // 0.8.0: Alte Spielstände mit Arten gestrichener Evolutionswege werden als Glutwelpe gleichen Levels weitergeführt.
    const fix = (arr) => (Array.isArray(arr) ? arr : []).map((m) => (m && !D.SPECIES[m.species] ? Object.assign({}, m, { species: D.EVOLUTION.starter }) : m)).map(normalizeMonster).filter(Boolean).map((m) => { if (!m.uid || m.uid >= 1e9) m.uid = uid++; return m; });
    const oldParty = fix(s.party);
    const evo = evoStateOf(s.evolution);
    // Neues Format (ab 0.6.0): genau ein Begleiter, Evolutionsweg und Stufe gespeichert.
    // Altes Format: Team und Nebelbox entfallen; das bisherige Leittier wird durch den Starter Drachen gleichen Levels ersetzt.
    const newFormat = !!s.evolution && oldParty.length === 1;
    st.starter = D.EVOLUTION.starter;
    st.flags.heroChosen = true;
    if (newFormat) {
      st.evolution = evo;
      let leader = oldParty[0];
      const target = evoSpeciesAt(evo.path, evo.stage);
      if (leader.species !== target) { leader.species = target; leader.moves = Battle.unlockedMoves(target, leader.level); leader = normalizeMonster(leader) || leader; }
      st.party = [leader];
    } else {
      const src = oldParty.find((m) => m.hp > 0) || oldParty[0] || null;
      const dragon = normalizeMonster({ uid: src ? src.uid : uid++, species: D.EVOLUTION.starter, level: src ? src.level : 5, xp: src ? src.xp : 0, hp: null, mana: null })
        || normalizeMonster({ uid: uid++, species: D.EVOLUTION.starter, level: 5, xp: 0, hp: null, mana: null });
      st.party = [dragon];
      st.evolution = { path: null, stage: 0 };
    }
    delete st.box; delete st.shopBought; delete st.team;
    st.nextUid = Math.max(uid, ...st.party.map((m) => m.uid + 1), 1);
    st.active = 0;
    if (!D.TOWNS[st.lastTown]) st.lastTown = 'nebelhain';
    st.area = World.hasArea(s.area) ? s.area : 'nebelhain';
    state = st;
    return true;
  }

  /* ---------- Musik ---------- */
  // Musik aus dem Musik-ZIP, nach Dateinamen zugeordnet: Hauptmenü → Titel, Vorgeschichte, Monstersuche und Abspann,
  // Kampfmusik → alle Kämpfe, Routen Musik → Routen und Schloss Duskcrown, anfangsstadt Musik → Städte.
  // Geladen und nahtlos in Schleife gespielt über die Web Audio API (AudioBufferSourceNode mit loop = true).
  const MUSIC_TRACKS = {
    // 0.16.0: Titelmusik als MP3 (rund 1 MB statt 7,7 MB WAV), damit sie auf dem Handy viel schneller startet.
    menu: 'assets/audio/music/hauptmenue.mp3',
    town: 'assets/audio/music/anfangsstadt.wav',
    route: 'assets/audio/music/routen.wav',
    battle: 'assets/audio/music/kampf.wav',
    // Eigene Freesound-CC0-Atmosphäre für jede Stadt, jede Route und Schloss Duskcrown
    nebelhain: 'assets/audio/music/nebelhain.mp3',
    kiefernklamm: 'assets/audio/music/kiefernklamm.mp3',
    moorfurt: 'assets/audio/music/moorfurt.mp3',
    graugrat: 'assets/audio/music/graugrat.mp3',
    blackwater: 'assets/audio/music/blackwater.mp3',
    thornbury: 'assets/audio/music/thornbury.mp3',
    ashford: 'assets/audio/music/ashford.mp3',
    toadwick: 'assets/audio/music/toadwick.mp3',
    r1: 'assets/audio/music/r1.mp3',
    r2: 'assets/audio/music/r2.mp3',
    r3: 'assets/audio/music/r3.mp3',
    r4: 'assets/audio/music/r4.mp3',
    r5: 'assets/audio/music/r5.mp3',
    r6: 'assets/audio/music/r6.mp3',
    r7: 'assets/audio/music/r7.mp3',
    r8: 'assets/audio/music/r8.mp3',
    schloss: 'assets/audio/music/schloss.mp3'
  };
  const MUSIC_VOLUME = 0.4; // Lautstärke bei Regler 100 %
  const MUSIC_SETTINGS_KEY = 'nebelband.music.v1';
  const musicBuffers = {}, musicLoading = {}, musicPos = {};
  let musicVol = 100, musicMuted = false;
  let audioCtx = null, musicGain = null, musicWant = null, musicTrack = null;
  let musicSource = null, musicStartedAt = 0, musicStartOffset = 0, musicToken = 0;
  function musicTrackForArea(areaId) {
    if (areaId && MUSIC_TRACKS[areaId]) return areaId;
    if (areaId && areaId.indexOf('schloss') === 0 && MUSIC_TRACKS.schloss) return 'schloss';
    return D.TOWNS[areaId] ? 'town' : 'route';
  }
  function musicGainValue() { return musicMuted ? 0 : MUSIC_VOLUME * (musicVol / 100); }
  function applyMusicVolume() { if (musicGain) musicGain.gain.value = musicGainValue(); }
  function loadMusicSettings() {
    try {
      const o = JSON.parse(localStorage.getItem(MUSIC_SETTINGS_KEY) || 'null');
      if (o && typeof o === 'object') {
        const v = parseInt(o.vol, 10);
        if (!isNaN(v)) musicVol = Math.max(0, Math.min(100, Math.round(v / 5) * 5));
        musicMuted = !!o.muted;
      }
    } catch (e) { /* egal */ }
  }
  function saveMusicSettings() {
    try { localStorage.setItem(MUSIC_SETTINGS_KEY, JSON.stringify({ vol: musicVol, muted: musicMuted })); } catch (e) { /* egal */ }
  }
  function setMusicVolume(v) {
    const n = parseInt(v, 10);
    musicVol = isNaN(n) ? 100 : Math.max(0, Math.min(100, Math.round(n / 5) * 5));
    if (musicMuted && musicVol > 0) musicMuted = false; // Regler bewegen schaltet den Ton wieder ein
    saveMusicSettings(); applyMusicVolume(); updateMusicUI();
  }
  function setMusicMuted(m) {
    musicMuted = !!m;
    if (!musicMuted && musicVol <= 0) musicVol = 30; // Einschalten bei 0 % soll hörbar sein
    saveMusicSettings(); applyMusicVolume(); updateMusicUI();
  }
  function updateMusicUI() {
    ['title', 'menu'].forEach((p) => {
      const r = $('music-vol-' + p), btn = $('music-mute-' + p), pct = $('music-pct-' + p);
      if (r) { r.value = String(musicVol); r.setAttribute('aria-valuetext', musicMuted ? 'Stumm (Regler ' + musicVol + ' %)' : musicVol + ' %'); }
      if (pct) pct.textContent = musicMuted ? 'Stumm' : musicVol + ' %';
      if (btn) btn.setAttribute('aria-pressed', musicMuted ? 'true' : 'false');
      const box = r && r.closest('.music-bar, .music-panel');
      if (box) box.classList.toggle('is-muted', musicMuted);
    });
  }
  function wireMusicControls(prefix) {
    const r = $('music-vol-' + prefix), btn = $('music-mute-' + prefix);
    if (r && !r.dataset.bound) { r.dataset.bound = '1'; r.addEventListener('input', () => setMusicVolume(r.value)); }
    if (btn && !btn.dataset.bound) { btn.dataset.bound = '1'; btn.addEventListener('click', () => setMusicMuted(!musicMuted)); }
  }
  function ensureAudioCtx() {
    if (audioCtx) return audioCtx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      audioCtx = new AC();
      musicGain = audioCtx.createGain(); musicGain.gain.value = musicGainValue(); musicGain.connect(audioCtx.destination);
      // Sobald der Browser den Ton erlaubt (erste Eingabe), startet die vorbereitete Musik sofort.
      audioCtx.onstatechange = () => { if (audioCtx && audioCtx.state === 'running') tryStartMusic(); };
    } catch (e) { audioCtx = null; }
    return audioCtx;
  }
  function loadMusicBuffer(track) {
    if (musicBuffers[track]) return Promise.resolve(musicBuffers[track]);
    if (musicLoading[track]) return musicLoading[track];
    const p = fetch(MUSIC_TRACKS[track])
      .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
      .then((data) => new Promise((resolve, reject) => {
        const ctx = ensureAudioCtx(); if (!ctx) return reject(new Error('kein AudioContext'));
        ctx.decodeAudioData(data, (buf) => resolve(buf), () => reject(new Error('decode')));
      }))
      .then((buf) => { musicBuffers[track] = buf; return buf; })
      .catch(() => null)
      .then((buf) => { if (musicLoading[track] === p) delete musicLoading[track]; return buf; });
    musicLoading[track] = p;
    return p;
  }
  function stopMusicTrack() {
    if (!musicTrack) return;
    const buf = musicBuffers[musicTrack];
    if (musicSource && audioCtx && buf) musicPos[musicTrack] = (musicStartOffset + (audioCtx.currentTime - musicStartedAt)) % buf.duration;
    if (musicSource) { try { musicSource.stop(); } catch (e) { /* egal */ } try { musicSource.disconnect(); } catch (e) { /* egal */ } }
    musicSource = null; musicTrack = null;
  }
  function tryStartMusic() {
    const track = musicWant, buf = track && musicBuffers[track], ctx = ensureAudioCtx();
    if (!track || !buf || !ctx || musicTrack === track) return;
    // Browser erlauben Ton erst nach einer Eingabe: Die Spur wird schon in den (noch gesperrten) Kontext gelegt.
    // Beim ersten Klick/Touch setzt der Browser den Kontext fort und die Musik beginnt sofort, ohne weitere Wartezeit.
    // Autoplay-Regeln und Stumm-Schalter bleiben unberührt (ein gesperrter Kontext ist nicht hörbar).
    if (ctx.state !== 'running') { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); }
    if (musicTrack) stopMusicTrack();
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true; src.connect(musicGain);
    const offset = Math.max(0, Math.min(buf.duration - 0.02, musicPos[track] || 0));
    try { src.start(0, offset); } catch (e) { try { src.start(); } catch (e2) { return; } }
    musicSource = src; musicTrack = track; musicStartedAt = ctx.currentTime; musicStartOffset = offset;
  }
  function playMusic(track, restart) {
    if (!MUSIC_TRACKS[track]) return;
    if (musicWant === track && !restart) {
      if (musicBuffers[track] || musicLoading[track]) { tryStartMusic(); return; }
    } else {
      const prev = musicWant || musicTrack;
      if (musicTrack) stopMusicTrack();
      // Nur die aktuelle und die zuletzt gewünschte Spur dekodiert behalten, damit der Speicher nicht voll läuft.
      for (const k of Object.keys(musicBuffers)) if (k !== track && k !== prev) delete musicBuffers[k];
    }
    if (restart) musicPos[track] = 0;
    musicWant = track;
    const token = ++musicToken;
    loadMusicBuffer(track).then((buf) => { if (buf && token === musicToken && musicWant === track) tryStartMusic(); });
    tryStartMusic();
  }
  // 0.27.0: Gruseliger Encounter-Klang beim Beginn jedes Kampfes (Zufalls-Encounter in Ravenshollow, wilde Monster,
  // besondere Gegner, Minibosse). Das Rezept '*#encounter' in js/cries.js schichtet den Freesound-Shock-Stab
  // (fs-shock-stab.ogg) mit tiefem Grollen, Flüstern und Sub-Bass. Läuft über den Musik-Bus und folgt Lautstärke/Stumm.
  function playEncounterSting() {
    try { if (NB.Cries && NB.Cries.playEncounter) NB.Cries.playEncounter(); } catch (e) { /* ohne Ton weiter */ }
  }
  // Browser starten Ton erst nach einer Eingabe: beim ersten Klick oder Tastendruck die Musik starten.
  let criesPreloaded = false;
  function unlockMusic() {
    const ctx = ensureAudioCtx(); if (!ctx) return;
    if (ctx.state !== 'running') { const p = ctx.resume(); if (p && p.then) p.then(() => tryStartMusic()).catch(() => {}); }
    else tryStartMusic();
    // Monsterschreie nur einmal im Hintergrund vorladen, damit die erste Eingabe nicht ausgebremst wird.
    if (!criesPreloaded) { criesPreloaded = true; if (NB.Cries && NB.Cries.preload) { try { NB.Cries.preload(); } catch (e) { /* Schreie laden im Hintergrund */ } } }
  }
  ['pointerdown', 'keydown', 'touchstart', 'click'].forEach((ev) => window.addEventListener(ev, unlockMusic, { passive: true }));
  // Titelmusik schon beim Laden des Skripts anfordern und dekodieren (noch vor dem riesigen Bilderstapel),
  // damit sie beim ersten Tippen fertig bereitliegt.
  try { ensureAudioCtx(); loadMusicBuffer('menu'); } catch (e) { /* ohne Vorladen weiter */ }

  /* ---------- Toast ---------- */
  function toast(text, ms) {
    const el = $('toast'); if (!el) return;
    el.textContent = text; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), ms || 2800);
  }

  /* ---------- Bildschirme ---------- */
  function showScreen(name) {
    ['title', 'credits', 'intro', 'character', 'starter', 'world', 'battle', 'ending'].forEach((id) => { const el = $(id + '-screen'); if (el) el.classList.toggle('on', id === name); });
    document.body.dataset.screen = name;
  }

  /* ---------- Dialoge ---------- */
  function dialog(lines, opts) {
    opts = opts || {};
    let arr = Array.isArray(lines) ? lines.slice() : (lines ? [lines] : []);
    arr = arr.filter((x) => x != null);
    if (!arr.length) return Promise.resolve(true);
    return new Promise((resolve) => {
      dlg = { lines: arr, i: 0, resolve, name: opts.name || '', choices: opts.choices || null };
      dialogActive = true; dirStack.length = 0;
      $('dialog-layer').classList.remove('hidden');
      showDialogLine();
    });
  }
  function showDialogLine() {
    if (!dlg) return;
    const line = dlg.lines[dlg.i], last = dlg.i >= dlg.lines.length - 1;
    let name = dlg.name, text = line;
    if (typeof line === 'object') { name = line.name || dlg.name; text = line.text; }
    $('dialog-name').textContent = name || '';
    $('dialog-text').textContent = text || '';
    const ch = $('dialog-choices'); ch.innerHTML = '';
    if (last && dlg.choices) {
      $('dialog-next').style.visibility = 'hidden';
      dlg.choices.forEach((c) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'px-btn small' + (c.ghost ? ' ghost' : ''); b.textContent = c.label;
        b.addEventListener('click', (ev) => { ev.stopPropagation(); closeDialog(c.value); });
        ch.appendChild(b);
      });
    } else { $('dialog-next').style.visibility = 'visible'; }
  }
  function advanceDialog() {
    if (!dlg) return;
    const last = dlg.i >= dlg.lines.length - 1;
    if (last) { if (dlg.choices) return; closeDialog(true); return; }
    dlg.i++; showDialogLine();
  }
  function closeDialog(value) {
    if (!dlg) return;
    const d = dlg; dlg = null; dialogActive = false; $('dialog-layer').classList.add('hidden'); $('dialog-choices').innerHTML = '';
    d.resolve(value);
  }
  function closeDialogSilent() { if (dlg) { const d = dlg; dlg = null; dialogActive = false; $('dialog-layer').classList.add('hidden'); $('dialog-choices').innerHTML = ''; } }

  /* ---------- Modal-Grundgerüst ---------- */
  function openModalDom(kind) {
    if (!modalOpen) lastFocus = document.activeElement;
    menuKind = kind; modalOpen = true; dirStack.length = 0;
    const layer = $('modal-layer'); layer.classList.remove('hidden');
    $('modal-card').className = 'modal-card' + (kind === 'confirm' ? ' confirm-card' : '');
    $('modal-close').onclick = closeModal;
  }
  function closeModal() {
    if (!modalOpen) return;
    modalOpen = false; menuKind = null; shopTown = null;
    stopMenuAnim();
    $('modal-layer').classList.add('hidden');
    $('modal-tabs').innerHTML = ''; $('modal-body').innerHTML = ''; $('modal-foot').innerHTML = ''; $('modal-title').textContent = '';
    if (lastFocus && document.contains(lastFocus) && typeof lastFocus.focus === 'function') { try { lastFocus.focus(); } catch (e) { /* egal */ } }
    lastFocus = null;
  }
  function focusFirstInModal() { setTimeout(() => { if (modalOpen) { const el = $('modal-close'); if (el) el.focus(); } }, 0); }
  function trapFocus(e) {
    const layer = $('modal-layer');
    const f = Array.from(layer.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])')).filter((el) => el.getClientRects().length > 0);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1], act = document.activeElement;
    if (e.shiftKey) { if (act === first || !layer.contains(act)) { e.preventDefault(); last.focus(); } }
    else if (act === last) { e.preventDefault(); first.focus(); }
  }
  function openConfirm(title, text, okLabel, onOk, cancelLabel) {
    openModalDom('confirm');
    $('modal-title').textContent = title; $('modal-tabs').innerHTML = ''; $('modal-body').innerHTML = ''; $('modal-foot').innerHTML = '';
    const p = document.createElement('p'); p.textContent = text; $('modal-body').appendChild(p);
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'px-btn ghost small'; cancel.textContent = cancelLabel || 'Abbrechen'; cancel.addEventListener('click', closeModal);
    const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'px-btn small'; ok.textContent = okLabel || 'OK'; ok.addEventListener('click', () => { closeModal(); if (onOk) onOk(); });
    $('modal-foot').append(cancel, ok);
    setTimeout(() => { if (modalOpen) ok.focus(); }, 0);
  }

  /* ---------- Bildanimationen für Monster-Karten ---------- */
  // Wechselt das Bild nur, wenn sich das Animationsbild ändert (2 Bilder bei gezeichneten Arten, 9 bei den Bild-Arten wie Seeschlange, Zerberus und Uchchaihshravas).
  function animImg(el, id, t, off) {
    if (!el) return;
    const f = Art.animIndex(id, t, off);
    if (el.dataset.fr !== String(f)) { el.dataset.fr = f; el.src = Art.speciesURL(id, f); }
  }
  // Ruheanimation in Menüs (Team, Box, Shop): spielt die Idle-Bilder der Monster ab, nicht die Rotation.
  function stopMenuAnim() { if (menuAnim) clearInterval(menuAnim); menuAnim = 0; }
  function startMenuAnim() {
    stopMenuAnim();
    const imgs = Array.from(document.querySelectorAll('#modal-body img[data-anim-species]'));
    if (!imgs.length) return;
    const t0 = performance.now();
    imgs.forEach((img) => { img.dataset.fr = ''; animImg(img, img.dataset.animSpecies, 0, 0); });
    menuAnim = setInterval(() => { const t = performance.now() - t0; imgs.forEach((img) => animImg(img, img.dataset.animSpecies, t, 0)); }, 70);
  }
  function showTitle() {
    stopCharAnim(); stopStarterAnim();
    closeModal(); closeDialogSilent();
    uiMode = 'title'; showScreen('title');
    playMusic('menu');
    const cont = $('btn-continue'); cont.disabled = !hasSave();
  }
  // Credits aus dem Startmenü: eigener dunkler Bildschirm mit allen Angaben (Gebäude, Grafik, Schrift, Musik, Sounds)
  function showCreditsScreen() {
    stopCharAnim(); stopStarterAnim();
    closeModal(); closeDialogSilent();
    uiMode = 'credits'; showScreen('credits');
    const body = $('credits-body'); if (body) body.innerHTML = NB.creditsHTML ? NB.creditsHTML() : '';
    const sc = $('credits-scroll'); if (sc) { sc.scrollTop = 0; }
    const back = $('btn-credits-back'); if (back) back.focus({ preventScroll: true });
  }
  function leaveCreditsScreen() {
    if (uiMode !== 'credits') return;
    showTitle();
    const b = $('btn-credits'); if (b) b.focus({ preventScroll: true });
  }
  function startNewGame() {
    state = defaultState(); introIndex = 0; uiMode = 'intro'; showScreen('intro'); renderIntro();
  }
  function renderIntro() {
    const s = D.STORY.intro[introIndex];
    $('intro-step').textContent = 'Vorgeschichte · ' + (introIndex + 1) + ' / ' + D.STORY.intro.length;
    $('intro-head').textContent = s.head; $('intro-text').textContent = s.text;
    $('btn-intro-next').textContent = introIndex >= D.STORY.intro.length - 1 ? 'Zum Hauptcharakter ▸' : 'Weiter ▸';
  }
  function nextIntro() { if (introIndex < D.STORY.intro.length - 1) { introIndex++; renderIntro(); } else showCharacterSelect(); }
  /* ---------- Hauptcharakter-Wahl ---------- */
  function showCharacterSelect() {
    uiMode = 'character'; charPick = null; showScreen('character'); buildCharCards(); updateCharUI(); startCharAnim();
    const first = document.querySelector('.char-card'); if (first) first.focus({ preventScroll: true });
  }
  function buildCharCards() {
    const wrap = $('char-cards'); wrap.innerHTML = '';
    HEROES.forEach((h) => {
      const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'char-card'; btn.dataset.id = h.id; btn.setAttribute('role', 'radio'); btn.setAttribute('aria-checked', 'false');
      btn.innerHTML = '<span class="frame-c tl" aria-hidden="true"></span><span class="frame-c tr" aria-hidden="true"></span><span class="frame-c bl" aria-hidden="true"></span><span class="frame-c br" aria-hidden="true"></span>' +
        '<span class="char-stage"><canvas class="char-preview" width="' + Art.HERO_W + '" height="' + Art.HERO_H + '" aria-hidden="true"></canvas></span>' +
        '<span class="char-info"><span class="char-name">' + h.name + ' <em class="char-tag">' + h.tag + '</em></span><span class="char-desc">' + h.desc + '</span>' +
        '<span class="char-dirs" aria-hidden="true">' + ['south', 'east', 'north', 'west'].map((d) => '<img src="assets/images/characters/' + h.id + '/idle-' + d + '.png" alt="">').join('') + '</span></span>';
      btn.addEventListener('click', () => { charPick = h.id; updateCharUI(); });
      // Pfeiltasten wechseln wie bei einer Radiogruppe zwischen den Charakteren und waehlen dabei aus
      btn.addEventListener('keydown', (e) => {
        const cards = Array.from(wrap.querySelectorAll('.char-card'));
        let i = cards.indexOf(btn);
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') i = (i - 1 + cards.length) % cards.length;
        else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') i = (i + 1) % cards.length;
        else if (e.key === 'Home') i = 0; else if (e.key === 'End') i = cards.length - 1; else return;
        e.preventDefault();
        const next = cards[i]; next.focus(); charPick = next.dataset.id; updateCharUI();
      });
      wrap.appendChild(btn);
    });
  }
  function updateCharUI() {
    document.querySelectorAll('.char-card').forEach((c, i) => {
      const on = c.dataset.id === charPick; c.classList.toggle('selected', on); c.setAttribute('aria-checked', on ? 'true' : 'false');
      c.tabIndex = on || (!charPick && i === 0) ? 0 : -1; // nur ein Tab-Stopp fuer die ganze Gruppe
    });
    const btn = $('btn-char-next'); btn.disabled = !charPick;
    const h = HEROES.find((x) => x.id === charPick);
    $('char-hint').textContent = h ? h.name + ' gewählt – weiter ins Abenteuer.' : 'Wähle deinen Hauptcharakter aus.';
  }
  function startCharAnim() {
    stopCharAnim();
    const cards = Array.from(document.querySelectorAll('.char-card'));
    if (!cards.length) return;
    const t0 = performance.now();
    const draw = () => {
      const tm = performance.now() - t0;
      cards.forEach((card) => {
        const cv = card.querySelector('.char-preview'); if (!cv) return;
        const x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height);
        Art.drawHeroTo(x, card.dataset.id, 'south', tm * 0.082, 0, 0, cv.width, cv.height); // Vorschau: 7 Streckenpixel je 85 ms
      });
    };
    draw();
    charAnim = setInterval(draw, 85);
  }
  function stopCharAnim() { if (charAnim) clearInterval(charAnim); charAnim = 0; }
  function chooseCharacterNext() {
    if (!charPick) return;
    stopCharAnim(); closeModal();
    const hero = charPick === 'female' ? 'female' : 'male';
    state = defaultState(); state.character = hero;
    const sp0 = World.townSpawn('nebelhain'); state.area = sp0.area; state.player = { x: sp0.x, y: sp0.y, dir: sp0.dir };
    showStarterSelect();
  }

  /* ---------- Starter-Wahl ---------- */
  // Ruheanimation des Starters auf der Starterwahl (9 Bilder, 140 ms je Bild)
  let starterAnim = 0;
  function stopStarterAnim() { if (starterAnim) clearInterval(starterAnim); starterAnim = 0; }
  function startStarterAnim() {
    stopStarterAnim();
    const img = $('starter-dragon-img'); if (!img) return;
    const id = D.EVOLUTION.starter, t0 = performance.now();
    img.dataset.fr = ''; animImg(img, id, 0, 0);
    starterAnim = setInterval(() => animImg(img, id, performance.now() - t0, 0), 70);
  }
  function showStarterSelect() {
    uiMode = 'starter'; starterPick = null; showScreen('starter'); startStarterAnim();
    updateStarterUI();
    const card = $('starter-drache'); if (card) card.focus({ preventScroll: true });
  }
  function updateStarterUI() {
    const card = $('starter-drache'), on = starterPick === 'drache';
    if (card) { card.classList.toggle('selected', on); card.setAttribute('aria-checked', on ? 'true' : 'false'); card.tabIndex = 0; }
    const btn = $('btn-starter-choose'); if (btn) btn.disabled = !on;
    const hint = $('starter-hint'); if (hint) hint.textContent = on ? D.SPECIES[D.EVOLUTION.starter].name + ' gewählt – er begleitet dich nach Ravenshollow.' : 'Wähle den Drachen in der Mitte. Die anderen Plätze kommen später.';
  }
  function chooseStarter() {
    if (starterPick !== 'drache' || !state) return;
    stopStarterAnim();
    state.starter = D.EVOLUTION.starter; state.evolution = { path: null, stage: 0 };
    const m = makeStarter(5, 0); state.party = [m]; state.active = 0; state.nextUid = Math.max(2, state.nextUid);
    state.flags.heroChosen = true;
    const sp0 = World.townSpawn('nebelhain'); state.area = sp0.area; state.player = { x: sp0.x, y: sp0.y, dir: sp0.dir };
    syncMainStage(); enterWorld();
    dialog(['Ravenshollow. Die Laternen brennen, als hätten sie Angst, dass jemand sie löscht.', 'An der Quelle auf dem Platz sitzt Älteste Rhea. Sprich mit ihr. Sie zählt die Steine nicht ohne Grund.'], { name: 'Ravenshollow' });
  }

  /* ---------- Welt-Laufzeit ---------- */
  let grassSteps = 0, encCooldown = 0, runHeld = false, dirStack = [];
  let worldCanvas = null, wctx = null, warping = false;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  /* ---------- Zufalls-Encounter in Ravenshollow (0.27.0) ---------- */
  // Nur in der ersten Stadt (nebelhain): Auf freiem Kopfsteinpflaster außerhalb der Schutzzonen (Kathedralenplatz,
  // Nordvorplatz, Stadteingang) steigt mit jedem Schritt die Chance auf einen Hinterhalt; nach 8 Schritten würfelt
  // das Spiel (12 % je Schritt), nach 24 Schritten ist es sicher. Nach jedem Kampf folgen 20–40 Schritte Pause.
  let townGrace = 0, townCooldown = 0, townSteps = 0, townAmbushLock = false;
  function townCfg() { return D.CITY_ENCOUNTERS && D.CITY_ENCOUNTERS.nebelhain; }
  function resetTownEncounters() {
    const c = townCfg();
    townGrace = c ? c.graceSteps : 0; townCooldown = 0; townSteps = 0; townAmbushLock = false;
  }
  function pickWeighted(list) {
    const total = list.reduce((s, e) => s + e.weight, 0); let r = Math.random() * total;
    for (const e of list) { r -= e.weight; if (r <= 0) return e; }
    return list[list.length - 1];
  }
  function makeTownEncounterTeam(cfg) {
    const ally = state && state.party[state.active];
    const plvl = ally ? ally.level : 5;
    const sw = cfg.singles.reduce((s, e) => s + e.weight, 0), pw = cfg.pairs.reduce((s, e) => s + e.weight, 0);
    const named = (species, level) => ({ species, level, name: cfg.variants[species] || null });
    if (Math.random() * (sw + pw) < sw) {
      const e = pickWeighted(cfg.singles);
      return [named(e.species, 2 + Math.floor(Math.random() * 3))]; // Einzelgegner Lv 2–4
    }
    const e = pickWeighted(cfg.pairs);
    // Paare wachsen mit: Lv 2–3 auf Spielerlevel 5, Lv 3–4 auf Lv 6, Lv 5–6 ab Lv 7 (immer im Bereich Lv 2–6).
    const lo = plvl <= 5 ? 2 : (plvl === 6 ? 3 : 5);
    return e.species.map((sp) => named(sp, lo + Math.floor(Math.random() * 2)));
  }
  // true = Encounter wurde gestartet; false = kein Stadt-Encounter in diesem Schritt.
  function onTownStep() {
    const cfg = townCfg();
    if (!cfg || !state || state.area !== cfg.area) return false;
    // Pause nach dem letzten Stadtkampf (zählt auf jedem Schritt in der Stadt, auch auf geschütztem Pflaster).
    if (townCooldown > 0) { townCooldown--; return false; }
    // Kein Überfall in Dialogen, Menüs, Läden, beim Gebietswechsel oder während eines Kampfes.
    if (townAmbushLock || dialogActive || modalOpen || warping || Battle.isActive() || uiMode !== 'world') return false;
    if (townGrace > 0) { townGrace--; return false; }
    if (!hasFighter() || !World.townEncounterAt(P.x, P.y)) return false;
    townSteps++;
    const roll = townSteps >= cfg.minSteps && Math.random() < cfg.chance;
    if (!roll && townSteps < cfg.maxSteps) return false;
    return beginTownAmbush(cfg);
  }
  function beginTownAmbush(cfg) {
    if (townAmbushLock || Battle.isActive()) return false;
    townAmbushLock = true; townSteps = 0;
    townCooldown = cfg.cooldownMin + Math.floor(Math.random() * (cfg.cooldownMax - cfg.cooldownMin + 1));
    const team = makeTownEncounterTeam(cfg);
    const line = cfg.intro[Math.floor(Math.random() * cfg.intro.length)];
    P.frame = 0; P.walkDist = 0; P.walkStart = 0;
    Promise.resolve(runTownAmbush(cfg, line, team)).catch((err) => { console.error('Stadt-Encounter:', err); townAmbushLock = false; });
    return true;
  }
  // Weicher Kampfstart: kurze Ankündigung als Dialog, danach der Kampf; nach Sieg oder Flucht steht der Spieler wieder
  // auf derselben Kachel (leaveBattle setzt P auf P.tx/P.ty). Bei einer Niederlage geht es wie gewohnt zur Quelle.
  async function runTownAmbush(cfg, line, team) {
    await dialog([line], { name: cfg.name });
    if (!state || state.area !== cfg.area || uiMode !== 'world' || modalOpen || Battle.isActive() || !hasFighter()) { townAmbushLock = false; return; }
    try {
      await Battle.start({ kind: 'wild', enemyTeam: team, biome: biomeForTown(cfg.area), zone: cfg.area, xpMult: cfg.xpMult, townAmbush: true });
    } finally { townAmbushLock = false; }
  }

  function setPlayerTile(x, y, dir) {
    P.x = x; P.y = y; P.tx = x; P.ty = y; P.px = x * 16; P.py = y * 16; P.dir = dir || P.dir || 'up'; P.frame = 0; P.moving = false; P.walkDist = 0; P.walkStart = 0;
    if (state) state.player = { x, y, dir: P.dir };
  }
  function enterWorld() {
    syncMainStage();
    World.setArea(World.hasArea(state.area) ? state.area : 'nebelhain');
    let areaId = World.areaId, pos = state.player;
    if (!pos || !World.inBounds(pos.x, pos.y) || World.blocked(pos.x, pos.y, state)) {
      const sp = World.townSpawn(D.TOWNS[state.lastTown] ? state.lastTown : 'nebelhain');
      areaId = sp.area; pos = sp; World.setArea(areaId);
    }
    state.area = areaId;
    setPlayerTile(pos.x, pos.y, pos.dir || 'up');
    closeDialogSilent(); closeModal();
    uiMode = 'world'; showScreen('world'); warping = false; grassSteps = 0; encCooldown = 2; dirStack.length = 0;
    resetTownEncounters();
    playMusic(musicTrackForArea(state.area));
    updateHud(); saveGame();
  }
  function pressDir(dir) { if (Battle.isActive()) return; if (dirStack[dirStack.length - 1] !== dir) { const i = dirStack.indexOf(dir); if (i >= 0) dirStack.splice(i, 1); dirStack.push(dir); } }
  function releaseDir(dir) { const i = dirStack.indexOf(dir); if (i >= 0) dirStack.splice(i, 1); }
  function inputDir() { return dirStack.length ? dirStack[dirStack.length - 1] : null; }

  function tryStep(dir) {
    P.dir = dir; if (state) state.player.dir = dir;
    const d = DIRS[dir], nx = P.x + d[0], ny = P.y + d[1];
    // Wegweiser-Minbosse sperren den Fortschritts-Ausgang ihrer Stadt: klare Meldung statt stummem Blockieren.
    const gateEx = World.exitAt(nx, ny), gateMb = gateEx ? forwardMiniboss(state.area, gateEx) : null;
    if (gateMb) { P.walkDist = 0; P.walkStart = 0; if (!dialogActive && !modalOpen) Promise.resolve(handleMinibossGate(gateMb)).catch((e) => console.error(e)); return false; }
    // Blockierter Schritt: Laufphase zurücksetzen, damit der nächste Schritt wieder bei Bild 0 beginnt.
    if (World.blocked(nx, ny, state)) { P.walkDist = 0; P.walkStart = 0; return false; }
    P.fromX = P.px; P.fromY = P.py; P.tx = nx; P.ty = ny; P.t0 = performance.now(); P.dur = runHeld ? 100 : 150; P.moving = true;
    P.walkStart = P.walkDist; // nahtlos weiterzählen, wenn direkt der nächste Schritt folgt
    return true;
  }
  function onStepComplete() {
    state.steps++;
    const ex = World.exitAt(P.x, P.y);
    if (ex) { startWarp(ex); return; }
    const tw = World.townAt(P.x, P.y);
    if (tw) {
      if (!state.visited[tw.id]) { state.visited[tw.id] = true; toast('Willkommen in ' + tw.name + '!'); }
      if (state.lastTown !== tw.id) { state.lastTown = tw.id; encCooldown = Math.max(encCooldown, 2); }
    }
    updateHud();
    if (onTownStep()) return;
    if (encCooldown > 0) { encCooldown--; grassSteps = 0; checkSight(); return; }
    const z = hasFighter() ? World.encounterAt(P.x, P.y, state) : null;
    if (!z) { grassSteps = 0; checkSight(); return; }
    grassSteps++;
    if (Math.random() < 0.12 || grassSteps >= 9) { grassSteps = 0; encCooldown = 3; startWild(z); return; }
    checkSight();
    if (state.steps % 12 === 0) saveGame();
  }
  // Gebietswechsel: kurze Schwarzblende, neues Gebiet laden, an der Gegenseite auftauchen
  async function startWarp(ex) {
    if (warping) return;
    warping = true; dirStack.length = 0; P.moving = false; P.frame = 0; P.walkDist = 0;
    const fade = $('fade'); if (fade) fade.classList.add('on');
    await wait(300);
    World.setArea(ex.area);
    state.area = ex.area;
    playMusic(musicTrackForArea(ex.area));
    setPlayerTile(ex.x, ex.y, ex.dir);
    grassSteps = 0; encCooldown = Math.max(encCooldown, 1);
    resetTownEncounters();
    updateHud(); saveGame();
    await wait(160);
    if (fade) fade.classList.remove('on');
    await wait(300);
    warping = false;
  }
  function startWild(zoneId) {
    if (Battle.isActive() || !hasFighter()) return;
    const zone = D.ZONES[zoneId]; if (!zone) return;
    const total = zone.encounters.reduce((s, e) => s + e.weight, 0); let r = Math.random() * total, pick = zone.encounters[zone.encounters.length - 1];
    for (const e of zone.encounters) { r -= e.weight; if (r <= 0) { pick = e; break; } }
    const lvlRange = (D.AREA_LEVELS && D.AREA_LEVELS[state.area]) || zone.levels;
    const lv = lvlRange[0] + Math.floor(Math.random() * (lvlRange[1] - lvlRange[0] + 1));
    if (!state.party[state.active] || state.party[state.active].hp <= 0) { const i = state.party.findIndex((m) => m.hp > 0); if (i >= 0) state.active = i; }
    dirStack.length = 0; // Während Alarmton und Blitz steht die Spielfigur still
    Battle.start({ kind: 'wild', enemyTeam: [{ species: pick.species, level: lv }], biome: zone.biome, zone: zoneId });
  }
  function worldLoop(ts) {
    requestAnimationFrame(worldLoop);
    if (!state) return;
    if (uiMode === 'world' && !dialogActive && !modalOpen && !warping) {
      if (P.moving) {
        const p = Math.min(1, (performance.now() - P.t0) / P.dur);
        P.px = P.fromX + (P.tx * 16 - P.fromX) * p; P.py = P.fromY + (P.ty * 16 - P.fromY) * p; P.frame = p < 0.5 ? 1 : 2;
        // Laufphase aus der zurückgelegten Strecke: jeder Schritt beginnt bei Bild 0 und läuft mit der Bewegung weiter.
        P.walkDist = P.walkStart + Math.abs(P.px - P.fromX) + Math.abs(P.py - P.fromY);
        if (p >= 1) {
          P.moving = false; P.x = P.tx; P.y = P.ty; P.px = P.x * 16; P.py = P.y * 16; P.frame = 0; P.walkDist = P.walkStart + 16;
          onStepComplete();
          if (uiMode === 'world' && !dialogActive && !modalOpen && !warping) { const d = inputDir(); if (d) tryStep(d); else P.walkDist = 0; }
        }
      } else {
        const d = inputDir(); if (d) tryStep(d); else { P.frame = 0; P.walkDist = 0; P.walkStart = 0; }
      }
    } else if (P.moving) {
      P.moving = false; P.x = P.tx; P.y = P.ty; P.px = P.x * 16; P.py = P.y * 16; P.frame = 0; P.walkDist = 0;
    }
    if (uiMode === 'world' && wctx) World.draw(wctx, ts, P, state);
  }

  function updateHud() {
    if (!state) return;
    $('hud-loc').textContent = World.locationName(P.x, P.y);
    $('hud-gold-val').textContent = state.gold + ' G';
    const souls = $('hud-souls'); if (souls) { const n = soulCount(); souls.textContent = 'Seelen ' + n + ' / 8'; souls.title = 'Seelen der Wegweiser (' + n + ' von 8)'; souls.classList.toggle('full', n >= 8); }
    const stage = D.MAIN[state.stage] || D.MAIN[0];
    $('hud-quest-title').textContent = stage.title;
    $('hud-quest-desc').textContent = mainQuestDesc();
    const party = $('hud-party'); party.innerHTML = '';
    state.party.forEach((m, i) => {
      const s = D.SPECIES[m.species], st = Battle.stats(m), p = Math.max(0, Math.min(1, m.hp / st.hp));
      const div = document.createElement('div'); div.className = 'mini' + (i === state.active ? ' active' : ''); div.title = s.name + ' · Lv ' + m.level + ' · ' + m.hp + '/' + st.hp;
      const col = p > 0.5 ? '#5de06a' : p > 0.25 ? '#ffd95e' : '#ff5d5d';
      div.innerHTML = '<img src="' + Art.speciesURL(m.species, 0) + '" alt="' + s.name + '"><div class="mini-info"><span class="mini-lv">Lv ' + m.level + '</span><div class="mini-hp"><i style="width:' + Math.round(p * 100) + '%;background:' + col + '"></i></div></div>';
      party.appendChild(div);
    });
  }

  /* ---------- Interaktion ---------- */
  function interact() {
    if (uiMode !== 'world' || dialogActive || modalOpen || P.moving || warping || Battle.isActive()) return;
    const d = DIRS[P.dir], fx = P.x + d[0], fy = P.y + d[1];
    const npc = World.npcAt(fx, fy); if (npc) { Promise.resolve(handleNpc(npc)).catch((e) => console.error(e)); return; }
    const sign = World.signAt(fx, fy); if (sign) { dialog([sign.text], { name: 'Schild' }); return; }
    if (World.areaId === 'graugrat' && !state.flags.nebelschleierOpen && World.GATE_TILES.some(([gx, gy]) => gx === fx && gy === fy)) { Promise.resolve(handleGate()).catch((e) => console.error(e)); return; }
    if (World.areaId === 'schloss_dach' && !state.flags.bossDefeated && World.TIAMAT_BLOCK.some(([tx, ty]) => tx === fx && ty === fy)) { Promise.resolve(handleBoss()).catch((e) => console.error(e)); return; }
    const dr = World.dragonInTown(World.areaId);
    if (dr && !state.flags[dr.flag] && dr.block.some(([dx, dy]) => dx === fx && dy === fy)) { Promise.resolve(handleDragon(dr.key)).catch((e) => console.error(e)); return; }
    const rare = World.rareAt ? World.rareAt(fx, fy) : null;
    if (rare && !state.flags[rare.flag]) { Promise.resolve(handleRare(rare)).catch((e) => console.error(e)); return; }
    if (World.areaId === 'nebelhain' && !state.flags.uginDefeated && fx === World.UGIN_POS.x && fy === World.UGIN_POS.y) { Promise.resolve(handleUgin()).catch((e) => console.error(e)); return; }
  }

  async function handleNpc(npc) {
    const def = npc.def;
    if (def.role === 'elder') return handleElder(npc);
    if (def.role === 'professor') return handleIlse(npc);
    if (def.role === 'healer') return handleHealer(npc);
    if (def.role === 'merchant') return openShop(def.town);
    if (def.role === 'guardian') return handleGuardian(npc);
    if (npc.role === 'miniboss' || def.role === 'miniboss') return handleMiniboss(npc);
    if (def.role === 'trainer') return handleTrainer(npc);
    if (def.role === 'quest') return handleQuest(npc);
    if (def.role === 'lore') return dialog(def.lines, { name: def.name });
  }

  async function handleElder(npc) {
    const def = npc.def;
    if (!state.flags.elderTalked) {
      await dialog(D.STORY.elderIntro, { name: def.name });
      state.flags.elderTalked = true; state.gold += 150; addItem('manaflasche', 3); syncMainStage(); saveGame(); updateHud();
      toast('+150 Gold · +3 Kleine Manaflaschen');
      await dialog(['Geh nach Norden. Wo die Gasse von Ravenshollow endet, singt der Kapellenchor – die erste Bestie. Dahinter liegt Pinecliff.', 'Acht Seelen braucht das Tor vor Schloss Duskcrown, und jede Bestie trägt eine. Halte deinen Drachen nah: Manaflaschen füllen seine Kraft im Kampf, und ab Level 10 kann er sich wandeln.'], { name: def.name });
      return;
    }
    let lines = (def.idle || []).slice();
    if (!state.flags.bossDefeated) {
      const missing = missingSouls();
      if (!missing.length && !state.flags.nebelschleierOpen) lines = ['Acht Seelen trägst du bei dir. Sie flüstern im Schlaf. Manchmal antwortest du.', 'Geh nach Greyfell. Am Nordtor wartet der Nebelschleier. Öffne ihn – und hoffe, dass er dich nicht auch öffnet.'];
      else if (state.flags.nebelschleierOpen) lines = ['Der Schleier ist gefallen. Steig durch Schloss Duskcrown hinauf zu Tiamat. Ruh dich vorher an der Nebelquelle aus – die Toten oben gönnen dir keine Pause.'];
      else { const mb = nextSoul(missing); lines = ['Es fehlen noch ' + missing.length + ' Seelen. Die nächste trägt ' + mb.name + ' in ' + mb.townName + ' (Lv ' + mb.level + ').', 'Die Bestien sind nicht dein Feind. Sie tragen nur, was übrig blieb, als die Nacht sie ansah.']; }
    } else lines = ['Die Nacht ist still geworden. Stille ist kein Frieden, Jäger. Frag nicht, was jetzt träumt.'];
    await dialog(lines, { name: def.name });
  }

  async function handleIlse(npc) {
    const def = npc.def;
    if (!state.flags.ilseTalked) {
      await dialog(D.STORY.ilseReveal, { name: def.name });
      state.flags.ilseTalked = true; state.gold += 100; addItem('grosse_manaflasche', 2); syncMainStage(); saveGame(); updateHud();
      toast('+100 Gold · +2 Große Manaflaschen');
      await dialog(['Nimm das für die Reise. Und wenn du den Gipfel betrittst, zähle die Runen. Odin zählt mit.'], { name: def.name });
      return;
    }
    let line = (def.idle || ['Schloss Duskcrown liegt im Norden von Greyfell.'])[0];
    { const missing = missingSouls();
      if (!state.flags.nebelschleierOpen) line = missing.length ? 'Es fehlen noch ' + missing.length + ' Seelen. Die nächste trägt ' + missing[0].name + ' in ' + missing[0].townName + '.' : 'Acht Seelen – das Tor wird nicht länger schweigen. Öffne den Schleier am Nordtor von Greyfell und nimm genug Tränke mit. Der Weg nach oben ist lang.';
      else if (!state.flags.bossDefeated) line = 'Tiamat wartet auf dem Dach von Schloss Duskcrown. Ihre fünf Köpfe sind verwundbar – ihr Hunger nicht. Viel Glück, Jäger. Du wirst es brauchen.'; }
    await dialog([line], { name: def.name });
  }

  async function handleHealer(npc) {
    const def = npc.def;
    await dialog([def.welcome], { name: def.name });
    const before = state.party.reduce((s, m) => s + m.hp, 0), maxBefore = state.party.reduce((s, m) => s + Battle.stats(m).hp, 0);
    healParty();
    saveGame(); updateHud();
    if (before < maxBefore) { toast('Dein Begleiter wurde vollständig geheilt!'); await dialog(['Die Quelle erfüllt deinen Begleiter mit neuer Kraft. Er ist wieder vollständig geheilt!'], { name: def.name }); }
    else await dialog(['Dein Begleiter ist bereits vollkommen gesund.'], { name: def.name });
  }

  // Blickfeld von Spähern auf Felsvorsprüngen: Wer die Sichtlinie kreuzt, wird sofort zum Kampf gefordert.
  const SIGHT_BLOCK = new Set(['TREE', 'SNOW_TREE', 'CLIFF', 'BUILDING', 'WATER', 'ICE', 'ROCK'].map((k) => NB.Art.T[k]));
  let sightLock = false;
  async function checkSight() {
    if (sightLock || !state || !hasFighter() || dialogActive || modalOpen || warping || Battle.isActive()) return;
    for (const npc of World.getNpcs()) {
      const def = npc.def;
      if (!def || def.role !== 'trainer' || !def.area || !def.sight || state.defeatedTrainers[npc.id]) continue;
      const d = DIRS[def.facing || 'down'], fx = d[0], fy = d[1];
      const dx = P.x - npc.x, dy = P.y - npc.y;
      const dist = dx * fx + dy * fy; // Entfernung in Blickrichtung
      if (dist < 1 || dist > def.sight) continue;
      if (dx * -fy + dy * fx !== 0) continue; // Spieler steht nicht auf der Blickachse
      let clear = true;
      for (let k = 1; k < dist; k++) {
        const tx = npc.x + fx * k, ty = npc.y + fy * k;
        if (SIGHT_BLOCK.has(World.tileAt(tx, ty)) || World.npcAt(tx, ty)) { clear = false; break; }
      }
      if (!clear) continue;
      sightLock = true;
      await handleTrainer(npc);
      sightLock = false;
      return;
    }
  }

  async function handleTrainer(npc) {
    const def = npc.def;
    if (!hasFighter()) { await dialog(['Ohne deinen Begleiter kann ich dich nicht herausfordern. Heil ihn erst an der Quelle, dann sehen wir weiter!'], { name: def.name }); return; }
    if (state.defeatedTrainers[npc.id]) { await dialog(def.after || ['Du hast mich schon besiegt!'], { name: def.name }); return; }
    await dialog(def.pre || ['Lass uns kämpfen!'], { name: def.name });
    await Battle.start({ kind: 'trainer', enemyTeam: def.team, trainerName: def.name, trainerId: npc.id, biome: def.biome || biomeForTown(def.town) });
  }

  async function handleGuardian(npc) {
    const def = npc.def;
    // 0.19.0: Frey, Runa und Sigrun sind keine Splitter-Hüter mehr, sondern normale NPCs mit kurzen Worten.
    await dialog(def.lines || (def.idle || ['Die Nacht ist lang. Geh weiter, Jäger.']), { name: def.name });
  }

  // Wegweiser-Miniboss: sperrt den Fortschritts-Ausgang seiner Stadt, bis er besiegt ist, und hebt dann das Level-Cap an.
  function forwardMiniboss(areaId, ex) {
    if (!ex) return null;
    const mb = (D.MINIBOSSES || []).find((b) => b.town === areaId && b.nextArea === ex.area);
    return mb && !state.flags[mb.flag] ? mb : null;
  }
  async function handleMinibossGate(mb) {
    if (state.flags[mb.flag]) return;
    await dialog(['Der Weg nach ' + mb.nextName + ' ist versperrt. Ein goldener Nebel wallt über die Straße.', 'Solange der Wegweiser-Boss ' + mb.name + ' (Lv ' + mb.level + ') in ' + mb.townName + ' steht, öffnet sich der Weg nicht. Besiege ihn zuerst – er steht auf dem Weg zum Ausgang.'], { name: 'Wegsperre' });
  }
  async function handleMiniboss(npc) {
    const id = npc.def && npc.def.id, mb = (D.MINIBOSSES || []).find((b) => b.id === id);
    if (!mb) return;
    if (state.flags[mb.flag]) { await dialog(mb.after || ['Der Weg ist frei.'], { name: mb.name }); return; }
    if (!hasFighter()) { await dialog(['Ohne deinen Begleiter kann ich dich nicht herausfordern. Heil ihn erst an der Nebelquelle, dann sehen wir weiter!'], { name: mb.name }); return; }
    await dialog(mb.intro || ['Beweise dich!'], { name: 'Wegweiser-Boss ' + mb.name });
    await Battle.start({ kind: 'miniboss', minibossId: mb.id, enemyTeam: [{ species: mb.species, level: mb.level, name: mb.name }], trainerName: mb.name, biome: mb.biome || ('mb_' + mb.town) });
  }

  async function handleQuest(npc) {
    const def = npc.def, q = D.QUESTS[def.quest]; if (!q) { await dialog(['Schöne Grüße.'], { name: def.name }); return; }
    const entry = state.quests[q.id];
    if (!entry) {
      const ans = await dialog(q.offer, { name: def.name, choices: [{ label: 'Annehmen', value: 'yes' }, { label: 'Später', value: 'no', ghost: true }] });
      if (ans === 'yes') {
        state.quests[q.id] = { state: 'active', progress: 0 }; saveGame(); updateHud();
        toast('Auftrag angenommen: ' + q.title + ' (0/' + q.count + ')', 3000);
        await dialog(['Danke! Viel Glück da draußen.'], { name: def.name });
      } else await dialog(['Komm wieder, wenn du Zeit hast.'], { name: def.name });
      return;
    }
    if (entry.state === 'done') { await dialog(q.done, { name: def.name }); return; }
    if (entry.progress < q.count) { await dialog([q.progress[0], 'Dein Fortschritt: ' + entry.progress + ' von ' + q.count + '.'], { name: def.name }); return; }
    await dialog(q.ready, { name: def.name });
    entry.state = 'done';
    const rw = q.reward || {}; let extra = '';
    if (rw.gold) state.gold += rw.gold;
    if (rw.items) for (const id of Object.keys(rw.items)) addItem(id, rw.items[id]);
    saveGame(); updateHud();
    toast('Auftrag erfüllt: ' + q.title + '!' + (rw.gold ? ' +' + rw.gold + ' Gold' : '') + (rw.items ? ' +Items' : ''), 3600);
  }

  async function handleGate() {
    const missing = missingSouls();
    if (missing.length) {
      await dialog(['Ein wallender Schleier aus Nebel versperrt das Nordtor von Greyfell. Acht Mulden leuchten schwach im Stein. Dahinter ragen die Türme von Schloss Duskcrown auf.',
        'Du trägst ' + (8 - missing.length) + ' von 8 Seelen. Es fehlen noch ' + missing.length + ': ' + missing.map((b) => b.name + ' in ' + b.townName).join(', ') + '.'], { name: 'Nebelschleier' });
      return;
    }
    await dialog(D.STORY.riftOpen, { name: 'Nebelschleier' });
    state.flags.nebelschleierOpen = true; syncMainStage(); saveGame(); updateHud();
    toast('Der Nebelschleier ist gefallen! Das Nordtor von Greyfell steht offen – Schloss Duskcrown erwartet dich.', 3600);
    encCooldown = 1;
  }

  async function handleBoss() {
    if (state.flags.bossDefeated) return;
    if (!state.flags.nebelschleierOpen) { await dialog(['Fünf gewaltige Schatten ragen aus dem Dachfirst. Der Nebel verwehrt dir den Blick.'], { name: 'Tiamat' }); return; }
    await dialog(D.STORY.bossIntro, { name: 'Tiamat' });
    // 0.8.0: Die Art „tiamat“ heißt im Glut-Weg „Weltenreißer“; der Endgegner behält seinen Namen Tiamat.
    await Battle.start({ kind: 'boss', boss: true, enemyTeam: [{ species: 'tiamat', level: 85, name: 'Tiamat' }], trainerName: 'Tiamat', biome: 'schloss' });
  }

  // Geheime Drachen: Der Regenbogendrache (Blackwater), der Rotdrache Erzunterweltler (Ashford) und der Sternstaub-Drache (Toadwick).
  async function handleDragon(key) {
    const dr = World.DRAGONS[key]; if (!dr || state.flags[dr.flag]) return;
    const intro = {
      regenbogen: ['Hinter dem Leuchtturm von Blackwater, wo die Klippe steil ins Meer fällt, schimmert die Luft wie ein Regenbogen nach dem Sturm.', 'Ein Drache mit Schuppen wie Nordlicht hebt den Kopf. Der Regenbogendrache hat dich längst gesehen – und er lächelt.'],
      rotdrache: ['Im Glutschlund südwestlich von Ashford, neben dem Lavastrom, steigen Funken auf, obwohl dort kein Feuer brennt.', 'Aus der Schlacke reißt sich der Rotdrache Erzunterweltler empor. Sein Atem lässt die Luft flirren.'],
      sternstaub: ['Im Leuchtenden Hain südlich der Myzelhalle von Toadwick tanzen glühende Sporen durch die Luft.', 'Zwischen den Riesenpilzen schwebt der Sternstaub-Drache. Jeder Flügelschlag regnet Licht.']
    }[key];
    if (!intro) return;
    const ans = await dialog(intro, { name: dr.name, choices: [{ label: 'Kämpfen', value: 'yes' }, { label: 'Zurückweichen', value: 'no', ghost: true }] });
    if (ans !== 'yes') { await dialog(['Du weichst zurück. Der Drache senkt den Kopf – noch ist er nicht bereit für dich.'], { name: dr.name }); return; }
    await dialog([dr.name + ' ist ein uralter Drache. Ohne einen starken Begleiter und viele Vorräte hast du keine Chance.'], { name: 'Warnung' });
    // 0.8.0: Der Gegner behält seinen Weltnamen (z. B. „Rotdrache Erzunterweltler“), auch wenn die Art im Glut-Weg anders heißt.
    await Battle.start({ kind: 'boss', boss: true, bossFlag: dr.flag, enemyTeam: [{ species: dr.species, level: dr.level, name: dr.name }], trainerName: dr.name, biome: biomeForTown(dr.town) });
  }

  // 0.26.0: Besondere Elie-Gegner (eigene Namen). Sie stehen ohne Schild auf der Oberwelt und werden im Gespräch angeboten.
  async function handleRare(rare) {
    if (!rare || state.flags[rare.flag]) return;
    if (!hasFighter()) { await dialog(['Ohne deinen Begleiter kann ich dich nicht herausfordern. Heil ihn erst an der Nebelquelle, dann sehen wir weiter!'], { name: rare.name }); return; }
    const ans = await dialog(rare.intro, { name: rare.name, choices: [{ label: 'Kämpfen', value: 'yes' }, { label: 'Zurückweichen', value: 'no', ghost: true }] });
    if (ans !== 'yes') { await dialog(['Du weichst zurück. ' + rare.name + ' lässt dich ziehen – noch.'], { name: rare.name }); return; }
    await Battle.start({ kind: 'rare', boss: true, bossFlag: rare.flag, rareKey: rare.key, enemyTeam: [{ species: rare.species, level: rare.level, name: rare.name }], trainerName: rare.name, biome: rare.biome || biomeForTown(state.lastTown || 'nebelhain') });
  }

  async function handleUgin() {
    if (state.flags.uginDefeated) return;
    const ans = await dialog([
      'Nordöstlich des Kathedralplatzes von Ravenshollow, zwischen uralten Bäumen, klafft ein Schacht im Boden, über den niemand in der Stadt spricht. Aus der Tiefe steigt ein fernes Donnern.',
      'Ein gewaltiger blauer Drache schiebt sich aus dem Dunkel. Ugin, das Auge des Sturms, ist uralt, hungrig – und jetzt hellwach.'
    ], { name: 'Verborgener Schacht', choices: [{ label: 'Kämpfen', value: 'yes' }, { label: 'Zurückweichen', value: 'no', ghost: true }] });
    if (ans !== 'yes') { await dialog(['Du weichst zurück. Aus dem Schacht dringt ein tiefes Grollen, dann wird es still.'], { name: 'Verborgener Schacht' }); return; }
    await dialog(['Ugin ist weit stärker als alles, was du bisher getroffen hast. Ohne einen starken Begleiter und viele Vorräte hast du keine Chance.'], { name: 'Warnung' });
    await Battle.start({ kind: 'boss', boss: true, bossFlag: 'uginDefeated', enemyTeam: [{ species: 'ugin', level: 90 }], trainerName: 'Ugin', biome: 'wiese' });
  }

  /* ---------- Laden ---------- */
  function openShop(townId) {
    if (uiMode !== 'world' || dialogActive || !D.SHOPS[townId]) return;
    shopTown = townId; openModalDom('shop'); renderShop(); focusFirstInModal();
  }
  function renderShop() {
    const shop = D.SHOPS[shopTown], tw = D.TOWNS[shopTown]; if (!shop) return;
    $('modal-title').textContent = shop.keeper + ' · ' + tw.name; $('modal-tabs').innerHTML = '';
    let h = '<p class="shop-greet">' + shop.greeting + '</p><div class="shop-grid"><div class="shop-sec"><h3>Items &amp; Manaflaschen</h3>';
    for (const id of shop.items) { const it = D.ITEMS[id], can = state.gold >= it.price; h += '<div class="shop-row"><img src="' + Art.itemURL(id) + '" alt=""><div class="shop-info"><b>' + it.name + '</b><span>' + it.desc + '</span></div><span class="price">' + it.price + ' G</span><button type="button" class="px-btn tiny" data-buy-item="' + id + '" ' + (can ? '' : 'disabled') + '>Kaufen</button></div>'; }
    h += '<p class="shop-note">Händler verkaufen nur Items und Manaflaschen. Manaflaschen füllen das Mana deines Begleiters im Kampf und im Beutel.</p></div></div>';
    const body = $('modal-body'); body.innerHTML = h; body.scrollTop = 0;
    body.querySelectorAll('[data-buy-item]').forEach((b) => b.addEventListener('click', () => buyItem(b.dataset.buyItem)));
    const foot = $('modal-foot'); foot.innerHTML = '';
    const gold = document.createElement('span'); gold.className = 'shop-gold'; gold.style.margin = '0'; gold.textContent = 'Dein Gold: ' + state.gold + ' G';
    const close = document.createElement('button'); close.type = 'button'; close.className = 'px-btn small'; close.textContent = 'Fertig'; close.addEventListener('click', closeModal);
    foot.append(gold, close);
    updateHud();
  }
  function buyItem(id) {
    const it = D.ITEMS[id]; if (!it || state.gold < it.price) { toast('Nicht genug Gold.'); return; }
    state.gold -= it.price; addItem(id, 1); saveGame(); renderShop(); toast(it.name + ' gekauft.');
  }

  /* ---------- Kampf-Ende ---------- */
  async function onBattleEnd(res) {
    if (!state) return;
    const opts = res.opts || {};
    if (res.outcome === 'ran') { updateHud(); saveGame(); return; }
    if (res.outcome === 'lose') {
      const lost = Math.floor(state.gold * 0.10); state.gold -= lost; healParty();
      const tid = state.lastTown || 'nebelhain', tw = D.TOWNS[tid], sp = World.townSpawn(tid);
      World.setArea(sp.area); state.area = sp.area;
      playMusic(musicTrackForArea(state.area));
      setPlayerTile(sp.x, sp.y, sp.dir); encCooldown = 3; grassSteps = 0; resetTownEncounters(); updateHud(); saveGame();
      await dialog(['Dein Begleiter ist erschöpft. Du wachst in ' + tw.name + ' an der Nebelquelle auf.', HEALERS[tid] + ' hat deinen Begleiter vollständig geheilt.' + (lost > 0 ? ' Du hast ' + lost + ' Gold verloren.' : '')], { name: tw.name });
      const foeDef = res.kind === 'trainer' ? D.NPCS[opts.trainerId] : res.kind === 'guardian' ? D.NPCS[opts.guardianId] : res.kind === 'miniboss' ? (D.MINIBOSSES || []).find((b) => b.id === opts.minibossId) : res.kind === 'rare' ? (World.RARES || {})[opts.rareKey] : null;
      if (foeDef && Array.isArray(foeDef.lose) && foeDef.lose.length) await dialog(foeDef.lose, { name: foeDef.name });
      return;
    }
    if (res.outcome === 'win') {
      if (res.kind === 'wild' && res.defeated && res.defeated.length) {
        const msgs = [];
        for (const qid of Object.keys(state.quests)) {
          const qs = state.quests[qid], q = D.QUESTS[qid]; if (!qs || qs.state !== 'active' || !q) continue;
          const add = res.defeated.filter((d) => d.wild && d.species === q.species).length; if (!add) continue;
          const before = qs.progress; qs.progress = Math.min(q.count, qs.progress + add);
          if (qs.progress !== before) msgs.push(q.title + ': ' + qs.progress + '/' + q.count + (qs.progress >= q.count ? ' – geschafft! Kehre zu ' + D.NPCS[q.giver].name + ' zurück.' : ''));
        }
        if (msgs.length) toast(msgs.join(' · '), 3800);
      }
      if (res.kind === 'trainer') {
        const def = D.NPCS[opts.trainerId];
        if (def && !state.defeatedTrainers[opts.trainerId]) {
          state.defeatedTrainers[opts.trainerId] = true; if (def.rewardGold) state.gold += def.rewardGold;
          updateHud(); saveGame(); toast('Sieg über ' + def.name + '! +' + def.rewardGold + ' Gold', 3200);
          await dialog(def.win || [], { name: def.name });
        }
        updateHud(); saveGame(); return;
      }
      if (res.kind === 'guardian') { updateHud(); saveGame(); return; }
      if (res.kind === 'miniboss') {
        const mb = (D.MINIBOSSES || []).find((b) => b.id === opts.minibossId);
        if (mb && !state.flags[mb.flag]) {
          state.flags[mb.flag] = true; if (mb.rewardGold) state.gold += mb.rewardGold;
          syncMainStage(); updateHud(); saveGame();
          const newCap = Battle.levelCap(), soulsNow = soulCount();
          toast('Seele erhalten (' + soulsNow + ' / 8)! ' + mb.name + ' besiegt, der Weg nach ' + mb.nextName + ' ist frei. Level-Cap: ' + (newCap >= Battle.MAX_LEVEL ? 'Lv 100 (Maximum)' : 'Lv ' + newCap) + '.' + (mb.rewardGold ? ' +' + mb.rewardGold + ' Gold' : ''), 4800);
          await dialog(mb.win || ['Der Weg ist frei!'], { name: 'Wegweiser-Boss ' + mb.name });
          if (soulsNow >= 8) toast('Alle acht Seelen sind beisammen! Der Nebelschleier am Nordtor von Greyfell kann sich öffnen.', 4200);
          updateHud(); saveGame();
        }
        return;
      }
      if (res.kind === 'rare') {
        const rare = (World.RARES || {})[opts.rareKey];
        if (rare) {
          if (rare.gold) state.gold += rare.gold;
          syncMainStage(); updateHud(); saveGame();
          toast(rare.name + ' ist besiegt! +' + rare.gold + ' Gold', 3600);
          await dialog(rare.win || ['Es ist vorbei.'], { name: rare.name });
          updateHud(); saveGame();
        }
        return;
      }
      if (res.kind === 'boss') {
        if (opts.bossFlag && opts.bossFlag.indexOf('dragon_') === 0) {
          const dr = World.DRAGONS[opts.bossFlag.slice(7)];
          if (dr) {
            state.gold += dr.gold; syncMainStage(); updateHud(); saveGame();
            toast(dr.name + ' ist besiegt! +' + dr.gold + ' Gold', 3600);
            await dialog([{ regenbogen: 'Der Regenbogendrache neigt sein Haupt und löst sich in tausend Farben auf. Zurück bleibt eine Schuppe, die wie Nordlicht schimmert.', rotdrache: 'Der Rotdrache sinkt zurück in die Schlacke. Die Glut im Glutschlund erlischt – und mit ihr sein Grollen.', sternstaub: 'Der Sternstaub-Drache wirbelt ein letztes Mal durch den Hain. Dann regnet er als feines Licht auf die Pilze herab.' }[dr.key], 'In deiner Tasche liegt sein alter Schatz: ' + dr.gold + ' Gold.'], { name: dr.name });
            updateHud(); saveGame(); return;
          }
        }
        if (opts.bossFlag === 'uginDefeated') {
          state.gold += 800;
          syncMainStage(); updateHud(); saveGame();
          toast('Ugin ist besiegt! +800 Gold', 3600);
          await dialog(['Ugin sinkt zurück in den Schacht. Ein letztes Donnern, dann Stille.', 'Die Stadt wird nie erfahren, was unter ihren Füßen lag. In deiner Tasche klimpert der alte Schatz des Drachen: 800 Gold.'], { name: 'Ugin' });
          updateHud(); saveGame(); return;
        }
        syncMainStage(); updateHud(); saveGame();
        await dialog(D.STORY.bossDefeat, { name: 'Tiamat' });
        showEnding(); return;
      }
      updateHud(); saveGame(); return;
    }
  }

  /* ---------- Abspann ---------- */
  function endingSlides() {
    const s = D.STORY;
    return [{ title: s.endingTitle, text: 'Die acht Seelen sind still. Zum ersten Mal.' }].concat(s.ending.map((t) => ({ title: '', text: t })), [{ title: 'Was bleibt', text: s.endingThanks }]);
  }
  function showEnding() { uiMode = 'ending'; endingIdx = 0; showScreen('ending'); playMusic('menu'); renderEnding(); }
  function renderEnding() {
    const slides = endingSlides(), s = slides[endingIdx];
    $('ending-step').textContent = 'Abspann · ' + (endingIdx + 1) + ' / ' + slides.length;
    $('ending-title').textContent = s.title || ''; $('ending-title').style.display = s.title ? '' : 'none';
    $('ending-text').textContent = s.text;
    $('ending-dots').innerHTML = slides.map((_, i) => '<i class="' + (i === endingIdx ? 'on' : '') + '"></i>').join('');
    $('ending-next').textContent = endingIdx >= slides.length - 1 ? 'Zurück in Lockley ▸' : 'Weiter ▸';
  }
  function endingNext() {
    const slides = endingSlides();
    if (endingIdx < slides.length - 1) { endingIdx++; renderEnding(); return; }
    state.flags.endingSeen = true; syncMainStage(); saveGame();
    uiMode = 'world'; showScreen('world'); setPlayerTile(P.x, P.y, P.dir); encCooldown = 3; grassSteps = 0; updateHud();
    playMusic(musicTrackForArea(state.area));
    toast('Lockley ist gerettet – dein Abenteuer geht weiter!', 3600);
  }

  /* ---------- Menü-Modal ---------- */
  const MENU_TABS = [['evolution', 'Evolution'], ['bag', 'Beutel'], ['quests', 'Aufträge'], ['map', 'Karte'], ['music', 'Musik'], ['debug', 'Debug']];
  // 0.9.0: Kachel-Übersicht. Jede Kachel öffnet ein Untermenü; „Zurück zum Menü“ führt wieder hierher.
  const MENU_TILES = [
    { id: 'evolution', label: 'Evolution', sub: 'Evolutionsbaum & Begleiter', accent: 'gold', icon: () => { const m = state && state.party && state.party[0]; return m ? '<img src="' + Art.speciesURL(m.species, 0) + '" alt="" draggable="false">' : ''; } },
    { id: 'bag', label: 'Beutel', sub: 'Items & Gold', accent: 'gold', icon: () => '<img src="' + Art.itemURL('heiltrank') + '" alt="" draggable="false">' },
    { id: 'quests', label: 'Aufträge', sub: 'Hauptquest & Aufgaben', accent: 'crimson', icon: () => '<img src="assets/images/ui/ic_quest.png" alt="" draggable="false">' },
    { id: 'map', label: 'Karte', sub: 'Weltkarte von Lockley', accent: 'teal', icon: () => '<img src="assets/images/ui/ic_map.png" alt="" draggable="false">' },
    { id: 'music', label: 'Musik', sub: 'Lautstärke & Stumm', accent: 'violet', icon: () => '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="9" y="1" width="2" height="9"/><rect x="11" y="3" width="3" height="2"/><rect x="4" y="9" width="6" height="2"/><rect x="4" y="11" width="2" height="3"/><rect x="6" y="10" width="2" height="3"/><rect x="8" y="9" width="2" height="3"/></svg>' },
    { id: 'credits', label: 'Credits', sub: 'Bild & Ton', accent: 'teal', icon: () => '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="2" width="12" height="12"/><rect x="4" y="4" width="8" height="2" class="tile-ico-cut"/><rect x="4" y="7" width="8" height="1" class="tile-ico-cut"/><rect x="4" y="9" width="6" height="1" class="tile-ico-cut"/><rect x="4" y="11" width="4" height="1" class="tile-ico-cut"/></svg>' },
    { id: 'debug', label: 'Debug', sub: 'Items & Level setzen', accent: 'crimson', icon: () => '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="6" y="1" width="4" height="2"/><rect x="7" y="3" width="2" height="2"/><rect x="4" y="5" width="8" height="8"/><rect x="5" y="13" width="2" height="2"/><rect x="9" y="13" width="2" height="2"/><rect x="1" y="6" width="2" height="2"/><rect x="13" y="6" width="2" height="2"/><rect x="1" y="10" width="2" height="2"/><rect x="13" y="10" width="2" height="2"/><rect x="7" y="6" width="2" height="2" class="tile-ico-cut"/></svg>' }
  ];
  function openMenu(tab) {
    if (uiMode !== 'world' || dialogActive || modalOpen || warping || Battle.isActive()) return;
    menuTab = tab || null; evoPick = null; openModalDom('menu'); renderMenu(); focusFirstInModal();
  }
  function menuTilesHTML() {
    return '<div class="menu-home-head"><h3 class="sec-title">Menü <span class="sec-note">Wähle einen Bereich</span></h3><p class="muted-text">Tippe auf eine Kachel, um das Untermenü zu öffnen. Mit „Zurück zum Menü“ kommst du wieder hierher.</p></div>' +
      '<div class="menu-tiles" role="list">' + MENU_TILES.map((t) =>
        '<button type="button" class="menu-tile accent-' + t.accent + '" role="listitem" data-menu-tile="' + t.id + '" aria-label="' + t.label + ' – ' + t.sub + '">' +
        '<span class="menu-tile-ico" aria-hidden="true">' + t.icon() + '</span>' +
        '<span class="menu-tile-text"><b class="menu-tile-label">' + t.label + '</b><span class="menu-tile-sub">' + t.sub + '</span></span>' +
        '<span class="menu-tile-arrow" aria-hidden="true">▸</span></button>').join('') + '</div>';
  }
  function renderMenu() {
    if (!modalOpen || menuKind !== 'menu' || !state) return;
    const isHome = !menuTab, isMap = menuTab === 'map';
    $('modal-title').textContent = isHome ? 'Geheimnis von Lockley · Menü' : isMap ? 'Weltkarte von Lockley' : menuTab === 'debug' ? 'Geheimnis von Lockley · Debug-Modus' : 'Geheimnis von Lockley · Menü';
    $('modal-card').className = 'modal-card' + (isMap ? ' map-mode' : '') + (isHome ? ' menu-home' : '');
    const tabs = $('modal-tabs'); tabs.innerHTML = '';
    if (!isHome) {
      const cur = MENU_TABS.find(([id]) => id === menuTab);
      const back = document.createElement('button'); back.type = 'button'; back.className = 'modal-back'; back.textContent = '◂ Zurück zum Menü'; back.setAttribute('aria-label', 'Zurück zur Kachel-Übersicht');
      back.addEventListener('click', () => {
        const from = menuTab; menuTab = null; evoPick = null; renderMenu();
        const tile = $('modal-body').querySelector('[data-menu-tile="' + from + '"]'); if (tile) tile.focus();
      });
      const curLabel = document.createElement('span'); curLabel.className = 'modal-current'; curLabel.textContent = cur ? cur[1] : '';
      tabs.append(back, curLabel);
    }
    const body = $('modal-body');
    body.innerHTML = isHome ? menuTilesHTML() : renderTab(menuTab); body.scrollTop = 0;
    startMenuAnim();
    if (isHome) {
      body.querySelectorAll('[data-menu-tile]').forEach((el) => el.addEventListener('click', () => {
        menuTab = el.dataset.menuTile; evoPick = null; renderMenu();
        const bk = $('modal-tabs').querySelector('.modal-back'); if (bk) bk.focus();
      }));
    }
    // Aktionen verdrahten
    body.querySelectorAll('[data-act]').forEach((el) => el.addEventListener('click', () => onMenuAction(el.dataset.act, el.dataset)));
    body.querySelectorAll('[data-evo-pick]').forEach((el) => el.addEventListener('click', () => {
      if (el.disabled) return;
      evoPick = { branch: el.dataset.evoBranch, stage: parseInt(el.dataset.evoStage, 10) };
      renderMenu();
      const nb = $('modal-body').querySelector('[data-evo-pick="1"][data-evo-branch="' + evoPick.branch + '"][data-evo-stage="' + evoPick.stage + '"]');
      if (nb) nb.focus();
    }));
    const evoBtn = $('evo-confirm'); if (evoBtn) evoBtn.addEventListener('click', onEvolveConfirm);
    const dl = $('debug-level');
    if (dl) dl.addEventListener('change', () => { debugLevelValue(); });
    if (menuTab === 'music') { wireMusicControls('menu'); updateMusicUI(); }
    if (isMap) { const mc = $('map-canvas'); if (mc) World.drawWorldMap(mc, state); }
    const foot = $('modal-foot'); foot.innerHTML = '';
    const toTitle = document.createElement('button'); toTitle.type = 'button'; toTitle.className = 'px-btn ghost small'; toTitle.textContent = 'Zum Titel'; toTitle.addEventListener('click', () => { saveGame(); closeModal(); showTitle(); });
    const close = document.createElement('button'); close.type = 'button'; close.className = 'px-btn small'; close.textContent = 'Schließen'; close.addEventListener('click', closeModal);
    const ver = document.createElement('span'); ver.className = 'menu-version'; ver.textContent = 'Version ' + (window.NB_VERSION_LABEL || (window.NB_VERSION ? 'v' + window.NB_VERSION : '?'));
    foot.append(ver, toTitle, close);
  }
  function onMenuAction(act, data) {
    if (act === 'useitem') { useFieldItem(data.item); }
    else if (act === 'debug-items') {
      for (const id of Object.keys(D.ITEMS)) state.items[id] = (state.items[id] || 0) + 10;
      saveGame(); updateHud(); renderMenu(); toast('Alle Items erhalten (je 10).', 2600);
      const b = $('modal-body').querySelector('[data-act="debug-items"]'); if (b) b.focus();
    }
    else if (act === 'debug-set-level') {
      const m = state.party[0]; if (!m) return;
      const level = debugLevelValue();
      m.level = level; m.xp = 0; m.moves = Battle.unlockedMoves(m.species, level);
      const st = Battle.stats(m); m.hp = st.hp; m.mana = st.mana; m.status = null;
      evoPick = null; saveGame(); updateHud(); renderMenu();
      toast(D.SPECIES[m.species].name + ' ist jetzt Level ' + level + '.', 2600);
    }
  }
  function useFieldItem(id) {
    const it = D.ITEMS[id]; if (!it || (it.kind !== 'heal' && it.kind !== 'mana') || itemCount(id) <= 0) return;
    const isMana = it.kind === 'mana';
    let best = -1, bestRatio = 2;
    state.party.forEach((m, i) => {
      const cur = isMana ? (m.mana || 0) : m.hp, max = isMana ? Battle.maxMana(m) : Battle.stats(m).hp;
      if (cur < max) { const ratio = cur / max; if (ratio < bestRatio) { bestRatio = ratio; best = i; } }
    });
    if (best < 0) { toast(isMana ? 'Dein Begleiter hat schon volles Mana.' : 'Dein Begleiter ist bereits gesund.'); return; }
    const m = state.party[best];
    const gain = isMana ? Math.min(it.value, Battle.maxMana(m) - (m.mana || 0)) : Math.min(it.value, Battle.stats(m).hp - m.hp);
    if (isMana) m.mana = (m.mana || 0) + gain; else m.hp += gain;
    addItem(id, -1); saveGame(); updateHud(); renderMenu();
    toast(D.SPECIES[m.species].name + ' +' + gain + ' ' + (isMana ? 'Mana' : 'Leben') + ' (' + it.name + ').', 2400);
  }
  function renderTab(tab) {
    if (tab === 'evolution') return evolutionHTML();
    if (tab === 'bag') return bagHTML();
    if (tab === 'quests') return questsHTML();
    if (tab === 'map') return mapHTML();
    if (tab === 'music') return musicHTML();
    if (tab === 'credits') return creditsHTML();
    if (tab === 'debug') return debugHTML();
    return '';
  }
  function creditsHTML() {
    return '<div class="credits-body">' + (NB.creditsHTML ? NB.creditsHTML() : '') + '</div>';
  }
  function musicHTML() {
    // Werte, Texte und aria-Zustände setzt updateMusicUI(), damit Titel- und Menü-Regler nie auseinanderlaufen.
    return '<h3 class="sec-title music-title">Musik <span class="sec-note">Hauptmenü, Städte, Routen &amp; Kämpfe</span></h3>' +
      '<p class="music-help">Mit dem Regler stellst du die Lautstärke der Musik ein. Mit „Stumm“ schaltest du die Musik ganz aus. Deine Einstellung bleibt gespeichert.</p>' +
      '<div class="music-panel" role="group" aria-label="Musikeinstellungen">' +
      '<div class="music-row"><label class="music-name" for="music-vol-menu">Lautstärke</label><input id="music-vol-menu" class="music-range" type="range" min="0" max="100" step="5" aria-label="Musiklautstärke"><span class="music-pct" id="music-pct-menu"></span></div>' +
      '<div class="music-row"><span class="music-name" id="music-mute-label">Stummschaltung</span><button type="button" id="music-mute-menu" class="px-btn small ghost music-mute" aria-pressed="false" aria-label="Musik stumm" aria-describedby="music-mute-label">Stumm</button></div>' +
      '</div>';
  }
  function debugLevelValue() {
    const sel = $('debug-level');
    debugLevel = Math.max(1, Math.min(Battle.MAX_LEVEL, parseInt((sel && sel.value) || debugLevel, 10) || debugLevel));
    return debugLevel;
  }
  function debugHTML() {
    const m = state.party[0], sp = m ? D.SPECIES[m.species] : null;
    let h = '<h3 class="sec-title">Items <span class="sec-note">Debug-Modus · Nur zum Testen · Änderungen werden gespeichert</span></h3>' +
      '<p class="debug-note">Hier bekommst du alle Items und kannst das Level deines Begleiters setzen, um Evolution und Attacken zu testen.</p>';
    h += '<div class="debug-bar"><button type="button" class="px-btn tiny" data-act="debug-items">Alle Items geben (+10)</button><span class="muted-text">Items im Spiel: ' + Object.keys(D.ITEMS).length + '</span></div>';
    h += '<div class="shop-sec">';
    Object.keys(D.ITEMS).forEach((id) => {
      const it = D.ITEMS[id];
      h += '<div class="shop-row"><img src="' + Art.itemURL(id) + '" alt=""><div class="shop-info"><b>' + it.name + '</b><span>' + it.desc + '</span></div><span class="item-count">×' + (state.items[id] || 0) + '</span></div>';
    });
    h += '</div>';
    if (m && sp) {
      h += '<h3 class="sec-title">Begleiter <span class="sec-note">' + sp.name + ' · Lv ' + m.level + ' · Mana ' + (m.mana || 0) + ' / ' + Battle.maxMana(m) + '</span></h3>' +
        '<div class="debug-bar"><label for="debug-level">Level:</label><select id="debug-level" class="debug-level">' + Array.from({ length: Battle.MAX_LEVEL }, (_, i) => i + 1).map((lv) => '<option value="' + lv + '"' + (lv === debugLevel ? ' selected' : '') + '>Lv ' + lv + '</option>').join('') + '</select><button type="button" class="px-btn tiny" data-act="debug-set-level">Level setzen</button><span class="muted-text">Setzt Level, Werte, Mana und Attacken neu.</span></div>';
      h += '<div class="stat-grid">' + D.STAT_KEYS.map((k) => '<div class="stat"><span>' + D.STAT_NAMES[k] + '</span><b>' + Battle.stats(m)[k] + '</b></div>').join('') + '</div>';
    }
    return h;
  }

  /* ---------- Evolutionsbaum (Menü-Tab „Evolution“) ---------- */
  function evoNodeState(branchId, stage) {
    const br = evoBranch(branchId); if (!br || br.coming) return 'locked-branch';
    const e = state.evolution || { path: null, stage: 0 };
    const m = state.party[0]; const lv = m ? m.level : 1;
    const samePath = e.path === branchId;
    if (samePath && stage <= e.stage) return 'current';
    if (e.path && !samePath) return 'locked-branch';
    if (stage !== e.stage + 1) return 'locked-stage';
    if (lv < D.EVOLUTION.unlockLevels[stage - 1]) return 'locked-level';
    return 'open';
  }
  function evolutionHTML() {
    const m = state.party[0];
    if (!m) return '<p class="muted-text">Kein Begleiter vorhanden.</p>';
    const e = evoStateOf(state.evolution);
    const sp = D.SPECIES[m.species], lv = m.level;
    const curBranch = evoBranch(e.path);
    const rowH = 90, nodeH = 76, W = 904, H = rowH * 4, colX = [208, 384, 560, 736], nodeW = 150;
    const startX = 156, startY = 180, topOfRow = (bi) => bi * rowH + 13, cyOfRow = (bi) => bi * rowH + 51;
    let nextInfo;
    if (e.stage >= 3) nextInfo = 'Höchste Stufe erreicht.';
    else {
      const ns = e.stage + 1, need = D.EVOLUTION.unlockLevels[ns - 1];
      const target = e.path ? evoBranch(e.path).species[ns - 1] : null;
      nextInfo = 'Nächste Stufe: Stufe ' + ns + (target ? ' · ' + D.SPECIES[target].name : '') + ' · frei ab Level ' + need + ' (du bist Level ' + lv + ')' + (lv < need ? ' – noch ' + (need - lv) + ' Level' : ' – freigeschaltet') + '.';
    }
    const lines = [];
    D.EVOLUTION.branches.forEach((br, bi) => {
      const cy = cyOfRow(bi), active = e.path === br.id;
      const cls = active ? 'on' : (e.path ? 'off' : 'base');
      lines.push('<path class="evo-line ' + cls + '" d="M' + startX + ' ' + startY + ' C ' + (startX + 30) + ' ' + startY + ', ' + (colX[0] - 30) + ' ' + cy + ', ' + colX[0] + ' ' + cy + '"/>');
      if (br.coming) return; // Platzhalter-Weg: keine Stufen und keine Verbindungslinien
      for (let s = 0; s < 2; s++) {
        const reached = active && e.stage >= s + 2;
        const lcls = reached ? 'on' : (active ? 'next' : (e.path ? 'off' : 'base'));
        lines.push('<line class="evo-line ' + lcls + '" x1="' + (colX[s] + nodeW) + '" y1="' + cy + '" x2="' + colX[s + 1] + '" y2="' + cy + '"/>');
      }
    });
    function nodeHTML(branchId, stage, left, top, isStarter) {
      const br = branchId ? evoBranch(branchId) : null;
      const speciesId = isStarter ? D.EVOLUTION.starter : br.species[stage - 1];
      const s = D.SPECIES[speciesId];
      const st = isStarter ? 'current' : evoNodeState(branchId, stage);
      const need = isStarter ? 0 : D.EVOLUTION.unlockLevels[stage - 1];
      const revealed = st === 'current';
      const clickable = !isStarter && st === 'open';
      const selected = clickable && evoPick && evoPick.branch === branchId && evoPick.stage === stage;
      let label;
      if (isStarter) label = 'Start · Lv ' + lv;
      else if (st === 'current') label = 'Stufe ' + stage + ' · erreicht';
      else if (st === 'open') label = 'Stufe ' + stage + ' · wählbar';
      else if (st === 'locked-level') label = 'Stufe ' + stage + ' · ab Level ' + need;
      else if (st === 'locked-branch') label = 'Stufe ' + stage + ' · ab Level ' + need + ' · gesperrt';
      else label = 'Stufe ' + stage + ' · ab Level ' + need;
      // Erreichte Stufen spielen im Menü ihre Ruheanimation (data-anim-species -> startMenuAnim), gesperrte bleiben als Silhouette stehen.
      const img = '<span class="evo-imgwrap"><img class="evo-img' + (revealed ? '' : ' silhouette') + '" src="' + Art.speciesURL(speciesId, 0) + '"' + (revealed ? ' data-anim-species="' + speciesId + '"' : '') + ' alt="" draggable="false"></span>';
      const inner = img + '<span class="evo-info"><b class="evo-name">' + s.name + '</b><span class="evo-sub">' + label + '</span></span>';
      const width = isStarter ? 150 : nodeW;
      if (isStarter) return '<div class="evo-node is-current is-starter" style="left:' + left + 'px;top:' + top + 'px;width:' + width + 'px" data-evo-starter="1" data-evo-species="' + speciesId + '" data-evo-state="current" aria-label="' + s.name + ' – Start">' + inner + '</div>';
      return '<button type="button" class="evo-node is-' + st + (selected ? ' is-selected' : '') + '" style="left:' + left + 'px;top:' + top + 'px;width:' + width + 'px"' + (clickable ? '' : ' disabled') + ' data-evo-pick="1" data-evo-branch="' + branchId + '" data-evo-stage="' + stage + '" data-evo-species="' + speciesId + '" data-evo-state="' + st + '" aria-pressed="' + (selected ? 'true' : 'false') + '" aria-label="' + s.name + ' – ' + label + '">' + inner + '</button>';
    }
    const pathText = e.path ? 'Zweig ' + curBranch.name + ' · Stufe ' + e.stage + ' / 3' : 'Noch kein Weg gewählt';
    const cap = Battle.levelCap(), nextMb = Battle.nextMiniboss();
    const capText = cap >= Battle.MAX_LEVEL ? 'Level-Cap: Lv 100 (Maximum) – alle Wegweiser-Minibosse sind besiegt. Dein Begleiter kann bis Level 100 aufsteigen.' : 'Level-Cap: Lv ' + cap + ' – besiege den Wegweiser-Boss ' + nextMb.name + ' (Lv ' + nextMb.level + ') in ' + nextMb.townName + ', um weiter aufzusteigen.';
    let h = '<div class="evolution-top"><div><h3 class="sec-title">Evolutionsbaum <span class="sec-note">' + pathText + '</span></h3>' +
      '<p class="evo-current"><img src="' + Art.speciesURL(m.species, 0) + '" data-anim-species="' + m.species + '" alt=""><span>Aktuell: <b>' + sp.name + '</b> · Lv ' + lv + ' · ' + D.TYPES[sp.type].name + ' · Mana ' + (m.mana == null ? Battle.maxMana(m) : m.mana) + ' / ' + Battle.maxMana(m) + '</span></p></div>' +
      '<div class="evo-next" id="evo-next">' + nextInfo + '</div></div>' +
      '<p class="evo-cap' + (lv >= cap ? ' at-cap' : '') + '">' + capText + '</p>';
    h += '<div class="evo-scroll"><div class="evo-tree" style="height:' + H + 'px">' +
      '<svg class="evo-lines" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' + lines.join('') + '</svg>';
    h += nodeHTML(null, 0, 6, startY - nodeH / 2, true);
    D.EVOLUTION.branches.forEach((br, bi) => {
      if (br.coming) {
        // 0.8.0: Die drei anderen Wege sind nur noch Platzhalter und nicht wählbar.
        h += '<div class="evo-branch-label is-coming" style="left:' + colX[0] + 'px;top:' + (bi * rowH - 2) + 'px"><b>' + br.name + '</b> <em>' + br.desc + '</em></div>';
        h += '<div class="evo-coming" style="left:' + colX[0] + 'px;top:' + topOfRow(bi) + 'px;width:' + (colX[2] + nodeW - colX[0]) + 'px;height:' + nodeH + 'px" data-evo-coming="' + br.id + '" role="note" aria-label="' + br.name + ' – Coming soon, gesperrt"><span class="evo-coming-tag">Coming soon</span><span class="evo-coming-sub">Dieser Weg ist noch nicht freigeschaltet.</span></div>';
        return;
      }
      h += '<div class="evo-branch-label' + (e.path === br.id ? ' on' : '') + '" style="left:' + colX[0] + 'px;top:' + (bi * rowH - 2) + 'px"><b>' + br.name + '</b> <em>' + br.desc + '</em></div>';
      for (let s = 1; s <= 3; s++) h += nodeHTML(br.id, s, colX[s - 1], topOfRow(bi), false);
    });
    h += '</div></div>';
    const pickBr = evoPick ? evoBranch(evoPick.branch) : null;
    if (pickBr && (pickBr.coming || !pickBr.species[evoPick.stage - 1])) evoPick = null; // Platzhalter-Weg nie auswählbar
    let pickText = 'Wähle eine freigeschaltete Stufe im Baum und drücke dann „Evolution“.';
    if (pickBr) {
      const target = D.SPECIES[pickBr.species[evoPick.stage - 1]];
      pickText = 'Ausgewählt: Stufe ' + evoPick.stage + ' · ' + target.name + ' (Zweig ' + pickBr.name + '). Mit „Evolution“ wird dieser Weg fest gewählt.';
    }
    h += '<div class="evo-actions"><div class="evo-pick" id="evo-pick-info">' + pickText + '</div><button type="button" id="evo-confirm" class="px-btn primary" ' + (pickBr ? '' : 'disabled') + '>Evolution</button></div>';
    if (e.path && e.stage < 3) h += '<p class="evo-note">Du folgst dem Weg „' + curBranch.name + '“. Die drei anderen Wege sind Platzhalter („Coming soon“) und nicht wählbar.</p>';
    else if (!e.path) h += '<p class="evo-note">Spielbar ist der Weg „Glut“: Glutwelpe → Brandschwinge → Schlackenfürst → Weltenreißer. Die drei anderen Wege sind Platzhalter („Coming soon“).</p>';
    return h;
  }
  // Evolutions-Übergang (0.7.0): Der bisherige Drache löst sich in seiner Evolutionsanimation in Licht auf,
  // dann erscheint die neue Stufe mit Blitz und Funkeln. Ohne Evolutionsbilder läuft der Übergang mit der Ruheanimation.
  let evolving = false;
  function playEvolveFx(fromId, toId) {
    return new Promise((resolve) => {
      const fx = $('evo-fx'), cv = $('evo-fx-canvas');
      if (!fx || !cv) { resolve(); return; }
      const ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false;
      const W = cv.width, H = cv.height, evoMs = Art.evolveMs(fromId), total = 1650, swapAt = evoMs ? Math.max(750, Math.min(1050, Math.round(evoMs * 0.93))) : 850;
      const t0 = performance.now();
      fx.classList.remove('hidden', 'out');
      try { if (NB.Cries && NB.Cries.playEvent) NB.Cries.playEvent('*', 'evolve'); } catch (e) { /* ohne Ton weiter */ }
      const drawMon = (id, anim, ms, elapsed, scale, alpha) => {
        const size = Math.round(W * 0.8 * scale);
        ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        Art.drawSpeciesAnim(ctx, id, anim, Art.animFrame(id, 'south', anim, elapsed), Math.round((W - size) / 2), Math.round((H - size) / 2), size, false);
        ctx.restore();
      };
      const draw = (now) => {
        const t = now - t0;
        ctx.clearRect(0, 0, W, H);
        // Aufsteigende Lichtfunken
        ctx.fillStyle = '#ffe27a';
        for (let i = 0; i < 26; i++) {
          const ph = ((t / 900) + i * 0.37) % 1, px = (W / 2) + Math.sin(i * 2.1 + t / 260) * (40 + (i % 5) * 26), py = H - 24 - ph * (H - 36);
          ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.85; ctx.fillStyle = i % 3 ? '#ffe27a' : '#9ff0ff'; ctx.fillRect(Math.round(px), Math.round(py), 4, 4);
        }
        ctx.globalAlpha = 1;
        if (t < swapAt) {
          drawMon(fromId, evoMs ? 'evolve' : 'idle', evoMs || swapAt, t, 0.86 + 0.2 * Math.min(1, t / swapAt), 1 - 0.55 * Math.max(0, (t - swapAt + 200) / 200));
        } else {
          const t2 = t - swapAt, k = Math.min(1, t2 / 260);
          drawMon(toId, 'idle', 0, t2, 0.8 + 0.28 * (1 - Math.pow(1 - k, 2)), 1);
          if (t2 < 280) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,245,200,' + (0.75 * (1 - t2 / 280)).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over'; }
        }
        if (t < total) requestAnimationFrame(draw);
        else {
          fx.classList.add('out');
          setTimeout(() => { fx.classList.add('hidden'); fx.classList.remove('out'); ctx.clearRect(0, 0, W, H); resolve(); }, 240);
        }
      };
      requestAnimationFrame(draw);
    });
  }
  async function onEvolveConfirm() {
    if (!evoPick || !state || evolving) return;
    const br = evoBranch(evoPick.branch), stage = evoPick.stage, m = state.party[0];
    if (!br || br.coming || !m) return;
    if (evoNodeState(br.id, stage) !== 'open') { toast('Diese Stufe ist nicht freigeschaltet.'); return; }
    const target = br.species[stage - 1], sp = D.SPECIES[target]; if (!sp) return;
    const oldName = D.SPECIES[m.species].name, fromId = m.species;
    evolving = true; stopMenuAnim();
    try { await playEvolveFx(fromId, target); } catch (e) { /* der Übergang darf die Evolution nicht verhindern */ }
    evolving = false;
    if (!state || state.party[0] !== m) return;
    state.evolution = { path: br.id, stage };
    m.species = target; m.moves = Battle.unlockedMoves(target, m.level);
    const st = Battle.stats(m); m.hp = st.hp; m.mana = st.mana; m.status = null;
    evoPick = null; saveGame(); updateHud(); renderMenu();
    toast(oldName + ' hat sich zu ' + sp.name + ' entwickelt!', 3200);
  }
  function bagHTML() {
    const ids = Object.keys(state.items).filter((id) => state.items[id] > 0 && D.ITEMS[id]);
    let h = '<h3 class="sec-title">Beutel <span class="sec-note">' + state.gold + ' Gold</span></h3>';
    if (!ids.length) return h + '<p class="muted-text">Dein Beutel ist leer. Händler in den Städten verkaufen Tränke, Manaflaschen und mehr.</p>';
    ids.forEach((id) => {
      const it = D.ITEMS[id]; const field = it.kind === 'heal' || it.kind === 'mana';
      h += '<div class="item-row"><img src="' + Art.itemURL(id) + '" alt=""><div class="item-info"><b>' + it.name + '</b><span>' + it.desc + '</span></div><span class="item-count">×' + state.items[id] + '</span>' + (field ? '<button type="button" class="px-btn tiny" data-act="useitem" data-item="' + id + '">Benutzen</button>' : '<span class="pill">Nur im Kampf</span>') + '</div>';
    });
    h += '<p class="muted-text">Heiltränke und Manaflaschen wirken hier auf deinen Begleiter. Im Kampf kosten Items einen Zug.</p>';
    return h;
  }
  function questsHTML() {
    const stage = D.MAIN[state.stage] || D.MAIN[0];
    const soulChips = '<span class="sp soul-count">Seelen: ' + soulCount() + ' / 8</span>' + (D.MINIBOSSES || []).map((mb) => '<span class="sp' + (state.flags[mb.flag] ? '' : ' locked') + '">' + (state.flags[mb.flag] ? '✓ ' : '· ') + mb.name + '</span>').join('');
    let h = '<div class="quest-card main"><div class="q-kicker">Hauptquest · ' + (state.stage + 1) + ' / ' + D.MAIN.length + '</div><b>' + stage.title + '</b><p>' + mainQuestDesc() + '</p><div class="splitter-row soul-row">' + soulChips + '</div></div>';
    h += '<h3 class="sec-title">Aufträge in Lockley <span class="sec-note">' + Object.keys(state.quests).length + ' / ' + Object.keys(D.QUESTS).length + ' angenommen</span></h3>';
    for (const qid of Object.keys(D.QUESTS)) {
      const q = D.QUESTS[qid], giver = D.NPCS[q.giver], tw = D.TOWNS[q.town], e = state.quests[qid];
      if (!e) h += '<div class="quest-card locked"><div class="q-kicker">Auftrag · ' + giver.name + ' in ' + tw.name + '</div><b>' + q.title + '</b><span>Noch nicht angenommen. Sprich ' + giver.name + ' an.</span></div>';
      else if (e.state === 'done') h += '<div class="quest-card done"><div class="q-kicker">Erledigt ✓</div><b>' + q.title + '</b><span>' + giver.name + ' · ' + tw.name + ' – Belohnung erhalten.</span></div>';
      else {
        const ready = e.progress >= q.count;
        h += '<div class="quest-card active' + (ready ? ' ready' : '') + '"><div class="q-kicker">Auftrag · ' + giver.name + ' in ' + tw.name + '</div><b>' + q.title + '</b><p>' + q.desc + '</p><div class="bar quest"><i style="width:' + Math.min(100, Math.round(e.progress / q.count * 100)) + '%"></i></div><span>' + e.progress + ' / ' + q.count + (ready ? ' · Bereit zur Abgabe bei ' + giver.name + '!' : ' besiegt') + '</span></div>';
      }
    }
    return h;
  }
  const WM_ICON = {
    town: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1 11 5H10v6H7V8H5v3H2V5H1z"/></svg>',
    route: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M1 2l5 4-5 4 2-4zM5.5 2l5 4-5 4 2-4z"/></svg>',
    castle: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M1 11V4h2V2h2v2h2V2h2v2h2v7H8V8H4v3z"/></svg>'
  };
  function mapHTML() {
    const meta = World.wmMeta(state);
    const here = meta.areas.find((a) => a.id === meta.current) || meta.areas[0];
    const meL = ((here.x + P.px / 16 + 0.5) / meta.W * 100).toFixed(2), meT = ((here.y + P.py / 16 + 0.5) / meta.H * 100).toFixed(2);
    const box = 'left:' + (here.x / meta.W * 100).toFixed(3) + '%;top:' + (here.y / meta.H * 100).toFixed(3) + '%;width:' + (here.w / meta.W * 100).toFixed(3) + '%;height:' + (here.h / meta.H * 100).toFixed(3) + '%';
    let h = '<div class="worldmap-layout"><div class="worldmap-stage"><div class="worldmap-fit">';
    h += '<div class="worldmap-frame" style="aspect-ratio:' + meta.W + ' / ' + meta.H + '">';
    h += '<canvas id="map-canvas" class="wm-canvas" width="' + (meta.W * meta.S) + '" height="' + (meta.H * meta.S) + '" aria-label="Weltkarte von Lockley mit deinem Standort"></canvas>';
    h += '<div class="wm-overlay" aria-hidden="true"><div class="wm-area" style="' + box + '"></div>';
    meta.areas.forEach((a) => {
      // Routen tragen ihr Schild in der Mitte ihres Streifens, Städte und das Schloss am unteren Rand – so überlagern sich die Schilder nicht.
      const lx = ((a.x + a.w / 2) / meta.W * 100).toFixed(2), ly = ((a.kind === 'route' ? a.y + a.h / 2 : a.y + a.h) / meta.H * 100).toFixed(2);
      h += '<div class="wm-label wm-' + a.kind + (a.id === meta.current ? ' is-current' : '') + '" style="left:clamp(4.5em, ' + lx + '%, calc(100% - 4.5em));top:clamp(1.3em, ' + ly + '%, calc(100% - 1.3em))"><i class="wm-ico">' + WM_ICON[a.kind] + '</i><b>' + a.name + '</b></div>';
    });
    // Wegweiser-Minibosse als gut lesbare Schilder über der Karte (Name, Level, nach Sieg „besiegt“)
    meta.areas.forEach((a) => {
      if (!a.miniboss) return;
      const mb = a.miniboss;
      const lx = ((a.x + mb.pos[0] + 0.5) / meta.W * 100).toFixed(2);
      const ty = a.y + (mb.pos[1] > 12 ? mb.pos[1] - 4.4 : mb.pos[1] + 4.2);
      const ly = (ty / meta.H * 100).toFixed(2);
      h += '<div class="wm-boss-tag' + (mb.defeated ? ' done' : '') + '" style="left:clamp(5.6em, ' + lx + '%, calc(100% - 5.6em));top:clamp(1.8em, ' + ly + '%, calc(100% - 1.8em))" title="Wegweiser-Boss ' + mb.name + ' · Lv ' + mb.level + (mb.defeated ? ' · besiegt' : '') + '"><em>Wegweiser-Boss</em><b>' + (mb.defeated ? '✓ ' + mb.name + ' besiegt' : mb.name + ' · Lv ' + mb.level) + '</b></div>';
    });
    h += '<div class="wm-me" style="left:' + meL + '%;top:' + meT + '%"><i class="wm-ping"></i><i class="wm-ping p2"></i><i class="wm-dot"></i><span class="wm-tag">Du</span></div></div>';
    h += '</div></div>';
    h += '<div class="wm-legend" aria-label="Legende">' +
      '<span><i class="lg-me"></i>Du</span>' +
      '<span><i class="lg-exit"></i>Ausgang</span>' +
      '<span><i class="lg-spring"></i>Nebelquelle</span>' +
      (state.flags.uginDefeated ? '<span><i class="lg-ugin"></i>Ugin</span>' : '') +
      '<span><i class="lg-castle"></i>Schloss &amp; Tiamat</span>' +
      '<span><i class="lg-gate"></i>Nebelschleier</span>' +
      '<span><i class="lg-boss"></i>Wegweiser-Boss</span></div>';
    h += '</div><aside class="worldmap-side">';
    h += '<div class="wm-here"><div class="q-kicker">Dein Standort</div><div class="wm-here-name">' + here.name + '</div><div class="wm-here-kind">' + here.kindLabel + ' · ' + here.sub + '</div><div class="wm-here-exits">' + (World.exitsText ? World.exitsText() : '') + '</div></div>';
    h += '<h4 class="wm-h">Lockley <span>' + meta.areas.length + ' Gebiete</span></h4><ul class="wm-list">';
    meta.areas.forEach((a) => {
      const cur = a.id === meta.current;
      h += '<li class="' + (cur ? 'is-current' : '') + '"><i class="wm-biome" style="background:' + a.biomeColor + '"></i><div><b>' + a.name + '</b><span>' + a.kindLabel + ' · ' + a.sub + '</span>' + (a.miniboss ? '<span class="wm-boss' + (a.miniboss.defeated ? ' done' : '') + '">Wegweiser-Boss: ' + a.miniboss.name + ' · Lv ' + a.miniboss.level + (a.miniboss.defeated ? ' · besiegt ✓' : ' · offen') + '</span>' : '') + '</div>' + (cur ? '<em>Du</em>' : '') + '</li>';
    });
    h += '</ul></aside></div>';
    return h;
  }
  /* ---------- Vollbild-Modus ---------- */
  function fsOn() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function fsSupported() {
    const el = document.documentElement; if (!el) return false;
    const canReq = !!(el.requestFullscreen || el.webkitRequestFullscreen);
    const blocked = document.fullscreenEnabled === false || document.webkitFullscreenEnabled === false;
    return canReq && !blocked;
  }
  function toggleFullscreen() {
    if (!fsSupported()) return;
    try {
      if (fsOn()) { const ex = document.exitFullscreen || document.webkitExitFullscreen; if (ex) { const p = ex.call(document); if (p && p.catch) p.catch(() => {}); } }
      else {
        const el = document.documentElement;
        let p;
        if (el.requestFullscreen) p = el.requestFullscreen({ navigationUI: 'hide' }); else p = el.webkitRequestFullscreen();
        if (p && p.catch) p.catch(() => { try { const p2 = el.requestFullscreen ? el.requestFullscreen() : el.webkitRequestFullscreen(); if (p2 && p2.catch) p2.catch(() => {}); } catch (e2) { /* egal */ } });
      }
    } catch (e) { /* Browser ohne Vollbild */ }
  }
  function syncFullscreenUi() {
    const on = fsOn();
    document.querySelectorAll('[data-fullscreen]').forEach((b) => {
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      const lbl = b.querySelector('.fs-label'); if (lbl) lbl.textContent = on ? 'Vollbild beenden' : 'Vollbild';
      if (b.id === 'btn-fs') b.setAttribute('aria-label', on ? 'Vollbild beenden' : 'Vollbild');
      b.title = on ? 'Vollbild beenden (F)' : 'Vollbild (F)';
    });
    document.body.classList.toggle('is-fullscreen', on);
  }
  function initFullscreen() {
    const ok = fsSupported();
    document.querySelectorAll('[data-fullscreen]').forEach((b) => { if (!ok) { b.hidden = true; return; } b.addEventListener('click', toggleFullscreen); });
    ['fullscreenchange', 'webkitfullscreenchange'].forEach((ev) => document.addEventListener(ev, () => { syncFullscreenUi(); requestAnimationFrame(() => window.dispatchEvent(new Event('resize'))); }));
    syncFullscreenUi();
  }

  /* ---------- Eingabe ---------- */
  const KEYMAP = { ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down', ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right' };
  function onKeyDown(e) {
    if (e.key === 'Shift') runHeld = true;
    if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey) { if (fsSupported()) { e.preventDefault(); toggleFullscreen(); } return; }
    if (modalOpen) {
      if (e.key === 'Escape') { e.preventDefault(); closeModal(); return; }
      if (e.key === 'Tab') { trapFocus(e); return; }
      return;
    }
    if (uiMode === 'battle') return; // Der Kampf hat einen eigenen Tastenlistener
    if (dialogActive) {
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'e' || e.key === 'E') {
        if (e.repeat) { e.preventDefault(); return; }
        const ae = document.activeElement;
        if (ae && ae.tagName === 'BUTTON' && $('dialog-choices').contains(ae)) return;
        e.preventDefault(); advanceDialog();
      }
      return;
    }
    if (uiMode === 'credits') {
      if (e.key === 'Escape') { e.preventDefault(); leaveCreditsScreen(); }
      return;
    }
    if (uiMode === 'world') {
      if (e.repeat) { if (KEYMAP[e.key] || e.key === ' ' || e.key === 'Enter') e.preventDefault(); return; }
      const dir = KEYMAP[e.key];
      if (dir) { e.preventDefault(); pressDir(dir); return; }
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'e' || e.key === 'E') { e.preventDefault(); interact(); return; }
      if (e.key === 'Escape' || e.key === 'q' || e.key === 'Q') { e.preventDefault(); openMenu(); return; }
      if (e.key === 'm' || e.key === 'M') { e.preventDefault(); openMenu('map'); return; }
    } else if (uiMode === 'intro') {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) nextIntro(); }
    } else if (uiMode === 'ending') {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'e' || e.key === 'E') { e.preventDefault(); if (!e.repeat) endingNext(); }
    }
  }
  function onKeyUp(e) {
    if (e.key === 'Shift') runHeld = false;
    const dir = KEYMAP[e.key]; if (dir) releaseDir(dir);
  }
  function bindTouch() {
    const releaseBtn = (btn) => { btn.classList.remove('held'); releaseDir(btn.dataset.dir); };
    document.querySelectorAll('.dp').forEach((btn) => {
      const dir = btn.dataset.dir;
      const down = (e) => { e.preventDefault(); try { btn.setPointerCapture(e.pointerId); } catch (err) { /* egal */ } btn.classList.add('held'); pressDir(dir); };
      const up = (e) => { e.preventDefault(); releaseBtn(btn); };
      btn.addEventListener('pointerdown', down);
      btn.addEventListener('pointerup', up); btn.addEventListener('pointercancel', up); btn.addEventListener('lostpointercapture', up);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    });
    $('touch-a').addEventListener('click', () => {
      if (uiMode === 'battle' || modalOpen) return;
      if (dialogActive) { advanceDialog(); return; }
      if (uiMode === 'world') interact(); else if (uiMode === 'ending') endingNext(); else if (uiMode === 'intro') nextIntro();
    });
    $('touch-b').addEventListener('click', () => { if (uiMode === 'world' && !dialogActive && !modalOpen) openMenu(); });
    // Sicherheitsnetz: Richtung immer loslassen, wenn der Finger irgendwo hochgeht (z. B. wenn das Steuerkreuz waehrend eines Dialogs ausgeblendet wird)
    const releaseHeld = () => document.querySelectorAll('.dp.held').forEach(releaseBtn);
    window.addEventListener('pointerup', releaseHeld);
    window.addEventListener('pointercancel', releaseHeld);
    window.addEventListener('blur', releaseHeld);
  }
  function bindEvents() {
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', () => { dirStack.length = 0; runHeld = false; });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { dirStack.length = 0; if (state && uiMode === 'world') saveGame(); } });
    window.addEventListener('beforeunload', () => { if (state && state.flags.heroChosen && uiMode !== 'battle') saveGame(); });
    $('btn-new').addEventListener('click', () => {
      if (hasSave()) openConfirm('Neues Abenteuer', 'Ein Spielstand ist vorhanden. Wenn du neu beginnst, wird er überschrieben.', 'Neu beginnen', () => startNewGame(), 'Abbrechen');
      else startNewGame();
    });
    $('btn-continue').addEventListener('click', () => { if (loadGame()) enterWorld(); });
    $('btn-credits').addEventListener('click', showCreditsScreen);
    $('btn-credits-back').addEventListener('click', leaveCreditsScreen);
    initFullscreen();
    wireMusicControls('title');
    $('btn-intro-next').addEventListener('click', () => nextIntro());
    $('btn-intro-skip').addEventListener('click', () => showCharacterSelect());
    $('btn-char-next').addEventListener('click', () => chooseCharacterNext());
    $('starter-drache').addEventListener('click', () => { starterPick = 'drache'; updateStarterUI(); });
    $('starter-drache').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); starterPick = 'drache'; updateStarterUI(); } });
    $('btn-starter-choose').addEventListener('click', () => chooseStarter());
    $('ending-next').addEventListener('click', () => endingNext());
    $('btn-menu').addEventListener('click', () => openMenu());
    $('btn-map').addEventListener('click', () => openMenu('map'));
    $('dialog-box').addEventListener('click', () => advanceDialog());
    $('modal-layer').addEventListener('click', (e) => { if (e.target === $('modal-layer')) closeModal(); });
    bindTouch();
  }

  /* ---------- Kampf-Schnittstelle ---------- */
  NB.Game = {
    get state() { return state; },
    makeMonster, save: saveGame, load: loadGame,
    // Gemeinsamer Audio-Kontext für die Monsterschreie (js/cries.js); folgt Lautstärke und Stumm-Schaltung der Musik.
    sound: { ctx: ensureAudioCtx, out: () => musicGain, encounter: playEncounterSting },
    enterBattle() {
      uiMode = 'battle'; dirStack.length = 0; closeDialogSilent(); closeModal(); showScreen('battle');
      playMusic('battle', true);
    },
    leaveBattle() {
      uiMode = 'world'; showScreen('world'); P.moving = false; P.x = P.tx; P.y = P.ty; P.px = P.x * 16; P.py = P.y * 16; P.frame = 0; P.walkDist = 0; P.walkStart = 0;
      sightLock = false; encCooldown = 3; grassSteps = 0; updateHud();
      if (state) playMusic(musicTrackForArea(state.area));
    },
    onBattleEnd: onBattleEnd,
    // Für Prüfzwecke: Zustand und Zusammensetzung der Ravenshollow-Zufalls-Encounter.
    townEncounter: {
      info: () => ({ area: state && state.area, grace: townGrace, cooldown: townCooldown, steps: townSteps, lock: townAmbushLock, cfg: townCfg() }),
      team: () => makeTownEncounterTeam(townCfg())
    }
  };

  /* ---------- Start ---------- */
  function init() {
    World.build();
    worldCanvas = $('world-canvas'); wctx = worldCanvas.getContext('2d'); wctx.imageSmoothingEnabled = false;
    const drawBg = (id, kind) => { const c = $(id); if (!c) return; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(Art.backdrop(kind), 0, 0, c.width, c.height); };
    drawBg('title-canvas', 'title'); drawBg('intro-canvas', 'title'); drawBg('character-canvas', 'title'); drawBg('starter-canvas', 'title'); drawBg('ending-canvas', 'ending');
    bindEvents();
    requestAnimationFrame(worldLoop);
    loadMusicSettings(); updateMusicUI();
    showTitle();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
