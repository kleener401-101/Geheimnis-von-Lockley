@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"

echo == Vibecoding: Aenderungen zu GitHub hochladen ==
echo.

git add -A
git diff --cached --quiet
if errorlevel 1 (
  git commit -m "Update %DATE% %TIME%"
) else (
  echo Keine neuen Aenderungen zum Committen.
)

git push -u origin main
if errorlevel 1 (
  echo.
  echo Push fehlgeschlagen. Pruefe deine GitHub-Anmeldung.
  echo Hilfe: README.md, Abschnitt "Aenderungen hochladen".
) else (
  echo.
  echo Fertig: Alles ist auf GitHub.
)
echo.
pause
endlocal
