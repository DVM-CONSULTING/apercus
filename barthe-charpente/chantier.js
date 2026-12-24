/*
 * Le chantier au défilement : une maison à ossature bois montée pièce par pièce devant la vraie Dent de Crolles.
 * Les images sont calculées à l'avance en lumière physique (outils/chantier) : premier plan détouré, image par
 * image, posé sur la photographie réelle de la montagne. Ici on ne fait que les afficher, sous le doigt :
 *   - deux jeux d'images : « paysage » (ordinateur, tablette couchée) et « portrait » (téléphone) ;
 *   - chargement progressif : une image sur seize d'abord, puis on densifie ; l'image la plus proche sert en attendant ;
 *   - deux images voisines sont fondues l'une dans l'autre : le mouvement reste continu entre deux pas ;
 *   - à la fin, la même vue au crépuscule apparaît en fondu : la maison s'allume.
 * API : demarrer({ canvas, economie }) → { progression(p), detruire() }   (p de 0 à 1)
 */
export const ETAPES = [
  [0, 'Dalle et soubassement : le bois reste au-dessus du sol'],
  [0.04, 'Implantation des deux volumes'],
  [0.12, 'Lisses d’implantation en bois traité'],
  [0.16, 'Murs du rez-de-chaussée montés à plat : montants de 45 × 145 mm, tous les 60 cm'],
  [0.25, 'Jambages et linteaux en lamellé-collé autour des grandes baies'],
  [0.32, 'Levage des murs du rez-de-chaussée'],
  [0.375, 'Poutres en lamellé-collé : l’étage avancera de 2 m dans le vide'],
  [0.395, 'Plancher d’étage : solives en I et panneaux'],
  [0.43, 'Murs de l’étage montés sur le plancher, puis levés'],
  [0.515, 'Toitures : une pente au-dessus des chambres, un toit plat sur le séjour'],
  [0.545, 'Panneaux OSB : la structure se raidit'],
  [0.585, 'Pare-pluie et écran de sous-toiture : au sec'],
  [0.61, 'Couverture en zinc à joint debout, gris anthracite'],
  [0.63, 'Toiture végétalisée sur le séjour'],
  [0.67, 'Menuiseries en aluminium gris anthracite'],
  [0.715, 'Isolation par l’extérieur en fibre de bois'],
  [0.755, 'Enduit minéral au rez-de-chaussée'],
  [0.795, 'Bardage en mélèze à claire-voie à l’étage'],
  [0.86, 'Terrasse en bois'],
  [0.895, 'Piscine et jardin'],
  [0.95, 'Le soir tombe, la maison s’allume'],
];
const borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const doux = (t) => t * t * (3 - 2 * t);

