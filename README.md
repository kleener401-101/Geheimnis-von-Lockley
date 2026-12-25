# Geheimnis von Lockley

Düsteres Pixel-Monster-Rollenspiel in der viktorianischen Grafschaft Lockley (8 Städte, 8 Routen, Schloss Duskcrown, Kämpfe, Musik, Spielstände).

Aktuelle Version: **v0.21.0 Beta** (Vorabversion / pre-release).

**Startseite (PWA) für iPhone und Android:** <https://kleener401-101.github.io/Geheimnis-von-Lockley/> – das Spiel selbst liegt einen Klick tiefer unter <https://kleener401-101.github.io/Geheimnis-von-Lockley/spiel/>. Beides wird bei jedem Push auf `main` automatisch über GitHub Pages gebaut und aktualisiert.

Das Spiel liegt im Ordner `Geheimniss von Lockley/`. Die Verpackung für Windows, Android und iPhone (PWA) liegt im Hauptordner.

## Neu in Version 0.8.0 Beta

- **Rote Drachenlinie neu aufgebaut (Glut-Weg):** Die vier Stufen kommen jetzt als vollständige PixelLab-Charaktere aus dem Character Tool – mit 8 Richtungen und allen Animationen: Ruhe, Laufen in vier Richtungen, normaler Angriff, Spezialangriff physisch, Spezialangriff magisch, Treffer, Besiegt, Evolution und passenden Sounds. Alle Sprites sind transparent, vollständig im Bild und je Ansicht einheitlich zugeschnitten.
  - Stufe 0: **Glutwelpe** (Starter)
  - Stufe 1: **Brandschwinge** (ab Level 10)
  - Stufe 2: **Schlackenfürst** (ab Level 20)
  - Stufe 3: **Weltenreißer** (ab Level 30)
- **Kampf:** Der eigene Drache zeigt die Rückansicht (Norden), der Gegner die Vorderseite (Süden) – auf allen Stufen mit allen Animationen. Die Bosse Tiamat und Rotdrache Erzunterweltler behalten ihre Namen; im Glut-Weg heißen ihre Arten Weltenreißer und Schlackenfürst.
- **Nur noch ein Evolutionsweg:** Die drei anderen Wege (Nordlicht, Knochen, Sturm) und die fünf neu erzeugten Drachen Sturmdrache, Gewitterdrache, Knochendrache, Todesdrache und Auroradrache sind entfernt (Bilder, Sounds, Verweise). Die drei Wege stehen im Evolutionsbaum nur noch als Platzhalter „Coming soon“ und sind nicht wählbar.
- **Kein Begleitdrache auf der Weltkarte:** Der Drache läuft nicht mehr hinter dem Helden her. Er bleibt der Begleiter in Kämpfen und im Menü.
- **Evolutions-Übergang:** Bei der Evolution im Menü läuft ein kurzer Übergang mit Sound: Die alte Form spielt ihre Evolutionsanimation in goldenem Licht, danach erscheint die neue Form. Evolutionsbaum und aktuelle Zeile animieren ihre Ruhebilder, ebenso die Starterwahl.
- **Spielstände:** Alte Spielstände mit Arten gestrichener Evolutionswege werden als Glutwelpe (gleiches Level, Weg zurückgesetzt) weitergeführt.
- **Sounds:** Rufe und Aktionsklänge für alle vier Stufen der roten Linie (31 Sounds, CC0/Freesound); die nicht mehr benutzten Sounds der gestrichenen Drachen sind gelöscht. Alle stehen mit Titel, Autor, Freesound-ID und Lizenz in `Geheimniss von Lockley/assets/audio/music/CREDITS.txt`.

## Neu in Version 0.6.0 Beta

- **Starterwahl:** Nach der Charakterwahl wählst du deinen Starter. In der Mitte steht der Glutwelpe, links und rechts sind zwei Platzhalter („Kommt später“).
- **Neues Kampfsystem:** Jeder Kämpfer hat zusätzlich Mana (steigt mit dem Level) sowie Magischen Angriff und Magische Abwehr. Der Normale Angriff ist kostenlos und macht physischen Schaden; Spezialangriffe kosten Mana und machen physischen oder magischen Schaden. Gegner nutzen dasselbe System.
- **Ein Begleiter statt Team:** Monster kaufen und das Team sind entfernt. Händler verkaufen nur Items und Manaflaschen. Dein Starter ist dein einziges Monster.
- **Evolution:** Neuer Menü-Tab „Evolution“ mit Digimon-artigem Baum: Starter links, Zweige mit je drei Stufen (frei ab Level 10, 20 und 30). Eine Stufe wird erst nach Klick und „Evolution“ sichtbar. Seit 0.8.0 ist nur noch der Glut-Weg spielbar, die drei anderen Wege sind Platzhalter („Coming soon“).
- **Spielstände:** Starter, Evolutionsweg und Stufe werden gespeichert. Alte Spielstände bleiben nutzbar: Das bisherige Leittier wird durch den Glutwelpen mit demselben Level ersetzt.

