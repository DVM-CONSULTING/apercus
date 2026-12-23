/*
 * Scène VRD : une maison raccordée aux réseaux de la rue, en coupe, en images de synthèse 3D.
 * La mini-pelle ouvre la tranchée → les 4 branchements se posent (eau, électricité, télécom, eaux usées)
 * → la nuit tombe, les réseaux s'allument → lit de sable, grillage avertisseur, remblai, enrobé
 * → allée, haie et jardin. Tout est piloté par le défilement, dans les deux sens : aucun minuteur ici.
 *
 * Les images viennent de tools/vrd-3d/ (Blender) et sont décrites par le manifeste IMAGES ci-dessous, écrit par
 * tools/vrd-3d/convertir.py. Une image = un fond complet + un seul rectangle : ce qui a changé. Le canvas les
 * superpose ; le SVG posé dessus (même projection) porte les étiquettes et les impulsions qui circulent.
 */
(function (root) {
  'use strict';
  const clamp = n => Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
  const ease = n => { const t = clamp(n); return t * t * t * (10 + t * (-15 + 6 * t)); };
  const span = (p, a, b) => ease((p - a) / (b - a));
  const mix = (a, b, t) => a + (b - a) * t;
  const C = Math.sqrt(3) / 2;
  const project = (x, y, z = 0) => ({ x: 640 + (x - y) * C, y: 120 + (x + y) / 2 - z });
  const fmt = n => Number(n.toFixed(2));
  const P = (x, y, z) => { const p = project(x, y, z); return `${fmt(p.x)} ${fmt(p.y)}`; };

  /* Monde (40 unités = 1 m) : parcelle, trottoir, rue ; coupe sur les faces avant (y=650) et droite (x=760).
     Les images sont calculées avec ces mêmes cotes et la même projection : un point project(x, y, z) tombe
     exactement au même endroit sur l'image (tools/vrd-3d/vrd.py). */
  const world = { x: 760, plot: 440, sidewalk: 490, y: 650, bottom: -260 };
  const terrain = { elevation: 0, depth: -world.bottom };
  const house = { x0: 150, x1: 450, y0: 40, y1: 250, eave: 225, ridge: 315 };
  const garage = { x0: 450, x1: 590, y0: 100, y1: 250, h: 108 };
  const houseBase = [[house.x0, house.y0], [house.x1, house.y0], [house.x1, house.y1], [house.x0, house.y1]].map(([x, y]) => project(x, y, terrain.elevation));
  /* Tranchée de branchement (A, privée) et tranchée sous chaussée (B, ouverte sur la coupe avant). */
  const trenchA = { x0: 270, x1: 500, y0: 250, y1: 520, floor: -125 };
  const trenchB = { x0: 120, x1: 700, y0: 520, y1: 650, floor: -230 };
  const colors = { water: '#3f9fe0', power: '#e2493b', telecom: '#4fb36b', drain: '#a5734a' };
  /* Réseaux publics existants, sous la rue (le long de x). */
  const mains = [
    { id: 'water', y: 560, z: -150, r: 11, label: 'CONDUITE D’EAU POTABLE' },
    { id: 'power', y: 578, z: -104, r: 7, label: 'RÉSEAU ÉLECTRIQUE' },
    { id: 'telecom', y: 604, z: -96, r: 6, label: 'FOURREAUX TÉLÉCOM' },
    { id: 'drain', y: 592, z: -192, r: 20, label: 'COLLECTEUR EAUX USÉES' }
  ];
  const manhole = { x: 615, y: 592, r: 26 };

  function roundedRoute(coordinates, radius = 22) {
    const points = coordinates.map(([x, y, z]) => project(x, y, z));
    const flat = [points[0]];
    let d = `M${fmt(points[0].x)} ${fmt(points[0].y)}`;
    for (let i = 1; i < points.length - 1; i++) {
      const a = points[i - 1], b = points[i], c = points[i + 1];
      const before = Math.hypot(b.x - a.x, b.y - a.y);
      const after = Math.hypot(c.x - b.x, c.y - b.y);
      const r = Math.min(radius, before / 2, after / 2);
      const entry = { x: b.x + (a.x - b.x) * r / before, y: b.y + (a.y - b.y) * r / before };
      const exit = { x: b.x + (c.x - b.x) * r / after, y: b.y + (c.y - b.y) * r / after };
      d += `L${fmt(entry.x)} ${fmt(entry.y)}Q${fmt(b.x)} ${fmt(b.y)} ${fmt(exit.x)} ${fmt(exit.y)}`;
      flat.push(entry);
      for (let j = 1; j <= 24; j++) {
        const t = j / 24, u = 1 - t;
        flat.push({ x: u * u * entry.x + 2 * u * t * b.x + t * t * exit.x, y: u * u * entry.y + 2 * u * t * b.y + t * t * exit.y });
      }
    }
    const last = points[points.length - 1];
    d += `L${fmt(last.x)} ${fmt(last.y)}`;
    flat.push(last);
    const lengths = [0];
    for (let i = 1; i < flat.length; i++) lengths.push(lengths[i - 1] + Math.hypot(flat[i].x - flat[i - 1].x, flat[i].y - flat[i - 1].y));
    return { d, points, flat, lengths, length: lengths[lengths.length - 1] };
  }
  /* Branchements : eau, électricité et télécom arrivent de la rue ; les eaux usées repartent vers le collecteur. */
  const routeDefinitions = [
    { id: 'water', color: colors.water, label: 'Eau', start: .185, end: .235,
      coordinates: [[300, 560, -139], [300, 505, -112], [300, 250, -112], [300, 250, 34]] },
    { id: 'power', color: colors.power, label: 'Électricité', start: .235, end: .285,
      coordinates: [[322, 578, -97], [322, 505, -95], [322, 250, -95], [322, 250, 52]] },
    { id: 'telecom', color: colors.telecom, label: 'Télécom', start: .285, end: .335,
      coordinates: [[344, 604, -90], [344, 505, -88], [344, 250, -88], [344, 250, 70]] },
    { id: 'drain', color: colors.drain, label: 'Eaux usées', start: .335, end: .39,
      coordinates: [[372, 250, 22], [372, 250, -100], [372, 505, -120], [372, 592, -172]] }
  ];
  const routes = routeDefinitions.map(route => ({ ...route, ...roundedRoute(route.coordinates) }));
  function pointAlong(route, fraction) {
    const t = clamp(fraction), distance = t * route.length;
    let index = route.lengths.findIndex(length => length >= distance);
    if (index < 1) index = 1;
    const a = route.flat[index - 1], b = route.flat[index];
    const segment = route.lengths[index] - route.lengths[index - 1];
    const f = segment ? (distance - route.lengths[index - 1]) / segment : 0;
    return { x: mix(a.x, b.x, f), y: mix(a.y, b.y, f), angle: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI };
  }

  /* --- Déroulé ------------------------------------------------------------------------------------ */
  const T = { creuse: .16, fosse: .185, nuit: [.44, .52], jour: [.71, .78], remblai: [.785, .93] };
  const NC = 26, NF = 2, NR = 24, NJ = 10; // images de fouille, de lit de pose, de remblai, de jardin
  const pas = (p, a, b) => clamp((p - a) / (b - a));
  /* Niveau du remblai sous la chaussée : lit de sable, pause pour le grillage avertisseur, puis remblai et enrobé. */
  const doux = t => { const u = clamp(t); return u * u * (3 - 2 * u); };
  const niveau = f => f <= 0 ? trenchB.floor : f >= 1 ? 0 : -224 + 158 * doux((f - .04) / .46) + 66 * doux((f - .64) / .36);

  function sample(progress) {
    const p = clamp(progress);
    const activity = span(p, .475, .515) * (1 - span(p, .69, .74));
    const backfill = pas(p, ...T.remblai);
    return {
      progress: p, phase: p < .43 ? 0 : p < .78 ? 1 : 2,
      houseBase: houseBase.map(point => ({ ...point })), terrainElevation: terrain.elevation,
      dig: pas(p, 0, T.creuse), bed: pas(p, T.creuse, T.fosse), backfill, fillLevel: niveau(backfill),
      grillage: doux((backfill - .49) / .14), night: span(p, ...T.nuit) * (1 - span(p, ...T.jour)), garden: pas(p, T.remblai[1], 1),
      networks: routes.map((route, routeIndex) => ({
        id: route.id, draw: pas(p, route.start, route.end),
        particles: Array.from({ length: 3 }, (_, i) => {
          const raw = (p - .43) * 6.8 + i / 3 + routeIndex * .11;
          const fraction = ((raw % 1) + 1) % 1;
          const point = pointAlong(route, fraction);
          const edge = ease(fraction / .065) * ease((1 - fraction) / .065);
          return { ...point, fraction, opacity: activity * edge };
        })
      }))
    };
  }
  /* État fixe des étapes quand les animations sont réduites : jamais de flux en mouvement. */
  function still(progress) {
    const state = sample(progress);
    state.networks.forEach(network => network.particles.forEach(particle => { particle.opacity = 0; }));
    return state;
  }

  /* --- Quelles images superposer ? ----------------------------------------------------------------- */
  const nom = (lettre, n) => lettre + String(n).padStart(2, '0');
  /* Couches à peindre, de bas en haut : { name, alpha } ou { name, route, reveal } (le tuyau avance le long de son tracé). */
  function layers(state) {
    if (state.dig < 1) return [{ name: nom('c', Math.round(state.dig * (NC - 1))), alpha: 1 }];
    if (state.bed < 1) { const i = Math.floor(state.bed * (NF + 2)); return [{ name: i === 0 ? nom('c', NC - 1) : i > NF ? 'p0' : `f${i}`, alpha: 1 }]; }
    if (state.backfill > 0) {
      const r = Math.round(state.backfill * NR), base = { name: r === 0 ? 'p4' : nom('r', r), alpha: 1 };
      if (state.garden <= 0) return [base];
      const x = state.garden * NJ, i = Math.min(NJ, Math.floor(x + 1e-9)), f = x - i, list = [{ name: i === 0 ? nom('r', NR) : nom('j', i), alpha: 1 }];
      if (i < NJ && f > .02) list.push({ name: nom('j', i + 1), alpha: f });
      return list;
    }
    const laid = state.networks.filter(network => network.draw >= 1).length;
    const list = [{ name: `p${laid}`, alpha: 1 }];
    const current = state.networks[laid];
    if (current && current.draw > 0) list.push({ name: `p${laid + 1}`, route: laid, reveal: current.draw, alpha: 1 });
    if (state.night > 0) list.push({ name: 'nuit', alpha: state.night });
    return list;
  }
  /*IMAGES*/ const IMAGES = {"dossier":"assets/vrd/","version":"4dadb5a5","ord":{"w":1280,"h":1160,"images":{"c00":["",0,0],"c01":["c00",118,392],"c02":["c00",118,392],"c03":["c00",118,392],"c04":["c00",118,392],"c05":["c00",118,392],"c06":["c00",118,392],"c07":["c00",118,392],"c08":["c00",118,392],"c09":["c00",118,392],"c10":["c00",98,392],"c11":["c00",98,392],"c12":["c00",98,392],"c13":["c00",98,392],"c14":["c00",98,392],"c15":["c00",98,392],"c16":["c00",98,392],"c17":["c00",98,392],"c18":["c00",98,392],"c19":["c00",98,392],"c20":["p4",10,392],"c21":["p4",10,392],"c22":["p4",10,392],"c23":["p4",10,392],"c24":["p4",10,392],"c25":["p4",10,392],"f1":["p4",122,392],"f2":["p4",122,392],"p0":["p4",10,0],"p1":["p4",122,392],"p2":["p4",122,392],"p3":["p4",122,392],"p4":["",0,0],"r01":["p4",128,392],"r02":["p4",126,392],"r03":["p4",126,392],"r04":["p4",124,392],"r05":["p4",122,392],"r06":["p4",122,392],"r07":["p4",120,392],"r08":["p4",120,392],"r09":["r24",98,334],"r10":["r24",98,334],"r11":["r24",98,334],"r12":["r24",98,334],"r13":["r24",98,334],"r14":["r24",98,334],"r15":["r24",98,334],"r16":["r24",98,334],"r17":["r24",98,334],"r18":["r24",98,334],"r19":["r24",98,334],"r20":["r24",98,334],"r21":["r24",98,334],"r22":["r24",98,334],"r23":["r24",98,334],"r24":["",0,0],"j01":["r24",10,0],"j02":["r24",10,0],"j03":["r24",10,0],"j04":["r24",10,0],"j05":["r24",10,0],"j06":["r24",10,0],"j07":["j10",10,0],"j08":["j10",10,0],"j09":["j10",10,0],"j10":["",0,0],"nuit":["",0,0]}},"tel":{"w":810,"h":772,"images":{"c00":["",0,0],"c01":["c00",0,282],"c03":["c00",0,282],"c05":["c00",0,282],"c07":["c00",0,282],"c09":["c00",0,282],"c11":["c00",0,282],"c13":["c00",0,282],"c15":["c00",0,282],"c17":["c00",0,282],"c19":["c00",0,282],"c21":["p4",0,0],"c23":["p4",0,0],"c25":["p4",0,0],"f1":["p4",0,282],"f2":["p4",0,282],"p0":["p4",0,0],"p1":["p4",0,282],"p2":["p4",0,282],"p3":["p4",0,282],"p4":["",0,0],"r02":["p4",0,282],"r04":["p4",0,282],"r06":["p4",0,282],"r08":["p4",0,282],"r10":["r24",0,0],"r12":["p4",0,282],"r14":["p4",0,282],"r16":["r24",0,0],"r18":["r24",0,0],"r20":["r24",0,0],"r22":["r24",0,0],"r24":["",0,0],"j01":["r24",0,0],"j02":["r24",0,0],"j03":["r24",0,0],"j04":["r24",0,0],"j05":["r24",0,0],"j06":["r24",0,0],"j07":["j10",0,0],"j08":["j10",0,0],"j09":["j10",0,0],"j10":["",0,0],"nuit":["",0,0]}}}; /*FIN*/
  const viewBoxes = { wide: '50 -68 1280 1160', compact: '150 -66 1080 1030' };
  const cadre = set => viewBoxes[set === 'tel' ? 'compact' : 'wide'].split(' ').map(Number);

  /* --- Dessin posé sur l'image : étiquettes et impulsions -------------------------------------------- */
  const label = (x, y, z, dx, dy, text, cls) => {
    const a = project(x, y, z);
    /* dx nul : l'étiquette est centrée au-dessus de l'objet. */
    if (!dx) return `<g class="networks-label"><path d="M${fmt(a.x)} ${fmt(a.y)}V${fmt(a.y + dy)}"/><circle cx="${fmt(a.x)}" cy="${fmt(a.y)}" r="3.5"/><text x="${fmt(a.x)}" y="${fmt(a.y + dy - 9)}" text-anchor="middle">${text}</text></g>`;
    const bx = a.x + dx, by = a.y + dy, anchor = dx < 0 ? 'end' : 'start';
    return `<g class="networks-label${cls ? ' ' + cls : ''}"><path d="M${fmt(a.x)} ${fmt(a.y)}L${fmt(bx)} ${fmt(by)}H${fmt(bx + (dx < 0 ? -14 : 14))}"/><circle cx="${fmt(a.x)}" cy="${fmt(a.y)}" r="3.5"/><text x="${fmt(bx + (dx < 0 ? -20 : 20))}" y="${fmt(by + 5)}" text-anchor="${anchor}">${text}</text></g>`;
  };
  function sceneMarkup() {
    let s = '<defs>' + routes.map(route => `<radialGradient id="networks-lueur-${route.id}"><stop stop-color="#fff"/><stop offset=".22" stop-color="${lueurs[route.id]}" stop-opacity=".95"/><stop offset=".55" stop-color="${lueurs[route.id]}" stop-opacity=".32"/><stop offset="1" stop-color="${lueurs[route.id]}" stop-opacity="0"/></radialGradient>`).join('') + '</defs>';
    s += '<g class="networks-flows" aria-hidden="true">' + routes.map(route => `<g data-networks-flow="${route.id}"></g>`).join('') + '</g>';
    s += '<g class="networks-annotations" aria-hidden="true">';
    s += label(135, 578, -98, -120, -24, 'RÉSEAU ÉLECTRIQUE', 'networks-label-open');
    s += label(136, 610, -96, -84, 18, 'FOURREAUX TÉLÉCOM', 'networks-label-open');
    s += label(150, 566, -150, -112, 104, 'CONDUITE D’EAU POTABLE', 'networks-label-open');
    s += label(180, 604, -192, -104, 96, 'COLLECTEUR EAUX USÉES', 'networks-label-open');
    s += label(manhole.x + 18, manhole.y + 18, -150, 96, 116, 'REGARD DE VISITE', 'networks-label-open');
    s += label(198, 420, 78, 0, -38, 'COFFRET ÉLECTRIQUE', '');
    s += label(trenchB.x0 + 60, world.y, -61, -150, 34, 'GRILLAGE AVERTISSEUR', 'networks-label-net');
    s += label(trenchB.x0 + 90, world.y, -160, -120, 80, 'LIT DE SABLE', 'networks-label-sand');
    s += label(world.x, 300, -90, 40, 74, 'TERRAIN NATUREL', '');
    return s + '</g>';
  }
  const lueurs = { water: '#58b6ff', power: '#ff6a55', telecom: '#5fe88a', drain: '#ffa25e' };

  const copy = [
    ['RACCORDER', 'La tranchée s’ouvre, les réseaux de la rue apparaissent. Eau, électricité, télécom, eaux usées : chaque branchement trouve son chemin jusqu’à la maison.'],
    ['FAIRE CIRCULER', 'L’eau arrive, le courant passe, la fibre s’allume, les eaux usées repartent vers le collecteur. Chaque réseau à sa place, à sa profondeur.'],
    ['AMÉNAGER', 'Lit de sable, puis grillage avertisseur : un filet de couleur qui signale chaque réseau aux futurs terrassiers. Remblai, enrobé : la tranchée se referme, l’allée, la haie et le jardin terminent le chantier.']
  ];
  const mounted = new WeakMap();
  const put = (element, name, value) => { if (element) element.setAttribute(name, String(value)); };

  /* --- Chargement : les fonds d'abord, puis une image sur quatre, puis le reste ----------------------- */
  function ordre(set) {
    const names = Object.keys(IMAGES[set].images), fonds = names.filter(name => !IMAGES[set].images[name][0]);
    const rang = name => fonds.includes(name) ? 0 : /^p/.test(name) ? 1 : Number(name.slice(1)) % 4 === 0 ? 2 : Number(name.slice(1)) % 2 === 0 ? 3 : 4;
    return names.slice().sort((a, b) => rang(a) - rang(b));
  }
  function charger(refs, set) {
    if (!IMAGES || refs.sets[set] || typeof Image === 'undefined') return;
    const pret = refs.sets[set] = {}, format = refs.format;
    /* Navigateur sans AVIF : les cinq fonds en WebP suffisent à raconter les étapes. */
    const file = format === 'avif' ? ordre(set) : ordre(set).filter(name => !IMAGES[set].images[name][0]);
    const suivante = () => {
      const name = file.shift();
      if (!name) return;
      const image = new Image();
      const fini = pixels => { if (pixels) { pret[name] = pixels; peindre(refs); } suivante(); };
      image.decoding = 'async';
      /* Pixels gardés décodés (ImageBitmap) : le défilement n'attend jamais un décodage. */
      image.onload = () => (typeof createImageBitmap === 'function' ? createImageBitmap(image).then(fini, () => fini(image)) : fini(image));
      image.onerror = () => {
        if (refs.format === 'avif' && format === 'avif' && !Object.keys(pret).length) { refs.format = 'webp'; refs.sets = {}; charger(refs, set); return; }
        if (refs.format === format) fini(null);
      };
      image.src = `${IMAGES.dossier}${set}/${name}.${format}?v=${IMAGES.version}`;
    };
    for (let i = 0; i < 5; i++) suivante();
  }
  /* L'image voulue ou, tant qu'elle n'est pas là, la plus proche de la même suite. */
  function proche(set, pret, name, secours) {
    const la = n => { const image = IMAGES[set].images[n]; return image && pret[n] && (!image[0] || pret[image[0]]); };
    if (la(name)) return name;
    const suite = name[0], n = Number(name.slice(1));
    if (/^[pf]\d$/.test(name)) return secours && la('p4') ? 'p4' : null;
    if (!/^[crj]\d\d$/.test(name)) return null;
    for (let d = 1; d < 26; d++) for (const k of [n - d, n + d]) if (k >= 0 && la(nom(suite, k))) return nom(suite, k);
    return null;
  }
  /* Bande de part et d'autre du tracé déjà parcouru : le tuyau n'apparaît que là. */
  function bande(ctx, route, reveal, k, vx, vy) {
    const fin = reveal * route.length, points = route.flat.filter((_, i) => route.lengths[i] < fin);
    points.push(pointAlong(route, reveal));
    /* Un peu en arrière du départ : le collier ou la traversée du mur vient avec le tuyau. */
    const [d0, d1] = route.flat, recul = 30 / (Math.hypot(d1.x - d0.x, d1.y - d0.y) || 1);
    points.unshift({ x: d0.x - (d1.x - d0.x) * recul, y: d0.y - (d1.y - d0.y) * recul });
    const demi = 23, bord = sens => points.map((point, i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      return [point.x - sens * demi * (b.y - a.y) / l, point.y + sens * demi * (b.x - a.x) / l];
    });
    ctx.beginPath();
    [...bord(1), ...bord(-1).reverse()].forEach(([x, y], i) => (i ? ctx.lineTo((x - vx) * k, (y - vy) * k) : ctx.moveTo((x - vx) * k, (y - vy) * k)));
    ctx.closePath();
  }
  function peindre(refs) {
    const { canvas, state } = refs;
    if (!IMAGES || !canvas || !canvas.getContext || !state) return;
    const set = refs.compact ? 'tel' : 'ord', info = IMAGES[set], pret = refs.sets[set];
    if (!pret) return;
    const couches = layers(state).map(couche => ({ ...couche, name: proche(set, pret, couche.name, refs.format === 'webp') })).filter((couche, i) => couche.name || i === 0);
    if (!couches[0].name) return;
    const cle = set + couches.map(couche => `${couche.name}:${Math.round(couche.alpha * 48)}:${couche.reveal ? couche.reveal.toFixed(3) : ''}`).join('|');
    if (cle === refs.cle) return;
    refs.cle = cle;
    if (canvas.width !== info.w || canvas.height !== info.h) { canvas.width = info.w; canvas.height = info.h; refs.fond = null; }
    const ctx = refs.ctx || (refs.ctx = canvas.getContext('2d'));
    const [dessous, ...dessus] = couches, [base, x, y] = info.images[dessous.name], fond = base || dessous.name;
    const cadreDe = name => base ? { x, y, r: x + pret[name].width, b: y + pret[name].height } : { x: 0, y: 0, r: 0, b: 0 };
    /* Même fond que l'image d'avant : on ne repeint que le rectangle qui change. */
    const zone = cadreDe(dessous.name), avant = refs.zone;
    ctx.save();
    if (refs.fond === fond && avant && !dessus.length) {
      const g = Math.min(zone.x, avant.x), h = Math.min(zone.y, avant.y);
      ctx.beginPath(); ctx.rect(g, h, Math.max(zone.r, avant.r) - g, Math.max(zone.b, avant.b) - h); ctx.clip();
    }
    ctx.clearRect(0, 0, info.w, info.h);
    ctx.drawImage(pret[fond], 0, 0);
    if (base) ctx.drawImage(pret[dessous.name], x, y);
    ctx.restore();
    dessus.forEach(couche => {
      const [autre, ax, ay] = info.images[couche.name];
      ctx.save();
      ctx.globalAlpha = couche.alpha;
      if (couche.route !== undefined) {
        const [vx, vy, vw] = cadre(set);
        bande(ctx, routes[couche.route], couche.reveal, info.w / vw, vx, vy);
        ctx.clip();
      }
      if (autre && (autre !== fond || couche.route !== undefined)) ctx.drawImage(pret[autre], 0, 0);
      ctx.drawImage(pret[couche.name], ax, ay);
      ctx.restore();
    });
    refs.fond = dessus.length ? null : fond; refs.zone = zone;
    if (refs.visuel) refs.visuel.classList.toggle('pret', true);
  }

  function mount(section) {
    if (!section || typeof section.querySelector !== 'function') return null;
    if (mounted.has(section)) return mounted.get(section);
    const one = selector => section.querySelector(selector);
    const many = selector => Array.from(section.querySelectorAll(selector));
    const refs = {
      world: one('.networks-world'), canvas: one('.networks-canvas'), visuel: one('.networks-visuel'),
      heading: one('[data-networks-heading]'), description: one('[data-networks-description]'),
      number: one('[data-networks-number]'), stops: many('[data-network-step]'), progress: one('.networks-progress > span'),
      routes: routes.map(route => ({ id: route.id, flows: one(`[data-networks-flow="${route.id}"]`) })),
      sets: {}, format: 'avif', actif: false, fond: null, zone: null, stage: -1, compact: null, reduced: null, state: null, cle: ''
    };
    mounted.set(section, refs);
    refs.routes.forEach(route => {
      /* Une impulsion de lumière : traînée allongée dans le sens du tuyau, cœur blanc. */
      if (route.flows) route.flows.innerHTML = [0, 1, 2].map(() => `<g class="networks-flow-token" opacity="0"><ellipse cx="-16" rx="46" ry="13" fill="url(#networks-lueur-${route.id})" opacity=".75"/><circle r="17" fill="url(#networks-lueur-${route.id})"/></g>`).join('');
      route.tokens = route.flows ? Array.from(route.flows.children) : [];
    });
    render(section, 0, false, false);
    refs.compact = null; refs.actif = true; // les images se chargent au premier vrai rendu : on sait alors si c'est un téléphone
    return refs;
  }
  function render(section, progress, compact = false, reduced = false) {
    const refs = mounted.get(section) || mount(section);
    if (!refs) return null;
    const state = reduced ? still(progress) : sample(progress);
    refs.state = state;
    refs.routes.forEach((route, index) => route.tokens.forEach((element, i) => {
      const particle = state.networks[index].particles[i];
      put(element, 'transform', `translate(${fmt(particle.x)} ${fmt(particle.y)}) rotate(${fmt(particle.angle)})`);
      put(element, 'opacity', fmt(particle.opacity));
    }));
    // La préférence du corps de page fixe la hauteur ; cette classe ne fait qu'apaiser les indices visuels.
    if (refs.reduced !== Boolean(reduced)) {
      section.classList.toggle('networks-static', Boolean(reduced));
      refs.reduced = Boolean(reduced);
    }
    if (refs.compact !== Boolean(compact)) {
      put(refs.world, 'viewBox', compact ? viewBoxes.compact : viewBoxes.wide);
      put(refs.world, 'preserveAspectRatio', compact ? 'xMidYMin meet' : 'xMidYMid meet');
      refs.compact = Boolean(compact);
      refs.cle = '';
      if (refs.actif && refs.canvas && refs.canvas.getContext) charger(refs, refs.compact ? 'tel' : 'ord');
    }
    peindre(refs);
    /* Une étiquette n'apparaît que lorsque la chose qu'elle nomme est visible. */
    const reperes = state.backfill >= .5 ? 'grillage' : state.backfill > .12 ? 'sable' : state.dig > .8 ? 'fouille' : 'terrain';
    if (refs.reperes !== reperes) { put(section, 'data-networks-reperes', reperes); refs.reperes = reperes; }
    if (refs.progress) refs.progress.style.transform = `scaleX(${clamp(progress)})`;
    if (refs.stage !== state.phase) {
      const phase = state.phase;
      if (refs.heading) refs.heading.textContent = copy[phase][0];
      if (refs.description) refs.description.textContent = copy[phase][1];
      if (refs.number) refs.number.textContent = String(phase + 1).padStart(2, '0');
      refs.stops.forEach((element, i) => {
        element.classList.toggle('active', i === phase);
        put(element, 'aria-pressed', String(i === phase));
      });
      put(section, 'data-network-phase', phase);
      refs.stage = phase;
    }
    return state;
  }
  const api = { mount, render, sample, still, layers, ordre, sceneMarkup, pointAlong, project, terrain, houseBase, house, garage, trenchA, trenchB, mains, manhole, routes, colors, viewBoxes, copy, IMAGES,
    stepPositions: [.40, .62, .99], stillPositions: [.42, .62, 1] };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CLTNetworks = api;
})(typeof globalThis === 'undefined' ? this : globalThis);
