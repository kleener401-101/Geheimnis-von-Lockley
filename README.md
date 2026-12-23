# Geheimnis von Lockley

Düsteres Pixel-Monster-Rollenspiel in der viktorianischen Grafschaft Lockley (8 Städte, 8 Routen, Schloss Duskcrown, Kämpfe, Musik, Spielstände).

Das Spiel liegt im Ordner `Geheimniss von Lockley/`. Die Verpackung für Windows, Android und iPhone (PWA) liegt im Hauptordner.

## Wo finde ich was?

| Was | Ort |
| --- | --- |
| Spiel (Browser / lokaler Server) | `Geheimniss von Lockley/index.html`, Start mit `npm start` → <http://127.0.0.1:3000> |
| Windows-App (portable .exe) | `release/windows/Geheimnis-von-Lockley-<Version>-win-portable.exe` (lokal gebaut, nicht im Git) |
| Android-App (APK) | baut GitHub Actions bei jedem Tag → Datei am GitHub Release |
| iPhone / Web-App (PWA) | Manifest + Service Worker im Spielordner, siehe unten |
| Version | steht in `package.json` und wird im Titelbildschirm und im Spielmenü angezeigt |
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

Die App ist eine Capacitor-Hülle (Projekt in `android/`), die die gebaute Web-Fassung `dist-web/` mit allen Musikdateien enthält und ohne Internet läuft.

- Bauen lassen: GitHub Actions (siehe [RELEASE_ANLEITUNG.md](RELEASE_ANLEITUNG.md)). Ergebnis: `Geheimnis-von-Lockley-<Version>-android.apk` am Release.
- Lokal mit Android Studio / Android SDK: `npm run android:sync`, dann `cd android && ./gradlew assembleDebug`
- Auf dem Handy: APK antippen, Installation aus unbekannten Quellen erlauben. Es ist eine Debug-APK (nicht im Play Store, ohne Play-Signatur).

## iPhone und Android als Web-App (PWA)

Für das iPhone gibt es keine App-Datei: Eine iOS-App braucht einen Mac mit Xcode und ein Apple-Entwicklerkonto. Stattdessen ist das Spiel als PWA vorbereitet (`manifest.webmanifest`, `sw.js`, Icons in `icons/`): Über eine HTTPS-Adresse geöffnet, lässt es sich auf dem Startbildschirm ablegen und läuft danach offline.

- Service Worker registriert sich nur im Browser (http/https), nicht in der Windows- oder Android-App.
- Offline: Beim ersten Besuch werden alle Dateien (ca. 93 MB inklusive Musik) in den Cache geladen. Danach startet das Spiel auch ohne Internet.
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

1. Version in `package.json` erhöhen (z. B. `1.1.0`).
2. `npm run build:web` ausführen (aktualisiert `js/version.js` und `sw.js`).
3. Alles committen und auf `main` pushen.
4. Tag setzen und pushen: `git tag v1.1.0` und `git push origin v1.1.0`.
5. GitHub Actions baut `.exe` und `.apk` und hängt sie automatisch an das Release `v1.1.0`.

Ausführlich und mit Klick-Anleitung für GitHub Desktop/Website: [RELEASE_ANLEITUNG.md](RELEASE_ANLEITUNG.md).