export async function demarrer({ canvas, economie = false, base = './assets/chantier/' }) {
  const plan = await (await fetch(`${base}sequence.json`)).json();
  const ctx = canvas.getContext('2d', { alpha: false });
  const soiree = document.createElement('canvas');
  let jeu = null, cible = 0, p = -1, visible = true, raf = 0, avant = 0, mort = false;

  const image = (url) => new Promise((ok) => { const i = new Image(); i.decoding = 'async'; i.onload = () => (i.decode ? i.decode().then(() => ok(i), () => ok(i)) : ok(i)); i.onerror = () => ok(null); i.src = url; });

  function ouvrir(nom) {
    if (jeu?.nom === nom) return jeu;
    const d = plan[nom];
    jeu = { nom, d, images: new Array(d.derniere + 1).fill(null), fond: null, soir: null, fondSoir: null };
    const dispo = new Set(d.liste);
    const j = jeu, dossier = `${base}${nom}/`, v = `?v=${plan.version}`;
    const redessine = () => { if (j === jeu) dessiner(); };
    (async () => {
      [j.fond] = await Promise.all([image(`${dossier}fond.avif${v}`), image(`${dossier}000.avif${v}`).then((i) => { j.images[0] = i; })]);
      redessine();
      // du plus grossier au plus fin ; à chaque tour, les images proches de l'endroit regardé d'abord
      const vues = new Set([0]);
      for (const pas of economie ? [16, 8] : [16, 8, 4, 2, 1]) {
        const liste = [];
        for (let i = 0; i <= d.derniere; i++) if ((i % pas === 0 || i === d.derniere) && dispo.has(i) && !vues.has(i)) { vues.add(i); liste.push(i); }
        const ici = Math.max(0, p) * (plan.pas - 1);
        liste.sort((a, b) => Math.abs(a - ici) - Math.abs(b - ici));
        const suivant = async () => { while (liste.length && j === jeu && !mort) { const n = liste.shift(); j.images[n] = await image(`${dossier}${String(n).padStart(3, '0')}.avif${v}`); if (Math.abs(n - Math.max(0, p) * (plan.pas - 1)) < pas) redessine(); } };
        await Promise.all(Array.from({ length: 6 }, suivant));
        if (pas === 16) { [j.fondSoir, j.soir] = await Promise.all([image(`${dossier}fond-soir.avif${v}`), image(`${dossier}soir.avif${v}`)]); redessine(); }
      }
    })();
    return jeu;
  }

  function dessiner() {
    const L = canvas.width, H = canvas.height;
    if (!jeu?.fond || !L) return;
    const { d } = jeu, f = borne(Math.max(0, p) * (plan.pas - 1), 0, d.derniere), i = Math.min(d.derniere, Math.floor(f)), t = f - i;
    const A = d.cadres[i], B = d.cadres[Math.min(d.derniere, i + 1)], cadre = A.map((x, k) => x + (B[k] - x) * t); // [x, y, l] du cadrage dans le fond
    // échelle : l'image calculée est panoramique. Écran 16:9 ou moins large : on n'en montre que la partie droite
    // (maison et Dent de Crolles) ; écran plus haut : davantage de ciel ; écran très large : on rogne un peu le ciel,
    // puis le bas, sans jamais couper le sommet de la Dent de Crolles
    const a1 = d.l / d.h, k = borne(L / H / a1, d.serre, 1), e = L / (d.l * k), gauche = L - d.l * e, manque = H - d.h * e;
    const haut = manque < 0 ? Math.max(manque, -(jeu.nom === 'portrait' ? 0.17 : 0.045) * d.h * e) : manque;
    const ef = cadre[2] / (d.l * e); // pixels du fond par pixel d'écran
    const poserFond = (img, c = ctx) => c.drawImage(img, cadre[0] - gauche * ef, cadre[1] - haut * ef, L * ef, H * ef, 0, 0, L, H);
    const poser = (img, alpha, c = ctx) => { if (!img) return; c.globalAlpha = alpha; c.drawImage(img, gauche, haut + d.y0 * e, d.l * e, img.naturalHeight * ((d.l * e) / img.naturalWidth)); c.globalAlpha = 1; };
    ctx.imageSmoothingQuality = 'high';
    const nuit = jeu.soir && jeu.fondSoir ? doux(borne((p - plan.soir[0]) / (plan.soir[1] - plan.soir[0]))) : 0;
    if (nuit < 1) {
      poserFond(jeu.fond);
      // les deux images chargées qui encadrent la position ; fondues si elles sont voisines, sinon la plus proche
      let a = i, b = i + 1;
      while (a >= 0 && !jeu.images[a]) a--;
      while (b <= d.derniere && !jeu.images[b]) b++;
      if (b > d.derniere) b = -1;
      if (a >= 0 && b >= 0 && b - a <= 2) { poser(jeu.images[a], 1); const m = doux(borne(((f - a) / (b - a) - 0.2) / 0.6)); if (m > 0.01) poser(jeu.images[b], m); }
      else { const n = a < 0 ? b : b < 0 ? a : f - a <= b - f ? a : b; if (n >= 0) poser(jeu.images[n], 1); }
    }
    if (nuit > 0) { // la vue du soir est composée à part (la caméra ne bouge plus), puis fondue d'un bloc
      const cle = `${jeu.nom}-${L}-${H}`;
      if (soiree.cle !== cle) { soiree.width = L; soiree.height = H; soiree.cle = cle; const c = soiree.getContext('2d'); c.imageSmoothingQuality = 'high'; poserFond(jeu.fondSoir, c); poser(jeu.soir, 1, c); }
      ctx.globalAlpha = nuit; ctx.drawImage(soiree, 0, 0); ctx.globalAlpha = 1;
    }
  }

  function boucle(maintenant) {
    raf = 0;
    const dt = Math.min(0.1, avant ? (maintenant - avant) / 1000 : 0.016); avant = maintenant;
    const k = 1 - Math.exp(-dt * 11);
    p = p < 0 ? cible : p + (cible - p) * k;
    if (Math.abs(cible - p) < 0.0003) p = cible;
    dessiner();
    if (p !== cible && visible) raf = requestAnimationFrame(boucle); else avant = 0;
  }
  const relancer = () => { if (!raf && visible && !mort) raf = requestAnimationFrame(boucle); };
  function taille() {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, r.width < 800 ? 2 : 1.5);
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    ouvrir(r.width / r.height < 0.86 ? 'portrait' : 'paysage');
    dessiner();
  }
  const ro = new ResizeObserver(taille); ro.observe(canvas);
  const io = new IntersectionObserver(([x]) => { visible = x.isIntersecting; relancer(); }, { rootMargin: '150px' }); io.observe(canvas);
  taille();
  return { progression(v) { cible = borne(v); relancer(); }, detruire() { mort = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); } };
}
