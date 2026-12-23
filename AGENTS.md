# AGENTS.md – Regeln für PC und Cloud

Dieses Projekt liegt auf GitHub: `kleener401-101/Geheimnis-von-Lockley`, Branch `main`.
GitHub ist die Mitte zwischen PC und Cloud. Beide Rechner halten sich an diese Regeln.

## Vor jeder Arbeit

1. Zuerst `git pull --rebase origin main` ausführen und auf dem neuesten Stand arbeiten.

## Nach jeder abgeschlossenen Änderung

1. Änderung committen und auf `main` pushen, damit der andere Rechner sie bekommt.
2. Niemals force-pushen (`--force` / `--force-with-lease`).

## Nie committen

- Key-Dateien (z. B. `*.pixellab_key.txt`, `*.freesound_key.txt`, `.env`).
- `tools/pixellab*` (z. B. `tools/pixellab.ps1`) und `tools/freesound*`.
- Nichts aus `release/`, `node_modules/`, `dist-web/`.

## Sync zwischen PC und Cloud

- Was in der Cloud geändert wird, holt sich der PC beim nächsten Öffnen mit `git pull --rebase origin main`.
- Was am PC geändert wird, holt sich die Cloud mit `git pull --rebase origin main`.

## Releases

1. Version in `package.json` erhöhen.
2. `npm run build:web` ausführen.
3. Committen und pushen.
4. Tag `vX.Y.Z` setzen und pushen (`git tag vX.Y.Z && git push origin vX.Y.Z`).
5. Der GitHub-Workflow baut danach die `.exe` und die `.apk` und legt das Release als Vorabversion (Pre-Release) an.

## Lokale Werkzeuge nur am PC

- `tools/pixellab.ps1`, `tools/freesound.ps1` und die Schlüssel in `C:\Users\gregx\.pixellab_key.txt` bzw. `.freesound_key.txt` bleiben nur auf dem PC.
- Die Bilder und Sounds selbst liegen im Repo und sind auf GitHub verfügbar.
