/* Geheimnis von Lockley – die acht Städte: Ravenshollow als große Hauptstadt (56x42 Kacheln, komplett gepflastert), die übrigen sieben je 34x26 mit eigenem Layout */
(function () {
  'use strict';
  const NB = (window.NB = window.NB || {});
  const W = 34, H = 26;

  /* ---------- Bau-Werkzeuge ---------- */
  function base(floor) {
    const g = [];
    for (let y = 0; y < H; y++) {
      const row = [];
      for (let x = 0; x < W; x++) row.push(x === 0 || y === 0 || x === W - 1 || y === H - 1 ? 'C' : floor);
      g.push(row);
    }
    return g;
  }
  function rect(g, x, y, w, h, ch) {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) {
      if (yy < 0 || xx < 0 || yy >= H || xx >= W) throw new Error('rect außerhalb: ' + [x, y, w, h, ch]);
      g[yy][xx] = ch;
    }
  }
  function put(g, x, y, ch) {
    if (y < 0 || x < 0 || y >= H || x >= W) throw new Error('put außerhalb: ' + [x, y]);
    g[y][x] = ch;
  }
  function house(g, x, y, cols, ch) { rect(g, x, y, cols, 3, ch); }
  function fountain(g, x, y) { rect(g, x, y, 2, 2, 'F'); }
  // Nur freie Bodenkacheln bepflanzen (keine Straßen, Häuser oder Brücken überschreiben)
  function plant(g, list, ch) {
    for (const [x, y] of list) if (g[y] && (g[y][x] === '.' || g[y][x] === ',')) g[y][x] = ch;
  }
  function rows(g) { return g.map((r) => r.join('')); }

  /* Hinweis zur Platzierung: Ein normales Haus ragt 3 Kacheln über seine Grundfläche (Dach), das Wahrzeichen 7 Kacheln
     (Turmspitzen). Diese Reihen bleiben frei von Straßen, Plätzen, Gras und Figuren.
     Die Bewohner (spots) stehen über die ganze Stadt verteilt an Plätzen, Gassen, Läden und Wahrzeichen:
     mit mindestens 3 Kacheln Abstand zueinander und frei von Häusern, Dächern, Ausgängen, Schild, Brunnen,
     Wegweiser-Boss und Startpunkt. So bleibt jeder Weg offen und man kann überall vorbeikommen. */

  /* ===== RAVENSHOLLOW: düstere Hauptstadt, 56x42 Kacheln, komplett gepflastert (kein Gras) =====
     Kathedralenplatz mit Kathedrale St. Lockley, Nordvorplatz mit Wegweiser-Boss und Wächterturm, Kornhof am Markt,
     Sägewerk im Südosten, Kapelle im Nordwesten, verwinkelte Gassen, Hinterhöfe und Sackgassen.
     Ugin steht am Ende der dunklen Sackgasse im Südwesten (4,37) vor einer schwarzen Mauer.
     houseArt ordnet jeder Hauskachel das passende Bild (eigene Häuser + ELIE-WORLDSMITH-Gebäude) und die Bildhöhe zu. */
  function ravenshollow() {
    const RW = 56, RH = 42;
    const g = [];
    for (let y = 0; y < RH; y++) { const row = []; for (let x = 0; x < RW; x++) row.push(x === 0 || y === 0 || x === RW - 1 || y === RH - 1 ? 'W' : '#'); g.push(row); }
    const r = (x, y, w, h, ch) => {
      for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) {
        if (yy < 0 || xx < 0 || yy >= RH || xx >= RW) throw new Error('Ravenshollow rect außerhalb: ' + [x, y, w, h, ch]);
        g[yy][xx] = ch;
      }
    };
    const p = (x, y, ch) => { if (y < 0 || x < 0 || y >= RH || x >= RW) throw new Error('Ravenshollow put außerhalb: ' + [x, y]); g[y][x] = ch; };
    const house = (x, y, cols, ch) => r(x, y, cols, 3, ch);
    // Stadttore: Nordtor (15,0/16,0) zum Whisper Trail, Osttor (55,14/55,15) zum Mire Causeway
    p(15, 0, '#'); p(16, 0, '#');
    p(55, 14, '#'); p(55, 15, '#');
    // Plätze und Straßen
    r(14, 13, 29, 8, 'P');      // Kathedralplatz
    r(12, 1, 8, 4, 'P');        // Nordvorplatz (Wegweiser-Boss)
    r(18, 25, 16, 6, 'P');      // Marktplatz
    r(27, 15, 2, 2, 'F');       // Nebelquelle
    // Dunkle Mauer im Südwesten: bildet die Rückwand für Ugin (4,37) und sperrt die Gasse zur Sackgasse ab
    r(1, 32, 6, 5, 'W');
    for (const x of [2, 3, 5, 6]) p(x, 37, 'W');
    // Häuser: Kapelle, Wächterturm, Kathedrale, Kornhof, Sägewerk, eigene Häuser (a-e)
    house(3, 6, 6, '1');        // Kapelle St. Aldric (ELIE Wachturm, 96 px)
    house(10, 6, 4, '2');
    house(21, 7, 8, '3');       // Wächterturm am Nordtor (ELIE Wachturm, 128 px)
    house(31, 10, 8, '0');      // Kathedrale St. Lockley (Wahrzeichen, 128x160)
    house(44, 8, 6, '4');
    house(51, 6, 4, '5');
    house(45, 24, 6, '6');
    house(51, 31, 4, '7');
    house(43, 32, 8, '8');      // Sägewerk (ELIE, 128 px)
    house(44, 37, 4, '9');
    house(40, 37, 4, 'a');
    house(35, 26, 8, 'b');      // Kornhof am Markt (ELIE, 128 px)
    house(15, 36, 4, 'c');
    house(20, 37, 6, 'd');
    house(27, 35, 4, 'e');
    house(34, 37, 6, 'f');
    house(1, 25, 6, 'g');
    house(9, 22, 6, 'h');
    house(9, 28, 4, 'i');
    house(9, 37, 6, 'j');
    house(13, 28, 4, 'k');
    return {
      rows: rows(g),
      theme: 'wiesen', floor: 'street', plaza: 'plaza',
      landmarkName: 'Kathedrale St. Lockley',
      monsterAreas: [],
      spawn: { x: 3, y: 14, dir: 'right' },
      fountain: [27, 15], sign: [14, 12],
      // 0.27.0: Schutzzonen für die Zufalls-Encounter in Ravenshollow. Hier lauern keine Straßenmonster:
      // Kathedralenplatz (zentraler Platz), Nordvorplatz (Wegweiser-Boss) und die Fläche direkt am Stadteingang im Westen.
      encounterSafe: [
        { name: 'Kathedralenplatz', x: 14, y: 13, w: 29, h: 8 },
        { name: 'Nordvorplatz', x: 12, y: 1, w: 8, h: 4 },
        { name: 'Stadteingang', x: 1, y: 9, w: 12, h: 13 }
      ],
      houseArt: {
        '1': { style: 'ws_chapel', drawH: 96 }, '2': { style: 'nh_a', drawH: 96 },
        '3': { style: 'ws_tower', drawH: 128 }, '4': { style: 'nh_c', drawH: 144 },
        '5': { style: 'nh_a', drawH: 96 }, '6': { style: 'nh_c', drawH: 144 },
        '7': { style: 'nh_b', drawH: 96 }, '8': { style: 'ws_sawmill', drawH: 128 },
        '9': { style: 'nh_a', drawH: 96 }, 'a': { style: 'nh_a', drawH: 96 },
        'b': { style: 'ws_farm', drawH: 128 }, 'c': { style: 'nh_a', drawH: 96 },
        'd': { style: 'nh_d', drawH: 144 }, 'e': { style: 'nh_b', drawH: 96 },
        'f': { style: 'nh_e', drawH: 144 }, 'g': { style: 'nh_d', drawH: 144 },
        'h': { style: 'nh_c', drawH: 144 }, 'i': { style: 'nh_a', drawH: 96 },
        'j': { style: 'nh_e', drawH: 144 }, 'k': { style: 'nh_b', drawH: 96 }
      },
      lamps: [[16, 13], [24, 13], [31, 13], [37, 13], [16, 20], [24, 20], [31, 20], [37, 20], [20, 16], [35, 16],
        [15, 8], [14, 9], [19, 2], [29, 10], [47, 12], [47, 17], [52, 17], [4, 13], [6, 17], [7, 21], [7, 27],
        [19, 25], [32, 25], [19, 30], [19, 34], [31, 33], [49, 36], [17, 27], [43, 22], [33, 22]],
      spots: { elder: [29, 16], healer: [26, 16], merchant: [24, 27], quest1: [19, 32], quest2: [34, 18],
        trainer1: [17, 8], trainer2: [49, 15], lore1: [36, 16], lore2: [9, 9] },
      // Requisiten (Kachel, auf der das Requisit steht) – nur auf breiten Straßen und Plätzen
      props: [['cart', 20, 28], ['woodPile', 41, 34], ['woodPile', 17, 25], ['statue', 21, 19], ['statue', 33, 19], ['brazier', 6, 39], ['anvil', 41, 30]]
    };
  }

  /* ===== PINECLIFF: Waldstadt mit Abtei, Abteivorplatz, Marktplatz, Dornenwinkel, Wurzelgrund und Klostergarten ===== */
  function pinecliff() {
    const g = base('.');
    // Straßen: Südstraße, Marktplatz, Weststraße (Ausgang zum Glowcap Pass), kurze Oststraße, Westweg, Gasse östlich des Marktes, Südgasse
    rect(g, 15, 16, 2, 10, '#');
    rect(g, 13, 11, 8, 5, 'P');
    fountain(g, 16, 13);
    rect(g, 0, 14, 8, 2, '#');   // Weststraße zum Westausgang (Glowcap Pass nach Toadwick)
    rect(g, 20, 14, 9, 2, '#');  // Oststraße endet am Dickicht
    rect(g, 8, 8, 2, 17, '#');
    rect(g, 10, 10, 8, 1, '#');
    rect(g, 21, 9, 1, 7, '#');
    rect(g, 1, 24, 32, 1, '#');
    // Abtei von Pinecliff (Turmspitzen brauchen 7 freie Reihen darüber)
    house(g, 10, 7, 8, '0');
    // Häuser im Nordwesten und Nordosten
    house(g, 2, 3, 3, '1'); house(g, 6, 3, 4, '2');
    house(g, 21, 3, 4, '3');
    // Haus östlich des Marktes
    house(g, 22, 10, 4, '5');
    // Haus im Westen
    house(g, 2, 11, 4, '6');
    // Häuser am Südrand
    house(g, 2, 21, 4, '7'); house(g, 21, 21, 3, 'b'); house(g, 25, 21, 4, 'c'); house(g, 30, 21, 3, 'd');
    // Dornenwinkel im Nordosten (Monstergebiet)
    rect(g, 27, 2, 5, 3, '.');
    plant(g, [[27, 2], [28, 2], [29, 2], [27, 3], [28, 3], [29, 3], [30, 2], [30, 3], [27, 4], [28, 4], [29, 4], [30, 4], [31, 3], [31, 4]], ',');
    plant(g, [[31, 2]], 'T'); plant(g, [[26, 2]], 'T'); plant(g, [[26, 1]], 'T'); plant(g, [[27, 1]], 'T'); plant(g, [[31, 1]], 'T');
    // Wurzelgrund im Südwesten (Monstergebiet)
    rect(g, 10, 19, 4, 5, '.');
    plant(g, [[10, 19], [11, 19], [12, 19], [10, 20], [11, 20], [12, 20], [13, 20], [10, 21], [11, 21], [13, 21],
      [10, 22], [11, 22], [12, 22], [13, 22], [10, 23], [11, 23], [12, 23], [13, 23]], ',');
    plant(g, [[12, 21]], 'T'); plant(g, [[13, 19]], 'R');
    // Klostergarten im Südosten (Monstergebiet)
    rect(g, 22, 16, 10, 2, '.');
    plant(g, [[22, 16], [23, 16], [24, 16], [25, 16], [26, 16], [27, 16], [28, 16], [29, 16], [30, 16], [31, 16],
      [22, 17], [23, 17], [24, 17], [25, 17], [26, 17], [28, 17], [29, 17], [30, 17], [31, 17]], ',');
    plant(g, [[27, 17]], 'T');
    // Bäume und Felsen als Wegbegleiter (nicht unter Dächern)
    plant(g, [[1, 8], [4, 8], [4, 9], [5, 14], [6, 15], [1, 19], [6, 19], [26, 6], [26, 7], [31, 9], [24, 12], [21, 16]], 'T');
    plant(g, [[6, 21]], 'R');
    // Dickicht am Ostende: Der alte Ostweg ist zugewachsen, seit der Glowcap Pass nach Toadwick führt
    plant(g, [[29, 12], [30, 12], [31, 12], [32, 12], [29, 13], [30, 13], [31, 13], [32, 13], [29, 14], [30, 14], [31, 14], [32, 14],
      [29, 15], [30, 15], [31, 15], [32, 15], [29, 16], [30, 16], [31, 16], [32, 16]], 'T');
    plant(g, [[31, 12], [32, 12], [31, 13]], 'R');
    return {
      rows: rows(g),
      theme: 'wald', floor: 'darkgrass', plaza: 'plaza',
      landmarkName: 'Abtei von Pinecliff',
      monsterAreas: ['Dornenwinkel', 'Wurzelgrund', 'Klostergarten'],
      spawn: { x: 15, y: 21, dir: 'up' },
      fountain: [16, 13], sign: [14, 16],
      lamps: [[13, 11], [20, 11], [17, 11], [18, 13], [9, 9], [11, 10], [17, 10], [21, 10], [9, 16], [22, 14], [4, 15], [10, 24], [26, 24]],
      spots: { guardian: [14, 11], healer: [19, 14], merchant: [13, 15], quest1: [7, 18],
        trainer1: [26, 5], trainer2: [24, 19], lore1: [20, 8], lore2: [20, 19] }
    };
  }

  /* ===== MIREFORD: Hafenstadt mit Kanal, Hafenbecken, Brücken, Stegen, L-förmigem Marktplatz und Schilfgebieten ===== */
  function mireford() {
    const g = base('.');
    // Wasser: Kanal und Hafenbecken
    rect(g, 23, 4, 4, 14, '~');
    rect(g, 22, 19, 11, 6, '~');
    // Straßen und Brücken
    rect(g, 0, 14, 34, 2, '#');   // Hauptstraße (Westausgang)
    rect(g, 23, 14, 4, 2, 'B');   // Kanalbrücke
    rect(g, 15, 0, 2, 8, '#');    // Nordallee (Nordausgang)
    rect(g, 21, 8, 2, 1, '#');    // Nordsteg
    rect(g, 23, 8, 4, 1, 'B');
    rect(g, 27, 8, 2, 1, '#');
    rect(g, 27, 5, 2, 14, '#');   // Ostufergasse
    rect(g, 16, 18, 17, 1, '#');  // Kaistraße am Becken
    // Marktplatz (L-Form) mit der Gilde im Westen
    rect(g, 2, 10, 19, 4, 'P');
    rect(g, 10, 8, 11, 2, 'P');
    fountain(g, 15, 10);
    // Gilde der Glockengießer (Turmspitzen brauchen 7 freie Reihen darüber)
    house(g, 2, 7, 8, '0');
    // Häuser an der Nordallee
    house(g, 10, 3, 4, '1'); house(g, 17, 5, 4, '2');
    // Häuser am Ostufer
    house(g, 30, 3, 3, '5'); house(g, 30, 10, 3, '6');
    // Häuser im Süden
    house(g, 2, 20, 4, '7'); house(g, 7, 20, 4, '8');
    // Schilfgürtel im Südwesten (Monstergebiet)
    rect(g, 2, 23, 7, 2, '.');
    plant(g, [[2, 23], [3, 23], [4, 23], [5, 23], [6, 23], [7, 23], [8, 23], [2, 24], [3, 24], [4, 24], [5, 24], [6, 24], [7, 24], [8, 24]], ',');
    // Faulniederung im Süden (Monstergebiet)
    rect(g, 12, 20, 3, 5, '.');
    plant(g, [[12, 20], [13, 20], [14, 20], [12, 21], [13, 21], [14, 21], [12, 22], [13, 22], [14, 22],
      [12, 23], [13, 23], [14, 23], [12, 24], [13, 24], [14, 24]], ',');
    plant(g, [[13, 23]], 'R');
    // Lagerhausgassen an der Kaistraße (Monstergebiet)
    rect(g, 17, 16, 5, 2, '.');
    plant(g, [[17, 16], [18, 16], [19, 16], [20, 16], [21, 16], [17, 17], [18, 17], [19, 17], [21, 17]], ',');
    plant(g, [[20, 17]], 'T');
    // Bäume als Wegbegleiter (nicht unter Dächern)
    plant(g, [[18, 1], [21, 2], [29, 2], [1, 4], [1, 6], [29, 7], [1, 13], [11, 22], [1, 24], [11, 17], [21, 19]], 'T');
    return {
      rows: rows(g),
      theme: 'moor', floor: 'marsh', plaza: 'plaza',
      landmarkName: 'Gilde der Glockengießer',
      monsterAreas: ['Schilfgürtel', 'Faulniederung', 'Lagerhausgassen'],
      spawn: { x: 4, y: 15, dir: 'right' },
      fountain: [15, 10], sign: [18, 14],
      lamps: [[10, 8], [20, 8], [10, 13], [20, 13], [14, 10], [17, 12], [7, 14], [22, 14], [28, 14], [28, 12], [4, 11], [12, 8], [30, 15]],
      spots: { healer: [13, 12], merchant: [19, 11], guardian: [27, 18], quest1: [11, 18],
        trainer1: [30, 16], trainer2: [29, 9], lore1: [6, 11], lore2: [18, 19] }
    };
  }

  /* ===== GREYFELL: Bergzitadelle mit Zitadellenplatz, Zitadellenhof, Frostacker, Eishof und Schneegarten ===== */
  function greyfell() {
    const g = base('.');
    // Hauptstraße, Zitadellenplatz, Eisstraße und Gassen
    rect(g, 15, 0, 2, 26, '#');      // Hauptstraße (Nord- und Südausgang)
    rect(g, 10, 5, 12, 5, 'P');      // Zitadellenplatz
    fountain(g, 15, 7);
    rect(g, 1, 14, 33, 2, '#');      // Eisstraße (endet im Westen an der Felswand)
    rect(g, 1, 23, 32, 1, '#');      // untere Gasse vor den Häusern
    rect(g, 31, 10, 2, 15, '#');     // Ostgasse
    // Zitadelle Greyfell (Turmspitzen brauchen 7 freie Reihen darüber)
    house(g, 22, 7, 8, '0');
    // Häuser im Nordwesten
    house(g, 2, 3, 3, '1'); house(g, 7, 3, 3, '2');
    // Häuser im Südwesten
    house(g, 2, 20, 4, '3'); house(g, 7, 20, 4, '4'); house(g, 12, 20, 3, '5');
    // Häuser im Südosten
    house(g, 18, 20, 4, '8'); house(g, 23, 20, 3, '9'); house(g, 27, 20, 4, 'a');
    // Frostacker (Monstergebiet, Nordwesten)
    rect(g, 10, 2, 5, 3, '.');
    plant(g, [[10, 2], [11, 2], [12, 2], [13, 2], [10, 3], [11, 3], [12, 3], [13, 3], [10, 4], [11, 4], [12, 4], [13, 4]], ',');
    plant(g, [[14, 2]], 'T'); plant(g, [[14, 3]], 'T'); plant(g, [[14, 4]], 'R');
    plant(g, [[2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1], [8, 1], [9, 1], [10, 1], [11, 1], [12, 1], [13, 1]], 'T');
    // Zitadellenhof (Monstergebiet, Nordosten)
    rect(g, 17, 2, 5, 3, '.');
    plant(g, [[17, 2], [18, 2], [19, 2], [20, 2], [21, 2], [17, 3], [18, 3], [19, 3], [20, 3], [21, 3], [17, 4], [18, 4], [19, 4], [20, 4], [21, 4]], ',');
    plant(g, [[20, 1]], 'T'); plant(g, [[21, 1]], 'T');
    // Eishof zwischen Zitadellenplatz und Eisstraße (Monstergebiet)
    rect(g, 6, 10, 8, 4, '.');
    plant(g, [[6, 10], [7, 10], [8, 10], [10, 10], [11, 10], [12, 10], [13, 10],
      [6, 11], [7, 11], [8, 11], [10, 11], [11, 11], [12, 11], [13, 11],
      [6, 12], [7, 12], [8, 12], [10, 12], [11, 12], [12, 12], [13, 12],
      [6, 13], [7, 13], [8, 13], [9, 13], [10, 13], [11, 13], [13, 13]], ',');
    plant(g, [[9, 10]], 'T'); plant(g, [[9, 12]], 'R'); plant(g, [[12, 13]], 'T');
    // Schneegarten an der Eisstraße (Monstergebiet)
    for (let x = 18; x <= 30; x++) put(g, x, 16, ',');
    plant(g, [[24, 16]], 'R');
    // Bäume als Wegbegleiter (nicht unter Dächern)
    plant(g, [[1, 7], [8, 8], [4, 9], [1, 10], [20, 10], [29, 10], [1, 18], [6, 18], [11, 18], [22, 18], [26, 18], [31, 8]], 'T');
    return {
      rows: rows(g),
      theme: 'schnee', floor: 'snow', plaza: 'snow_plaza',
      landmarkName: 'Eisenzitadelle Greyfell',
      monsterAreas: ['Frostacker', 'Eishof', 'Zitadellenhof', 'Schneegarten'],
      spawn: { x: 15, y: 21, dir: 'up' },
      fountain: [15, 7], sign: [14, 10],
      lamps: [[10, 5], [21, 5], [10, 9], [21, 9], [13, 6], [18, 6], [14, 11], [11, 14], [21, 14], [24, 15], [23, 11], [28, 11], [7, 23], [19, 23], [27, 23]],
      spots: { elder: [14, 8], healer: [18, 8], merchant: [11, 6], guardian: [21, 8], quest1: [5, 16], quest2: [13, 16],
        trainer1: [5, 6], trainer2: [26, 23], lore1: [24, 11], lore2: [31, 12] }
    };
  }

  /* ===== BLACKWATER: Küstenstädtchen mit Leuchtturm, Hafensteg, salzigen Kais und Sandstrand ===== */
  function blackwater() {
    const g = base('.');
    // Straßen: Nord-Süd-Achse zum Nordausgang, High Street zum Ostausgang
    rect(g, 15, 0, 2, 26, '#');
    rect(g, 0, 14, 34, 2, '#');
    // Marktplatz mit der Salzquelle
    rect(g, 11, 5, 13, 8, 'P');
    fountain(g, 16, 6);
    // Leuchtturmwärterhaus am Ostkai (Turmspitzen brauchen 7 freie Reihen darüber)
    house(g, 24, 7, 8, '0');
    // Meer im Südwesten, Strand und Holzsteg
    rect(g, 1, 17, 5, 9, '~');
    rect(g, 9, 16, 4, 9, '#');
    // Salzkais: hohes Dünengras auf dem Holzsteg (Monstergebiet)
    plant(g, [[9, 19], [10, 19], [9, 20], [10, 20], [9, 21], [10, 21], [9, 22], [10, 22], [9, 23], [10, 23]], ',');
    // Schiffswrack am Strand (Monstergebiet)
    plant(g, [[6, 18], [7, 18], [8, 18], [6, 19], [7, 19], [8, 19], [6, 20], [7, 20], [8, 20], [6, 21], [7, 21], [8, 21]], ',');
    plant(g, [[7, 22]], 'R');
    // Möwenklippe im Nordwesten (Monstergebiet)
    rect(g, 1, 3, 14, 2, '#');
    plant(g, [[2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1], [2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [7, 2]], ',');
    plant(g, [[1, 1]], 'R'); plant(g, [[8, 1]], 'R');
    // Häuser im Nordwesten, Norden und Süden
    house(g, 1, 8, 4, '1'); house(g, 6, 8, 4, '2');
    house(g, 19, 4, 4, '6');
    house(g, 18, 21, 4, '3'); house(g, 23, 21, 3, '4'); house(g, 27, 21, 4, '5');
    rect(g, 17, 24, 16, 1, '#');
    // Bäume als Wegbegleiter (nicht unter Dächern)
    plant(g, [[11, 2], [13, 1], [18, 9], [18, 10], [26, 12], [32, 12], [13, 13], [9, 13], [31, 19], [32, 20], [13, 24], [22, 12]], 'T');
    return {
      rows: rows(g),
      theme: 'kueste', floor: 'sand', plaza: 'plaza',
      landmarkName: 'Leuchtturm von Blackwater',
      monsterAreas: ['Salzkais', 'Schiffswrack', 'Möwenklippe'],
      spawn: { x: 15, y: 21, dir: 'up' },
      fountain: [16, 6], sign: [14, 11],
      lamps: [[11, 5], [23, 5], [12, 12], [22, 12], [8, 15], [24, 15], [19, 24], [29, 24], [12, 24], [11, 17], [26, 13]],
      spots: { healer: [14, 6], merchant: [20, 7], quest1: [25, 10], lore1: [12, 16], lore2: [11, 19],
        trainer1: [26, 16], trainer2: [11, 13] }
    };
  }

  /* ===== THORNBURY: Heidedorf mit Steinkreis, Windmühle, Heideflur und Mühlenacker ===== */
  function thornbury() {
    const g = base('.');
    // Straßen: Nord-Süd-Achse (Nord- und Südausgang), Heideweg nach Westen
    rect(g, 15, 0, 2, 26, '#');
    rect(g, 0, 14, 34, 2, '#');
    // Dorfplatz mit der Heidequelle
    rect(g, 8, 7, 13, 7, 'P');
    fountain(g, 12, 9);
    // Windmühle von Thornbury (Turmspitzen brauchen 7 freie Reihen darüber)
    house(g, 22, 7, 8, '0');
    // Heideflur im Nordwesten (Monstergebiet), Zugang über den Heideweg
    rect(g, 1, 6, 14, 1, '#');
    plant(g, [[1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [7, 2], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3],
      [1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [7, 4], [1, 5], [2, 5], [3, 5], [4, 5], [5, 5], [6, 5], [7, 5],
      [9, 3], [10, 3], [11, 3], [12, 3], [13, 3], [9, 4], [10, 4], [11, 4], [12, 4], [13, 4], [9, 5], [10, 5], [11, 5], [12, 5], [13, 5]], ',');
    // Steinkreis im Südwesten (Monstergebiet)
    plant(g, [[2, 19], [3, 19], [4, 19], [5, 19], [6, 19], [7, 19], [8, 19], [2, 20], [3, 20], [4, 20], [5, 20], [6, 20], [7, 20], [8, 20],
      [2, 21], [3, 21], [4, 21], [5, 21], [6, 21], [7, 21], [8, 21], [2, 22], [3, 22], [4, 22], [5, 22], [6, 22], [7, 22], [8, 22]], ',');
    plant(g, [[1, 18]], 'R'); plant(g, [[9, 18]], 'R'); plant(g, [[5, 20]], 'R');
    // Windmühlenacker im Südosten (Monstergebiet)
    plant(g, [[23, 20], [24, 20], [25, 20], [26, 20], [27, 20], [28, 20], [29, 20], [30, 20], [31, 20],
      [23, 21], [24, 21], [25, 21], [26, 21], [27, 21], [28, 21], [29, 21], [30, 21], [31, 21],
      [23, 22], [24, 22], [26, 22], [27, 22], [28, 22], [29, 22], [30, 22], [31, 22],
      [23, 23], [24, 23], [25, 23], [26, 23], [27, 23], [28, 23], [29, 23], [30, 23], [31, 23]], ',');
    plant(g, [[25, 22]], 'T');
    // Häuser im Norden, Westen und Süden
    house(g, 18, 4, 4, '6');
    house(g, 1, 10, 4, '1');
    house(g, 11, 21, 4, '3'); house(g, 17, 21, 3, '4');
    // Bäume als Wegbegleiter (nicht unter Dächern)
    plant(g, [[1, 1], [5, 1], [10, 1], [13, 1], [18, 1], [20, 2], [21, 5], [23, 11], [28, 12], [32, 10], [9, 16], [13, 17], [21, 16], [32, 17], [9, 24], [20, 24], [22, 24], [10, 18]], 'T');
    return {
      rows: rows(g),
      theme: 'heide', floor: 'heather', plaza: 'heath_plaza',
      landmarkName: 'Windmühle von Thornbury',
      monsterAreas: ['Heideflur', 'Steinkreis', 'Windmühlenacker'],
      spawn: { x: 15, y: 21, dir: 'up' },
      fountain: [12, 9], sign: [14, 11],
      lamps: [[8, 7], [20, 7], [8, 13], [20, 13], [17, 10], [10, 11], [11, 14], [20, 14], [14, 5], [20, 20], [24, 24], [30, 24], [12, 16]],
      spots: { healer: [11, 9], merchant: [18, 9], quest1: [6, 16], lore1: [11, 17], lore2: [16, 6],
        trainer1: [24, 18], trainer2: [20, 19] }
    };
  }

  /* ===== ASHFORD: Schmiedestadt zwischen Esse, Schlackenfeld, Lavafluss und Kohlenhof ===== */
  function ashford() {
    const g = base('.');
    // Straßen: Nord-Süd-Achse (Nord- und Südausgang), Glutstraße quer durch die Stadt
    rect(g, 15, 0, 2, 26, '#');
    rect(g, 0, 14, 34, 2, '#');
    // Marktplatz mit der warmen Quelle
    rect(g, 8, 6, 13, 7, 'P');
    fountain(g, 12, 8);
    // Glutschmelze (Turmspitzen brauchen 7 freie Reihen darüber) – die Esse glüht südlich davon
    house(g, 22, 7, 8, '0');
    // Schlackenfeld im Südwesten (Monstergebiet), darüber der Lavastrom
    plant(g, [[2, 16], [3, 16], [4, 16], [5, 16], [6, 16], [7, 16], [8, 16], [9, 16], [10, 16],
      [2, 17], [3, 17], [4, 17], [5, 17], [6, 17], [7, 17], [8, 17], [9, 17], [10, 17],
      [2, 18], [3, 18], [4, 18], [5, 18], [6, 18], [7, 18], [8, 18], [9, 18], [10, 18]], ',');
    plant(g, [[1, 21], [2, 21], [3, 21], [4, 21], [5, 21], [6, 21],
      [1, 22], [2, 22], [3, 22], [4, 22], [5, 22], [6, 22], [7, 22],
      [1, 23], [2, 23], [3, 23], [4, 23], [5, 23], [6, 23], [7, 23],
      [1, 24], [2, 24], [3, 24], [4, 24], [5, 24], [6, 24], [7, 24]], '~');
    plant(g, [[1, 20]], 'R'); plant(g, [[9, 20]], 'R');
    // Esse südöstlich der Glutschmelze (Monstergebiet)
    plant(g, [[23, 16], [24, 16], [25, 16], [26, 16], [27, 16], [28, 16], [29, 16], [30, 16], [31, 16],
      [23, 17], [24, 17], [25, 17], [26, 17], [27, 17], [28, 17], [29, 17], [30, 17], [31, 17]], ',');
    plant(g, [[32, 16]], 'R');
    // Kohlenhof südwestlich der Hauptstraße (Monstergebiet)
    plant(g, [[10, 20], [11, 20], [12, 20], [13, 20], [10, 21], [11, 21], [12, 21], [13, 21], [10, 22], [11, 22], [12, 22], [13, 22], [10, 23], [11, 23], [12, 23], [13, 23]], ',');
    // Häuser im Norden, Westen und Süden
    house(g, 18, 4, 4, '6');
    house(g, 1, 9, 4, '1');
    house(g, 18, 21, 4, '3'); house(g, 23, 21, 4, '4'); house(g, 28, 21, 3, '5');
    rect(g, 17, 24, 16, 1, '#');
    // Bäume als Wegbegleiter (nicht unter Dächern)
    plant(g, [[1, 1], [5, 1], [9, 2], [12, 1], [32, 4], [32, 10], [23, 12], [32, 12], [1, 16], [8, 19], [19, 19], [22, 19], [8, 24], [22, 12], [13, 19]], 'T');
    return {
      rows: rows(g),
      theme: 'asche', floor: 'ash', plaza: 'ash_plaza',
      landmarkName: 'Glutschmelze von Ashford',
      monsterAreas: ['Schlackenfeld', 'Esse', 'Kohlenhof'],
      spawn: { x: 15, y: 21, dir: 'up' },
      fountain: [12, 8], sign: [14, 11],
      lamps: [[8, 6], [17, 6], [8, 12], [20, 12], [14, 6], [11, 10], [18, 10], [10, 14], [22, 14], [12, 19], [31, 20], [19, 24], [29, 24]],
      spots: { healer: [10, 8], merchant: [18, 8], quest1: [22, 17], lore1: [27, 18], lore2: [11, 16],
        trainer1: [21, 11], trainer2: [30, 12] }
    };
  }

  /* ===== TOADWICK: Pilzwald-Siedlung unter Riesenpilzen mit Myzelhalle, Leuchtpilzen und Sporenbruch ===== */
  function toadwick() {
    const g = base('.');
    // Straßen: Südstraße zum Südausgang, Myzelweg nach Osten
    rect(g, 15, 0, 2, 26, '#');
    rect(g, 0, 14, 34, 2, '#');
    // Marktplatz mit der Mondlichtquelle
    rect(g, 9, 5, 9, 8, 'P');
    fountain(g, 10, 6);
    // Myzelhalle von Toadwick (Turmspitzen brauchen 7 freie Reihen darüber)
    house(g, 23, 7, 8, '0');
    // Leuchtpilze im Nordwesten (Monstergebiet), Zugang über den Myzelweg
    rect(g, 1, 6, 14, 1, '#');
    plant(g, [[2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3],
      [2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [2, 5], [3, 5], [4, 5], [5, 5], [6, 5]], ',');
    plant(g, [[1, 2], [7, 3], [8, 5], [1, 5]], 'M');
    // Sporenbruch im Südwesten (Monstergebiet)
    plant(g, [[2, 20], [3, 20], [4, 20], [5, 20], [6, 20], [7, 20], [2, 21], [3, 21], [4, 21], [5, 21], [6, 21], [7, 21],
      [2, 22], [3, 22], [4, 22], [5, 22], [6, 22], [7, 22], [2, 23], [3, 23], [4, 23], [5, 23], [6, 23], [7, 23]], ',');
    plant(g, [[1, 19], [8, 21], [8, 24]], 'M');
    // Myzelgrund südöstlich der Myzelhalle (Monstergebiet)
    plant(g, [[23, 16], [24, 16], [25, 16], [26, 16], [27, 16], [28, 16], [29, 16], [30, 16], [31, 16], [32, 16],
      [23, 17], [24, 17], [25, 17], [26, 17], [27, 17], [28, 17], [29, 17], [30, 17], [31, 17], [32, 17]], ',');
    plant(g, [[22, 19], [32, 19]], 'M');
    // Häuser im Nordosten, Westen und Süden
    house(g, 19, 4, 4, '1');
    house(g, 1, 10, 4, '2');
    house(g, 18, 21, 4, '3'); house(g, 23, 21, 4, '4');
    rect(g, 17, 24, 16, 1, '#');
    // Bäume als Wegbegleiter (nicht unter Dächern)
    plant(g, [[8, 1], [10, 1], [12, 1], [13, 3], [22, 11], [23, 12], [32, 11], [1, 16], [8, 18], [9, 19], [33, 12], [22, 12], [9, 24], [31, 20]], 'T');
    return {
      rows: rows(g),
      theme: 'pilz', floor: 'mycel', plaza: 'mycel_plaza',
      landmarkName: 'Myzelhalle von Toadwick',
      monsterAreas: ['Leuchtpilze', 'Sporenbruch', 'Myzelgrund'],
      spawn: { x: 15, y: 21, dir: 'up' },
      fountain: [10, 6], sign: [14, 11],
      lamps: [[9, 5], [17, 5], [9, 12], [17, 12], [15, 4], [9, 14], [21, 14], [12, 19], [22, 19], [19, 24], [28, 24], [32, 14]],
      spots: { healer: [13, 6], merchant: [16, 9], quest1: [7, 9], lore1: [25, 12], lore2: [18, 13],
        trainer1: [8, 4], trainer2: [9, 18] }
    };
  }

  const Cities = {
    nebelhain: ravenshollow(),   // Save-Kennung bleibt, Anzeigename: Ravenshollow
    kiefernklamm: pinecliff(),
    moorfurt: mireford(),
    graugrat: greyfell(),
    blackwater: blackwater(),
    thornbury: thornbury(),
    ashford: ashford(),
    toadwick: toadwick()
  };
  NB.Cities = Cities;
})();
