/*
 * « Nos camions amènent la pelle » : décor, camion, roues, rampes, pelle et ombres sont des images de synthèse 3D séparées
 * (tools/engins-3d/livr.py). La caméra est orthographique : avancer dans le monde, c'est glisser à l'écran. Tout bouge donc au
 * pixel près, dans les deux sens, piloté par le seul défilement : aucun minuteur ici.
 *
 * Repère du monde, en mètres : le camion roule vers +x et s'arrête en x = 0 ; z est la hauteur. ecran() projette comme la caméra.
 */
(function (root) {
  'use strict';
  const clamp = n => Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
  const ease = n => { const t = clamp(n); return t * t * t * (10 + t * (-15 + 6 * t)); };
  const span = (p, a, b) => ease((p - a) / (b - a));
  const pas = (p, a, b) => clamp((p - a) / (b - a));
  const mix = (a, b, t) => a + (b - a) * t;
  const rad = Math.PI / 180;
  const AZ = -62 * rad, EL = 24 * rad;
  const Ux = Math.cos(AZ + Math.PI / 2), Uy = Math.sin(AZ + Math.PI / 2);
  const Vx = -Math.sin(EL) * Math.cos(AZ), Vy = -Math.sin(EL) * Math.sin(AZ), Vz = Math.cos(EL);
  const ecran = (x, y = 0, z = 0) => ({ u: x * Ux + y * Uy, v: x * Vx + y * Vy + z * Vz });

  /* --- Géométrie du porte-engins (celle du modèle 3D) ------------------------------------------------ */
  const PONT = 1.33, BORD = -6.42, CHARNIERE = -7.15, PIED = -10.51;
  const DEPART = -.35, ARRIVEE = -12.7;       // la pelle, du plateau au sol
  const OMBRE_FIN = -14.2;                    // dernière position d'ombre calculée
  const RAYON = .52, RAMPE_BAS = -18.75, ENTREE = -29; // le camion entre de 29 m
  function surface(x) {
    if (x >= BORD) return PONT;
    if (x >= CHARNIERE) return PONT + (1.17 - PONT) * (BORD - x) / (BORD - CHARNIERE);
    if (x >= PIED) return 1.17 + (.03 - 1.17) * (CHARNIERE - x) / (CHARNIERE - PIED);
    return Math.max(0, .03 * (1 - (PIED - x) / .4)); // le bout de la rampe s'affine jusqu'au sol
  }
  /* Une chenille est rigide : elle bascule au bord du plateau et ne traverse jamais la rampe ni le sol. */
  function chenilles(x) {
    const demi = 1.2;
    let a = 0;
    for (let i = 0; i < 8; i++) { const r = demi * Math.cos(a); a = Math.atan2(surface(x + r) - surface(x - r), 2 * r); }
    let z = -Infinity;
    for (let i = 0; i <= 40; i++) { const u = -demi + 2 * demi * i / 40; z = Math.max(z, surface(x + u * Math.cos(a)) - u * Math.sin(a)); }
    return { x, z, angle: a / rad };
  }

  /* --- Déroulé ---------------------------------------------------------------------------------------- */
  const T = { arret: .36, rampe: [.385, .475], pelle: [.49, .95] };
  function sample(progress) {
    const p = clamp(progress), t = pas(p, 0, T.arret);
    /* Lancé, puis freinage progressif jusqu'à l'arrêt complet. */
    const reste = Math.pow(1 - t, 2.3), camion = ENTREE * reste;
    const vitesse = t < 1 ? Math.pow(1 - t, 1.3) : 0;
    /* Au freinage le nez plonge ; à l'arrêt la cabine se relève, puis tout se calme. */
    const plongee = t < 1 ? .30 * Math.pow(t, 3) * Math.min(1, (1 - t) / .12) : 0;
    const rebond = p > T.arret ? -.12 * Math.sin(Math.min(1, (p - T.arret) / .045) * Math.PI) : 0;
    const descente = pas(p, ...T.pelle), lisse = descente * descente * (3 - 2 * descente);
    const pelle = chenilles(mix(DEPART, ARRIVEE, lisse));
    /* L'arrière s'écrase sous la pelle quand elle passe au bord, puis se relève. */
    const charge = Math.exp(-Math.pow((pelle.x - BORD) / 2.2, 2)) * (descente > 0 ? 1 : 0);
    return {
      progress: p, phase: p < T.rampe[0] ? 0 : 1, camion, vitesse, distance: camion - ENTREE,
      tangage: plongee + rebond - .16 * charge, rampe: mix(90, RAMPE_BAS, span(p, ...T.rampe)),
      pelle: { ...pelle, x: pelle.x + camion }, roulement: DEPART - pelle.x,
      gyrophare: .5 + .5 * Math.sin(p * 190), suivi: span(p, T.arret - .02, T.pelle[0] + .05)
    };
  }

  /*IMAGES*/ const IMAGES = {"dossier":"assets/livraison/","version":"930f6e4d","secours":["corps","ombre","roue0","rampe00","rampe13","pelle00","pelle30","pelle60","omb00","omb12","omb25"],"positions":26,"maillon":0.14613,"decor":{"u":-21.0,"v":10.75,"w":34.0,"h":17.6},"images":{"corps":[-6.9527,2.9742,14.5059,4.6353],"omb00":[-4.1043,2.558,8.1294,3.3765],"omb12":[-9.8213,3.431,8.1765,3.0941],"omb25":[-16.0274,4.5503,7.8824,3.0235],"ombre":[-7.274,2.2783,18.0881,4.4118],"pelle00":[-3.1357,4.8206,5.4941,4.3765],"pelle30":[-3.5004,4.3735,5.8235,3.6824],"pelle60":[-3.8063,3.8323,6.0471,3.3059],"rampe00":[-6.9586,6.2526,2.3294,5.0],"rampe13":[-9.8998,2.9231,5.2706,2.0353],"roue0":[-6.2667,1.7509,11.8303,3.4235],"rampe01":[-7.4057,6.3114,2.7765,5.0471],"rampe02":[-7.8763,6.2996,3.2471,5.0353],"rampe03":[-8.3116,6.2173,3.6824,5.0],"rampe04":[-8.7351,6.0526,4.1059,4.9882],"rampe05":[-9.0998,5.829,4.4706,4.7882],"rampe06":[-9.4292,5.5467,4.8,4.5529],"rampe07":[-9.7116,5.2055,5.0824,4.2353],"rampe08":[-9.9233,4.8055,5.2941,3.8353],"rampe09":[-10.0645,4.382,5.4353,3.4118],"rampe10":[-10.1469,3.9349,5.5176,3.0],"rampe11":[-10.1704,3.4643,5.5412,2.5529],"rampe12":[-10.2292,2.9937,5.6,2.0824],"omb01":[-4.6641,2.7344,8.3176,3.5882],"omb02":[-5.2004,2.8755,8.4471,3.5529],"omb03":[-5.7012,2.9225,8.4588,3.5412],"omb04":[-6.2022,2.9107,8.4706,3.2706],"omb05":[-6.609,2.9222,8.3882,3.2235],"omb06":[-7.1335,2.9927,8.4235,3.0941],"omb07":[-7.599,3.0985,8.4,3.0588],"omb08":[-8.0765,3.2043,8.3882,3.1529],"omb09":[-8.5773,3.3088,8.4,3.2588],"omb10":[-9.0783,3.3972,8.4118,3.1882],"omb11":[-9.5556,3.4345,8.4,3.1882],"omb13":[-10.2869,3.3951,8.1412,3.1176],"omb14":[-10.7761,3.4164,8.0706,3.0706],"omb15":[-11.2299,3.4365,7.9412,2.9412],"omb16":[-11.6838,3.4807,8.0941,2.9647],"omb17":[-12.1494,3.5864,7.6824,2.9882],"omb18":[-12.6621,3.7392,7.8235,3.0353],"omb19":[-13.116,3.8803,8.0235,3.1882],"omb20":[-13.6051,4.0097,7.8706,3.1294],"omb21":[-14.059,4.1272,7.7176,2.9647],"omb22":[-14.5481,4.233,7.8471,2.9647],"omb23":[-15.0491,4.3388,7.9412,2.9647],"omb24":[-15.5382,4.4445,7.6824,2.9647],"pelle01":[-3.1357,4.8206,5.4941,4.3765],"pelle02":[-3.1357,4.8206,5.4941,4.3765],"pelle10":[-3.2533,4.6794,5.6118,4.1412],"pelle11":[-3.2533,4.6794,5.6118,4.1412],"pelle12":[-3.2533,4.6794,5.6118,4.1412],"pelle20":[-3.3827,4.5265,5.7294,3.8824],"pelle21":[-3.3827,4.5265,5.7294,3.8941],"pelle22":[-3.3827,4.5265,5.7294,3.8941],"pelle31":[-3.5004,4.3735,5.8235,3.6824],"pelle32":[-3.5004,4.3735,5.8235,3.6824],"pelle40":[-3.618,4.197,5.9176,3.4706],"pelle41":[-3.618,4.197,5.9176,3.4706],"pelle42":[-3.618,4.197,5.9176,3.4706],"pelle50":[-3.7239,4.0206,6.0,3.3529],"pelle51":[-3.7239,4.0206,6.0,3.3529],"pelle52":[-3.7239,4.0206,6.0,3.3529],"pelle61":[-3.8063,3.8323,6.0471,3.3059],"pelle62":[-3.8063,3.8323,6.0471,3.3059],"roue1":[-6.2667,1.7509,11.8303,3.4235],"roue2":[-6.2667,1.7509,11.8303,3.4235],"roue3":[-6.2667,1.7509,11.8303,3.4235],"roue4":[-6.2667,1.7509,11.8303,3.4235],"roue5":[-6.2667,1.7509,11.8303,3.4235]}}; /*FIN*/
  /* Cadrage : tout le convoi sur ordinateur ; sur un écran étroit, la caméra attend la cabine puis suit la pelle. */
  function cadrage(state, w, h) {
    const s = Math.max(w / 27.5, h / (w > h ? 17 : 15.2)), large = w / s, haut = h / s;
    const pelle = ecran(state.pelle.x - state.camion, 0, state.pelle.z);
    const etroit = clamp((24 - large) / 7);
    const u = mix(-4.3, mix(ecran(4.0).u, pelle.u - .35, state.suivi), etroit);
    const v = haut * (.5 - mix(.305, .315 - .055 * clamp((650 - h) / 90), etroit)) + mix(0, mix(-.6, pelle.v - 1.2, state.suivi), etroit);
    const D = IMAGES ? IMAGES.decor : { u: -21, v: 10.75, w: 34, h: 17.6 };
    /* En haut, la brume est opaque : le cadre peut dépasser un peu le décor. */
    return { s, u: Math.max(D.u + large / 2, Math.min(D.u + D.w - large / 2, u)), v: Math.max(D.v - D.h + haut / 2, Math.min(D.v + haut * .10 - haut / 2, v)) };
  }
  const copy = [
    ['ARRIVER', 'Nos camions amènent la pelle jusqu’à votre terrain : un accès préparé, un emplacement défini.'],
    ['DÉPOSER', 'La rampe s’abaisse, la pelle descend. Le chantier peut commencer, avec CLT de bout en bout.']
  ];

  /* --- Peinture ---------------------------------------------------------------------------------------- */
  function peindre(refs) {
    const { canvas, state, pret } = refs;
    if (!IMAGES || !canvas || !canvas.getContext || !state) return;
    const w = refs.vue.clientWidth, h = refs.vue.clientHeight;
    if (!w || !h) return;
    const c = cadrage(state, w, h), dpr = Math.min(root.devicePixelRatio || 1, w > 1000 ? 1.5 : 2);
    const D = IMAGES.decor;
    if (refs.decor) refs.decor.style.transform = `translate(${((D.u - c.u) * c.s + w / 2).toFixed(2)}px,${((c.v - D.v) * c.s + h / 2).toFixed(2)}px) scale(${(D.w * c.s / refs.decorLarge).toFixed(5)})`;
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const ctx = refs.ctx || (refs.ctx = canvas.getContext('2d'));
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
    const k = c.s * dpr;
    /* Origine : le point (u, v) = (0, 0) du monde, axe v vers le haut. */
    const origine = (u = 0, v = 0) => ctx.setTransform(k, 0, 0, k, W / 2 + (u - c.u) * k, H / 2 - (v - c.v) * k);
    const poser = (nom, alpha = 1) => {
      const image = pret[nom], f = IMAGES.images[nom];
      if (!image || !f || alpha <= 0) return false;
      ctx.globalAlpha = alpha; ctx.drawImage(image, f[0], -f[1], f[2], f[3]); ctx.globalAlpha = 1; return true;
    };
    const proche = root.CLTCouches.proche, base = ecran(state.camion);
    if (!pret.corps || !pret.ombre) return;
    origine(base.u, base.v); poser('ombre');
    /* Rampes : relevées, puis posées. */
    const r = proche(pret, 'rampe', Math.round((90 - state.rampe) / (90 - RAMPE_BAS) * 13), 14); if (r) poser(r.nom);
    /* La caisse plonge et se relève ; les roues, elles, restent au sol. */
    const pivot = ecran(-1, 0, .5), a = state.tangage * rad;
    ctx.translate(pivot.u, -pivot.v); ctx.rotate(a); ctx.translate(-pivot.u, pivot.v); poser('corps'); origine(base.u, base.v);
    const tour = state.distance / RAYON / rad, roue = proche(pret, 'roue', ((Math.round(tour / 6) % 6) + 6) % 6, 6, 1);
    if (roue) {
      const flou = clamp((state.vitesse - .25) * 1.6);
      poser(roue.nom);
      if (flou > 0) for (let i = 1; i < 6; i += 2) poser(`roue${(roue.k + i) % 6}`, flou * [0, .5, 0, .33, 0, .25][i]);
    }
    /* Ombre de la pelle : deux positions voisines fondues l'une dans l'autre. */
    const N = IMAGES.positions, q = (DEPART - (state.pelle.x - state.camion)) / (DEPART - OMBRE_FIN) * (N - 1), i0 = Math.min(N - 1, Math.floor(q + 1e-9)), f = q - i0;
    for (const [i, alpha] of [[i0, 1 - f], [i0 + 1, f]]) if (i < N) poser(`omb${String(i).padStart(2, '0')}`, alpha);
    /* La pelle : image à l'inclinaison la plus proche, redressée du petit écart restant ; les chenilles défilent. */
    const n = Math.max(0, Math.min(6, Math.round(state.pelle.angle / 3.125))), ecart = (state.pelle.angle - n * 3.125) * rad;
    const phase = ((Math.floor(state.roulement / (IMAGES.maillon / 3)) % 3) + 3) % 3, pos = ecran(state.pelle.x, 0, state.pelle.z);
    const nom = [phase, 0, 1, 2].map(j => `pelle${n}${j}`).find(j => pret[j]) || (pret.pelle00 ? 'pelle00' : null);
    if (nom) {
      origine(pos.u, pos.v);
      const co = Math.cos(ecart), si = Math.sin(ecart), sol = ecran(0, 0, PONT);
      /* Rotation du plan vertical (x, z) vue par la caméra : M = P · R · P⁻¹ (axe v vers le bas à l'écran). */
      ctx.transform(co + si * Vx / Vz, -si * (Vz + Vx * Vx / Vz) / Ux, si * Ux / Vz, co - si * Vx / Vz, 0, 0);
      const g = IMAGES.images[nom]; ctx.drawImage(pret[nom], g[0] - sol.u, -(g[1] - sol.v), g[2], g[3]);
    }
    /* Gyrophares. */
    origine(base.u, base.v); ctx.globalCompositeOperation = 'lighter';
    for (const [y, dephase] of [[-.88, 0], [.88, 1]]) {
      const g = ecran(6.3, y, 4.1), force = Math.pow(dephase ? 1 - state.gyrophare : state.gyrophare, 3) * (refs.reduit ? .35 : 1);
      const halo = ctx.createRadialGradient(g.u, -g.v, 0, g.u, -g.v, 1.15);
      halo.addColorStop(0, `rgba(255,190,90,${(.95 * force).toFixed(3)})`); halo.addColorStop(.18, `rgba(255,140,30,${(.5 * force).toFixed(3)})`); halo.addColorStop(1, 'rgba(255,120,0,0)');
      ctx.fillStyle = halo; ctx.fillRect(g.u - 1.2, -g.v - 1.2, 2.4, 2.4);
    }
    ctx.globalCompositeOperation = 'source-over';
    /* Poussière de la piste derrière les roues, tant que le camion roule. */
    if (state.vitesse > .05 && !refs.reduit) for (const x of [-5.9, -4.55, -1.6]) for (let i = 0; i < 4; i++) {
      const age = (((state.distance / 3.1 + i / 4 + x * .37) % 1) + 1) % 1, d = ecran(x - .5 - age * 3.4, -1.3 - age * .5, .15 + age * .75), rr = .28 + age * 1.15;
      const nuage = ctx.createRadialGradient(d.u, -d.v, 0, d.u, -d.v, rr), o = Math.min(1, state.vitesse * 1.6) * .34 * Math.sin(Math.PI * age);
      nuage.addColorStop(0, `rgba(214,203,184,${o.toFixed(3)})`); nuage.addColorStop(1, 'rgba(214,203,184,0)'); ctx.fillStyle = nuage; ctx.fillRect(d.u - rr, -d.v - rr, rr * 2, rr * 2);
    }
  }

  const mounted = new WeakMap();
  function mount(section) {
    if (!section || typeof section.querySelector !== 'function') return null;
    if (mounted.has(section)) return mounted.get(section);
    const one = selector => section.querySelector(selector), many = selector => Array.from(section.querySelectorAll(selector));
    const refs = {
      vue: one('.livraison-vue'), canvas: one('.livraison-engins'), decor: one('.livraison-decor'), decorLarge: 1,
      heading: one('h2'), description: one('.journey-copy>p'), number: one('.journey-eyebrow span'), stops: many('.journey-stop'),
      percent: one('.journey-meter>span'), progress: one('.journey-progress span'), track: one('.scene-services-track'),
      state: null, pret: {}, stage: -1, reduit: false
    };
    mounted.set(section, refs);
    if (IMAGES && refs.canvas && refs.canvas.getContext && root.CLTCouches) {
      const redessine = () => peindre(refs);
      refs.pret = root.CLTCouches.charger({ dossier: IMAGES.dossier, version: IMAGES.version, noms: Object.keys(IMAGES.images), secours: IMAGES.secours, onpret: redessine });
      refs.decorLarge = Number(refs.decor.getAttribute('width')) || 1;
      refs.vue.classList.add('active');
    }
    render(section, 0, false, false);
    return refs;
  }
  function render(section, progress, compact = false, reduced = false) {
    const refs = mounted.get(section) || mount(section);
    if (!refs) return null;
    const state = sample(progress);
    if (reduced) { state.vitesse = 0; state.tangage = 0; }
    refs.state = state; refs.reduit = Boolean(reduced);
    peindre(refs);
    if (refs.progress) refs.progress.style.transform = `scaleX(${state.progress})`;
    if (refs.percent) refs.percent.textContent = String(Math.round(state.progress * 100)).padStart(2, '0');
    /* Les trois liens glissent sous le camion, au rythme de la scène. */
    if (refs.track && refs.track.parentElement) {
      const reste = Math.max(0, refs.track.scrollWidth - refs.track.parentElement.clientWidth);
      refs.track.style.transform = reduced || compact ? '' : `translate3d(${(-state.progress * reste).toFixed(1)}px,0,0)`;
    }
    if (refs.stage !== state.phase) {
      refs.stage = state.phase;
      if (refs.heading) {
        refs.heading.textContent = copy[state.phase][0];
        if (refs.heading.ownerDocument) { const point = refs.heading.ownerDocument.createElement('span'); point.className = 'red'; point.textContent = '.'; refs.heading.append(point); }
      }
      if (refs.description) refs.description.textContent = copy[state.phase][1];
      if (refs.number) refs.number.textContent = `0${state.phase + 1}`;
      refs.stops.forEach((button, i) => { button.classList.toggle('active', i === state.phase); button.setAttribute('aria-pressed', String(i === state.phase)); });
    }
    return state;
  }
  const api = { mount, render, sample, surface, chenilles, cadrage, ecran, copy, IMAGES, T, PONT, PIED, DEPART, ARRIVEE, ENTREE, RAYON, RAMPE_BAS, stepPositions: [.37, .97], stillPositions: [.37, 1] };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CLTLivraison = api;
})(typeof globalThis === 'undefined' ? this : globalThis);