## Wo finde ich was?

| Was | Ort |
| --- | --- |
| Startseite (GitHub Pages) | `landing/index.html` (wird von `npm run build:web` in die Wurzel von `dist-web/` kopiert) → <https://kleener401-101.github.io/Geheimnis-von-Lockley/> |
| Spiel (GitHub Pages) | `dist-web/spiel/` → <https://kleener401-101.github.io/Geheimnis-von-Lockley/spiel/> |
| Spiel (Browser / lokaler Server) | `Geheimniss von Lockley/index.html`, Start mit `npm start` → <http://127.0.0.1:3000> |
| Windows-App (portable .exe) | baut der Release-Workflow → Datei am GitHub Release `v0.8.0` (lokal: `npm run dist:win` → `release/windows/Geheimnis-von-Lockley-0.8.0-win-portable.exe`, nicht im Git) |
| Android-App (APK) | baut GitHub Actions bei jedem neuen Release oder Tag → Datei am GitHub Release `v0.8.0` (als Vorabversion markiert) |
| iPhone / Web-App (PWA) | Startseite: <https://kleener401-101.github.io/Geheimnis-von-Lockley/>, Spiel: <https://kleener401-101.github.io/Geheimnis-von-Lockley/spiel/> (GitHub Pages, Workflow `.github/workflows/pages.yml`), siehe unten |
| Version | steht in `package.json` (`version` und `versionLabel`) und wird im Titelbildschirm und im Spielmenü angezeigt, z. B. `Version v0.19.0 Beta` |
| Anleitung für neue Versionen | [RELEASE_ANLEITUNG.md](RELEASE_ANLEITUNG.md) |

Die Quellordner `Musik/`, `Charaktere/`, `Monster designs/`, `Designs/` werden nicht ins Spiel gepackt und bleiben unverändert.

## Spielstände und Einstellungen

Das Spiel speichert Spielstand (`nebelband.save.v1`) und Musik-Lautstärke/Stumm (`nebelband.music.v1`) lokal im Gerät (localStorage). Das gilt im Browser, in der Windows-App und in der Android-App. Jede App-Art hat ihren eigenen Speicherort.

## Windows-App

Die App startet komplett offline: Alle Spieldateien (inklusive Musik) stecken in der Datei. Doppelklick auf die `.exe`, fertig – keine Installation, kein Server, kein Internet.

- Elektron-Hauptprozess: `electron/main.cjs` (lädt die gebaute Web-Fassung `dist-web/` über das eigene Protokoll `lockley://app/`)
- Bauen: `npm run dist:win`
- Test ohne Fenster: `npm run test:electron`
- Die portable `.exe` ist nicht signiert; Windows SmartScreen kann beim ersten Start nachfragen („Weitere Informationen“ → „Trotzdem ausführen“).

## Android-App

Die App ist eine Capacitor-Hülle (Projekt in `android/`), die die gebaute Web-Fassung `dist-web/` mit allen Spieldateien und Musikdateien enthält und ohne Internet läuft. Der Workflow prüft nach dem Bau, dass die Dateien in der APK stecken.

- Bauen lassen: GitHub Actions (siehe [RELEASE_ANLEITUNG.md](RELEASE_ANLEITUNG.md)). Ergebnis: `Geheimnis-von-Lockley-0.8.0-android.apk` am Release `v0.8.0` (als Vorabversion markiert).
- Der Workflow nutzt das Android-SDK, das auf den GitHub-Runnern schon installiert ist (`ANDROID_HOME`), akzeptiert die Lizenzen und installiert nur fehlende Pakete. Gebaut wird mit Java 21 (Temurin) und `gradlew assembleDebug`.
- Lokal mit Android Studio / Android SDK: `npm run android:sync`, dann `cd android && ./gradlew assembleDebug`
- Auf dem Handy: APK antippen, Installation aus unbekannten Quellen erlauben. Es ist eine Debug-APK (nicht im Play Store, ohne Play-Signatur).

## iPhone und Android als Web-App (PWA)

