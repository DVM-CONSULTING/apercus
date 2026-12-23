/*
 * Images des scènes 3D (livraison, terrassement) : chargement à l'approche, pixels gardés décodés, repli WebP.
 * charger() rend tout de suite un objet { nom: image prête } qui se remplit ; `onpret` prévient à chaque arrivée.
 */
(function (root) {
  'use strict';
  function charger({ dossier, version, noms, secours = [], enParallele = 5, onpret = () => {} }) {
    const pret = {};
    if (typeof Image === 'undefined') return pret;
    let format = 'avif';
    const lancer = (file, fmt) => {
      const suivante = () => {
        const nom = file.shift();
        if (!nom || fmt !== format) return;
        const url = `${dossier}${nom}.${fmt}?v=${version}`;
        const fini = pixels => { if (pixels && fmt === format) { pret[nom] = pixels; onpret(nom); } suivante(); };
        const parImage = () => {
          const image = new Image();
          image.decoding = 'async';
          image.onload = () => (typeof createImageBitmap === 'function' ? createImageBitmap(image).then(fini, () => fini(image)) : fini(image));
          image.onerror = () => {
            /* Navigateur sans AVIF : les images clés existent en WebP, elles suffisent à raconter la scène. */
            if (fmt === 'avif' && format === 'avif' && !Object.keys(pret).length) { format = 'webp'; lancer(secours.slice(), 'webp'); return; }
            fini(null);
          };
          image.src = url;
        };
        /* Décodage hors du fil principal : le défilement n'attend jamais une image. Au moindre refus, une image ordinaire. */
        if (typeof fetch !== 'function' || typeof createImageBitmap !== 'function') { parImage(); return; }
        fetch(url).then(r => (r.ok ? r.blob() : Promise.reject(r.status))).then(blob => createImageBitmap(blob)).then(fini, parImage);
      };
      for (let i = 0; i < enParallele; i++) suivante();
    };
    lancer(noms.slice(), 'avif');
    return pret;
  }
  /* L'image voulue ou, tant qu'elle manque, la plus proche de la même suite (préfixe + numéro). */
  function proche(pret, prefixe, n, total, chiffres = 2) {
    const nom = k => prefixe + String(k).padStart(chiffres, '0');
    for (let d = 0; d < total; d++) for (const k of [n - d, n + d]) if (k >= 0 && k < total && pret[nom(k)]) return { nom: nom(k), k };
    return null;
  }
  const api = { charger, proche };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CLTCouches = api;
})(typeof globalThis === 'undefined' ? this : globalThis);
