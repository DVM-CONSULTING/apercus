/* Objets 3D (kettlebell, gant) : suit le défilement pour les faire bouger dans la page, et ne charge la 3D
   que sur les appareils capables, à l'approche du premier objet. Sans 3D : une image de l'objet, qui bouge aussi. */
(function () {
  var zones = [].slice.call(document.querySelectorAll('.objet3d')); if (!zones.length) return;
  var reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function calcule() {
    var H = window.innerHeight;
    zones.forEach(function (z) {
      if (z.dataset.trajet === 'pose') return trajet(z, H);
      var sec = z.closest('section') || z, r = sec.getBoundingClientRect();
      // p = 0 quand la section entre par le bas de l'écran, 1 quand elle sort par le haut
      var p = Math.min(1, Math.max(0, (H - r.top) / (H + r.height)));
      z._p = p;
      if (!reduit) z.style.setProperty('--o3-y', ((p - 0.5) * (parseFloat(z.dataset.course) || 120)).toFixed(1) + 'px');
    });
  }
  // Trajet « poids lourd » : part du bout du titre, file à droite, plonge et se pose sur le cadre des cartes.
  function trajet(z, H) {
    var sec = z.closest('section'), titre = sec.querySelector('.h2'), cadre = sec.querySelector(z.dataset.cible || '.profils');
    if (!titre || !cadre) return;
    var rs = sec.getBoundingClientRect(), rc = cadre.getBoundingClientRect(), w = z.offsetWidth, h = z.offsetHeight;
    var lignes = document.createRange(); lignes.selectNodeContents(titre);
    var rects = lignes.getClientRects(), fin = rects[rects.length - 1] || titre.getBoundingClientRect();
    var bas = z.classList.contains('o3-pret') ? 0.8 : 0.9;           // où se trouve le pied de l'objet dans son cadre
    var sx = Math.min(fin.right - rs.left + 14, rs.width - w), sy = fin.top - rs.top + fin.height / 2 - h / 2;
    var ex = rc.right - rs.left - w * 0.92, ey = rc.top - rs.top - h * bas;
    // avancée : 0 quand la section entre dans l'écran, 1 quand le cadre des cartes arrive aux deux tiers de l'écran
    var debut = H * 0.9, finTop = H * 0.62 - (rc.top - rs.top), etendue = Math.max(220, debut - finTop);
    var t = reduit ? 1 : Math.min(1, Math.max(0, (debut - rs.top) / etendue));
    var tx = 1 - Math.pow(1 - Math.min(1, t / 0.62), 2);              // glisse vers la droite en ralentissant
    var ty = Math.pow(Math.min(1, Math.max(0, (t - 0.4) / 0.6)), 2.2);   // puis tombe en accélérant (gravité)
    z.style.setProperty('--o3-x', (sx + (ex - sx) * tx).toFixed(1) + 'px');
    z.style.setProperty('--o3-y', (sy + (ey - sy) * ty).toFixed(1) + 'px');
    z._p = t;
    var pose = t >= 0.999;
    if (pose && !z._pose && !reduit) { z.classList.remove('o3-impact'); void z.offsetWidth; z.classList.add('o3-impact'); cadre.classList.remove('o3-secousse'); void cadre.offsetWidth; cadre.classList.add('o3-secousse'); }
    if (t < 0.97) { z.classList.remove('o3-impact'); cadre.classList.remove('o3-secousse'); }
    z._pose = pose; z.classList.toggle('o3-pose', pose);
  }
  var demande = false;
  function plus() { if (!demande) { demande = true; requestAnimationFrame(function () { demande = false; calcule(); }); } }
  window.addEventListener('scroll', plus, { passive: true }); window.addEventListener('resize', plus); calcule();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(plus);
  zones.forEach(function (z) { new MutationObserver(plus).observe(z, { attributes: true, attributeFilter: ['class'] }); });

  // 3D : appareils capables uniquement (mêmes critères que le dévoilement), jamais pour les robots
  var cn = navigator.connection || {};
  var capable = !reduit && !/bot|crawl|spider|slurp|lighthouse|pagespeed|gtmetrix/i.test(navigator.userAgent) &&
    !(navigator.hardwareConcurrency && navigator.hardwareConcurrency < 4) && !(navigator.deviceMemory && navigator.deviceMemory < 4) &&
    cn.saveData !== true && !/(^|-)(2g|3g)$/.test(cn.effectiveType || '') && 'IntersectionObserver' in window;
  try { capable = capable && !!document.createElement('canvas').getContext('webgl2'); } catch (e) { capable = false; }
  if (!capable) return;
  var io = new IntersectionObserver(function (es) {
    if (!es.some(function (e) { return e.isIntersecting; })) return; io.disconnect();
    var s = document.createElement('script'); s.type = 'module'; s.src = zones[0].dataset.scene; document.head.appendChild(s);
  }, { rootMargin: '900px 0px' });
  zones.forEach(function (z) { io.observe(z); });
})();
