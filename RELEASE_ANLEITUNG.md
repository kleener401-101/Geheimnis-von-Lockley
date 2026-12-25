# Release-Anleitung: neue Version bauen und hochladen

Diese Anleitung beschreibt, wie eine neue Version von „Geheimnis von Lockley“ entsteht und wie die fertigen Dateien (Windows-EXE und Android-APK) automatisch an ein GitHub Release gehängt werden. Aktuell: **Beta 0.21.0**, Tag `v0.21.0`, Release als Vorabversion (pre-release). Die Startseite (PWA) liegt unter <https://kleener401-101.github.io/Geheimnis-von-Lockley/>, das Spiel unter <https://kleener401-101.github.io/Geheimnis-von-Lockley/spiel/>.

## Kurzer Ablauf: Buffy (Freebuff) macht das Release

Wenn du zu Buffy sagst „Version 0.5.1 ist fertig“ (oder eine andere neue Version), erledigt Buffy alles im Terminal:

1. Version in `package.json` erhöhen (z. B. `"version": "0.5.1"`, bei einer Beta mit `"versionLabel": "Beta"`).
2. `npm run build:web` ausführen (schreibt Version, `sw.js`, `dist-web/` und Android-`versionName`/`versionCode`).
3. Tests ausführen (`check-version.mjs`, YAML-Prüfung des Workflows, Electron-Rauchtest).
4. Auf `main` committen.
5. Tag setzen (`git tag v0.5.1`) und `main` sowie den Tag pushen (`git push origin main` und `git push origin v0.5.1`).
6. Der GitHub-Workflow startet automatisch, baut EXE und APK und legt das Release `v0.5.1` als Vorabversion (pre-release) an.

Dann ist kein Klick im Browser mehr nötig. Voraussetzung ist nur, dass die GitHub-Anmeldung für den Git Credential Manager einmalig eingerichtet ist (siehe „Hinweis Git-Anmeldung“ unten). Die Anmeldung von GitHub Desktop wird dafür nicht automatisch genutzt, weil GitHub Desktop eigene Zugangsdaten speichert.

## Was passiert automatisch?

Im Repo liegt der Workflow `.github/workflows/release.yml`. Er startet auf drei Wegen:

- **Neues Release im Browser veröffentlichen** (`release: published`, auch für Vorabversionen): Das ist der normale Weg. Der Build startet von selbst und hängt EXE und APK an das vorhandene Release an.
- **Tag pushen** (`push` auf ein Tag wie `v0.8.0`): Der Workflow legt das Release selbst als Vorabversion an und hängt EXE und APK an.
- **Manuell** unter **Actions → Release bauen → Run workflow**: Mit Tag-Feld (z. B. `v0.8.0`) werden EXE und APK an das vorhandene Release gehängt. Ohne Tag-Feld wird nur gebaut (EXE und APK landen als Artifact beim Workflow-Lauf, nicht am Release).

Dabei passiert Folgendes:

1. **Windows-App (.exe):** installiert die Abhängigkeiten, prüft Version und Tag, startet den Electron-Rauchtest (ohne Fenster) und baut die portable EXE.
2. **Android-App (APK):** nutzt das Android-SDK, das auf den GitHub-Runnern schon installiert ist (`ANDROID_HOME`), akzeptiert die Lizenzen mit `sdkmanager --licenses` und installiert nur fehlende Pakete (`platform-tools`, `platforms;android-37.0`, `build-tools;37.0.0` und `36.0.0`). Dann baut es mit Java 21 (Temurin) die Web-Dateien, kopiert sie mit Capacitor nach `android/`, prüft, dass alle Spieldateien und die Musik enthalten sind, und baut mit `gradlew assembleDebug` die APK.
3. **Release:** Hängt beide Dateien an das GitHub Release zum Tag an und markiert es als Vorabversion (pre-release). Ein vorhandenes Release wird aktualisiert (Dateien mit gleichem Namen werden ersetzt), es entsteht kein zweites Release und kein Entwurf:
   - `Geheimnis-von-Lockley-0.8.0-win-portable.exe`
   - `Geheimnis-von-Lockley-0.8.0-android.apk`

Die APK enthält das ganze Spiel inklusive Musik und läuft ohne Internet.

Der Fortschritt steht auf GitHub im Reiter **Actions** unter „Release bauen“ (Dauer etwa 5–10 Minuten).

### Web-App auf GitHub Pages (automatisch bei jedem Push auf `main`)

