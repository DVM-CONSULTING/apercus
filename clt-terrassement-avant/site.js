/* Pages intérieures : menu mobile et fenêtre « photo agrandie ». L'accueil a son propre app.js. */
(function () {
  'use strict';
  var menu = document.querySelector('.menu-toggle');
  var nav = document.getElementById('mobile-nav');
  if (menu && nav) {
    var fermer = function () { nav.hidden = true; menu.setAttribute('aria-expanded', 'false'); menu.setAttribute('aria-label', 'Ouvrir le menu'); };
    menu.addEventListener('click', function () {
      var ouvert = menu.getAttribute('aria-expanded') !== 'true';
      nav.hidden = !ouvert;
      menu.setAttribute('aria-expanded', String(ouvert));
      menu.setAttribute('aria-label', ouvert ? 'Fermer le menu' : 'Ouvrir le menu');
    });
    nav.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', fermer); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') fermer(); });
  }
})();
