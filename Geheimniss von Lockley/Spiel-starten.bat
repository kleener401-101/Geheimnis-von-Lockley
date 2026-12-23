@echo off
setlocal
chcp 65001 >nul
title Geheimnis von Lockley
cd /d "%~dp0"

if not exist "server.js" goto :no_server

rem Laeuft der Spielserver schon? Dann nur den Browser oeffnen.
powershell -NoProfile -Command "try { if ((Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:3000/' -TimeoutSec 1).Content -match 'Geheimnis von Lockley') { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>nul
if not errorlevel 1 goto :already_running

rem Laufzeit suchen: zuerst Node.js, sonst Bun (z. B. aus Freebuff Desktop).
set "RUNTIME="
where node >nul 2>nul
if not errorlevel 1 set "RUNTIME=node"
if defined RUNTIME goto :start

if exist "%LOCALAPPDATA%\Programs\@codebufffreebuff-desktop\resources\bun\bun.exe" set "RUNTIME=%LOCALAPPDATA%\Programs\@codebufffreebuff-desktop\resources\bun\bun.exe"
if defined RUNTIME goto :start

where bun >nul 2>nul
if not errorlevel 1 set "RUNTIME=bun"
if defined RUNTIME goto :start

echo Node.js wurde nicht gefunden.
echo Bitte Node.js installieren: https://nodejs.org
echo Danach Spiel-starten.bat erneut starten.
echo.
pause
exit /b 1

:already_running
echo Der Server laeuft bereits auf http://localhost:3000
echo Browser oeffnen ...
start "" "http://localhost:3000"
exit /b 0

:start
echo Starte Server auf http://localhost:3000 ...
echo Zum Beenden dieses Fenster schliessen.
echo.
rem Browser oeffnen, sobald der Server antwortet (im Hintergrund).
start "" /b powershell -NoProfile -Command "$ok = $false; for ($i = 0; $i -lt 60; $i++) { try { if ((Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:3000/' -TimeoutSec 1).Content -match 'Geheimnis von Lockley') { $ok = $true; break } } catch { } Start-Sleep -Milliseconds 250 }; if ($ok) { Start-Process 'http://localhost:3000' }" >nul 2>nul
set "HOST=127.0.0.1"
"%RUNTIME%" server.js
if errorlevel 1 (
  echo.
  echo Der Server wurde beendet oder konnte nicht gestartet werden.
  pause
)
exit /b 0

:no_server
echo server.js wurde nicht gefunden.
echo Bitte Spiel-starten.bat im Spielordner starten.
echo.
pause
exit /b 1
