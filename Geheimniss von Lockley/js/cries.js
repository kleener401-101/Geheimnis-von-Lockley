/* Geheimnis von Lockley – Monsterschreie: echte Tier- und Monsteraufnahmen (CC0, lokal in assets/audio/cries),
   über die Web Audio API zu mächtigen, gruseligen Rufen geschichtet: Tiefbass-Grollen, Verzerrer, Filter, Hall und
   Tonhöhenverläufe. Jede Art hat einen eigenen Bauplan (CRY). Fällt eine Datei aus, bleibt der Ruf still und der Kampf läuft weiter. */
(function () {
  'use strict';
  const NB = (window.NB = window.NB || {});
  const Cries = (NB.Cries = {});
  const BASE = 'assets/audio/cries/';

  /* ===== BAUPLÄNE JE ART =====
     lay: [Datei, Start (s), Tempo, Lautstärke, Länge (s), Zusatz]
       Zusatz: s = Startpunkt in der Datei (s) · re = Endtempo (Tonhöhenbogen) · lp/hp = Tief-/Hochpass (Hz)
               dr = Verzerrung (0..1) · am = [Hz, Tiefe] Flatter-LFO · pan = -1..1 · att/fo = Ein-/Ausblenden (s)
     fx: drive = Verzerrung der Summe · lp = Tiefpass der Summe · rev/revLen = Hall · sub = [Hz, Pegel, Dauer] Tiefbass-Grollen
         gain = Ausgangsverstärkung */
  const CRY = {
    /* Eule: hohler Nachtschrei mit fernem Kreischen */
    eule: { fx: { rev: 0.36, revLen: 1.6, lp: 3400, drive: 0.12, gain: 1.05 }, lay: [
      ['ghost.ogg', 0, 1.28, 0.82, 1.5, { s: 0.15, hp: 180, lp: 2200, att: 0.09, fo: 0.45 }],
      ['owl-screech.ogg', 0.28, 0.82, 0.3, 0.55, { lp: 4400 }],
      ['bird.ogg', 0.55, 0.62, 0.24, 0.7, { s: 0.1 }]
    ] },
    /* Ninetails: flinke Fuchsrufe mit Feuerknacken */
    ninetails: { fx: { rev: 0.12, revLen: 1.0, drive: 0.22, lp: 5400, gain: 1.2 }, lay: [
      ['bark1.ogg', 0, 0.92, 0.85, 0.5],
      ['bark2.ogg', 0.22, 1.06, 0.7, 0.5],
      ['fireball.ogg', 0.04, 1.25, 0.36, 0.9, { s: 0.1, lp: 3000 }]
    ] },
    /* Giftspinne: tiefes Zirpen, Insektenschwirren und ätzendes Fauchen */
    giftspinne: { fx: { rev: 0.14, revLen: 1.2, drive: 0.32, lp: 5200, gain: 1.05 }, lay: [
      ['spider-chitter.ogg', 0, 0.92, 0.95, 1.75, { s: 0.05, am: [17, 0.2] }],
      ['insect-buzz.ogg', 0.15, 1.18, 0.3, 1.45, { s: 0.2, hp: 300 }],
      ['bug-hiss.ogg', 0.45, 0.9, 0.4, 0.45]
    ] },
    /* Wald Bär: kehliges Brüllen mit Grollen im Bauch */
    waldbaer: { fx: { rev: 0.18, revLen: 1.5, drive: 0.44, lp: 2800, gain: 1.05, sub: [46, 0.24, 1.25] }, lay: [
      ['bear-growl1.ogg', 0, 0.86, 0.95, 1.25],
      ['bear-growl2.ogg', 0.25, 0.74, 0.72, 1.3],
      ['growl7.ogg', 0.1, 0.58, 0.52, 1.6, { am: [26, 0.25] }]
    ] },
    /* Werwolf: langes, schauriges Heulen mit Knurren */
    werwolf: { fx: { rev: 0.34, revLen: 1.9, drive: 0.32, lp: 4200, gain: 1.0, sub: [50, 0.2, 1.45] }, lay: [
      ['long-howl.ogg', 0, 0.82, 0.92, 2.2, { s: 0.5, lp: 3200, att: 0.06 }],
      ['wolf-howl.ogg', 0.15, 0.86, 0.5, 1.9, { s: 0.3, lp: 3600 }],
      ['snarl2.ogg', 1.05, 0.62, 0.46, 1.2, { s: 1.1, lp: 2600 }]
    ] },
    /* Reaper: Todeswimmern aus dem Jenseits */
    reaper: { fx: { rev: 0.42, revLen: 2.0, drive: 0.3, lp: 3000, gain: 1.05 }, lay: [
      ['ghostmoan3.wav', 0, 0.8, 0.85, 2.1, { s: 0.2, lp: 1800, att: 0.12 }],
      ['death-growl.ogg', 0.06, 0.76, 0.78, 0.8],
      ['curse.ogg', 0.9, 0.72, 0.46, 1.3, { s: 0.2, lp: 2200 }]
    ] },
    /* Seeschlange: gurgelndes Tiefenbrüllen */
    seeschlange: { fx: { rev: 0.24, revLen: 1.6, drive: 0.38, lp: 2400, gain: 1.05, sub: [48, 0.32, 1.35] }, lay: [
      ['sea-serpent1.ogg', 0, 0.82, 0.92, 1.05],
      ['summon.ogg', 0.15, 0.85, 0.72, 1.5, { s: 0.1, lp: 1800 }],
      ['frog.ogg', 0.3, 0.52, 0.48, 1.25, { lp: 1100 }]
    ] },
    /* Zerberus: zwei kehlige Stimmen, die sich überlagern, mit Feuerfauchen */
    zerberus: { fx: { rev: 0.16, revLen: 1.3, drive: 0.52, lp: 3800, gain: 1.05, sub: [52, 0.3, 1.15] }, lay: [
      ['growl3.ogg', 0, 0.64, 0.92, 1.15],
      ['growl6.ogg', 0.16, 0.55, 0.86, 1.25, { pan: 0.25 }],
      ['fireball.ogg', 0.08, 0.72, 0.42, 1.1, { s: 0.1 }],
      ['ogre3.wav', 0.55, 0.6, 0.52, 0.8]
    ] },
    /* Uchchaihshravas: heller, mächtiger Ruf mit sakralem Nachhall */
    uchchaihshravas: { fx: { rev: 0.32, revLen: 1.9, drive: 0.26, lp: 5400, gain: 1.05 }, lay: [
      ['divine-call.mp3', 0, 0.88, 0.95, 1.5, { lp: 4200 }],
      ['growl11.ogg', 0.1, 0.72, 0.48, 1.2, { s: 0.1, lp: 3000 }],
      ['buff.ogg', 0.5, 1.1, 0.42, 1.2, { s: 0.1 }]
    ] },
    /* Archangel: leuchtender Chorruf mit machtvoller Stimme */
    archangel: { fx: { rev: 0.4, revLen: 2.1, drive: 0.18, lp: 5600, gain: 1.05 }, lay: [
      ['hollow-call.ogg', 0, 0.8, 0.8, 0.65],
      ['buff.ogg', 0.1, 1.05, 0.56, 1.5, { s: 0.05 }],
      ['ghostmoan5.wav', 0.25, 1.22, 0.46, 1.4, { lp: 3000, att: 0.08 }],
      ['boss-roar.ogg', 0.35, 0.96, 0.42, 1.3, { s: 0.5, lp: 3600 }]
    ] },
    /* Odin: Donnergott – Peitschenknall, Donnerrollen und tiefes Brüllen */
    odin: { fx: { rev: 0.3, revLen: 2.0, drive: 0.5, lp: 4200, gain: 0.96, sub: [44, 0.36, 1.5] }, lay: [
      ['thunder-clap.ogg', 0, 0.72, 0.88, 1.25],
      ['thunder-roll.ogg', 0.05, 0.68, 0.55, 1.4, { am: [19, 0.3] }],
      ['lightning.ogg', 0.1, 0.9, 0.55, 1.7, { s: 0.1 }],
      ['boss-roar.ogg', 0.3, 0.6, 0.66, 1.8, { s: 0.4, lp: 2600, am: [24, 0.22] }]
    ] },
    /* Ugin: uralter Sturm-Drache */
    ugin: { fx: { rev: 0.34, revLen: 2.1, drive: 0.52, lp: 4400, gain: 0.94, sub: [40, 0.42, 1.8] }, lay: [
      ['low-rumble2.ogg', 0, 0.86, 0.95, 2.2, { lp: 2400 }],
      ['boss-roar.ogg', 0.2, 0.66, 0.72, 2.0, { s: 0.3, am: [24, 0.24] }],
      ['thunder-clap.ogg', 1.1, 0.62, 0.4, 1.1],
      ['lightning.ogg', 0.5, 0.8, 0.4, 1.4, { s: 0.2 }]
    ] },
    /* Tiamat: fünf Köpfe – tiefes Grollen, Drachengebrüll und kreischende Stimmen */
    tiamat: { fx: { rev: 0.36, revLen: 2.2, drive: 0.58, lp: 4600, gain: 0.98, sub: [38, 0.46, 2.15] }, lay: [
      ['deep-rumble1.ogg', 0, 0.84, 1.0, 2.3, { lp: 2200 }],
      ['dragon-roar.ogg', 0.12, 0.62, 0.92, 2.3, { s: 0.2, am: [22, 0.26] }],
      ['boss-roar.ogg', 0.45, 0.55, 0.72, 2.0, { s: 0.5, am: [18, 0.2] }],
      ['snarl4.ogg', 0.9, 1.0, 0.34, 1.2, { s: 0.5, lp: 3000, pan: 0.25 }],
      ['snarl5.ogg', 1.2, 0.82, 0.3, 1.2, { s: 1.4, lp: 3400, pan: -0.3 }]
    ] },
    /* Skelettdrache: rasselndes Knurren mit Knochenklappern */
    skelettdrache: { fx: { rev: 0.26, revLen: 1.9, drive: 0.46, lp: 3600, gain: 1.05, sub: [48, 0.3, 1.6] }, lay: [
      ['bone-dragon.ogg', 0, 0.82, 0.86, 1.2],
      ['snarl1.ogg', 0.2, 0.52, 0.86, 1.9, { s: 1.4, lp: 2800, am: [23, 0.22] }],
      ['insect-buzz.ogg', 0.5, 0.7, 0.3, 1.4, { s: 0.3, hp: 1200 }],
      ['ogre8.wav', 1.3, 0.5, 0.56, 1.0]
    ] },
    /* Regenbogendrache: leuchtendes, machtvolles Drachenbrüllen */
    regenbogen: { fx: { rev: 0.34, revLen: 2.1, drive: 0.34, lp: 5400, gain: 1.05, sub: [44, 0.32, 1.6] }, lay: [
      ['dragon-roar.ogg', 0, 0.88, 0.92, 2.0, { s: 0.05 }],
      ['boss-roar.ogg', 0.4, 0.94, 0.52, 1.8, { s: 0.5, lp: 4400 }],
      ['buff.ogg', 0.2, 0.95, 0.42, 1.6, { s: 0.1 }],
      ['ghostmoan5.wav', 1.0, 1.1, 0.32, 1.1, { lp: 3600 }]
    ] },
    /* Rotdrache Erzunterweltler: Magma bricht auf, dann ein röchelndes Inferno */
    rotdrache: { fx: { rev: 0.32, revLen: 2.1, drive: 0.62, lp: 4000, gain: 1.0, sub: [40, 0.44, 1.9] }, lay: [
      ['explosion-distant.ogg', 0, 0.8, 0.72, 1.7, { s: 0.1, lp: 1800 }],
      ['dragon-roar.ogg', 0.1, 0.6, 1.0, 2.3, { s: 0.1, am: [20, 0.26] }],
      ['fireball.ogg', 0.35, 0.68, 0.62, 1.5, { s: 0.05 }],
      ['ogre1.wav', 0.9, 0.55, 0.52, 1.2],
      ['cannon.ogg', 1.4, 0.7, 0.46, 0.9, { s: 0.2, lp: 1400 }]
    ] },
    /* Sternstaub-Drache: gläserner, schwebender Ruf voller Glitzer */
    sternstaub: { fx: { rev: 0.38, revLen: 2.1, drive: 0.28, lp: 5800, gain: 1.05 }, lay: [
      ['star-growl.ogg', 0, 0.9, 0.92, 1.25],
      ['dragon-roar.ogg', 0.35, 1.0, 0.62, 1.7, { s: 0.6, lp: 3600 }],
      ['ice.ogg', 0.1, 1.15, 0.46, 1.4, { s: 0.1, hp: 400 }],
      ['ghost.ogg', 0.8, 1.25, 0.42, 1.3, { s: 0.2, lp: 5000 }]
    ] },
    /* Sir Fluffy: freches Fauchen und Kreischen */
    sirfluffy: { fx: { rev: 0.08, revLen: 0.9, drive: 0.2, lp: 6400, gain: 1.25 }, lay: [
      ['squeak.ogg', 0, 1.15, 0.72, 0.7],
      ['growl3.ogg', 0.18, 1.38, 0.58, 0.55],
      ['bat-wings.ogg', 0.3, 1.5, 0.22, 0.5]
    ] },
    /* Ghost of Nature: flüsternder Blätterrausch mit hohlem Stöhnen */
    ghostofnature: { fx: { rev: 0.42, revLen: 2.1, drive: 0.18, lp: 3200, gain: 0.94 }, lay: [
      ['ghost.ogg', 0, 0.86, 0.92, 1.9, { s: 0.1, lp: 2400 }],
      ['wind-spell.ogg', 0.2, 0.72, 0.58, 1.6, { s: 0.1 }],
      ['burble1.ogg', 0.5, 0.7, 0.42, 1.1, { s: 0.1 }]
    ] },
    /* Jester: irres Kichern, das den Verstand kratzt */
    jester: { fx: { rev: 0.32, revLen: 1.7, drive: 0.26, lp: 5200, gain: 1.15 }, lay: [
      ['goblin-laugh.ogg', 0, 1.05, 0.92, 1.9, { lp: 4200 }],
      ['squeak.ogg', 0.3, 0.82, 0.52, 0.8, { pan: -0.2 }],
      ['debuff.ogg', 0.8, 1.15, 0.32, 1.0, { s: 0.1 }]
    ] },
    /* Chimäre: Löwenbrüllen, Ziegenbocksmeckern und Schlangenzischen */
    chimare: { fx: { rev: 0.2, revLen: 1.5, drive: 0.5, lp: 4200, gain: 1.05, sub: [48, 0.27, 1.3] }, lay: [
      ['beast-low.ogg', 0, 0.9, 0.92, 0.9],
      ['boss-roar.ogg', 0.35, 0.8, 0.68, 1.6, { s: 0.7, am: [26, 0.22] }],
      ['fireball.ogg', 0.1, 0.82, 0.56, 1.4, { s: 0.1 }],
      ['growl10.ogg', 0.7, 0.6, 0.52, 1.2],
      ['bug-hiss.ogg', 1.25, 0.55, 0.28, 0.6]
    ] },
    /* Der Troll: grollendes Brummen und Felsgeröll */
    troll: { fx: { rev: 0.18, revLen: 1.5, drive: 0.46, lp: 2400, gain: 1.05, sub: [46, 0.32, 1.45] }, lay: [
      ['ogre6.wav', 0, 0.68, 0.92, 1.5],
      ['ogre8.wav', 0.35, 0.6, 0.82, 1.5, { pan: 0.2 }],
      ['troll-growl.ogg', 0.1, 0.6, 0.62, 1.3],
      ['rock-smash.ogg', 0.8, 0.85, 0.42, 1.3, { s: 0.1, lp: 1800 }]
    ] },
    /* Kingless Knight: klirrende Rüstung und ein hohles, metallisches Knurren */
    kinglessknight: { fx: { rev: 0.32, revLen: 1.9, drive: 0.46, lp: 3200, gain: 1.05, sub: [44, 0.26, 1.25] }, lay: [
      ['armor-hit.ogg', 0, 0.55, 0.5, 0.7],
      ['snarl4.ogg', 0.05, 0.58, 0.86, 1.7, { s: 1.2, lp: 2600, am: [21, 0.24] }],
      ['heavy-thud.ogg', 0.35, 0.55, 0.72, 0.9, { pan: -0.2 }],
      ['metal-impact.ogg', 0.8, 0.45, 0.46, 0.7, { pan: 0.25 }],
      ['snarl5.ogg', 0.9, 0.5, 0.62, 1.2, { s: 2.2, lp: 2400 }]
    ] },
    /* Vampir Lord: dunkles Dröhnen und ein kalter, langsamer Ruf */
    vampir: { fx: { rev: 0.4, revLen: 2.1, drive: 0.26, lp: 3600, gain: 1.05, sub: [42, 0.28, 1.85] }, lay: [
      ['dark-drone.ogg', 0, 0.9, 0.95, 2.1, { lp: 2200 }],
      ['ghostmoan4.wav', 0.2, 0.95, 0.62, 1.8, { s: 0.3, lp: 2400 }],
      ['squeak.ogg', 0.5, 0.52, 0.32, 0.55]
    ] },
    /* Königin der Toten: schriller Banseiten-Schrei über eisigem Stöhnen */
    koenigin: { fx: { rev: 0.44, revLen: 2.1, drive: 0.32, lp: 4800, gain: 1.05 }, lay: [
      ['banshee-shriek.ogg', 0, 0.92, 0.86, 0.95],
      ['ghostmoan1.wav', 0.15, 0.85, 0.82, 2.2, { lp: 3000, att: 0.08 }],
      ['curse.ogg', 0.8, 0.7, 0.56, 1.4, { s: 0.2 }],
      ['shriek1.ogg', 1.3, 0.8, 0.36, 1.0]
    ] },
    /* ===== 0.7.0: Eigene Schreie für die Starter-Drachen und die fünf Evolutionsstufen (Freesound CC0, Dateien fs-*.ogg) ===== */
    /* Starter Drache: kleiner, heller Baby-Drachenruf mit kurzem Funkeln */
    drache: { fx: { rev: 0.16, revLen: 1.2, drive: 0.18, lp: 5200, gain: 1.1 }, lay: [
      ['fs-drache-roar.ogg', 0, 1.32, 0.9, 0.95, { s: 0.05, hp: 220, lp: 5200, re: 1.12, fo: 0.3 }],
      ['fs-drache-growl-short.ogg', 0.16, 1.45, 0.55, 0.7, { s: 0.02, hp: 300, att: 0.04 }],
      ['fs-twinkle.ogg', 0.3, 1.5, 0.16, 0.6, { lp: 6000 }]
    ] },
    /* Starter Drache 2. Entwicklung: dunklerer, kräftigerer Drachenruf */
    starter2: { fx: { rev: 0.2, revLen: 1.4, drive: 0.3, lp: 4200, gain: 1.08, sub: [50, 0.18, 0.9] }, lay: [
      ['fs-drache-growl-intimidating.ogg', 0, 1.02, 0.9, 1.35, { s: 0.1, lp: 4400, fo: 0.4 }],
      ['fs-drache-roar-slow.ogg', 0.22, 0.92, 0.62, 1.5, { s: 0.05, lp: 3600, att: 0.08 }],
      ['fs-beast-growl1.ogg', 0.5, 0.78, 0.34, 1.0, { s: 0.1, lp: 2600 }]
    ] },
    /* Sturmdrache: schneller Ruf mit elektrischem Knacken */
    sturmdrache: { fx: { rev: 0.14, revLen: 1.1, drive: 0.34, lp: 5600, gain: 1.06 }, lay: [
      ['fs-beast-growl9.ogg', 0, 1.25, 0.85, 0.95, { s: 0.05, hp: 200, lp: 5200, re: 1.3 }],
      ['fs-electric-combo.ogg', 0.05, 1.1, 0.55, 1.0, { s: 0.0, hp: 400 }],
      ['fs-short-circuit.ogg', 0.3, 1.3, 0.34, 0.8, { s: 0.1, hp: 500 }],
      ['fs-beast-growl8.ogg', 0.42, 1.18, 0.42, 0.7, { s: 0.1, lp: 4200 }]
    ] },
    /* Gewitterdrache: mächtiges Drachenbrüllen über rollendem Donner */
    gewitterdrache: { fx: { rev: 0.26, revLen: 1.8, drive: 0.34, lp: 4200, gain: 1.06, sub: [44, 0.28, 1.5] }, lay: [
      ['fs-dragon-roar1.ogg', 0, 0.86, 0.85, 1.8, { s: 0.2, lp: 4200, att: 0.06, fo: 0.5 }],
      ['fs-thunder5.ogg', 0.05, 0.9, 0.5, 1.7, { s: 0.2, lp: 3600, att: 0.02, fo: 0.6 }],
      ['fs-dragon-roar-frasbr.ogg', 0.5, 0.82, 0.42, 1.5, { s: 0.4, lp: 3200 }]
    ] },
    /* Knochendrache: rasselnde Knochen, hohles Ächzen und ein kalter Geisterhauch */
    knochendrache: { fx: { rev: 0.32, revLen: 1.8, drive: 0.24, lp: 4800, gain: 1.04 }, lay: [
      ['fs-rattling-bones.ogg', 0, 0.95, 0.85, 1.2, { s: 0.1, hp: 250, lp: 5200 }],
      ['fs-skeleton-gasp.ogg', 0.1, 0.92, 0.8, 1.3, { s: 0.05, lp: 4200 }],
      ['fs-beast-growl8.ogg', 0.3, 1.15, 0.45, 0.85, { s: 0.1, lp: 3600, re: 0.9 }],
      ['fs-rattling-bones.ogg', 0.75, 1.2, 0.5, 0.7, { s: 1.2, hp: 350 }]
    ] },
    /* Todesdrache: todbringendes Ausatmen, dunkles Grollen und ein Fluch-Streicher */
    todesdrache: { fx: { rev: 0.36, revLen: 2.0, drive: 0.4, lp: 3200, gain: 1.06, sub: [40, 0.3, 1.6] }, lay: [
      ['fs-drache-dying-breath.ogg', 0, 0.8, 0.88, 1.7, { s: 0.2, lp: 3200, att: 0.08, fo: 0.5 }],
      ['fs-drache-growl-ominous.ogg', 0.25, 0.72, 0.62, 1.7, { s: 0.4, lp: 2600 }],
      ['fs-dark-stinger.ogg', 0.85, 0.9, 0.42, 1.0, { s: 0.05, lp: 4200 }]
    ] },
    /* Auroradrache: schimmernder, heller Gesang mit Glocken und funkelndem Licht */
    auroradrache: { fx: { rev: 0.36, revLen: 2.2, drive: 0.1, lp: 7200, gain: 1.02 }, lay: [
      ['fs-drache-sing.ogg', 0, 1.0, 0.8, 1.9, { s: 0.1, lp: 7000, att: 0.1, fo: 0.6 }],
      ['fs-holy-light.ogg', 0.15, 1.0, 0.5, 2.2, { s: 0.2, lp: 6000, att: 0.25, fo: 0.8 }],
      ['fs-shine-chime.ogg', 0.55, 1.0, 0.42, 1.4, { s: 0.1 }],
      ['fs-beast-growl9.ogg', 0.3, 1.55, 0.24, 0.8, { s: 0.05, hp: 400, lp: 5200 }]
    ] },

    /* ===== 0.7.0: Aktions-Klänge je Art =====
       Werden über Cries.playEvent(art, 'atk' | 'phys' | 'magic' | 'hit' | 'faint') gespielt; '*#evolve' ist der gemeinsame Evolutionseffekt.
       atk = normaler Angriff (Biss/Klaue/Feuer), phys = Spezialangriff physisch, magic = Spezialangriff magisch. */
    'drache#atk': { fx: { drive: 0.2, lp: 6000, gain: 1.15 }, lay: [
      ['fs-jaw-snap.ogg', 0, 1.05, 0.95, 0.42, { hp: 250 }],
      ['fs-drache-growl-short.ogg', 0.02, 1.4, 0.4, 0.35, { s: 0, hp: 400, fo: 0.2 }]
    ] },
    'drache#phys': { fx: { drive: 0.28, lp: 5200, gain: 1.12 }, lay: [
      ['fs-swipe-whoosh.ogg', 0, 1.15, 0.6, 0.3, { hp: 300, att: 0.02 }],
      ['fs-claw-rip.ogg', 0.1, 1.25, 0.82, 0.75, { s: 0.15, hp: 200, lp: 5200 }],
      ['fs-jaw-snap.ogg', 0.22, 1.0, 0.7, 0.4, { s: 0.02, hp: 250 }]
    ] },
    'drache#magic': { fx: { rev: 0.16, revLen: 1.0, drive: 0.12, lp: 6400, gain: 1.1 }, lay: [
      ['fs-magic-spell.ogg', 0, 1.05, 0.6, 1.1, { hp: 250, lp: 6400 }],
      ['fs-fire-whoosh.ogg', 0.12, 1.35, 0.62, 0.8, { hp: 200, lp: 5200 }],
      ['fs-magic-blast.ogg', 0.2, 1.35, 0.5, 0.95, { s: 0.3, hp: 300 }]
    ] },
    'drache#hit': { fx: { drive: 0.25, lp: 4800, gain: 1.2 }, lay: [
      ['fs-hit5.ogg', 0, 1.12, 0.95, 0.3, { hp: 120 }],
      ['fs-drache-growl-short.ogg', 0.04, 1.5, 0.5, 0.35, { s: 0, hp: 350, re: 1.2, fo: 0.2 }]
    ] },
    'drache#faint': { fx: { rev: 0.14, revLen: 1.1, drive: 0.16, lp: 4200, gain: 1.08 }, lay: [
      ['fs-drache-growl-tired.ogg', 0, 1.2, 0.85, 1.1, { s: 0.05, lp: 4200, re: 0.8, fo: 0.45 }],
      ['fs-hit6.ogg', 0.55, 0.72, 0.72, 0.5, { lp: 1400 }],
      ['fs-drache-growl-tired.ogg', 0.7, 0.85, 0.45, 0.9, { s: 0.3, lp: 2600, re: 0.7 }]
    ] },
    'starter2#atk': { fx: { drive: 0.26, lp: 5600, gain: 1.15 }, lay: [
      ['fs-jaw-snap.ogg', 0, 0.88, 0.9, 0.45, { hp: 150 }],
      ['fs-claw-rip.ogg', 0.08, 1.1, 0.78, 0.7, { s: 0.25, hp: 200, lp: 5200 }],
      ['fs-beast-growl1.ogg', 0, 0.95, 0.42, 0.8, { s: 0.1, lp: 4200 }]
    ] },
    'starter2#phys': { fx: { drive: 0.32, lp: 5200, gain: 1.14 }, lay: [
      ['fs-monster-growls-attack.ogg', 0, 0.95, 0.8, 0.9, { hp: 150, lp: 5200 }],
      ['fs-bite-chomp.ogg', 0.12, 1.1, 0.72, 0.75, { s: 0.35, hp: 250 }],
      ['fs-claw-rip.ogg', 0.3, 1.05, 0.85, 0.9, { s: 0.1, hp: 180, lp: 5200 }],
      ['fs-fire-whoosh.ogg', 0.42, 1.1, 0.45, 0.7, { lp: 4800 }]
    ] },
    'starter2#magic': { fx: { rev: 0.2, revLen: 1.2, drive: 0.24, lp: 6000, gain: 1.12 }, lay: [
      ['fs-dragon-breath-fire.ogg', 0, 1.05, 0.92, 1.35, { s: 0.25, hp: 120, lp: 6000, att: 0.08 }],
      ['fs-fire-breath.ogg', 0.18, 1.2, 0.55, 1.1, { s: 0.4, lp: 5200 }],
      ['fs-fire-whoosh.ogg', 0.06, 1.0, 0.55, 0.9, { lp: 5200 }]
    ] },
    'starter2#hit': { fx: { drive: 0.28, lp: 4800, gain: 1.2 }, lay: [
      ['fs-hit5.ogg', 0, 1.0, 0.95, 0.32, { hp: 100 }],
      ['fs-hit6.ogg', 0.03, 0.95, 0.8, 0.5, { lp: 4200 }],
      ['fs-beast-growl8.ogg', 0.05, 1.05, 0.5, 0.55, { s: 0.1, lp: 3600, fo: 0.25 }]
    ] },
    'starter2#faint': { fx: { rev: 0.16, revLen: 1.3, drive: 0.2, lp: 4000, gain: 1.08 }, lay: [
      ['fs-drache-growl-tired.ogg', 0, 0.95, 0.85, 1.4, { s: 0.05, lp: 3800, re: 0.78, fo: 0.5 }],
      ['fs-skeleton-gasp.ogg', 0.35, 0.85, 0.4, 0.9, { s: 0.1, lp: 3000 }],
      ['fs-hit6.ogg', 0.8, 0.62, 0.78, 0.5, { lp: 1200 }]
    ] },
    'sturmdrache#atk': { fx: { drive: 0.26, lp: 6200, gain: 1.14 }, lay: [
      ['fs-jaw-snap.ogg', 0, 1.0, 0.9, 0.42, { s: 0.02, hp: 200 }],
      ['fs-short-circuit.ogg', 0.04, 1.35, 0.68, 0.75, { s: 0.1, hp: 400 }],
      ['fs-beast-growl9.ogg', 0, 1.2, 0.42, 0.55, { s: 0.05, lp: 4600 }]
    ] },
    'sturmdrache#phys': { fx: { drive: 0.3, lp: 6000, gain: 1.14 }, lay: [
      ['fs-swipe-whoosh.ogg', 0, 1.0, 0.6, 0.3, { hp: 250 }],
      ['fs-claw-rip.ogg', 0.1, 1.1, 0.82, 0.75, { s: 0.1, hp: 180, lp: 5200 }],
      ['fs-electric-combo.ogg', 0.16, 1.0, 0.72, 1.05, { hp: 350 }]
    ] },
    'sturmdrache#magic': { fx: { rev: 0.18, revLen: 1.1, drive: 0.22, lp: 6400, gain: 1.12 }, lay: [
      ['fs-magic-blast.ogg', 0, 1.25, 0.7, 1.0, { s: 0.25, hp: 300 }],
      ['fs-short-circuit.ogg', 0.1, 1.1, 0.75, 0.9, { hp: 350 }],
      ['fs-electric-combo.ogg', 0.24, 0.95, 0.7, 1.0, { s: 0.1, hp: 300 }]
    ] },
    'sturmdrache#hit': { fx: { drive: 0.26, lp: 5200, gain: 1.2 }, lay: [
      ['fs-hit5.ogg', 0, 1.1, 0.95, 0.32, { hp: 120 }],
      ['fs-short-circuit.ogg', 0.03, 1.5, 0.4, 0.45, { s: 0.2, hp: 500, fo: 0.25 }],
      ['fs-beast-growl8.ogg', 0.06, 1.25, 0.45, 0.5, { s: 0.1, lp: 4000, fo: 0.25 }]
    ] },
    'sturmdrache#faint': { fx: { rev: 0.16, revLen: 1.2, drive: 0.2, lp: 4400, gain: 1.08 }, lay: [
      ['fs-beast-growl9.ogg', 0, 0.85, 0.72, 0.95, { s: 0.1, lp: 3600, re: 0.72, fo: 0.4 }],
      ['fs-short-circuit.ogg', 0.3, 1.3, 0.34, 0.6, { s: 0.1, hp: 450, re: 0.6 }],
      ['fs-hit6.ogg', 0.55, 0.68, 0.72, 0.5, { lp: 1200 }]
    ] },
    'gewitterdrache#atk': { fx: { drive: 0.3, lp: 5600, gain: 1.14 }, lay: [
      ['fs-bite-chomp.ogg', 0, 0.92, 0.85, 0.65, { s: 0.1, hp: 180 }],
      ['fs-jaw-snap.ogg', 0.2, 0.8, 0.85, 0.45, { s: 0.02, hp: 150 }],
      ['fs-thunder5.ogg', 0.05, 1.15, 0.52, 1.1, { s: 0.4, hp: 250, lp: 5200, fo: 0.4 }]
    ] },
    'gewitterdrache#phys': { fx: { drive: 0.34, lp: 5400, gain: 1.14 }, lay: [
      ['fs-monster-growls-attack.ogg', 0, 0.86, 0.8, 0.95, { hp: 150, lp: 4800 }],
      ['fs-claw-rip.ogg', 0.18, 1.0, 0.85, 0.9, { s: 0.1, hp: 180, lp: 5200 }],
      ['fs-thunder5.ogg', 0.32, 1.0, 0.6, 1.25, { s: 0.7, hp: 220, lp: 5200, fo: 0.45 }]
    ] },
    'gewitterdrache#magic': { fx: { rev: 0.24, revLen: 1.5, drive: 0.26, lp: 6000, gain: 1.14 }, lay: [
      ['fs-thunder5.ogg', 0.0, 1.0, 0.85, 1.45, { s: 0.15, lp: 6000, att: 0.02, fo: 0.5 }],
      ['fs-magic-blast.ogg', 0.08, 1.15, 0.6, 1.1, { s: 0.3, hp: 300 }],
      ['fs-electric-combo.ogg', 0.2, 0.9, 0.62, 1.0, { s: 0.05, hp: 300 }]
    ] },
    'gewitterdrache#hit': { fx: { drive: 0.3, lp: 5000, gain: 1.2 }, lay: [
      ['fs-hit5.ogg', 0, 0.9, 0.95, 0.34, { hp: 100 }],
      ['fs-hit6.ogg', 0.03, 0.88, 0.82, 0.55, { lp: 4200 }],
      ['fs-beast-growl9.ogg', 0.05, 0.82, 0.5, 0.6, { s: 0.1, lp: 3400, fo: 0.25 }]
    ] },
    'gewitterdrache#faint': { fx: { rev: 0.2, revLen: 1.5, drive: 0.24, lp: 4000, gain: 1.08 }, lay: [
      ['fs-beast-growl9.ogg', 0, 0.72, 0.72, 1.1, { s: 0.1, lp: 3400, re: 0.66, fo: 0.45 }],
      ['fs-thunder5.ogg', 0.25, 1.3, 0.4, 0.95, { s: 0.2, lp: 2800, re: 0.6, fo: 0.5 }],
      ['fs-hit6.ogg', 0.7, 0.62, 0.78, 0.5, { lp: 1200 }]
    ] },
    'knochendrache#atk': { fx: { drive: 0.26, lp: 6000, gain: 1.14 }, lay: [
      ['fs-bite-chomp.ogg', 0, 1.0, 0.86, 0.65, { s: 0.2, hp: 250 }],
      ['fs-jaw-snap.ogg', 0.1, 0.95, 0.85, 0.42, { s: 0.02, hp: 300 }],
      ['fs-bones.ogg', 0.05, 1.3, 0.5, 0.7, { s: 0.5, hp: 350 }]
    ] },
    'knochendrache#phys': { fx: { drive: 0.3, lp: 5600, gain: 1.14 }, lay: [
      ['fs-rattling-bones.ogg', 0, 1.2, 0.72, 0.8, { s: 0.2, hp: 300, lp: 5600 }],
      ['fs-claw-rip.ogg', 0.12, 1.15, 0.85, 0.85, { s: 0.1, hp: 200, lp: 5200 }],
      ['fs-bite-chomp.ogg', 0.4, 1.2, 0.72, 0.65, { s: 0.5, hp: 250 }]
    ] },
    'knochendrache#magic': { fx: { rev: 0.3, revLen: 1.5, drive: 0.2, lp: 5600, gain: 1.1 }, lay: [
      ['fs-skeleton-gasp.ogg', 0, 0.9, 0.8, 1.3, { s: 0.05, lp: 5000 }],
      ['fs-beast-breath.ogg', 0.2, 0.85, 0.55, 1.0, { s: 0.05, lp: 4200 }],
      ['fs-bones.ogg', 0.15, 1.1, 0.6, 1.2, { s: 0.3, hp: 250 }],
      ['fs-magic-blast.ogg', 0.25, 1.4, 0.5, 0.95, { s: 0.35, hp: 350 }]
    ] },
    'knochendrache#hit': { fx: { drive: 0.26, lp: 5200, gain: 1.2 }, lay: [
      ['fs-hit5.ogg', 0, 1.05, 0.92, 0.32, { hp: 120 }],
      ['fs-rattling-bones.ogg', 0.02, 1.25, 0.62, 0.5, { s: 0.4, hp: 350, fo: 0.25 }],
      ['fs-skeleton-gasp.ogg', 0.08, 1.15, 0.42, 0.45, { s: 0.1, lp: 4000, fo: 0.25 }]
    ] },
    'knochendrache#faint': { fx: { rev: 0.22, revLen: 1.5, drive: 0.18, lp: 4600, gain: 1.08 }, lay: [
      ['fs-rattling-bones.ogg', 0, 0.9, 0.82, 1.2, { s: 0.1, hp: 250, lp: 4800, re: 0.7 }],
      ['fs-skeleton-gasp.ogg', 0.3, 0.82, 0.72, 1.2, { s: 0.05, lp: 3600, re: 0.7 }],
      ['fs-hit6.ogg', 0.85, 0.6, 0.72, 0.5, { lp: 1100 }]
    ] },
    'todesdrache#atk': { fx: { drive: 0.34, lp: 4800, gain: 1.14 }, lay: [
      ['fs-bite-chomp.ogg', 0, 0.86, 0.86, 0.7, { s: 0.1, hp: 150 }],
      ['fs-monster-growls-attack.ogg', 0.08, 0.78, 0.62, 0.9, { s: 0.4, hp: 120, lp: 4200 }],
      ['fs-dark-stinger.ogg', 0.12, 1.2, 0.42, 0.8, { s: 0.05, lp: 4800 }]
    ] },
    'todesdrache#phys': { fx: { drive: 0.36, lp: 4800, gain: 1.14 }, lay: [
      ['fs-huge-growl.ogg', 0.05, 0.82, 0.5, 0.95, { s: 0.25, lp: 3800 }],
      ['fs-monster-growls-attack.ogg', 0, 0.82, 0.8, 0.9, { hp: 120, lp: 4400 }],
      ['fs-claw-rip.ogg', 0.14, 0.95, 0.88, 0.9, { s: 0.1, hp: 180, lp: 4600 }],
      ['fs-dark-stinger.ogg', 0.3, 1.05, 0.55, 1.1, { s: 0.05, lp: 5200 }]
    ] },
    'todesdrache#magic': { fx: { rev: 0.3, revLen: 1.5, drive: 0.3, lp: 5000, gain: 1.12 }, lay: [
      ['fs-dark-stinger.ogg', 0, 0.95, 0.72, 1.2, { s: 0.05, lp: 5600 }],
      ['fs-dragon-breath-fire.ogg', 0.12, 0.88, 0.82, 1.25, { s: 0.3, hp: 100, lp: 4200, att: 0.08 }],
      ['fs-magic-blast.ogg', 0.25, 1.05, 0.55, 1.0, { s: 0.3, hp: 250, lp: 4800 }]
    ] },
    'todesdrache#hit': { fx: { drive: 0.32, lp: 4600, gain: 1.2 }, lay: [
      ['fs-hit5.ogg', 0, 0.92, 0.95, 0.34, { hp: 100 }],
      ['fs-hit6.ogg', 0.03, 0.85, 0.82, 0.55, { lp: 3800 }],
      ['fs-drache-growl-ominous.ogg', 0.05, 1.05, 0.48, 0.6, { s: 0.8, lp: 3200, fo: 0.25 }]
    ] },
    'todesdrache#faint': { fx: { rev: 0.3, revLen: 1.8, drive: 0.28, lp: 3600, gain: 1.08 }, lay: [
      ['fs-drache-death.ogg', 0, 0.92, 0.8, 1.7, { s: 1.2, lp: 3400, re: 0.72, fo: 0.5 }],
      ['fs-dark-stinger.ogg', 0.35, 0.75, 0.5, 1.1, { s: 0.05, lp: 3600 }],
      ['fs-hit6.ogg', 0.95, 0.58, 0.76, 0.5, { lp: 1000 }]
    ] },
    'auroradrache#atk': { fx: { rev: 0.22, revLen: 1.2, drive: 0.08, lp: 7400, gain: 1.1 }, lay: [
      ['fs-iceball.ogg', 0, 1.0, 0.85, 0.8, { hp: 250, lp: 7400 }],
      ['fs-twinkle.ogg', 0.08, 1.0, 0.5, 0.9, { s: 0.05 }],
      ['fs-shine-chime.ogg', 0.16, 1.1, 0.42, 0.8, { s: 0.05 }]
    ] },
    'auroradrache#phys': { fx: { rev: 0.2, revLen: 1.2, drive: 0.12, lp: 7000, gain: 1.12 }, lay: [
      ['fs-swipe-whoosh.ogg', 0, 1.05, 0.62, 0.3, { hp: 300 }],
      ['fs-claw-rip.ogg', 0.08, 1.2, 0.78, 0.75, { s: 0.15, hp: 300, lp: 6000 }],
      ['fs-shine-chime.ogg', 0.1, 1.05, 0.4, 0.9, { s: 0.05 }],
      ['fs-twinkle.ogg', 0.26, 1.0, 0.45, 0.8, { s: 0.05 }]
    ] },
    'auroradrache#magic': { fx: { rev: 0.3, revLen: 1.6, drive: 0.06, lp: 7600, gain: 1.08 }, lay: [
      ['fs-holy-light.ogg', 0, 1.1, 0.55, 1.5, { s: 0.2, lp: 7000, att: 0.2, fo: 0.7 }],
      ['fs-iceball.ogg', 0.1, 0.85, 0.72, 0.9, { hp: 250, lp: 7000 }],
      ['fs-magic-blast.ogg', 0.2, 1.2, 0.55, 1.0, { s: 0.35, hp: 350 }],
      ['fs-twinkle.ogg', 0.5, 1.0, 0.5, 1.0, { s: 0.05 }]
    ] },
    'auroradrache#hit': { fx: { drive: 0.14, lp: 6400, gain: 1.2 }, lay: [
      ['fs-hit5.ogg', 0, 1.1, 0.92, 0.32, { hp: 120 }],
      ['fs-beast-growl9.ogg', 0.04, 1.5, 0.45, 0.5, { s: 0.05, hp: 400, lp: 5200, fo: 0.25 }],
      ['fs-shine-chime.ogg', 0.06, 0.8, 0.3, 0.5, { s: 0.1, fo: 0.3 }]
    ] },
    'auroradrache#faint': { fx: { rev: 0.3, revLen: 1.6, drive: 0.08, lp: 6200, gain: 1.06 }, lay: [
      ['fs-drache-growl-tired.ogg', 0, 1.25, 0.78, 1.3, { s: 0.05, lp: 5200, re: 0.72, fo: 0.5 }],
      ['fs-shine-chime.ogg', 0.3, 0.72, 0.45, 1.1, { s: 0.1, re: 0.8 }],
      ['fs-hit6.ogg', 0.8, 0.6, 0.68, 0.5, { lp: 1200 }]
    ] },
    /* Gemeinsamer Evolutions-Übergang (Menü): aufsteigender Chor mit Harfe, Energie und Funkeln */
    '*#evolve': { fx: { rev: 0.3, revLen: 1.8, drive: 0.08, lp: 7600, gain: 1.08 }, lay: [
      ['fs-magic-transformation.ogg', 0, 1.0, 0.92, 2.3, { s: 0.1, lp: 7600, att: 0.2, fo: 0.8 }],
      ['fs-power-up.ogg', 0.25, 1.1, 0.5, 1.4, { hp: 200 }],
      ['fs-shine-chime.ogg', 0.5, 1.15, 0.44, 1.3, { s: 0.05 }],
      ['fs-twinkle.ogg', 1.1, 1.0, 0.42, 1.0, { s: 0.05 }]
    ] }
  };

  /* ===== DATEILISTE (automatisch aus den Bauplänen) ===== */
  const FILES = [];
  for (const id of Object.keys(CRY)) for (const l of CRY[id].lay) if (FILES.indexOf(l[0]) < 0) FILES.push(l[0]);
  // Dauer je Ruf (Sekunden), gedeckelt für das Kampftempo
  const DUR = {};
  for (const id of Object.keys(CRY)) {
    const sp = CRY[id]; let d = 0;
    for (const l of sp.lay) d = Math.max(d, (l[1] || 0) + (l[4] || 1));
    if (sp.fx && sp.fx.sub) d = Math.max(d, sp.fx.sub[2]);
    DUR[id] = Math.round(Math.min(3.0, d + 0.06) * 100) / 100;
  }

  let active = [], activeEv = [], sharedBus = null, sharedOut = null, sharedCtx = null, playSeq = 0, evSeq = 0, lastCry = null, lastEv = null;
  const buffers = {}, loading = {};

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function audio() {
    const g = NB.Game && NB.Game.sound;
    if (!g) return null;
    let c = null; try { c = g.ctx(); } catch (e) { c = null; }
    const out = g.out && g.out();
    if (!c || !out) return null;
    if (sharedOut !== out || sharedCtx !== c) {
      sharedCtx = c; sharedOut = out; sharedBus = c.createGain(); sharedBus.gain.value = 0.92; sharedBus.connect(out);
    }
    return { ctx: c, out: sharedBus };
  }
  // Lautstärke einer Aufnahme angleichen, damit leise Rohschnipsel genauso Wucht haben wie laute
  function measure(buf) {
    const d = buf.getChannelData(0), n = d.length, step = Math.max(1, Math.floor(n / 6000));
    let sum = 0, peak = 0, cnt = 0;
    for (let i = 0; i < n; i += step) { const v = d[i]; sum += v * v; const a = Math.abs(v); if (a > peak) peak = a; cnt++; }
    const rms = Math.sqrt(sum / Math.max(1, cnt)) || 0.05;
    return clamp(0.2 / rms, 0.7, 3.2);
  }
  function loadBuf(ctx, file) {
    if (buffers[file]) return Promise.resolve(buffers[file]);
    if (loading[file]) return loading[file];
    loading[file] = fetch(BASE + encodeURIComponent(file)).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
      .then((ab) => new Promise((res, rej) => { ctx.decodeAudioData(ab, res, rej); }))
      .then((buf) => { const rec = { buf, norm: measure(buf) }; buffers[file] = rec; return rec; })
      .catch(() => null);
    return loading[file];
  }
  function driveCurve(amount) {
    const n = 1024, c = new Float32Array(n), k = 1 + amount * 14, tk = Math.tanh(k);
    for (let i = 0; i < n; i++) { const x = (i * 2) / (n - 1) - 1; c[i] = Math.tanh(k * x) / tk; }
    return c;
  }
  function makeDrive(ctx, amount) { const ws = ctx.createWaveShaper(); ws.curve = driveCurve(amount); ws.oversample = '2x'; return ws; }
  function impulse(ctx, sec) {
    const sr = ctx.sampleRate, len = Math.max(1, Math.floor(sr * sec)), b = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch); let last = 0;
      for (let i = 0; i < len; i++) { const t = i / len; last = last * 0.72 + (Math.random() * 2 - 1) * 0.28; d[i] = last * Math.pow(1 - t, 2.8) * (1 - Math.exp(-i / (sr * 0.012))); }
    }
    return b;
  }

  // Baut einen kompletten Ruf in ctx und hängt ihn an out. Liefert die Dauer ab when (s).
  // bag ist die Liste der aktiven Klangquellen (Rufe: active, Aktionsklänge: activeEv), damit sich beide getrennt stoppen lassen.
  function buildCry(ctx, out, id, when, bag) {
    const sp = CRY[id]; if (!sp) return 0;
    const activeBag = bag || active;
    const fx = sp.fx || {}, lay = sp.lay || [];
    const bus = ctx.createGain(); bus.gain.value = 1;
    let node = bus;
    if (fx.drive) { const ws = makeDrive(ctx, fx.drive); node.connect(ws); node = ws; }
    if (fx.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = fx.lp; f.Q.value = 0.6; node.connect(f); node = f; }
    const comp = ctx.createDynamicsCompressor();
    try { comp.threshold.value = -20; comp.knee.value = 18; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.18; } catch (e) { /* egal */ }
    node.connect(comp);
    const master = ctx.createGain(); master.gain.value = fx.gain == null ? 1 : fx.gain;
    comp.connect(master); master.connect(out);
    let end = when;
    // Hallfahne
    if (fx.rev) { try { const conv = ctx.createConvolver(); conv.buffer = impulse(ctx, fx.revLen || 1.6); const wet = ctx.createGain(); wet.gain.value = fx.rev; bus.connect(conv); conv.connect(wet); wet.connect(out); } catch (e) { /* egal */ } }
    // Tiefbass-Grollen mit Flatter-LFO
    if (fx.sub) {
      const freq = fx.sub[0], level = fx.sub[1], dur = fx.sub[2], t0 = when + 0.03;
      try {
        const osc = ctx.createOscillator(); osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq * 1.18, t0); osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq * 0.86), t0 + dur);
        const lpf = ctx.createBiquadFilter(); lpf.type = 'lowpass'; lpf.frequency.value = 170; lpf.Q.value = 0.9;
        const g = ctx.createGain(), G = Math.max(0.01, level);
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(G, t0 + 0.14); g.gain.setValueAtTime(G, t0 + Math.max(0.2, dur - 0.4)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        const lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 24;
        const lg = ctx.createGain(); lg.gain.value = G * 0.42; lfo.connect(lg); lg.connect(g.gain);
        osc.connect(lpf); lpf.connect(g); g.connect(bus);
        osc.start(t0); osc.stop(t0 + dur + 0.05); lfo.start(t0); lfo.stop(t0 + dur + 0.05);
        activeBag.push(osc, lfo);
        end = Math.max(end, t0 + dur + 0.05);
      } catch (e) { /* egal */ }
    }
    // Aufnahmeschichten
    for (const L of lay) {
      const file = L[0], at = L[1] || 0, rate = L[2] || 1, gain = L[3] == null ? 0.8 : L[3], len = L[4] || 1, opts = L[5] || {};
      const rec = buffers[file]; if (!rec) { loadBuf(ctx, file); continue; }
      const buf = rec.buf;
      const t0 = when + 0.03 + at, r0 = rate, r1 = opts.re || r0;
      const offset = Math.min(opts.s || 0, Math.max(0, buf.duration - 0.05)), avail = buf.duration - offset;
      if (avail <= 0.02) continue;
      const dur = Math.max(0.08, len), G = Math.max(0.005, gain * rec.norm);
      try {
        const src = ctx.createBufferSource(); src.buffer = buf;
        src.playbackRate.setValueAtTime(Math.max(0.2, r0), t0);
        if (opts.re) src.playbackRate.exponentialRampToValueAtTime(Math.max(0.2, r1), t0 + dur);
        let n2 = src;
        if (opts.hp) { const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = opts.hp; f.Q.value = 0.6; n2.connect(f); n2 = f; }
        if (opts.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = opts.lp; f.Q.value = 0.7; n2.connect(f); n2 = f; }
        if (opts.dr) { const ws = makeDrive(ctx, opts.dr); n2.connect(ws); n2 = ws; }
        const g = ctx.createGain();
        const att = Math.min(opts.att == null ? 0.03 : opts.att, dur * 0.45);
        const fo = Math.min(opts.fo == null ? Math.min(0.35, dur * 0.35) : opts.fo, dur * 0.6);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(G, t0 + Math.max(0.012, att));
        g.gain.setValueAtTime(G, t0 + Math.max(att + 0.02, dur - fo));
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.05);
        n2.connect(g);
        let tail = g;
        if (opts.pan != null && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = clamp(opts.pan, -1, 1); g.connect(p); tail = p; }
        tail.connect(bus);
        if (opts.am) {
          const lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = opts.am[0];
          const lg = ctx.createGain(); lg.gain.value = G * opts.am[1] * 0.5; lfo.connect(lg); lg.connect(g.gain);
          lfo.start(t0); lfo.stop(t0 + dur + 0.06); activeBag.push(lfo);
        }
        src.start(t0, offset, Math.min(avail, dur * Math.max(r0, r1) + 0.12));
        src.stop(t0 + dur + 0.06);
        activeBag.push(src);
        end = Math.max(end, t0 + dur + 0.05);
        src.onended = () => { const i = activeBag.indexOf(src); if (i >= 0) activeBag.splice(i, 1); };
      } catch (e) { /* ohne diesen Ton weiter */ }
    }
    // Kette nach dem Ende wieder lösen
    const life = Math.max(400, Math.ceil((end - ctx.currentTime + 0.5) * 1000));
    setTimeout(() => { try { master.disconnect(); } catch (e) { /* egal */ } }, life);
    return end - when;
  }

  // 0.7.0: Starter-Drache, Starter Drache 2. Entwicklung und die fünf Evolutionsstufen haben eigene Schreie (siehe CRY).
  // CRY_ALIAS bleibt als Rückfall für künftige Arten: ein Eintrag leiht sich den Schrei einer verwandten Art.
  const CRY_ALIAS = {};
  const cryId = (id) => (CRY[id] ? id : (CRY_ALIAS[id] && CRY[CRY_ALIAS[id]] ? CRY_ALIAS[id] : id));
  Cries.has = (id) => !!CRY[cryId(id)];
  Cries.duration = (id) => DUR[cryId(id)] || 0;
  Cries.files = () => FILES.slice();
  Cries.stopEvent = function () {
    evSeq++;
    for (const s of activeEv) { try { s.stop(); } catch (e) { /* schon beendet */ } }
    activeEv = [];
  };
  Cries.stop = function () {
    playSeq++;
    for (const s of active) { try { s.stop(); } catch (e) { /* schon beendet */ } }
    active = [];
    Cries.stopEvent();
  };
  Cries.play = function (id) {
    Cries.stop();
    const req = id;
    id = cryId(id);
    const sp = CRY[id]; if (!sp) return 0;
    lastCry = { id: req, key: id, t: Date.now() };
    const a = audio(); if (!a) return 0;
    const ctx = a.ctx; if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* egal */ } }
    const seq = playSeq;
    const missing = sp.lay.filter((L) => !buffers[L[0]] && !loading[L[0]]).map((L) => L[0]);
    const fire = () => { if (seq !== playSeq || sharedCtx !== ctx || !sharedBus) return; try { buildCry(ctx, sharedBus, id, ctx.currentTime + 0.03); } catch (e) { /* ohne Ton weiter */ } };
    // Fehlende Dateien erst holen, dann den Ruf starten (der erste Ruf verhallt so nicht)
    const wait = sp.lay.filter((L) => !buffers[L[0]]).map((L) => loadBuf(ctx, L[0]));
    if (wait.length) Promise.all(wait).then(fire); else fire();
    return DUR[id];
  };
  // Aktionsklang einer Art abspielen: kind = 'atk' (normaler Angriff) | 'phys' | 'magic' | 'hit' | 'faint'; '*' mit 'evolve' für den Evolutionsübergang.
  // Läuft auf einem eigenen Kanal, damit ein Angriff nicht den Schrei des vorherigen Moments abschneidet. Fehlt das Rezept, bleibt es still.
  Cries.playEvent = function (id, kind) {
    const direct = id + '#' + kind, key = CRY[direct] ? direct : (CRY['*#' + kind] ? '*#' + kind : null);
    lastEv = { id: id, kind: kind, key: key, t: Date.now(), played: false };
    if (!key) return 0;
    const sp = CRY[key];
    const a = audio(); if (!a) return 0;
    const ctx = a.ctx; if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* egal */ } }
    Cries.stopEvent();
    const seq = evSeq, ev = lastEv;
    const fire = () => { if (seq !== evSeq || sharedCtx !== ctx || !sharedBus) return; try { buildCry(ctx, sharedBus, key, ctx.currentTime + 0.02, activeEv); ev.played = true; } catch (e) { /* ohne Ton weiter */ } };
    const wait = sp.lay.filter((L) => !buffers[L[0]]).map((L) => loadBuf(ctx, L[0]));
    if (wait.length) Promise.all(wait).then(fire); else fire();
    return DUR[key] || 0;
  };
  // Für Prüfzwecke: zuletzt gespielter Ruf / Aktionsklang
  Cries.last = () => ({ cry: lastCry, event: lastEv });
  Cries.lastEvent = () => lastEv;
  Cries.events = () => Object.keys(CRY).filter((k) => k.indexOf('#') >= 0);
  // Alle Dateien vorab in den Cache laden (nach der ersten Nutzeraktion aufgerufen, damit der erste Kampf nicht hakt)
  Cries.preload = function () {
    const a = audio(); if (!a) return;
    for (const f of FILES) loadBuf(a.ctx, f);
  };
  // Für Prüfzwecke: baut einen Ruf in einen beliebigen (auch Offline-)Kontext
  Cries._build = buildCry;
})();
