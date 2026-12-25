# Geheimnis von Lockley

Rundenbasiertes Pixel-Rollenspiel für den Browser: Erkunde die Grafschaft Lockley, stelle dein Monsterteam zusammen und stelle dich Tiamat.

## Starten

Windows: `Spiel-starten.bat` doppelklicken. Die Datei startet den Server auf <http://localhost:3000> und öffnet die Adresse im Browser. Das Serverfenster bleibt offen; zum Beenden das Fenster schließen.

`Spiel-starten.bat` nimmt Node.js, wenn es installiert ist. Ohne Node.js nimmt sie Bun, falls vorhanden (z. B. aus Freebuff Desktop). Ist keins von beiden installiert, zeigt sie einen Hinweis.

Alternativ:

```bash
npm start        # startet server.js auf http://localhost:3000
```

Oder `index.html` über einen beliebigen statischen Webserver ausliefern.

## Fürs Hosting bauen

```bash
rm -rf dist/public && mkdir -p dist/public && cp -r index.html js styles assets dist/public/
```

Danach wird `dist/public/` ausgeliefert (siehe `deploy.json`). Der Ordner `dist/` wird nicht versioniert.

## Ordnerstruktur

```text
.
├── index.html              Startseite: Bildschirme, Menüs, Einbindung von CSS und Skripten
├── js/                     gesamter Spielcode
│   ├── game.js             Einstieg: Spielsteuerung, Dialoge, Geschichten, Menü, Speichern, Musik
│   ├── data.js             Spielwerte: Typen, Attacken, Monster, Items, Quests, NPCs, Gebiete
│   ├── art.js              Pixel-Grafiken: Monster-Sprites, Figuren, Gegenstände, Kacheln, Hintergründe
│   ├── world.js            Welt: Städte, Routen, Schloss Duskcrown; Begegnungen im hohen Gras
│   ├── realm.js            Zusätzliche Biome, Schloss-Kacheln, Objekte, Wahrzeichen, Kampfhintergründe
│   ├── cities.js           Die vier großen Stadtkarten (34×26 Kacheln)
│   ├── castle.js           Die vier Etagen von Schloss Duskcrown
│   ├── night.js            Nachtwelt: Farben, viktorianische Bauten, Gaslaternen, Licht
│   ├── townsfolk.js        Figuren der Stadtbevölkerung (Aussehen und Laufbilder)
│   ├── battle.js           Kampfsystem, Runden, Mana
│   └── cries.js            Monsterschreie (Web Audio)
├── styles/
│   └── main.css            gesamtes Aussehen des Spiels
├── assets/
│   ├── images/
│   │   ├── monsters/       Monster-Sprites, je Art ein Ordner (z. B. eule/, tiamat/)
│   │   ├── characters/     Spielfiguren (male/, female/)
│   │   └── items/          Gegenstandsbilder (Manaflaschen, Heiltränke)
│   ├── audio/
│   │   ├── music/          Musikstücke (WAV)
│   │   └── cries/          Tier- und Monsteraufnahmen für die Schreie, dazu CREDITS.txt
│   └── fonts/              Schriftarten (Spectral, SIL Open Font License; Lizenz in fonts/spectral/OFL.txt)
├── server.js               lokaler Webserver für die Entwicklung
├── Spiel-starten.bat       Windows: startet den Server und öffnet http://localhost:3000 im Browser
├── package.json            npm-Skripte (npm start)
├── deploy.json             Hosting-Konfiguration
├── site-id.txt             Kennung der Hosting-Seite
├── dist/                   gebaute Fassung fürs Hosting (nicht bearbeiten, nicht versioniert)
├── .gitignore
└── README.md
```

## Hinweise

- Monster, Figuren und Gegenstände werden über `js/art.js` geladen. Die Dateinamen und Unterordner in `assets/images/` nicht umbenennen.
- Die Schriften stehen in `styles/main.css` und werden relativ zu dieser Datei eingebunden (`../assets/fonts/...`).
- Musik- und Schrei-Pfade stehen in `js/game.js` und `js/cries.js`.
- Es gibt keine losen JSON-Spieldateien; alle Werte liegen in `js/data.js`.
- Nicht zum Spiel gehören `.cloud-attachments/` (Freebuff-Anhänge) und `dist/` (Build-Ausgabe).