Für das iPhone gibt es keine App-Datei: Eine iOS-App braucht einen Mac mit Xcode und ein Apple-Entwicklerkonto. Stattdessen ist das Spiel als PWA vorbereitet (`manifest.webmanifest`, `sw.js`, Icons in `icons/`): Über eine HTTPS-Adresse geöffnet, lässt es sich auf dem Startbildschirm ablegen und läuft danach offline.

- **Seiten-Adresse:** <https://kleener401-101.github.io/Geheimnis-von-Lockley/> (Startseite) und <https://kleener401-101.github.io/Geheimnis-von-Lockley/spiel/> (Spiel). GitHub Pages, Repository ist öffentlich. Der Workflow `.github/workflows/pages.yml` baut bei jedem Push auf `main` mit `npm ci` und `npm run build:web` den Ordner `dist-web/` und veröffentlicht ihn. `npm run build:web` legt die Startseite aus `landing/` in die Wurzel von `dist-web/` und das gebaute Spiel (bisheriger Inhalt) nach `dist-web/spiel/`. Jede neue Beta erscheint damit automatisch auf der Seite; der Release-Workflow für `.exe` und `.apk` bleibt unabhängig davon.
- **Windows- und Android-App:** `npm run dist:win`, `npm run android:sync` und `npm run test:electron` rufen `node scripts/build-web.mjs --app` auf. Dabei liegt das Spiel direkt in der Wurzel von `dist-web/` (ohne Startseite), weil die Apps das Spiel selbst sind.
- **Unterpfad:** Die Seite liegt unter `/Geheimnis-von-Lockley/`, das Spiel unter `/Geheimnis-von-Lockley/spiel/`. Deshalb sind alle Pfade in Startseite und Spiel relativ (HTML, CSS, JS, Bilder, Musik, Manifest, Service Worker). Nichts mit `/...` am Anfang ergänzen. Die Startseite hat einen eigenen Service Worker mit Cache-Präfix `lockley-start-`; das Spiel behält seinen Service Worker mit Scope `./spiel/` und Cache-Präfix `lockley-v`.
- **Service Worker** registriert sich nur im Browser (http/https), nicht in der Windows- oder Android-App. Beim ersten Besuch lädt er zuerst den kleinen Kern (HTML, JS, CSS, Icons, Manifest) und danach die großen Dateien (Bilder, Musik, Schriften, zusammen ca. 97 MB) gedrosselt im Hintergrund. So bricht eine Drosselung durch GitHub Pages die Installation nicht ab. Danach startet das Spiel auch ohne Internet; beim Versionswechsel bleibt der alte Cache als Rückfall erhalten, bis der neue vollständig ist.
- **Auf dem iPhone:** In Safari die Adresse öffnen → Teilen-Symbol → **Zum Home-Bildschirm** → **Hinzufügen**. Das Manifest hat `display: standalone` und `orientation: any`, also volle Höhe in Hoch- und Querformat.

## Schnellstart für Entwickler

```bash
npm install          # einmalig (Node 20 oder neuer)
npm start            # Spiel im Browser auf http://127.0.0.1:3000
npm run build:web    # Version + dist-web/ (Startseite + spiel/) + sw.js erzeugen
npm run test:electron
npm run dist:win     # Windows-exe nach release/windows/
```

## Neues Release hochladen (Kurzfassung)

1. Version in `package.json` ändern (z. B. `"version": "0.5.1"`). Für eine Beta `"versionLabel": "Beta"` setzen; für eine fertige Version die Zeile entfernen.
2. `npm run build:web` ausführen (aktualisiert `js/version.js`, `sw.js` und Android-`versionName`/`versionCode`).
3. Alles committen und auf `main` pushen. Der Push aktualisiert automatisch die Web-App auf GitHub Pages (<https://kleener401-101.github.io/Geheimnis-von-Lockley/>).
4. Auf GitHub → **Releases** → **Draft a new release**: neuen Tag eintippen (z. B. `v0.5.1`, passend zu `version`), **Set as a pre-release** anhaken und **Publish release** klicken.
5. Der Build startet automatisch. GitHub Actions baut `.exe` und `.apk` und hängt beide an dieses Release an. Kein manueller Actions-Start und kein Tag-Push nötig.

Alternativ geht weiterhin der Tag-Push (`git tag v0.5.1` und `git push origin v0.5.1`); dann legt der Workflow das Release selbst als Vorabversion an. Mit **Actions → Release bauen → Run workflow** und Tag-Feld (z. B. `v0.8.0`) lassen sich `.exe` und `.apk` auch nachträglich an ein vorhandenes Release hängen (Tag-Feld leer = nur bauen).

Ausführlich und mit Klick-Anleitung für GitHub Desktop/Website: [RELEASE_ANLEITUNG.md](RELEASE_ANLEITUNG.md).
