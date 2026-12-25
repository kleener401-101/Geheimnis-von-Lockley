/* PWA-Anmeldung: registriert den Service Worker nur im Browser (http/https), damit
 * die Web-App offline läuft. In der Windows-App (Electron, lockley://) und in der
 * Android-App (Capacitor, https://localhost) liegen alle Dateien schon lokal – dort ist
 * kein Service Worker nötig (dort wird die Anmeldung übersprungen).
 */
(function () {
  if (!('serviceWorker' in navigator)) return;
  var proto = location.protocol;
  if (proto !== 'http:' && proto !== 'https:') return;
  // Capacitor-App (Android/iOS): keine zusätzliche Cache-Kopie anlegen.
  if (window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform()) return;
  // Lokale Entwicklung auf dem Handy/PC mit http://… : nur auf https oder localhost/127.0.0.1 erlauben.
  if (proto === 'http:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return;

  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js').then(function (reg) {
      // Solange die App online geöffnet ist, den Service Worker bitten, die übrigen Spieldateien
      // (Musik, Rufe, Bilder) nach und nach in den Cache zu laden. So läuft das Spiel später offline.
      var nudge = function () {
        if (navigator.onLine === false) return;
        // Bevorzugt den eigenen Service Worker des Spiels (reg), auch wenn die Seite einmal von einem anderen Worker kontrolliert wird.
        var sw = reg.active || reg.waiting || reg.installing || navigator.serviceWorker.controller;
        if (sw) { try { sw.postMessage({ type: 'fill-cache' }); } catch (e) { /* egal */ } }
      };
      window.setInterval(nudge, 4000);
      window.setTimeout(nudge, 1500);
    }).catch(function (err) {
      if (window.console && console.warn) console.warn('Service Worker nicht registriert:', err);
    });
  });
})();