Der Workflow `.github/workflows/pages.yml` startet bei jedem Push auf `main` (und manuell unter **Actions → Web-App auf GitHub Pages → Run workflow**). Er installiert die Abhängigkeiten (`npm ci`), baut `dist-web/` (`npm run build:web`), prüft die Version und veröffentlicht den Ordner über GitHub Pages. `npm run build:web` legt die Startseite aus `landing/` in die Wurzel von `dist-web/` und das Spiel nach `dist-web/spiel/`. Die Startseite liegt unter <https://kleener401-101.github.io/Geheimnis-von-Lockley/>, das Spiel unter <https://kleener401-101.github.io/Geheimnis-von-Lockley/spiel/>. In den Repository-Einstellungen steht **Settings → Pages → Build and deployment → Source** auf **GitHub Actions**. Der Release-Workflow für `.exe` und `.apk` bleibt davon unberührt; seine App-Builds nutzen `node scripts/build-web.mjs --app` und legen das Spiel direkt in die Wurzel von `dist-web/`. Wichtig: Alle Pfade in Startseite und Spiel müssen relativ bleiben (kein `/js/...`), weil die Seite unter einem Unterpfad liegt.

## Neue Version veröffentlichen – Schritt für Schritt

### 1. Version anpassen

In der Datei `package.json` (Hauptordner, nicht der Spielordner) ganz oben `version` und bei Bedarf `versionLabel` ändern. Für die Beta 0.8:

```json
"version": "0.8.0",
"versionLabel": "Beta",
```

- `version` bestimmt den Tag (`v` + Version, also `v0.8.0`), die Dateinamen und den Android-`versionName`/`versionCode`. Der Workflow bricht ab, wenn Tag und Version nicht passen.
- `versionLabel: "Beta"` sorgt für die Anzeige `Version v0.8.0 Beta` im Titelbildschirm und im Spielmenü. Für eine fertige Version die Zeile entfernen (dann steht dort `Version v0.8.0`).

### 2. Spieldateien aktualisieren

Im Hauptordner ausführen:

```bash
npm run build:web
```

Das schreibt die Version in `Geheimniss von Lockley/js/version.js` (Anzeige im Titelbildschirm und im Spielmenü), erzeugt `sw.js` (PWA-Cache mit neuer Versionsnummer) neu, baut `dist-web/` und schreibt `versionName`/`versionCode` in `android/app/build.gradle`. Die geänderten Dateien werden mit committet.

### 3. Committen und auf `main` pushen

- **Mit GitHub Desktop:** Änderungen prüfen, Commit-Nachricht schreiben (z. B. `Version 0.5.1 Beta`), „Commit to main“ und danach „Push origin“.
- **Mit dem Terminal:**

```bash
git add -A
git commit -m "Version 0.5.1 Beta"
git push origin main
```

### 4. Release auf GitHub anlegen und veröffentlichen (startet den Build)

1. Repository auf GitHub öffnen → **Releases** → **Draft a new release**.
2. Bei **Choose a tag** den neuen Tag eintippen, z. B. `v0.5.1` (muss `v` + Version aus `package.json` sein) → **Create new tag: v0.5.1 on publish** (bei einem schon vorhandenen Tag diesen auswählen).
3. Titel z. B. `Geheimnis von Lockley v0.5.1`, kurz beschreiben, was neu ist.
4. Das Häkchen **Set as a pre-release** („Als Vorabversion markieren“) setzen.
5. **Publish release** klicken.

Der Workflow startet jetzt automatisch. Nach wenigen Minuten hängen die EXE und die APK als Dateien („Assets“) an genau diesem Release. Unter **Actions** sieht man den Fortschritt; ein rotes Kreuz bedeutet, dass ein Schritt fehlgeschlagen ist (Log dort anklicken).

**Alternative 1 – Tag-Push (wie früher):**

```bash
git tag v0.5.1
git push origin v0.5.1
```

Dann legt der Workflow das Release `v0.5.1` selbst als Vorabversion an und hängt EXE und APK an.

**Alternative 2 – Release war schon da, Build lief aber nicht** (z. B. weil das Release vor dieser Workflow-Version angelegt wurde):

1. Repository → **Actions** → links **Release bauen** anklicken → **Run workflow**.
2. Beim Feld **Tag** den vorhandenen Tag eintragen, z. B. `v0.8.0` (der Tag muss auf GitHub existieren).
3. **Run workflow** klicken. Der Build hängt EXE und APK an das vorhandene Release an.

Oder das Release auf GitHub löschen (der Tag bleibt dabei erhalten) und mit demselben Tag neu anlegen und veröffentlichen; dann startet der Workflow wieder automatisch.

### 5. Testen

