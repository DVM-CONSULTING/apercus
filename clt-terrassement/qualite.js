/* Finitions communes à toutes les pages : apparition au défilement, bouton « Devis » flottant (téléphone),
   sommaire actif et barre de lecture des articles, copie du lien. Aucun service extérieur.
   Rien n'est caché sans JavaScript : le contenu est visible par défaut. Mouvement réduit : tout reste en place. */
(function () {
  'use strict';
  var d = document, root = d.documentElement, body = d.body;
  try { if (localStorage.getItem('clt-reduced-motion') === 'true') body.classList.add('motion-reduced'); } catch (_) {}
  var reduit = (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) || body.classList.contains('motion-reduced');
  var hauteur = function () { return window.innerHeight || root.clientHeight; };

  // 1. Apparition au défilement (éléments marqués data-r)
  var blocs = Array.prototype.slice.call(d.querySelectorAll('[data-r]'));
  // L’observateur fournit les positions sans imposer un nouveau calcul de la page pour chaque bloc.
  if (blocs.length && 'IntersectionObserver' in window && !reduit) {
    var premierPassage = true;
    var io = new IntersectionObserver(function (entrees) {
      var bord = hauteur() * 0.96;
      entrees.forEach(function (x) {
        if (x.isIntersecting || (premierPassage && x.boundingClientRect.top < bord)) {
          x.target.classList.add('r-in');
          io.unobserve(x.target);
        }
      });
      if (premierPassage) root.classList.add('js');
      premierPassage = false;
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
    blocs.forEach(function (b) { io.observe(b); });
  }

  // 2. Bouton « Devis » flottant : visible après le premier écran, caché devant les appels au devis
  var flottant = d.querySelector('[data-devis-flottant]');
  if (flottant) {
    // Caché tant qu'un appel au devis est à l'écran : bande, section contact, formulaire, et tout le pied de page
    // (il a son propre lien « Demander un devis » ; le bouton ne recouvre plus les coordonnées ni les mentions).
    var devant = new Set();
    var maj = function () { flottant.classList.toggle('est-visible', window.scrollY > hauteur() * 0.8 && devant.size === 0); };
    if ('IntersectionObserver' in window) {
      var obs = new IntersectionObserver(function (entrees) {
        entrees.forEach(function (x) { if (x.isIntersecting) devant.add(x.target); else devant.delete(x.target); });
        maj();
      });
      d.querySelectorAll('.bande-devis, .contact, .footer-appel, .devis-form, .footer').forEach(function (n) { obs.observe(n); });
    }
    var ticking = false;
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(function () { ticking = false; maj(); }); } }, { passive: true });
    requestAnimationFrame(maj);
  }

  // 3. Articles : barre de lecture et sommaire actif
  var corps = d.querySelector('.article-corps');
  if (corps) {
    var barre = d.createElement('div');
    barre.className = 'lecture-progres';
    barre.setAttribute('aria-hidden', 'true');
    body.appendChild(barre);
    var titres = Array.prototype.slice.call(corps.querySelectorAll('h2[id]'));
    var liens = {};
    d.querySelectorAll('.sommaire a[href^="#"]').forEach(function (a) { liens[a.getAttribute('href').slice(1)] = a; });
    var suivre = function () {
      var r = corps.getBoundingClientRect();
      var total = r.height - hauteur() * 0.5;
      barre.style.transform = 'scaleX(' + Math.max(0, Math.min(1, total > 0 ? -r.top / total : 0)).toFixed(4) + ')';
      var actif = null;
      titres.forEach(function (h) { if (h.getBoundingClientRect().top < 150) actif = h.id; });
      Object.keys(liens).forEach(function (k) {
        var on = k === actif;
        liens[k].classList.toggle('actif', on);
        if (on) liens[k].setAttribute('aria-current', 'true'); else liens[k].removeAttribute('aria-current');
      });
    };
    var t2 = false;
    window.addEventListener('scroll', function () { if (!t2) { t2 = true; requestAnimationFrame(function () { t2 = false; suivre(); }); } }, { passive: true });
    window.addEventListener('resize', suivre);
    requestAnimationFrame(suivre);
  }

  // 4. Copier le lien d'un article
  d.querySelectorAll('[data-copier-lien]').forEach(function (b) {
    b.addEventListener('click', function () {
      var url = b.getAttribute('data-copier-lien');
      var etat = b.parentNode.querySelector('.partage-ok');
      var dire = function (t) { if (etat) etat.textContent = t; };
      var repli = function () {
        var t = d.createElement('textarea'); t.value = url; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
        d.body.appendChild(t); t.select();
        var ok = false; try { ok = d.execCommand('copy'); } catch (_) {}
        d.body.removeChild(t);
        dire(ok ? 'Lien copié.' : 'Copie impossible : ' + url);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(function () { dire('Lien copié.'); }, repli); else repli();
    });
  });
})();
