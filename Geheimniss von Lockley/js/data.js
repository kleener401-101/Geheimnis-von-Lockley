/* Nebelband – Daten: Typen, Attacken, Monster, Items, Quests, NPCs, Gebiete */
(function () {
  'use strict';
  const NB = (window.NB = window.NB || {});

  const TYPES = {
    feuer:   { name: 'Feuer',   color: '#ff8a3d', dark: '#7a2c12' },
    wasser:  { name: 'Wasser',  color: '#4fb7ff', dark: '#164a80' },
    pflanze: { name: 'Pflanze', color: '#7ddc62', dark: '#245a2a' },
    blitz:   { name: 'Blitz',   color: '#ffe45c', dark: '#7a6210' },
    eis:     { name: 'Eis',     color: '#9be8ff', dark: '#2a5c78' },
    stein:   { name: 'Stein',   color: '#c8a878', dark: '#5c4526' },
    schatten:{ name: 'Schatten',color: '#b48cff', dark: '#3d2468' },
    licht:   { name: 'Licht',   color: '#fff2b0', dark: '#7a6a2a' },
    geist:   { name: 'Geist',   color: '#8fe0d6', dark: '#1f5a5e' },
    gift:    { name: 'Gift',    color: '#c0e060', dark: '#475a18' },
    drache:  { name: 'Drache',  color: '#ff7d9c', dark: '#6b1f3c' },
    normal:  { name: 'Normal',  color: '#c8c8d0', dark: '#5a5a66' }
  };

  // Angriffstyp -> Verteidigungstyp: 1.5 = sehr effektiv, 0.67 = nicht sehr effektiv
  const TYPE_CHART = {
    feuer:    { pflanze: 1.5, eis: 1.5, wasser: 0.67, stein: 0.67, feuer: 0.67, drache: 0.67 },
    wasser:   { feuer: 1.5, stein: 1.5, wasser: 0.67, pflanze: 0.67, drache: 0.67 },
    pflanze:  { wasser: 1.5, stein: 1.5, feuer: 0.67, pflanze: 0.67, gift: 0.67, drache: 0.67 },
    blitz:    { wasser: 1.5, stein: 0.67, blitz: 0.67, pflanze: 0.67, drache: 0.67 },
    eis:      { pflanze: 1.5, drache: 1.5, feuer: 0.67, wasser: 0.67, eis: 0.67, stein: 0.67 },
    stein:    { feuer: 1.5, blitz: 1.5, eis: 1.5, pflanze: 0.67, stein: 0.67 },
    schatten: { licht: 1.5, geist: 1.5, schatten: 0.67 },
    licht:    { schatten: 1.5, geist: 1.5, licht: 0.67, drache: 0.67 },
    geist:    { geist: 1.5, licht: 0.67, schatten: 0.67 },
    gift:     { pflanze: 1.5, geist: 0.67, stein: 0.67, gift: 0.67 },
    drache:   { drache: 1.5, stein: 0.67, licht: 0.67 },
    normal:   {}
  };

  const STAT_KEYS = ['hp', 'atk', 'spa', 'def', 'mdef', 'spd', 'mana'];
  const STAT_NAMES = { hp: 'Leben', atk: 'Angriff', spa: 'Magischer Angriff', def: 'Verteidigung', mdef: 'Magische Abwehr', spd: 'Geschwindigkeit', mana: 'Mana' };
  const STAT_SHORT = { hp: 'LEB', atk: 'ANG', spa: 'MAG', def: 'VER', mdef: 'M-ABW', spd: 'INI', mana: 'MANA' };

  /* ---------- Attacken ---------- */
  // cat: phys = physischer Spezialangriff (Angriff gegen Verteidigung), spec = magischer Spezialangriff (Magischer Angriff gegen Magische Abwehr), status = Statusattacke
  // Der Normale Angriff (basic) kostet kein Mana. Alle anderen Attacken kosten Mana; die Kosten werden aus der Stärke abgeleitet.
  const M = {};
  function mv(id, name, type, cat, power, acc, desc, extra) {
    const m = Object.assign({ id, name, type, cat, power: power || 0, acc: acc == null ? 100 : acc, priority: 0, desc }, extra || {});
    if (m.cost == null) m.cost = m.basic ? 0 : Math.max(4, Math.round(m.power / 6) + (m.cat === 'status' ? 2 : 0));
    M[id] = m;
  }

  // Feuer
  mv('glutfunke', 'Glutfunke', 'feuer', 'spec', 40, 100, 'Schleudert einen glühenden Funken auf den Gegner.');
  mv('schweifhieb', 'Schweifhieb', 'feuer', 'phys', 45, 100, 'Ein schneller Hieb mit der brennenden Rute.');
  mv('flammenwirbel', 'Flammenwirbel', 'feuer', 'spec', 65, 95, 'Ein wirbelnder Feuersturm. Verbrennt das Ziel manchmal.', { effect: { status: 'burn', chance: 25 } });
  mv('feuersturm', 'Feuersturm', 'feuer', 'spec', 84, 90, 'Ein entfesselter Sturm aus Flammen. Verbrennt das Ziel oft.', { effect: { status: 'burn', chance: 30 } });
  mv('flackerflamme', 'Flackerflamme', 'feuer', 'spec', 42, 100, 'Eine tanzende Flamme, die das Ziel verwirrt und bremst.', { effect: { stat: 'spd', stages: -1, target: 'foe', chance: 35 } });

  // Wasser
  mv('wasserstrahl', 'Wasserstrahl', 'wasser', 'spec', 42, 100, 'Ein scharfer Strahl aus kaltem Wasser.');
  mv('flossenhieb', 'Flossenhieb', 'wasser', 'phys', 45, 100, 'Ein flinker Schlag mit kräftigen Flossen.');
  mv('nebelhuelle', 'Nebelhülle', 'wasser', 'status', 0, 100, 'Hüllt sich in dichten Nebel. Erhöht die eigene Verteidigung.', { effect: { stat: 'def', stages: 1, target: 'self' } });
  mv('gischtsturm', 'Gischtsturm', 'wasser', 'spec', 82, 90, 'Eine gewaltige Welle aus Gischt. Bremst das Ziel oft aus.', { effect: { stat: 'spd', stages: -1, target: 'foe', chance: 30 } });
  mv('blubberblase', 'Blubberblase', 'wasser', 'spec', 55, 100, 'Platzende Blasen, die den Gegner einhüllen und bremsen.', { effect: { stat: 'spd', stages: -1, target: 'foe', chance: 25 } });

  // Pflanze
  mv('rankenhieb', 'Rankenhieb', 'pflanze', 'phys', 45, 100, 'Peitscht mit einer zähen Ranke zu.');
  mv('laubschauer', 'Laubschauer', 'pflanze', 'spec', 40, 100, 'Wirbelt scharfe Blätter auf den Gegner.');
  mv('dornenpeitsche', 'Dornenpeitsche', 'pflanze', 'phys', 66, 95, 'Eine Peitsche aus langen, spitzen Dornen.');
  mv('photosynthese', 'Photosynthese', 'pflanze', 'status', 0, 100, 'Sammelt Sonnenlicht und heilt 40 % der maximalen Leben.', { effect: { heal: 0.4 } });
  mv('dschungelwut', 'Dschungelwut', 'pflanze', 'spec', 82, 90, 'Ein entfesselter Sturm aus Ranken, Blättern und Blütenstaub.');
  mv('schlafstaub', 'Schlafstaub', 'pflanze', 'status', 0, 85, 'Feiner Staub, der den Gegner zwei Runden lang einschlafen lässt.', { effect: { status: 'sleep', turns: 2, chance: 100 } });
  mv('moorfaust', 'Moorfaust', 'pflanze', 'phys', 50, 100, 'Eine schwere Faust aus Wurzeln und Schlamm.');
  mv('schlingwurzel', 'Schlingwurzel', 'pflanze', 'phys', 68, 95, 'Wurzeln umschlingen das Ziel und rauben ihm Tempo.', { effect: { stat: 'spd', stages: -1, target: 'foe', chance: 35 } });
  mv('regeneration', 'Regeneration', 'pflanze', 'status', 0, 100, 'Der Körper schließt seine Wunden. Heilt 45 % der maximalen Leben.', { effect: { heal: 0.45 } });

  // Blitz
  mv('blitzschnabel', 'Blitzhieb', 'blitz', 'phys', 45, 100, 'Ein blitzschneller Hieb mit elektrisch geladener Faust.');
  mv('funkenschlag', 'Funkenschlag', 'blitz', 'spec', 45, 100, 'Entlädt eine kleine elektrische Spannung.');
  mv('sturmflug', 'Sturmstoß', 'blitz', 'phys', 62, 95, 'Ein Angriff aus heiterem Himmel, der immer zuerst kommt.', { priority: 1 });
  mv('donnerkeil', 'Donnerkeil', 'blitz', 'spec', 82, 90, 'Ein gleißender Blitz. Bremst das Ziel oft aus.', { effect: { stat: 'spd', stages: -1, target: 'foe', chance: 25 } });
  mv('kreischen', 'Kreischen', 'blitz', 'status', 0, 100, 'Ein schriller Schrei, der den Angriff des Gegners senkt.', { effect: { stat: 'atk', stages: -1, target: 'foe' } });

  // Eis
  mv('kaelteschauer', 'Kälteschauer', 'eis', 'spec', 40, 100, 'Ein eisiger Hauch, der das Ziel frösteln lässt.', { effect: { stat: 'spd', stages: -1, target: 'foe', chance: 25 } });
  mv('eissplitter', 'Eissplitter', 'eis', 'spec', 46, 100, 'Scharfe Eiskristalle schießen auf den Gegner zu.');
  mv('frostbiss', 'Frostbiss', 'eis', 'phys', 60, 95, 'Ein Biss mit eiskalten Zähnen. Nagt an der Verteidigung.', { effect: { stat: 'def', stages: -1, target: 'foe', chance: 30 } });
  mv('blizzard', 'Blizzard', 'eis', 'spec', 82, 90, 'Ein tobender Schneesturm. Bremst das Ziel oft aus.', { effect: { stat: 'spd', stages: -1, target: 'foe', chance: 25 } });

  // Stein
  mv('steinfaust', 'Steinfaust', 'stein', 'phys', 50, 100, 'Eine Faust so hart wie ein Felsbrocken.');
  mv('steinhaut', 'Steinhaut', 'stein', 'status', 0, 100, 'Macht die Haut hart wie Granit. Erhöht die eigene Verteidigung.', { effect: { stat: 'def', stages: 1, target: 'self' } });
  mv('felswurf', 'Felswurf', 'stein', 'phys', 66, 95, 'Schleudert einen schweren Felsbrocken.');
  mv('erdbeben', 'Erdbeben', 'stein', 'phys', 86, 90, 'Der Boden bebt und schleudert den Gegner umher.');

  // Schatten
  mv('federfluch', 'Schleierfluch', 'schatten', 'spec', 40, 100, 'Dunkle Schatten stechen zu und bremsen das Ziel.', { effect: { stat: 'spd', stages: -1, target: 'foe', chance: 25 } });
  mv('schnabelhieb', 'Schattenhieb', 'schatten', 'phys', 45, 100, 'Ein schneller, bösartiger Hieb mit dunkler Kralle.');
  mv('sturzflug', 'Schattensprung', 'schatten', 'phys', 62, 95, 'Stürzt sich aus dem Dunkel auf den Gegner.');
  mv('schattensturm', 'Schattensturm', 'schatten', 'spec', 82, 90, 'Ein Sturm aus pechschwarzer Finsternis.');
  mv('schattenbiss', 'Schattenbiss', 'schatten', 'phys', 50, 100, 'Ein Biss, in den sich die Dunkelheit krallt.');
  mv('heulen', 'Heulen', 'schatten', 'status', 0, 100, 'Ein gruseliges Heulen. Erhöht den eigenen Angriff.', { effect: { stat: 'atk', stages: 1, target: 'self' } });
  mv('finsterklaue', 'Finsterklaue', 'schatten', 'phys', 66, 95, 'Reißt mit Klauen aus reiner Dunkelheit zu.');
  mv('schattenfetzen', 'Schattenfetzen', 'schatten', 'phys', 82, 90, 'Zerfetzte Schatten schlagen wie Klingen auf den Gegner ein.');
  mv('nachtnebel', 'Nachtnebel', 'schatten', 'spec', 65, 95, 'Dichter Nachtnebel raubt dem Gegner Kraft.', { effect: { stat: 'atk', stages: -1, target: 'foe', chance: 25 } });

  // Licht
  mv('runenhieb', 'Lichtkralle', 'licht', 'phys', 50, 100, 'Ein Hieb mit einer Kralle aus glühendem Licht.');
  mv('lichtblitz', 'Lichtblitz', 'licht', 'spec', 45, 100, 'Ein greller Blitz aus reinem Licht.');
  mv('sonnenlanze', 'Sonnenlanze', 'licht', 'spec', 82, 90, 'Eine Lanze aus gebündeltem Sonnenlicht.');
  mv('segen', 'Segen', 'licht', 'status', 0, 100, 'Ein warmer Segen heilt 40 % der maximalen Leben.', { effect: { heal: 0.4 } });

  // Geist
  mv('irrlicht', 'Irrlicht', 'geist', 'spec', 45, 100, 'Ein tanzendes Licht führt das Ziel in die Irre und bremst es.', { effect: { stat: 'spd', stages: -1, target: 'foe', chance: 25 } });
  mv('spuk', 'Spuk', 'geist', 'spec', 60, 100, 'Ein kalter Schauer fährt durch den Gegner.');
  mv('totenruf', 'Totenruf', 'geist', 'spec', 80, 90, 'Ein Flüstern aus dem Jenseits. Versetzt das Ziel manchmal in Schlaf.', { effect: { status: 'sleep', turns: 2, chance: 20 } });
  mv('seelenraub', 'Seelenraub', 'geist', 'spec', 60, 100, 'Raubt Lebenskraft und heilt den Anwender um die Hälfte des Schadens.', { effect: { drain: 0.5 } });
  mv('trugbild', 'Trugbild', 'geist', 'status', 0, 100, 'Erzeugt ein täuschend echtes Abbild. Erhöht die eigene Verteidigung.', { effect: { stat: 'def', stages: 1, target: 'self' } });
  mv('fluchblick', 'Fluchblick', 'geist', 'status', 0, 100, 'Ein Blick voller Fluch senkt den Angriff des Gegners.', { effect: { stat: 'atk', stages: -1, target: 'foe' } });
  mv('alpdruecken', 'Alpdrücken', 'geist', 'spec', 50, 100, 'Ein Albtraum lastet auf dem Ziel. Versetzt es manchmal in Schlaf.', { effect: { status: 'sleep', turns: 2, chance: 25 } });
  mv('alptraum', 'Alptraum', 'geist', 'spec', 85, 90, 'Der schlimmste Traum des Ziels wird Wirklichkeit. Bremst es oft aus.', { effect: { stat: 'spd', stages: -1, target: 'foe', chance: 30 } });

  // Gift
  mv('giftblase', 'Giftblase', 'gift', 'spec', 40, 100, 'Eine ätzende Blase. Vergiftet das Ziel manchmal.', { effect: { status: 'poison', chance: 35 } });
  mv('zungenschlag', 'Schleimhieb', 'gift', 'phys', 45, 100, 'Ein schneller Schlag mit klebrigem Schleim.');
  mv('saeurestrahl', 'Säurestrahl', 'gift', 'spec', 70, 95, 'Ätzende Säure zerfrisst die Verteidigung des Ziels.', { effect: { stat: 'def', stages: -1, target: 'foe', chance: 30 } });
  mv('giftschock', 'Giftschock', 'gift', 'spec', 78, 90, 'Ein Schock aus purem Gift. Vergiftet das Ziel manchmal.', { effect: { status: 'poison', chance: 25 } });
  mv('giftzahn', 'Giftzahn', 'gift', 'phys', 45, 100, 'Ein Biss mit giftigen Zähnen.', { effect: { status: 'poison', chance: 30 } });
  mv('giftpilz', 'Giftpilz', 'gift', 'spec', 44, 100, 'Wirbelt giftige Sporen auf. Vergiftet das Ziel oft.', { effect: { status: 'poison', chance: 40 } });
  mv('einrollen', 'Einrollen', 'stein', 'status', 0, 100, 'Rollt sich zu einem harten Ball zusammen. Erhöht die eigene Verteidigung.', { effect: { stat: 'def', stages: 1, target: 'self' } });
  mv('klingensturm', 'Klingensturm', 'stein', 'phys', 82, 90, 'Ein Sturm aus schweren Klingen. Zermürbt die Verteidigung des Ziels.', { effect: { stat: 'def', stages: -1, target: 'foe', chance: 30 } });
  mv('giftatem', 'Giftatem', 'gift', 'spec', 82, 90, 'Ein ätzender Atem aus Gift und Fäulnis. Vergiftet das Ziel oft.', { effect: { status: 'poison', chance: 35 } });
  mv('sporennebel', 'Sporennebel', 'pflanze', 'status', 0, 90, 'Wirbelt betäubende Sporen auf. Versetzt das Ziel oft in Schlaf.', { effect: { status: 'sleep', turns: 2, chance: 45 } });
  mv('schattenkuss', 'Schattenkuss', 'schatten', 'spec', 62, 100, 'Ein kalter Kuss raubt Lebenskraft und heilt den Anwender.', { effect: { drain: 0.5 } });
  mv('donnerhall', 'Donnerhall', 'blitz', 'spec', 86, 90, 'Ein berstender Donnerschlag. Bremst das Ziel oft aus.', { effect: { stat: 'spd', stages: -1, target: 'foe', chance: 25 } });

  // 0.26.0: Eigene Attacken der neuen Elie-Minibosse (Abyssal Hierophant, Eldritch Horror)
  mv('siechstab', 'Siechstab', 'gift', 'phys', 76, 95, 'Ein Stoß mit dem verseuchten Stab. Vergiftet das Ziel oft.', { effect: { status: 'poison', chance: 35 } });
  mv('abgrundglocke', 'Abgrundglocke', 'schatten', 'spec', 78, 95, 'Eine Glocke aus schwarzem Erz läutet. Zermürbt die Verteidigung des Ziels.', { effect: { stat: 'def', stages: -1, target: 'foe', chance: 40 } });
  mv('schlundpeitsche', 'Schlundpeitsche', 'schatten', 'phys', 80, 95, 'Tentakel aus dem Schlund peitschen auf den Gegner nieder.');
  mv('abgrundsog', 'Abgrundsog', 'geist', 'spec', 82, 92, 'Ein Sog aus der Tiefe reißt Lebenskraft heraus und heilt den Anwender.', { effect: { drain: 0.4 } });

  // Drache
  mv('drachenklaue', 'Drachenklaue', 'drache', 'phys', 50, 100, 'Ein Klauenhieb mit der Kraft eines jungen Drachen.');
  mv('splitterodem', 'Splitterodem', 'drache', 'spec', 45, 100, 'Ein glühender Odem aus Rissfunken und Sternenstaub.');
  mv('glanzklaue', 'Glanzklaue', 'drache', 'phys', 68, 95, 'Eine leuchtende Klaue schlägt Funken aus dem Gegner.');
  mv('kristallsturm', 'Kristallsturm', 'drache', 'spec', 85, 90, 'Ein Sturm aus scharfen Kristallsplittern. Zermürbt die Verteidigung.', { effect: { stat: 'def', stages: -1, target: 'foe', chance: 30 } });

  // Risskräfte
  mv('rissklinge', 'Rissklinge', 'schatten', 'phys', 70, 100, 'Eine Klinge aus einem zerrissenen Stück Welt.');
  mv('weltenriss', 'Weltenriss', 'schatten', 'spec', 78, 95, 'Reißt eine Kluft auf, die die Verteidigung des Ziels zermürbt.', { effect: { stat: 'def', stages: -1, target: 'foe', chance: 30 } });
  mv('seelenfrass', 'Seelenfraß', 'schatten', 'spec', 62, 100, 'Verschlingt ein Stück Lebenskraft und heilt den Anwender.', { effect: { drain: 0.5 } });
  mv('schattenkrone', 'Schattenkrone', 'schatten', 'status', 0, 100, 'Die Krone sammelt finstere Kraft. Heilt 30 % der maximalen Leben.', { effect: { heal: 0.3 } });

  // Normaler Angriff: kostenlos, physisch, von jedem Monster nutzbar
  mv('normaler_angriff', 'Normaler Angriff', 'normal', 'phys', 45, 100, 'Ein kräftiger physischer Angriff. Kostet kein Mana.', { basic: true });

  NB.Data = { TYPES, TYPE_CHART, STAT_KEYS, STAT_NAMES, STAT_SHORT, MOVES: M, SPECIES: {}, ITEMS: {}, SHOPS: {}, QUESTS: {}, MAIN: [], NPCS: {}, ZONES: {}, TOWNS: {}, SIGNS: [], STORY: {} };

  /* ===== SPECIES ===== */
  const S = NB.Data.SPECIES;
  function sp(id, nr, name, type, rarity, habitat, lore, base, growth, learnset) {
    // Magische Abwehr und Mana ergänzen, falls eine Art sie nicht ausdrücklich angibt.
    if (base.mdef == null) base.mdef = Math.max(5, Math.round(base.def * 0.62 + base.spa * 0.42));
    if (growth.mdef == null) growth.mdef = Math.max(1, Math.round(growth.def * 0.6 + growth.spa * 0.5));
    if (base.mana == null) base.mana = 14;
    if (growth.mana == null) growth.mana = 3;
    const total = STAT_KEYS.reduce((sum, k) => sum + base[k], 0);
    S[id] = { id, nr, name, type, rarity, habitat, lore, base, growth, learnset: learnset.map(([lvl, move]) => ({ lvl, move })), baseTotal: total };
  }

  sp('seeschlange', 1, 'Seeschlange', 'wasser', 'rare', 'Salzige Küste und Hafen von Blackwater',
    'Eine finstere Wasserschlange aus einem Meer, das auf keiner Karte steht. Tang und Algen überwuchern ihren Rücken wie eine Krone, und zwischen ihren Zähnen hängt Salz. Sie mustert alles mit gelben Augen und öffnet ihr Maul erst, wenn es ernst wird.',
    { hp: 27, atk: 9, spa: 12, def: 7, spd: 9 }, { hp: 5, atk: 2, spa: 2, def: 1, spd: 2 },
    [[1, 'wasserstrahl'], [1, 'giftzahn'], [4, 'nebelhuelle'], [8, 'gischtsturm']]);

  sp('zerberus', 2, 'Zerberus', 'feuer', 'rare', 'Aschegrund, Greyfell-Pässe und Dach von Schloss Duskcrown',
    'Ein Höllenhund mit zwei Köpfen, schweren Ketten um beiden Hälsen und einer Rute aus brennendem Feuer. Die Ketten klirren, wenn er durch die Schlucht streift, und seine Zähne sind schwarz vom Ruß. Beide Köpfe beißen zu, und keiner von ihnen kennt Gnade.',
    { hp: 30, atk: 13, spa: 8, def: 8, spd: 10 }, { hp: 5, atk: 2, spa: 2, def: 1, spd: 2 },
    [[1, 'schweifhieb'], [1, 'glutfunke'], [4, 'schattenbiss'], [6, 'flammenwirbel'], [9, 'feuersturm']]);

  sp('uchchaihshravas', 3, 'Uchchaihshravas', 'licht', 'rare', 'Greyfell-Pässe und Frostgrat',
    'Ein siebenköpfiges Schimmelross mit blutroter Mähne, goldenen Kronen und einem Prachtgeschirr aus Edelsteinen. Jeder Kopf wiehert in einer anderen Stimme, und zusammen klingen sie wie ein Glockenspiel. Wer sich ihm nähert, spürt warmes Licht – und wer es reizt, sieht einen Pfeiler aus Sonnenglanz auf sich zukommen.',
    { hp: 28, atk: 10, spa: 12, def: 7, spd: 10 }, { hp: 5, atk: 2, spa: 2, def: 1, spd: 2 },
    [[1, 'runenhieb'], [1, 'lichtblitz'], [4, 'segen'], [7, 'sturmflug'], [11, 'sonnenlanze']]);

  sp('eule', 4, 'Eule', 'schatten', 'common', 'Wiesen, Flüsterwald und Frostgrat',
    'Eine pechschwarze Eule mit glühenden Glutaugen und gefächerten Schwingen. Sie sitzt reglos auf den niedrigen Ästen des Flüsterwalds und beobachtet alles, was sich bewegt. Wer ihren Blick erwidert, spürt ein Frösteln – und ihre Krallen sind schneller, als man hinsehen kann.',
    { hp: 24, atk: 9, spa: 10, def: 6, spd: 13 }, { hp: 4, atk: 2, spa: 2, def: 1, spd: 2 },
    [[1, 'schnabelhieb'], [1, 'federfluch'], [4, 'sturzflug'], [8, 'schattensturm']]);

  sp('ninetails', 5, 'Ninetails', 'feuer', 'common', 'Wiesen, Flüsterwald und Irrlicht-Moor',
    'Ein großer Fuchs mit blutrotem, struppigem Fell und gefletschten Zähnen. Seine bernsteinfarbenen Augen glühen im hohen Gras, und sein Schweif peitscht Funken, wenn er sich bedroht fühlt. Er jagt allein und gibt niemals Beute her.',
    { hp: 24, atk: 10, spa: 11, def: 6, spd: 11 }, { hp: 4, atk: 2, spa: 2, def: 1, spd: 2 },
    [[1, 'schweifhieb'], [1, 'glutfunke'], [4, 'flammenwirbel'], [8, 'feuersturm']]);

  sp('giftspinne', 6, 'Giftspinne', 'gift', 'common', 'Flüsterwald und Irrlicht-Moor',
    'Eine fette grüne Spinne mit einem Panzer aus vielen Augen und blutroten Giftzähnen. Sie lauert in feuchtem Laub und wartet regungslos, bis etwas Warmes vorbeikommt. Wer sie einmal gesehen hat, hört ihr Tippeln noch wochenlang im Traum.',
    { hp: 24, atk: 10, spa: 8, def: 7, spd: 12 }, { hp: 4, atk: 2, spa: 2, def: 1, spd: 2 },
    [[1, 'giftzahn'], [1, 'zungenschlag'], [4, 'giftblase'], [7, 'giftschock']]);

  sp('werwolf', 7, 'Werwolf', 'schatten', 'uncommon', 'Flüsterwald, Irrlicht-Moor, Frostgrat und Aschegrund',
    'Ein muskulöser Werwolf mit zotteligem, kohleschwarzem Fell und klaffendem Rachen. Fetzen zerrissener Kleidung hängen an seiner Hüfte, und seine Krallen sind zum Sprung gespannt. Wenn der Mond hinter den Wolken verschwindet, hört man sein Knurren durch den Wald.',
    { hp: 30, atk: 13, spa: 7, def: 9, spd: 12 }, { hp: 5, atk: 3, spa: 1, def: 2, spd: 2 },
    [[1, 'schattenbiss'], [1, 'heulen'], [4, 'finsterklaue'], [8, 'schattenfetzen']]);

  sp('waldbaer', 8, 'Wald Bär', 'pflanze', 'uncommon', 'Wiesen, Flüsterwald und Greyfell',
    'Ein gigantischer Braunbär, auf dessen Rücken ein ganzer kleiner Wald wächst. Zwischen seinen Schultern ragen Bäume in den Himmel, und Moos überzieht sein zerfurchtes Fell. Er schläft jahrzehntelang, doch wer seinen Wald betritt, weckt einen Berg aus Muskeln und Holz.',
    { hp: 40, atk: 14, spa: 7, def: 12, spd: 5 }, { hp: 6, atk: 2, spa: 1, def: 2, spd: 1 },
    [[1, 'rankenhieb'], [1, 'moorfaust'], [4, 'schlingwurzel'], [8, 'dschungelwut'], [10, 'regeneration']]);

  sp('reaper', 9, 'Reaper', 'geist', 'uncommon', 'Irrlicht-Moor, Frostgrat und Schloss Duskcrown',
    'Ein hagerer Schnitter in zerlumptem schwarzem Tuch, das Gesicht eine bleiche Maske. In der Hand führt er eine blutige Sense, die im Mondlicht kalt aufleuchtet. Er kommt nicht, um zu ernten – er kommt, um zu sammeln, was nicht weitergehen will.',
    { hp: 30, atk: 12, spa: 13, def: 8, spd: 11 }, { hp: 5, atk: 2, spa: 3, def: 1, spd: 2 },
    [[1, 'spuk'], [1, 'irrlicht'], [4, 'seelenraub'], [8, 'totenruf'], [11, 'alptraum']]);

  sp('skelettdrache', 10, 'Skelettdrache', 'drache', 'rare', 'Irrlicht-Moor, Frostgrat, Greyfell und Dach von Schloss Duskcrown',
    'Ein knöcherner Drache mit freiliegenden Rippen und Fetzen von moosigen Schuppen. Seine leeren Augenhöhlen glimmen blass, und zerfetzte Barthaare flattern wie Rauch um seinen Schädel. Er schwebt lautlos über dem Boden, als hätte ihn der Tod selbst in die Lüfte gehoben.',
    { hp: 34, atk: 13, spa: 13, def: 10, spd: 11 }, { hp: 6, atk: 2, spa: 2, def: 2, spd: 1 },
    [[1, 'drachenklaue'], [1, 'spuk'], [4, 'splitterodem'], [7, 'glanzklaue'], [10, 'kristallsturm']]);

  sp('odin', 11, 'Odin', 'blitz', 'rare', 'Greyfell-Pässe und Dach von Schloss Duskcrown',
    'Ein hoher Krieger mit Speer, der auf einem achtbeinigen Ross durch die Wolken reitet. Über seiner Rüstung liegt ein kaltes Leuchten, und sein Speer zieht eine Spur aus Blitzen hinter sich her. Er prüft jeden, der ihm begegnet – und nur wenige bestehen die Prüfung.',
    { hp: 34, atk: 13, spa: 12, def: 11, spd: 13 }, { hp: 5, atk: 3, spa: 2, def: 2, spd: 2 },
    [[1, 'blitzschnabel'], [1, 'funkenschlag'], [4, 'sturmflug'], [8, 'donnerkeil']]);

  sp('archangel', 12, 'Archangel', 'licht', 'rare', 'Greyfell-Pässe und Dach von Schloss Duskcrown',
    'Eine Erzengelin in silberner Rüstung mit einem großen Schwert und Flügeln aus reinem Licht. Sie schwebt über dem Boden, und wo ihr Blick hintrifft, weicht die Dunkelheit zurück. Sie kämpft nicht aus Zorn, sondern weil sie geschworen hat, das Licht zu halten.',
    { hp: 32, atk: 13, spa: 14, def: 11, spd: 12 }, { hp: 5, atk: 2, spa: 3, def: 2, spd: 2 },
    [[1, 'runenhieb'], [1, 'lichtblitz'], [4, 'segen'], [8, 'sonnenlanze']]);

  sp('ugin', 13, 'Ugin', 'blitz', 'boss', 'Verborgener Schacht bei Ravenshollow',
    'Ugin, das Auge des Sturms: Ein uralter Drache mit schimmernder blauer Aura, der über dem dunklen Schacht schwebt. Sein Name steht in keiner Chronik, und sein Blick lässt das Gewitter über den Dächern von Ravenshollow erzittern. Wer ihn sucht, findet ihn – aber nicht jeder kehrt zurück.',
    { hp: 70, atk: 20, spa: 24, def: 15, spd: 18 }, { hp: 6, atk: 2, spa: 2, def: 2, spd: 2 },
    [[1, 'sturmflug'], [1, 'funkenschlag'], [1, 'drachenklaue'], [6, 'glanzklaue'], [10, 'donnerkeil'], [14, 'kreischen'], [18, 'kristallsturm'], [22, 'blizzard']]);

  sp('tiamat', 14, 'Weltenreißer', 'drache', 'boss', 'Dach von Schloss Duskcrown',
    'Ein Drachengott mit fünf Köpfen in fünf Farben, die auf vier Beinen stehen und zwei gewaltige Schwingen ausbreiten. Jeder Kopf ist ein eigener Hunger, jeder Atem ein anderes Verderben. Sie ist der Ursprung des Risses – und wenn sie nicht gestoppt wird, verschlingt sie unsere Welt als Nächste.',
    { hp: 58, atk: 17, spa: 19, def: 14, spd: 13 }, { hp: 7, atk: 2, spa: 2, def: 1, spd: 1 },
    [[1, 'drachenklaue'], [1, 'splitterodem'], [1, 'glutfunke'], [1, 'wasserstrahl'], [6, 'flammenwirbel'], [8, 'gischtsturm'], [10, 'donnerkeil'], [12, 'kristallsturm'], [14, 'weltenriss']]);

  sp('sirfluffy', 15, 'Sir Fluffy', 'schatten', 'common', 'Wiesen, Heide, Schwarzpfad und Toadwick',
    'Ein flauschiger schwarzer Kater mit goldener Halskrause und viel zu scharfen Krallen. Er schnurrt wie ein Kessel, doch wer ihn am Bauch streichelt, lernt seine Zähne kennen.',
    { hp: 26, atk: 10, spa: 11, def: 7, spd: 13 }, { hp: 4, atk: 2, spa: 2, def: 1, spd: 2 },
    [[1, 'schnabelhieb'], [1, 'federfluch'], [4, 'sturzflug'], [7, 'trugbild'], [10, 'schattensturm'], [13, 'alpdruecken']]);

  sp('ghostofnature', 16, 'Ghost of Nature', 'pflanze', 'uncommon', 'Flüsterwald, Irrlicht-Moor und Toadwick',
    'Ein schwebender Hüter aus Moos, Ranken und altem Nebel. Wo er vorübergleitet, sprießen Pilze aus dem Boden, und die Luft riecht nach feuchter Erde.',
    { hp: 32, atk: 10, spa: 14, def: 9, spd: 9 }, { hp: 6, atk: 1, spa: 2, def: 2, spd: 1 },
    [[1, 'rankenhieb'], [1, 'laubschauer'], [4, 'spuk'], [8, 'schlingwurzel'], [11, 'sporennebel'], [14, 'dschungelwut']]);

  sp('jester', 17, 'Jester', 'geist', 'uncommon', 'Flüsterwald, Pilzwald und Schloss Duskcrown',
    'Ein grinsender Hofnarr mit schellender Kappe und einem Lächeln, das zu breit für sein Gesicht ist. Er lacht im Kampf, und sein Lachen hallt noch lange nach, wenn er längst verschwunden ist.',
    { hp: 29, atk: 9, spa: 13, def: 8, spd: 14 }, { hp: 5, atk: 1, spa: 3, def: 1, spd: 2 },
    [[1, 'irrlicht'], [1, 'spuk'], [4, 'trugbild'], [8, 'fluchblick'], [11, 'alpdruecken'], [14, 'alptraum']]);

  sp('chimare', 18, 'Chimäre', 'feuer', 'uncommon', 'Aschegrund und Schloss Duskcrown',
    'Löwe, Ziege und Schlange in einem Leib. Aus dem Raubtierrachen schlägt Feuer, aus den Ziegenhörnern tropft Pech, und der Schlangenschwanz zischt Gift. Sie jagt alles, was atmet – auch sich selbst.',
    { hp: 32, atk: 14, spa: 13, def: 9, spd: 10 }, { hp: 5, atk: 2, spa: 2, def: 2, spd: 1 },
    [[1, 'glutfunke'], [1, 'giftzahn'], [4, 'flammenwirbel'], [8, 'feuersturm'], [11, 'giftatem'], [14, 'erdbeben']]);

  sp('troll', 19, 'Der Troll', 'stein', 'uncommon', 'Heide, Frostgrat und Aschegrund',
    'Ein massiger Troll mit einer Haut aus rissigem Fels und Schultern breiter als eine Stalltür. Er schläft im Heidekraut, bis etwas vorbeikommt, das man zerschlagen kann. Sein Knurren lässt die Steine auf der Heide zittern.',
    { hp: 38, atk: 15, spa: 6, def: 13, spd: 6 }, { hp: 6, atk: 2, spa: 1, def: 2, spd: 1 },
    [[1, 'steinfaust'], [1, 'einrollen'], [4, 'steinhaut'], [8, 'felswurf'], [11, 'erdbeben'], [14, 'klingensturm']]);

  sp('kinglessknight', 20, 'Kingless Knight', 'stein', 'rare', 'Aschegrund und Schloss Duskcrown',
    'Ein leerer Harnisch, der noch immer für einen König kämpft, den es nicht mehr gibt. In der Rüstung knirscht Asche, und sein Schwertarm hebt sich, sobald ein Fremder die Schwelle betritt.',
    { hp: 34, atk: 15, spa: 8, def: 14, spd: 8 }, { hp: 6, atk: 2, spa: 1, def: 3, spd: 1 },
    [[1, 'steinfaust'], [1, 'schnabelhieb'], [4, 'steinhaut'], [8, 'felswurf'], [11, 'finsterklaue'], [14, 'klingensturm']]);

  sp('vampir', 21, 'Vampir Lord', 'schatten', 'rare', 'Schloss Duskcrown',
    'Ein blasser Fürst in zerschlissenem Samt, der in den Gemächern des Schlosses über seine eigenen Ahnen herrscht. Sein Schatten ist nie dort, wo er sein sollte, und sein Lächeln zeigt zu viele Zähne.',
    { hp: 32, atk: 12, spa: 15, def: 10, spd: 13 }, { hp: 5, atk: 2, spa: 3, def: 2, spd: 2 },
    [[1, 'schattenbiss'], [1, 'nachtnebel'], [4, 'seelenraub'], [8, 'schattenkuss'], [11, 'finsterklaue'], [14, 'alptraum']]);

  sp('koenigin', 22, 'Königin der Toten', 'geist', 'rare', 'Irrlicht-Moor und Schloss Duskcrown',
    'Eine bleiche Königin mit einer Krone aus Knochen und einem Schleier aus Spinnweben. Ihre Augen sind leer, doch sie sieht alles – und wen sie ansieht, der friert bis ins Mark.',
    { hp: 34, atk: 10, spa: 16, def: 11, spd: 10 }, { hp: 6, atk: 1, spa: 3, def: 2, spd: 2 },
    [[1, 'spuk'], [1, 'fluchblick'], [4, 'totenruf'], [8, 'schattenkuss'], [11, 'seelenraub'], [14, 'alptraum']]);

  sp('regenbogen', 23, 'Regenbogendrache', 'drache', 'boss', 'Verborgene Klippe bei Blackwater',
    'Ein schillernder Drache, dessen Schuppen jede Farbe des Nordlichts tragen. Er schläft an der Klippe über dem Meer, und wer ihn weckt, sieht sein eigenes Spiegelbild in hundert Farben zerspringen.',
    { hp: 60, atk: 18, spa: 21, def: 14, spd: 16 }, { hp: 6, atk: 3, spa: 3, def: 2, spd: 2 },
    [[1, 'drachenklaue'], [1, 'splitterodem'], [6, 'glanzklaue'], [10, 'blizzard'], [14, 'sonnenlanze'], [18, 'kristallsturm'], [22, 'donnerhall']]);

  sp('rotdrache', 24, 'Schlackenfürst', 'drache', 'boss', 'Glutschlund bei Ashford',
    'Ein uralter Drache aus geschwärztem Erz und glühender Lava. Sein Atem schmilzt Stein, und wo er landet, bleibt eine Spur aus Schlacke und Rauch. Die Schmiede von Ashford erzählen sich seinen Namen nur im Flüsterton.',
    { hp: 64, atk: 22, spa: 20, def: 15, spd: 14 }, { hp: 6, atk: 3, spa: 3, def: 2, spd: 2 },
    [[1, 'drachenklaue'], [1, 'glutfunke'], [6, 'flammenwirbel'], [10, 'glanzklaue'], [14, 'feuersturm'], [18, 'erdbeben'], [22, 'kristallsturm']]);

  sp('sternstaub', 25, 'Sternstaub Drache', 'drache', 'boss', 'Leuchtender Hain bei Toadwick',
    'Ein zarter Drache, der zwischen den Riesenpilzen von Toadwick schwebt und leuchtenden Sternenstaub verliert. Er wirkt sanft wie eine Mondnacht – bis er die Zähne zeigt und der Hain vor seinem Kreischen bebt.',
    { hp: 58, atk: 17, spa: 23, def: 13, spd: 17 }, { hp: 6, atk: 2, spa: 4, def: 2, spd: 2 },
    [[1, 'splitterodem'], [1, 'irrlicht'], [6, 'glanzklaue'], [10, 'alpdruecken'], [14, 'blizzard'], [18, 'kristallsturm'], [22, 'donnerhall']]);

  // 0.14.0: Wegweiser-Miniboss von Ravenshollow (kosmischer Horror, Kapellen-Bestie). Werte wie der frühere Platzhalter.
  sp('kapellenchor', 28, 'Der Kapellenchor', 'schatten', 'boss', 'Ravenshollow (Wegweiser-Boss)',
    'Ein gedrungener, gebeugter Leib aus blass-grauer Haut, zwischen dessen Schultern ein verdrehtes Geweih wie dürre Äste in die Nacht ragt. Der eine Arm ist viel zu groß und endet in langen, zerfetzten Krallen, der andere ist dürr und verdorrt. Zwischen aufgerissenen Fleischlappen liegen die Rippen frei, gelbe Pusteln glühen auf Rücken und Schultern, und Fetzen eines alten Kirchengewands hängen von seinen Hüften. Ein einzelnes Auge brennt in dem fast gesichtslosen Kopf, während violetter Nebel um seine Füße kriecht.',
    { hp: 24, atk: 9, spa: 10, def: 6, spd: 13 }, { hp: 4, atk: 2, spa: 2, def: 1, spd: 2 },
    [[1, 'schnabelhieb'], [1, 'federfluch'], [4, 'sturzflug'], [8, 'schattensturm']]);

  // 0.26.0: Monster aus den Elie-Studio-Paketen (Gratis-Teile). Namen im Ton des Spiels, nicht die Katalognamen.
  // Die beiden Wegweiser-Minibosse stehen in MINIBOSSES (Pinecliff: Abyssal Hierophant, Toadwick: Eldritch Horror).
  sp('hierophant', 29, 'Abyssal Hierophant', 'schatten', 'boss', 'Pinecliff (Wegweiser-Boss)',
    'Ein hagerer Priester des Abgrunds in einer lila Robe, aus deren Schultern lila Tentakel kriechen. Er führt einen hohen Stab, gekrönt von einer glühenden Kugel. Wo er geht, verstummen die Glocken – bis er selbst die seinige hebt. Er spricht nicht mit Sterblichen, er spricht über sie.',
    { hp: 34, atk: 12, spa: 16, def: 10, spd: 11 }, { hp: 5, atk: 2, spa: 3, def: 2, spd: 2 },
    [[1, 'schnabelhieb'], [1, 'federfluch'], [8, 'siechstab'], [12, 'abgrundglocke'], [16, 'seelenraub']]);

  sp('eldritch', 30, 'Eldritch Horror', 'schatten', 'boss', 'Toadwick (Wegweiser-Boss)',
    'Ein kriechender Leib aus rotem Fleisch und violetten Tentakeln, übersät von Augen, die alle in dieselbe Richtung sehen. Zwischen den Rippen klafft ein Schlund, der Geräusche macht wie nasses Holz. Wer ihm zu lange zusieht, vergisst seinen eigenen Namen.',
    { hp: 40, atk: 15, spa: 18, def: 11, spd: 10 }, { hp: 6, atk: 2, spa: 3, def: 2, spd: 2 },
    [[1, 'schattenbiss'], [1, 'federfluch'], [14, 'schattensturm'], [18, 'schlundpeitsche'], [20, 'alptraum'], [22, 'abgrundsog'], [24, 'schattenfetzen']]);

  sp('gruftklage', 31, 'Die Gruftklage', 'geist', 'rare', 'Whisper Trail (Flüsterwald)',
    'Eine gesichtslose Gestalt in zerlumptem Leichentuch, die lautlos über dem Moos schwebt. Ihr Klagen klingt wie Wind in leeren Särgen. Wer sie hört, dreht sich um – und sieht nur Nebel, der sich bewegt.',
    { hp: 27, atk: 9, spa: 14, def: 7, spd: 12 }, { hp: 4, atk: 1, spa: 3, def: 1, spd: 2 },
    [[1, 'spuk'], [1, 'federfluch'], [4, 'irrlicht'], [7, 'seelenraub'], [9, 'alptraum']]);

  sp('pestkriecher', 32, 'Der Pestkriecher', 'gift', 'rare', 'Sporeway (Pilzwald)',
    'Ein gedrungener Leib aus bleichem Knochen und rotem Fleisch, der auf zu vielen dünnen Gliedern durch das Laub kriecht. Aus seinen Rückenwucherungen tropft eine Brühe, die den Boden schwärzt. Wo er verweilt, wächst nichts mehr.',
    { hp: 34, atk: 14, spa: 9, def: 10, spd: 10 }, { hp: 6, atk: 2, spa: 1, def: 2, spd: 2 },
    [[1, 'giftzahn'], [1, 'zungenschlag'], [6, 'giftblase'], [12, 'saeurestrahl'], [16, 'giftschock'], [22, 'giftatem']]);

  sp('berserkerwolf', 33, 'Der Berserkerwolf', 'schatten', 'rare', 'Glowcap Pass (Flüsterwald)',
    'Ein Wolf, größer als ein ausgewachsener Bär, mit Eisenplatten auf den Schultern und Narben, die nie verheilt sind. Seine Augen brennen bernsteinfarben aus dem dunklen Fell. Er kämpft nicht um Beute – er kämpft, weil er nicht anders kann.',
    { hp: 31, atk: 16, spa: 8, def: 9, spd: 14 }, { hp: 5, atk: 3, spa: 1, def: 2, spd: 2 },
    [[1, 'schattenbiss'], [1, 'heulen'], [6, 'finsterklaue'], [10, 'schattenfetzen'], [14, 'klingensturm'], [18, 'schattensturm']]);

  sp('glutkoloss', 34, 'Der Glutkoloss', 'feuer', 'rare', 'Cinder Trail (Aschegrund)',
    'Ein Koloss aus geschwärztem Eisen, in dessen Brustkorb ein Ofen glüht. Aus seinen Schulterrohren zischt Dampf, und jeder Schritt lässt Funken aus dem Boden springen. Er wurde gebaut, um Tore zu brechen – und hat vergessen, wann er aufhören soll.',
    { hp: 44, atk: 16, spa: 12, def: 14, spd: 6 }, { hp: 7, atk: 2, spa: 2, def: 3, spd: 1 },
    [[1, 'glutfunke'], [1, 'steinfaust'], [8, 'flammenwirbel'], [14, 'felswurf'], [18, 'feuersturm'], [22, 'erdbeben']]);

  sp('blutrichter', 35, 'Der Blutrichter', 'stein', 'rare', 'Heather Rise (Aschegrund)',
    'Ein geharnischter Henker mit breiter Axt und einem Helm, unter dem nichts Menschliches mehr sitzt. Auf seinen Schulterplatten wachsen Hörner aus dunklem Erz. Er richtet jeden, der ihm begegnet – das Urteil fällt er danach.',
    { hp: 42, atk: 17, spa: 8, def: 14, spd: 7 }, { hp: 6, atk: 3, spa: 1, def: 3, spd: 1 },
    [[1, 'schattenbiss'], [1, 'steinfaust'], [10, 'klingensturm'], [18, 'schattenfetzen'], [26, 'felswurf'], [30, 'erdbeben'], [38, 'schattensturm']]);

  sp('siechenprediger', 36, 'Der Siechenprediger', 'gift', 'rare', 'Mireford (Stadt)',
    'Ein aufgequollener Prediger mit krummen Hörnern und einem Gesicht, das unter der Kapuze wie Wachs zerläuft. In seinen Händen hält er ein Buch aus Haut, dessen Seiten flüstern. Er predigt von der Seuche, die alle gleich macht.',
    { hp: 38, atk: 11, spa: 17, def: 11, spd: 11 }, { hp: 6, atk: 1, spa: 3, def: 2, spd: 2 },
    [[1, 'giftblase'], [1, 'federfluch'], [12, 'giftpilz'], [20, 'giftatem'], [30, 'saeurestrahl'], [38, 'alptraum'], [44, 'sporennebel'], [51, 'giftschock']]);

  sp('eisenbild', 37, 'Das Eisenbild', 'stein', 'rare', 'Mire Causeway (Moor)',
    'Ein wandelnder Panzer mit blasser Totenmaske und einem Kessel voller Galle auf dem Rücken. Seine Gelenke ächzen wie altes Gebälk, und aus den Augenlöchern sickert trüber Dampf. Es war einst ein Schutzheiligtum – jetzt schleppt es nur noch seine Ketten mit sich.',
    { hp: 44, atk: 16, spa: 13, def: 16, spd: 8 }, { hp: 6, atk: 2, spa: 2, def: 3, spd: 1 },
    [[1, 'steinfaust'], [1, 'funkenschlag'], [12, 'felswurf'], [22, 'klingensturm'], [30, 'donnerkeil'], [40, 'erdbeben'], [47, 'donnerhall']]);

  sp('bronzelast', 38, 'Die Bronzelast', 'stein', 'rare', 'Thornbury (Stadt)',
    'Ein massiger Kriegskoloss aus brüniertem Erz, dessen linker Arm zu einem gewaltigen Geschütz umgebaut wurde. Rauch steigt aus seinem Nacken, und hinter dem Visier brennt ein einzelnes rotes Licht. Wo es steht, ist der Boden von Asche bedeckt.',
    { hp: 50, atk: 18, spa: 15, def: 16, spd: 6 }, { hp: 7, atk: 2, spa: 2, def: 3, spd: 1 },
    [[1, 'steinfaust'], [1, 'glutfunke'], [14, 'flammenwirbel'], [26, 'erdbeben'], [36, 'feuersturm'], [44, 'felswurf'], [50, 'klingensturm'], [55, 'donnerhall']]);

  sp('eiswinter', 39, 'Der Eiswinter', 'eis', 'rare', 'Moor Ridge Way (Frostgrat)',
    'Ein breiter Koloss aus blauem Eis und schwarzem Gestein, dessen Schultern von Kristallzacken gekrönt sind. Sein Atem gefriert die Luft zu Nadeln, und unter seiner Faust splittert der Fels. In der Stille des Frostgrats hört man ihn erst, wenn es zu spät ist.',
    { hp: 48, atk: 17, spa: 15, def: 15, spd: 7 }, { hp: 7, atk: 2, spa: 2, def: 3, spd: 1 },
    [[1, 'frostbiss'], [1, 'kaelteschauer'], [8, 'eissplitter'], [18, 'blizzard'], [28, 'steinfaust'], [38, 'felswurf'], [48, 'erdbeben'], [54, 'blizzard']]);

  sp('abgrundhetzer', 40, 'Der Abgrundhetzer', 'schatten', 'rare', 'Greyfell (Stadt)',
    'Ein gepanzerter Wolf mit violetten Flammen auf dem Rücken und Augen wie zwei kalte Sterne. Seine Klauen hinterlassen Risse in der Luft, die langsam wieder zuklappen. Er jagt nicht aus Hunger, sondern weil ihn etwas aus der Tiefe ruft.',
    { hp: 44, atk: 18, spa: 12, def: 12, spd: 15 }, { hp: 6, atk: 3, spa: 2, def: 2, spd: 2 },
    [[1, 'schattenbiss'], [1, 'heulen'], [12, 'finsterklaue'], [24, 'schattenfetzen'], [34, 'schattensturm'], [46, 'weltenriss'], [52, 'alptraum'], [60, 'seelenfrass']]);

  sp('karminschwinge', 41, 'Die Karminschwinge', 'drache', 'rare', 'Blackwater Road (Küste)',
    'Ein geschuppter Drache in der Farbe geronnenen Blutes, mit breiten Schwingen und einer Halskrause aus Knochenplatten. Sein Atem riecht nach heißem Eisen, und sein Kreischen lässt die Klippen widerhallen. Die Fischer von Blackwater werfen ihm Fische zu, damit er weiterzieht.',
    { hp: 46, atk: 18, spa: 18, def: 13, spd: 13 }, { hp: 6, atk: 3, spa: 3, def: 2, spd: 2 },
    [[1, 'drachenklaue'], [1, 'glutfunke'], [10, 'flammenwirbel'], [20, 'splitterodem'], [30, 'glanzklaue'], [38, 'feuersturm'], [45, 'kristallsturm']]);

  /* ===== STARTER & EVOLUTIONSBAUM ===== */
  sp('drache', 26, 'Glutwelpe', 'drache', 'common', 'Begleiter des Hüters',
    'Ein junger Drache mit schuppigem rotem Panzer und kleinen Flügeln, der noch nach Asche und warmem Stein riecht. Er hat dich gewählt, noch bevor du Lockley betreten hast, und weicht dir seither nicht von der Seite. Sein Feuer ist noch klein, doch sein Wille ist größer als seine Flügelspannweite.',
    { hp: 28, atk: 12, spa: 12, def: 8, mdef: 8, spd: 10, mana: 16 }, { hp: 5, atk: 2, spa: 2, def: 2, mdef: 2, spd: 2, mana: 3 },
    [[1, 'drachenklaue'], [1, 'glutfunke'], [4, 'splitterodem'], [8, 'flammenwirbel'], [12, 'glanzklaue'], [16, 'feuersturm'], [20, 'kristallsturm']]);

  sp('starter2', 27, 'Brandschwinge', 'drache', 'rare', 'Erste Evolutionsstufe des Glut-Wegs',
    'Die erste Reifestufe des Glutwelpen: größer, schlanker und deutlich angriffslustiger. Die Schuppen sind zu dunklem Brandrot gereift, die Krallen länger, und aus seinen Nüstern steigt beständig warmer Rauch.',
    { hp: 44, atk: 16, spa: 17, def: 12, mdef: 12, spd: 13, mana: 20 }, { hp: 6, atk: 2, spa: 3, def: 2, mdef: 2, spd: 2, mana: 3 },
    [[1, 'drachenklaue'], [1, 'glutfunke'], [1, 'splitterodem'], [6, 'flammenwirbel'], [10, 'glanzklaue'], [14, 'feuersturm'], [18, 'kristallsturm'], [22, 'erdbeben']]);

  // Evolutionsbaum: Starter links. Nur der Glut-Weg ist spielbar; die drei anderen Wege sind Platzhalter („Coming soon“).
  NB.Data.EVOLUTION = {
    starter: 'drache',
    unlockLevels: [10, 30, 60],
    branches: [
      { id: 'glut', name: 'Glut', desc: 'Weg des Feuers', species: ['starter2', 'rotdrache', 'tiamat'] },
      { id: 'nordlicht', name: 'Nordlicht', desc: 'Weg des Lichts', coming: true, species: [] },
      { id: 'knochen', name: 'Knochen', desc: 'Weg der Geister', coming: true, species: [] },
      { id: 'sturm', name: 'Sturm', desc: 'Weg des Blitzes', coming: true, species: [] }
    ]
  };

  /* ===== WEGWEISER-MINIBOSSE & LEVEL-CAP ===== */
  // Jede Stadt hat einen Miniboss (Platzhalter: vorhandene Monsterarten). Er sperrt den Weg zur nächsten Stadt
  // und bestimmt das Level-Cap: Man kann nur bis zu „cap“ leveln, bis der Boss besiegt ist. Nach dem letzten Boss ist Level 100 frei.
  NB.Data.MINIBOSSES = [
    { id: 'mb_nebelhain', town: 'nebelhain', townName: 'Ravenshollow', flag: 'miniboss_nebelhain', species: 'kapellenchor', name: 'Der Kapellenchor', level: 8, cap: 12, pos: [16, 4], nextArea: 'r1', nextName: 'Pinecliff', rewardGold: 80,
      intro: ['Hörst du die Glocken, Jäger? Sie läuten dein Ende.', 'Die Kapelle hungert. Bleib stehen, damit wir dich besingen können.'],
      win: ['Der Chor verstummt. Nur Asche fällt aus den Kehlen.', 'Die Straße nach Pinecliff liegt offen. Geh – bevor der Gesang wiederkommt.'],
      lose: ['Kehre zurück, wenn dein Blut heißer ist. Die Quelle wäscht die Schande ab.'],
      after: ['Der Chor schweigt. Pinecliff liegt im Norden.'] },
    { id: 'mb_kiefernklamm', town: 'kiefernklamm', townName: 'Pinecliff', flag: 'miniboss_kiefernklamm', species: 'hierophant', name: 'Abyssal Hierophant', level: 16, cap: 20, pos: [3, 14], nextArea: 'r3', nextName: 'Toadwick', rewardGold: 160, biome: 'mb_hierophant',
      intro: ['Die Glocke läutet nicht für die Toten. Sie läutet für dich.', 'Knie nieder vor dem Abgrund, Jäger – oder werde zu seinem Altar.'],
      win: ['Die Glocke zerspringt. Die Kugel auf seinem Stab erlischt.', 'Der Glowcap Pass nach Toadwick ist offen. Geh – der Abgrund sieht dir noch nach.'],
      lose: ['Der Abgrund nimmt keine Unfertigen. Ruh dich an der Quelle in Pinecliff aus und komm wieder.'],
      after: ['Der Hierophant schweigt. Der Glowcap Pass nach Toadwick ist offen.'] },
    { id: 'mb_toadwick', town: 'toadwick', townName: 'Toadwick', flag: 'miniboss_toadwick', species: 'eldritch', name: 'Eldritch Horror', level: 24, cap: 28, pos: [16, 19], nextArea: 'r8', nextName: 'Ashford', rewardGold: 240, biome: 'mb_eldritch',
      intro: ['Augen im Dunkeln. Mäuler im Fleisch. Wir haben dich geschmeckt, bevor du geboren warst.', 'Der Sporeway riecht nach Angst. Komm näher – wir haben Hunger auf mehr.'],
      win: ['Die Tentakel sinken. Der Schlund schließt sich über sich selbst.', 'Der Sporeway nach Ashford ist frei. Geh, solange die Sterne noch richtig stehen.'],
      lose: ['Der Schlund spuckt dich aus. Wach an der Quelle in Toadwick auf – und bete, dass er dich nicht wiederfindet.'],
      after: ['Der Schlund ist verstummt. Der Sporeway nach Ashford ist offen.'] },
    { id: 'mb_ashford', town: 'ashford', townName: 'Ashford', flag: 'miniboss_ashford', species: 'chimare', name: 'Chimäre', level: 32, cap: 36, pos: [16, 19], nextArea: 'r7', nextName: 'Thornbury', rewardGold: 320,
      intro: ['Drei Mäuler. Ein Hunger. Rate, welches dich zuerst frisst.', 'Die Esse brennt für dich, Jäger. Komm näher.'],
      win: ['Zu Asche. Alle drei.', 'Der Cinder Trail nach Thornbury ist frei. Die Glut vergisst nicht.'],
      lose: ['Verbrannt. Kühl dich an der Quelle in Ashford und komm wieder.'],
      after: ['Die Glut schwelt, doch sie beugt sich. Der Cinder Trail nach Thornbury ist offen.'] },
    { id: 'mb_thornbury', town: 'thornbury', townName: 'Thornbury', flag: 'miniboss_thornbury', species: 'troll', name: 'Der Troll', level: 40, cap: 44, pos: [16, 18], nextArea: 'r6', nextName: 'Blackwater', rewardGold: 400,
      intro: ['Stein. Knochen. Heide. Du bist nur ein Windhauch davor.', 'Hünengrab oder Grab – wähle, Jäger.'],
      win: ['…der Stein fällt. Die Heide atmet.', 'Die Heather Rise nach Blackwater ist offen. Geh hinab zum Meer.'],
      lose: ['Der Troll steht. Ruh dich an der Quelle in Thornbury aus, dann versuch es noch einmal.'],
      after: ['Der Stein ruht. Die Heather Rise nach Blackwater ist offen.'] },
    { id: 'mb_blackwater', town: 'blackwater', townName: 'Blackwater', flag: 'miniboss_blackwater', species: 'seeschlange', name: 'Seeschlange', level: 48, cap: 52, pos: [30, 14], nextArea: 'r5', nextName: 'Ravenshollow', rewardGold: 480,
      intro: ['Die Flut brachte dich. Die Flut nimmt dich wieder.', 'Hörst du die Klippen singen? Sie singen von Ertrunkenen.'],
      win: ['Die Brandung schweigt. Zum ersten Mal seit hundert Jahren.', 'Die Blackwater Road nach Ravenshollow ist offen. Geh, ehe die Flut kehrt.'],
      lose: ['Die See spült dich an den Strand. Ruh dich an der Quelle in Blackwater aus.'],
      after: ['Die Klippen schweigen. Die Blackwater Road nach Ravenshollow ist offen.'] },
    { id: 'mb_moorfurt', town: 'moorfurt', townName: 'Mireford', flag: 'miniboss_moorfurt', species: 'reaper', name: 'Reaper', level: 56, cap: 60, pos: [16, 3], nextArea: 'r4', nextName: 'Greyfell', rewardGold: 560,
      intro: ['Jede Seele hat ein Gewicht. Ich habe viele gewogen.', 'Das Moor kennt deinen Namen. Es hat ihn schon lange nicht mehr gehört.'],
      win: ['Die Sense senkt sich. Das Moor atmet aus.', 'Der Moor Ridge Way nach Greyfell ist offen. Steig hinauf, wo der Schnee schweigt.'],
      lose: ['Das Moor verschlingt Ungeduld. Ruh dich an der Quelle in Mireford aus.'],
      after: ['Die Sense ruht. Der Moor Ridge Way nach Greyfell ist offen.'] },
    { id: 'mb_graugrat', town: 'graugrat', townName: 'Greyfell', flag: 'miniboss_graugrat', species: 'odin', name: 'Odin', level: 64, cap: 68, pos: [16, 3], nextArea: 'schloss', nextName: 'Schloss Duskcrown', rewardGold: 650,
      intro: ['Ein Auge opferte ich für Weisheit. Das andere siehst du jetzt.', 'Acht Runen. Acht Seelen. Das Tor ist näher, als du denkst.'],
      win: ['Die Runen schweigen. Der Himmel hält den Atem an.', 'Der Weg zum Schloss ist frei, dein Level-Cap liegt jetzt bei 100. Öffne den Schleier mit den acht Seelen – und steig hinauf zu Tiamat.'],
      lose: ['Der Gipfel verzeiht keine Schwäche. Ruh dich an der Quelle in Greyfell aus und komm stärker zurück.'],
      after: ['Die Runen sind still. Öffne den Schleier am Nordtor mit den acht Seelen.'] }
  ];

  /* ===== ITEMS & SHOPS ===== */
  const IT = NB.Data.ITEMS;
  IT.heiltrank = { id: 'heiltrank', name: 'Kleiner Heiltrank', price: 28, kind: 'heal', value: 35, battle: true, field: true, desc: 'Heilt 35 Leben eines Monsters.' };
  IT.grosser_heiltrank = { id: 'grosser_heiltrank', name: 'Großer Heiltrank', price: 64, kind: 'heal', value: 85, battle: true, field: true, desc: 'Heilt 85 Leben eines Monsters.' };
  IT.manaflasche = { id: 'manaflasche', name: 'Kleine Manaflasche', price: 22, kind: 'mana', value: 20, battle: true, field: true, desc: 'Füllt 20 Mana eines Monsters auf. Wirkt im Kampf und im Beutel.' };
  IT.grosse_manaflasche = { id: 'grosse_manaflasche', name: 'Große Manaflasche', price: 48, kind: 'mana', value: 55, battle: true, field: true, desc: 'Füllt 55 Mana eines Monsters auf. Wirkt im Kampf und im Beutel.' };
  IT.wutkraut = { id: 'wutkraut', name: 'Wutkraut', price: 30, kind: 'buff', stat: 'atk', stages: 1, battle: true, field: false, desc: 'Kräutermischung für dein Monster: Angriff +1 im Kampf.' };
  IT.schutzstein = { id: 'schutzstein', name: 'Schutzstein', price: 30, kind: 'buff', stat: 'def', stages: 1, battle: true, field: false, desc: 'Warmer Stein für dein Monster: Verteidigung +1 im Kampf.' };
  IT.nebelkraut = { id: 'nebelkraut', name: 'Nebelkraut', price: 40, kind: 'heal', value: 20, battle: true, field: true, desc: 'Heilt 20 Leben und vertreibt Schlaf aus den Gliedern.' };

  NB.Data.SHOPS = {
    nebelhain: {
      keeper: 'Krämerin Wilma',
      greeting: 'Willkommen in meiner Krambude! Frische kleine Heiltränke, Manaflaschen und Kräuter für deinen Drachen.',
      items: ['heiltrank', 'manaflasche', 'nebelkraut']
    },
    kiefernklamm: {
      keeper: 'Apotheker Bert',
      greeting: 'Waldkräuter, große Heiltränke und Manaflaschen aus meinem Schuppen. Alles legal, fast alles wirksam.',
      items: ['heiltrank', 'grosser_heiltrank', 'manaflasche', 'wutkraut']
    },
    moorfurt: {
      keeper: 'Moorhändlerin Ines',
      greeting: 'Aus dem Moor kommt nichts Gutes – außer meiner Ware. Große Heiltränke, große Manaflaschen und Kräuter aus dem Schilf.',
      items: ['grosser_heiltrank', 'manaflasche', 'grosse_manaflasche', 'schutzstein', 'nebelkraut']
    },
    graugrat: {
      keeper: 'Gipfelhändler Karl',
      greeting: 'Auf dem Gipfel zählt nur, was hält. Große Heiltränke, große Manaflaschen und starke Kräuter – greif zu, solange du noch alle Finger hast.',
      items: ['grosser_heiltrank', 'grosse_manaflasche', 'wutkraut', 'schutzstein']
    },
    blackwater: {
      keeper: 'Hafenkrämer Piet',
      greeting: 'Salzwasser in der Luft und Manaflaschen im Regal! Bei mir findest du alles für die Küste – Tränke, Mana und Kräuter.',
      items: ['heiltrank', 'grosser_heiltrank', 'manaflasche', 'grosse_manaflasche', 'nebelkraut']
    },
    thornbury: {
      keeper: 'Kräutlerin Maud',
      greeting: 'Heidekräuter, die nach Regen und Rauch riechen. Dazu große Tränke und Manaflaschen für kalte Nächte.',
      items: ['heiltrank', 'grosser_heiltrank', 'nebelkraut', 'schutzstein', 'wutkraut']
    },
    ashford: {
      keeper: 'Ofenmeister Hagen',
      greeting: 'Alles, was durch die Esse kommt, wird hart wie Erz. Große Heiltränke, große Manaflaschen und Kräuter, die im Feuer nicht verderben.',
      items: ['grosser_heiltrank', 'grosser_heiltrank', 'grosse_manaflasche', 'wutkraut', 'schutzstein']
    },
    toadwick: {
      keeper: 'Pilzhändlerin Fenna',
      greeting: 'Leuchtende Sporen, schimmernde Tränke und Manaflaschen aus den Pilzkappen. Die Pilze hier sind zahm – meistens.',
      items: ['grosser_heiltrank', 'grosse_manaflasche', 'nebelkraut', 'wutkraut', 'schutzstein']
    }
  };

  /* ===== QUESTS ===== */
  NB.Data.QUESTS = {
    q_katzen: {
      id: 'q_katzen', giver: 'leuchtturmwart_bram', town: 'blackwater', title: 'Pfoten im Dock',
      desc: 'Leuchtturmwärter Bram wird von Sir Fluffy und seinen Kumpanen belagert. Besiege 3 wilde Sir Fluffy an der Küste und auf den Wiesen.',
      species: 'sirfluffy', count: 3,
      offer: ['Diese schwarzen Kater! Sie klauen den Fischern den Fang und sehen mich dabei frech aus ihren goldenen Augen an.', 'Besiege drei von ihnen draußen an der Küste oder auf den Wiesen. Dafür gebe ich dir 160 Gold und zwei Große Heiltränke.'],
      progress: ['Die Kater streichen an der Salzstraße, am Schiffswrack und auf den Wiesen umher. Schau im hohen Gras nach ihnen!'],
      ready: ['Endlich! Die Heringe liegen wieder sicher in den Kisten.', 'Hier: 160 Gold und zwei Große Heiltränke. Komm gut nach Hause, Seefahrer.'],
      done: ['Der Leuchtturm leuchtet wieder ruhig. Die Kater haben sich auf die Klippen verzogen.'],
      reward: { gold: 160, items: { grosser_heiltrank: 2 } }
    },
    q_troll: {
      id: 'q_troll', giver: 'hirtin_elin', town: 'thornbury', title: 'Der Troll auf der Heide',
      desc: 'Hirtin Elin traut sich mit ihren Schafen nicht mehr auf die Heide. Besiege 3 Der Troll im Heidekraut.',
      species: 'troll', count: 3,
      offer: ['Ein Troll trampelt nachts über die Heide und hat mein bestes Schaf verjagt! Die anderen Schäfer lachen mich aus.', 'Besiege drei Trolle auf der Heide oder auf dem Weg nach Norden. Zur Belohnung gibt es 200 Gold und zwei Schutzsteine.'],
      progress: ['Der Troll schläft im hohen Heidekraut. Such an den Hängen von Heather Rise und im Heidemoor nach ihm.'],
      ready: ['Du hast es wirklich geschafft! Meine Schafe blöken wieder glücklich.', 'Nimm das: 200 Gold und zwei Schutzsteine. Die Steine haben schon manchen Sturz abgefangen.'],
      done: ['Manchmal höre ich nachts noch ein Brummen. Aber jetzt weiß ich, dass jemand auf die Heide aufpasst.'],
      reward: { gold: 200, items: { schutzstein: 2 } }
    },
    q_asche: {
      id: 'q_asche', giver: 'schmiedegesell_finn', town: 'ashford', title: 'Glut in der Esse',
      desc: 'Schmiedegesell Finn kann im Aschegrund nicht arbeiten, weil Chimären die Kohlenlager durchwühlen. Besiege 3 Chimären.',
      species: 'chimare', count: 3,
      offer: ['Im Aschegrund wühlen Chimären in unseren Kohlenlagern und versengen die Karren. Mein Meister kriegt vor Wut schon graue Haare!', 'Besiege drei Chimären draußen im Aschegrund oder auf dem Cinder Trail. Dafür bekommst du 240 Gold und zwei Wutkräuter.'],
      progress: ['Die Chimären streifen im hohen Aschengras um Ashford und auf dem Cinder Trail umher. Trau dich nur mit starken Monstern hinaus.'],
      ready: ['Jetzt können wir wieder schmieden! Der Ofen glüht schon.', 'Hier, 240 Gold und zwei Wutkräuter. Damit geht dir die Arbeit leichter von der Hand.'],
      done: ['Die Klingen aus Ashford sind wieder die schärfsten in ganz Lockley. Danke, Hüter!'],
      reward: { gold: 240, items: { wutkraut: 2 } }
    },
    q_pilze: {
      id: 'q_pilze', giver: 'sporenkundige_lumi', town: 'toadwick', title: 'Flüsternde Sporen',
      desc: 'Sporenkundige Lumi fürchtet, dass Ghost of Nature die Leuchtpilze krank macht. Besiege 3 Ghost of Nature im Pilzwald.',
      species: 'ghostofnature', count: 3,
      offer: ['Die Leuchtpilze flackern, und nachts flüstern Geister zwischen den Stämmen. Schuld sind die Ghost of Nature, die die Sporen aufwirbeln!', 'Besiege drei von ihnen im Sporenbruch oder auf dem Sporeway. Ich schenke dir 220 Gold und zwei Große Manaflaschen.'],
      progress: ['Die Ghost of Nature schweben im hohen Pilzgras rund um Toadwick und auf dem Sporeway. Horch auf das Flüstern!'],
      ready: ['Hörst du? Die Pilze summen wieder ihr altes Lied.', 'Hier sind 220 Gold und zwei Große Manaflaschen. Mögen deine Träume klar bleiben.'],
      done: ['Die Leuchtpilze strahlen wieder wie kleine Monde. Du bist immer willkommen in Toadwick.'],
      reward: { gold: 220, items: { grosse_manaflasche: 2 } }
    },
    q_beet: {
      id: 'q_beet', giver: 'bauer_benno', town: 'nebelhain', title: 'Wurzeln im Beet',
      desc: 'Bauer Benno hat Ärger mit Eulen, die seine Möhren anpicken. Besiege 3 wilde Eulen im hohen Gras.',
      species: 'eule', count: 3,
      offer: ['Meine Möhren! Jede Nacht kommen diese Eulen und picken sie an!', 'Wenn du drei von ihnen im hohen Gras besiegst, gebe ich dir 70 Gold und zwei Kleine Heiltränke. Abgemacht?'],
      progress: ['Noch nicht genug? Die Eulen sitzen im hohen Gras rund um die Stadt herum.'],
      ready: ['Du hast es wirklich geschafft! Meine Möhren danken dir.', 'Hier, wie versprochen: 70 Gold und zwei Kleine Heiltränke.'],
      done: ['Die Möhren wachsen wieder. Ein Segen, dass du vorbeigekommen bist.'],
      reward: { gold: 70, items: { heiltrank: 2 } }
    },
    q_kraehen: {
      id: 'q_kraehen', giver: 'waescherin_martha', town: 'nebelhain', title: 'Die roten Diebe',
      desc: 'Waschfrau Martha wird von Ninetails belagert. Besiege 3 wilde Ninetails auf den Wiesen.',
      species: 'ninetails', count: 3,
      offer: ['Diese roten Füchse! Sie klauen meine Wäscheklammern und Wäscheleinen und starren mich dabei frech an!', 'Besiege drei von ihnen draußen auf den Wiesen. Zur Belohnung gibt es 90 Gold und drei Kleine Manaflaschen.'],
      progress: ['Die Ninetails streichen immer noch um meine Leine. Schau auf den Wiesen nach ihnen!'],
      ready: ['Endlich! Meine Wäsche ist wieder sicher.', 'Nimm das: 90 Gold und drei Kleine Manaflaschen. Viel Glück da draußen!'],
      done: ['Ich habe mir eine Vogelscheuche gebaut. Nur für den Fall.'],
      reward: { gold: 90, items: { manaflasche: 3 } }
    },
    q_schrat: {
      id: 'q_schrat', giver: 'kraeuterfrau_ida', town: 'kiefernklamm', title: 'Das Gift im Bach',
      desc: 'Kräuterfrau Ida fürchtet um den Bach. Besiege 3 wilde Giftspinnen im Flüsterwald, die ihr Gift an das Ufer tragen.',
      species: 'giftspinne', count: 3,
      offer: ['Der Bach schmeckt faulig. Schuld sind die Giftspinnen aus dem Flüsterwald – sie tragen ihr Gift bis an das Ufer.', 'Besiege drei Giftspinnen im Flüsterwald. Dafür gebe ich dir 100 Gold und zwei Große Heiltränke.'],
      progress: ['Die Giftspinnen leben im Flüsterwald. Du findest sie im hohen Gras am Whisper Trail und unter den Kiefern.'],
      ready: ['Spürst du, wie der Bach wieder klarer wird? Du hast dir diese Belohnung verdient.', 'Hier sind 100 Gold und zwei Große Heiltränke, wie versprochen.'],
      done: ['Der Bach gluckert wieder sauber durch die Wurzeln. Danke, dass du auf den Wald aufgepasst hast.'],
      reward: { gold: 100, items: { grosser_heiltrank: 2 } }
    },
    q_irrlichter: {
      id: 'q_irrlichter', giver: 'fischer_jan', town: 'moorfurt', title: 'Die Schnitter im Schilf',
      desc: 'Fischer Jan kann nachts nicht schlafen, weil Reaper über das Moor ziehen. Besiege 3 wilde Reaper im Irrlicht-Moor.',
      species: 'reaper', count: 3,
      offer: ['Jede Nacht gleiten schwarze Schnitter über das Wasser und treiben meine Kähne in die Irre.', 'Besiege drei von ihnen im hohen Schilf des Moors. Dafür gebe ich dir 140 Gold und zwei Große Manaflaschen.'],
      progress: ['Die Reaper gleiten im hohen Schilf zwischen Mireford und Ravenshollow umher.'],
      ready: ['Heute Nacht ist es still am Wasser. Wunderbar!', 'Hier sind 140 Gold und zwei Große Manaflaschen, wie versprochen.'],
      done: ['Ein paar Reaper sind noch da, aber sie halten Abstand. Perfekt.'],
      reward: { gold: 140, items: { grosse_manaflasche: 2 } }
    },
    q_frost: {
      id: 'q_frost', giver: 'bergsteiger_ole', town: 'graugrat', title: 'Spuren im Schnee',
      desc: 'Bergsteiger Ole kann den Weg nicht mehr sicher begehen. Besiege 3 wilde Werwölfe im Frostgrat.',
      species: 'werwolf', count: 3,
      offer: ['Diese Werwölfe haben meine ganze Karawane aus dem Takt gebracht. Allein traue ich mich nicht mehr hinaus.', 'Besiege drei wilde Werwölfe im Frostgrat. Dafür bekommst du 180 Gold und drei Große Heiltränke.'],
      progress: ['Im hohen Schneegras westlich und südlich der Stadt lauern die Werwölfe.'],
      ready: ['Großartig! Der Weg ist wieder frei.', 'Hier: 180 Gold und drei Große Heiltränke. Danke, Reisender.'],
      done: ['Mit dir als Begleitung würde ich glatt noch einen Gipfel wagen.'],
      reward: { gold: 180, items: { grosser_heiltrank: 3 } }
    },
    q_drache: {
      id: 'q_drache', giver: 'forscherin_mira', town: 'graugrat', title: 'Der Drache in der Kluft',
      desc: 'Forscherin Mira sucht Beweise für Skelettdrachen im Frostgrat. Besiege 2 wilde Skelettdrachen.',
      species: 'skelettdrache', count: 2,
      offer: ['Im Frostgrat nördlich der Stadt leben angeblich Skelettdrachen. Ich will ihre Knochen vermessen, aber ich bin keine Kämpferin.', 'Besiege zwei Skelettdrachen im hohen Schneegras. Ich schenke dir 200 Gold und zwei Große Manaflaschen.'],
      progress: ['Die Skelettdrachen sind selten. Bleib im hohen Schneegras auf dem Moor Ridge Way oder in den Schneegärten von Greyfell und hab Geduld.'],
      ready: ['Du hast es wahrhaftig geschafft! Die Messwerte in meinem Kopf überschlagen sich.', 'Hier sind 200 Gold und zwei Große Manaflaschen. Mögen deine Kräfte lange reichen.'],
      done: ['Die Messwerte sind ausgewertet. Der Frostgrat hat wieder ein Geheimnis weniger.'],
      reward: { gold: 200, items: { grosse_manaflasche: 2 } }
    }
  };

  NB.Data.MAIN = [
    { title: 'Der Ruf des Nebelbands', desc: 'Sprich in Ravenshollow mit Ältester Rhea an der Nebelquelle.' },
    { title: 'Die Jagd nach den acht Seelen', desc: 'Besiege die acht Wegweiser-Bestien und nimm ihre Seelen. Mit allen acht Seelen öffnet sich der Nebelschleier vor Schloss Duskcrown.' },
    { title: 'Der Herr von Schloss Duskcrown', desc: 'Der Schleier ist offen. Steig durch Schloss Duskcrown bis aufs Dach und stelle dich Tiamat.' },
    { title: 'Die Nacht weicht', desc: 'Tiamat ist gefallen, die acht Seelen schweigen. Erkunde die Grafschaft und suche die letzten Geheimnisse.' }
  ];

  /* ===== ZONES & TOWNS ===== */
  NB.Data.ZONES = {
    wiesen: { id: 'wiesen', name: 'Wiesen von Ravenshollow', biome: 'wiese', levels: [2, 4], encounters: [
      { species: 'eule', weight: 36 }, { species: 'ninetails', weight: 32 }, { species: 'giftspinne', weight: 14 }, { species: 'waldbaer', weight: 8 }, { species: 'sirfluffy', weight: 10 }
    ] },
    wald: { id: 'wald', name: 'Flüsterwald', biome: 'wald', levels: [9, 12], encounters: [
      { species: 'eule', weight: 20 }, { species: 'ninetails', weight: 14 }, { species: 'giftspinne', weight: 20 },
      { species: 'werwolf', weight: 20 }, { species: 'waldbaer', weight: 14 }, { species: 'sirfluffy', weight: 8 }, { species: 'ghostofnature', weight: 8 }, { species: 'jester', weight: 4 }
    ] },
    moor: { id: 'moor', name: 'Irrlicht-Moor', biome: 'moor', levels: [48, 51], encounters: [
      { species: 'giftspinne', weight: 20 }, { species: 'werwolf', weight: 20 }, { species: 'reaper', weight: 20 },
      { species: 'eule', weight: 10 }, { species: 'ninetails', weight: 8 }, { species: 'skelettdrache', weight: 10 }, { species: 'ghostofnature', weight: 8 }, { species: 'koenigin', weight: 4 }
    ] },
    schnee: { id: 'schnee', name: 'Frostgrat', biome: 'schnee', levels: [57, 60], encounters: [
      { species: 'werwolf', weight: 26 }, { species: 'reaper', weight: 22 }, { species: 'skelettdrache', weight: 20 },
      { species: 'eule', weight: 14 }, { species: 'waldbaer', weight: 10 }, { species: 'uchchaihshravas', weight: 6 }, { species: 'troll', weight: 8 }
    ] },
    grat: { id: 'grat', name: 'Greyfell-Pässe', biome: 'grat', levels: [57, 60], encounters: [
      { species: 'skelettdrache', weight: 22 }, { species: 'odin', weight: 20 }, { species: 'reaper', weight: 16 },
      { species: 'archangel', weight: 14 }, { species: 'zerberus', weight: 14 }, { species: 'uchchaihshravas', weight: 10 }, { species: 'troll', weight: 8 }, { species: 'kinglessknight', weight: 6 }
    ] },
    kueste: { id: 'kueste', name: 'Salzige Küste', biome: 'kueste', levels: [39, 42], encounters: [
      { species: 'eule', weight: 30 }, { species: 'sirfluffy', weight: 28 }, { species: 'ninetails', weight: 22 }, { species: 'giftspinne', weight: 14 }, { species: 'seeschlange', weight: 8 }, { species: 'werwolf', weight: 6 }
    ] },
    heide: { id: 'heide', name: 'Heideflur', biome: 'heide', levels: [31, 34], encounters: [
      { species: 'sirfluffy', weight: 24 }, { species: 'ninetails', weight: 20 }, { species: 'eule', weight: 18 },
      { species: 'troll', weight: 16 }, { species: 'waldbaer', weight: 12 }, { species: 'werwolf', weight: 10 }
    ] },
    asche: { id: 'asche', name: 'Aschegrund', biome: 'asche', levels: [23, 26], encounters: [
      { species: 'chimare', weight: 26 }, { species: 'werwolf', weight: 18 }, { species: 'troll', weight: 16 }, { species: 'zerberus', weight: 14 },
      { species: 'reaper', weight: 12 }, { species: 'skelettdrache', weight: 8 }, { species: 'kinglessknight', weight: 6 }
    ] },
    pilz: { id: 'pilz', name: 'Pilzwald', biome: 'pilz', levels: [16, 19], encounters: [
      { species: 'ghostofnature', weight: 26 }, { species: 'jester', weight: 20 }, { species: 'giftspinne', weight: 18 },
      { species: 'eule', weight: 14 }, { species: 'waldbaer', weight: 12 }, { species: 'reaper', weight: 6 }, { species: 'sirfluffy', weight: 4 }
    ] },
    riss: { id: 'riss', name: 'Dach von Schloss Duskcrown', biome: 'schloss', levels: [80, 80], encounters: [
      { species: 'skelettdrache', weight: 22 }, { species: 'chimare', weight: 20 }, { species: 'koenigin', weight: 16 },
      { species: 'archangel', weight: 14 }, { species: 'odin', weight: 12 }, { species: 'kinglessknight', weight: 16 }
    ] },
    schloss_eg: { id: 'schloss_eg', name: 'Schloss Duskcrown · Eingangshalle', biome: 'schloss', levels: [64, 67], encounters: [
      { species: 'eule', weight: 18 }, { species: 'sirfluffy', weight: 18 }, { species: 'giftspinne', weight: 16 }, { species: 'ghostofnature', weight: 16 },
      { species: 'reaper', weight: 14 }, { species: 'vampir', weight: 10 }, { species: 'koenigin', weight: 8 }
    ] },
    schloss_og1: { id: 'schloss_og1', name: 'Schloss Duskcrown · Ahnengalerie', biome: 'schloss', levels: [69, 72], encounters: [
      { species: 'jester', weight: 18 }, { species: 'ghostofnature', weight: 16 }, { species: 'vampir', weight: 18 }, { species: 'kinglessknight', weight: 16 },
      { species: 'werwolf', weight: 12 }, { species: 'reaper', weight: 12 }, { species: 'koenigin', weight: 8 }
    ] },
    schloss_og2: { id: 'schloss_og2', name: 'Schloss Duskcrown · Thronsaal', biome: 'schloss', levels: [74, 77], encounters: [
      { species: 'kinglessknight', weight: 24 }, { species: 'koenigin', weight: 18 }, { species: 'vampir', weight: 18 }, { species: 'troll', weight: 12 },
      { species: 'chimare', weight: 12 }, { species: 'jester', weight: 8 }, { species: 'reaper', weight: 8 }
    ] },
    schloss_dach: { id: 'schloss_dach', name: 'Schloss Duskcrown · Dach', biome: 'schloss', levels: [80, 80], encounters: [
      { species: 'skelettdrache', weight: 22 }, { species: 'chimare', weight: 20 }, { species: 'koenigin', weight: 18 }, { species: 'archangel', weight: 14 },
      { species: 'odin', weight: 12 }, { species: 'kinglessknight', weight: 14 }
    ] }
  };

  /* ===== ZUFALLS-ENCOUNTER IN RAVENSHOLLOW (0.27.0) ===== */
  // Nur in der ersten Stadt: Auf dem Kopfsteinpflaster außerhalb der Schutzzonen (Kathedralenplatz, Nordvorplatz,
  // Stadteingang) bricht nach einigen gelaufenen Schritten mit Zufallswahrscheinlichkeit ein Hinterhalt aus 1–2
  // schwachen Anfangsarten (Lv 2–6) aus. Die Namen sind düstere Stadt-Varianten; Technik, Werte und Attacken
  // bleiben die der bekannten Arten. Stadtkämpfe geben 1,5-faches EP, damit sie für den ersten Miniboss reichen.
  NB.Data.CITY_ENCOUNTERS = {
    nebelhain: {
      area: 'nebelhain', name: 'Ravenshollow',
      graceSteps: 10,       // Schonfrist nach dem Betreten der Stadt (keine Überfälle in den ersten Schritten)
      minSteps: 8,          // frühestens nach 8 Schritten auf freiem Pflaster
      maxSteps: 24,         // spätestens nach 24 Schritten
      chance: 0.12,         // Wahrscheinlichkeit je Schritt ab minSteps
      cooldownMin: 20, cooldownMax: 40, // Pause nach jedem Stadtkampf (Schritte)
      xpMult: 1.5,          // Stadt-EP-Bonus (nur EP, nicht Gold)
      intro: [
        'Aus der Gasse löst sich eine Gestalt.',
        'Schritte im Dunkeln. Dann ein Knurren aus der Seitenstraße.',
        'Zwischen den Laternen regt sich etwas. Es hat dich längst gesehen.',
        'Ein Schatten löst sich vom Gemäuer und tritt dir in den Weg.'
      ],
      variants: {
        eule: 'Nebelkäuzchen', ninetails: 'Rußfuchs', giftspinne: 'Kellerkriecher',
        waldbaer: 'Gemäuerbär', sirfluffy: 'Gassenschleicher'
      },
      // Einzelgegner: Lv 2–4. Paare: Lv 2–3 auf Spielerlevel 5, Lv 3–4 auf Lv 6, Lv 5–6 ab Lv 7. Keine Elie-Monster, keine Minibosse.
      singles: [
        { species: 'eule', weight: 5 }, { species: 'ninetails', weight: 5 },
        { species: 'giftspinne', weight: 4 }, { species: 'sirfluffy', weight: 4 }, { species: 'waldbaer', weight: 3 }
      ],
      pairs: [
        { species: ['eule', 'giftspinne'], weight: 11 },
        { species: ['ninetails', 'sirfluffy'], weight: 11 },
        { species: ['giftspinne', 'ninetails'], weight: 11 },
        { species: ['sirfluffy', 'eule'], weight: 11 },
        { species: ['eule', 'ninetails'], weight: 9 },
        { species: ['giftspinne', 'sirfluffy'], weight: 9 },
        { species: ['waldbaer', 'eule'], weight: 6 },
        { species: ['giftspinne', 'waldbaer'], weight: 5 },
        { species: ['ninetails', 'waldbaer'], weight: 5 }
      ]
    }
  };

  // Level der wilden Monster je Karten-Gebiet in Spielfortschritts-Reihenfolge:
  // erstes Gebiet Level 2–4, dann gleichmäßig über 8 Städte und 8 Routen bis Greyfell, danach die 4 Schloss-Etagen bis Level 80 auf dem Dach.
  NB.Data.AREA_LEVELS = {
    nebelhain: [2, 4], r1: [4, 8], kiefernklamm: [9, 12], r3: [13, 15], toadwick: [16, 19], r8: [20, 22],
    ashford: [23, 26], r7: [27, 30], thornbury: [31, 34], r6: [35, 38], blackwater: [39, 42], r5: [43, 45],
    r2: [46, 47], moorfurt: [48, 51], r4: [52, 56], graugrat: [57, 60],
    schloss: [64, 67], schloss_1: [69, 72], schloss_2: [74, 77], schloss_dach: [80, 80]
  };

  // Ortsdaten: ox/oy = Lage des Orts auf der eigenen Stadtkarte (34x26), spawn = Startpunkt auf dieser Karte.
  // Die acht Städte füllen jede ihre eigene Karte (34x26) und haben ein eigenes Layout (siehe js/cities.js).
  NB.Data.TOWNS = {
    nebelhain: { id: 'nebelhain', name: 'Ravenshollow', ox: 0, oy: 0, w: 56, h: 42, ground: 'street', label: 'Düstere Hauptstadt am Wächterstein', spawn: { x: 3, y: 14, dir: 'right' } },
    kiefernklamm: { id: 'kiefernklamm', name: 'Pinecliff', ox: 0, oy: 0, w: 34, h: 26, ground: 'dark', label: 'Waldstadt an der alten Abtei', spawn: { x: 15, y: 21, dir: 'up' } },
    moorfurt: { id: 'moorfurt', name: 'Mireford', ox: 0, oy: 0, w: 34, h: 26, ground: 'dark', label: 'Hafenstadt an den Kanälen des Moors', spawn: { x: 4, y: 15, dir: 'right' } },
    graugrat: { id: 'graugrat', name: 'Greyfell', ox: 0, oy: 0, w: 34, h: 26, ground: 'snow', label: 'Bergstadt an der Eisenzitadelle', spawn: { x: 15, y: 21, dir: 'up' } },
    blackwater: { id: 'blackwater', name: 'Blackwater', ox: 0, oy: 0, w: 34, h: 26, ground: 'sand', label: 'Küstenstädtchen am Leuchtturm', spawn: { x: 15, y: 21, dir: 'up' } },
    thornbury: { id: 'thornbury', name: 'Thornbury', ox: 0, oy: 0, w: 34, h: 26, ground: 'heath', label: 'Heidedorf am Steinkreis und an der Windmühle', spawn: { x: 15, y: 21, dir: 'up' } },
    ashford: { id: 'ashford', name: 'Ashford', ox: 0, oy: 0, w: 34, h: 26, ground: 'ash', label: 'Schmiedestadt am glühenden Aschegrund', spawn: { x: 15, y: 21, dir: 'up' } },
    toadwick: { id: 'toadwick', name: 'Toadwick', ox: 0, oy: 0, w: 34, h: 26, ground: 'mycel', label: 'Pilzwald-Siedlung unter Riesenpilzen', spawn: { x: 15, y: 21, dir: 'up' } }
  };

  /* ===== NPCS ===== */
  const N = NB.Data.NPCS;
  function npc(id, def) { N[id] = Object.assign({ id }, def); }

  npc('elder_rhea', { name: 'Älteste Rhea', role: 'elder', town: 'nebelhain', spot: 'elder', look: 'elder', facing: 'left',
    idle: ['Das Nebelband hat dich gewählt. Ich spüre es stärker als je zuvor.', 'Acht Bestien tragen acht Seelen. Erst wenn alle acht beisammen sind, schweigt das Tor vor Schloss Duskcrown.', 'Die Wesen draußen sind keine Fremden. Es sind unsere eigenen, die der Nacht zu lange zugehört haben.'] });
  npc('healer_lia', { name: 'Quellhüterin Lia', role: 'healer', town: 'nebelhain', spot: 'healer', look: 'healer', facing: 'right',
    welcome: 'Die Nebelquelle heilt alle Wunden. Lass deine Gefährten ins Wasser treten – es kostet dich nichts.' });
  npc('merchant_wilma', { name: 'Krämerin Wilma', role: 'merchant', town: 'nebelhain', spot: 'merchant', look: 'merchant', facing: 'left',
    welcome: 'Krambude Wilma – Tränke, Manaflaschen und Kräuter für deinen Drachen.' });
  npc('bauer_benno', { name: 'Bauer Benno', role: 'quest', town: 'nebelhain', spot: 'quest1', look: 'farmer', facing: 'left', quest: 'q_beet', idle: ['Meine Möhren! Aber solange du da bist, fühle ich mich gleich sicherer.'] });
  npc('waescherin_martha', { name: 'Waschfrau Martha', role: 'quest', town: 'nebelhain', spot: 'quest2', look: 'washer', facing: 'right', quest: 'q_kraehen', idle: ['Frische Wäsche, keine Diebe. So soll es sein.'] });
  npc('dichter_olmo', { name: 'Dichter Olmo', role: 'lore', town: 'nebelhain', spot: 'lore1', look: 'poet', facing: 'right',
    lines: ['Die Monster kommen aus anderen Welten. Manche sagen, sie hätten schon einmal gelebt – in Spielen, in Träumen, in Legenden.', 'Ein Mädchen mit Zauberstab und ein Junge mit Schwert sollen aus solchen Welten stammen. Ich schreibe gerade ein Gedicht darüber. Es reimt sich leider nicht.'] });
  npc('kind_mila', { name: 'Mila', role: 'lore', town: 'nebelhain', spot: 'lore2', look: 'kid', facing: 'left',
    lines: ['Ich habe einen Werwolf gesehen! Er hat mich angeschaut, als wüsste er meinen Namen.', 'Mama sagt, ich soll nicht in den Flüsterwald. Aber da sind die tollsten Monster!'] });

  npc('kraeuterfrau_ida', { name: 'Kräuterfrau Ida', role: 'quest', town: 'kiefernklamm', spot: 'quest1', look: 'herbalist', facing: 'left', quest: 'q_schrat', idle: ['Der Bach riecht wieder nach Wasser und nicht nach altem Schuh. Danke!'] });
  npc('healer_iona', { name: 'Quellhüterin Iona', role: 'healer', town: 'kiefernklamm', spot: 'healer', look: 'healer', facing: 'right',
    welcome: 'Die Quelle unter den Kiefern kennt jeden Schmerz. Wasch ihn ab, Reisender.' });
  npc('merchant_bert', { name: 'Apotheker Bert', role: 'merchant', town: 'kiefernklamm', spot: 'merchant', look: 'apothecary', facing: 'left',
    welcome: 'Waldapotheke Bert – alles aus der Natur, frisch gemischt.' });
  npc('foerster_knorr', { name: 'Förster Knorr', role: 'lore', town: 'kiefernklamm', spot: 'lore1', look: 'forester', facing: 'right',
    lines: ['Im Flüsterwald stehen Bäume um alte Steine. Die Monster, die jetzt auftauchen, stammen aus Welten, die wir nur aus Sagen kennen.', 'Neulich sah ich einen Skelettdrachen über den Wipfeln. Er glitt nach Nordosten, Richtung Greyfell, schätze ich.'] });
  npc('pfadfinder_timo', { name: 'Pfadfinder Timo', role: 'lore', town: 'kiefernklamm', spot: 'lore2', look: 'scout', facing: 'left',
    lines: ['Der alte Ostweg nach Greyfell ist zugewachsen. Der einzige Weg führt über den Glowcap Pass hinter der Abtei: Toadwick, Ashford, Thornbury, Blackwater – und dann durch Ravenshollow nach Osten.', 'Auf dem Weg nach Greyfell wird es kalt. Nimm Große Heiltränke mit – oder ein Feuer-Monster.'] });

  npc('fischer_jan', { name: 'Fischer Jan', role: 'quest', town: 'moorfurt', spot: 'quest1', look: 'fisher', facing: 'left', quest: 'q_irrlichter', idle: ['Heute Nacht schlafe ich mal wieder richtig. Oder ich zähle Reaper.'] });
  npc('healer_mareike', { name: 'Quellhüterin Mareike', role: 'healer', town: 'moorfurt', spot: 'healer', look: 'healer_moor', facing: 'right',
    welcome: 'Die Nebelquelle wäscht Gift und Müdigkeit fort. Deine Monster werden es dir danken.' });
  npc('merchant_ines', { name: 'Moorhändlerin Ines', role: 'merchant', town: 'moorfurt', spot: 'merchant', look: 'merchant_moor', facing: 'left',
    welcome: 'Moorhandel Ines – was das Moor hergibt, außer Schlamm.' });
  npc('seherin_lyra', { name: 'Seherin Lyra', role: 'lore', town: 'moorfurt', spot: 'lore1', look: 'seer', facing: 'right',
    lines: ['Ein Drache mit fünf Köpfen zieht durch die Welt. Jeder Kopf hungert nach einer anderen Welt.', 'Die Risse sind sein Maul. Was er verschlingt, kehrt nicht zurück – es sei denn, jemand schließt das Herz des Risses.'] });
  npc('fischer_otto', { name: 'Fischer Otto', role: 'lore', town: 'moorfurt', spot: 'lore2', look: 'fisher', facing: 'left',
    lines: ['Nachts gleiten die Reaper über das Moor. Wer ihnen folgt, findet angeblich Türen in andere Welten.', 'Einmal bin ich einem gefolgt. Ich kam an einem See wieder heraus, in dem zwei Monde standen. Seitdem angle ich nur noch im Schein meiner Laterne.'] });

  npc('professorin_ilse', { name: 'Gelehrte Ilse', role: 'professor', town: 'graugrat', spot: 'elder', look: 'professor', facing: 'left',
    idle: ['Unter Schloss Duskcrown schlägt etwas, das nicht schlafen will. Der Nebelschleier vor dem Tor öffnet sich nur dem, der alle acht Seelen trägt.', 'Die Bestien draußen waren einmal Menschen. Die Nacht hat sie nur erinnert, was sie immer schon waren.'] });
  npc('bergsteiger_ole', { name: 'Bergsteiger Ole', role: 'quest', town: 'graugrat', spot: 'quest1', look: 'mountaineer', facing: 'left', quest: 'q_frost', idle: ['Meine Karawane ist wieder unterwegs. Ohne dich wäre sie immer noch im Schnee festgesteckt.'] });
  npc('forscherin_mira', { name: 'Forscherin Mira', role: 'quest', town: 'graugrat', spot: 'quest2', look: 'researcher', facing: 'right', quest: 'q_drache', idle: ['Ein Archangel in meinem Labor war zu viel. Bei dir ist er bestimmt glücklicher.'] });
  npc('healer_senna', { name: 'Quellhüterin Senna', role: 'healer', town: 'graugrat', spot: 'healer', look: 'healer_ice', facing: 'right',
    welcome: 'Das warme Wasser der Quelle trotzt dem Frost. Bring deine Monster her, ich passe auf sie auf.' });
  npc('merchant_karl', { name: 'Gipfelhändler Karl', role: 'merchant', town: 'graugrat', spot: 'merchant', look: 'merchant_ice', facing: 'left',
    welcome: 'Gipfelkammer Karl – feste Preise, feste Hände, weiches Herz.' });
  npc('sternkundiger_veit', { name: 'Sternkundiger Veit', role: 'lore', town: 'graugrat', spot: 'lore1', look: 'seer', facing: 'right',
    lines: ['Der Komet war kein Zufall. Jemand hat die Sterne verbogen, wie ein Dieb ein Schloss verbiegt.', 'Über Schloss Duskcrown im Norden steht kein Stern mehr. Nur eine Lücke, als hätte etwas Riesiges die Sterne verschluckt.'] });
  npc('gipfelbote_lenn', { name: 'Gipfelbote Lenn', role: 'lore', town: 'graugrat', spot: 'lore2', look: 'mountaineer', facing: 'left',
    lines: ['Gelehrte Ilse forscht seit Jahren an den Rissen. Sie hat mehr Bücher als Verstand – und sie hat sehr viel Verstand.', 'Nebelhüterin Hale hat sich in die Eingangshalle von Schloss Duskcrown geschlichen. Sie heilt jeden, der durch den Nebelschleier kommt.'] });

  npc('nebelhueterin_hale', { name: 'Nebelhüterin Hale', role: 'healer', area: 'schloss', pos: { x: 20, y: 21 }, look: 'healer_ice', facing: 'left',
    welcome: 'Ich habe mich an den Wachen vorbei in die Eingangshalle geschlichen. Ruh dich aus und heile deine Monster, bevor du die Treppe hinaufsteigst. Auf dem Dach wartet Tiamat.' });

  /* ===== DIE VIER STÄDTE IM NORDEN UND WESTEN ===== */
  npc('healer_maris', { name: 'Quellhüterin Maris', role: 'healer', town: 'blackwater', spot: 'healer', look: 'healer', facing: 'right',
    welcome: 'Die Salzquelle wäscht selbst die dickste Teerjacke sauber. Bring deine Gefährten ins Wasser, sie werden wie neu.' });
  npc('merchant_piet', { name: 'Hafenkrämer Piet', role: 'merchant', town: 'blackwater', spot: 'merchant', look: 'fisher', facing: 'left',
    welcome: 'Hafenkram Piet – Manaflaschen, Tränke und Kräuter gegen die Meeresluft.' });
  npc('leuchtturmwart_bram', { name: 'Leuchtturmwärter Bram', role: 'quest', town: 'blackwater', spot: 'quest1', look: 'traveler', facing: 'left', quest: 'q_katzen', idle: ['Der Leuchtturm dreht seine Runde. Die Kater sind weg. Alles in Ordnung an der Küste.'] });
  npc('seefahrerin_alva', { name: 'Seefahrerin Alva', role: 'lore', town: 'blackwater', spot: 'lore1', look: 'fisher', facing: 'right',
    lines: ['Hinter dem Leuchtturm liegt eine Klippe, an der kein Boot anlegen kann. Die alten Seeleute sagen, dort schlafe ein Drache mit Schuppen wie Nordlicht.', 'Wer ihn weckt, soll Regenbögen sehen, bevor die Welt schwarz wird. Ich habe ihn nie gesehen – und das ist auch besser so.'] });
  npc('kind_tobi', { name: 'Tobi', role: 'lore', town: 'blackwater', spot: 'lore2', look: 'kid', facing: 'left',
    lines: ['Sir Fluffy hat mein Fischbrötchen geklaut! Aber er schnurrt dabei so schön, dass ich nicht böse sein kann.', 'Im Schiffswrack am Strand wohnen Monster. Meine Mama sagt, ich soll da nicht spielen. Also spiele ich nur ein kleines bisschen da.'] });
  trainer('matrosin_rieke', { name: 'Matrosin Rieke', town: 'blackwater', spot: 'trainer1', look: 'traveler', facing: 'right',
    team: [{ species: 'sirfluffy', level: 41 }, { species: 'ninetails', level: 41 }], rewardGold: 220,
    pre: ['An Land bin ich erst zufrieden, wenn ich einen guten Kampf gesehen habe. Zeig mir deine Bestien!'],
    win: ['Donnerwetter! Du segelst ja wie ein alter Kapitän.'], lose: ['Von wegen Landratte! Übe weiter, dann klappt es.'],
    after: ['Der Leuchtturm ist mein Zuhause. Wenn du nach Norden willst, nimm die Heather Rise.'] });
  trainer('fischer_odo', { name: 'Fischer Odo', town: 'blackwater', spot: 'trainer2', look: 'fisher', facing: 'up',
    team: [{ species: 'werwolf', level: 41 }, { species: 'sirfluffy', level: 42 }], rewardGold: 240,
    pre: ['Meine Netze sind heute leer, aber meine Monster sind hungrig. Kämpf mit mir!'],
    win: ['Respekt. Du hast mehr Zug als mein alter Kahn.'], lose: ['Zurück ins Wasser mit dir. Komm wieder, wenn du kräftiger bist.'],
    after: ['Nach Osten führt die Blackwater Road direkt nach Ravenshollow.'] });

  npc('healer_briar', { name: 'Quellhüterin Briar', role: 'healer', town: 'thornbury', spot: 'healer', look: 'healer_moor', facing: 'right',
    welcome: 'Die Quelle am Steinkreis ist uralt. Sie wäscht Heidekraut, Wunden und schlechte Träume fort.' });
  npc('merchant_maud', { name: 'Kräutlerin Maud', role: 'merchant', town: 'thornbury', spot: 'merchant', look: 'herbalist', facing: 'left',
    welcome: 'Kräuterstube Maud – was die Heide wachsen lässt, kommt in meinen Kessel.' });
  npc('hirtin_elin', { name: 'Hirtin Elin', role: 'quest', town: 'thornbury', spot: 'quest1', look: 'kid', facing: 'left', quest: 'q_troll', idle: ['Meine Schafe grasen wieder auf der Heide. Der Troll ist fort – hoffentlich für immer.'] });
  npc('steinkreis_waerter_alder', { name: 'Steinkreis-Wächter Alder', role: 'lore', town: 'thornbury', spot: 'lore1', look: 'seer', facing: 'right',
    lines: ['Die Steine hier sind älter als Lockley. Sie stehen im Kreis, damit der Nebel nicht nach Norden zieht.', 'In der Windmühle mahlen wir kein Korn, sondern Sorgen. Der Müller sagt, das sei dasselbe.'] });
  npc('wanderprediger_colin', { name: 'Wanderprediger Colin', role: 'lore', town: 'thornbury', spot: 'lore2', look: 'traveler', facing: 'left',
    lines: ['Im Norden wird die Heide schwarz wie Kohle. Dort liegt Ashford, die Stadt der Schmiede.', 'Und noch weiter oben, zwischen den Riesenpilzen von Toadwick, soll ein Drache aus Sternenstaub schweben. Die Leute dort nennen ihn nur den Leuchtenden.'] });
  trainer('schaefer_fen', { name: 'Schäfer Fen', town: 'thornbury', spot: 'trainer1', look: 'farmer', facing: 'right',
    team: [{ species: 'waldbaer', level: 33 }, { species: 'sirfluffy', level: 33 }], rewardGold: 220,
    pre: ['Mein Hirtenhund ist heute ein Wald Bär. Komisch, oder? Kämpf trotzdem mit mir!'],
    win: ['Gut gemacht. Die Schafe haben applaudiert. Ich glaube.'], lose: ['Der Wind stand gegen dich. Noch einmal!'],
    after: ['Nördlich liegt der Cinder Trail nach Ashford. Nimm warme Kleidung mit, oder ein Feuer-Monster.'] });
  trainer('heidewaechterin_tamsin', { name: 'Heidewächterin Tamsin', town: 'thornbury', spot: 'trainer2', look: 'scout', facing: 'up',
    team: [{ species: 'troll', level: 33 }, { species: 'ninetails', level: 34 }], rewardGold: 240,
    pre: ['Auf der Heide zählt Ausdauer. Wer zuerst keucht, verliert. Also: Kämpfen!'],
    win: ['Nicht schlecht. Du hältst länger durch als der Troll.'], lose: ['Keuch! Du warst zu schnell außer Atem. Noch einmal von vorn.'],
    after: ['Südlich von hier liegt Heather Rise nach Blackwater.'] });

  npc('healer_hedda', { name: 'Quellhüterin Hedda', role: 'healer', town: 'ashford', spot: 'healer', look: 'healer_ice', facing: 'right',
    welcome: 'Die warme Quelle hier heilt Brandwunden und Schlimmeres. Stell deine Monster unter den Dampf.' });
  npc('merchant_hagen', { name: 'Ofenmeister Hagen', role: 'merchant', town: 'ashford', spot: 'merchant', look: 'merchant_ice', facing: 'left',
    welcome: 'Ofenhandel Hagen – was das Feuer nicht zerstört, verkaufe ich.' });
  npc('schmiedegesell_finn', { name: 'Schmiedegesell Finn', role: 'quest', town: 'ashford', spot: 'quest1', look: 'mountaineer', facing: 'left', quest: 'q_asche', idle: ['Die Esse brennt wieder. Meister Hagen sagt, ich habe Fortschritte gemacht.'] });
  npc('ascheforscherin_dora', { name: 'Ascheforscherin Dora', role: 'lore', town: 'ashford', spot: 'lore1', look: 'researcher', facing: 'right',
    lines: ['Im Glutschlund südöstlich der Stadt steigen Funken auf, obwohl dort kein Feuer brennt. Die Schmiede sagen, dort unten schlafe der Rotdrache Erzunterweltler.', 'Sein Atem soll Stein schmelzen. Wenn du ihn suchst, nimm Eis mit. Viel Eis.'] });
  npc('kohlenbrenner_jost', { name: 'Kohlenbrenner Jost', role: 'lore', town: 'ashford', spot: 'lore2', look: 'farmer', facing: 'left',
    lines: ['Die Kohlenmeiler brennen Tag und Nacht. Früher kam niemand hierher, heute kommen Monster aus dem Aschegrund.', 'Ein leerer Harnisch läuft nachts durch die Schlacke. Die Wachen nennen ihn den König ohne Krone.'] });
  trainer('schmiedin_brun', { name: 'Schmiedin Brun', town: 'ashford', spot: 'trainer1', look: 'guardian_ice', facing: 'right',
    team: [{ species: 'zerberus', level: 25 }, { species: 'chimare', level: 25 }], rewardGold: 300,
    pre: ['Mein Amboss glüht, und meine Monster auch. Zeig mir, ob dein Begleiter hart genug ist!'],
    win: ['Prächtig! Du bist härter als mein bester Stahl.'], lose: ['Der Stahl war härter. Ruh dich an der Quelle aus und komm wieder.'],
    after: ['Im Norden führt der Sporeway nach Toadwick. Zwischen den Pilzen leuchtet es manchmal wie Sternenstaub.'] });
  trainer('kesselschmied_torben', { name: 'Kesselschmied Torben', town: 'ashford', spot: 'trainer2', look: 'mountaineer', facing: 'up',
    team: [{ species: 'kinglessknight', level: 25 }, { species: 'troll', level: 26 }], rewardGold: 320,
    pre: ['Ein leerer Harnisch folgt mir, seit ich ihn im Schlackenfeld gefunden habe. Er kämpft für mich – und heute für meine Ehre!'],
    win: ['Der Harnisch neigt sein Haupt vor dir. Das tut er nur bei wahren Meistern.'], lose: ['Zurück an den Blasebalg! Komm wieder, wenn dein Begleiter stärker ist.'],
    after: ['Südlich liegt der Cinder Trail nach Thornbury.'] });

  npc('healer_nixe', { name: 'Quellhüterin Nixe', role: 'healer', town: 'toadwick', spot: 'healer', look: 'healer_moor', facing: 'right',
    welcome: 'Die Quelle hier schimmert wie Mondlicht. Sie wäscht Sporen und Wunden fort. Lass deine Monster trinken.' });
  npc('merchant_fenna', { name: 'Pilzhändlerin Fenna', role: 'merchant', town: 'toadwick', spot: 'merchant', look: 'merchant_moor', facing: 'left',
    welcome: 'Pilzhandel Fenna – leuchtend, heilend, manchmal auch redend.' });
  npc('sporenkundige_lumi', { name: 'Sporenkundige Lumi', role: 'quest', town: 'toadwick', spot: 'quest1', look: 'herbalist', facing: 'left', quest: 'q_pilze', idle: ['Die Leuchtpilze summen wieder. Ein schönes Summen, kein Flüstern.'] });
  npc('sporenforscher_merl', { name: 'Sporenforscher Merl', role: 'lore', town: 'toadwick', spot: 'lore1', look: 'researcher', facing: 'right',
    lines: ['Die Pilze hier sind größer als Häuser. Manche Forscher sagen, sie träumen – und wer zwischen ihnen schläft, träumt mit.', 'Im Hain hinter der Siedlung schwebt ein Drache, der Sternenstaub verliert. Die Sporen leuchten heller, wenn er vorbeikommt.'] });
  npc('kind_pippa', { name: 'Pippa', role: 'lore', town: 'toadwick', spot: 'lore2', look: 'kid', facing: 'left',
    lines: ['Wenn ich ganz still bin, höre ich die Pilze flüstern. Sie sagen, ein bunter Drache schläft über dem Meer.', 'Der Jester hat mich einmal angelacht. Er war gruselig, aber irgendwie auch traurig.'] });
  trainer('pilzwaechterin_juna', { name: 'Pilzwächterin Juna', town: 'toadwick', spot: 'trainer1', look: 'scout', facing: 'right',
    team: [{ species: 'ghostofnature', level: 18 }, { species: 'giftspinne', level: 18 }], rewardGold: 240,
    pre: ['Die Pilze sind meine Freunde. Wenn du sie nicht respektierst, spüren das meine Monster!'],
    win: ['Gut gekämpft. Die Pilze werden dein Lob singen.'], lose: ['Nicht so laut, sonst wachen die Pilze auf! Komm stärker wieder.'],
    after: ['Im Süden liegt der Sporeway nach Ashford.'] });
  trainer('sammler_balthasar', { name: 'Sammler Balthasar', town: 'toadwick', spot: 'trainer2', look: 'traveler', facing: 'up',
    team: [{ species: 'jester', level: 18 }, { species: 'waldbaer', level: 19 }], rewardGold: 260,
    pre: ['Ich sammle seltene Pilze und noch seltenere Kämpfe. Also los, zeig mir deinen!'],
    win: ['Was für ein Glanz in den Augen deiner Monster! Das kommt in meine Sammlung.'], lose: ['Der Jester lacht zuletzt. Noch einmal!'],
    after: ['Hinter dem Hain im Norden liegt der Leuchtende Hain. Dort funkelt es wie Sternenstaub.'] });

  function trainer(id, def) {
    N[id] = Object.assign({ id, role: 'trainer', pre: [], win: [], lose: [] }, def);
  }

  trainer('trainer_fynn', { name: 'Junge Fynn', town: 'nebelhain', spot: 'trainer1', look: 'kid', facing: 'right',
    team: [{ species: 'eule', level: 3 }, { species: 'ninetails', level: 3 }], rewardGold: 90,
    pre: ['He! Du hast auch so ein seltsames Monster! Dann kämpfen wir!', 'Wer verliert, muss dem anderen ein Geheimnis verraten.'],
    win: ['Wow, du bist stark! Mein Geheimnis: Ich habe Angst vor der Dunkelheit. Aber das bleibt unter uns!'],
    lose: ['Haha! Ich habe gewonnen! Jetzt verrate mir dein Geheimnis – nein, egal, das Kämpfen war der Spaß!'],
    after: ['Wenn ich groß bin, werde ich auch so ein Nebelband-Hüter wie du!'] });

  trainer('trainer_heda', { name: 'Wanderin Heda', town: 'nebelhain', spot: 'trainer2', look: 'traveler', facing: 'up',
    team: [{ species: 'giftspinne', level: 4 }, { species: 'eule', level: 5 }], rewardGold: 110,
    pre: ['Ich bin durch Welten gewandert, lange bevor die Risse offen waren. Zeig mir, was du auf deiner Reise gelernt hast.'],
    win: ['Gut gekämpft. Deine Monster vertrauen dir. Behalte dieses Vertrauen, egal wie dunkel der Weg wird.'],
    lose: ['Noch zu grün. Übe weiter, dann klappt es beim nächsten Mal.'],
    after: ['Ein Wanderer braucht nicht viel. Nur ein Ziel, ein Paar Stiefel und ein Monster, das an ihn glaubt.'] });

  trainer('trainer_lina', { name: 'Waldläuferin Lina', town: 'kiefernklamm', spot: 'trainer1', look: 'scout', facing: 'right',
    team: [{ species: 'werwolf', level: 11 }, { species: 'eule', level: 12 }], rewardGold: 150,
    pre: ['Der Wald ist voller Schatten, die plötzlich Zähne haben. Lass sehen, ob deine Augen im Dunkeln scharf sind!'],
    win: ['Nicht schlecht! Selbst mein Werwolf hat Respekt.'],
    lose: ['Der Wald hat gewonnen. Aber er vergisst gute Kämpfer nicht.'],
          after: ['Das Osttor von Ravenshollow steht offen. Der Weg über den Glowcap Pass hinter der Abtei führt ebenso nach Mireford: Toadwick, Ashford, Thornbury, Blackwater – und dann durch Ravenshollow nach Osten.'] });

  trainer('trainer_pipo', { name: 'Pilzsammler Pipo', town: 'kiefernklamm', spot: 'trainer2', look: 'herbalist', facing: 'up',
    team: [{ species: 'giftspinne', level: 12 }, { species: 'waldbaer', level: 12 }], rewardGold: 160,
    pre: ['Vorsicht, meine Pilze sind giftig! Und meine Monster auch! Fast jedenfalls. Kämpfen wir!'],
    win: ['Aua! Meine Pilze tun mir leid. Nimm dir einen Korb voll Vertrauen mit.'],
    lose: ['Siehst du? Giftpilze sind stärker als Abenteurer!'],
    after: ['Der Wald Bär ist wählerisch. Er zieht seine Kraft nur aus dem dicksten Moos.'] });

  trainer('trainer_svea', { name: 'Netzlegerin Svea', town: 'moorfurt', spot: 'trainer1', look: 'fisher', facing: 'right',
    team: [{ species: 'werwolf', level: 50 }, { species: 'giftspinne', level: 50 }], rewardGold: 250,
    pre: ['Meine Netze ziehen jeden Tag neue Wesen aus dem Wasser. Die meisten beißen zurück. Zeig mir, ob du besser fischst!'],
    win: ['Respekt! Du bist glatt durch meine Netze geschlüpft.'],
    lose: ['Pech gehabt. Im Moor gewinnt man selten beim ersten Zug.'],
    after: ['Einen Skelettdrachen habe ich neulich gesehen. Er glitt nach Norden, Richtung Gipfel.'] });

  trainer('trainer_bodo', { name: 'Fährmann Bodo', town: 'moorfurt', spot: 'trainer2', look: 'traveler', facing: 'up',
    team: [{ species: 'waldbaer', level: 50 }, { species: 'reaper', level: 51 }], rewardGold: 270,
    pre: ['Ich setze seit dreißig Jahren über das Moor. Jeder, der mitfährt, muss sich erst beweisen!'],
    win: ['Gut gekämpft! Die Überfahrt geht aufs Haus – wenn es hier denn ein Haus gäbe.'],
    lose: ['Zurück ans Ufer mit dir. Komm wieder, wenn dein Ruder fester ist.'],
    after: ['Hinter dem Moor steigt der Weg nach Greyfell hinauf. Es wird kälter, je höher du kommst.'] });

  trainer('trainer_kain', { name: 'Kristalliker Kain', town: 'graugrat', spot: 'trainer1', look: 'researcher', facing: 'right',
    team: [{ species: 'skelettdrache', level: 59 }, { species: 'odin', level: 59 }], rewardGold: 330,
    pre: ['Diese Kristalle reagieren auf Monster! Ich muss messen, wie stark dein Band leuchtet. Kampf!'],
    win: ['Die Messwerte sind unglaublich! Deine Monster haben mehr Funken als jedes Kristall im Grat.'],
    lose: ['Die Messung ist fehlgeschlagen. Wir wiederholen sie, wenn du stärker bist.'],
    after: ['Die Kristalle im Thronsaal leuchten violett. Das bedeutet: Raum, der nicht hierher gehört.'] });

  trainer('trainer_astrid', { name: 'Gipfelspäherin Astrid', town: 'graugrat', spot: 'trainer2', look: 'scout', facing: 'up',
    team: [{ species: 'werwolf', level: 59 }, { species: 'archangel', level: 60 }], rewardGold: 350,
    pre: ['Auf dem Grat überlebt nur, wer schnell ist und kalt bleibt. Beweise, dass du beides kannst!'],
    win: ['Nicht übel. Mit dir an der Seite würde ich sogar Tiamat die Stirn bieten.'],
    lose: ['Zu langsam, zu warm. Noch einmal von vorn!'],
    after: ['Nördlich der Stadt liegt Schloss Duskcrown. Der Nebelschleier vor dem Tor hält jeden auf, der nicht alle acht Seelen trägt.'] });

  // Späher auf Felsvorsprüngen an den Routen: Sie greifen an, sobald du ihr Blickfeld betrittst.
  trainer('spaeher_silas', { name: 'Wegwart Silas', area: 'r1', pos: { x: 11, y: 44 }, look: 'traveler', facing: 'right', sight: 6, biome: 'wiese',
    team: [{ species: 'eule', level: 6 }, { species: 'ninetails', level: 7 }], rewardGold: 120,
    pre: ['Halt! Du betrittst den Whisper Trail. Auf diesem Felsvorsprung sehe ich jeden, der vorbeischleicht.', 'Zeig mir, ob du den Weg nach Pinecliff verdienst!'],
    win: ['Nicht übel! Der Weg gehört dir. Aber vergiss nicht: In den Gassen von Pinecliff lauern mehr als nur Bäume.'],
    lose: ['Der Pfad ist noch nicht reif für dich. Komm wieder, wenn dein Begleiter stärker ist.'],
    after: ['Von hier oben sieht man bis zur Abtei von Pinecliff. Ein schöner Anblick – wenn man die Schatten nicht zählt.'] });

  trainer('deichhueterin_agnes', { name: 'Deichhüterin Agnes', area: 'r2', pos: { x: 21, y: 10 }, look: 'scout', facing: 'down', sight: 6, biome: 'wiese',
    team: [{ species: 'giftspinne', level: 47 }, { species: 'werwolf', level: 48 }], rewardGold: 240,
    pre: ['He, du da unten auf dem Mire Causeway! Ich sehe dich von meinem Deich aus!', 'Das Moor frisst Fremde ohne Warnung. Also warne ich dich lieber selbst – mit einem Kampf!'],
    win: ['Gut gekämpft. Der Deich hält, und du hältst auch.'],
    lose: ['Das Moor hat dich zurückgeworfen. Ruh dich in Mireford aus.'],
    after: ['Der Mire Causeway ist nass und voller Schatten. Bleib auf dem Weg, oder werde nass.'] });

  trainer('wildhueter_corvin', { name: 'Wildhüter Corvin', area: 'r3', pos: { x: 46, y: 17 }, look: 'forester', facing: 'up', sight: 6, biome: 'wald',
    team: [{ species: 'waldbaer', level: 14 }, { species: 'eule', level: 15 }], rewardGold: 210,
    pre: ['Pst! Auf dem Glowcap Pass jagt man nicht ohne Erlaubnis. Ich bin der Wildhüter der oberen Felsen.', 'Zeig mir zuerst, ob du mit einem ausgewachsenen Bären fertig wirst!'],
    win: ['Sauberer Kampf. Der Pass gehört dir.'],
    lose: ['Der Wald verzeiht keine Fehler. Übe weiter.'],
    after: ['Der Glowcap Pass führt nach Toadwick. Je weiter du nach Westen kommst, desto heller leuchten die Pilzkappen – und desto fremder werden die Schatten.'] });

  trainer('nebelspaeherin_edda', { name: 'Nebelspäherin Edda', area: 'r4', pos: { x: 17, y: 16 }, look: 'scout', facing: 'left', sight: 6, biome: 'moor',
    team: [{ species: 'reaper', level: 55 }, { species: 'werwolf', level: 56 }], rewardGold: 260,
    pre: ['Auf diesem Felsen siehst du alles, was den Moor Ridge Way hinaufsteigt. Auch dich.', 'Der Weg nach Greyfell ist kein Spaziergang. Beweise, dass du ihn verdienst!'],
    win: ['Respekt. Geh weiter hinauf – die Eisenzitadelle wartet schon.'],
    lose: ['Zu schwach für den Grat. Komm wieder, wenn du mehr als Nebel im Kopf hast.'],
    after: ['Hinter dem nächsten Hügel beginnt Greyfell. Von hier oben wirkt die Zitadelle wie ein Zahn im Schnee.'] });

  trainer('klippenwart_bertram', { name: 'Klippenwart Bertram', area: 'r5', pos: { x: 28, y: 14 }, look: 'fisher', facing: 'down', sight: 6, biome: 'kueste',
    team: [{ species: 'sirfluffy', level: 44 }, { species: 'werwolf', level: 45 }], rewardGold: 220,
    pre: ['Halt! Die Blackwater Road ist meine Küste. Ich sehe jedes Schiff – und jeden Landratten, der hier vorbeikommt.', 'Zeig mir, ob du das Salz in der Luft verträgst!'],
    win: ['Nicht übel! Die Brandung hat dich nicht umgeworfen.'],
    lose: ['Die Flut schickt dich zurück. Ruh dich in Blackwater aus.'],
    after: ['Östlich von hier beginnt Ravenshollow. Und wer genau hinsieht, entdeckt an der Klippe von Blackwater mehr als nur Möwen.'] });

  trainer('heidehirte_oswin', { name: 'Heidehirte Oswin', area: 'r6', pos: { x: 11, y: 28 }, look: 'farmer', facing: 'right', sight: 6, biome: 'heide',
    team: [{ species: 'waldbaer', level: 37 }, { species: 'troll', level: 38 }], rewardGold: 230,
    pre: ['He! Das ist meine Heide, und meine Schafe haben vor dir mehr Angst als vor dem Troll.', 'Kämpf erst gegen mich, bevor du nach Thornbury hinaufsteigst!'],
    win: ['Gut gekämpft. Die Heide gehört dir.'],
    lose: ['Der Wind hat dich umgeweht. Komm wieder, wenn du stärker bist.'],
    after: ['Nördlich von hier liegt Thornbury mit dem Steinkreis. Die Windmühle dreht sich nur, wenn der Nebel günstig steht.'] });

  trainer('glutwaechter_ingo', { name: 'Glutwächter Ingo', area: 'r7', pos: { x: 11, y: 44 }, look: 'mountaineer', facing: 'right', sight: 6, biome: 'asche',
    team: [{ species: 'chimare', level: 29 }, { species: 'zerberus', level: 30 }], rewardGold: 260,
    pre: ['Stopp! Hinter dieser Felswand beginnt der Aschegrund. Da unten brennt der Boden.', 'Wenn du nach Ashford willst, musst du erst mir standhalten!'],
    win: ['Stark! Die Glut hat dir nichts angetan.'],
    lose: ['Zu heiß für dich. Ruh dich in Thornbury aus.'],
    after: ['Ashford liegt direkt vor dir. Und tief im Glutschlund schläft etwas Rotes, über das die Schmiede nur flüstern.'] });

  trainer('sporenspaeher_linus', { name: 'Sporenspäher Linus', area: 'r8', pos: { x: 12, y: 28 }, look: 'researcher', facing: 'right', sight: 6, biome: 'pilz',
    team: [{ species: 'ghostofnature', level: 21 }, { species: 'jester', level: 22 }], rewardGold: 240,
    pre: ['Pst! Die Sporen hier oben leuchten nur, wenn Fremde kommen. Du bist also der Fremde.', 'Beweise mir, dass du nicht nur träumst!'],
    win: ['Beeindruckend. Die Pilze werden deinen Namen flüstern.'],
    lose: ['Die Sporen haben dich eingelullt. Schlaf dich in Ashford aus.'],
    after: ['Toadwick liegt im Norden. Zwischen den Riesenpilzen dort glitzert manchmal Sternenstaub – aber nicht von den Pilzen.'] });

  N.waldhueterin_frey = { id: 'waldhueterin_frey', name: 'Waldhüterin Frey', role: 'guardian', town: 'kiefernklamm', spot: 'guardian', look: 'guardian_green', facing: 'down',
    lines: ['Der Wald träumt von einem Jäger, der nie zurückkam. Sei nicht dieser Jäger.', 'Die Bestie auf der Lichtung trägt eine Seele. Nimm sie ihr – oder lass sie dich nehmen.'] };

  N.hafenmeisterin_runa = { id: 'hafenmeisterin_runa', name: 'Hafenmeisterin Runa', role: 'guardian', town: 'moorfurt', spot: 'guardian', look: 'guardian_blue', facing: 'down',
    lines: ['Das Wasser trägt viele Namen ans Ufer. Deinen habe ich noch nicht gehört.', 'Im Schilf wartet der Schnitter. Bring seine Seele, ehe er deine wiegt.'] };

  N.gipfelwaechterin_sigrun = { id: 'gipfelwaechterin_sigrun', name: 'Gipfelwächterin Sigrun', role: 'guardian', town: 'graugrat', spot: 'guardian', look: 'guardian_ice', facing: 'down',
    lines: ['Am Gipfel schweigt der Schnee. Nur die Toten reden – hör nicht hin.', 'Odin steht auf der Straße. Sein Auge sieht mehr als dein Mut.'] };

  /* ===== SCHILDER & STORY ===== */
  // Schilder: area = Gebiet, x/y = Kachel auf dieser Gebietskarte
  NB.Data.SIGNS = [
    { area: 'nebelhain', x: 14, y: 12, text: 'Ravenshollow – düstere Hauptstadt am Wächterstein. Norden: Whisper Trail nach Pinecliff. Osten: Mire Causeway nach Mireford. Der Westweg ist verschüttet; aus Blackwater kommst du über die Blackwater Road hier an. In den Gassen der Stadt lauern keine wilden Monster – zieh hinaus auf die Routen!' },
    { area: 'kiefernklamm', x: 14, y: 16, text: 'Pinecliff – Waldstadt an der Abtei. Westen: Glowcap Pass nach Toadwick. Süden: Whisper Trail nach Ravenshollow. Monstergebiete: Dornenwinkel, Wurzelgrund, Klostergarten.' },
    { area: 'moorfurt', x: 18, y: 14, text: 'Mireford – Hafenstadt am Kanal. Norden: Moor Ridge Way nach Greyfell. Westen: Mire Causeway nach Ravenshollow. Monstergebiete: Schilfgürtel, Faulniederung, Lagerhausgassen.' },
    { area: 'graugrat', x: 14, y: 10, text: 'Greyfell – Bergstadt an der Eisenzitadelle. Norden: Schloss Duskcrown (Nebelschleier – acht Seelen öffnen ihn). Süden: Moor Ridge Way nach Mireford. Monstergebiete: Frostacker, Eishof, Zitadellenhof, Schneegarten.' },
    { area: 'blackwater', x: 14, y: 11, text: 'Blackwater – Küstenstädtchen am Leuchtturm. Osten: Blackwater Road nach Ravenshollow. Norden: Heather Rise nach Thornbury. Monstergebiete: Salzkais, Schiffswrack, Möwenklippe.' },
    { area: 'thornbury', x: 14, y: 11, text: 'Thornbury – Heidedorf am Steinkreis. Süden: Heather Rise nach Blackwater. Norden: Cinder Trail nach Ashford. Monstergebiete: Heideflur, Steinkreis, Windmühlenacker.' },
    { area: 'ashford', x: 14, y: 11, text: 'Ashford – Schmiedestadt am Aschegrund. Süden: Cinder Trail nach Thornbury. Norden: Sporeway nach Toadwick. Monstergebiete: Schlackenfeld, Esse, Kohlenhof.' },
    { area: 'toadwick', x: 14, y: 11, text: 'Toadwick – Pilzwald-Siedlung. Süden: Sporeway nach Ashford. Osten: Glowcap Pass nach Pinecliff. Monstergebiete: Leuchtpilze, Sporenbruch, Myzelgrund.' },
    { area: 'r3', x: 57, y: 10, text: 'Glowcap Pass – Osten: Pinecliff. Westen: Toadwick. Zwischen leuchtenden Pilzkappen und uralten Kiefern wandelt sich der Wald.' },
    { area: 'r5', x: 3, y: 10, text: 'Blackwater Road – Westen: Blackwater. Osten: Ravenshollow. Im hohen Dünengras lauern Kater, Füchse und Eulen.' },
    { area: 'r6', x: 13, y: 60, text: 'Heather Rise – Süden: Blackwater. Norden: Thornbury. Vorsicht vor Trollen im Heidekraut.' },
    { area: 'r7', x: 13, y: 60, text: 'Cinder Trail – Süden: Thornbury. Norden: Ashford. Im Aschengras lauern Chimären und Höllenhunde.' },
    { area: 'r8', x: 10, y: 59, text: 'Sporeway – Süden: Ashford. Norden: Toadwick. Zwischen den Riesenpilzen flüstern Geister.' },
    { area: 'schloss', x: 13, y: 22, text: 'Schloss Duskcrown – Sitz der fünfköpfigen Tiamat. Treppen führen Etage um Etage hinauf bis aufs Dach. In jeder Halle lauern Monster, auch ohne Gras. Die schwarze Blende schluckt jeden Schritt.' }
  ];

NB.Data.STORY = {
    title: 'Geheimnis von Lockley',
    subtitle: 'Die Jäger der Nacht',
    tagline: 'Acht Seelen. Ein Tor. Eine Jagd, die niemals ganz endet.',
    intro: [
      { head: 'Lockley unter ewiger Nacht', text: 'Lockley ist eine abgelegene Grafschaft im Norden Englands – eine fiktive Region aus Nebel, gotischen Kathedralen, Kopfsteinpflaster und schmiedeeisernen Toren. Seit hundert Jahren geht über ihr die Sonne nicht mehr auf. Als das Licht erlosch, legte sich ein Schleier aus Nebel über das Land. Die Alten nennen ihn das Band. Sie sagen, er halte etwas unter der Grafschaft verschlossen. Sie sagen auch, dass es nicht mehr lange hält.' },
      { head: 'Die Nacht der Jagd', text: 'In der Nacht des Kometen reißt der Himmel über dem Wächterstein bei Ravenshollow auf. Mit dem Licht stürzen Wesen herab, die niemand in England je gesehen hat: Bestien mit zu vielen Zähnen, mit Stimmen wie Glocken, mit Augen wie Kerzen. Die Glocken von Ravenshollow läuten die Jagd ein. Niemand fragt, wer wen jagt.' },
      { head: 'Der Funke des alten Blutes', text: 'Zwischen den Trümmern des Wächtersteins glimmt ein Splitter aus blauem Licht. Als deine Hand ihn berührt, spürst du es: Das Nebelband hat gewählt. Die Bestien weichen dir nicht zurück – sie wittern den alten Funken in deinem Blut und senken die Köpfe. Ein Jäger bist du nun. Ob du es wolltest oder nicht.' },
      { head: 'Acht Seelen für das Tor', text: 'Älteste Rhea in den Gassen von Ravenshollow kennt die Legende. Acht Wegweiser-Bestien streifen durch die Städte der Grafschaft, und jede trägt eine Seele. Bring alle acht zum Nordtor von Greyfell – dann weicht der Nebelschleier vor Schloss Duskcrown. Was dahinter wartet, sollte vielleicht für immer verschlossen bleiben.' }
    ],
    elderIntro: [
      'Setz dich, Jäger. Die Nacht hat dich ausgespien, und die Nacht nimmt sich, was sie gibt.',
      'Vor hundert Jahren erlosch die Sonne. Das Nebelband hielt den Schlund verschlossen, den die Alten unter Lockley vergruben. Nun wird das Band dünn wie Spinnweben.',
      'Acht Wegweiser-Bestien streifen durch die Städte. Jede trägt eine Seele. Bring alle acht zum Nordtor von Greyfell – erst dann schweigt der Nebelschleier vor Schloss Duskcrown.',
      'Nimm dieses Gold und diese Manaflaschen. Dein Drache ist kein Haustier; er ist ein hungriges Ding, das dich noch nicht kennt. Halte ihn nah. Ab Stufe 10 kann er sich wandeln.'
    ],
    ilseReveal: [
      'Ah. Der neue Funke. Ich habe die Zeichen gelesen: Der Komet riss ein Loch in den Himmel, und in das Loch starrte etwas zurück.',
      'Tiamat. Fünf Köpfe, fünf Hunger. Man sagt, sie war einst ein Kind dieser Grafschaft, das zu viel vom alten Blut trank.',
      'Acht Seelen tragen die Wegweiser. Sieben schweigen, wenn sieben gefallen sind. Zähl nach, Jäger – fehlt eine, bleibt das Tor blind.',
      'Jenseits des Schleiers wartet Schloss Duskcrown. Sieh zu, dass du weißt, was du tust, wenn du sie weckst.'
    ],
    riftOpen: [
      'Acht Seelen atmen in deiner Tasche. Sie flüstern durcheinander, wie eine Gemeinde im Gebet.',
      'Der Nebelschleier reißt wie feuchtes Tuch. Vor dir stehen die Tore von Schloss Duskcrown, und hinter ihnen führt eine Treppe in den Himmel.',
      'Fünf Stimmen sprechen aus der Tiefe. „Endlich. Ein Jäger. Ich habe lange auf dich gehungert.“'
    ],
    bossIntro: [
      'Fünf Köpfe neigen sich aus dem Dunkel, jeder mit anderen Augen. Sie sehen dich nicht an. Sie riechen dich.',
      '„Ein Jäger mit dem alten Funken im Herzen. Weißt du, was das Nebelband ist? Ein Deckel. Und ich habe Hunger.“',
      '„Ich habe Welt um Welt verspeist, und keine hat mich satt gemacht. Also nehme ich mir deine. Zeig mir, ob dein Band hält!“'
    ],
    bossDefeat: [
      'Tiamat erstarrt in der Luft. Ihre fünf Köpfe sinken einer nach dem anderen, und der Kranz zerbrochener Welten um sie zerbricht in tausend Scherben.',
      '„Ich wollte nur… satt sein…“, flüstert es aus fünf Kehlen zugleich, eh es in Asche und Sternenstaub zerfällt.',
      'Die acht Seelen in deiner Tasche werden still. Über Lockley reißt der Himmel auf – kein Morgenrot, nur ein schmales, blasses Grau.'
    ],
    endingTitle: 'Die fünf Köpfe schweigen',
    ending: [
      'Das Tor ist zu, der Schleier hängt in Fetzen. Zum ersten Mal seit hundert Jahren weicht die ewige Nacht: Über Lockley blaut der Himmel auf, blass und schmal wie eine alte Narbe.',
      'Die Bestien aus den fremden Welten sind geblieben. Sie nisten in den Wäldern, spielen im Moor und tanzen auf dem Gipfel. Vielleicht waren sie nie Fremde – nur Reisende, die einen Ort zum Ankommen brauchten.',
      'Die Menschen werden sagen, ein Jäger mit einem Funken im Herzen habe die Grafschaft gerettet. Du wirst lächeln, dich an das erste Wesen erinnern, das dir vertraut hat – und manchmal fragen, ob der Deckel nicht gerade deshalb so fest lag, weil etwas darunter nicht schlafen wollte.'
    ],
    endingThanks: 'Lockley atmet auf. Die Jagd endet nie ganz – erkunde die Grafschaft, entwickle deinen Drachen weiter und suche die letzten Geheimnisse.'
  };
})();
