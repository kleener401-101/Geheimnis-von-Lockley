/* Startseite: meldet nur den Service Worker an (PWA/Offline).
 * Im Browser (http/https) mit relativem Scope, nicht in nativen Apps. */
(function () {
  if (!('serviceWorker' in navigator)) return;
  var proto = location.protocol;
  if (proto !== 'http:' && proto !== 'https:') return;
  if (window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform()) return;
  if (proto === 'http:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return;

  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js').catch(function (err) {
      if (window.console && console.warn) console.warn('Service Worker nicht registriert:', err);
    });
  });
})();
