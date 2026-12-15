/* Objets 3D (kettlebell, gant) : suit le défilement pour les faire bouger dans la page, et ne charge la 3D
   que sur les appareils capables, à l'approche du premier objet. Sans 3D : une image de l'objet, qui bouge aussi. */
(function () {
  var zones = [].slice.call(document.querySelectorAll('.objet3d')); if (!zones.length) return;
  var reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function calcule() {
    var H = window.innerHeight;
    zones.forEach(function (z) {
      var sec = z.closest('section') || z, r = sec.getBoundingClientRect();
      // p = 0 quand la section entre par le bas de l'écran, 1 quand elle sort par le haut
      var p = Math.min(1, Math.max(0, (H - r.top) / (H + r.height)));
      z._p = p;
      if (!reduit) z.style.setProperty('--o3-y', ((p - 0.5) * (parseFloat(z.dataset.course) || 120)).toFixed(1) + 'px');
    });
  }
  var demande = false;
  function plus() { if (!demande) { demande = true; requestAnimationFrame(function () { demande = false; calcule(); }); } }
  window.addEventListener('scroll', plus, { passive: true }); window.addEventListener('resize', plus); calcule();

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
