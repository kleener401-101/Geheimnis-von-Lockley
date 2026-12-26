/* Geheimnis von Lockley – Welt: 8 Städte, 8 gewundene Routen mit Felsen, Erhöhungen und 3D-Objekten sowie Schloss Duskcrown mit vier Etagen */
(function () {
  'use strict';
  const NB = (window.NB = window.NB || {});
  const D = NB.Data, T = NB.Art.T, TILE = 16, HD = NB.Art.HD;
  const hash = NB.Art.hash2;
  const World = (NB.World = { TILE, W: 0, H: 0, pxW: 0, pxH: 0 });

  // Städte, Stadtleute, Laternen und Brunnen stehen pro Stadt in js/cities.js (NB.Cities).
  const UGIN_POS = { x: 4, y: 37 };              // dunkle Sackgasse im Südwesten von Ravenshollow (Gebiet nebelhain), Nische in der schwarzen Mauer
  const UGIN_SIZE = 104, BOSS_SIZE = 80, DRAGON_SIZE = 78; // Darstellungsgröße in der Welt (logische Pixel); Ugin ist immer sichtbar und sehr groß
  // 0.28.0: Kollisionsfläche je Requisite in Kacheln relativ zu ihrer Standkachel [dx, dy].
  // Nur die sichtbare Standfläche am Boden blockiert – hohe Teile (Krone, Dach, Aufbau) bleiben dahinter begehbar.
  // Jede Requisite ist einzeln aufgeführt; eine leere Liste heißt: kein Bodenkontakt (wandmontiert).
  const PROP_FOOT = {
    bigTree: [[0, 0]], deadTree: [[0, 0]], mushroomTree: [[0, 0]], obelisk: [[0, 0]], gravestone: [[0, 0]], scarecrow: [[0, 0]],
    boulder: [[0, 0]], crystals: [[0, 0]], statue: [[0, 0]], well: [[0, 0]], lavaVent: [[0, 0]], standingStone: [[0, 0]],
    ravenPost: [[0, 0]], crowCage: [[0, 0]], shrine: [[0, 0]], coffin: [[0, 0]], treeStump: [[0, 0]], herbRack: [[0, 0]],
    fishRack: [[0, 0]], moorCross: [[0, 0]], brazier: [[0, 0]], sled: [[0, 0]], iceSpikes: [[0, 0]], anchor: [[0, 0]],
    traps: [[0, 0]], buoy: [[0, 0]], beeSkep: [[0, 0]], peatStack: [[0, 0]], sundial: [[0, 0]], anvil: [[0, 0]],
    coalPile: [[0, 0]], moltenPot: [[0, 0]], brewCauldron: [[0, 0]], glowShrooms: [[0, 0]], frogStatue: [[0, 0]],
    pillar: [[0, 0]], armor: [[0, 0]], gargoyle: [[0, 0]], torch: [[0, 0]],
    // Breite Requisiten (rund 2 Kacheln sichtbare Breite): Standfläche über drei Kacheln nebeneinander
    ruinArch: [[-1, 0], [0, 0], [1, 0]], shipwreck: [[-1, 0], [0, 0], [1, 0]], cart: [[-1, 0], [0, 0], [1, 0]],
    woodPile: [[-1, 0], [0, 0], [1, 0]], rowboat: [[-1, 0], [0, 0], [1, 0]], fence: [[-1, 0], [0, 0], [1, 0]],
    tent: [[-1, 0], [0, 0], [1, 0]], throne: [[-1, 0], [0, 0], [1, 0]], table: [[-1, 0], [0, 0], [1, 0]], bookshelf: [[-1, 0], [0, 0], [1, 0]],
    // Brunnen und Stadttore belegen ein 2x2-Feld ab ihrer Standkachel
    fountain: [[0, 0], [1, 0], [0, 1], [1, 1]], gate: [[0, 0], [1, 0], [0, 1], [1, 1]],
    // Schild und Laterne stehen fest auf ihrer Kachel; Banner hängen an der Wand ohne Bodenkontakt
    sign: [[0, 0]], lamp: [[0, 0]], banner: []
  };
  function propFoot(key) { return Object.prototype.hasOwnProperty.call(PROP_FOOT, key) ? PROP_FOOT[key] : [[0, 0]]; }
  function addPropBlock(a, key, x, y) {
    for (const [dx, dy] of propFoot(key)) {
      const xx = x + dx, yy = y + dy;
      if (inA(a, xx, yy)) a.block.add(xx + ',' + yy);
    }
  }
  // Haus-Kollision: alle Reihen des Hausblocks (Front + Fassade) blockieren. Nur schmale Bilder mit transparentem Rand
  // werden seitlich um 1 Kachel beschnitten. Das hohe Dach darüber bleibt begehbar (dahinter herlaufen).
  const HOUSE_FOOT = {
    nh_e: { insetL: 1, insetR: 1 }, ws_chapel: { insetL: 1, insetR: 1 }, ws_tower: { insetL: 1, insetR: 1 }, lm_toadwick: { insetL: 1, insetR: 1 }
  };
  function houseFoot(hh) {
    const f = HOUSE_FOOT[hh.style];
    return { x0: hh.x + (f ? f.insetL : 0), x1: hh.x + hh.cols - 1 - (f ? f.insetR : 0), y0: hh.y, y1: hh.y + hh.rows - 1 };
  }
  // Stadttore nutzen dieselbe 2x2-Standfläche wie PROP_FOOT.gate (Bildunterkante = untere Kante der zweiten Reihe)
  const gateTilesAt = (p) => PROP_FOOT.gate.map(([dx, dy]) => [p.x + dx, p.y + dy]);
  const GATE_POS = { x: 15, y: 1 };              // Nebelschleier vor dem Nordtor von Greyfell (Kacheln 15..16, 1..2)
  const GATE_TILES = gateTilesAt(GATE_POS);
  const OSTTOR_POS = { x: 53, y: 14 };           // Osttor von Ravenshollow: Nebelschleier über dem Tor (Kacheln 53..54, 14..15)
  const OSTTOR_TILES = gateTilesAt(OSTTOR_POS);
  const TIAMAT_POS = { x: 16, y: 6 };            // Dach von Schloss Duskcrown
  const TIAMAT_BLOCK = [[15, 6], [16, 6], [17, 6], [16, 5], [16, 7]];
  // Die drei geheimen Drachen: je eine Stadt, ein Kachelblock und ein Sieges-Flag
  const DRAGONS = {
    regenbogen: { key: 'regenbogen', species: 'regenbogen', name: 'Regenbogendrache', town: 'blackwater', x: 25, y: 11, flag: 'dragon_regenbogen', level: 45, gold: 600, block: [[24, 11], [25, 11], [26, 11]] },
    rotdrache: { key: 'rotdrache', species: 'rotdrache', name: 'Rotdrache Erzunterweltler', town: 'ashford', x: 8, y: 22, flag: 'dragon_rotdrache', level: 30, gold: 700, block: [[8, 21], [8, 22], [8, 23]] },
    sternstaub: { key: 'sternstaub', species: 'sternstaub', name: 'Sternstaub-Drache', town: 'toadwick', x: 26, y: 12, flag: 'dragon_sternstaub', level: 23, gold: 600, block: [[25, 12], [26, 12], [27, 12]] }
  };
  // 0.26.0: Besondere Elie-Gegner. Sie stehen sichtbar und ansprechbar auf der Oberwelt, aber ohne Namensanzeige.
  // Die beiden früheren Minibosse Werwolf (Pinecliff) und Jester (Toadwick) bleiben als besondere Encounter erhalten.
  // Bei Routen liegt rareT zwischen 0 und 1 (Anteil der Weglänge); der Gegner steht am Wegrand, der Weg bleibt frei.
  // Bei Städten sucht placeRares einen freien Platz rund um townAnchor.
  const RARES = {
    werwolf: { key: 'werwolf', species: 'werwolf', name: 'Werwolf', area: 'kiefernklamm', townAnchor: [16, 19], flag: 'rare_werwolf', level: 16, gold: 160, size: 62, biome: 'wald',
      intro: ['Der Mond steht schief heute Nacht. Riechst du es? Regen und altes Blut.', 'Ich war einst ein Jäger wie du. Dann kam die Nacht. Zeig mir, was du noch bist.'],
      win: ['…das Tier schläft. Wehe, du weckst es je wieder.', 'Der Wald ist hungriger geworden. Nimm, was es zurückließ – und geh.'],
      lose: ['Der Wald verzeiht keine Schwäche. Trink an der Quelle in Pinecliff und komm wieder.'] },
    jester: { key: 'jester', species: 'jester', name: 'Jester', area: 'toadwick', townAnchor: [15, 16], flag: 'rare_jester', level: 24, gold: 240, size: 56, biome: 'pilz',
      intro: ['Hihihi… Eine neue Maske für mein Spiel!', 'Das Lachen endet erst, wenn einer von uns liegt. Rate, wer.'],
      win: ['…aus mit dem Lachen. Wie still es plötzlich ist.', 'Die Bühne ist leer. Die Puppen klatschen nicht mehr.'],
      lose: ['Hihihi! Die Pilze singen dich in den Schlaf. Wach an der Quelle in Toadwick wieder auf.'] },
    gruftklage: { key: 'gruftklage', species: 'gruftklage', name: 'Die Gruftklage', area: 'r1', rareT: 0.42, flag: 'rare_gruftklage', level: 8, gold: 80, biome: 'wald', size: 58, cool: true,
      intro: ['Ein kalter Zug streift den Weg, obwohl kein Blatt sich rührt. Vor dir schwebt ein Leichentuch – darunter klagt etwas, das keinen Mund mehr hat.', 'Sie flüstert deinen Namen. Sie will nicht kämpfen. Sie will, dass du bleibst.'],
      win: ['Die Klage bricht ab. Das Tuch sinkt in sich zusammen wie trockenes Laub.', 'Zurück bleibt nur ein kalter Fleck Moos – und ein Hauch von Gruft.'],
      lose: ['Die Klage trägt dich zurück. Wach an der letzten Quelle auf, bevor der Nebel dich ganz holt.'] },
    berserkerwolf: { key: 'berserkerwolf', species: 'berserkerwolf', name: 'Der Berserkerwolf', area: 'r3', rareT: 0.58, flag: 'rare_berserkerwolf', level: 14, gold: 150, biome: 'wald', size: 60,
      intro: ['Zwischen den alten Bäumen bricht ein Schatten durch das Unterholz. Eisenplatten knirschen, als der Wolf die Zähne fletscht.', 'Er heult nicht. Er senkt nur den Kopf – und stürmt los.'],
      win: ['Der Berserkerwolf bricht im Lauf zusammen. Das Eisen auf seinen Schultern ist zersplittert.', 'Aus seinem Fell steigt Dampf. Der Pass ist wieder still.'],
      lose: ['Seine Klauen sind schneller als dein Blick. Die Quelle in der letzten Stadt wartet auf dich.'] },
    pestkriecher: { key: 'pestkriecher', species: 'pestkriecher', name: 'Der Pestkriecher', area: 'r8', rareT: 0.5, flag: 'rare_pestkriecher', level: 22, gold: 230, biome: 'pilz', size: 60,
      intro: ['Der Boden unter den Pilzen bewegt sich. Etwas Bleiches schiebt sich zwischen den Stielen hervor, und aus seinen Wunden tropft schwarze Brühe.', 'Es zischt, als es dich wittert. Der Sporeway riecht plötzlich nach Krankheit.'],
      win: ['Der Pestkriecher zerfällt in sich zusammen. Die Brühe versickert im Boden und hinterlässt verbrannte Erde.', 'Ein letztes Zucken, dann ist es still.'],
      lose: ['Die Seuche kriecht in deine Knochen. Du erwachst an der letzten Quelle – schwach, aber am Leben.'] },
    glutkoloss: { key: 'glutkoloss', species: 'glutkoloss', name: 'Der Glutkoloss', area: 'r7', rareT: 0.55, flag: 'rare_glutkoloss', level: 30, gold: 330, biome: 'asche', size: 66,
      intro: ['Auf dem Cinder Trail stiebt Funkenregen auf. Ein Koloss aus geschwärztem Eisen stapft aus dem Rauch, in seiner Brust glüht ein Ofen wie ein zweites Herz.', 'Dampf zischt aus seinen Schultern. Er hat dich gesehen.'],
      win: ['Der Ofen in seiner Brust erlischt. Der Koloss kippt mit einem langen Ächzen in die Schlacke.', 'Aus den Rissen steigt nur noch kalter Rauch.'],
      lose: ['Die Glut versengt dir die Sinne. Wach an der letzten Quelle auf – der Koloss wartet weiter auf dem Trail.'] },
    blutrichter: { key: 'blutrichter', species: 'blutrichter', name: 'Der Blutrichter', area: 'r6', rareT: 0.45, flag: 'rare_blutrichter', level: 38, gold: 430, biome: 'heide', size: 64,
      intro: ['Auf der Heather Rise steht ein geharnischter Henker mit breiter Axt. Aus dem Helm darunter steigt ein Knurren, das kein Mensch mehr ist.', 'Er schleift die Klinge über den Stein. Das Urteil ist bereits gesprochen.'],
      win: ['Der Blutrichter sinkt auf die Knie, die Axt fällt klirrend ins Heidekraut.', 'Unter dem Helm wird es still. Das Urteil ist vollstreckt – an ihm selbst.'],
      lose: ['Die Klinge trifft schneller, als du dich wehren kannst. Die letzte Quelle fängt dich auf.'] },
    karminschwinge: { key: 'karminschwinge', species: 'karminschwinge', name: 'Die Karminschwinge', area: 'r5', rareT: 0.45, flag: 'rare_karminschwinge', level: 45, gold: 520, biome: 'kueste', size: 74,
      intro: ['Über der Blackwater Road zieht ein Schatten über die Klippen. Ein blutroter Drache landet mit einem Kreischen, das die Brandung übertönt.', 'Seine Schuppen glänzen wie geronnenes Blut. Aus seinen Nüstern steigt heißer Dampf.'],
      win: ['Die Karminschwinge stößt ein letztes Kreischen aus und stürzt in die Klippen hinab.', 'Über dem Meer liegt plötzlich Stille. Nur eine rote Schuppe bleibt auf dem Weg zurück.'],
      lose: ['Ihr Odem brennt sich in dein Gedächtnis. Die letzte Quelle heilt dich – und der Drache kreist weiter über der Küste.'] },
    eisenbild: { key: 'eisenbild', species: 'eisenbild', name: 'Das Eisenbild', area: 'r2', rareT: 0.55, flag: 'rare_eisenbild', level: 47, gold: 560, biome: 'moor', size: 64,
      intro: ['Im Nebel des Mire Causeway steht ein Panzer, größer als ein Mensch, mit bleicher Totenmaske und einem Kessel auf dem Rücken.', 'Es dreht den Kopf. Etwas Dampfendes zischt aus den Augenlöchern, und die Ketten an seinen Armen spannen sich.'],
      win: ['Der Panzer bricht auseinander, als hätte man eine morsche Truhe geöffnet. Der Kessel fällt in den Schlamm und verstummt.', 'Über dem Moor liegt nur noch das Ticken erkaltenden Eisens.'],
      lose: ['Das Eisenbild lässt dich erst gehen, als du nicht mehr stehen kannst. Die letzte Quelle sammelt dich wieder auf.'] },
    siechenprediger: { key: 'siechenprediger', species: 'siechenprediger', name: 'Der Siechenprediger', area: 'moorfurt', townAnchor: [17, 14], flag: 'rare_siechenprediger', level: 51, gold: 620, biome: 'moor', size: 62,
      intro: ['Auf dem Platz von Mireford steht ein aufgequollener Prediger mit krummen Hörnern. In seinen Händen flüstert ein Buch aus Haut.', 'Er hebt den Blick und lächelt. „Die Seuche macht alle gleich, Jäger. Auch dich.“'],
      win: ['Das Buch zerfällt zu Staub, der Prediger sackt in seinen eigenen Gewändern zusammen.', 'Die Seuche weicht aus der Luft von Mireford. Zum ersten Mal seit langem riecht der Nebel nur nach Regen.'],
      lose: ['Seine Worte brennen sich in dein Blut. Die letzte Quelle wäscht sie aus – fürs Erste.'] },
    eiswinter: { key: 'eiswinter', species: 'eiswinter', name: 'Der Eiswinter', area: 'r4', rareT: 0.65, flag: 'rare_eiswinter', level: 56, gold: 690, biome: 'schnee', size: 68, cool: true,
      intro: ['Im hohen Schnee des Moor Ridge Way bewegt sich eine Wand aus blauem Eis. Krallen aus Kristall reißen Furchen in den gefrorenen Boden.', 'Der Koloss hebt den Kopf. Sein Atem gefriert die Luft zu Nadeln.'],
      win: ['Der Eiswinter zerspringt in tausend Splitter, die im Schnee verglühen.', 'Der Frostgrat ist wieder nur kalt – nicht mehr tödlich.'],
      lose: ['Die Kälte nimmt dir die Kraft. Die letzte Quelle taut dich auf, während der Koloss weiter durch den Schnee zieht.'] },
    abgrundhetzer: { key: 'abgrundhetzer', species: 'abgrundhetzer', name: 'Der Abgrundhetzer', area: 'graugrat', townAnchor: [16, 15], flag: 'rare_abgrundhetzer', level: 60, gold: 760, biome: 'schnee', size: 64,
      intro: ['Zwischen den verschneiten Gassen von Greyfell blitzt violettes Feuer auf. Ein gepanzerter Wolf tritt aus dem Schneetreiben, die Augen wie zwei kalte Sterne.', 'Seine Klauen reißen Risse in die Luft. Er senkt den Kopf – und springt.'],
      win: ['Der Abgrundhetzer jault auf und die violetten Flammen auf seinem Rücken verlöschen.', 'Aus seinem Fell steigt schwarzer Rauch. Die Gassen von Greyfell sind wieder still.'],
      lose: ['Der Hetzer ist schneller als der Winter selbst. Die letzte Quelle in Greyfell fängt dich auf.'] },
    bronzelast: { key: 'bronzelast', species: 'bronzelast', name: 'Die Bronzelast', area: 'thornbury', townAnchor: [16, 17], flag: 'rare_bronzelast', level: 35, gold: 380, biome: 'heide', size: 70,
      intro: ['Auf dem Marktplatz von Thornbury steht ein Kriegskoloss aus brüniertem Erz, den linken Arm zu einem Geschütz umgebaut.', 'Hinter dem Visier flackert ein einzelnes rotes Licht auf. Rauch steigt aus seinem Nacken, als er sich in deine Richtung dreht.'],
      win: ['Die Bronzelast ächzt, kippt vornüber und schlägt mit einem Dröhnen auf das Pflaster.', 'Aus dem zerborstenen Visier fährt eine letzte Rauchwolke in den grauen Himmel.'],
      lose: ['Die Salve wirft dich um. Die letzte Quelle bringt dich wieder auf die Beine – die Bronzelast steht noch.'] }
  };
  const CASTLE_IDS = ['schloss', 'schloss_1', 'schloss_2', 'schloss_dach'];

  const SOLID = new Set([T.WATER, T.TREE, T.ROCK, T.CLIFF, T.BUILDING, T.SNOW_TREE, T.ICE, T.MUSH, T.LAVA, T.CWALL, T.PARAPET]);
  const TALL_IDS = new Set([T.TALL, T.MARSH_TALL, T.SNOW_TALL, T.RIFT_TALL, T.DUNE_TALL, T.HEATHER_TALL, T.ASH_TALL, T.MYCEL_TALL]);
  const FLOOR_OK = new Set([T.GRASS, T.DARKGRASS, T.FLOWER, T.SNOW, T.MARSH, T.RIFT, T.SAND, T.HEATHER, T.ASH, T.MYCEL]);

  /* ===== GEBIETE ===== */
  // Jede Karte ist eigenständig. Routen mischen ihr Biom langsam über die Strecke d0..d1 (in Kacheln ab der Startseite).
  const AREA_DEFS = {
    nebelhain: { id: 'nebelhain', name: 'Ravenshollow', kind: 'town', town: 'nebelhain', theme: 'wiesen', w: 56, h: 42, seed: 5 },
    r1: { id: 'r1', name: 'Whisper Trail', kind: 'route', axis: 'v', ax: 'wiesen', bx: 'wald', w: 32, h: 64, d0: 32, d1: 56, seed: 11, densA: 0.04, densB: 0.34,
      plaza: [13, 29, 18, 32],
      tall: [[5, 45, 5, 3], [21, 45, 5, 5], [6, 30, 6, 5], [20, 28, 6, 5], [7, 17, 5, 5], [21, 18, 5, 5], [9, 8, 5, 4], [19, 9, 4, 4]],
      ponds: [[8, 54, 3, 2, T.WATER], [23, 37, 2.6, 2, T.WATER], [22, 22, 2.4, 2, T.WATER]],
      perches: [[11, 44, 'right']],
      ridges: [[3, 16, 4, 3], [22, 12, 6, 3], [23, 52, 5, 2], [4, 50, 4, 2], [3, 6, 5, 2]],
      rocks: [[6, 26, 2, 2], [23, 33, 2, 2], [6, 48, 2, 2], [25, 8, 2, 2], [4, 56, 3, 2], [19, 56, 2, 2]] },
    kiefernklamm: { id: 'kiefernklamm', name: 'Pinecliff', kind: 'town', town: 'kiefernklamm', theme: 'wald', w: 34, h: 26, seed: 7 },
    r2: { id: 'r2', name: 'Mire Causeway', kind: 'route', axis: 'h', ax: 'wiesen', bx: 'moor', w: 64, h: 28, d0: 18, d1: 46, seed: 23, densA: 0.05, densB: 0.30,
      plaza: [29, 12, 34, 17],
      tall: [[9, 9, 5, 5], [13, 17, 5, 4], [24, 8, 5, 5], [27, 18, 5, 4], [37, 8, 5, 5], [40, 17, 5, 4], [51, 9, 5, 5], [54, 17, 5, 4]],
      ponds: [[17, 21, 3, 2, T.WATER], [34, 7, 2.6, 2, T.WATER], [48, 22, 3, 2, T.WATER]],
      perches: [[21, 10, 'down']],
      ridges: [[3, 3, 6, 3], [8, 23, 5, 2], [18, 3, 6, 2], [44, 2, 6, 3], [54, 3, 5, 3], [58, 21, 4, 2], [37, 23, 6, 2]],
      rocks: [[2, 10, 2, 2], [11, 3, 2, 2], [26, 3, 2, 2], [42, 24, 3, 2], [60, 8, 2, 3], [31, 22, 2, 2], [5, 18, 2, 2]] },
    moorfurt: { id: 'moorfurt', name: 'Mireford', kind: 'town', town: 'moorfurt', theme: 'moor', w: 34, h: 26, seed: 9 },
    // Glowcap Pass: leuchtender Pilzwald im Westen (Toadwick), uralter Flüsterwald im Osten (Pinecliff)
    r3: { id: 'r3', name: 'Glowcap Pass', kind: 'route', axis: 'h', ax: 'pilz', bx: 'wald', w: 64, h: 28, d0: 18, d1: 46, seed: 37, densA: 0.10, densB: 0.34,
      plaza: [29, 12, 34, 17],
      tall: [[8, 9, 5, 5], [12, 17, 5, 4], [24, 9, 5, 5], [28, 17, 5, 4], [38, 9, 5, 5], [41, 17, 5, 4], [52, 9, 5, 5], [55, 17, 5, 4]],
      ponds: [[18, 21, 3, 2, T.WATER], [33, 7, 3, 2, T.WATER], [47, 21, 3, 2, T.WATER]],
      perches: [[46, 17, 'up']],
      ridges: [[3, 3, 5, 3], [6, 23, 5, 2], [19, 4, 6, 2], [45, 3, 6, 3], [55, 3, 6, 2], [57, 22, 5, 2], [34, 22, 6, 2]],
      rocks: [[2, 9, 2, 2], [13, 4, 2, 2], [26, 4, 2, 2], [48, 12, 2, 2], [60, 8, 2, 2], [9, 22, 2, 2], [43, 24, 2, 2]] },
    graugrat: { id: 'graugrat', name: 'Greyfell', kind: 'town', town: 'graugrat', theme: 'schnee', w: 34, h: 26, seed: 13 },
    blackwater: { id: 'blackwater', name: 'Blackwater', kind: 'town', town: 'blackwater', theme: 'kueste', w: 34, h: 26, seed: 17 },
    thornbury: { id: 'thornbury', name: 'Thornbury', kind: 'town', town: 'thornbury', theme: 'heide', w: 34, h: 26, seed: 19 },
    ashford: { id: 'ashford', name: 'Ashford', kind: 'town', town: 'ashford', theme: 'asche', w: 34, h: 26, seed: 21 },
    toadwick: { id: 'toadwick', name: 'Toadwick', kind: 'town', town: 'toadwick', theme: 'pilz', w: 34, h: 26, seed: 23 },
    r4: { id: 'r4', name: 'Moor Ridge Way', kind: 'route', axis: 'v', ax: 'moor', bx: 'schnee', w: 32, h: 64, d0: 32, d1: 56, seed: 41, densA: 0.14, densB: 0.10,
      plaza: [13, 29, 18, 32],
      tall: [[6, 43, 5, 5], [21, 44, 5, 5], [6, 29, 6, 5], [20, 30, 6, 5], [7, 16, 5, 5], [21, 17, 5, 5], [9, 8, 5, 4], [19, 9, 4, 4]],
      ponds: [[8, 54, 3, 2, T.WATER], [23, 37, 2.6, 2, T.WATER], [22, 22, 2.6, 2, T.ICE]],
      perches: [[17, 16, 'left']],
      ridges: [[3, 36, 5, 3], [2, 21, 5, 3], [22, 12, 6, 3], [4, 6, 5, 2], [24, 52, 4, 2], [3, 48, 4, 2]],
      rocks: [[6, 24, 2, 2], [23, 26, 2, 2], [6, 52, 2, 2], [24, 5, 2, 2], [4, 58, 3, 2], [20, 58, 2, 2], [5, 14, 2, 2]] },
    // Neue Routen: Blackwater Road, Heather Rise, Cinder Trail, Sporeway
    r5: { id: 'r5', name: 'Blackwater Road', kind: 'route', axis: 'h', ax: 'kueste', bx: 'wiesen', w: 64, h: 28, d0: 18, d1: 46, seed: 61, densA: 0.05, densB: 0.32, perches: [[28, 14, 'down']] },
    r6: { id: 'r6', name: 'Heather Rise', kind: 'route', axis: 'v', ax: 'kueste', bx: 'heide', w: 32, h: 64, d0: 28, d1: 46, seed: 67, densA: 0.04, densB: 0.32, perches: [[11, 28, 'right']] },
    r7: { id: 'r7', name: 'Cinder Trail', kind: 'route', axis: 'v', ax: 'heide', bx: 'asche', w: 32, h: 64, d0: 28, d1: 46, seed: 71, densA: 0.08, densB: 0.34, perches: [[11, 44, 'right']] },
    r8: { id: 'r8', name: 'Sporeway', kind: 'route', axis: 'v', ax: 'asche', bx: 'pilz', w: 32, h: 64, d0: 28, d1: 46, seed: 73, densA: 0.10, densB: 0.34, perches: [[12, 28, 'right']] },
    // Schloss Duskcrown: vier Etagen, nur das Schloss selbst erscheint auf der Karte
    schloss: { id: 'schloss', name: 'Schloss Duskcrown · Eingangshalle', kind: 'castle', mapId: 'schloss', theme: 'schloss', w: 34, h: 26, zone: 'schloss_eg' },
    schloss_1: { id: 'schloss_1', name: 'Schloss Duskcrown · Ahnengalerie', kind: 'castle', mapId: 'schloss', theme: 'schloss', w: 34, h: 26, zone: 'schloss_og1' },
    schloss_2: { id: 'schloss_2', name: 'Schloss Duskcrown · Thronsaal', kind: 'castle', mapId: 'schloss', theme: 'schloss', w: 34, h: 26, zone: 'schloss_og2' },
    schloss_dach: { id: 'schloss_dach', name: 'Schloss Duskcrown · Dach', kind: 'castle', mapId: 'schloss', theme: 'schloss', w: 34, h: 26, zone: 'riss' }
  };

  /* ===== VERBINDUNGEN (Ausgänge) ===== */
  const LINKS = {};
  function linkVertical(top, bottom) {
    const a = AREA_DEFS[top], b = AREA_DEFS[bottom];
    LINKS[top] = LINKS[top] || {}; LINKS[bottom] = LINKS[bottom] || {};
    for (const cx of [15, 16]) {
      LINKS[top][cx + ',' + (a.h - 1)] = { area: bottom, x: cx, y: 1, dir: 'down' };
      LINKS[bottom][cx + ',0'] = { area: top, x: cx, y: a.h - 2, dir: 'up' };
    }
  }
  function linkHorizontal(left, right) {
    const a = AREA_DEFS[left], b = AREA_DEFS[right];
    LINKS[left] = LINKS[left] || {}; LINKS[right] = LINKS[right] || {};
    for (const cy of [14, 15]) {
      LINKS[left][(a.w - 1) + ',' + cy] = { area: right, x: 1, y: cy, dir: 'right' };
      LINKS[right]['0,' + cy] = { area: left, x: a.w - 2, y: cy, dir: 'left' };
    }
  }
  linkVertical('r1', 'nebelhain'); linkVertical('kiefernklamm', 'r1');
  linkVertical('graugrat', 'r4'); linkVertical('r4', 'moorfurt');
  linkHorizontal('nebelhain', 'r2'); linkHorizontal('r2', 'moorfurt');
  // Glowcap Pass: Toadwick (Westen) ↔ Pinecliff (Westausgang) – der einzige Weg zwischen Pilzwald und Flüsterwald
  linkHorizontal('toadwick', 'r3'); linkHorizontal('r3', 'kiefernklamm');
  linkHorizontal('blackwater', 'r5'); linkHorizontal('r5', 'nebelhain');
  // Der Westweg von Ravenshollow ist verschüttet: Die Blackwater Road führt nur noch nach Osten in die Stadt.
  delete LINKS.nebelhain['0,14']; delete LINKS.nebelhain['0,15'];
  // Einstieg aus der Blackwater Road zwei Kacheln östlich, damit die Baumgruppe am Westende frei bleibt.
  LINKS.r5['63,14'].x = 2; LINKS.r5['63,15'].x = 2;
  linkVertical('thornbury', 'r6'); linkVertical('r6', 'blackwater');
  linkVertical('ashford', 'r7'); linkVertical('r7', 'thornbury');
  linkVertical('toadwick', 'r8'); linkVertical('r8', 'ashford');
  // Einstiege von Thornbury in den Cinder Trail und von Ashford in den Sporeway eine Kachel höher legen:
  // ganz unten am Rand standen Bäume bzw. Felsen auf den alten Zielkacheln.
  for (const k of ['15,0', '16,0']) { LINKS.thornbury[k].y = 61; LINKS.ashford[k].y = 61; }
  // Nordtor von Greyfell: führt durch die Schwarzblende in die Eingangshalle von Schloss Duskcrown
  LINKS.graugrat = LINKS.graugrat || {}; LINKS.schloss = LINKS.schloss || {};
  for (const gx of [15, 16]) {
    LINKS.graugrat[gx + ',0'] = { area: 'schloss', x: gx, y: 24, dir: 'up' };
    LINKS.schloss[gx + ',25'] = { area: 'graugrat', x: gx, y: 2, dir: 'down' };
  }
  // Treppen im Schloss: jede Stufe blendet schwarz und führt eine Etage höher oder tiefer
  function stairs(area, x, y, toArea, tx, ty, dir) { LINKS[area] = LINKS[area] || {}; LINKS[area][x + ',' + y] = { area: toArea, x: tx, y: ty, dir }; }
  stairs('schloss', 28, 4, 'schloss_1', 28, 20, 'up'); stairs('schloss_1', 28, 20, 'schloss', 28, 4, 'down');
  stairs('schloss_1', 5, 4, 'schloss_2', 5, 20, 'up'); stairs('schloss_2', 5, 20, 'schloss_1', 5, 4, 'down');
  stairs('schloss_2', 27, 4, 'schloss_dach', 27, 20, 'up'); stairs('schloss_dach', 27, 20, 'schloss_2', 27, 4, 'down');

  /* ===== BIOME ===== */
  const BIOME = {
    wiesen: { floor: T.GRASS, tall: T.TALL, tree: T.TREE, rock: T.ROCK, cliff: T.TREE, zone: 'wiesen' },
    wald: { floor: T.DARKGRASS, tall: T.TALL, tree: T.TREE, rock: T.ROCK, cliff: T.TREE, zone: 'wald' },
    moor: { floor: T.MARSH, tall: T.MARSH_TALL, tree: T.TREE, rock: T.ROCK, cliff: T.TREE, zone: 'moor' },
    schnee: { floor: T.SNOW, tall: T.SNOW_TALL, tree: T.SNOW_TREE, rock: T.ROCK, cliff: T.SNOW_TREE, zone: 'schnee' },
    kueste: { floor: T.SAND, tall: T.DUNE_TALL, tree: T.TREE, rock: T.ROCK, cliff: T.TREE, zone: 'kueste' },
    heide: { floor: T.HEATHER, tall: T.HEATHER_TALL, tree: T.TREE, rock: T.ROCK, cliff: T.TREE, zone: 'heide' },
    asche: { floor: T.ASH, tall: T.ASH_TALL, tree: T.TREE, rock: T.ROCK, cliff: T.ROCK, zone: 'asche' },
    pilz: { floor: T.MYCEL, tall: T.MYCEL_TALL, tree: T.TREE, rock: T.ROCK, cliff: T.TREE, zone: 'pilz' }
  };
  const STREET_FOR = { kueste: 'BOARDWALK', heide: 'HEATH_STREET', asche: 'ASH_STREET', pilz: 'MYCEL_STREET' };

  let areas = null, cur = null;
  let grid = null, houses, props, npcs, npcAtMap, signAtMap, floorGrid, zoneGrid, mixGrid;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (t) => t * t * (3 - 2 * t);
  function vnoise(x, y, scale, seed) {
    const fx = x / scale, fy = y / scale, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const s = (t) => t * t * (3 - 2 * t), sx = s(tx), sy = s(ty);
    const a = hash(x0 + seed * 17, y0 + seed * 31), b = hash(x0 + 1 + seed * 17, y0 + seed * 31), c = hash(x0 + seed * 17, y0 + 1 + seed * 31), d = hash(x0 + 1 + seed * 17, y0 + 1 + seed * 31);
    return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
  }

  /* ===== GEBIETS-WERKZEUGE ===== */
  function newArea(def) {
    const n = def.w * def.h;
    return {
      def, id: def.id, name: def.name, w: def.w, h: def.h, town: null,
      grid: new Uint8Array(n), floor: new Uint8Array(n), mix: new Uint8Array(n),
      zones: new Array(n).fill(null), exits: LINKS[def.id] || {},
      houses: [], props: [], npcs: [], npcMap: {}, signMap: {}, lights: [], block: new Set(), safe: new Uint8Array(n)
    };
  }
  const inA = (a, x, y) => x >= 0 && y >= 0 && x < a.w && y < a.h;
  const aGet = (a, x, y) => (inA(a, x, y) ? a.grid[y * a.w + x] : T.CLIFF);
  const aSet = (a, x, y, t) => { if (inA(a, x, y)) a.grid[y * a.w + x] = t; };
  function townRectAt(a, x, y) {
    const t = a.town;
    if (!t) return null;
    return (x >= t.ox && x < t.ox + t.w && y >= t.oy && y < t.oy + t.h) ? t : null;
  }
  function clearToFloor(a, x, y) {
    if (!inA(a, x, y)) return;
    const i = y * a.w + x, t = a.grid[i];
    if (t === T.TREE || t === T.ROCK || t === T.SNOW_TREE || t === T.CLIFF) a.grid[i] = a.floor[i] || T.GRASS;
  }
  function mixValue(R, x, y) {
    const vertical = R.axis === 'v';
    const d = vertical ? (R.h - 1 - y) : x;
    const k = smooth(clamp((d - R.d0) / (R.d1 - R.d0), 0, 1));
    const jit = (vnoise(x, y, 2.6, R.seed + 3) - 0.5) * 0.66 + (hash(x * 5 + 2, y * 7 + 4) - 0.5) * 0.16;
    return { p: clamp(k + jit, 0, 1), k };
  }
  function pathTileForMix(a, p) {
    const R = a.def, z = p > 0.5 ? R.bx : R.ax;
    return z === 'schnee' ? T.SNOW_PATH : z === 'riss' ? T.RIFT_PATH : T.PATH;
  }
  function carvePathTile(a, x, y) {
    if (!inA(a, x, y)) return;
    const i = y * a.w + x, t = pathTileForMix(a, (a.mix[i] || 0) / 255);
    a.grid[i] = t; a.floor[i] = t; a.zones[i] = null;
  }

  /* ===== ROUTEN: langer, langsamer Biomenwechsel ===== */
  /* ===== ROUTEN (neu): gewundener Weg, Lichtungen, Grasfelder mit Zugang, Felsvorsprünge, 3D-Objekte ===== */
  const PROP_BIOME = {
    wiesen: ['bigTree', 'gravestone', 'boulder', 'ruinArch', 'cart', 'fence', 'statue', 'scarecrow'],
    wald: ['bigTree', 'bigTree', 'deadTree', 'gravestone', 'ruinArch', 'statue', 'boulder'],
    moor: ['deadTree', 'gravestone', 'ruinArch', 'well', 'scarecrow', 'fence', 'boulder'],
    schnee: ['deadTree', 'boulder', 'crystals', 'obelisk', 'statue', 'ruinArch'],
    kueste: ['shipwreck', 'shipwreck', 'ruinArch', 'cart', 'well', 'fence', 'boulder'],
    heide: ['standingStone', 'scarecrow', 'obelisk', 'ruinArch', 'gravestone', 'boulder', 'cart'],
    asche: ['lavaVent', 'lavaVent', 'obelisk', 'crystals', 'ruinArch', 'boulder', 'cart'],
    pilz: ['mushroomTree', 'mushroomTree', 'crystals', 'standingStone', 'ruinArch', 'statue']
  };
  const NEW_PL_PROPS = new Set(['gravestone', 'scarecrow', 'shipwreck', 'lavaVent', 'standingStone']);
  // Lebendige, gruselige Zusatz-Requisiten in den Städten (nur auf freien Rand-/Deko-Plätzen, blockieren keinen Weg)
  const TOWN_AMBIENT = {
    nebelhain:    [['gravestone', 5, 11], ['gravestone', 8, 11], ['statue', 20, 4], ['cart', 3, 18],
                   ['crowCage', 6, 3], ['shrine', 22, 20], ['ravenPost', 10, 22], ['coffin', 26, 20]],
    kiefernklamm: [['gravestone', 28, 3], ['deadTree', 5, 18], ['scarecrow', 29, 17], ['well', 25, 13],
                   ['woodPile', 5, 3], ['treeStump', 24, 21], ['herbRack', 9, 7]],
    moorfurt:     [['deadTree', 1, 20], ['gravestone', 13, 21], ['well', 29, 13], ['shipwreck', 21, 23],
                   ['rowboat', 14, 3], ['fishRack', 29, 5], ['moorCross', 10, 6]],
    graugrat:     [['crystals', 3, 10], ['obelisk', 20, 3], ['statue', 10, 18], ['boulder', 28, 17],
                   ['brazier', 11, 22], ['sled', 6, 20], ['iceSpikes', 5, 3]],
    blackwater:   [['shipwreck', 6, 23], ['cart', 22, 16], ['well', 19, 13], ['gravestone', 2, 6],
                   ['anchor', 5, 8], ['traps', 22, 21], ['buoy', 18, 4]],
    thornbury:    [['standingStone', 2, 17], ['standingStone', 8, 17], ['scarecrow', 26, 22], ['cart', 30, 18],
                   ['beeSkep', 17, 4], ['peatStack', 30, 7], ['sundial', 21, 9]],
    ashford:      [['lavaVent', 3, 19], ['lavaVent', 29, 18], ['obelisk', 6, 5], ['boulder', 24, 18],
                   ['anvil', 22, 21], ['coalPile', 17, 4], ['moltenPot', 30, 7]],
    toadwick:     [['crystals', 4, 3], ['mushroomTree', 29, 19], ['standingStone', 6, 21], ['statue', 22, 16],
                   ['glowShrooms', 22, 7], ['frogStatue', 22, 21], ['brewCauldron', 5, 10]]
  };
  const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const SIGHT_BLOCKERS = new Set([T.TREE, T.SNOW_TREE, T.ROCK, T.CLIFF, T.MUSH]);
  function isPathId(v) { return v === T.PATH || v === T.SNOW_PATH || v === T.RIFT_PATH || v === T.BOARDWALK || v === T.HEATH_STREET || v === T.ASH_STREET || v === T.MYCEL_STREET; }

  function buildRoute(a) {
    const R = a.def, A = BIOME[R.ax], B = BIOME[R.bx], w = a.w, h = a.h, vertical = R.axis === 'v';
    const L = vertical ? h : w, cross = vertical ? w : h;
    const inCross = (k) => k >= 2 && k < cross - 2;
    // 1) Gewundene Mittellinie (dieselbe Formel nutzt die Routenprüfung)
    const cx = new Uint8Array(L), mid = vertical ? 15.5 : 14.5;
    for (let t = 0; t < L; t++) {
      const n = t / (L - 1), edge = Math.min(1, Math.min(n, 1 - n) * 5);
      const off = (Math.sin(t / 9.5 + R.seed) * 4.4 + Math.sin(t / 4.7 + R.seed * 1.7) * 2.0 + Math.sin(t / 15.3 + R.seed * 0.6) * 2.6) * edge;
      cx[t] = clamp(Math.round(mid + off - 0.5), 3, cross - 5);
    }
    const xy = (t, k) => (vertical ? [k, t] : [t, k]);
    const idx = (t, k) => { const p = xy(t, k); return p[1] * w + p[0]; };
    const get = (t, k) => { const [x, y] = xy(t, k); return inA(a, x, y) ? a.grid[y * w + x] : T.CLIFF; };
    // 2) Boden und Gehölz: Baumdichte und Bodenart mischen sich weich
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, m = mixValue(R, x, y);
      a.mix[i] = Math.round(m.p * 255);
      const isB = m.p > 0.5, bio = isB ? B : A;
      let g = bio.floor;
      if (!isB && A.floor === T.GRASS && hash(x * 13 + 1, y * 17 + 5) > 0.93) g = T.FLOWER;
      if (!isB && A.floor === T.HEATHER && hash(x * 13 + 1, y * 17 + 5) > 0.9) g = T.HEATHER;
      if (isB && B.floor === T.DARKGRASS && m.k > 0.7 && hash(x * 13 + 7, y * 19 + 3) > 0.84) g = T.GRASS;
      if (isB && B.floor === T.ASH && hash(x * 7 + 3, y * 11 + 9) > 0.88) g = T.ASH;
      a.floor[i] = g; a.grid[i] = g;
      const dens = R.densA + (R.densB - R.densA) * m.k;
      if (vnoise(x, y, 3.4, R.seed + 9) > 1 - dens) a.grid[i] = bio.tree || bio.rock;
    }
    // 3) Teiche (auf der Ascheroute ein Lavastrom)
    const pondTile = { kueste: T.WATER, wiesen: T.WATER, heide: T.WATER, asche: T.LAVA, pilz: T.WATER, moor: T.WATER, wald: T.WATER, schnee: T.ICE }[R.bx] || T.WATER;
    for (let i = 0; i < 3; i++) {
      const t = clamp(Math.floor(L * (0.18 + i * 0.28) + hash(R.seed + i * 7, 3) * 5), 6, L - 7);
      const side = i % 2 ? 1 : -1;
      const kk = clamp(cx[t] + 1 + side * (7 + Math.floor(hash(i * 5 + 1, R.seed) * 3)), 6, cross - 7);
      if (Math.abs(kk - (cx[t] + 1)) < 5) continue;
      const rx = 2.3 + hash(i, R.seed + 2) * 0.9, ry = 1.7 + hash(i + 3, R.seed) * 0.6;
      const [pcx, pcy] = xy(t, kk);
      for (let y = Math.floor(pcy - ry - 1); y <= Math.ceil(pcy + ry + 1); y++) for (let x = Math.floor(pcx - rx - 1); x <= Math.ceil(pcx + rx + 1); x++) {
        if (!inA(a, x, y) || x < 2 || y < 2 || x >= w - 2 || y >= h - 2) continue;
        const dx = (x - pcx) / rx, dy = (y - pcy) / ry;
        if (dx * dx + dy * dy <= 1) { const ii = y * w + x; a.grid[ii] = pondTile; a.floor[ii] = pondTile === T.LAVA ? T.ASH : T.WATER; a.zones[ii] = null; }
      }
    }
    // 4) Weg: gewundene Kacheln, an Kurven verbreitert
    for (let t = 0; t < L; t++) {
      const c = cx[t];
      for (let k = c; k <= c + 1; k++) { const [x, y] = xy(t, k); carvePathTile(a, x, y); }
      if (t > 0) { const p = cx[t - 1]; for (let k = Math.min(c, p); k <= Math.max(c, p) + 1; k++) { const [x, y] = xy(t, k); carvePathTile(a, x, y); } }
    }
    for (let t = 1; t < L - 1; t++) {
      if (Math.abs(cx[t + 1] - cx[t - 1]) >= 2 || Math.abs(cx[t] - cx[t - 1]) >= 2) {
        for (let k = cx[t] - 2; k <= cx[t] + 3; k++) for (let d = -1; d <= 1; d++) {
          const tt = t + d; if (tt < 1 || tt >= L - 1 || !inCross(k)) continue;
          const [x, y] = xy(tt, k); if (!isPathId(a.grid[y * w + x])) carvePathTile(a, x, y);
        }
      }
    }
    // 5) Wegberge räumen (2 Kacheln beiderseits), außer Rand und Gewässer
    for (let t = 2; t < L - 2; t++) for (let k = cx[t] - 2; k <= cx[t] + 3; k++) {
      if (!inCross(k)) continue;
      const [x, y] = xy(t, k); clearToFloor(a, x, y);
    }
    // 6) Hohes Gras: Felder links und rechts des Weges, jedes mit offenem Zugang
    const lanes = [], fields = [];
    for (const side of [-1, 1]) {
      const bands = 7, span = Math.floor((L - 16) / bands);
      for (let band = 0; band < bands; band++) {
        const t0 = 8 + band * span + Math.floor(hash(band * 3 + side + 5, R.seed) * 3);
        const flen = 3 + Math.floor(hash(band * 7 + side + 2, R.seed + 4) * 3);
        const fwid = 4 + Math.floor(hash(band * 5 + side + 9, R.seed + 8) * 3);
        const gap = 3 + Math.floor(hash(band * 11 + side + 1, R.seed + 2) * 2);
        const cells = [];
        for (let t = t0; t < Math.min(L - 5, t0 + flen); t++) for (let j = 0; j < fwid; j++) {
          const k = side < 0 ? cx[t] - 1 - gap - j : cx[t] + 2 + gap + j;
          if (!inCross(k)) continue;
          const ii = idx(t, k), tt = a.grid[ii];
          if (!FLOOR_OK.has(tt) || a.zones[ii]) continue;
          const bio = a.mix[ii] / 255 > 0.5 ? B : A;
          a.grid[ii] = bio.tall; a.zones[ii] = bio.zone; cells.push(ii);
        }
        if (cells.length < 8) continue;
        fields.push(...cells);
        // Zugang: zwei Kacheln breiter Durchbruch vom Wegrand bis hinter das Feld
        const tm = Math.min(L - 5, t0 + (flen >> 1));
        for (let t = tm; t <= Math.min(L - 4, tm + 1); t++) {
          const c = cx[t];
          const kA = side < 0 ? c - 1 - gap - fwid : c + 2, kB = side < 0 ? c - 1 : c + 1 + gap + fwid;
          for (let k = kA; k <= kB; k++) {
            if (!inCross(k)) continue;
            const [x, y] = xy(t, k); if (!inA(a, x, y)) continue;
            const ii = y * w + x, tt = a.grid[ii];
            if (isPathId(tt)) continue;
            if (tt !== A.floor && tt !== B.floor) { a.grid[ii] = a.mix[ii] / 255 > 0.5 ? B.floor : A.floor; }
            a.zones[ii] = null; lanes.push(ii);
          }
        }
      }
    }
    // 7) Schilder: Zugangsgasse vom Weg zum Schild
    for (const s of D.SIGNS) {
      if (s.area !== a.id) continue;
      const t = vertical ? s.y : s.x, c = cx[clamp(t, 0, L - 1)], ks = vertical ? s.x : s.y;
      const kA = Math.min(ks, ks < c ? c - 1 : c + 2), kB = Math.max(ks, ks < c ? c - 1 : c + 2);
      for (let k = kA; k <= kB; k++) {
        if (!inCross(k)) continue;
        const [x, y] = xy(t, k); if (!inA(a, x, y)) continue;
        const ii = y * w + x; if (isPathId(a.grid[ii])) continue;
        a.grid[ii] = a.floor[ii] = a.mix[ii] / 255 > 0.5 ? B.floor : A.floor; a.zones[ii] = null;
      }
    }
    // 8) Schutzzonen: Weg samt Saum, Zugänge, Grasfelder, Sichtlinien der Späher
    const keep = new Uint8Array(w * h);
    const mark = (ii) => { if (ii >= 0 && ii < w * h) keep[ii] = 1; };
    for (let t = 0; t < L; t++) for (let k = cx[t] - 3; k <= cx[t] + 4; k++) if (inCross(k)) mark(idx(t, k));
    for (const ii of lanes) mark(ii); for (const ii of fields) mark(ii);
    for (const s of D.SIGNS) {
      if (s.area !== a.id) continue;
      for (let y = s.y - 2; y <= s.y + 1; y++) for (let x = s.x - 2; x <= s.x + 2; x++) if (inA(a, x, y)) mark(y * w + x);
    }
    for (const [px, py, dir] of (R.perches || [])) {
      const dv = DIRV[dir] || DIRV.down, sx = Math.abs(dv[1]), sy = Math.abs(dv[0]);
      mark(py * w + px);
      for (let k = 1; k <= 7; k++) {
        const tx = px + dv[0] * k, ty = py + dv[1] * k; if (!inA(a, tx, ty)) break;
        for (const o of [-1, 0, 1]) { const ox = tx + sx * o, oy = ty + sy * o; if (inA(a, ox, oy)) { mark(oy * w + ox); if (SIGHT_BLOCKERS.has(a.grid[oy * w + ox])) a.grid[oy * w + ox] = a.floor[oy * w + ox] || A.floor; } }
        const t = a.grid[ty * w + tx]; if (isPathId(t) || t === T.WATER || t === T.ICE || t === T.LAVA) break;
      }
    }
    // 9) Erhöhungen, Felsen und Felsvorsprünge (nur auf freiem Boden, nie auf Schutzzonen)
    const canBuild = (x, y) => inA(a, x, y) && x >= 2 && y >= 2 && x < w - 2 && y < h - 2 && !keep[y * w + x];
    const isOpenGround = (x, y) => FLOOR_OK.has(a.grid[y * w + x]) && a.grid[y * w + x] !== T.WATER;
    function rockCluster(cx0, cy0, rw, rh, ridge) {
      for (let yy = cy0; yy < cy0 + rh; yy++) for (let xx = cx0; xx < cx0 + rw; xx++) {
        if (!canBuild(xx, yy) || !isOpenGround(xx, yy)) continue;
        a.grid[yy * w + xx] = ridge && yy === cy0 ? T.LEDGE : (hash(xx * 3 + 1, yy * 5 + 7) > 0.45 ? T.CLIFF : T.ROCK);
      }
    }
    for (const [rx, ry, rw, rh] of (R.ridges || [])) rockCluster(rx, ry, rw, rh, true);
    for (const [rx, ry, rw, rh] of (R.rocks || [])) {
      for (let yy = ry; yy < ry + rh; yy++) for (let xx = rx; xx < rx + rw; xx++) {
        if (!canBuild(xx, yy) || !isOpenGround(xx, yy)) continue;
        if (hash(xx * 7 + 3, yy * 11 + 5) < 0.2) continue;
        a.grid[yy * w + xx] = T.ROCK;
      }
    }
    for (let i = 0; i < 8; i++) {
      const t = 5 + Math.floor(hash(i * 13 + R.seed, 7) * (L - 12)), side = i % 2 ? 1 : -1;
      const k = cx[t] + (side < 0 ? -1 : 2) + side * (5 + Math.floor(hash(i * 5 + 3, R.seed + 1) * 4));
      const [rx, ry] = xy(t, k); rockCluster(rx, ry, 2 + (i % 2), 1 + (i % 3 === 0 ? 1 : 0), i % 3 === 0);
    }
    for (const [px, py, dir] of (R.perches || [])) {
      if (!inA(a, px, py)) continue;
      const dv = DIRV[dir] || DIRV.down, pi = py * w + px;
      a.grid[pi] = T.LEDGE; a.floor[pi] = a.mix[pi] / 255 > 0.5 ? B.floor : A.floor; a.zones[pi] = null;
      const ring = [[-dv[1], dv[0]], [dv[1], -dv[0]], [-dv[0], -dv[1]], [-dv[0] - dv[1], -dv[1] + dv[0]], [-dv[0] + dv[1], -dv[1] - dv[0]]];
      for (const [ox, oy] of ring) {
        const nx = px + ox, ny = py + oy; if (!inA(a, nx, ny) || nx < 2 || ny < 2 || nx >= w - 2 || ny >= h - 2) continue;
        const ni = ny * w + nx, tt = a.grid[ni];
        if (isPathId(tt) || tt === T.WATER || tt === T.ICE || tt === T.LAVA || TALL_IDS.has(tt) || tt === T.LEDGE) continue;
        a.grid[ni] = T.ROCK;
      }
    }
    // 10) Dichter Rand (2 Kacheln) außer auf dem Weg
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (x >= 2 && y >= 2 && x < w - 2 && y < h - 2) continue;
      const i = y * w + x; if (isPathId(a.grid[i])) continue;
      const bio = a.mix[i] / 255 > 0.5 ? B : A;
      a.grid[i] = bio.cliff || T.ROCK; a.floor[i] = bio.floor; a.zones[i] = null;
    }
    a.routeInfo = { cx: Array.from(cx), vertical: !!vertical };
    // 11) 3D-Objekte am Wegesrand (Bäume, Felsen, Ruinen, Kristalle, Pilze, Karren, Zäune …) – sie sind feste Hindernisse
    for (let t = 4; t < L - 4; t++) {
      for (const side of [-1, 1]) {
        const hv = hash(t * 7 + side * 3 + R.seed * 2, R.seed + 17);
        const dens = 0.24 + (R.ax === 'pilz' || R.bx === 'pilz' ? 0.1 : 0), near = 0.1;
        const dist = 3 + Math.floor(hv * 6);
        const k = side < 0 ? cx[t] - dist : cx[t] + 2 + dist - 1;
        if (hv > dens + near || !inCross(k)) continue;
        const [x, y] = xy(t, k), ii = y * w + x, tt = a.grid[ii];
        if (!FLOOR_OK.has(tt) || keep[ii] || a.zones[ii]) continue;
        const mm = a.mix[ii] / 255, pool = PROP_BIOME[mm > 0.55 ? R.bx : R.ax] || PROP_BIOME.wiesen;
        const key = pool[Math.floor(hash(x * 5 + 1, y * 3 + 7) * pool.length) % pool.length];
        if (!NB.Art.VIC || (!NB.Art.VIC.props[key] && !NEW_PL_PROPS.has(key))) continue;
        a.props.push({ type: 'prop', key, x, y, px: x * TILE, py: y * TILE, sortY: (y + 1) * TILE });
        addPropBlock(a, key, x, y);
        if (key === 'lavaVent') a.lights.push({ x: x * TILE + 8, y: y * TILE + 8, r: 54, a: 0.34, ph: hash(x, y) * 6 });
        else if (key === 'scarecrow') a.lights.push({ x: x * TILE + 12, y: y * TILE + 4, r: 46, a: 0.28, ph: hash(x, y) * 6 });
        else if (key === 'crystals' || key === 'obelisk' || key === 'standingStone' || key === 'mushroomTree') a.lights.push({ x: x * TILE + 8, y: y * TILE + 6, r: 44, a: 0.2, cool: true, ph: hash(x, y) * 6 });
      }
    }
  }

  /* ===== STÄDTE: vier große, eigene Stadtkarten (34x26) aus js/cities.js ===== */
  // Jede Stadt füllt ihre ganze Karte: Kopfsteinpflaster, Plätze, Gassen, Kanäle oder Terrassen, Wahrzeichen, Häuser,
  // Gaslaternen und mehrere Monstergebiete (hohes Gras, Schilf oder Schneegras in Gassen, Höfen und Gärten).
  function buildTown(a) {
    const id = a.def.town, t = D.TOWNS[id], C = NB.Cities && NB.Cities[id];
    a.town = t;
    const th = BIOME[a.def.theme], w = a.w, h = a.h, theme = a.def.theme;
    const VIC = NB.Art.VIC, STREET = T.STREET;
    if (!C) return;
    a.townMeta = C;
    const streetTile = T[STREET_FOR[theme]] || STREET;
    const plazaTile = theme === 'schnee' ? T.SNOW_PLAZA : (theme === 'heide' ? T.HEATH_STREET : theme === 'asche' ? T.ASH_STREET : theme === 'pilz' ? T.MYCEL_STREET : T.PLAZA);
    const liquid = theme === 'asche' ? T.LAVA : T.WATER;
    const chars = { '#': streetTile, 'P': plazaTile, '~': liquid, 'B': T.BRIDGE, ',': th.tall, '.': th.floor, 'T': th.tree || T.TREE, 'R': T.ROCK, 'C': th.cliff, 'F': plazaTile, 'M': T.MUSH, 'W': T.CWALL };
    const haMap = C.houseArt || null;
    const isHouseCh = (ch) => ch === '0' || (haMap ? !!haMap[ch] : ((ch >= '0' && ch <= '9') || (ch >= 'a' && ch <= 'f')));
    // 1) Kacheln aus dem Stadtplan setzen
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ch = C.rows[y][x], i = y * w + x;
      const isHouse = isHouseCh(ch);
      const tile = isHouse ? T.BUILDING : (chars[ch] != null ? chars[ch] : th.floor);
      // Unter Bäumen, Pilzen und Felsen liegt der Stadtboden (nicht das Objekt selbst), unter Häusern und Mauern das Pflaster.
      const floorOf = (tile === T.TREE || tile === T.SNOW_TREE || tile === T.ROCK || tile === T.MUSH) ? th.floor : ((tile === T.BUILDING || tile === T.CWALL) ? streetTile : tile);
      a.grid[i] = tile; a.floor[i] = floorOf;
      if (ch === ',') a.zones[i] = th.zone;
    }
    // 2) Häuser aus den Gebäudeflächen ableiten; Breite und Fassadenstil kommen aus dem Kunstmodul.
    const hs = VIC.houseSets[id], used = {};
    const pickStyle = (cols) => {
      const pool = hs.filter((k) => VIC.houseCols[k] === cols);
      let best = null, bestN = 1e9;
      for (const k of pool) { const n = used[k] || 0; if (n === 0) return k; if (n < bestN) { bestN = n; best = k; } }
      return best || hs[0];
    };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ch = C.rows[y][x];
      if (!isHouseCh(ch)) continue;
      if ((x > 0 && C.rows[y][x - 1] === ch) || (y > 0 && C.rows[y - 1][x] === ch)) continue;
      let cols = 0, rows = 0;
      while (x + cols < w && C.rows[y][x + cols] === ch) cols++;
      while (y + rows < h && C.rows[y + rows][x] === ch) rows++;
      const landmark = ch === '0';
      const ha = (!landmark && haMap) ? haMap[ch] : null;
      const style = landmark ? 'lm_' + id : (ha ? ha.style : pickStyle(cols));
      if (!landmark) used[style] = (used[style] || 0) + 1;
      // Bildhöhe und Dachüberstand: eigene Häuser und ELIE-WORLDSMITH-Gebäude bringen ihre Höhe mit (drawH),
      // damit die Bildfläche exakt über dem Hausblock steht; die Kollision folgt der sichtbaren Grundfläche (2b).
      const drawH = landmark ? 160 : (ha ? ha.drawH : 96);
      const offY = landmark ? 112 : Math.max(0, drawH - rows * TILE);
      const roofRows = landmark ? 7 : (ha ? Math.max(1, Math.ceil((drawH - rows * TILE) / TILE)) : 3);
      a.houses.push({ x, y, px: x * TILE, py: y * TILE, cols, rows, style, town: id, sortY: (y + rows) * TILE, offY, roofRows, landmark });
    }
    // 2b) Haus-Kollision: Jede Hausfläche blockiert alle Reihen ihres Kachelblocks (Front, Fassade, Sockel),
    // bei schmalen Bildern seitlich auf das sichtbare Mauerwerk beschnitten (HOUSE_FOOT). Die Dachreihen darüber
    // bleiben begehbar – die Tiefensortierung blendet die Spielfigur dort hinter dem Haus aus.
    // a.solid bleibt als reine Sichtmaske (Dach + Grundfläche) erhalten, damit keine Requisiten auf Dächern landen.
    a.solid = new Uint8Array(w * h);
    a.houseBase = new Uint8Array(w * h);
    for (const hh of a.houses) {
      const roofRows = hh.roofRows || (hh.landmark ? 7 : 3);
      for (let yy = Math.max(0, hh.y - roofRows); yy < hh.y + hh.rows; yy++) for (let xx = hh.x; xx < hh.x + hh.cols; xx++) if (xx >= 0 && xx < w) a.solid[yy * w + xx] = 1;
      const hf = houseFoot(hh);
      for (let yy = hf.y0; yy <= hf.y1; yy++) for (let xx = hf.x0; xx <= hf.x1; xx++) if (xx >= 0 && xx < w && yy >= 0 && yy < h) a.houseBase[yy * w + xx] = 1;
      hh.foot = { x: hf.x0, y: hf.y0, cols: hf.x1 - hf.x0 + 1, rows: hf.y1 - hf.y0 + 1 };
    }
    // 3) Gaslaternen mit Lichtkreisen (blockieren ihre Standkachel)
    for (const [lx, ly] of C.lamps) {
      const ph = hash(lx * 3 + 1, ly * 7 + 2);
      a.props.push({ type: 'lamp', x: lx, y: ly, px: lx * TILE + 8, py: (ly + 1) * TILE, sortY: (ly + 1) * TILE, ph });
      addPropBlock(a, 'lamp', lx, ly);
      a.lights.push({ x: lx * TILE + 8, y: ly * TILE + 13, r: 84, a: 0.36, ph });
    }
    // 4) Licht am Wahrzeichen und am Nachtbrunnen
    const lm = a.houses.find((hh) => hh.landmark);
    if (lm) {
      const lmTop = lm.py - 112, lmX = lm.px + (lm.cols * TILE) / 2;
      a.lights.push({ x: lmX, y: lmTop + 90, r: 94, a: 0.26, ph: 2.1 });
      a.lights.push({ x: lmX, y: lmTop + 146, r: 72, a: 0.2, ph: 3.4 });
    }
    a.lights.push({ x: (C.fountain[0] + 1) * TILE, y: (C.fountain[1] + 1) * TILE, r: 70, a: 0.3, cool: true, ph: 4.2 });
    // 5) Zusätzliche stimmungsvolle Stadt-Requisiten (PixelLab), nur auf freien/nicht-blockierten Kacheln
    const amb = TOWN_AMBIENT[id] || [];
    for (const [key, ax, ay] of amb) {
      if (!inA(a, ax, ay) || (a.solid && a.solid[ay * w + ax]) || a.block.has(ax + ',' + ay)) continue;
      const gAt = a.grid[ay * w + ax];
      if (gAt === T.BUILDING || gAt === T.WATER || gAt === T.LAVA || gAt === T.STREET || gAt === T.PLAZA || gAt === T.SNOW_PLAZA) continue;
      a.props.push({ type: 'prop', key, x: ax, y: ay, px: ax * TILE, py: ay * TILE, sortY: (ay + 1) * TILE });
      addPropBlock(a, key, ax, ay); // Standfläche der Requisite (PROP_FOOT), nicht die ganze Bildfläche
      if (key === 'lavaVent') a.lights.push({ x: ax * TILE + 8, y: ay * TILE + 8, r: 58, a: 0.34, ph: hash(ax, ay) * 6 });
      else if (key === 'crystals' || key === 'obelisk' || key === 'standingStone' || key === 'mushroomTree') a.lights.push({ x: ax * TILE + 8, y: ay * TILE + 6, r: 46, a: 0.22, cool: true, ph: hash(ax, ay) * 6 });
      else if (key === 'scarecrow') a.lights.push({ x: ax * TILE + 12, y: ay * TILE + 4, r: 44, a: 0.26, ph: hash(ax, ay) * 6 });
    }
    // 5b) Stadt-eigene Requisiten (z. B. Ravenshollow: Karren, Holzstapel, Statuen, Kohlenbecken) auf freien Kacheln
    for (const [key, ax, ay] of (C.props || [])) {
      if (!inA(a, ax, ay) || (a.solid && a.solid[ay * w + ax]) || a.block.has(ax + ',' + ay)) continue;
      const gAt = a.grid[ay * w + ax];
      if (gAt === T.BUILDING || gAt === T.CWALL || gAt === T.WATER || gAt === T.LAVA) continue;
      a.props.push({ type: 'prop', key, x: ax, y: ay, px: ax * TILE, py: ay * TILE, sortY: (ay + 1) * TILE });
      addPropBlock(a, key, ax, ay);
      if (key === 'brazier') a.lights.push({ x: ax * TILE + 8, y: ay * TILE + 8, r: 50, a: 0.3, ph: hash(ax, ay) * 6 });
    }
    // 5c) Ravenshollow: Schutzzonen vor Zufalls-Encountern (Kathedralenplatz, Nordvorplatz, Stadteingang).
    // Die Kacheln bleiben begehbar, sind aber für Straßenmonster gesperrt (a.safe wird von World.townEncounterAt geprüft).
    if (id === 'nebelhain' && C.encounterSafe) {
      for (const z of C.encounterSafe) for (let yy = z.y; yy < z.y + z.h; yy++) for (let xx = z.x; xx < z.x + z.w; xx++) if (inA(a, xx, yy)) a.safe[yy * w + xx] = 1;
    }
    // 6) Ravenshollow: kaltes, dunkles Licht am Ugin-Schacht in der schwarzen Sackgasse
    if (id === 'nebelhain') {
      a.lights.push({ x: UGIN_POS.x * TILE + 8, y: UGIN_POS.y * TILE + 10, r: 112, a: 0.42, cool: true, ph: 1.7 });
      a.lights.push({ x: UGIN_POS.x * TILE + 8, y: UGIN_POS.y * TILE + 2, r: 64, a: 0.3, cool: true, ph: 3.2 });
    }
  }

  /* ===== SCHLOSS DUSKCROWN: vier Etagen aus js/castle.js. Jede begehbare Bodenkachel ist Kampfgebiet (ohne Gras). ===== */
  const CASTLE_PROPS = {
    schloss: [['pillar', 8, 7], ['pillar', 12, 7], ['pillar', 19, 7], ['pillar', 23, 7], ['pillar', 8, 17], ['pillar', 12, 17], ['pillar', 19, 17], ['pillar', 23, 17], ['banner', 13, 5], ['banner', 18, 5], ['armor', 5, 24], ['armor', 28, 24], ['table', 6, 8], ['bookshelf', 26, 20], ['statue', 10, 23], ['statue', 21, 23], ['gargoyle', 4, 3], ['gargoyle', 29, 3], ['torch', 4, 10], ['torch', 29, 10], ['torch', 6, 15], ['torch', 27, 15]],
    schloss_1: [['table', 5, 9], ['table', 25, 12], ['bookshelf', 4, 7], ['bookshelf', 5, 7], ['bookshelf', 6, 7], ['bookshelf', 24, 8], ['bookshelf', 25, 8], ['armor', 4, 22], ['armor', 29, 7], ['banner', 10, 8], ['banner', 23, 15], ['banner', 8, 15], ['gargoyle', 3, 3], ['gargoyle', 30, 3], ['pillar', 13, 8], ['pillar', 17, 14], ['statue', 9, 20], ['statue', 24, 21], ['cart', 27, 16], ['torch', 3, 12], ['torch', 30, 10], ['torch', 8, 4], ['torch', 25, 22]],
    schloss_2: [['throne', 15, 5], ['pillar', 13, 8], ['pillar', 18, 8], ['pillar', 13, 15], ['pillar', 18, 15], ['banner', 12, 4], ['banner', 19, 4], ['banner', 5, 12], ['banner', 28, 12], ['armor', 3, 10], ['armor', 30, 10], ['gargoyle', 2, 3], ['gargoyle', 31, 3], ['statue', 9, 6], ['statue', 23, 6], ['table', 4, 16], ['bookshelf', 29, 18], ['torch', 3, 20], ['torch', 30, 20], ['torch', 14, 8], ['torch', 19, 14]],
    schloss_dach: [['gargoyle', 6, 5], ['gargoyle', 27, 5], ['gargoyle', 6, 20], ['gargoyle', 10, 19], ['torch', 8, 12], ['torch', 25, 16], ['pillar', 9, 9], ['pillar', 22, 9], ['pillar', 9, 14], ['pillar', 22, 16], ['banner', 13, 12], ['banner', 18, 12], ['statue', 5, 21], ['statue', 28, 21]]
  };
  const CASTLE_CHARS = { 'W': [T.CWALL, T.CFLOOR], '#': [T.CFLOOR, T.CFLOOR], ',': [T.CCARPET, T.CFLOOR], 'U': [T.STAIRS_UP, T.CFLOOR], 'D': [T.STAIRS_DN, T.CFLOOR], 'r': [T.ROOF, T.ROOF], 'p': [T.PARAPET, T.ROOF] };
  function buildCastle(a) {
    const w = a.w, h = a.h, rows = NB.Castle && NB.Castle[a.id]; if (!rows) return;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ch = rows[y][x] || 'W', m = CASTLE_CHARS[ch] || CASTLE_CHARS.W, i = y * w + x;
      a.grid[i] = m[0]; a.floor[i] = m[1];
      const walk = ch === '#' || ch === ',' || ch === 'r';
      a.zones[i] = walk ? a.def.zone : null;
      if (!walk) a.safe[i] = 1;
    }
    // 3D-Ausstattung: Pfeiler, Rüstungen, Statuen, Thron, Regale, Fackeln, Banner, Wasserspeier
    const props = CASTLE_PROPS[a.id] || [];
    let ph = 0;
    for (const [key, x, y] of props) {
      a.props.push({ type: 'prop', key, x, y, px: x * TILE, py: y * TILE, sortY: (y + 1) * TILE });
      addPropBlock(a, key, x, y);
      if (key === 'torch') { a.lights.push({ x: x * TILE + 8, y: y * TILE + 12, r: 86, a: 0.4, ph: ph++ }); }
    }
    // Kein Hinterhalt direkt an Treppen und Ausgängen
    const safeAround = (x, y) => { for (const [dx2, dy2] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx2, yy = y + dy2; if (inA(a, xx, yy)) a.safe[yy * w + xx] = 1; } };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const ch = rows[y][x]; if (ch === 'U' || ch === 'D') safeAround(x, y); }
    for (const k of Object.keys(LINKS[a.id] || {})) { const [ex, ey] = k.split(',').map(Number); safeAround(ex, ey); }
    // Sichere Zonen um Schild und Hale (kein Hinterhalt direkt neben der Tür)
    for (const s of D.SIGNS) if (s.area === a.id) for (let y = s.y - 2; y <= s.y + 2; y++) for (let x = s.x - 2; x <= s.x + 2; x++) if (inA(a, x, y)) a.safe[y * w + x] = 1;
    for (const id of Object.keys(D.NPCS)) { const def = D.NPCS[id]; if (def.area !== a.id || !def.pos) continue; for (const [dx2, dy2] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = def.pos.x + dx2, y = def.pos.y + dy2; if (inA(a, x, y)) a.safe[y * w + x] = 1; } }
  }

  /* ===== OBJEKTE, SCHILDER, NPCs ===== */
  function finalizeArea(a) {
    const w = a.w, t = a.town, C = t && NB.Cities ? NB.Cities[t.id] : null;
    if (t && C) {
      a.props.push({ type: 'fountain', town: t.id, x: C.fountain[0], y: C.fountain[1], px: C.fountain[0] * TILE, py: C.fountain[1] * TILE, sortY: (C.fountain[1] + 2) * TILE });
      addPropBlock(a, 'fountain', C.fountain[0], C.fountain[1]);
    }
    // Nebelschleier vor dem Nordtor von Greyfell: er blockiert den Weg zum Schloss, bis die drei Rissplitter vereint sind
    if (a.id === 'graugrat') a.props.push({ type: 'gate', x: GATE_POS.x, y: GATE_POS.y, px: GATE_POS.x * TILE, py: GATE_POS.y * TILE, sortY: (GATE_POS.y + 2) * TILE });
    // Osttor von Ravenshollow: ein kleiner Nebelschleier sperrt den Mire Causeway, bis der Waldrissplitter ihn teilt
    if (a.id === 'nebelhain') a.props.push({ type: 'gate', gate: 'osttor', x: OSTTOR_POS.x, y: OSTTOR_POS.y, px: OSTTOR_POS.x * TILE, py: OSTTOR_POS.y * TILE, sortY: (OSTTOR_POS.y + 2) * TILE });
    // Kacheln unter Schildern und Figuren sind begehbar (dort lauern keine Monster)
    if (a.town) {
      const sp = C && C.spots ? C.spots : {};
      for (const k of Object.keys(sp)) { const [sx, sy] = sp[k]; if (inA(a, sx, sy)) a.safe[sy * a.w + sx] = 1; }
    }
    // Schilder
    for (const s of D.SIGNS) {
      if (s.area !== a.id) continue;
      const i = s.y * w + s.x, curT = a.grid[i];
      if (TALL_IDS.has(curT) || SOLID.has(curT) || curT === T.FLOWER || curT === T.DARKGRASS) a.grid[i] = a.floor[i] || T.GRASS;
      const prop = { type: 'sign', x: s.x, y: s.y, px: s.x * TILE, py: s.y * TILE, sortY: (s.y + 1) * TILE, text: s.text };
      a.props.push(prop); a.signMap[s.x + ',' + s.y] = prop;
      addPropBlock(a, 'sign', s.x, s.y);
    }
    // NPCs
    for (const id of Object.keys(D.NPCS)) {
      const def = D.NPCS[id];
      let tx, ty;
      if (def.area) { if (def.area !== a.id || !def.pos) continue; tx = def.pos.x; ty = def.pos.y; }
      else if (def.town && t && def.town === t.id && def.spot) { const sp = C && C.spots[def.spot]; if (!sp) continue; tx = sp[0]; ty = sp[1]; }
      else continue;
      const i = ty * w + tx, curT = a.grid[i];
      if (TALL_IDS.has(curT) || SOLID.has(curT) || curT === T.FLOWER || curT === T.DARKGRASS) a.grid[i] = a.floor[i] || T.GRASS;
      const npc = { id, def, x: tx, y: ty, px: tx * TILE, py: ty * TILE, dir: def.facing || 'down', look: def.look || 'traveler', name: def.name, role: def.role, sortY: (ty + 1) * TILE };
      a.npcs.push(npc); a.npcMap[tx + ',' + ty] = npc;
    }
    // Wegweiser-Minibosse: vorhandene Monsterarten als Platzhalter, je einer pro Stadt
    for (const mb of (D.MINIBOSSES || [])) {
      if (mb.town !== a.id || !t) continue;
      const [tx, ty] = mb.pos;
      if (!inA(a, tx, ty)) continue;
      const i = ty * w + tx, curT = a.grid[i];
      if (TALL_IDS.has(curT) || SOLID.has(curT) || curT === T.FLOWER || curT === T.DARKGRASS) a.grid[i] = a.floor[i] || T.STREET;
      // Das Umfeld des Bosses bleibt sicher, damit keine wilden Monster direkt daneben stören.
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { if (inA(a, tx + ox, ty + oy)) a.safe[(ty + oy) * w + tx + ox] = 1; }
      const npc = { id: mb.id, def: mb, x: tx, y: ty, px: tx * TILE, py: ty * TILE, dir: 'down', look: 'traveler', name: mb.name, role: 'miniboss', sortY: (ty + 1) * TILE };
      a.npcs.push(npc); a.npcMap[tx + ',' + ty] = npc;
    }
    placeRares(a);
  }

  // 0.26.0: Platziert die besonderen Elie-Gegner. Routen: am Wegrand neben der Straße, damit der Weg frei bleibt.
  // Städte: sucht einen freien, begehbaren Platz rund um townAnchor, fern von Ausgängen, NPCs, Brunnen und Häusern.
  function placeRares(a) {
    a.rareSpots = [];
    const w = a.w, h = a.h, t = a.town, C = t && NB.Cities ? NB.Cities[t.id] : null;
    const rareList = Object.keys(RARES).map((k) => RARES[k]).filter((r) => r.area === a.id);
    if (!rareList.length) return;
    const takenBySpot = (x, y) => a.rareSpots.some((r) => Math.abs(r.x - x) <= 2 && Math.abs(r.y - y) <= 2);
    const nearExit = (x, y) => { for (const key of Object.keys(a.exits || {})) { const [ex, ey] = key.split(',').map(Number); if (Math.abs(ex - x) <= 1 && Math.abs(ey - y) <= 1) return true; } return false; };
    const npcNear = (x, y) => { for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) if (a.npcMap[(x + ox) + ',' + (y + oy)]) return true; return false; };
    for (const r of rareList) {
      let bx = -1, by = -1;
      if (a.routeInfo) {
        const cx = a.routeInfo.cx, L = cx.length, vert = a.routeInfo.vertical;
        const xy = (tt, kk) => (vert ? [kk, tt] : [tt, kk]);
        const tt = clamp(Math.round((r.rareT == null ? 0.5 : r.rareT) * (L - 1)), 6, L - 7);
        const c = cx[tt];
        for (const [k, roadK] of [[c - 1, c], [c + 2, c + 1], [c - 2, c], [c + 3, c + 1], [c - 3, c], [c + 4, c + 1]]) {
          const [x, y] = xy(tt, k), [rx, ry] = xy(tt, roadK);
          if (!inA(a, x, y) || !inA(a, rx, ry)) continue;
          if (x < 2 || y < 2 || x >= w - 2 || y >= h - 2) continue;
          if (!isPathId(a.grid[ry * w + rx])) continue;
          const i = y * w + x, ttile = a.grid[i];
          if (ttile === T.WATER || ttile === T.ICE || ttile === T.LAVA || ttile === T.CLIFF || ttile === T.CWALL || ttile === T.BUILDING || ttile === T.BRIDGE) continue;
          if (a.signMap[x + ',' + y] || a.signMap[rx + ',' + ry] || a.npcMap[x + ',' + y]) continue;
          if (a.block && a.block.has(x + ',' + y)) continue;
          bx = x; by = y; break;
        }
      } else {
        const an = r.townAnchor || [16, 16];
        for (let rad = 0; rad <= 12 && bx < 0; rad++) {
          for (let oy = -rad; oy <= rad && bx < 0; oy++) for (let ox = -rad; ox <= rad && bx < 0; ox++) {
            if (Math.max(Math.abs(ox), Math.abs(oy)) !== rad) continue;
            const x = an[0] + ox, y = an[1] + oy;
            if (x < 2 || y < 2 || x >= w - 2 || y >= h - 2) continue;
            const i = y * w + x, ttile = a.grid[i];
            if (SOLID.has(ttile) || TALL_IDS.has(ttile) || ttile === T.BUILDING) continue;
            if (a.houseBase && a.houseBase[i]) continue;
            if (a.block && a.block.has(x + ',' + y)) continue;
            if (a.signMap[x + ',' + y] || npcNear(x, y) || nearExit(x, y) || takenBySpot(x, y)) continue;
            if (C && C.fountain && Math.abs(x - C.fountain[0]) <= 1 && Math.abs(y - C.fountain[1]) <= 1) continue;
            let onDragon = false;
            for (const dk of Object.keys(DRAGONS)) if (DRAGONS[dk].town === (t && t.id) && DRAGONS[dk].block.some(([dx2, dy2]) => dx2 === x && dy2 === y)) onDragon = true;
            if (onDragon) continue;
            let nbrs = 0;
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
              const nx = x + dx, ny = y + dy; if (!inA(a, nx, ny) || nearExit(nx, ny)) continue;
              const ni = ny * w + nx, nt = a.grid[ni];
              if (SOLID.has(nt) || TALL_IDS.has(nt) || nt === T.BUILDING || (a.houseBase && a.houseBase[ni]) || (a.block && a.block.has(nx + ',' + ny)) || a.npcMap[nx + ',' + ny]) continue;
              nbrs++;
            }
            if (nbrs < 2) continue;
            bx = x; by = y;
          }
        }
      }
      if (bx < 0) { if (window.console) console.warn('Rare ' + r.key + ' konnte in ' + a.id + ' nicht platziert werden.'); continue; }
      const i = by * w + bx;
      a.grid[i] = a.floor[i] || (t ? T.STREET : T.PATH);
      if (a.zones) a.zones[i] = null;
      if (a.props && a.props.length) a.props = a.props.filter((p) => !(p.x === bx && p.y === by && p.type === 'prop'));
      if (a.block) a.block.delete(bx + ',' + by);
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) if (inA(a, bx + ox, by + oy)) a.safe[(by + oy) * w + bx + ox] = 1;
      a.rareSpots.push({ rare: r, x: bx, y: by });
    }
  }

  /* ===== AUFBAU & GEBIETSWECHSEL ===== */
  World.build = function () {
    areas = {};
    for (const id of Object.keys(AREA_DEFS)) {
      const def = AREA_DEFS[id], a = newArea(def);
      if (def.kind === 'town') buildTown(a);
      else if (def.kind === 'route') buildRoute(a);
      else if (def.kind === 'castle') buildCastle(a);
      finalizeArea(a);
      areas[id] = a;
    }
    World.setArea('nebelhain');
  };
  World.setArea = function (id) {
    const a = areas[id] || areas.nebelhain;
    cur = a;
    grid = a.grid; floorGrid = a.floor; zoneGrid = a.zones; mixGrid = a.mix;
    houses = a.houses; props = a.props; npcs = a.npcs; npcAtMap = a.npcMap; signAtMap = a.signMap;
    World.areaId = a.id;
    World.W = a.w; World.H = a.h; World.pxW = a.w * TILE; World.pxH = a.h * TILE;
    return a;
  };
  World.hasArea = (id) => !!(areas && areas[id]);
  World.exitAt = (x, y) => (cur.exits[x + ',' + y] || null);
  World.exitsText = function () {
    const a = cur, seen = [];
    const dirs = { up: 'Norden', down: 'Süden', left: 'Westen', right: 'Osten' };
    for (const key of Object.keys(a.exits)) {
      const [x, y] = key.split(',').map(Number);
      const d = x === 0 ? 'left' : x === a.w - 1 ? 'right' : y === 0 ? 'up' : 'down';
      const label = dirs[d] + ' → ' + AREA_DEFS[a.exits[key].area].name;
      if (seen.indexOf(label) < 0) seen.push(label);
    }
    return seen.length ? 'Ausgänge: ' + seen.join(' · ') : 'Keine Ausgänge.';
  };

  /* ===== ABFRAGEN ===== */
  World.tileAt = (x, y) => aGet(cur, x, y);
  World.inBounds = (x, y) => inA(cur, x, y);
  World.TALL_IDS = TALL_IDS;
  World.PROP_FOOT = PROP_FOOT; World.HOUSE_FOOT = HOUSE_FOOT;
  World.GATE_POS = GATE_POS; World.GATE_TILES = GATE_TILES; World.OSTTOR_POS = OSTTOR_POS; World.OSTTOR_TILES = OSTTOR_TILES; World.UGIN_POS = UGIN_POS;
  World.TIAMAT_POS = TIAMAT_POS; World.TIAMAT_BLOCK = TIAMAT_BLOCK; World.DRAGONS = DRAGONS; World.RARES = RARES; World.CASTLE_IDS = CASTLE_IDS;
  World.dragonInTown = (townId) => { for (const k of Object.keys(DRAGONS)) if (DRAGONS[k].town === townId) return DRAGONS[k]; return null; };
  World.rareSpots = () => (cur && cur.rareSpots) || [];
  World.rareAt = (x, y) => { const r = ((cur && cur.rareSpots) || []).find((rr) => rr.x === x && rr.y === y); return r ? r.rare : null; };
  World.townAt = (x, y) => townRectAt(cur, x, y);
  World.zoneAt = (x, y) => (inA(cur, x, y) ? (zoneGrid[y * cur.w + x] || null) : null);
  World.npcAt = (x, y) => npcAtMap[x + ',' + y] || null;
  World.signAt = (x, y) => signAtMap[x + ',' + y] || null;
  World.getNpcs = () => npcs;
  World.getHouses = () => houses;
  World.getProps = () => props;
  World.getSigns = () => props.filter((p) => p.type === 'sign');
  World.encounterAt = function (x, y) {
    if (!inA(cur, x, y)) return null;
    const i = y * cur.w + x;
    if (cur.def.kind === 'castle') {
      // Im Schloss lauern Monster auf jedem freien Boden – ohne Gras. Nur Treppen, Türen und Figuren bleiben sicher.
      if (cur.safe[i] || cur.block.has(x + ',' + y)) return null;
      const t = grid[i];
      if ((t === T.CFLOOR || t === T.CCARPET || t === T.ROOF) && zoneGrid[i] && D.ZONES[zoneGrid[i]]) return zoneGrid[i];
      return null;
    }
    if (!TALL_IDS.has(grid[i])) return null;
    const z = zoneGrid[i];
    return (z && D.ZONES[z]) ? z : null;
  };
  // 0.27.0: Zufalls-Encounter nur in Ravenshollow. Begehbarer Stadtboden (Kopfsteinpflaster der Straßen und Gassen,
  // Marktplatz) außerhalb der Schutzzonen, ohne Dächer, Requisiten, Figuren und Ausgänge.
  World.townEncounterAt = function (x, y) {
    if (!cur || cur.id !== 'nebelhain' || !cur.town) return false;
    if (!inA(cur, x, y)) return false;
    const i = y * cur.w + x, t = grid[i];
    if (t !== T.STREET && t !== T.PLAZA) return false;
    if (cur.safe[i] || cur.block.has(x + ',' + y)) return false;
    if (cur.exits[x + ',' + y]) return false;
    return true;
  };
  World.isCastle = () => !!(cur && cur.def.kind === 'castle');
  World.locationName = () => cur.name;
  World.zoneName = function (x, y) {
    const a = cur;
    if (a.town) return a.def.theme;
    if (a.def.kind === 'castle') return 'schloss';
    const i = clamp(Math.floor(y), 0, a.h - 1) * a.w + clamp(Math.floor(x), 0, a.w - 1);
    return (mixGrid[i] / 255) > 0.5 ? a.def.bx : a.def.ax;
  };
  World.blocked = function (x, y, state) {
    if (!inA(cur, x, y)) return true;
    const i = y * cur.w + x, t = grid[i], key = x + ',' + y;
    if (cur.houseBase && cur.houseBase[i]) return true;
    // Obere Hausreihen (Fassade/Dach) sind begehbar – dort steht die Figur hinter dem Haus und wird von ihm verdeckt.
    if (t !== T.BUILDING && SOLID.has(t)) return true;
    if (cur.block && cur.block.has(key)) return true;
    if (x < 1 || y < 1 || x >= cur.w - 1 || y >= cur.h - 1) {
      if (!cur.exits[key]) return true;
    }
    const fl = (state && state.flags) || {};
    if (cur.id === 'graugrat' && !fl.nebelschleierOpen) { for (const [gx, gy] of GATE_TILES) if (gx === x && gy === y) return true; }
    if (cur.id === 'nebelhain' && !fl.osttorOpen) { for (const [gx, gy] of OSTTOR_TILES) if (gx === x && gy === y) return true; }
    if (cur.id === 'schloss_dach' && !fl.bossDefeated) { for (const [hx, hy] of TIAMAT_BLOCK) if (hx === x && hy === y) return true; }
    if (cur.town) {
      const dr = World.dragonInTown(cur.town.id);
      if (dr && !fl[dr.flag]) { for (const [dx2, dy2] of dr.block) if (dx2 === x && dy2 === y) return true; }
    }
    if (cur.id === 'nebelhain' && !fl.uginDefeated && x === UGIN_POS.x && y === UGIN_POS.y) return true;
    if (cur.rareSpots) for (const rr of cur.rareSpots) if (!fl[rr.rare.flag] && rr.x === x && rr.y === y) return true;
    // Fortschritts-Ausgang einer Stadt: bleibt versperrt, bis ihr Wegweiser-Miniboss besiegt ist.
    if (cur.town && cur.exits[key]) {
      const ex = cur.exits[key];
      const mb = (D.MINIBOSSES || []).find((b) => b.town === cur.id && b.nextArea === ex.area);
      if (mb && !fl[mb.flag]) return true;
    }
    if (npcAtMap[x + ',' + y]) return true;
    return false;
  };
  World.townSpawn = function (townId) {
    const t = D.TOWNS[townId] || D.TOWNS.nebelhain;
    return { area: t.id, x: t.spawn.x, y: t.spawn.y, dir: t.spawn.dir || 'up' };
  };
  World.tallTile = (x, y) => inA(cur, x, y) && TALL_IDS.has(grid[y * cur.w + x]);

  /* ===== ZEICHNEN ===== */
  // Desktop bleibt 480x270; auf schmalen Handy-Bildschirmen näher heranzoomen, damit Figuren, Türen und Requisiten gut erkennbar sind.
  // Hochformat auf dem Handy: Die Sicht füllt die ganze Bildschirmfläche, folgt dem Seitenverhältnis des Geräts und wird nie verzerrt.
  let VIEW_W = 480, VIEW_H = 270, VIEW_PORTRAIT = false;
  function updateViewMetrics(canvas) {
    const win = typeof window !== 'undefined' ? window : null;
    if (!win) { VIEW_W = 480; VIEW_H = 270; VIEW_PORTRAIT = false; return; }
    const coarse = !!(win.matchMedia && win.matchMedia('(pointer: coarse)').matches);
    const cw = (canvas && canvas.clientWidth) || win.innerWidth || 480;
    const ch = (canvas && canvas.clientHeight) || win.innerHeight || 270;
    const aspect = cw / Math.max(1, ch);
    if (aspect < 0.85 && (coarse || cw <= 820)) {
      // Hochformat: etwa 13 Kacheln in der Breite, die Höhe nutzt den Bildschirm (höchstens die Kartenhöhe, damit kein leerer Rand entsteht).
      let vh = Math.max(300, ch / 2);
      if (cur && cur.h) vh = Math.min(vh, cur.h * TILE);
      VIEW_H = Math.max(200, Math.round(vh));
      VIEW_W = Math.max(160, Math.round(VIEW_H * aspect));
      VIEW_PORTRAIT = true;
    } else {
      const narrow = win.innerWidth <= 760 || (win.innerHeight <= 460 && coarse);
      VIEW_W = narrow ? 368 : 480;
      VIEW_H = narrow ? 207 : 270;
      VIEW_PORTRAIT = false;
    }
  }
  function camFor(player) {
    const tx = player.px + 8 - VIEW_W / 2, ty = player.py + 8 - VIEW_H / 2;
    return { x: Math.round(Math.max(0, Math.min(Math.max(0, cur.w * TILE - VIEW_W), tx))), y: Math.round(Math.max(0, Math.min(Math.max(0, cur.h * TILE - VIEW_H), ty))) };
  }
  World.camFor = function (player, canvas) {
    updateViewMetrics(canvas);
    return camFor(player);
  };

  function drawSign(ctx, cam, prop) {
    const spec = NB.Art.objects.signSize;
    const dw = spec ? spec.dw : NB.Art.objects.sign.width, dh = spec ? spec.dh : NB.Art.objects.sign.height;
    const sx = Math.round(prop.px + 8 - dw / 2 - cam.x), sy = Math.round(prop.py + 16 - dh - cam.y);
    if (sx < -dw || sy < -dh || sx > VIEW_W + 8 || sy > VIEW_H + 8) return;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(NB.Art.objects.sign, sx, sy, dw, dh);
  }

  const EDGE_GROUP = {};
  for (const id of [T.PATH, T.SNOW_PATH, T.RIFT_PATH, T.PLAZA, T.SNOW_PLAZA, T.BOARDWALK, T.HEATH_STREET, T.ASH_STREET, T.MYCEL_STREET]) EDGE_GROUP[id] = 'walk';
  for (const id of [T.WATER, T.ICE, T.LAVA]) EDGE_GROUP[id] = 'water';
  const EDGE_IDS = new Set([T.PATH, T.SNOW_PATH, T.RIFT_PATH, T.WATER, T.ICE, T.LAVA, T.PLAZA, T.SNOW_PLAZA, T.BOARDWALK, T.HEATH_STREET, T.ASH_STREET, T.MYCEL_STREET]);
  function edgeMask(id, x, y) {
    const g = EDGE_GROUP[id]; if (!g) return 0;
    let m = 0;
    if (EDGE_GROUP[aGet(cur, x, y - 1)] !== g) m |= 1;
    if (EDGE_GROUP[aGet(cur, x + 1, y)] !== g) m |= 2;
    if (EDGE_GROUP[aGet(cur, x, y + 1)] !== g) m |= 4;
    if (EDGE_GROUP[aGet(cur, x - 1, y)] !== g) m |= 8;
    return m;
  }
  // Offene Kanten des hohen Grases (N=1, O=2, S=4, W=8), damit der Saum zur Umgebung ausfranst
  function tallEdgeMask(a, x, y) {
    const w = a.w, h = a.h, g = a.grid;
    const isTall = (xx, yy) => xx >= 0 && yy >= 0 && xx < w && yy < h && TALL_IDS.has(g[yy * w + xx]);
    let m = 0;
    if (!isTall(x, y - 1)) m |= 1;
    if (!isTall(x + 1, y)) m |= 2;
    if (!isTall(x, y + 1)) m |= 4;
    if (!isTall(x - 1, y)) m |= 8;
    return m;
  }
  // Thema einer Kachel: hohes Gras hat eine eigene Zone, Routen wechseln das Biom, Städte haben ein Stadt-Thema
  function tileTheme(a, i) {
    if (zoneGrid[i]) return zoneGrid[i];
    const d = a.def;
    if (!d) return '';
    if (d.kind === 'route') return (mixGrid && mixGrid[i] > 127 ? d.bx : d.ax) || '';
    return d.theme || '';
  }
  // Baum-Nachbarn (N=1, O=2, S=4, W=8): gesetzt, wenn dort ebenfalls ein Baum steht
  function treeEdgeMask(a, x, y) {
    let m = 0;
    if (aGet(a, x, y - 1) === T.TREE) m |= 1;
    if (aGet(a, x + 1, y) === T.TREE) m |= 2;
    if (aGet(a, x, y + 1) === T.TREE) m |= 4;
    if (aGet(a, x - 1, y) === T.TREE) m |= 8;
    return m;
  }
  function drawShadow(ctx, cx, cy, rx, ry) {
    ctx.fillStyle = 'rgba(10, 8, 24, 0.28)';
    const rxx = rx || 6, ryy = ry || 2;
    for (let dy = -ryy; dy <= ryy; dy++) {
      const k = Math.sqrt(Math.max(0, 1 - (dy * dy) / (ryy * ryy + 0.001)));
      ctx.fillRect(Math.round(cx - rxx * k), Math.round(cy + dy), Math.max(1, Math.round(rxx * k * 2)), 1);
    }
  }

  World.draw = function (ctx, t, player, state) {
    const a = cur, w = a.w, h = a.h;
    const canvas = ctx.canvas;
    // Bildschirmgröße und Drehung bei jedem Bild neu prüfen: Hochformat bekommt eine eigene Zeichenfläche im Geräte-Seitenverhältnis.
    updateViewMetrics(canvas);
    if (VIEW_PORTRAIT) {
      const pw = Math.round(VIEW_W * HD), ph = Math.round(VIEW_H * HD);
      if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    } else if (canvas.width !== 480 * HD || canvas.height !== 270 * HD) {
      canvas.width = 480 * HD; canvas.height = 270 * HD;
    }
    ctx.imageSmoothingEnabled = false;
    const cam = camFor(player);
    const scaleX = canvas.width / VIEW_W, scaleY = canvas.height / VIEW_H;
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0); // HD + Handy-Zoom in logischen Pixeln
    const flags = (state && state.flags) || {};
    const x0 = Math.max(0, Math.floor(cam.x / TILE)), y0 = Math.max(0, Math.floor(cam.y / TILE));
    const x1 = Math.min(w - 1, Math.floor((cam.x + VIEW_W) / TILE)), y1 = Math.min(h - 1, Math.floor((cam.y + VIEW_H) / TILE));
    const animWave = Math.floor(t / 380), waterWave = Math.floor(t / 480);
    const anyTall = Math.floor(t / 520);
    // 1) Kacheln (32x32-Pixelkunst, 1:1 in das 16x16-Feld gezeichnet) mit Kanten und Deko
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * w + x;
      const id = grid[i];
      let drawId = id;
      if (id === T.BUILDING) drawId = T.STREET;
      const arr = NB.Art.tiles[drawId] || NB.Art.tiles[T.GRASS];
      let v = Math.floor(hash(x * 13 + 5, y * 17 + 9) * arr.length) % arr.length;
      if (TALL_IDS.has(id)) v = Math.abs((anyTall + x * 2 + y) % arr.length);
      else if (id === T.WATER || id === T.ICE) v = Math.abs((waterWave + x + y * 2) % arr.length);
      const dx = x * TILE - cam.x, dy = y * TILE - cam.y;
      const wa = NB.WorldAssets, themeNow = tileTheme(a, i);
      // Hohes Gras: PixelLab-Bodenkachel + passende Halme, an offenen Rändern weich ausgefranst
      const tg = TALL_IDS.has(id) && wa && wa.tallGrass ? wa.tallGrass[themeNow] : null;
      if (tg && tg.tallTile === id) {
        const bArr = NB.Art.tiles[tg.floorTile] || NB.Art.tiles[T.GRASS];
        ctx.drawImage(bArr[Math.floor(hash(x * 13 + 5, y * 17 + 9) * bArr.length) % bArr.length], dx, dy, TILE, TILE);
        const frames = tg.frames[Math.abs((anyTall + x * 2 + y) % tg.frames.length)];
        ctx.drawImage(frames[tallEdgeMask(a, x, y)], dx, dy, TILE, TILE);
        continue;
      }
      // Bäume: PixelLab-Boden + transparente Krone; zu Nachbarbäumen reicht sie bis zum Rand, sonst franst sie aus
      const tr = id === T.TREE && wa && wa.trees ? wa.trees[themeNow] : null;
      if (tr) {
        const bArr = NB.Art.tiles[floorGrid[i] || T.GRASS] || NB.Art.tiles[T.GRASS];
        ctx.drawImage(bArr[Math.floor(hash(x * 7 + 2, y * 11 + 4) * bArr.length) % bArr.length], dx, dy, TILE, TILE);
        const m = treeEdgeMask(a, x, y);
        const tv = Math.floor(hash(x * 13 + 5, y * 17 + 9) * tr.frames.length) % tr.frames.length;
        if (!(m & 4)) ctx.drawImage(tr.trunk, dx, dy, TILE, TILE);
        ctx.drawImage(tr.frames[tv][m], dx, dy, TILE, TILE);
        continue;
      }
      // Leuchtpilze (T.MUSH in Toadwick): Myzel-Boden + transparenter Pilz statt eckiger Kachel
      if (id === T.MUSH && wa && wa.mush) {
        const bArr = NB.Art.tiles[T.MYCEL] || NB.Art.tiles[T.GRASS];
        ctx.drawImage(bArr[Math.floor(hash(x * 13 + 5, y * 17 + 9) * bArr.length) % bArr.length], dx, dy, TILE, TILE);
        ctx.drawImage(wa.mush[Math.floor(hash(x * 11 + 3, y * 19 + 7) * wa.mush.length) % wa.mush.length], dx, dy, TILE, TILE);
        continue;
      }
      // Wiesenblumen auf Routen: Wiesenboden + kleine transparente Blumen
      if (id === T.FLOWER && wa && wa.flowers && wa.tiles[T.GRASS] && themeNow === 'wiesen') {
        const bArr = NB.Art.tiles[T.GRASS];
        ctx.drawImage(bArr[Math.floor(hash(x * 13 + 5, y * 17 + 9) * bArr.length) % bArr.length], dx, dy, TILE, TILE);
        ctx.drawImage(wa.flowers[Math.floor(hash(x * 7 + 1, y * 11 + 3) * wa.flowers.length) % wa.flowers.length], dx, dy, TILE, TILE);
        continue;
      }
      const canopyArr = id === T.TREE && aGet(a, x, y + 1) === T.TREE && NB.Art.canopy[id] ? NB.Art.canopy[id] : null;
      if (id === T.TREE || id === T.ROCK || id === T.SNOW_TREE || id === T.CLIFF) {
        const bArr = NB.Art.tiles[floorGrid[i] || T.GRASS] || NB.Art.tiles[T.GRASS];
        ctx.drawImage(bArr[Math.floor(hash(x * 7 + 2, y * 11 + 4) * bArr.length) % bArr.length], dx, dy, TILE, TILE);
      }
      if (canopyArr) { ctx.drawImage(canopyArr[v % canopyArr.length], dx, dy, TILE, TILE); continue; }
      ctx.drawImage(arr[v], dx, dy, TILE, TILE);
      if (EDGE_IDS.has(id)) {
        const m = edgeMask(id, x, y);
        if (m) {
          if (NB.WorldAssets && NB.WorldAssets.tiles[drawId]) {
            // Dezente, kontrastreiche Mondlicht-/Uferkante statt doppeltem Abdunkeln auf PixelLab-Kacheln
            const isLiquid = (id === T.WATER || id === T.ICE || id === T.LAVA);
            ctx.fillStyle = isLiquid ? (id === T.LAVA ? 'rgba(255,168,72,0.52)' : 'rgba(130,200,235,0.42)') : 'rgba(195,212,240,0.28)';
            if (m & 1) ctx.fillRect(dx, dy, TILE, 1);
            if (m & 4) ctx.fillRect(dx, dy + TILE - 1, TILE, 1);
            if (m & 8) ctx.fillRect(dx, dy, 1, TILE);
            if (m & 2) ctx.fillRect(dx + TILE - 1, dy, 1, TILE);
          } else {
            ctx.drawImage(NB.Art.edgeTile(id, m), dx, dy, TILE, TILE);
          }
        }
      }
      if (id !== T.BUILDING && !(NB.WorldAssets && NB.WorldAssets.tiles[drawId])) {
        const dec = NB.Art.decor[drawId];
        if (dec && dec.length) {
          const dh = hash(x * 19 + 3, y * 23 + 7);
          if (dh > 0.77) ctx.drawImage(dec[Math.floor(hash(x * 7 + 1, y * 13 + 5) * dec.length) % dec.length], dx, dy, TILE, TILE);
        }
      }
    }
    // 1a) Leuchtende Wegweiser-Pfeile an offenen Gebietsausgängen (auf dem Handy sofort sichtbar)
    for (const key of Object.keys(a.exits)) {
      const [ex, ey] = key.split(',').map(Number);
      if (a.id === 'graugrat' && !flags.nebelschleierOpen && ey === 0) continue;
      if (a.id === 'nebelhain' && !flags.osttorOpen && ex === a.w - 1) continue;
      // Wegweiser-Miniboss noch offen: kein Wegweiser-Pfeil am gesperrten Fortschritts-Ausgang.
      if (a.town) { const gmb = (D.MINIBOSSES || []).find((b) => b.town === a.id); if (gmb && !flags[gmb.flag] && a.exits[key].area === gmb.nextArea) continue; }
      const sx = ex * TILE - cam.x, sy = ey * TILE - cam.y;
      if (sx < -20 || sy < -20 || sx > VIEW_W + 20 || sy > VIEW_H + 20) continue;
      const pulse = 0.55 + 0.45 * Math.sin(t / 300 + ex + ey), bob = Math.sin(t / 280) * 1.5;
      ctx.save(); ctx.globalAlpha = pulse; ctx.fillStyle = '#ffe28a';
      const cx2 = sx + 8, cy2 = sy + 8;
      if (ey === 0) { ctx.fillRect(Math.round(cx2 - 2), Math.round(cy2 - 2 + bob), 4, 2); ctx.fillRect(Math.round(cx2 - 1), Math.round(cy2 - 4 + bob), 2, 2); }
      else if (ey === a.h - 1) { ctx.fillRect(Math.round(cx2 - 2), Math.round(cy2 - bob), 4, 2); ctx.fillRect(Math.round(cx2 - 1), Math.round(cy2 + 2 - bob), 2, 2); }
      else if (ex === 0) { ctx.fillRect(Math.round(cx2 - 2 + bob), Math.round(cy2 - 2), 2, 4); ctx.fillRect(Math.round(cx2 - 4 + bob), Math.round(cy2 - 1), 2, 2); }
      else if (ex === a.w - 1) { ctx.fillRect(Math.round(cx2 - bob), Math.round(cy2 - 2), 2, 4); ctx.fillRect(Math.round(cx2 + 2 - bob), Math.round(cy2 - 1), 2, 2); }
      ctx.restore();
    }
    // 1b) Warme Lichtkreise der Laternen, Fenster und der Nebelquelle auf dem Boden
    const lights = a.lights || [], V = NB.Art.VIC;
    if (lights.length && V) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const L of lights) {
        const lx = L.x - cam.x, ly = L.y - cam.y;
        if (lx < -L.r || ly < -L.r || lx > VIEW_W + L.r || ly > VIEW_H + L.r) continue;
        const pulse = 0.84 + 0.16 * Math.sin(t / 190 + L.ph * 5);
        ctx.globalAlpha = L.a * pulse;
        ctx.drawImage(L.cool ? V.lightCool : V.lightWarm, Math.round(lx - L.r), Math.round(ly - L.r), L.r * 2, L.r * 2);
      }
      ctx.restore();
    }
    // 2) Objekte, Figuren und Spieler nach Fußposition sortieren
    const items = [];
    for (const hs of houses) items.push({ y: hs.sortY, kind: 'house', h: hs });
    for (const p of props) {
      if (p.type === 'gate') { if ((p.gate === 'osttor' && a.id === 'nebelhain' && !flags.osttorOpen) || (!p.gate && a.id === 'graugrat' && !flags.nebelschleierOpen)) items.push({ y: p.sortY, kind: 'gate', p }); }
      else if (p.type === 'fountain') items.push({ y: p.sortY, kind: 'fountain', p });
      else if (p.type === 'sign') items.push({ y: p.sortY, kind: 'sign', p });
      else if (p.type === 'lamp') items.push({ y: p.sortY, kind: 'lamp', p });
      else if (p.type === 'prop') items.push({ y: p.sortY, kind: 'prop', p });
    }
    for (const n of npcs) items.push({ y: n.sortY, kind: 'npc', n });
    if (a.id === 'schloss_dach' && !flags.bossDefeated) items.push({ y: (TIAMAT_POS.y + 1) * TILE, kind: 'boss' });
    if (a.id === 'nebelhain' && !flags.uginDefeated) items.push({ y: (UGIN_POS.y + 1) * TILE, kind: 'ugin' });
    const townDragon = a.town ? World.dragonInTown(a.town.id) : null;
    if (townDragon && !flags[townDragon.flag]) items.push({ y: (townDragon.y + 1) * TILE, kind: 'dragon', dr: townDragon });
    for (const rr of (a.rareSpots || [])) if (!flags[rr.rare.flag]) items.push({ y: (rr.y + 1) * TILE, kind: 'rare', rr });
    items.push({ y: player.py + 16, kind: 'player' });
    items.sort((p, q) => p.y - q.y);
    for (const it of items) {
      if (it.kind === 'house') {
        const c = NB.Art.objects.houses[it.h.style] || NB.Art.objects.houses.red;
        if (c) {
          const hw = it.h.cols * TILE, hh = it.h.rows * TILE + (it.h.offY || 0);
          const hx = it.h.px - cam.x, hy = it.h.py - cam.y - (it.h.offY || 0);
          if (hx > -hw && hy > -hh && hx < VIEW_W + 16 && hy < VIEW_H + 16) {
            if (c instanceof HTMLImageElement) {
              const natW = c.naturalWidth || c.width, natH = c.naturalHeight || c.height;
              if (it.h.landmark || !natW || !natH) ctx.drawImage(c, hx, hy, hw, hh);
              else {
                // Seitenverhältnis halten: schmale (3 Spalten) Häuser werden sonst in die Breite gequetscht
                const dh = Math.round(hw * natH / natW);
                if (dh === hh) ctx.drawImage(c, hx, hy, hw, hh);
                else ctx.drawImage(c, hx, hy + (hh - dh), hw, dh);
              }
            } else ctx.drawImage(c, hx, hy);
          }
        }
      } else if (it.kind === 'fountain') {
        const f = Math.floor(t / 500) % 2, sz = NB.Art.objects.fountainSize;
        const dw = sz ? sz.dw : 32, dh = sz ? sz.dh : 32;
        const sx = it.p.px + 16 - dw / 2 - cam.x, sy = it.p.py + 32 - dh - cam.y;
        if (sx > -dw - 8 && sy > -dh - 8 && sx < VIEW_W + 8 && sy < VIEW_H + 8) {
          ctx.drawImage(NB.Art.objects.fountain[f], Math.round(sx), Math.round(sy), dw, dh);
          for (let k = 0; k < 4; k++) {
            const ph = (t / 650 + k * 0.27) % 1; const gx = sx + 8 + k * 6 + Math.sin(t / 400 + k * 2.1) * 3, gy = sy + dh * 0.45 - ph * 14;
            ctx.fillStyle = k % 2 ? '#d8fff6' : '#fff2b0'; ctx.fillRect(Math.round(gx), Math.round(gy), 2, 2);
          }
        }
      } else if (it.kind === 'sign') {
        drawSign(ctx, cam, it.p);
      } else if (it.kind === 'lamp') {
        const p = it.p, sx = p.px - cam.x, sy = p.py - cam.y;
        if (sx > -24 && sy > -50 && sx < VIEW_W + 24 && sy < VIEW_H + 24 && V) {
          const f = Math.floor(t / 150 + p.ph * 3) % 2, sz = V.lampSize;
          const dw = sz ? sz.dw : 12, dh = sz ? sz.dh : 28;
          drawShadow(ctx, sx, sy - 1, 5, 1.5);
          ctx.drawImage(V.lamp[(f + 2) % 2], Math.round(sx - dw / 2), Math.round(sy - dh), dw, dh);
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.46 + 0.2 * Math.sin(t / 130 + p.ph * 9);
          ctx.drawImage(V.lightWarm, Math.round(sx - 24), Math.round(sy - dh - 14), 48, 48); ctx.restore();
        }
      } else if (it.kind === 'prop') {
        const p = it.p, c = V && V.props && V.props[p.key];
        if (c) {
          const spec = c.plProp;
          const dw = spec ? spec.dw : c.width, dh = spec ? spec.dh : c.height;
          const sx = p.px + 8 - dw / 2 - cam.x, sy = p.py + 16 - dh - cam.y;
          if (sx > -dw && sy > -dh && sx < VIEW_W + dw && sy < VIEW_H + 32) {
            drawShadow(ctx, p.px + 8 - cam.x, p.py + 14 - cam.y, Math.min(20, Math.max(5, dw * 0.3)), Math.max(2, Math.min(5, dw * 0.08)));
            ctx.drawImage(c, Math.round(sx), Math.round(sy), dw, dh);
            if (p.key === 'torch') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.38 + 0.16 * Math.sin(t / 140 + p.x * 3.1 + p.y); ctx.drawImage(V.lightWarm, Math.round(p.px - 26 - cam.x), Math.round(p.py - 42 - cam.y), 68, 68); ctx.restore(); }
            if (p.key === 'lavaVent') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.26 + 0.14 * Math.sin(t / 220 + p.x + p.y); ctx.drawImage(V.lightWarm, Math.round(p.px - 18 - cam.x), Math.round(p.py - 20 - cam.y), 52, 52); ctx.restore(); }
            if (p.key === 'scarecrow') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.3 + 0.14 * Math.sin(t / 170 + p.x * 2); ctx.drawImage(V.lightWarm, Math.round(p.px - 6 - cam.x), Math.round(p.py - 22 - cam.y), 36, 36); ctx.restore(); }
            if (p.key === 'crystals' || p.key === 'obelisk' || p.key === 'mushroomTree') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.18 + 0.1 * Math.sin(t / 320 + p.x + p.y); ctx.drawImage(V.lightCool, Math.round(p.px - 20 - cam.x), Math.round(p.py - 32 - cam.y), 56, 56); ctx.restore(); }
          }
        }
      } else if (it.kind === 'dragon') {
        const dr = it.dr, groundY = (dr.y + 1) * TILE - cam.y, half = DRAGON_SIZE / 2;
        const sx = dr.x * TILE + 8 - half - cam.x, sy = Math.max(2, groundY - DRAGON_SIZE);
        if (sx > -DRAGON_SIZE - 24 && sy > -DRAGON_SIZE - 24 && sx < VIEW_W + 30 && sy < VIEW_H + 16) {
          const f = Math.floor(t / 120) % 9, pulse = 0.5 + 0.3 * Math.sin(t / 260);
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.3 * pulse; ctx.drawImage(V.lightCool, Math.round(sx - 40), Math.round(groundY - DRAGON_SIZE), DRAGON_SIZE * 2, DRAGON_SIZE * 1.6); ctx.restore();
          drawShadow(ctx, sx + half, groundY + 1, 26, 5);
          NB.Art.drawSpecies(ctx, dr.species, f, sx, sy, DRAGON_SIZE);
        }
      } else if (it.kind === 'rare') {
        // Besondere Elie-Gegner: sichtbar und animiert auf der Oberwelt, aber ohne Namensschild oder Markierung.
        const rr = it.rr, gr = rr.rare, groundY = (rr.y + 1) * TILE - cam.y, size = gr.size || 62, half = size / 2;
        const sx = rr.x * TILE + 8 - half - cam.x, sy = Math.max(2, groundY - size);
        if (sx > -size - 28 && sy > -size - 28 && sx < VIEW_W + 28 && sy < VIEW_H + 16) {
          const pulse = 0.5 + 0.5 * Math.sin(t / 300 + rr.x * 1.3 + rr.y * 0.7);
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.16 + 0.14 * pulse;
          ctx.drawImage(gr.cool ? V.lightCool : V.lightWarm, Math.round(sx + half - size * 0.95), Math.round(groundY - size * 0.95), size * 1.9, size * 1.9); ctx.restore();
          drawShadow(ctx, sx + half, groundY + 1, Math.max(8, Math.round(size * 0.34)), Math.max(2, Math.round(size * 0.07)));
          const f = NB.Art.animIndex(gr.species, t, rr.x * 0.6 + rr.y * 0.3);
          NB.Art.drawSpecies(ctx, gr.species, f, sx, sy, size);
        }
      } else if (it.kind === 'gate') {
        const f = Math.floor(t / 420) % 2, sz = NB.Art.objects.gateSize;
        const dw = sz ? sz.dw : 32, dh = sz ? sz.dh : 48;
        const sx = it.p.px + 16 - dw / 2 - cam.x, sy = it.p.py + 32 - dh - cam.y;
        if (sx > -48 && sy > -64 && sx < VIEW_W + 16 && sy < VIEW_H + 16) {
          ctx.drawImage(NB.Art.objects.gate[f], Math.round(sx), Math.round(sy), dw, dh);
          for (let k = 0; k < 5; k++) { const gx = sx + 8 + k * 5 + Math.sin(t / 300 + k) * 2, gy = sy + 8 + ((t / 5 + k * 77) % (dh - 16)); ctx.fillStyle = k % 2 ? '#d8fff6' : '#ff8fe0'; ctx.fillRect(Math.round(gx), Math.round(gy), 2, 2); }
        }
      } else if (it.kind === 'npc') {
        const n = it.n, sx = n.px - cam.x, sy = n.py - cam.y - 4;
        if (n.role === 'miniboss') {
          const mb = n.def, dead = !!flags[mb.flag];
          if (sx > -80 && sy > -80 && sx < VIEW_W + 80 && sy < VIEW_H + 40) {
            if (dead) {
              // Besiegt-Markierung: kleines Denkmal mit grünem Haken (ohne Schild oder Text darüber)
              drawShadow(ctx, sx + 8, sy + 19, 7, 2);
              ctx.fillStyle = 'rgba(10,8,20,0.88)'; ctx.fillRect(sx + 2, sy + 3, 12, 16);
              ctx.fillStyle = '#5d6b78'; ctx.fillRect(sx + 3, sy + 4, 10, 14);
              ctx.fillStyle = '#8ff0c8'; ctx.fillRect(sx + 5, sy + 10, 2, 4); ctx.fillRect(sx + 7, sy + 12, 2, 2); ctx.fillRect(sx + 9, sy + 7, 2, 7);
            } else {
              const pulse = 0.5 + 0.5 * Math.sin(t / 260);
              ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.34 + 0.26 * pulse; ctx.drawImage(V.lightWarm, Math.round(sx + 8 - 36), Math.round(sy - 38), 72, 72); ctx.restore();
              // Pulsierender Ring am Boden
              ctx.save(); ctx.strokeStyle = 'rgba(255,110,120,' + (0.55 + 0.35 * pulse).toFixed(2) + ')'; ctx.lineWidth = 1.5;
              ctx.beginPath(); ctx.ellipse(sx + 8, sy + 19, 14 + pulse * 2, 5 + pulse, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
              drawShadow(ctx, sx + 8, sy + 19, 13, 3.5);
              // 0.29.0: Bildzahl aus der Ruheanimation der Art (Hierophant: 15 Bilder statt 9) und Fußpunkt der Art auf den Ring setzen.
              const f = NB.Art.animIndex(mb.species, t, 0), msize = 50;
              const fa = NB.Art.spriteAnchor(mb.species, false);
              NB.Art.drawSpeciesAnim(ctx, mb.species, 'idle', f, sx + 8 - msize / 2, sy + 19 - fa.y * msize, msize, false);
              // 0.16.0: kein Schild, Banner oder Ausrufezeichen mehr über dem Kopf – der Miniboss steht nur als Monster da.
            }
          }
        } else if (sx > -24 && sy > -24 && sx < VIEW_W + 8 && sy < VIEW_H + 8) {
          const idleBob = Math.sin(t / 520 + n.x * 1.7 + n.y) > 0.65 ? -0.5 : 0;
          drawShadow(ctx, sx + 8, sy + 19, 7, 2);
          const spriteKey = (NB.WorldAssets && NB.WorldAssets.npcSprites && NB.WorldAssets.npcSprites[n.id]) ? n.id : n.look;
          NB.Art.drawChar(ctx, spriteKey, n.dir, 0, sx, sy + idleBob);
          // Gut sichtbares Symbol über wichtigen NPCs (Heilerin, Händler, Questgeber) für Handy-Bildschirme
          if (n.role === 'healer' || n.role === 'quest' || n.role === 'merchant' || n.role === 'elder' || n.role === 'guardian') {
            const my = Math.round(sy - 12 + Math.sin(t / 340 + n.x) * 1.6);
            const mx = Math.round(sx + 8);
            ctx.fillStyle = 'rgba(10,8,20,0.85)'; ctx.fillRect(mx - 3, my - 3, 6, 6);
            ctx.fillStyle = n.role === 'healer' ? '#62f0b4' : n.role === 'quest' ? '#ffd95e' : n.role === 'merchant' ? '#ffb864' : n.role === 'guardian' ? '#ff7ab8' : '#a8e4ff';
            ctx.fillRect(mx - 2, my - 2, 4, 4);
          }
        }
      } else if (it.kind === 'ugin') {
        const groundY = (UGIN_POS.y + 1) * TILE - cam.y, half = UGIN_SIZE / 2;
        const sx = UGIN_POS.x * TILE + 8 - half - cam.x, sy = Math.max(2, groundY - UGIN_SIZE);
        if (sx > -UGIN_SIZE - 24 && sy > -UGIN_SIZE - 24 && sx < VIEW_W + 16 && sy < VIEW_H + 16) {
          const pulse = Math.floor(t / 260) % 2, f = Math.floor(t / 120) % 9;
          // Steinsockel: zwei dunkle Stufen mit kaltem Runenschimmer, auf denen Ugin über der Gasse aufragt
          const px0 = Math.round(sx + 8), pw0 = UGIN_SIZE - 16;
          drawShadow(ctx, sx + half, groundY + 1, 28, 5);
          ctx.fillStyle = '#10121c'; ctx.fillRect(px0 - 2, Math.round(groundY - 7), pw0 + 4, 9);
          ctx.fillStyle = '#20263a'; ctx.fillRect(px0, Math.round(groundY - 11), pw0, 7);
          ctx.fillStyle = '#39425e'; ctx.fillRect(px0, Math.round(groundY - 11), pw0, 1);
          ctx.fillStyle = pulse ? '#3d5a8c' : '#4a6aa4'; ctx.fillRect(Math.round(sx + half - 12), Math.round(groundY - 5), 24, 1);
          ctx.fillStyle = pulse ? '#6fa8ff' : '#8fc4ff';
          for (let k = 0; k < 5; k++) ctx.fillRect(Math.round(sx + half - 14 + k * 7), Math.round(groundY - 5), 2, 1);
          NB.Art.drawSpecies(ctx, 'ugin', f, sx, sy, UGIN_SIZE);
        }
      } else if (it.kind === 'boss') {
        const groundY = (TIAMAT_POS.y + 1) * TILE - cam.y, half = BOSS_SIZE / 2;
        const sx = TIAMAT_POS.x * TILE + 8 - half - cam.x, sy = Math.max(2, groundY - BOSS_SIZE);
        if (sx > -BOSS_SIZE - 24 && sy > -BOSS_SIZE - 24 && sx < VIEW_W + 30 && sy < VIEW_H + 16) {
          const f = Math.floor(t / 120) % 9;
          drawShadow(ctx, sx + half, groundY + 1, 24, 5);
          NB.Art.drawSpecies(ctx, 'tiamat', f, sx, sy, BOSS_SIZE);
        }
      } else if (it.kind === 'player') {
        const sx = player.px - cam.x, sy = player.py - cam.y - 4;
        // 0.8.0: Kein Begleitdrache mehr auf der Weltkarte – nur der Hauptcharakter läuft hier.
        drawShadow(ctx, sx + 8, sy + 19, 7, 2);
        NB.Art.drawHero(ctx, (state && state.character) || 'male', player.dir || 'down', player.moving ? (player.walkDist || 0) : null, sx, sy);
      }
    }
    // 3) Nachtnebel, Biom-Atmosphäre (Schnee, Sporen, Glut, Fledermäuse/Raben) und dezente Vignette
    const zone = World.zoneName(ptx, pty);
    if (V) {
      // Leichte Nebelbänke, die langsam über Straßen und Routen ziehen
      for (let k = 0; k < 3; k++) {
        const bw = 200 + k * 40, span = VIEW_W + bw;
        const dir = k % 2 ? -1 : 1;
        const bx = (((t * (0.007 + k * 0.0025) * dir + k * 170) % span) + span) % span - bw;
        const by = 40 + k * 60 + Math.sin(t / 2100 + k * 1.9) * 10;
        ctx.globalAlpha = (a.town ? 0.32 : 0.42) + 0.1 * Math.sin(t / 1100 + k);
        ctx.drawImage(V.fogBand, Math.round(bx), Math.round(by), bw, 46);
      }
      // Fliegende Nachtvögel / Fledermäuse für eine lebendigere Welt
      if (a.def.kind !== 'castle') {
        ctx.fillStyle = '#0d0c18';
        ctx.globalAlpha = 0.72;
        for (let b = 0; b < 3; b++) {
          const span = VIEW_W + 60;
          const bx = (((t * (0.018 + b * 0.005) * (b % 2 ? -1 : 1) + b * 190) % span) + span) % span - 30;
          const by = 22 + b * 54 + Math.sin(t / 460 + b * 2.3) * 12;
          const flap = Math.sin(t / 95 + b * 1.7) > 0 ? 1 : -1;
          const ix = Math.round(bx), iy = Math.round(by);
          ctx.fillRect(ix, iy, 2, 1);
          ctx.fillRect(ix - 2, iy + flap, 2, 1);
          ctx.fillRect(ix + 2, iy + flap, 2, 1);
        }
      }
      // Biom-Partikel: Schneeflocken, Glutfunken, Sporen, Irrlichter
      const inTown = !!a.town;
      const count = zone === 'schnee' ? 28 : zone === 'asche' ? 24 : 20;
      for (let k = 0; k < count; k++) {
        let bx, by;
        if (zone === 'schnee') {
          bx = ((hash(k * 7 + 3, 11) * VIEW_W + t * (0.008 + hash(k, 3) * 0.01) + Math.sin(t / 700 + k) * 6) % VIEW_W + VIEW_W) % VIEW_W;
          by = ((hash(k * 5 + 1, 17) * VIEW_H + t * (0.02 + hash(k, 9) * 0.014)) % VIEW_H + VIEW_H) % VIEW_H;
        } else {
          const sp = 0.012 + hash(k * 3 + 7, 5) * 0.016;
          bx = ((hash(k * 7 + 3, 11) * VIEW_W + t * sp * (k % 2 ? 1 : -1)) % VIEW_W + VIEW_W) % VIEW_W;
          by = ((hash(k * 5 + 1, 17) * VIEW_H - t * (0.008 + hash(k, 9) * 0.012)) % VIEW_H + VIEW_H) % VIEW_H;
        }
        const warm = inTown ? (k % 3 !== 0) : (k % 4 === 0);
        const MOTE = { riss: '#ff8fe0', schloss: '#c8a0ff', schnee: '#e4f0ff', asche: '#ff9a44', kueste: '#e8f4ff', heide: '#d8b0f0', pilz: '#8fe6d8', moor: '#8ff0dc' };
        ctx.fillStyle = warm && zone !== 'schnee' ? '#ffd48a' : (MOTE[zone] || '#8fe6d8');
        ctx.globalAlpha = 0.36 + 0.32 * Math.sin(t / 420 + k * 1.3);
        ctx.fillRect(Math.round(bx), Math.round(by), 2, 2);
      }
      // Weichere Vignette, damit die Nacht auf Handy-Bildschirmen klar lesbar bleibt
      ctx.globalAlpha = 0.58;
      ctx.drawImage(V.vignette, 0, 0, VIEW_W, VIEW_H);
      ctx.globalAlpha = 1;
    } else {
      const moteCol = ({ moor: '#8ff0dc', riss: '#ff8fe0', schloss: '#c8a0ff', schnee: '#ffffff', asche: '#ff9a44', kueste: '#e8f4ff', heide: '#e0b0f0', pilz: '#8fe6d8' })[zone] || '#f2ffb0';
      for (let k = 0; k < 10; k++) {
        const bx = ((hash(k * 7 + 3, 11) * VIEW_W + t * 0.008 * (k % 2 ? 1 : -1)) % VIEW_W + VIEW_W) % VIEW_W;
        const by = ((hash(k * 5 + 1, 17) * VIEW_H + Math.sin(t / 900 + k * 1.7) * 14) % VIEW_H + VIEW_H) % VIEW_H;
        ctx.fillStyle = moteCol; ctx.globalAlpha = 0.35 + 0.25 * Math.sin(t / 500 + k); ctx.fillRect(Math.round(bx), Math.round(by), 2, 2);
      }
      ctx.globalAlpha = 1;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  };

  /* ===== WELTKARTE: die gesamte Lockley in HD ===== */
  // Raster der Weltkarte (Kacheln): 8 Städte, 8 Routen und Schloss Duskcrown. Die vier Schloss-Etagen erscheinen als ein einziges Schloss.
  // Anordnung wie ein Rundweg: oben Toadwick – Glowcap Pass – Pinecliff, links Ashford – Thornbury – Blackwater,
  // unten der Bogen Blackwater – Ravenshollow – Mireford und rechts der Aufstieg Mireford – Greyfell – Schloss.
  const WM_POS = {
    toadwick: [4, 6], r3: [40, 6], kiefernklamm: [110, 96],
    ashford: [4, 100], r7: [5, 128], thornbury: [4, 194], r6: [5, 222], blackwater: [4, 288],
    r8: [5, 34], r1: [111, 124], r5: [40, 288], nebelhain: [106, 288], r2: [164, 288], moorfurt: [230, 288], r4: [231, 222], graugrat: [230, 194], schloss: [230, 164]
  };
  // Reihenfolge = Reiseroute des Abenteuers (so liest sich auch die Gebietsliste auf der Karte)
  const WM_ORDER = ['nebelhain', 'r1', 'kiefernklamm', 'r3', 'toadwick', 'r8', 'ashford', 'r7', 'thornbury', 'r6', 'blackwater', 'r5', 'r2', 'moorfurt', 'r4', 'graugrat', 'schloss'];
  const WM_W = 276, WM_H = 330, WM_S = 10;     // Weltkarte: 276 x 330 Kacheln, 10 Bildpunkte pro Kachel (Ravenshollow 56x42 ist die größte Stadt)
  const WM_LAYOUT = {};
  for (const id of WM_ORDER) { const def = AREA_DEFS[id], p = WM_POS[id]; WM_LAYOUT[id] = { x: p[0], y: p[1], w: def.w, h: def.h }; }
  const WM_KIND_LABEL = { town: 'Stadt', route: 'Route', castle: 'Schloss' };
  const WM_BIOME_LABEL = { wiesen: 'Wiesen', wald: 'Wald', moor: 'Moor', schnee: 'Schnee', kueste: 'Küste', heide: 'Heide', asche: 'Asche', pilz: 'Pilz', schloss: 'Schloss' };
  const WM_BIOME_DOT = { wiesen: '#7fc09c', wald: '#4fae8a', moor: '#55b8c8', schnee: '#a8c8f0', kueste: '#5aa8c8', heide: '#a07ad0', asche: '#e8783a', pilz: '#4fc0a8', schloss: '#b06ae0' };
  // Nachtfarben für die Karte: dieselbe Mondlicht-Stimmung wie in der Welt
  const WM_COL = {
    [T.GRASS]: '#355a58', [T.FLOWER]: '#426468', [T.TALL]: '#2b4a52', [T.PATH]: '#7a726a', [T.WATER]: '#27498a', [T.ICE]: '#6f8fc0',
    [T.TREE]: '#1b3b3f', [T.ROCK]: '#4a5478', [T.SNOW]: '#8fa3cf', [T.SNOW_TALL]: '#7b92c4', [T.SNOW_PATH]: '#5f72a0',
    [T.SNOW_TREE]: '#29475c', [T.MARSH]: '#2c4452', [T.MARSH_TALL]: '#243a4a', [T.RIFT]: '#332b56', [T.RIFT_TALL]: '#543f88',
    [T.CLIFF]: '#242a48', [T.PLAZA]: '#6c7098', [T.SNOW_PLAZA]: '#7c8fbc', [T.BRIDGE]: '#6b5748', [T.DARKGRASS]: '#2c4a52',
    [T.RIFT_PATH]: '#655c90', [T.BUILDING]: '#6c7098', [T.RUIN]: '#5d5790', [T.STREET]: '#48548c', [T.LEDGE]: '#5c6592',
    [T.SAND]: '#6a6456', [T.DUNE_TALL]: '#4a5a52', [T.BOARDWALK]: '#5a4636', [T.HEATHER]: '#3e3a4a', [T.HEATHER_TALL]: '#584a78',
    [T.HEATH_STREET]: '#564e46', [T.ASH]: '#353034', [T.ASH_TALL]: '#5a3428', [T.ASH_STREET]: '#44465a', [T.LAVA]: '#c8501c',
    [T.MYCEL]: '#2e4248', [T.MYCEL_TALL]: '#34525a', [T.MYCEL_STREET]: '#484666', [T.MUSH]: '#4a2e66',
    [T.CFLOOR]: '#3a4058', [T.CCARPET]: '#5e1c26', [T.CWALL]: '#262b3e', [T.STAIRS_UP]: '#5a6284', [T.STAIRS_DN]: '#22263a', [T.ROOF]: '#2a324e', [T.PARAPET]: '#3a425c'
  };
  const WM_TREE = {
    wiesen: ['#2f5a5e', '#1e404a', '#122c36'], wald: ['#26504e', '#183c42', '#0e2a32'],
    moor: ['#2c4e5a', '#1c3a48', '#10262e'], schnee: ['#3e5e88', '#264668', '#16304e'],
    kueste: ['#356066', '#204450', '#122c38'], heide: ['#4a3e6a', '#32284c', '#1e1834'],
    asche: ['#3c3038', '#282026', '#181418'], pilz: ['#3a5a6e', '#224050', '#122834']
  };
  const WM_ROOF = { red: ['#8a4a58', '#582a3a'], teal: ['#2f6278', '#1c3c50'], green: ['#3c5c56', '#223a38'], gold: ['#8a7048', '#584430'], plum: ['#5c4a80', '#34284e'], snow: ['#93a8d4', '#586ca0'] };

  function wmCircle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  function wmRR(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function wmDiamond(ctx, x, y, r) { ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fill(); }
  function wmBase(a) {
    if (a.wmBase) return a.wmBase;
    const c = document.createElement('canvas'); c.width = a.w; c.height = a.h; const x = c.getContext('2d');
    for (let i = 0; i < a.w * a.h; i++) { x.fillStyle = WM_COL[a.grid[i]] || '#3a3358'; x.fillRect(i % a.w, Math.floor(i / a.w), 1, 1); }
    a.wmBase = c; return c;
  }
  // Liefert die Daten für die Karten-Ansicht (Gebiete, Namen, Farben, Untertitel, aktuelle Lage)
  World.wmMeta = function (st) {
    const fl = (st && st.flags) || {};
    return {
      W: WM_W, H: WM_H, S: WM_S, current: cur.def.mapId || cur.id,
      areas: WM_ORDER.map((id) => {
        const a = areas[id], def = a.def, L = WM_LAYOUT[id];
        const sub = def.kind === 'town' ? D.TOWNS[def.town].label : def.kind === 'castle' ? 'Eingangshalle · Galerie · Thronsaal · Dach' : (WM_BIOME_LABEL[def.ax] + ' → ' + WM_BIOME_LABEL[def.bx]);
        const biome = def.kind === 'town' ? def.theme : def.kind === 'castle' ? 'schloss' : def.ax;
        const mb = def.kind === 'town' ? (D.MINIBOSSES || []).find((b) => b.town === def.town) : null;
        return { id, name: id === 'schloss' ? 'Schloss Duskcrown' : a.name, kind: def.kind, kindLabel: WM_KIND_LABEL[def.kind], x: L.x, y: L.y, w: L.w, h: L.h, biomeColor: WM_BIOME_DOT[biome], sub,
          miniboss: mb ? { name: mb.name, level: mb.level, pos: mb.pos, defeated: !!fl[mb.flag] } : null };
      })
    };
  };

  // Zeichnet ein Gebiet mit Terrain, Bäumen, Gras, Häusern, Wahrzeichen und Ausgängen
  function wmArea(ctx, a, L, state) {
    const S = WM_S, rx = L.x * S, ry = L.y * S, rw = a.w * S, rh = a.h * S, rad = 18;
    const fl = (state && state.flags) || {};
    ctx.save();
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8; ctx.fillStyle = '#0b0a1e'; wmRR(ctx, rx, ry, rw, rh, rad); ctx.fill(); ctx.restore();
    // Terrain und Details weich in die Fläche zeichnen
    ctx.save(); wmRR(ctx, rx, ry, rw, rh, rad); ctx.clip();
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(wmBase(a), 0, 0, a.w, a.h, rx, ry, rw, rh);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const g = a.grid, w = a.w, h = a.h;
    const apal = WM_TREE[a.def.ax || a.def.theme] || WM_TREE.wiesen, bpal = WM_TREE[a.def.bx] || WM_TREE.schnee;
    for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
      const i = ty * w + tx, t = g[i], cx = rx + (tx + 0.5) * S, cy = ry + (ty + 0.5) * S;
      if (t === T.TREE || t === T.SNOW_TREE) {
        const pal = t === T.SNOW_TREE ? WM_TREE.schnee : (a.def.bx ? ((a.mix[i] / 255) > 0.5 ? bpal : apal) : apal);
        const hv = hash(tx * 7 + 3, ty * 11 + 5), r = S * (0.56 + hv * 0.2);
        ctx.fillStyle = 'rgba(5,8,22,.34)'; wmCircle(ctx, cx + 1.8, cy + 2.4, r);
        ctx.fillStyle = pal[2]; wmCircle(ctx, cx, cy, r);
        ctx.fillStyle = pal[1]; wmCircle(ctx, cx - r * 0.1, cy - r * 0.12, r * 0.8);
        ctx.fillStyle = pal[0]; wmCircle(ctx, cx - r * 0.32, cy - r * 0.34, r * 0.42);
        if (t === T.SNOW_TREE) { ctx.fillStyle = 'rgba(255,255,255,.85)'; wmCircle(ctx, cx - r * 0.2, cy - r * 0.38, r * 0.34); }
      } else if (t === T.ROCK) {
        const hv = hash(tx * 3 + 7, ty * 5 + 1), r = S * (0.42 + hv * 0.14);
        ctx.fillStyle = 'rgba(5,8,22,.3)'; wmCircle(ctx, cx + 1.2, cy + 1.8, r);
        ctx.fillStyle = '#5d6480'; wmCircle(ctx, cx, cy, r);
        ctx.fillStyle = '#9aa1bc'; wmCircle(ctx, cx - r * 0.25, cy - r * 0.28, r * 0.5);
      } else if (TALL_IDS.has(t)) {
        const col = t === T.MARSH_TALL ? 'rgba(150,240,220,.78)' : t === T.SNOW_TALL ? 'rgba(255,255,255,.9)' : (t === T.RIFT_TALL || t === T.HEATHER_TALL) ? 'rgba(255,150,235,.82)' : t === T.DUNE_TALL ? 'rgba(200,230,190,.8)' : t === T.ASH_TALL ? 'rgba(255,150,70,.85)' : t === T.MYCEL_TALL ? 'rgba(143,230,216,.85)' : 'rgba(196,242,150,.72)';
        ctx.strokeStyle = col; ctx.lineWidth = 1.6;
        const ox = (hash(tx + 3, ty + 9) - 0.5) * 3, oy = (hash(tx + 7, ty + 1) - 0.5) * 2;
        for (const dx of [-3.2, 0, 3.2]) { ctx.beginPath(); ctx.moveTo(cx + dx + ox, cy + 2.8 + oy); ctx.lineTo(cx + dx * 0.55 + ox, cy - 1.6 + oy); ctx.stroke(); }
      } else if (t === T.FLOWER) {
        const cols = ['#ffe27a', '#ff9fc4', '#fff6e0'];
        ctx.fillStyle = cols[Math.floor(hash(tx * 5 + 1, ty * 3 + 2) * 3) % 3]; wmCircle(ctx, cx - 1.6, cy - 1.2, 1.6); wmCircle(ctx, cx + 2.2, cy + 1.6, 1.4);
      } else if (t === T.WATER) {
        const hv = hash(tx * 9 + 1, ty * 7 + 3);
        if (hv > 0.25) { ctx.strokeStyle = 'rgba(215,242,255,.55)'; ctx.lineWidth = 1.6; const wx = cx + (hv - 0.5) * 4, wy = cy + (hash(tx + 5, ty + 2) - 0.5) * 4; ctx.beginPath(); ctx.moveTo(wx - 3.4, wy); ctx.quadraticCurveTo(wx - 1.2, wy - 2, wx, wy); ctx.quadraticCurveTo(wx + 1.2, wy + 2, wx + 3.4, wy); ctx.stroke(); }
      } else if (t === T.ICE) {
        const hv = hash(tx * 3 + 5, ty * 5 + 7);
        ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(cx - 3, cy + (hv - 0.5) * 4); ctx.lineTo(cx + 3, cy - (hv - 0.5) * 4); ctx.stroke();
      } else if (t === T.LAVA) {
        const hv = hash(tx * 5 + 3, ty * 7 + 9);
        ctx.fillStyle = hv > 0.6 ? '#ffb24a' : '#ff7a2a'; wmCircle(ctx, cx + (hv - 0.5) * 4, cy + (hash(tx + 1, ty + 5) - 0.5) * 4, 2 + hv * 1.6);
      } else if (t === T.PLAZA || t === T.SNOW_PLAZA || t === T.PATH || t === T.SNOW_PATH || t === T.RIFT_PATH || t === T.RUIN) {
        const hv = hash(tx * 11 + 3, ty * 13 + 7);
        if (hv > 0.35) { ctx.fillStyle = hv > 0.68 ? 'rgba(255,255,255,.2)' : 'rgba(10,8,30,.15)'; wmCircle(ctx, cx + (hv - 0.5) * 5, cy + (hash(tx + 2, ty + 8) - 0.5) * 5, 1.2); }
      }
    }
    // Häuser mit Dächern
    for (const hh of a.houses) {
      const cols = hh.cols || 4, rows = hh.rows || 3;
      const hx = rx + hh.x * S + 3, hy = ry + hh.y * S + 2, hw = cols * S - 6, hh2 = rows * S - 4;
      const pal = WM_ROOF[hh.style] || (NB.Art.VIC && NB.Art.VIC.roofCols[hh.style]) || WM_ROOF.red;
      ctx.fillStyle = 'rgba(5,8,22,.4)'; wmRR(ctx, hx + 2, hy + 4, hw, hh2, 6); ctx.fill();
      const gr = ctx.createLinearGradient(0, hy, 0, hy + hh2); gr.addColorStop(0, pal[0]); gr.addColorStop(1, pal[1]);
      ctx.fillStyle = gr; wmRR(ctx, hx, hy, hw, hh2, 6); ctx.fill();
      ctx.strokeStyle = 'rgba(10,8,24,.78)'; ctx.lineWidth = 2; wmRR(ctx, hx, hy, hw, hh2, 6); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(hx + 4, hy + hh2 * 0.42); ctx.lineTo(hx + hw - 4, hy + hh2 * 0.42); ctx.stroke();
      ctx.fillStyle = 'rgba(20,14,30,.82)'; wmRR(ctx, hx + hw / 2 - 4, hy + hh2 - 11, 8, 11, 2); ctx.fill();
    }
    // Wahrzeichen: Nebelquelle, Herz des Risses, Nebelschleier
    for (const p of a.props) {
      if (p.type === 'fountain') {
        const cx = rx + (p.x + 1) * S, cy = ry + (p.y + 1) * S;
        ctx.fillStyle = 'rgba(5,8,22,.35)'; wmCircle(ctx, cx + 2, cy + 3, 12);
        ctx.fillStyle = '#e8ecf6'; wmCircle(ctx, cx, cy, 11.5); ctx.strokeStyle = '#2e2a44'; ctx.lineWidth = 2.2; ctx.stroke();
        const wg = ctx.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, 8); wg.addColorStop(0, '#c8f4ff'); wg.addColorStop(1, '#2f8fd0');
        ctx.fillStyle = wg; wmCircle(ctx, cx, cy, 7.5); ctx.fillStyle = 'rgba(255,255,255,.9)'; wmCircle(ctx, cx - 1.8, cy - 1.8, 2.2);
      } else if (p.type === 'gate') {
        const cx = rx + (p.x + 1) * S, cy = ry + (p.y + 1) * S, open = p.gate === 'osttor' ? !!fl.osttorOpen : !!fl.nebelschleierOpen, col = open ? '#6fb4c8' : '#8ff0ff';
        if (!open) { const rg = ctx.createRadialGradient(cx, cy, 2, cx, cy, 30); rg.addColorStop(0, 'rgba(143,240,255,.4)'); rg.addColorStop(1, 'rgba(143,240,255,0)'); ctx.fillStyle = rg; wmCircle(ctx, cx, cy, 30); }
        ctx.fillStyle = 'rgba(10,8,24,.85)'; wmRR(ctx, cx - 17, cy - 13, 7, 26, 3); ctx.fill(); wmRR(ctx, cx + 10, cy - 13, 7, 26, 3); ctx.fill();
        ctx.fillStyle = col; wmRR(ctx, cx - 15, cy - 11, 5, 22, 2); ctx.fill(); wmRR(ctx, cx + 10, cy - 11, 5, 22, 2); ctx.fill();
        if (!open) { ctx.fillStyle = 'rgba(10,8,24,.85)'; wmRR(ctx, cx - 16, cy - 5, 32, 12, 3); ctx.fill(); ctx.fillStyle = col; wmRR(ctx, cx - 14, cy - 3, 28, 8, 2); ctx.fill(); }
      }
    }
    // Wegweiser-Miniboss der Stadt: rot pulsierend, nach dem Sieg grau mit grünem Haken
    if (a.town) {
      const mb = (D.MINIBOSSES || []).find((b) => b.town === a.town.id);
      if (mb) {
        const cx = rx + (mb.pos[0] + 0.5) * S, cy = ry + (mb.pos[1] + 0.5) * S, dead = !!fl[mb.flag];
        if (!dead) { const rg = ctx.createRadialGradient(cx, cy, 2, cx, cy, 34); rg.addColorStop(0, 'rgba(255,93,110,.55)'); rg.addColorStop(1, 'rgba(255,93,110,0)'); ctx.fillStyle = rg; wmCircle(ctx, cx, cy, 34); }
        ctx.fillStyle = 'rgba(10,8,24,.9)'; wmDiamond(ctx, cx, cy, 18);
        ctx.fillStyle = dead ? '#7c8a9a' : '#ff4f6a'; wmDiamond(ctx, cx, cy, 14);
        ctx.fillStyle = '#fff6e0'; wmDiamond(ctx, cx, cy, 7);
        ctx.fillStyle = dead ? '#7c8a9a' : '#ff4f6a'; wmDiamond(ctx, cx, cy, 4);
        if (dead) {
          ctx.strokeStyle = '#5fe0a0'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(cx - 6, cy + 1); ctx.lineTo(cx - 1.5, cy + 6); ctx.lineTo(cx + 7, cy - 6); ctx.stroke();
        }
        const l1 = dead ? 'WEGWEISER-BOSS · BESIEGT ✓' : 'WEGWEISER-BOSS', l2 = mb.name + ' · Lv ' + mb.level;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '700 19px "Spectral", "DejaVu Sans", "Segoe UI Symbol", serif'; const w1 = ctx.measureText(l1).width;
        ctx.font = '700 24px "Spectral", "DejaVu Sans", "Segoe UI Symbol", serif'; const w2 = ctx.measureText(l2).width;
        const bw = Math.ceil(Math.max(w1, w2)) + 22, bh = 60;
        let by = cy + 24; if (by + bh > ry + rh - 6) by = cy - 24 - bh; if (by < ry + 6) by = ry + 6;
        const bx = Math.max(rx + 6, Math.min(rx + rw - 6 - bw, cx - bw / 2));
        ctx.fillStyle = 'rgba(8,6,20,.88)'; wmRR(ctx, bx, by, bw, bh, 8); ctx.fill();
        ctx.strokeStyle = dead ? 'rgba(95,224,160,.8)' : 'rgba(255,217,94,.85)'; ctx.lineWidth = 2; wmRR(ctx, bx, by, bw, bh, 8); ctx.stroke();
        ctx.fillStyle = dead ? '#8ff0c8' : '#ffd95e'; ctx.font = '700 19px "Spectral", "DejaVu Sans", "Segoe UI Symbol", serif'; ctx.fillText(l1, bx + bw / 2, by + 19);
        ctx.fillStyle = '#fff6e0'; ctx.font = '700 24px "Spectral", "DejaVu Sans", "Segoe UI Symbol", serif'; ctx.fillText(l2, bx + bw / 2, by + 42);
      }
    }
    // Verborgener Schacht in Ravenshollow: auf der Karte erst sichtbar, wenn Ugin besiegt ist
    if (a.id === 'nebelhain' && fl.uginDefeated) {
      const cx = rx + (UGIN_POS.x + 0.5) * S, cy = ry + (UGIN_POS.y + 0.5) * S;
      ctx.fillStyle = '#0a0818'; wmCircle(ctx, cx, cy, 11); ctx.strokeStyle = '#9a6cf0'; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.fillStyle = '#3a2558'; wmCircle(ctx, cx, cy, 5);
    }
    // Tiamat auf dem Dach von Schloss Duskcrown (auf der Karte ein einziges Schloss)
    if (a.id === 'schloss') {
      const cx = rx + 17 * S, cy = ry + 13 * S, on = !fl.bossDefeated;
      const rg = ctx.createRadialGradient(cx, cy, 2, cx, cy, 30); rg.addColorStop(0, on ? 'rgba(255,93,200,.5)' : 'rgba(120,110,150,.25)'); rg.addColorStop(1, 'rgba(255,93,200,0)'); ctx.fillStyle = rg; wmCircle(ctx, cx, cy, 30);
      ctx.fillStyle = 'rgba(10,8,24,.85)'; wmDiamond(ctx, cx, cy, 15);
      ctx.fillStyle = on ? '#ff5dc8' : '#7c7396'; wmDiamond(ctx, cx, cy, 12);
      if (on) { ctx.fillStyle = '#ffd6f4'; wmDiamond(ctx, cx - 1.8, cy - 1.8, 4.6); }
    }
    // Heilerin Hale im Schloss
    for (const npc of a.npcs) {
      if (npc.role !== 'healer' || a.town) continue;
      const cx = rx + (npc.x + 0.5) * S, cy = ry + (npc.y + 0.5) * S;
      ctx.fillStyle = 'rgba(10,8,24,.85)'; wmCircle(ctx, cx, cy, 11.5); ctx.fillStyle = '#57d6a4'; wmCircle(ctx, cx, cy, 9);
      ctx.fillStyle = '#10352a'; wmRR(ctx, cx - 2, cy - 6, 4, 12, 1.5); ctx.fill(); wmRR(ctx, cx - 6, cy - 2, 12, 4, 1.5); ctx.fill();
    }
    // Ausgänge als goldene Rauten
    for (const key of Object.keys(a.exits)) {
      const [ex, ey] = key.split(',').map(Number), cx = rx + (ex + 0.5) * S, cy = ry + (ey + 0.5) * S;
      ctx.fillStyle = '#0d0a1e'; wmDiamond(ctx, cx, cy, 8);
      ctx.fillStyle = '#ffd95e'; wmDiamond(ctx, cx, cy, 5.6);
      ctx.fillStyle = '#fff6c8'; wmDiamond(ctx, cx - 1.2, cy - 1.2, 2);
    }
    ctx.restore();
    // Rahmen
    ctx.strokeStyle = 'rgba(8,6,20,.9)'; ctx.lineWidth = 5; wmRR(ctx, rx + 1.5, ry + 1.5, rw - 3, rh - 3, rad - 1); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,246,224,.3)'; ctx.lineWidth = 2; wmRR(ctx, rx + 5, ry + 5, rw - 10, rh - 10, rad - 3); ctx.stroke();
    ctx.restore();
  }

  // Titel-Kartusche, Biomlegende und Kompassrose im freien Feld oben rechts
  function wmDecor(ctx) {
    const bx = 1550, by = 110, bw = 700, bh = 370;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
    const cg = ctx.createLinearGradient(0, by, 0, by + bh); cg.addColorStop(0, '#241d4a'); cg.addColorStop(1, '#151130');
    ctx.fillStyle = cg; wmRR(ctx, bx, by, bw, bh, 24); ctx.fill(); ctx.restore();
    ctx.save();
    ctx.strokeStyle = 'rgba(255,217,94,.7)'; ctx.lineWidth = 3; wmRR(ctx, bx, by, bw, bh, 24); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,217,94,.24)'; ctx.lineWidth = 2; wmRR(ctx, bx + 10, by + 10, bw - 20, bh - 20, 15); ctx.stroke();
    for (const d of [[28, 28], [bw - 28, 28], [28, bh - 28], [bw - 28, bh - 28]]) { ctx.fillStyle = 'rgba(255,217,94,.85)'; wmDiamond(ctx, bx + d[0], by + d[1], 6.5); }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#8ff0dc'; ctx.font = '600 22px "Spectral", "DejaVu Sans", "Segoe UI Symbol", serif'; ctx.fillText('W E L T K A R T E', bx + bw / 2, by + 60);
    ctx.fillStyle = '#ffd95e'; ctx.font = '700 80px "Spectral", "DejaVu Sans", "Segoe UI Symbol", serif'; ctx.fillText('Lockley', bx + bw / 2, by + 136);
    const lg = ctx.createLinearGradient(bx + 60, 0, bx + bw - 60, 0); lg.addColorStop(0, 'rgba(255,217,94,0)'); lg.addColorStop(.5, 'rgba(255,217,94,.85)'); lg.addColorStop(1, 'rgba(255,217,94,0)');
    ctx.strokeStyle = lg; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(bx + 56, by + 190); ctx.lineTo(bx + bw - 56, by + 190); ctx.stroke();
    ctx.fillStyle = '#e6e0f8'; ctx.font = '600 28px "Spectral", "DejaVu Sans", "Segoe UI Symbol", serif'; ctx.fillText('8 Städte · 8 Routen · Schloss Duskcrown', bx + bw / 2, by + 222);
    const bios = [['wiesen', 'Wiesen'], ['wald', 'Wald'], ['moor', 'Moor'], ['schnee', 'Schnee'], ['kueste', 'Küste'], ['heide', 'Heide'], ['asche', 'Asche'], ['pilz', 'Pilz']];
    const startX = bx + 46, gap = (bw - 92) / 4;
    ctx.font = '600 21px "Spectral", "DejaVu Sans", "Segoe UI Symbol", serif';
    bios.forEach((b, i) => {
      const row = i >> 2, col = i & 3, ly = by + 268 + row * 42, ix = startX + gap * col + 9;
      ctx.fillStyle = WM_BIOME_DOT[b[0]]; wmCircle(ctx, ix, ly, 9); ctx.strokeStyle = 'rgba(10,8,24,.85)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#d6cef0'; ctx.textAlign = 'left'; ctx.fillText(b[1], ix + 16, ly + 1);
    });
    ctx.restore();
    // Kompassrose
    const cx = 2320, cy = 760, R = 96;
    ctx.save();
    ctx.fillStyle = 'rgba(12,10,30,.55)'; wmCircle(ctx, cx, cy, R + 16); ctx.strokeStyle = 'rgba(255,217,94,.5)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(143,240,220,.32)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, R - 10, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const ang = i * Math.PI / 4, len = i % 2 === 0 ? R : R * 0.6, wd = i % 2 === 0 ? 13 : 8;
      const tx = cx + Math.sin(ang) * len, ty = cy - Math.cos(ang) * len;
      const sx = Math.sin(ang + Math.PI / 2) * wd, sy = -Math.cos(ang + Math.PI / 2) * wd;
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(cx + sx, cy + sy); ctx.lineTo(cx, cy); ctx.closePath();
      ctx.fillStyle = i === 0 ? '#ffd95e' : (i % 2 === 0 ? '#f4e2a0' : '#8ff0dc'); ctx.fill();
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(cx - sx, cy - sy); ctx.lineTo(cx, cy); ctx.closePath();
      ctx.fillStyle = 'rgba(30,24,66,.92)'; ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,217,94,.9)'; wmCircle(ctx, cx, cy, 7); ctx.fillStyle = '#1a153a'; wmCircle(ctx, cx, cy, 3);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd95e'; ctx.font = '700 24px "Spectral", "DejaVu Sans", "Segoe UI Symbol", serif'; ctx.fillText('N', cx, cy - R - 40);
    ctx.fillStyle = '#8ff0dc'; ctx.font = '600 28px "Spectral", "DejaVu Sans", "Segoe UI Symbol", serif';
    ctx.fillText('O', cx + R + 38, cy + 1); ctx.fillText('W', cx - R - 38, cy + 1); ctx.fillText('S', cx, cy + R + 40);
    ctx.restore();
  }

  // Statische Karte (Himmel, Verbindungswege, Gebiete, Kartusche) zeichnen; das Ergebnis wird zwischengespeichert
  let wmCache = null, wmCacheKey = '';
  function wmDrawStatic(ctx, state) {
    const S = WM_S, W = WM_W * S, H = WM_H * S;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.setLineDash([]);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    // 1) Nachthimmel mit Sternen und Nebelwolken
    const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#0c0a22'); sky.addColorStop(.5, '#151133'); sky.addColorStop(1, '#0b0a1e');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    for (let k = 0; k < 10; k++) {
      const gx = hash(k * 13 + 3, 7) * W, gy = hash(k * 7 + 5, 11) * H, gr = (0.16 + hash(k, 19) * 0.2) * W;
      const col = k % 3 === 0 ? '143,240,220' : k % 3 === 1 ? '160,110,255' : '90,120,230';
      const rg = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr); rg.addColorStop(0, 'rgba(' + col + ',0.14)'); rg.addColorStop(1, 'rgba(' + col + ',0)');
      ctx.fillStyle = rg; ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
    }
    for (let k = 0; k < 300; k++) {
      const sx = hash(k * 3 + 1, 41) * W, sy = hash(k * 5 + 2, 53) * H, r = 0.8 + hash(k, 61) * 1.8;
      ctx.fillStyle = 'rgba(220,228,255,' + (0.1 + hash(k, 71) * 0.28).toFixed(2) + ')'; wmCircle(ctx, sx, sy, r);
    }
    // 2) Verbindungswege in den Lücken zwischen den Gebieten
    const seen = {};
    for (const id of WM_ORDER) {
      const a = areas[id], L = WM_LAYOUT[id];
      for (const key of Object.keys(a.exits)) {
        const [ex, ey] = key.split(',').map(Number), exd = a.exits[key];
        const pair = [id, exd.area].sort().join('|'); if (seen[pair]) continue; seen[pair] = 1;
        const L2 = WM_LAYOUT[exd.area]; if (!L2) continue;
        const ax = (L.x + ex + 0.5) * S, ay = (L.y + ey + 0.5) * S, bx = (L2.x + exd.x + 0.5) * S, by = (L2.y + exd.y + 0.5) * S;
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(6,5,18,.9)'; ctx.lineWidth = 24; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
        ctx.strokeStyle = '#f0dcae'; ctx.lineWidth = 16; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
        ctx.setLineDash([10, 12]); ctx.strokeStyle = '#b98f4e'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.setLineDash([]);
      }
    }
    // 3) Gebiete
    for (const id of WM_ORDER) wmArea(ctx, areas[id], WM_LAYOUT[id], state);
    // 4) Kartusche und Kompass
    wmDecor(ctx);
  }

  // Zeichnet die komplette HD-Weltkarte (1540 x 1920 Bildpunkte). Die statische Karte wird zwischengespeichert.
  World.drawWorldMap = function (canvas, state) {
    const S = WM_S, W = WM_W * S, H = WM_H * S, fl = (state && state.flags) || {};
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const fontsReady = !document.fonts || document.fonts.status === 'loaded';
    const mbKey = (D.MINIBOSSES || []).map((b) => fl[b.flag] ? 1 : 0).join('');
    const key = [cur.def.mapId || cur.id, fl.uginDefeated ? 1 : 0, fl.bossDefeated ? 1 : 0, fl.nebelschleierOpen ? 1 : 0, fl.osttorOpen ? 1 : 0, mbKey, fontsReady ? 1 : 0].join('|');
    if (!wmCache || wmCacheKey !== key) {
      if (!wmCache) { wmCache = document.createElement('canvas'); wmCache.width = W; wmCache.height = H; }
      wmDrawStatic(wmCache.getContext('2d'), state);
      wmCacheKey = key;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(wmCache, 0, 0);
    if (!fontsReady && !canvas.dataset.fw) {
      canvas.dataset.fw = '1';
      document.fonts.ready.then(() => { if (canvas.isConnected) World.drawWorldMap(canvas, state); });
    }
  };
})();
