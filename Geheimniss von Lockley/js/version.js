/* Diese Datei wird von scripts/sync-version.mjs aus package.json erzeugt. Nicht von Hand ändern. */
(function (g) {
  g.NB_VERSION = '0.12.0';
  g.NB_VERSION_LABEL = 'v0.12.0 Beta';
  var fill = function () {
    var els = document.querySelectorAll('.js-version');
    for (var i = 0; i < els.length; i++) els[i].textContent = g.NB_VERSION_LABEL || ('v' + g.NB_VERSION);
  };
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fill); else fill();
  }
})(typeof window !== 'undefined' ? window : self);
