/* Transitions entre les sections : chaque bloc marqué [data-reveal] monte en entrant dans l'écran, et redescend
   en remontant (réversible, piloté par le défilement). Le texte reste à pleine opacité : il est lisible (et
   contrasté) à chaque instant, seul le déplacement est animé. Rien sans JavaScript : la valeur par défaut est
   « en place ». Animations réduites : tout reste en place. Premier calcul à la première image, pas au chargement. */
(function (root) {
  'use strict';
  const clamp = n => Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 1;
  /** 0 quand le haut du bloc touche le bas de l'écran, 1 quand il a monté de 55 % de l'écran. */
  function amount(top, viewport) {
    if (!(viewport > 0)) return 1;
    const t = clamp((viewport - top) / (viewport * .55));
    return 1 - Math.pow(1 - t, 3);
  }
  const api = { amount };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.CLTReveal = api;
  const blocks = Array.from(document.querySelectorAll('[data-reveal], [data-step-reveal]'));
  if (!blocks.length) return;
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const proches = new Set();
  let frame = 0, etaitReduit = false;
  function paint() {
    frame = 0;
    const still = media.matches || document.body.classList.contains('motion-reduced');
    if (still) {
      if (!etaitReduit) blocks.forEach(block => block.style.setProperty('--reveal', '1'));
      etaitReduit = true;
      return;
    }
    etaitReduit = false;
    const h = innerHeight;
    const aMesurer = [...proches];
    const valeurs = aMesurer.map(block => amount(block.getBoundingClientRect().top, h));
    aMesurer.forEach((block, i) => block.style.setProperty('--reveal', valeurs[i].toFixed(3)));
  }
  const request = () => { if (!frame) frame = requestAnimationFrame(paint); };
  if ('IntersectionObserver' in window) {
    // Les éléments lointains gardent leur position. Les mesurer ouvrirait leurs sections avant le défilement.
    const observateur = new IntersectionObserver(entrees => {
      entrees.forEach(entree => {
        if (entree.isIntersecting) proches.add(entree.target);
        else proches.delete(entree.target);
      });
      request();
    }, { rootMargin: '20% 0px 20% 0px' });
    blocks.forEach(block => observateur.observe(block));
  } else {
    blocks.forEach(block => proches.add(block));
  }
  addEventListener('scroll', request, { passive: true });
  addEventListener('resize', request, { passive: true });
  media.addEventListener('change', request);
  new MutationObserver(request).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  request();
})(typeof globalThis === 'undefined' ? this : globalThis);
