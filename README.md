# Vibecoding

Projekt-Assets fuer ein 2D-Spiel:

- `Charaktere/` – Spielerfiguren mit Animationen und Metadaten
- `Monster designs/` – Monster mit Animationen und Metadaten
- `Designs/` – Gegenstaende (z. B. Glaeser, Traenke) und UI
- `Musik/` – Musikstuecke (WAV)

Die Dateien liegen in diesem Ordner im Unterordner `.freebuff/`.

## Aenderungen hochladen

1. Projekt in Freebuff Desktop bearbeiten und die Dateien speichern.
2. Im Projektordner `push.bat` doppelklicken (Windows).
   Alternativ im Terminal (Git Bash): `./push.sh`
3. Das Skript committet alle Aenderungen und pusht sie zum Branch `main` auf GitHub.

Das Skript pusht nur, wenn du es startest. Es laeuft nichts automatisch.

## Einmalige Einrichtung (falls noch nicht geschehen)

Das Repository ist lokal fertig eingerichtet. Die Remote `origin` zeigt auf:
<https://github.com/kleener401-101/Geheimnis-von-Lockley>

Es fehlt nur noch die Anmeldung bei GitHub:

**Weg A – mit GitHub CLI**

1. GitHub CLI installieren: <https://cli.github.com/>
2. In einem Terminal anmelden: `gh auth login` (Browser-Anmeldung, kein Passwort im Chat)
3. Im Projektordner: `git push -u origin main`

**Weg B – ohne GitHub CLI**

1. Git Credential Manager ist bei Git fuer Windows dabei. Beim ersten `push.bat` oeffnet sich ein Anmeldefenster fuer GitHub. Dort im Browser anmelden.
2. Alternativ GitHub Desktop installieren, mit dem GitHub-Konto anmelden und den Ordner als Repository hinzufuegen.

Wichtig: Das GitHub-Repository muss **leer** sein (keine README, keine Lizenz auf GitHub angelegt). Sonst muss der Stand zuerst zusammengefuehrt werden.

## Git-Identitaet

Fuer Commits ist lokal `gregx <gregx@users.noreply.github.com>` eingetragen.
Zum Aendern auf deinen GitHub-Namen:

```
git config user.name "Dein Name"
git config user.email "DEINE-ID+DEIN-NAME@users.noreply.github.com"
```
