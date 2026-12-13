/* Bandeau de consentement — standard Belle Devanture (PRIV-COOKIE-01), porté du kit.
   « Refuser » au même niveau et de même poids qu'« Accepter » ; rien de précoché ; choix gardé 6 mois ;
   modifiable à tout moment par le bouton « Gérer mes cookies » (data-bd-cookies).
   Contrat avec le kit de mesure v2 : rien ne part avant l'accord ; ce bandeau transmet l'accord par
   bdAnalyticsConsent() et le retire par bdAnalyticsRevoke(). */
(function () {
  var CLE = 'bd-consentement', DUREE = 1000 * 60 * 60 * 24 * 182; // ≈ 6 mois (recommandation CNIL)
  var bandeau = document.querySelector('[data-bd-consentement]');
  if (!bandeau) return;
  function lire() {
    try {
      var brut = localStorage.getItem(CLE); if (!brut) return null;
      var o = JSON.parse(brut);
      if ((o.choix !== 'accepte' && o.choix !== 'refuse') || typeof o.date !== 'number') return null;
      if (Date.now() - o.date > DUREE) return null;
      return o.choix;
    } catch (e) { return null; }
  }
  function ecrire(choix) { try { localStorage.setItem(CLE, JSON.stringify({ choix: choix, date: Date.now() })); } catch (e) { /* stockage bloqué : le choix vaut pour cette page */ } }
  function accord() { if (typeof window.bdAnalyticsConsent === 'function') window.bdAnalyticsConsent(); }
  function retrait() { if (typeof window.bdAnalyticsRevoke === 'function') window.bdAnalyticsRevoke(); }
  function placer() { // au-dessus de la barre d'appel fixe du téléphone, jamais dessous
    if (bandeau.hidden) return;
    var barre = document.querySelector(bandeau.dataset.barreAppel || '.barre-mobile');
    var visible = barre && getComputedStyle(barre).display !== 'none' && getComputedStyle(barre).visibility !== 'hidden';
    bandeau.style.insetBlockEnd = 'calc(' + Math.ceil(visible ? barre.getBoundingClientRect().height + 12 : 0) + 'px + 0.75rem)';
  }
  function montrer() { bandeau.hidden = false; placer(); }
  function ouvrir() { montrer(); var b = bandeau.querySelector('[data-choix="refuse"]'); if (b) b.focus(); }
  var precedent = lire();
  if (precedent === 'accepte') accord();
  if (precedent === null) montrer();
  window.addEventListener('resize', placer, { passive: true });
  bandeau.addEventListener('click', function (e) {
    var c = e.target.closest('[data-choix]'); if (!c) return;
    var choix = c.dataset.choix, avant = lire();
    ecrire(choix); bandeau.hidden = true;
    if (choix === 'accepte') accord(); else if (avant === 'accepte') retrait();
  });
  document.querySelectorAll('[data-bd-cookies]').forEach(function (l) { l.addEventListener('click', ouvrir); });
})();
