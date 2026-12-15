/* Section « La méthode » : suit le défilement (étapes 1-2-3) et charge la scène 3D seulement
   sur les appareils capables, à l'approche de la section. Sans 3D, l'image fixe et les étapes fonctionnent. */
(function () {
  var sec = document.getElementById('methode-3d'); if (!sec) return;
  var etapes = [].slice.call(sec.querySelectorAll('.o3-etapes li'));
  var barre = sec.querySelectorAll('.o3-avance i');
  var etat = window.FPERF3D = { p: 0 };
  var reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduit) sec.classList.add('o3-fixe');
  var courant = -1;
  function calcule() {
    var r = sec.getBoundingClientRect(), total = r.height - window.innerHeight;
    var p = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 0;
    etat.p = p;
    var e = Math.min(2, Math.floor(p * 3));
    if (e !== courant) {
      courant = e; sec.dataset.etape = e;
      etapes.forEach(function (li, i) { li.classList.toggle('actif', i === e); });
    }
    for (var i = 0; i < barre.length; i++) barre[i].style.transform = 'scaleX(' + Math.min(1, Math.max(0, p * 3 - i)) + ')';
  }
  var demande = false;
  window.addEventListener('scroll', function () { if (!demande) { demande = true; requestAnimationFrame(function () { demande = false; calcule(); }); } }, { passive: true });
  var entete = document.querySelector('.top');
  function haut() { if (entete) sec.style.setProperty('--haut', Math.max(0, Math.round(entete.getBoundingClientRect().bottom)) + 'px'); }
  window.addEventListener('resize', function () { haut(); calcule(); }); haut(); calcule();

  // 3D : appareils capables uniquement (mêmes critères que le dévoilement), jamais pour les robots
  var cn = navigator.connection || {};
  var capable = !reduit && !/bot|crawl|spider|slurp|lighthouse|pagespeed|gtmetrix/i.test(navigator.userAgent) &&
    !(navigator.hardwareConcurrency && navigator.hardwareConcurrency < 4) && !(navigator.deviceMemory && navigator.deviceMemory < 4) &&
    cn.saveData !== true && !/(^|-)(2g|3g)$/.test(cn.effectiveType || '') && 'IntersectionObserver' in window;
  try { capable = capable && !!document.createElement('canvas').getContext('webgl2'); } catch (e) { capable = false; }
  if (!capable) return;
  var io = new IntersectionObserver(function (es) {
    if (!es[0].isIntersecting) return; io.disconnect();
    var s = document.createElement('script'); s.type = 'module'; s.src = sec.dataset.scene; document.head.appendChild(s);
  }, { rootMargin: '900px 0px' });
  io.observe(sec);
})();
