/* Geheimnis von Lockley – Schloss Duskcrown: vier Etagen (Eingangshalle, Ahnengalerie, Thronsaal, Dach).
   Jede Etage ist 34x26 Kacheln groß. Zeichen: W Wand, # Steinboden, , Teppich, U Treppe hinauf, D Treppe hinab, r Dachziegel, p Brüstung. */
(function () {
  'use strict';
  const NB = (window.NB = window.NB || {});
  const W = 34, H = 26;
  function base(ch) {
    const g = [];
    for (let y = 0; y < H; y++) { const row = []; for (let x = 0; x < W; x++) row.push(x === 0 || y === 0 || x === W - 1 || y === H - 1 ? 'W' : ch); g.push(row); }
    return g;
  }
  function rect(g, x, y, w, h, ch) { for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) { if (yy < 0 || xx < 0 || yy >= H || xx >= W) throw new Error('Schloss-Rechteck außerhalb: ' + [x, y, w, h]); g[yy][xx] = ch; } }
  function put(g, x, y, ch) { g[y][x] = ch; }
  function rows(g) { return g.map((r) => r.join('')); }

  /* ===== F1: Eingangshalle (unten Ausgang nach Greyfell, rechts oben die Treppe hinauf) ===== */
  function f1() {
    const g = base('W');
    rect(g, 4, 3, 26, 22, '#');          // große Halle
    rect(g, 14, 5, 4, 20, ',');          // Läufer vom Eingang nach Norden
    rect(g, 15, 24, 2, 1, ',');          // Läufer bis an die Tür
    rect(g, 14, 7, 15, 2, ',');          // Querlauf zum Treppenhaus
    rect(g, 15, 25, 2, 1, '#');          // Ausgang nach Greyfell (Kacheln 15,25 und 16,25)
    // Seitenschiffe und Kammern durch Wandblöcke
    rect(g, 5, 11, 4, 2, 'W'); rect(g, 25, 13, 4, 3, 'W'); rect(g, 8, 20, 3, 2, 'W'); rect(g, 20, 19, 3, 3, 'W');
    put(g, 28, 4, 'U');                  // Treppe in die Ahnengalerie
    // Säulen und Ecken frei räumen
    rect(g, 13, 22, 7, 3, '#');
    return rows(g);
  }

  /* ===== F2: Ahnengalerie (Treppe herab rechts unten, Treppe hinauf links oben) ===== */
  function f2() {
    const g = base('W');
    rect(g, 3, 3, 28, 21, '#');          // Galerie
    // Gemächerfluchten: zwei lange Wandblöcke, dazwischen Gänge
    rect(g, 11, 9, 12, 4, 'W'); rect(g, 11, 16, 12, 3, 'W');
    rect(g, 14, 10, 2, 8, ',');          // Mittelgang (nur wo Boden ist)
    rect(g, 14, 9, 2, 4, ','); rect(g, 14, 16, 2, 3, ',');
    rect(g, 26, 18, 4, 2, ','); rect(g, 4, 5, 4, 2, ',');
    rect(g, 4, 8, 28, 2, '#');           // Quergang
    put(g, 28, 20, 'D'); put(g, 5, 4, 'U');
    // Torbögen aus Wandresten
    rect(g, 9, 12, 2, 2, 'W'); rect(g, 23, 13, 2, 2, 'W');
    return rows(g);
  }

  /* ===== F3: Thronsaal (Treppe herab links unten, Treppe hinauf rechts oben) ===== */
  function f3() {
    const g = base('W');
    rect(g, 2, 3, 30, 21, '#');          // Thronsaal
    rect(g, 15, 6, 2, 16, ',');          // Läufer zum Thron
    rect(g, 14, 20, 4, 2, ',');
    // Säulenreihen
    for (const cx of [7, 10, 22, 25]) { rect(g, cx, 12, 2, 2, 'W'); rect(g, cx, 17, 2, 2, 'W'); }
    rect(g, 4, 6, 4, 3, 'W'); rect(g, 25, 7, 4, 3, 'W');   // Seitenkapellen-Wände
    put(g, 5, 20, 'D'); put(g, 27, 4, 'U');
    rect(g, 4, 19, 4, 3, '#'); rect(g, 25, 4, 4, 4, '#');
    return rows(g);
  }

  /* ===== Dach: offene Plattform mit Brüstung, Tiamat in der Mitte, Treppe herab rechts unten ===== */
  function roof() {
    const g = base('p');
    rect(g, 5, 4, 24, 18, 'r');          // begehbares Dach
    put(g, 27, 20, 'D');                 // Treppe hinab in den Thronsaal
    // Zinnen und Ecken aus Brüstung, kleine Dachgauben als Wandblöcke
    rect(g, 9, 15, 3, 2, 'p'); rect(g, 21, 14, 3, 2, 'p'); rect(g, 11, 8, 2, 2, 'p'); rect(g, 20, 8, 2, 2, 'p');
    rect(g, 13, 20, 6, 2, 'r');
    return rows(g);
  }

  NB.Castle = { schloss: f1(), schloss_1: f2(), schloss_2: f3(), schloss_dach: roof() };
})();
