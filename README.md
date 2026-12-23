# Geheimnis von Lockley

Düsteres Pixel-Monster-Rollenspiel in der viktorianischen Grafschaft Lockley (8 Städte, 8 Routen, Schloss Duskcrown, Kämpfe, Musik, Spielstände).

Aktuelle Version: **v0.7.0 Beta** (Vorabversion / pre-release).

Das Spiel liegt im Ordner `Geheimniss von Lockley/`. Die Verpackung für Windows, Android und iPhone (PWA) liegt im Hauptordner.

## Neu in Version 0.7.0 Beta

- **Animationen der beiden Starter-Drachen:** Starter Drache und Starter Drache 2. Entwicklung haben jetzt Ruhe (9 Bilder, animiert), Laufen in vier Richtungen, normalen Angriff, Spezialangriff (physisch), Spezialangriff (magisch), Treffer, Besiegt und eine Evolutionsanimation. Im Kampf zeigt der eigene Drache die Rückansicht (Norden), der Gegner die Vorderseite (Süden).
- **Animierte Evolutionsstufen:** Sturmdrache, Gewitterdrache, Knochendrache, Todesdrache und Auroradrache haben Ruhe-, Angriffs-, Treffer- und Besiegt-Animation (Vorderseite; im Kampf für beide Seiten genutzt) statt eines starren Bildes.
- **Evolutions-Übergang:** Bei der Evolution im Menü läuft ein kurzer Übergang mit Sound: Die alte Form spielt ihre Evolutionsanimation in goldenem Licht, danach erscheint die neue Form. Evolutionsbaum und aktuelle Zeile animieren ihre Ruhebilder, ebenso die Starterwahl.
- **Begleitdrache auf der Weltkarte:** Der Starter Drache läuft als Begleiter hinter dem Helden her (Laufanimation in alle vier Richtungen, im Stand Seitenansicht).
- **Rufe und Kampf-Sounds:** 41 neue freie Sounds (CC0, Freesound) für die Rufe beider Starter-Drachen und der fünf Evolutionsstufen sowie für Angriff (Klaue, Biss, Feuer), Spezialangriff magisch, Treffer, Besiegt und Evolution. Alle stehen mit Titel, Autor, Freesound-ID und Lizenz in `Geheimniss von Lockley/assets/audio/music/CREDITS.txt`.

## Neu in Version 0.6.0 Beta

- **Starterwahl:** Nach der Charakterwahl wählst du deinen Starter. In der Mitte steht der Starter Drache, links und rechts sind zwei Platzhalter („Kommt später“).
- **Neues Kampfsystem:** Jeder Kämpfer hat zusätzlich Mana (steigt mit dem Level) sowie Magischen Angriff und Magische Abwehr. Der Normale Angriff ist kostenlos und macht physischen Schaden; Spezialangriffe kosten Mana und machen physischen oder magischen Schaden. Gegner nutzen dasselbe System.
- **Ein Begleiter statt Team:** Monster kaufen und das Team sind entfernt. Händler verkaufen nur Items und Manaflaschen. Dein Starter ist dein einziges Monster.
- **Evolution:** Neuer Menü-Tab „Evolution“ mit Digimon-artigem Baum: Starter links, vier Zweige mit je drei Stufen (frei ab Level 10, 20 und 30). Eine Stufe wird erst nach Klick und „Evolution“ sichtbar; mit der ersten Evolution ist der Zweig fest gewählt.
- **Spielstände:** Starter, Evolutionsweg und Stufe werden gespeichert. Alte Spielstände bleiben nutzbar: Das bisherige Leittier wird durch den Starter Drachen mit demselben Level ersetzt.

## Wo finde ich was?

| Was | Ort |
| --- | --- |
| Spiel (Browser / lokaler Server) | `Geheimniss von Lockley/index.html`, Start mit `npm start` → <http://127.0.0.1:3000> |
| Windows-App (portable .exe) | baut der Release-Workflow → Datei am GitHub Release `v0.7.0` (lokal: `npm run dist:win` → `release/windows/Geheimnis-von-Lockley-0.7.0-win-portable.exe`, nicht im Git) |
| Android-App (APK) | baut GitHub Actions bei jedem neuen Release oder Tag → Datei am GitHub Release `v0.7.0` (als Vorabversion markiert) |
| iPhone / Web-App (PWA) | Manifest + Service Worker im Spielordner, siehe unten |
| Version | steht in `package.json` (`version` und `versionLabel`) und wird im Titelbildschirm und im Spielmenü angezeigt, z. B. `Version v0.7.0 Beta` |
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

