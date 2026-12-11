/* Motion design — maquette de démonstration Fperf (non publiée). Aucune bibliothèque. */
(function () {
  var reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var doc = document.documentElement;
  doc.classList.add('js');
  if (reduit) { doc.classList.add('reduit'); return; }

  // 1. Titre : chaque mot monte depuis un masque
  var h1 = document.querySelector('h1');
  if (h1) {
    var i = 0;
    (function decoupe(n) {
      Array.prototype.slice.call(n.childNodes).forEach(function (c) {
        if (c.nodeType === 3) {
          var f = document.createDocumentFragment();
          c.textContent.split(/(\s+)/).forEach(function (m) {
            if (!m.trim()) { f.appendChild(document.createTextNode(m)); return; }
            var o = document.createElement('span'); o.className = 'mot';
            var s = document.createElement('span'); s.textContent = m;
            s.style.transitionDelay = (0.15 + i++ * 0.07) + 's';
            o.appendChild(s); f.appendChild(o);
          });
          n.replaceChild(f, c);
        } else if (c.nodeType === 1) decoupe(c);
      });
    })(h1);
  }

  // 2. Apparitions au défilement, en cascade
  var cibles = document.querySelectorAll('.eyebrow, .h2, .intro, .lead, .offre, .profil, .atout, .carte, .stat, .video, .canal, form, .citation-geante, .pilier, .etapes li, .mots li, .cta-bande, .chiffres div, .ctas, .apropos-photo');
  cibles.forEach(function (el) {
    el.classList.add('rv');
    var p = el.parentElement, rang = Array.prototype.indexOf.call(p.children, el);
    el.style.transitionDelay = Math.min(rang, 6) * 0.08 + 's';
  });
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('vu'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  cibles.forEach(function (el) { io.observe(el); });

  // 3. Compteurs
  document.querySelectorAll('.chiffres b').forEach(function (b) {
    var n = b.firstChild; if (!n || n.nodeType !== 3) return;
    var fin = parseInt(n.textContent, 10); if (isNaN(fin) || fin < 10) return;
    var t0 = null;
    function pas(t) { t0 = t0 || t; var k = Math.min(1, (t - t0) / 1400); n.textContent = Math.round(fin * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(pas); }
    n.textContent = '0'; setTimeout(function () { requestAnimationFrame(pas); }, 700);
  });

  // 4. Parallaxe légère
  var px = document.querySelectorAll('[data-parallax]');
  function maj() {
    var y = window.scrollY;
    px.forEach(function (el) {
      var r = el.getBoundingClientRect(), c = r.top + r.height / 2 - window.innerHeight / 2;
      var v = Math.max(-60, Math.min(60, c * -parseFloat(el.dataset.parallax)));
      el.style.setProperty('--py', v.toFixed(1) + 'px');
    });
    doc.style.setProperty('--scroll', y);
  }
  window.addEventListener('scroll', function () { requestAnimationFrame(maj); }, { passive: true });
  maj();

  // 5. Départ
  requestAnimationFrame(function () { requestAnimationFrame(function () { doc.classList.add('pret'); }); });
})();

/* Le bouton WhatsApp fixe s'efface quand le pied de page est visible (il le reprend en grand). */
(function () {
  var pied = document.querySelector('footer'); if (!pied || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(function (e) { document.body.classList.toggle('pied-visible', e[0].isIntersecting); }).observe(pied);
})();

/* Menu plein écran sur téléphone */
(function () {
  var b = document.querySelector('.menu'), m = document.getElementById('menu-mobile'); if (!b || !m) return;
  function etat(o) {
    b.setAttribute('aria-expanded', o); b.setAttribute('aria-label', o ? 'Fermer le menu' : 'Ouvrir le menu');
    document.documentElement.classList.toggle('menu-ouvert', o);
    if (o) { m.hidden = false; requestAnimationFrame(function () { m.classList.add('ouvert'); }); }
    else { m.classList.remove('ouvert'); setTimeout(function () { m.hidden = true; }, 350); }
  }
  b.addEventListener('click', function () { etat(b.getAttribute('aria-expanded') !== 'true'); });
  m.addEventListener('click', function (e) { if (e.target.closest('a')) etat(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && b.getAttribute('aria-expanded') === 'true') { etat(false); b.focus(); } });
})();
