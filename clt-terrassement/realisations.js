/* Les fiches restent toutes accessibles si JavaScript est désactivé. */
(function () {
  'use strict';
  var filtres = document.querySelector('[data-filtres-chantiers]');
  if (!filtres) return;

  var fiches = Array.from(document.querySelectorAll('[data-chantier]'));
  var retour = document.querySelector('[data-resultats-chantiers]');
  function filtrer() {
    var commune = filtres.elements.commune.value;
    var type = filtres.elements.type.value;
    var nombre = 0;
    fiches.forEach(function (fiche) {
      fiche.hidden = Boolean((commune && fiche.dataset.commune !== commune) || (type && fiche.dataset.type !== type));
      if (!fiche.hidden) nombre++;
    });
    retour.textContent = nombre === 0 ? 'Aucune fiche pour ces critères.' : nombre + (nombre === 1 ? ' fiche' : ' fiches');
    retour.hidden = false;
  }
  filtres.addEventListener('change', filtrer);
  filtres.hidden = false;
})();
