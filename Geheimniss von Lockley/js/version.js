/* Diese Datei wird von scripts/sync-version.mjs aus package.json erzeugt. Nicht von Hand ändern. */
(function (g) {
  g.NB_VERSION = '1.0.0';
  var fill = function () {
    var els = document.querySelectorAll('.js-version');
    for (var i = 0; i < els.length; i++) els[i].textContent = 'v' + g.NB_VERSION;
  };
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fill); else fill();
  }
})(typeof window !== 'undefined' ? window : self);