- **Windows:** EXE herunterladen und doppelklicken. Im Titelbildschirm unten muss die Version stehen (z. B. `Version v0.8.0 Beta`).
- **Android:** APK herunterladen, aufs Handy kopieren, antippen, Installation aus unbekannten Quellen erlauben. Die App zeigt dieselbe Version im Titelbildschirm und im Menü (unten links) und läuft im Flugmodus (ohne Internet).

## Voraussetzungen auf dem PC

- **Für das Hochladen:** nur Git bzw. GitHub Desktop mit Anmeldung. Für das Anlegen des Releases reicht der Browser.
- **Für lokales Bauen:** Node.js 20 oder neuer (`npm install` einmalig). Android-APK lokal bauen braucht zusätzlich Android Studio (Android SDK 37, Build-Tools 36/37) und Java 21; ohne das übernimmt GitHub Actions den APK-Bau.
- **Hinweis Git-Anmeldung:** Das Terminal-Git nutzt den Windows-Anmeldespeicher über den Git Credential Manager (GCM). Ist dort kein GitHub-Konto hinterlegt, schlägt `git push` mit „could not read Username“ fehl. Einmalig einrichten: `git-credential-manager github login --browser` ausführen und die Anmeldung im Browser bestätigen (oder einmal `git push` ausführen und im Browser-Fenster bestätigen). Danach findet das Terminal die Zugangsdaten selbst und pusht ohne Nachfrage. Die Anmeldung von GitHub Desktop reicht dafür nicht, weil GitHub Desktop die Zugangsdaten unter einem eigenen Eintrag speichert.

## Lokal bauen und testen (optional)

```bash
npm install
npm start                 # Browser: http://127.0.0.1:3000
npm run test:electron     # Electron-Rauchtest ohne Fenster (Titel, Assets, Musik, Speicher, Version)
npm run electron:start    # Windows-App lokal im Fenster starten
npm run dist:win          # portable EXE → release/windows/
npm run android:sync      # dist-web/ → android/ (für Android Studio / gradlew)
```

`release/`, `dist-web/` und `node_modules/` sind nicht im Git (stehen in `.gitignore`).

## iPhone und Android als Web-App (PWA)

Eine echte iOS-App lässt sich ohne Mac (Xcode) und Apple-Entwicklerkonto nicht bauen und installieren. Das Spiel ist deshalb als PWA vorbereitet und läuft öffentlich über GitHub Pages:

- **Adressen:** <https://kleener401-101.github.io/Geheimnis-von-Lockley/> (Startseite) und <https://kleener401-101.github.io/Geheimnis-von-Lockley/spiel/> (Spiel); das Repository ist öffentlich, GitHub Pages ist als Quelle **GitHub Actions** eingestellt
- `landing/` – Startseite (HTML, CSS, JS, Schriften, Icons, Vorschaubilder, `manifest.webmanifest`, `sw.js`) mit eigenem Service Worker (Cache-Präfix `lockley-start-`, Scope `./`)
- `Geheimniss von Lockley/manifest.webmanifest` – Name, Farben, Icons, `display: standalone`, `orientation: any` (Hoch- und Querformat), `start_url` und `scope` relativ (`./`)
- `Geheimniss von Lockley/sw.js` – Service Worker des Spiels mit relativem Scope (im Build `dist-web/spiel/sw.js`, Cache-Präfix `lockley-v`); lädt zuerst den Kern (HTML, JS, CSS, Icons, Manifest) und danach die großen Dateien (Bilder, Musik) gedrosselt im Hintergrund in den Cache, damit das Spiel offline läuft
- `Geheimniss von Lockley/icons/` – App-Symbole (die Startseite nutzt dieselben Symbole unter `landing/icons/`)
- `.github/workflows/pages.yml` – baut `dist-web/` bei jedem Push auf `main` und veröffentlicht die Seite automatisch; jede neue Beta ist damit sofort online

### Installation auf dem Handy

1. <https://kleener401-101.github.io/Geheimnis-von-Lockley/> öffnen (auf dem iPhone in **Safari**).
2. **iPhone:** Teilen-Symbol → **Zum Home-Bildschirm** → **Hinzufügen**. **Android (Chrome):** Menü → **App installieren** bzw. **Zum Startbildschirm hinzufügen**.
3. Ab dann vom Startbildschirm starten. Nach dem ersten Laden im Hintergrund (Bilder und Musik, etwa 97 MB) funktioniert es auch im Flugmodus.

Hinweis: Der Service Worker registriert sich nur im Browser, nicht in der Windows- oder Android-App. Nach einem Update der Seite die App einmal schließen und neu öffnen (oder die Seite neu laden), dann erscheint die neue Version auch im Titelbildschirm.
