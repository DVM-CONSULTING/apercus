/* Préférences de l'appareil appliquées avant le premier affichage (pas d'éclair blanc le soir).
   Fichier séparé et non en ligne : la politique de sécurité du contenu refuse tout script en ligne. */
(function () {
  var d = document.documentElement;
  try {
    var p = JSON.parse(localStorage.getItem('clt.preferences') || '{}') || {};
    var t = p.theme === 'sombre' || p.theme === 'systeme' ? p.theme : 'clair';
    if (t === 'systeme') t = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'sombre' : 'clair';
    d.setAttribute('data-theme', t);
    if (p.tailleTexte === 'grand' || p.tailleTexte === 'tres-grand') d.setAttribute('data-texte', p.tailleTexte);
    if (p.reduireAnimations === true) d.setAttribute('data-mouvement', 'reduit');
  } catch (e) {
    d.setAttribute('data-theme', 'clair');
  }
})();
