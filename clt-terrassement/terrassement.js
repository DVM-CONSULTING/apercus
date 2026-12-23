/*
 * « Préparer, creuser, évacuer » : le terrain de la future maison, en maquette 3D (tools/engins-3d/terr.py), avec les cotes et la
 * caméra de la scène VRD : la maison de la scène suivante se pose exactement ici.
 *
 * Couches superposées : le terrain (décapage, puis fouille), la benne qui se remplit, l'ombre de la pelle, la pelle.
 * La pelle répète un vrai cycle (creuser, pivoter chargée, vider, revenir) ; entre deux godets elle recule le long de la fouille.
 * Tout dépend du seul défilement, dans les deux sens : aucun minuteur ici.
 */
(function (root) {
  'use strict';
  const clamp = n => Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
  const doux = t => { const u = clamp(t); return u * u * (3 - 2 * u); };
  const pas = (p, a, b) => clamp((p - a) / (b - a));
  const mix = (a, b, t) => a + (b - a) * t;
  const C = Math.sqrt(3) / 2;
  const project = (x, y, z = 0) => ({ x: 640 + (x - y) * C, y: 120 + (x + y) / 2 - z });
  const fmt = n => Number(n.toFixed(2));
  const P = (x, y, z) => { const p = project(x, y, z); return `${fmt(p.x)} ${fmt(p.y)}`; };

  /* Cotes du modèle (40 unités = 1 m). La maison est celle de la scène VRD (dist/networks.js). */
  const maison = { x0: 150, x1: 450, y0: 40, y1: 250, eave: 225, ridge: 315 }, garage = { x0: 450, x1: 590, y0: 100, y1: 250, h: 108 };
  const fouille = { x0: 122, x1: 482, y0: 26, y1: 280, fond: -104 };
  const benne = { x0: 318, x1: 618, y0: 516, y1: 616, haut: 109 };
  const NP = 40, CYCLES = 4, NT = 8, NF = 16, NB = 8;   // phases du cycle, godets, images de décapage, de fouille, de chargement
  const REF = 452, STATIONS = [322, 418, 508, 566];      // place de la pelle dans les images, puis à chaque godet
  const ENTREE = 205;                                    // la pelle arrive en roulant pendant le décapage
  const DEBUT = -7, FIN = NP * (CYCLES - 1) + 33;        // la pelle arrive en position, et s'arrête bras relevé

  const T = { decapage: [.02, .17], bras: .185, cycles: [.205, .90], maison: [.885, .985] };
  function sample(progress) {
    const p = clamp(progress);
    const prep = pas(p, ...T.decapage);
    const tour = mix(DEBUT, FIN, pas(p, ...T.cycles));                 // phase continue sur tous les cycles
    const n = Math.max(-1, Math.min(CYCLES - 1, Math.floor(tour / NP))), i = tour - n * NP;
    const creuse = n < 0 ? 0 : (n + doux((i - .5) / 7)) / CYCLES;
    const charge = n < 0 ? 0 : (n + doux((i - 22.6) / 4.4)) / CYCLES;
    const recule = n < 0 || n >= CYCLES - 1 ? 0 : doux((i - 29) / 9);
    const x = n < 0 ? mix(ENTREE, STATIONS[0], doux(pas(p, 0, T.bras))) : mix(STATIONS[n], STATIONS[Math.min(CYCLES - 1, n + 1)], recule);
    /* Bras : levé pour rouler, il tourne avec le cycle, puis se pose à la fin (q4 à q1). */
    const pose = pas(p, T.cycles[1], T.cycles[1] + .055) * 5;
    const bras = p < T.cycles[0] ? 'x33'
      : p > T.cycles[1] ? (pose >= 4.5 ? 'xr' : pose < .5 ? 'x33' : `q${5 - Math.min(4, Math.round(pose))}`)
      : `x${String(Math.floor(((i % NP) + NP) % NP)).padStart(2, '0')}`;
    return {
      progress: p, phase: p < .20 ? 0 : p < .62 ? 1 : 2, prep, creuse, charge, tour, godet: n, x, bras,
      laser: doux(pas(p, .01, .10)) * (1 - doux(pas(p, .195, .26))), fond: doux(pas(p, .44, .52)), maison: pas(p, ...T.maison)
    };
  }
  /* Images de terrain à superposer : une suite croissante, chacune fondue dans la suivante. */
  function terrain(state) {
    const suite = (v, n, nom) => { const k = Math.min(n, Math.floor(v * n + 1e-9)); return [[nom(k), 1], k < n && v * n - k > .01 ? [nom(k + 1), v * n - k] : null].filter(Boolean); };
    const d = k => `d${String(k).padStart(2, '0')}`, e = k => k === 0 ? d(NT) : `e${String(k).padStart(2, '0')}`, b = k => k === 0 ? null : `b0${k}`;
    return [...(state.prep < 1 ? suite(state.prep, NT, d) : suite(state.creuse, NF, e)), ...(state.charge > 0 ? suite(state.charge, NB, b).filter(([nom]) => nom) : [])];
  }

  /*IMAGES*/ const IMAGES = {"dossier":"assets/terrassement/","version":"d422aaf5","maillon":7.306,"secours":["d00","d08","e08","e16","c0","m","pxr","oxr","px04","ox04","px12","ox12","px18","ox18","px25","ox25","px33","ox33"],"ord":{"w":1280,"h":1160,"images":{"d00":["",0,0],"d01":["d00",205,85],"d02":["d00",205,85],"d03":["d00",205,85],"d04":["d00",205,74],"d05":["d00",205,74],"d06":["d00",205,74],"d07":["d00",205,74],"d08":["",0,0],"e01":["d08",342,261],"e02":["d08",342,261],"e03":["d08",342,261],"e04":["d08",342,261],"e05":["d08",342,261],"e06":["d08",342,261],"e07":["d08",342,261],"e08":["",0,0],"e09":["e08",639,373],"e10":["e08",639,373],"e11":["e08",639,373],"e12":["e08",441,322],"e13":["e08",441,322],"e14":["e08",441,322],"e15":["e08",441,322],"e16":["",0,0],"b01":[null,366,545],"b02":[null,360,540],"b03":[null,359,540],"b04":[null,342,521],"b05":[null,342,520],"b06":[null,342,515],"b07":[null,335,502],"b08":[null,335,502],"m":[null,325,489],"c0":[null,565,494],"c1":[null,565,494],"c2":[null,565,494],"pxr":[null,584,416],"oxr":[null,562,492],"pq1":[null,588,415],"oq1":[null,562,504],"pq2":[null,593,415],"oq2":[null,562,514],"pq3":[null,588,416],"oq3":[null,561,511],"pq4":[null,584,419],"oq4":[null,561,510],"px00":[null,609,354],"ox00":[null,561,434],"px01":[null,609,369],"ox01":[null,562,448],"px02":[null,609,406],"ox02":[null,565,481],"px03":[null,609,423],"ox03":[null,562,501],"px04":[null,609,423],"ox04":[null,562,501],"px05":[null,609,423],"ox05":[null,565,499],"px06":[null,609,423],"ox06":[null,564,499],"px07":[null,609,394],"ox07":[null,565,467],"px08":[null,609,366],"ox08":[null,564,442],"px09":[null,602,345],"ox09":[null,563,421],"px10":[null,592,321],"ox10":[null,562,414],"px11":[null,588,320],"ox11":[null,564,427],"px12":[null,582,341],"ox12":[null,561,454],"px13":[null,584,364],"ox13":[null,563,481],"px14":[null,592,385],"ox14":[null,564,503],"px15":[null,582,403],"ox15":[null,561,512],"px16":[null,583,422],"ox16":[null,561,515],"px17":[null,592,437],"ox17":[null,562,515],"px18":[null,611,446],"ox18":[null,562,522],"px19":[null,588,450],"ox19":[null,560,522],"px20":[null,562,451],"ox20":[null,560,522],"px21":[null,515,449],"ox21":[null,554,522],"px22":[null,491,447],"ox22":[null,553,522],"px23":[null,484,448],"ox23":[null,381,522],"px24":[null,466,450],"ox24":[null,378,522],"px25":[null,470,448],"ox25":[null,488,522],"px26":[null,459,447],"ox26":[null,484,522],"px27":[null,460,444],"ox27":[null,486,522],"px28":[null,499,447],"ox28":[null,506,522],"px29":[null,577,448],"ox29":[null,560,522],"px30":[null,614,447],"ox30":[null,561,522],"px31":[null,600,441],"ox31":[null,562,519],"px32":[null,585,431],"ox32":[null,561,516],"px33":[null,582,424],"ox33":[null,561,513],"px34":[null,590,400],"ox34":[null,564,512],"px35":[null,587,382],"ox35":[null,562,490],"px36":[null,581,362],"ox36":[null,562,458],"px37":[null,585,343],"ox37":[null,563,427],"px38":[null,596,332],"ox38":[null,561,412],"px39":[null,602,339],"ox39":[null,561,419]}},"tel":{"w":810,"h":772,"images":{"d00":["",0,0],"d01":["d00",51,67],"d02":["d00",51,67],"d03":["d00",51,67],"d04":["d00",51,67],"d05":["d00",51,67],"d06":["d00",51,67],"d07":["d00",51,57],"d08":["",0,0],"e01":["d08",179,142],"e02":["d08",179,142],"e03":["d08",179,142],"e04":["d08",179,142],"e05":["d08",179,142],"e06":["d08",179,142],"e07":["d08",179,142],"e08":["",0,0],"e09":["e08",48,142],"e10":["e08",48,142],"e11":["e08",48,57],"e12":["e08",48,57],"e13":["e08",48,57],"e14":["e08",48,57],"e15":["e08",48,57],"e16":["",0,0],"b01":[null,197,405],"b02":[null,194,401],"b03":[null,193,401],"b04":[null,180,386],"b05":[null,180,386],"b06":[null,180,382],"b07":[null,174,374],"b08":[null,174,372],"m":[null,168,364],"c0":[null,348,368],"c1":[null,348,368],"c2":[null,348,368],"pxr":[null,362,310],"oxr":[null,346,367],"pq1":[null,366,309],"oq1":[null,346,375],"pq2":[null,369,309],"oq2":[null,346,383],"pq3":[null,365,308],"oq3":[null,345,381],"pq4":[null,360,312],"oq4":[null,345,380],"px00":[null,381,263],"ox00":[null,345,323],"px02":[null,381,302],"ox02":[null,348,358],"px04":[null,381,315],"ox04":[null,346,374],"px06":[null,381,315],"ox06":[null,347,372],"px08":[null,381,272],"ox08":[null,347,329],"px10":[null,369,238],"ox10":[null,346,308],"px12":[null,361,254],"ox12":[null,345,339],"px14":[null,367,287],"ox14":[null,347,375],"px16":[null,361,314],"ox16":[null,345,384],"px18":[null,381,332],"ox18":[null,346,389],"px20":[null,345,335],"ox20":[null,344,389],"px22":[null,293,332],"ox22":[null,339,389],"px24":[null,274,335],"ox24":[null,208,389],"px25":[null,277,334],"ox25":[null,291,389],"px26":[null,269,332],"ox26":[null,287,389],"px28":[null,298,333],"ox28":[null,304,389],"px30":[null,384,332],"ox30":[null,345,389],"px32":[null,363,321],"ox32":[null,345,385],"px33":[null,361,314],"ox33":[null,345,383],"px34":[null,366,298],"ox34":[null,347,382],"px36":[null,360,269],"ox36":[null,346,341],"px38":[null,372,246],"ox38":[null,345,307]}}}; /*FIN*/
  const viewBoxes = { wide: '50 -68 1280 1160', compact: '150 -66 1080 1030' };

  /* --- Dessin posé sur l'image : niveau laser, cote de fouille, silhouette de la future maison, étiquettes ------------- */
  function label(x, y, z, dx, dy, text, cls = '') {
    const a = project(x, y, z), bx = a.x + dx, by = a.y + dy, fin = dx < 0 ? 'end' : 'start', s = dx < 0 ? -1 : 1;
    return `<g class="networks-label ${cls}"><path d="M${fmt(a.x)} ${fmt(a.y)}L${fmt(bx)} ${fmt(by)}h${14 * s}"/><circle cx="${fmt(a.x)}" cy="${fmt(a.y)}" r="3.5"/><text x="${fmt(bx + 20 * s)}" y="${fmt(by + 5)}" text-anchor="${fin}">${text}</text></g>`;
  }
  function sceneMarkup() {
    const m = maison, g = garage, ym = (m.y0 + m.y1) / 2, L = pts => pts.map((q, i) => (i ? 'L' : 'M') + P(...q)).join('');
    const traits = [
      L([[m.x0, m.y1, 0], [m.x1, m.y1, 0], [m.x1, m.y0, 0]]), L([[m.x0, m.y1, 0], [m.x0, m.y1, m.eave], [m.x1, m.y1, m.eave], [m.x1, m.y1, 0]]),
      L([[m.x1, m.y1, m.eave], [m.x1, ym, m.ridge], [m.x1, m.y0, m.eave], [m.x1, m.y0, 0]]), L([[m.x0, m.y1, m.eave], [m.x0, ym, m.ridge], [m.x1, ym, m.ridge]]),
      L([[g.x0, g.y1, g.h], [g.x1, g.y1, g.h], [g.x1, g.y0, g.h], [g.x0, g.y0, g.h]]), L([[g.x1, g.y1, 0], [g.x1, g.y1, g.h]]), L([[g.x1, g.y0, 0], [g.x1, g.y0, g.h]]), L([[g.x0, g.y1, 0], [g.x1, g.y1, 0], [g.x1, g.y0, 0]]),
      ...[[172, 222, 50, 108], [384, 434, 50, 108], [172, 222, 142, 196], [275, 325, 142, 196], [384, 434, 142, 196], [246, 284, 0, 94]].map(([a, b, c, d]) => L([[a, m.y1, c], [b, m.y1, c], [b, m.y1, d], [a, m.y1, d], [a, m.y1, c]]))
    ];
    const f = fouille, tour = L([[f.x0, f.y0, 3], [f.x1, f.y0, 3], [f.x1, f.y1, 3], [f.x0, f.y1, 3], [f.x0, f.y0, 3]]), tete = project(66, 392, 67);
    let s = '<defs><radialGradient id="terrassement-lueur"><stop stop-color="#fff"/><stop offset=".25" stop-color="#8fbaff"/><stop offset="1" stop-color="#5b9bff" stop-opacity="0"/></radialGradient></defs>';
    s += `<g class="terrassement-laser" aria-hidden="true"><path class="terrassement-rayon" d="M${fmt(tete.x)} ${fmt(tete.y)}L${P(f.x0, f.y1, 3)}"/><path data-terrassement-laser="" pathLength="1" d="${tour}"/><circle cx="${fmt(tete.x)}" cy="${fmt(tete.y)}" r="16" fill="url(#terrassement-lueur)"/></g>`;
    s += `<g class="terrassement-maison" aria-hidden="true">${traits.map(d => `<path pathLength="1" d="${d}"/>`).join('')}</g>`;
    s += '<g class="networks-annotations" aria-hidden="true">';
    s += label(f.x0, 200, 3, -96, -46, 'NIVEAU DE RÉFÉRENCE', 'terrassement-l-niveau');
    s += label(690, 150, 58, 34, -78, 'TERRE VÉGÉTALE', 'terrassement-l-terre');
    s += label(250, 110, f.fond, 10, -190, 'FOND DE FOUILLE', 'terrassement-l-fond');
    s += label(m.x1, ym, m.ridge, 70, -6, 'FUTURE MAISON', 'terrassement-l-maison');
    s += label(760, 330, -90, 40, 74, 'TERRAIN NATUREL', '');
    return s + '</g>';
  }
  const copy = [
    ['PRÉPARER', 'Avant la maison, le terrain. Préparer l’implantation, les niveaux et l’accès au chantier.'],
    ['CREUSER', 'Ouvrir les terres et préparer l’assise de la future maison. Chaque mouvement donne forme au terrain.'],
    ['ÉVACUER', 'Charger les déblais dans la benne. Le terrain se dégage, le chantier avance.']
  ];

  /* Le bras voulu ou, tant que son image manque (ou sur un téléphone, qui en charge une sur deux), le plus proche dans le cycle. */
  function brasPret(bras, pret) {
    if (pret['p' + bras]) return bras;
    if (/^x\d/.test(bras)) { const i = Number(bras.slice(1)); for (let d = 1; d <= NP / 2; d++) for (const k of [i - d, i + d]) { const nom = `x${String(((k % NP) + NP) % NP).padStart(2, '0')}`; if (pret['p' + nom]) return nom; } }
    return pret.pxr ? 'xr' : null;
  }

  /* --- Peinture : le sol ne se repeint que lorsqu'il change ; la pelle a son propre calque. ------------------------------ */
  function peindre(refs) {
    const { sol, engin, state } = refs, set = refs.compact ? 'tel' : 'ord';
    if (!IMAGES || !sol || !sol.getContext || !state) return;
    const info = IMAGES[set], pret = refs.sets[set];
    if (!pret || !pret.d00) return;
    for (const c of [sol, engin]) if (c.width !== info.w || c.height !== info.h) { c.width = info.w; c.height = info.h; refs.cle = ''; refs.zone = null; }
    const pretes = nom => pret[nom] && (!info.images[nom][0] || pret[info.images[nom][0]]);
    const proche = nom => {
      if (pretes(nom)) return nom;
      const lettre = nom[0], n = Number(nom.slice(1));
      for (let d = 1; d <= 16; d++) for (const k of [n - d, n + d]) { const autre = lettre + String(k).padStart(2, '0'); if (info.images[autre] && pretes(autre)) return autre; }
      return lettre === 'e' && pretes('d08') ? 'd08' : null;
    };
    const couches = terrain(state).map(([nom, alpha]) => [proche(nom), alpha]).filter(([nom]) => nom);
    const cle = set + couches.map(([nom, alpha]) => nom + Math.round(alpha * 40)).join();
    if (cle !== refs.cle && couches.length) {
      refs.cle = cle;
      const ctx = refs.ctxSol || (refs.ctxSol = sol.getContext('2d'));
      ctx.clearRect(0, 0, info.w, info.h);
      let fond = null;
      couches.forEach(([nom, alpha]) => {
        const [base, x, y] = info.images[nom];
        ctx.globalAlpha = alpha;
        if (base !== null && nom[0] !== 'b') { const b = base || nom; if (b !== fond) { ctx.drawImage(pret[b], 0, 0); if (alpha === 1) fond = b; } }
        if (base !== '') ctx.drawImage(pret[nom], x, y);
      });
      ctx.globalAlpha = 1;
    }
    if (refs.visuel) refs.visuel.classList.add('pret');
    /* La pelle glisse le long de la fouille : chenilles d'abord, que le camion masque en bas, puis l'ombre dessous, la tourelle et le bras dessus. */
    const k = info.w / Number(viewBoxes[refs.compact ? 'compact' : 'wide'].split(' ')[2]), dx = (state.x - REF) * C * k, dy = (state.x - REF) / 2 * k;
    const bras = brasPret(state.bras, pret), maillon = (((STATIONS[0] - state.x) / IMAGES.maillon % 1) + 1) % 1;
    const chenille = [`c${Math.floor(maillon * 3 + 1e-9) % 3}`, 'c0', 'c1', 'c2'].find(nom => pret[nom]);
    const ctx = refs.ctxEngin || (refs.ctxEngin = engin.getContext('2d'));
    if (refs.zone) ctx.clearRect(...refs.zone);
    if (!bras || !chenille || !pret.m) { refs.zone = null; return; }
    let z = null;
    for (const [nom, mode, glisse] of [[chenille, 'source-over', 1], ['m', 'destination-out', 0], ['o' + bras, 'destination-over', 1], ['p' + bras, 'source-over', 1]]) {
      const image = pret[nom];
      if (!image) continue;
      const x = info.images[nom][1] + dx * glisse, y = info.images[nom][2] + dy * glisse;
      ctx.globalCompositeOperation = mode; ctx.drawImage(image, x, y);
      if (glisse) z = z ? [Math.min(z[0], x), Math.min(z[1], y), Math.max(z[2], x + image.width), Math.max(z[3], y + image.height)] : [x, y, x + image.width, y + image.height];
    }
    ctx.globalCompositeOperation = 'source-over';
    refs.zone = [Math.floor(z[0]) - 2, Math.floor(z[1]) - 2, Math.ceil(z[2] - z[0]) + 5, Math.ceil(z[3] - z[1]) + 5];
  }

  const mounted = new WeakMap();
  const put = (element, name, value) => { if (element) element.setAttribute(name, String(value)); };
  function mount(section) {
    if (!section || typeof section.querySelector !== 'function') return null;
    if (mounted.has(section)) return mounted.get(section);
    const one = selector => section.querySelector(selector), many = selector => Array.from(section.querySelectorAll(selector));
    const refs = {
      visuel: one('.networks-visuel'), sol: one('.terrassement-sol'), engin: one('.terrassement-engin'), world: one('.networks-world'),
      laser: one('.terrassement-laser'), trait: one('[data-terrassement-laser]'), traits: many('.terrassement-maison path'), silhouette: one('.terrassement-maison'),
      heading: one('[data-earthworks-heading]'), description: one('[data-earthworks-description]'), number: one('[data-earthworks-number]'),
      stops: many('[data-earth-step]'), progress: one('.earthworks-progress > span'), sets: {}, stage: -1, compact: null, actif: false, state: null, cle: '', zone: null
    };
    mounted.set(section, refs);
    render(section, 0, false, false);
    refs.compact = null; refs.actif = true; // les images se chargent au premier vrai rendu : on sait alors si c'est un téléphone
    return refs;
  }
  function render(section, progress, compact = false, reduced = false) {
    const refs = mounted.get(section) || mount(section);
    if (!refs) return null;
    const state = sample(progress);
    refs.state = state;
    if (refs.compact !== Boolean(compact)) {
      refs.compact = Boolean(compact); refs.cle = '';
      put(refs.world, 'viewBox', compact ? viewBoxes.compact : viewBoxes.wide);
      put(refs.world, 'preserveAspectRatio', compact ? 'xMidYMin meet' : 'xMidYMid meet');
      const set = refs.compact ? 'tel' : 'ord';
      if (IMAGES && refs.actif && !refs.sets[set] && refs.sol && refs.sol.getContext && root.CLTCouches) {
        refs.sets[set] = root.CLTCouches.charger({ dossier: `${IMAGES.dossier}${set}/`, version: IMAGES.version, noms: ordre(set), secours: IMAGES.secours, onpret: () => { refs.cle = refs.cle && refs.cle + ' '; peindre(refs); } });
      }
    }
    peindre(refs);
    put(refs.laser, 'opacity', fmt(state.laser)); put(refs.trait, 'stroke-dashoffset', fmt(1 - pas(state.progress, .02, .12)));
    put(refs.silhouette, 'opacity', fmt(Math.min(1, state.maison * 4)));
    refs.traits.forEach((trait, i) => put(trait, 'stroke-dashoffset', fmt(1 - doux(state.maison * 1.9 - i * .06))));
    const reperes = state.maison > .5 ? 'maison' : state.fond > .5 ? 'fond' : state.creuse > 0 ? 'fouille' : state.prep > .75 ? 'terre' : state.laser > .4 ? 'niveau' : 'terrain';
    if (refs.reperes !== reperes) { put(section, 'data-terrassement-reperes', reperes); refs.reperes = reperes; }
    if (refs.progress) refs.progress.style.transform = `scaleX(${state.progress})`;
    if (refs.stage !== state.phase) {
      refs.stage = state.phase;
      if (refs.heading) refs.heading.textContent = copy[state.phase][0];
      if (refs.description) refs.description.textContent = copy[state.phase][1];
      if (refs.number) refs.number.textContent = `0${state.phase + 1}`;
      refs.stops.forEach((element, i) => { element.classList.toggle('active', i === state.phase); put(element, 'aria-pressed', String(i === state.phase)); });
      put(section, 'data-earth-phase', state.phase);
    }
    void reduced;
    return state;
  }
  /* Ordre de chargement : les fonds, la pelle bras levé, une image sur quatre, puis le reste. */
  function ordre(set) {
    const images = IMAGES[set].images, rang = nom => images[nom][0] === '' ? 0 : /^(?:[po]x33|c0|m)$/.test(nom) ? 1 : (Number(nom.replace(/\D/g, '')) || 0) % 4 === 0 ? 2 : (Number(nom.replace(/\D/g, '')) || 0) % 2 === 0 ? 3 : 4;
    return Object.keys(images).sort((a, b) => rang(a) - rang(b));
  }
  const api = { mount, render, sample, terrain, brasPret, ordre, sceneMarkup, project, copy, viewBoxes, maison, garage, fouille, benne, STATIONS, REF, NP, CYCLES, IMAGES, T, stepPositions: [.15, .50, .80], stillPositions: [.15, .55, 1] };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CLTTerrassement = api;
})(typeof globalThis === 'undefined' ? this : globalThis);
