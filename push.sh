#!/usr/bin/env bash
# Vibecoding: Aenderungen zu GitHub hochladen
set -e
cd "$(dirname "$0")"

git add -A
if git diff --cached --quiet; then
  echo "Keine neuen Aenderungen zum Committen."
else
  git commit -m "Update $(date '+%Y-%m-%d %H:%M')"
fi

if git push -u origin main; then
  echo "Fertig: Alles ist auf GitHub."
else
  echo "Push fehlgeschlagen. Pruefe deine GitHub-Anmeldung."
  echo "Hilfe: README.md, Abschnitt 'Aenderungen hochladen'."
  exit 1
fi
