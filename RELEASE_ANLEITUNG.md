# Release-Anleitung: neue Version bauen und hochladen

Diese Anleitung beschreibt, wie eine neue Version von „Geheimnis von Lockley“ entsteht und wie die fertigen Dateien (Windows-EXE und Android-APK) automatisch an ein GitHub Release gehängt werden.

## Was passiert automatisch?

Im Repo liegt der Workflow `.github/workflows/release.yml`. Sobald ein Tag wie `v1.0.0` gepusht wird (oder auf GitHub ein Release mit neuem Tag veröffentlicht wird), startet GitHub Actions:

1. **Windows-App (.exe):** installiert die Abhängigkeiten, prüft Version und Tag, startet den Electron-Rauchtest (ohne Fenster) und baut die portable EXE.
2. **Android-App (APK):** baut die Web-Dateien, kopiert sie mit Capacitor nach `android/` und baut mit Gradle die APK.
3. **Release:** Hängt beide Dateien an das GitHub Release `vX.Y.Z`:
   - `Geheimnis-von-Lockley-<Version>-win-portable.exe`
   - `Geheimnis-von-Lockley-<Version>-android.apk`

Der Fortschritt steht auf GitHub im Reiter **Actions** unter „Release bauen“ (Dauer etwa 5–10 Minuten).

## Neue Version veröffentlichen – Schritt für Schritt

### 1. Version anpassen

In der Datei `package.json` (Hauptordner, nicht der Spielordner) ganz oben `"version"` ändern, zum Beispiel:

```json
"version": "1.1.0"
```

Die Version muss zur Tag-Form passen: Version `1.1.0` → Tag `v1.1.0`. Der Workflow bricht sonst mit einer klaren Meldung ab.

### 2. Spieldateien aktualisieren

Im Hauptordner ausführen:

```bash
npm run build:web
```

Das schreibt die Version in `Geheimniss von Lockley/js/version.js` (Anzeige im Titelbildschirm und im Spielmenü), erzeugt `sw.js` (PWA-Cache mit neuer Versionsnummer) neu und baut `dist-web/`. Beide Dateien werden mit committet.

### 3. Committen und auf `main` pushen

- **Mit GitHub Desktop:** Änderungen prüfen, Commit-Nachricht schreiben (z. B. `Version 1.1.0`), „Commit to main“ und danach „Push origin“.
- **Mit dem Terminal:**

```bash
git add -A
git commit -m "Version 1.1.0"
git push origin main
```

### 4. Tag setzen und pushen (startet den Build)

**Weg A – im Terminal:**

```bash
git tag v1.1.0
git push origin v1.1.0
```

**Weg B – auf GitHub im Browser (ohne Terminal):**

1. Repository auf GitHub öffnen → **Releases** → **Draft a new release**.
2. Bei **Choose a tag** den neuen Tag eintippen: `v1.1.0` → **Create new tag: v1.1.0 on publish**.
3. Titel z. B. `Geheimnis von Lockley v1.1.0`, kurz beschreiben, was neu ist.
4. **Publish release** klicken.

Damit ist der Tag erstellt und der Workflow startet. Nach wenigen Minuten hängen die EXE und die APK als Dateien („Assets“) am Release. Unter **Actions** sieht man den Fortschritt; ein rotes Kreuz bedeutet, dass ein Schritt fehlgeschlagen ist (Log dort anklicken).

### 5. Testen

- **Windows:** EXE herunterladen und doppelklicken. Im Titelbildschirm unten muss die neue Version stehen (z. B. `Version v1.1.0`).
- **Android:** APK herunterladen, aufs Handy kopieren, antippen, Installation aus unbekannten Quellen erlauben. Die App zeigt dieselbe Version im Titelbildschirm und im Menü (unten links).

## Voraussetzungen auf dem PC

- **Für das Hochladen:** nur Git bzw. GitHub Desktop mit Anmeldung. Für Weg B reicht der Browser.
- **Für lokales Bauen:** Node.js 20 oder neuer (`npm install` einmalig). Android-APK lokal bauen braucht zusätzlich Android Studio (Android SDK) und Java 21; ohne das übernimmt GitHub Actions den APK-Bau.
- **Hinweis Git-Anmeldung:** Das Terminal-Git nutzt den Windows-Anmeldespeicher (Git Credential Manager). Ist dort kein GitHub-Konto hinterlegt, schlägt `git push` mit „could not read Username“ fehl. Dann entweder einmal `git push` im Terminal ausführen und im Browser-Fenster anmelden, oder GitHub Desktop zum Pushen nutzen (der Tag kann trotzdem per Terminal oder über Weg B gesetzt werden).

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

Eine echte iOS-App lässt sich ohne Mac (Xcode) und Apple-Entwicklerkonto nicht bauen und installieren. Das Spiel ist deshalb als PWA vorbereitet:

- `Geheimniss von Lockley/manifest.webmanifest` – Name, Farben, Icons, Start im Querformat ohne Browserleiste
- `Geheimniss von Lockley/sw.js` – Service Worker, der beim ersten Besuch alle Spieldateien (HTML, JS, CSS, Bilder, Musik) in den Cache legt; danach läuft das Spiel offline
- `Geheimniss von Lockley/icons/` – App-Symbole

### Was der Nutzer braucht

1. **Eine öffentlich erreichbare HTTPS-Adresse** für den Inhalt von `Geheimniss von Lockley/` (oder `dist-web/`).
2. **GitHub Pages:** Das Repository ist privat. GitHub Pages für private Repositories gibt es nur mit kostenpflichtigem Plan (GitHub Pro/Team). Mit dem kostenlosen Konto geht Pages nur, wenn das Repository öffentlich gemacht wird – dann ist der Quellcode für alle sichtbar.
3. **Kostenlose Alternative ohne öffentliches Repo:** Cloudflare Pages oder Netlify mit dem privaten GitHub-Repo verbinden. Beide liefern eine HTTPS-Adresse und sind kostenlos. Wichtig: Der Ordner `dist-web/` muss vorher mit `npm run build:web` gebaut sein; als Veröffentlichungsordner dient `dist-web` (oder `Geheimniss von Lockley`).

### Installation auf dem Handy

- **iPhone (Safari):** Adresse öffnen → Teilen-Symbol → **Zum Home-Bildschirm** → Hinzufügen. Danach vom Startbildschirm starten; nach dem ersten vollständigen Laden (alle Dateien sind im Cache) funktioniert es auch im Flugmodus.
- **Android (Chrome):** Adresse öffnen → Menü → **App installieren** bzw. **Zum Startbildschirm hinzufügen**.

Hinweis: Beim ersten Laden werden etwa 93 MB (vor allem Musik) heruntergeladen. Der Service Worker registriert sich nur im Browser, nicht in der Windows- oder Android-App.
