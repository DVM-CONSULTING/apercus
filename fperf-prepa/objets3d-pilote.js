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
  // Trajet « poids lourd » : part du bout du titre, file à droite, plonge et se pose pile sur le cadre des cartes.
  // La position suit le défilement avec de l'inertie : même en défilant vite, on voit le trajet et la chute.
  function trajet(z, H) {
    var sec = z.closest('section'), titre = sec.querySelector('.h2'), cadre = sec.querySelector(z.dataset.cible || '.profils');
    if (!titre || !cadre) return;
    var rs = sec.getBoundingClientRect(), rc = cadre.getBoundingClientRect();
    var g = z._geo || (z._geo = {});
    var lignes = document.createRange(); lignes.selectNodeContents(titre);
    var rects = lignes.getClientRects(), fin = rects[rects.length - 1] || titre.getBoundingClientRect();
    g.w = z.offsetWidth; g.h = z.offsetHeight; g.larg = rs.width;
    g.finX = fin.right - rs.left; g.finY = fin.top - rs.top + fin.height / 2;
    // position du cadre sans tenir compte de sa secousse (animation) : on part de son parent, qui ne bouge pas
    var parent = cadre.offsetParent || sec, rp = parent.getBoundingClientRect();
    g.cx = rp.left - rs.left + cadre.offsetLeft + cadre.offsetWidth; g.cy = rp.top - rs.top + cadre.offsetTop;
    // 0 quand le titre arrive dans le bas de l'écran, 1 quand le cadre des cartes est au milieu de l'écran
    var debut = H * 0.82, finTop = H * 0.5 - g.cy, etendue = Math.max(320, debut - finTop);
    z._cible = reduit ? 1 : Math.min(1, Math.max(0, (debut - rs.top) / etendue));
    if (z._t === undefined || reduit) z._t = z._cible;
    anime();
  }
  function place(z) {
    var g = z._geo, t = z._t, cadre = z.closest('section').querySelector(z.dataset.cible || '.profils');
    var pied = z._pied || (z.classList.contains('o3-pret') ? 0.8 : 0.93);
    var sx = Math.min(g.finX + 10, g.larg - g.w * 1.1), sy = g.finY - g.h * 1.05;   // tenue en l'air, au bout du titre
    var ex = g.cx - g.w * 0.92, ey = g.cy - g.h * pied - 1;            // le pied touche la ligne du cadre
    var tx = 1 - Math.pow(1 - Math.min(1, t / 0.6), 2);                 // glisse vers la droite en ralentissant
    var ty = Math.pow(Math.min(1, Math.max(0, (t - 0.45) / 0.55)), 2.3); // puis tombe en accélérant (gravité)
    z.style.setProperty('--o3-x', (sx + (ex - sx) * tx).toFixed(1) + 'px');
    var arc = Math.sin(Math.PI * Math.min(1, t / 0.55)) * g.h * 0.22 * (1 - ty);   // petit élan vers le haut avant la chute
    z.style.setProperty('--o3-y', Math.max(14, sy + (ey - sy) * ty - arc).toFixed(1) + 'px');
    z._p = t;
    var pose = t >= 0.998;
    if (pose && !z._pose && !reduit) {
      z.classList.remove('o3-impact'); void z.offsetWidth; z.classList.add('o3-impact');
      cadre.classList.remove('o3-secousse'); void cadre.offsetWidth; cadre.classList.add('o3-secousse');
      choc(z, ex + g.w / 2, g.cy);
    }
    if (t < 0.97) { z.classList.remove('o3-impact'); cadre.classList.remove('o3-secousse'); }
    z._pose = pose; z.classList.toggle('o3-pose', pose);
  }
  // Onde de choc le long du cadre et éclats de poussière, au point où la kettlebell touche le cadre
  function choc(z, x, y) {
    var sec = z.closest('section'), c = sec.querySelector('.o3-choc');
    if (!c) {
      c = document.createElement('div'); c.className = 'o3-choc'; c.setAttribute('aria-hidden', 'true');
      c.innerHTML = '<i class="o3-onde"></i><i class="o3-onde o3-onde2"></i>' + new Array(9).join('<b></b>');
      sec.appendChild(c);
    }
    c.style.left = x.toFixed(1) + 'px'; c.style.top = y.toFixed(1) + 'px';
    c.classList.remove('o3-boum'); void c.offsetWidth; c.classList.add('o3-boum');
  }
  var enCours = false;
  function anime() {
    if (enCours) return; enCours = true;
    requestAnimationFrame(function pas() {
      var encore = false;
      zones.forEach(function (z) {
        if (z.dataset.trajet !== 'pose' || !z._geo) return;
        var d = z._cible - z._t;
        // montée vers la cible avec inertie ; la chute finale accélère comme un vrai poids
        z._t += Math.abs(d) < 0.0015 ? d : d * (d > 0 && z._t > 0.45 ? 0.2 : 0.09);
        if (Math.abs(z._cible - z._t) > 0.0005) encore = true;
        place(z);
      });
      if (encore) requestAnimationFrame(pas); else enCours = false;
    });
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