- Bauen lassen: GitHub Actions (siehe [RELEASE_ANLEITUNG.md](RELEASE_ANLEITUNG.md)). Ergebnis: `Geheimnis-von-Lockley-0.7.0-android.apk` am Release `v0.7.0` (als Vorabversion markiert).
- Der Workflow nutzt das Android-SDK, das auf den GitHub-Runnern schon installiert ist (`ANDROID_HOME`), akzeptiert die Lizenzen und installiert nur fehlende Pakete. Gebaut wird mit Java 21 (Temurin) und `gradlew assembleDebug`.
- Lokal mit Android Studio / Android SDK: `npm run android:sync`, dann `cd android && ./gradlew assembleDebug`
- Auf dem Handy: APK antippen, Installation aus unbekannten Quellen erlauben. Es ist eine Debug-APK (nicht im Play Store, ohne Play-Signatur).

## iPhone und Android als Web-App (PWA)

Für das iPhone gibt es keine App-Datei: Eine iOS-App braucht einen Mac mit Xcode und ein Apple-Entwicklerkonto. Stattdessen ist das Spiel als PWA vorbereitet (`manifest.webmanifest`, `sw.js`, Icons in `icons/`): Über eine HTTPS-Adresse geöffnet, lässt es sich auf dem Startbildschirm ablegen und läuft danach offline.

- Service Worker registriert sich nur im Browser (http/https), nicht in der Windows- oder Android-App.
- Offline: Beim ersten Besuch werden alle Dateien (ca. 97 MB inklusive Musik) in den Cache geladen. Danach startet das Spiel auch ohne Internet.
- **Wichtig:** Das Repository ist privat. GitHub Pages ist bei privaten Repos nur mit kostenpflichtigem GitHub Pro/Team verfügbar. Kostenlose Wege: Repository öffentlich machen (dann geht GitHub Pages) oder Cloudflare Pages / Netlify mit dem privaten Repo verbinden. Beides liefert eine HTTPS-Adresse. Details in [RELEASE_ANLEITUNG.md](RELEASE_ANLEITUNG.md).

## Schnellstart für Entwickler

```bash
npm install          # einmalig (Node 20 oder neuer)
npm start            # Spiel im Browser auf http://127.0.0.1:3000
npm run build:web    # Version + dist-web/ + sw.js erzeugen
npm run test:electron
npm run dist:win     # Windows-exe nach release/windows/
```

## Neues Release hochladen (Kurzfassung)

1. Version in `package.json` ändern (z. B. `"version": "0.5.1"`). Für eine Beta `"versionLabel": "Beta"` setzen; für eine fertige Version die Zeile entfernen.
2. `npm run build:web` ausführen (aktualisiert `js/version.js`, `sw.js` und Android-`versionName`/`versionCode`).
3. Alles committen und auf `main` pushen.
4. Auf GitHub → **Releases** → **Draft a new release**: neuen Tag eintippen (z. B. `v0.5.1`, passend zu `version`), **Set as a pre-release** anhaken und **Publish release** klicken.
5. Der Build startet automatisch. GitHub Actions baut `.exe` und `.apk` und hängt beide an dieses Release an. Kein manueller Actions-Start und kein Tag-Push nötig.

Alternativ geht weiterhin der Tag-Push (`git tag v0.5.1` und `git push origin v0.5.1`); dann legt der Workflow das Release selbst als Vorabversion an. Mit **Actions → Release bauen → Run workflow** und Tag-Feld (z. B. `v0.7.0`) lassen sich `.exe` und `.apk` auch nachträglich an ein vorhandenes Release hängen (Tag-Feld leer = nur bauen).

Ausführlich und mit Klick-Anleitung für GitHub Desktop/Website: [RELEASE_ANLEITUNG.md](RELEASE_ANLEITUNG.md).
