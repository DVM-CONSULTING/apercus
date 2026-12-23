/*
 * « En route avec CLT » : entre le départ et la livraison, la route vue du ciel.
 * Le porte-engins (pelle chargée) sort de derrière le titre, prend le virage, descend la route à droite au
 * rythme du défilement, puis sort entièrement par le bas ; les quatre étapes s'affichent une à une à gauche.
 * Calculs purs (sample) testés ; les images sont posées au chargement (décoratives, aria-hidden).
 *
 * Images (assets/route/, 23 décembre 2026) : camion, pelle et paysage modélisés et calculés en 3D par tools/route-3d/
 * (Blender, textures et arbres Poly Haven, licence CC0). Aucune photo truquée : ce sont des illustrations, déclarées comme telles.
 * Échelle : 25 unités du dessin = 1 mètre. Le camion roule dans SA voie (axe = le tracé), la chaussée est décalée vers sa gauche.
 */
(function (root) {
  'use strict';
  const clamp = n => Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
  const ease = n => { const t = clamp(n); return t * t * t * (10 + t * (-15 + 6 * t)); };
  const mix = (a, b, t) => a + (b - a) * t;
  const ROAD_X = 1200, ROAD_W = 150, WORLD_W = 1600, WORLD_H = 4300, VIEW_W = 1400;
  /* Tracé : arrivée par la gauche (sous le bloc de titre), virage, puis longue descente verticale
     qui dépasse le bas du monde visible : le camion sort de derrière le titre et quitte la route par le bas. */
  const OUT = 400;
  function buildPath() {
    const pts = [];
    for (let x = -600; x <= 520; x += 20) pts.push({ x, y: 230 });
    const p0 = { x: 520, y: 230 }, c1 = { x: 940, y: 230 }, c2 = { x: ROAD_X, y: 330 }, p3 = { x: ROAD_X, y: 700 };
    for (let i = 1; i <= 60; i++) {
      const t = i / 60, u = 1 - t;
      pts.push({ x: u * u * u * p0.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * p3.x,
        y: u * u * u * p0.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * p3.y });
    }
    for (let y = 720; y <= WORLD_H + OUT; y += 20) pts.push({ x: ROAD_X, y });
    const lengths = [0];
    for (let i = 1; i < pts.length; i++) lengths.push(lengths[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    const d = `M${pts.map(p => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}`;
    return { pts, lengths, length: lengths[lengths.length - 1], d };
  }
  const path = buildPath();
  // Camion long de 390 unités (15,6 m, −195 à +195 autour de son centre). Départ : l'avant à x = 715, juste caché sous le
  // panneau de texte (opaque jusqu'à x ≈ 816). Arrivée : l'arrière sous le bas du monde.
  const START = 520 + 600, END = path.length - (OUT - 200);
  function pointAt(distance) {
    const L = Math.max(0, Math.min(path.length, distance));
    let i = path.lengths.findIndex(v => v >= L);
    if (i < 1) i = 1;
    const a = path.pts[i - 1], b = path.pts[i], seg = path.lengths[i] - path.lengths[i - 1];
    const f = seg ? (L - path.lengths[i - 1]) / seg : 0;
    return { x: mix(a.x, b.x, f), y: mix(a.y, b.y, f), angle: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI };
  }
  const steps = 4;
  /** État de la section pour une progression 0..1 et un écran (largeur, hauteur). */
  function sample(progress, width = 1440, height = 900) {
    const p = clamp(progress);
    const compact = width <= 720;
    const distance = mix(START, END, p);
    const truck = pointAt(distance);
    const viewW = compact ? 860 : VIEW_W;
    const viewX = compact ? ROAD_X - viewW * .78 : WORLD_W - VIEW_W;
    const viewH = viewW * (height > 0 && width > 0 ? height / width : .625);
    const cameraY = Math.max(0, Math.min(WORLD_H - viewH, truck.y - viewH * .52));
    const active = Math.min(steps - 1, Math.floor(p * steps));
    const opacities = Array.from({ length: steps }, (_, i) => {
      const a = i / steps, b = (i + 1) / steps;
      const fadeIn = i === 0 ? 1 : ease((p - a - .002) / .028);
      const fadeOut = i === steps - 1 ? 1 : 1 - ease((p - b + .030) / .028); // l'un s'efface avant que l'autre arrive
      return clamp(Math.min(fadeIn, fadeOut));
    });
    return { progress: p, distance, truck, viewBox: [viewX, cameraY, viewW, viewH], active, opacities };
  }
  /* Repères le long de la route, à l'endroit où le camion passe pour chaque étape. */
  const markers = Array.from({ length: steps }, (_, i) => {
    // Repère sur le bord de la route, du côté du texte, quelle que soit la direction du tracé.
    const at = pointAt(mix(START, END, (i + .5) / steps)), r = at.angle * Math.PI / 180, d = ROAD_W / 2 + 22;
    return { x: at.x - Math.sin(r) * d, y: at.y + Math.cos(r) * d, angle: at.angle };
  });
  const api = { sample, pointAt, path, markers, steps, ROAD_X, ROAD_W, WORLD_W, WORLD_H, START, END };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.CLTRoute = api;

  /* --- Mise en scène ------------------------------------------------------------------------- */
  const section = document.getElementById('en-route');
  if (!section) return;
  const M = 25, LANE = 26; // pixels ou unités par mètre : dessin de l'ordinateur, bande du téléphone
  const DOSSIER = 'assets/route/';
  // Cadres des images calculées, en mètres (voir tools/route-3d/) : corps 17,4 × 3,7 ; ombre 30 × 13, centrées sur le camion.
  const camion = k => `<div class="rc-ombres"><img class="rc-ombre rc-droite" src="${DOSSIER}ombre-droite.webp" alt="" style="${boite(30, 13, k)}"><img class="rc-ombre rc-bas" src="${DOSSIER}ombre-bas.webp" alt="" style="${boite(30, 13, k)}"></div>
    <div class="rc-caisse"><img class="rc-corps rc-droite" src="${DOSSIER}corps-droite.webp" alt="" style="${boite(17.4, 3.7, k)}"><img class="rc-corps rc-bas" src="${DOSSIER}corps-bas.webp" alt="" style="${boite(17.4, 3.7, k)}">
      ${[[5.05, .78, 'a'], [5.05, -.78, 'b']].map(([x, y, c]) => `<i class="rc-gyro rc-gyro-${c}" style="${boite(2.6, 2.6, k, x, -y)}"></i>`).join('')}
      ${[-1.01, 1.01].map(y => `<i class="rc-stop" style="${boite(1.5, 1.1, k, -8.15, y)}"></i>`).join('')}</div>`;
  function boite(w, h, k, x = 0, y = 0) { return `left:${((x - w / 2) * k).toFixed(1)}px;top:${((y - h / 2) * k).toFixed(1)}px;width:${(w * k).toFixed(1)}px;height:${(h * k).toFixed(1)}px`; }
  const image2 = (nom, style) => `<picture><source type="image/avif" srcset="${DOSSIER}${nom}.avif"><img src="${DOSSIER}${nom}.webp" alt="" decoding="async" style="${style}"></picture>`;
  const media = matchMedia('(prefers-reduced-motion: reduce)'), etroit = matchMedia('(max-width: 720px)');
  const still = () => media.matches || document.body.classList.contains('motion-reduced');
  const RX = root.CLTRealisme ? root.CLTRealisme.routeModel(api) : null; // physique du camion (realisme.js)
  const items = Array.from(section.querySelectorAll('[data-route-step]'));
  const meter = section.querySelector('.route-progress > span');
  const sticky = section.querySelector('.route-sticky');
  let vue = null, bande = null;

  /* Ordinateur : le monde (1600 × 4300) est un plan d'images déplacé et mis à l'échelle par la carte graphique. */
  const TRANCHES = [['paysage-1', 0, 1440], ['paysage-2', 1440, 1440], ['paysage-3', 2880, 1420]];
  // Deux voitures en face, sur l'autre voie : position en fonction de la progression (donc réversible).
  const VOITURES = [{ p: .40, y: 1650 }, { p: .78, y: 3350 }], VX = ROAD_X + 3.5 * M;
  function monterVue() {
    const n = document.createElement('div');
    n.className = 'route-vue'; n.setAttribute('aria-hidden', 'true');
    n.innerHTML = `<div class="route-plan">
      ${TRANCHES.map(([nom, y, h]) => image2(nom, `left:640px;top:${y}px;width:960px;height:${h}px`)).join('')}
      ${VOITURES.map(() => `<img class="route-voiture" src="${DOSSIER}voiture.webp" alt="" style="${boite(5.4, 6.8, M, .5, -.2)}">`).join('')}
      <div class="route-camion">${camion(M)}</div>
      ${(RX ? RX.puffs : []).map(() => '<i class="route-fumee"></i>').join('')}
      ${image2('arbres', 'left:950px;top:0;width:550px;height:4300px')}
      ${markers.map((m, i) => `<b class="route-borne mono" style="left:${m.x.toFixed(0)}px;top:${m.y.toFixed(0)}px">0${i + 1}</b>`).join('')}
    </div><div class="route-nuages"></div>`;
    sticky.prepend(n);
    const q = c => n.querySelector(c), qa = c => Array.from(n.querySelectorAll(c));
    return { n, plan: q('.route-plan'), camion: q('.route-camion'), caisse: q('.rc-caisse'), bas: qa('.rc-bas'), ombreDroite: q('.rc-ombre.rc-droite'), stops: qa('.rc-stop'), voitures: qa('.route-voiture'), fumees: qa('.route-fumee'), nuages: q('.route-nuages') };
  }
  /* Téléphone : une bande de route à droite ; le camion y reste à l'écran, le sol et les arbres défilent avec la page. */
  function monterBande() {
    const n = document.createElement('div');
    n.className = 'route-lane'; n.setAttribute('aria-hidden', 'true');
    n.innerHTML = `<div class="rl-sol"></div><div class="route-lane-truck"><div class="rl-suivi">${camion(LANE)}</div></div><div class="rl-arbres"></div>`;
    sticky.append(n);
    return { n, suivi: n.querySelector('.rl-suivi'), stops: Array.from(n.querySelectorAll('.rc-stop')) };
  }
  // Gyrophares, nuages : animations CSS, seulement quand la section est à l'écran.
  if ('IntersectionObserver' in root) new IntersectionObserver(e => section.classList.toggle('route-active', e[0].isIntersecting)).observe(section);
  else section.classList.add('route-active');

  let frame = 0, shown = -1, avantP = null, avantT = 0, frein = 0;
  /** Feux stop : ils s'allument quand le camion ralentit (progression ou défilement qui freine), s'éteignent en douceur. */
  function allumer(stops, v) { stops.forEach(s => { s.style.opacity = v.toFixed(2); }); }
  function paintVue(quiet) {
    if (!vue) vue = monterVue();
    const rect = section.getBoundingClientRect(), travel = Math.max(1, section.offsetHeight - innerHeight);
    const w = vue.n.clientWidth || innerWidth, h = vue.n.clientHeight || innerHeight;
    const p = quiet ? .62 : clamp(-rect.top / travel);
    const state = (RX && !quiet ? RX.sample : sample)(p, w, h);
    const [vx, vy, vw] = state.viewBox, k = w / vw;
    vue.plan.style.transform = `scale(${k.toFixed(5)}) translate3d(${(-vx).toFixed(1)}px,${(-vy).toFixed(2)}px,0)`;
    const { x, y, angle } = state.truck;
    vue.camion.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) rotate(${angle.toFixed(2)}deg)`;
    vue.caisse.style.transform = RX && !quiet ? `translate3d(${(state.shake * .8).toFixed(2)}px,${(state.roll * .9).toFixed(2)}px,0)` : '';
    // Un seul soleil : la lumière du camion passe de « vers la droite » à « vers le bas » pendant le virage.
    const t = ease((angle - 15) / 60);
    vue.bas.forEach(n => { n.style.opacity = t.toFixed(3); });
    vue.ombreDroite.style.opacity = (1 - t).toFixed(3);
    if (RX && !quiet) {
      const ralentit = (RX.speedAt(p - .004) - RX.speedAt(p + .004)) * 40;
      allumer(vue.stops, clamp(ralentit));
      state.puffs.forEach((pf, i) => { const n = vue.fumees[i], o = pf.opacity; n.style.opacity = o.toFixed(3); if (o > .004) n.style.transform = `translate3d(${pf.x.toFixed(1)}px,${pf.y.toFixed(1)}px,0) scale(${(pf.r / 20).toFixed(3)})`; });
    }
    VOITURES.forEach((c, i) => { vue.voitures[i].style.transform = `translate3d(${VX}px,${(c.y - (p - c.p) * 5200).toFixed(1)}px,0)`; });
    vue.nuages.style.transform = `translate3d(0,${(-p * h * .9).toFixed(1)}px,0)`;
    items.forEach((item, i) => {
      item.style.opacity = quiet ? '' : state.opacities[i].toFixed(3);
      item.style.transform = quiet ? '' : `translate3d(0,${((1 - state.opacities[i]) * (i < state.active ? -30 : 30)).toFixed(1)}px,0)`;
    });
    if (state.active !== shown) {
      items.forEach((item, i) => item.classList.toggle('is-active', i === state.active));
      shown = state.active;
    }
    if (meter) meter.style.transform = `scaleX(${quiet ? 1 : state.progress})`;
  }
  /* Téléphone : la masse du camion. Quand le doigt lance la page, il prend un peu d'avance ; quand elle ralentit,
     il freine (feux stop) et revient à sa place. Petites corrections de volant selon la distance. La boucle s'arrête au repos. */
  let pos = 0, vit = 0, defil = 0;
  function paintBande(time, quiet) {
    if (!bande) bande = monterBande();
    if (vue) items.forEach(item => { item.style.opacity = ''; item.style.transform = ''; });
    if (quiet) { bande.suivi.style.transform = 'rotate(90deg)'; allumer(bande.stops, 0); return false; }
    const dt = Math.min(.05, Math.max(.001, (time - avantT) / 1000)), s = scrollY;
    const v = avantP === null || time - avantT > 200 ? 0 : (s - avantP) / dt;
    avantP = s; avantT = time;
    const lisse = defil + (v - defil) * (1 - Math.exp(-dt / .09));
    const acc = (Math.abs(lisse) - Math.abs(defil)) / dt; defil = lisse;
    const cible = Math.max(-34, Math.min(34, defil * .022));
    vit += ((cible - pos) * 70 - vit * 13) * dt; pos += vit * dt;
    frein += ((acc < -500 ? 1 : 0) - frein) * (1 - Math.exp(-dt / (acc < -500 ? .05 : .28)));
    const d = s * 1.4, ecart = 1.5 * Math.sin(d / 520) + .6 * Math.sin(d / 233 + 1.7), cap = -(1.5 / 520 * Math.cos(d / 520) + .6 / 233 * Math.cos(d / 233 + 1.7)) * 100;
    const secousse = Math.min(1, Math.abs(defil) / 900) * .35 * Math.sin(d / 7.3);
    bande.suivi.style.transform = `translate3d(${(ecart + secousse).toFixed(2)}px,${pos.toFixed(2)}px,0) rotate(${(90 + cap).toFixed(2)}deg)`;
    allumer(bande.stops, frein);
    return Math.abs(defil) > 2 || Math.abs(vit) > .5 || Math.abs(pos) > .3 || frein > .02;
  }
  function paint(time) {
    frame = 0;
    const quiet = still();
    if (!etroit.matches) { paintVue(quiet); return; }
    if (paintBande(time || performance.now(), quiet)) request();
  }
  const request = () => { if (!frame) frame = requestAnimationFrame(paint); };
  addEventListener('scroll', request, { passive: true });
  addEventListener('resize', request, { passive: true });
  media.addEventListener('change', request);
  new MutationObserver(request).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  paint();
})(typeof globalThis === 'undefined' ? this : globalThis);
