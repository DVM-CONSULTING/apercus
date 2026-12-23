/*
 * ESSAI « réalisme » des deux scènes de camions de l'accueil (« En route » et « Livraison »).
 * Activé seulement par la construction d'essai : `python3 tools/accueil.py --realisme` pose <body class="realisme">
 * et app.js charge alors ce fichier avant route.js et avant la scène de livraison. Sans cette classe, rien ne change.
 *
 * Principe : la physique est « cuite » une fois au chargement, en fonction de la PROGRESSION de la scène (0..1),
 * jamais du temps. Remonter la page rejoue donc exactement les mêmes images à l'envers (masse, freinage, rebond de
 * suspension, bascule de la pelle). Seules les vibrations du moteur au ralenti sont temporelles : elles ne tournent
 * que scène visible, onglet affiché et animations permises, et s'arrêtent sinon.
 * Mouvement réduit (préférence du système ou bouton « Réduire les animations ») : tout ce qui est ajouté ici est coupé.
 * Calculs purs testés dans tests/realisme.test.cjs.
 */
(function (root) {
  'use strict';
  const clamp01 = n => Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = n => { const t = clamp01(n); return t * t * (3 - 2 * t); };
  const DEG = Math.PI / 180;

  /* ---- Outils : tables en fonction de la progression ----------------------------------------------- */
  /** Réponse d'une suspension (masse-ressort amortie) à une consigne échantillonnée sur une grille régulière de pas dt.
      Départ au repos sur la consigne : pas de secousse à l'ouverture de la page. Pure : même entrée, même sortie. */
  function spring(input, dt, omega, zeta) {
    const n = input.length, out = new Float64Array(n);
    let x = input[0], v = 0;
    out[0] = x;
    const sub = Math.max(1, Math.ceil(omega * dt / .05)), h = dt / sub;
    for (let i = 1; i < n; i++) {
      for (let k = 1; k <= sub; k++) {
        const target = input[i - 1] + (input[i] - input[i - 1]) * k / sub;
        v += (omega * omega * (target - x) - 2 * zeta * omega * v) * h;
        x += v * h;
      }
      out[i] = x;
    }
    return out;
  }
  /** Lecture d'une table sur [0, 1] par interpolation linéaire (continue). */
  function lookup(table, p) {
    const n = table.length - 1, f = clamp01(p) * n, i = Math.min(n - 1, Math.floor(f));
    return table[i] + (table[i + 1] - table[i]) * (f - i);
  }
  function table(n, fn) { const t = new Float64Array(n + 1); for (let i = 0; i <= n; i++) t[i] = fn(i / n, i); return t; }
  /** Bruit de chaussée : somme de sinus incommensurables, fonction de la distance (donc réversible), borné par 1. */
  const roadNoise = d => (Math.sin(d / 37) * .45 + Math.sin(d / 91 + 1.3) * .35 + Math.sin(d / 23.7 + 2.1) * .2);

  /* ==== 1. « En route » : camion vu de dessus ======================================================== */
  const ROUTE = Object.freeze({ FRONT: 103, REAR: 92, ACC_RUN: 420, BRK_RUN: 380, CURVE_MIN: .48, N: 2000, ROLL: 3.2, CAM_OMEGA: 190 });
  /**
   * Prépare la scène « En route » à partir de l'API de route.js (tracé, START, END).
   * - vitesse le long du tracé : démarrage depuis l'arrêt, ralentissement avant le virage (accélération latérale bornée),
   *   relance dans la ligne droite, sortie lancée ; la progression du défilement joue le rôle du temps ;
   * - essieu avant sur la route, essieux arrière qui suivent (tractrice) : le camion coupe le virage comme un vrai porteur,
   *   roues avant braquées ;
   * - roulis vers l'extérieur du virage (suspension amortie), caméra qui suit avec un léger retard (masse perçue).
   */
  function routeModel(route) {
    const { path, START, END } = route;
    const pts = path.pts, lens = path.lengths;
    function at(distance) {
      const L = Math.max(0, Math.min(path.length, distance));
      let lo = 1, hi = lens.length - 1;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (lens[mid] >= L) hi = mid; else lo = mid + 1; }
      const a = pts[lo - 1], b = pts[lo], seg = lens[lo] - lens[lo - 1], f = seg ? (L - lens[lo - 1]) / seg : 0;
      return { x: mix(a.x, b.x, f), y: mix(a.y, b.y, f), heading: Math.atan2(b.y - a.y, b.x - a.x) };
    }
    const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
    // Courbure lissée (rad/unité), puis vitesse limite (0..1).
    const DS = 2, M = Math.ceil((END - START) / DS);
    const s = i => Math.min(END, START + i * DS);
    const curv = i => Math.abs(wrap(at(s(i) + 45).heading - at(s(i) - 45).heading)) / 90;
    const kappa = Array.from({ length: M + 1 }, (_, i) => curv(i));
    const kMax = Math.max(1e-9, ...kappa);
    const aLat = ROUTE.CURVE_MIN * ROUTE.CURVE_MIN * kMax;
    const acc = 1 / (2 * ROUTE.ACC_RUN), brk = 1 / (2 * ROUTE.BRK_RUN);
    const v = kappa.map(k => Math.min(1, Math.sqrt(aLat / Math.max(k, 1e-9))));
    v[0] = 0;
    for (let i = 1; i <= M; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] * v[i - 1] + 2 * acc * DS));
    for (let i = M - 1; i >= 1; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] * v[i + 1] + 2 * brk * DS));
    const t = new Float64Array(M + 1);
    for (let i = 1; i <= M; i++) t[i] = t[i - 1] + DS / Math.max(1e-3, (v[i] + v[i - 1]) / 2);
    const T = t[M];
    // Distance en fonction de la progression (inversion d'une fonction croissante).
    const N = ROUTE.N;
    const dist = new Float64Array(N + 1), speed = new Float64Array(N + 1), throttle = new Float64Array(N + 1);
    for (let k = 0, i = 0; k <= N; k++) {
      const tk = k / N * T;
      while (i < M - 1 && t[i + 1] < tk) i++;
      const f = Math.max(0, Math.min(1, (tk - t[i]) / Math.max(1e-9, t[i + 1] - t[i])));
      dist[k] = mix(s(i), s(i + 1), f);
      speed[k] = mix(v[i], v[i + 1], f);
    }
    dist[0] = START; dist[N] = END;
    for (let k = 1; k < N; k++) throttle[k] = Math.max(0, (speed[k + 1] - speed[k - 1]) * N / 2 / 9);
    // Trajectoire des essieux arrière : tractrice de l'essieu avant (déterministe, en fonction de la distance).
    const WB = ROUTE.FRONT + ROUTE.REAR, S_FROM = START - 300, S_STEP = 1;
    const rearX = [], rearY = [];
    let r = at(S_FROM - WB);
    for (let d = S_FROM; d <= END + S_STEP; d += S_STEP) {
      const f = at(d + ROUTE.FRONT);
      const dx = f.x - r.x, dy = f.y - r.y, l = Math.hypot(dx, dy) || 1;
      r = { x: f.x - dx / l * WB, y: f.y - dy / l * WB };
      rearX.push(r.x); rearY.push(r.y);
    }
    function pose(distance) {
      const d = Math.max(S_FROM, Math.min(END, distance));
      const fi = (d - S_FROM) / S_STEP, i = Math.min(rearX.length - 2, Math.floor(fi)), f = fi - i;
      const rx = mix(rearX[i], rearX[i + 1], f), ry = mix(rearY[i], rearY[i + 1], f);
      const front = at(d + ROUTE.FRONT);
      const ang = Math.atan2(front.y - ry, front.x - rx);
      return { x: rx + Math.cos(ang) * ROUTE.REAR, y: ry + Math.sin(ang) * ROUTE.REAR, angle: ang / DEG,
        steer: Math.max(-35, Math.min(35, wrap(front.heading - ang) / DEG)) };
    }
    const poses = Array.from({ length: N + 1 }, (_, k) => pose(dist[k]));
    // Roulis : accélération latérale v²·κ (signée), amortie par la suspension.
    const latTarget = new Float64Array(N + 1);
    for (let k = 0; k <= N; k++) {
      const a0 = poses[Math.max(0, k - 1)].angle * DEG, a1 = poses[Math.min(N, k + 1)].angle * DEG;
      const ds = Math.max(1e-6, dist[Math.min(N, k + 1)] - dist[Math.max(0, k - 1)]);
      const kap = wrap(a1 - a0) / ds;
      latTarget[k] = Math.max(-1, Math.min(1, speed[k] * speed[k] * kap / aLat));
    }
    const roll = spring(latTarget, 1 / N, 2 * Math.PI / .05, .38);
    const camY = spring(table(N, (_, k) => poses[k].y), 1 / N, ROUTE.CAM_OMEGA, 1);
    // Fumée d'échappement : émise quand le moteur tire (démarrage surtout), à l'endroit du pot à cet instant.
    const PUFFS = 12, weight = table(N, (_, k) => throttle[k] * Math.max(0, 1.15 - speed[k]));
    const cumul = new Float64Array(N + 1);
    for (let k = 1; k <= N; k++) cumul[k] = cumul[k - 1] + weight[k];
    const wMax = Math.max(1e-9, ...weight);
    const puffs = Array.from({ length: PUFFS }, (_, j) => {
      const goal = cumul[N] * (j + .5) / PUFFS;
      let k = 0; while (k < N && cumul[k] < goal) k++;
      const ps = poses[k], a = ps.angle * DEG, lx = 70, ly = -31;
      return { p: k / N, x: ps.x + Math.cos(a) * lx - Math.sin(a) * ly, y: ps.y + Math.sin(a) * lx + Math.cos(a) * ly, strength: Math.min(1, weight[k] / wMax + .15) };
    });
    const PUFF_LIFE = .05;
    function puffState(p) {
      return puffs.map(pf => {
        const age = (clamp01(p) - pf.p) / PUFF_LIFE;
        if (!(age > 0 && age < 1)) return { x: pf.x, y: pf.y, r: 0, opacity: 0 };
        return { x: pf.x + 14 * age, y: pf.y - 20 * age, r: 6 + 26 * age, opacity: .34 * pf.strength * Math.pow(Math.sin(Math.PI * Math.sqrt(age)), 1.2) * (1 - .4 * age) };
      });
    }
    /** État réaliste pour une progression et un écran ; mêmes champs que route.sample(), plus les effets. */
    function sample(progress, width = 1440, height = 900) {
      const p = clamp01(progress);
      const base = route.sample(p, width, height);
      const k = p * N, i = Math.min(N - 1, Math.floor(k)), f = k - i;
      const a = poses[i], b = poses[i + 1];
      const angle = a.angle + wrap((b.angle - a.angle) * DEG) / DEG * f;
      const truck = { x: mix(a.x, b.x, f), y: mix(a.y, b.y, f), angle, steer: mix(a.steer, b.steer, f) };
      const [vx, , vw, vh] = base.viewBox;
      const cameraY = Math.max(0, Math.min(route.WORLD_H - vh, lookup(camY, p) - vh * .52));
      const sp = lookup(speed, p);
      return Object.assign({}, base, {
        distance: lookup(dist, p), truck, speed: sp, viewBox: [vx, cameraY, vw, vh],
        // roulis vers l'extérieur du virage (repère du camion : +y = droite)
        roll: -lookup(roll, p) * ROUTE.ROLL, shake: roadNoise(lookup(dist, p)) * .35 * sp, puffs: puffState(p)
      });
    }
    return { sample, pose, speedAt: p => lookup(speed, p), distanceAt: p => lookup(dist, p), puffs, aLat, T };
  }

  /* ==== 2. « Livraison » : porte-engins vu de côté, pelle déchargée ================================== */
  const DECK_EDGE = 235; // début du pont plat dans motion.surface (vérifié par tests/realisme.test.cjs)
  const ARRIVAL = Object.freeze({ N: 1600, STOP: .35, CRUISE: .3, PIVOT_X: 1100, PIVOT_Y: 560, BRAKE_PITCH: .55,
    LOAD_HEAVE: 5, LOAD_PITCH: .32, STACK: { x: 243, y: -315 } });
  /** Profil d'approche : le camion arrive lancé (vitesse constante), freine progressivement (décélération constante)
      et s'arrête à p = 0,35, au même endroit et au même instant que la version actuelle. f(0)=0, f(STOP)=1, f'(STOP)=0. */
  function approach(p) {
    const u = clamp01(p / ARRIVAL.STOP), a = ARRIVAL.CRUISE, v = 2 / (1 + a);
    if (u >= 1) return 1;
    if (u <= a) return v * u;
    const w = u - a;
    return v * a + v * w - v * w * w / (2 * (1 - a));
  }
  /** Accélération (signe) du profil : 0 lancé, négative au freinage, 0 à l'arrêt. */
  function approachAccel(p) {
    const u = p / ARRIVAL.STOP;
    return u > ARRIVAL.CRUISE && u < 1 ? -1 : 0;
  }
  function arrivalModel(motion) {
    const N = ARRIVAL.N, dt = 1 / N, H = motion.trackHalf;
    const foot = motion.ramp.foot, hinge = motion.ramp.x;
    /** Appui d'une chenille rigide posée sur le profil (pont, rampe, sol) à l'angle donné : hauteur du bas de chenille.
        Le profil est fait de segments droits : le point d'appui est forcément un bout de chenille ou une cassure du profil
        (pied de rampe, charnière, début du pont : motion.surface), d'où un calcul exact en quelques points. */
    const breaks = [foot, hinge, DECK_EDGE];
    function rest(x, angleRad) {
      const c = Math.cos(angleRad), s = Math.sin(angleRad);
      let y = Math.min(motion.surface(x - H * c) + H * s, motion.surface(x + H * c) - H * s);
      for (const b of breaks) {
        const u = (b - x) / c;
        if (u > -H && u < H) y = Math.min(y, motion.surface(b) - u * s);
      }
      return y;
    }
    /** Pose « lourde » : à position donnée, l'angle qui met la machine le plus bas possible (gravité). Sur une arête,
        la pelle reste à plat tant que son centre n'a pas passé le bord, puis bascule. */
    function heavyAngle(x) {
      let best = 0, bestY = -Infinity;
      for (let a = -24; a <= 8.0001; a += 2) {
        const y = rest(x, a * DEG);
        if (y > bestY + 1e-9 || (Math.abs(y - bestY) <= 1e-9 && Math.abs(a) < Math.abs(best))) { bestY = y; best = a; }
      }
      // Affinage par section dorée autour du meilleur pas (fonction unimodale à cette échelle).
      let lo = best - 2, hi = best + 2;
      for (let k = 0; k < 22; k++) {
        const m1 = hi - (hi - lo) * .618, m2 = lo + (hi - lo) * .618;
        if (rest(x, m1 * DEG) >= rest(x, m2 * DEG)) hi = m2; else lo = m1;
      }
      const a = (lo + hi) / 2;
      return rest(x, a * DEG) >= bestY - 1e-9 ? (Math.abs(a) < 1e-6 ? 0 : a) : best;
    }
    /** Part du poids de la pelle portée par le camion (0..1) : pont = 1, sol = 0, rampe = au prorata. */
    function load(x, angleRad) {
      let w = 0;
      for (let j = 0; j <= 16; j++) {
        const px = x + (-H + 2 * H * j / 16) * Math.cos(angleRad);
        w += px <= foot ? 0 : px >= hinge ? 1 : (px - foot) / (hinge - foot);
      }
      return w / 17;
    }
    const base = p => motion.sampleArrival(p, false);
    // Position de la pelle dans le repère du camion (celle de motion.sampleArrival : 760 → −730 entre p = 0,49 et 0,94).
    const cx = table(N, p => { const t = clamp01((p - .49) / .45); return 760 - 1490 * t * t * t * (10 + t * (-15 + 6 * t)); });
    // Bascule : consigne de gravité, puis inertie (la machine tombe en une fraction de seconde et rebondit à peine).
    const memo = new Map();
    const target = table(N, (_, i) => { const k = Math.round(cx[i] * 2); if (!memo.has(k)) memo.set(k, heavyAngle(k / 2)); return memo.get(k); });
    const angle = spring(target, dt, 2 * Math.PI / .016, .5);
    const restY = table(N, (_, i) => rest(cx[i], angle[i] * DEG));
    const loadT = table(N, (_, i) => load(cx[i], angle[i] * DEG));
    // Châssis : plongée au freinage, rebond à l'arrêt ; affaissement de l'arrière sous la charge, détente au déchargement.
    const rear = x => clamp01((1400 - x) / 1400);
    const pitchT = table(N, (p, i) => -ARRIVAL.BRAKE_PITCH * approachAccel(p) - ARRIVAL.LOAD_PITCH * loadT[i] * rear(cx[i]));
    const heaveT = table(N, (_, i) => ARRIVAL.LOAD_HEAVE * loadT[i]);
    const pitch = spring(pitchT, dt, 2 * Math.PI / .045, .3);
    const heave = spring(heaveT, dt, 2 * Math.PI / .04, .28);
    // La pelle sur le pont : balancement vers l'avant au freinage (inertie), flèche qui suit avec retard.
    const rock = spring(table(N, p => -.42 * approachAccel(p)), dt, 2 * Math.PI / .035, .22);
    const speedT = table(N, p => { const h = 1e-4; return (approach(p + h) - approach(p - h)) / (2 * h) * ARRIVAL.STOP / (2 / (1 + ARRIVAL.CRUISE)); });
    // Bouffées : démarrage du moteur de la pelle (sombres) puis poussière quand les chenilles touchent le sol (claires).
    const unloadStart = .49;
    const firstGround = (() => { for (let i = 0; i <= N; i++) if (cx[i] - H * .6 <= foot) return i / N; return 1; })();
    const emitters = [];
    for (let j = 0; j < 5; j++) emitters.push({ p: unloadStart - .025 + j * .009, kind: 'smoke', strength: 1 - j * .14 });
    for (let j = 0; j < 4; j++) emitters.push({ p: firstGround + j * .022, kind: 'dust', strength: .9 - j * .15 });
    emitters.forEach(e => {
      const i = Math.round(clamp01(e.p) * N), b = base(e.p), a = angle[i] * DEG;
      const ox = b.cargo.x, oy = restY[i];
      if (e.kind === 'smoke') { const { x, y } = ARRIVAL.STACK; e.x = ox + x * Math.cos(a) - y * Math.sin(a); e.y = oy + x * Math.sin(a) + y * Math.cos(a); }
      else { e.x = ox - H * Math.cos(a) * .8; e.y = motion.ground - 6; }
    });
    function puffState(p) {
      return emitters.map(e => {
        const life = e.kind === 'smoke' ? .05 : .06, age = (clamp01(p) - e.p) / life;
        if (!(age > 0 && age < 1)) return { kind: e.kind, x: e.x, y: e.y, r: 0, opacity: 0 };
        const env = Math.pow(Math.sin(Math.PI * Math.sqrt(age)), 1.3) * (1 - .35 * age);
        return e.kind === 'smoke'
          ? { kind: e.kind, x: e.x - 60 * age, y: e.y - 150 * age, r: 14 + 55 * age, opacity: .5 * e.strength * env }
          : { kind: e.kind, x: e.x + 110 * age, y: e.y - 40 * age, r: 24 + 70 * age, opacity: .4 * e.strength * env };
      });
    }
    /** État de la scène : celui de motion.sampleArrival, avec le profil d'approche et les effets physiques. */
    function sample(progress, compact = false) {
      const p = clamp01(progress);
      const s = motion.sampleArrival(p, compact);
      const distance = 3500 * approach(p);
      const truckX = -3500 + distance;
      const localX = s.cargo.x - s.truckX;
      const ang = lookup(angle, p), tgt = lookup(target, p);
      const st = Object.assign({}, s, {
        truckX, distance, wheelAngle: distance / motion.tireRadius * 180 / Math.PI,
        cargo: { x: localX + truckX, y: lookup(restY, p), angle: ang }
      });
      st.armAngle = Math.abs(ang) * 1.18 + 1.6 * lookup(rock, p) + .5 * (ang - tgt);
      st.fx = {
        pitch: lookup(pitch, p), heave: lookup(heave, p), load: lookup(loadT, p), rock: lookup(rock, p),
        speed: Math.max(0, lookup(speedT, p)), noise: roadNoise(distance), puffs: puffState(p)
      };
      return st;
    }
    /** Transformation du châssis (dans le repère du camion) : affaissement + tangage autour du milieu de l'empattement. */
    function chassis(fx) {
      const y = fx.heave + fx.noise * 1.1 * fx.speed;
      return { y, pitch: fx.pitch, transform: `translate(0 ${y.toFixed(2)}) rotate(${fx.pitch.toFixed(3)} ${ARRIVAL.PIVOT_X} ${ARRIVAL.PIVOT_Y})` };
    }
    /** Déplacement vertical d'un point du châssis (x local, y local) sous cette transformation. */
    function chassisDy(c, x, y) {
      const a = c.pitch * DEG;
      return c.y + (x - ARRIVAL.PIVOT_X) * Math.sin(a) + (y - ARRIVAL.PIVOT_Y) * (Math.cos(a) - 1);
    }
    /** Angle de la rampe : ouverte, son pied reste posé au sol quelle que soit la position du châssis. */
    function rampAngle(baseAngle, c) {
      const open = clamp01((90 - baseAngle) / (90 - motion.rampOpen));
      const hingeY = motion.ramp.y + chassisDy(c, motion.ramp.x, motion.ramp.y);
      const need = Math.asin(Math.max(-1, Math.min(1, (hingeY - motion.ground) / motion.rampLength))) / DEG;
      return baseAngle + open * (need - c.pitch - motion.rampOpen);
    }
    return { sample, chassis, chassisDy, rampAngle, heavyAngle, rest, load, approach, approachAccel, firstGround, emitters, tables: { angle, target, pitch, heave, loadT, restY } };
  }

  const api = { spring, lookup, roadNoise, routeModel, arrivalModel, approach, approachAccel, ROUTE, ARRIVAL };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  /* ==== Branchements dans la page (essai seulement) ================================================== */
  const NS = 'http://www.w3.org/2000/svg';
  const el = (name, attrs) => { const n = document.createElementNS(NS, name); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };
  const set = (n, k, v) => { if (n.getAttribute(k) !== v) n.setAttribute(k, v); };
  /** Vibrations du moteur au ralenti : seule partie temporelle ; ne tourne que visible, onglet affiché, animations permises. */
  function idleLoop(section, tick) {
    let visible = false, running = false, last = 0, raf = 0, wanted = false;
    const loop = time => {
      raf = 0;
      if (!running) return;
      if (time - last > 66) { last = time; tick(time / 1000); }
      raf = requestAnimationFrame(loop);
    };
    const update = () => {
      const go = wanted && visible && !document.hidden;
      if (go && !running) { running = true; raf = requestAnimationFrame(loop); }
      if (!go && running) { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; tick(null); }
    };
    if ('IntersectionObserver' in window) new IntersectionObserver(e => { visible = e[e.length - 1].isIntersecting; update(); }).observe(section);
    else visible = true;
    document.addEventListener('visibilitychange', update);
    return { want(on) { if (wanted !== on) { wanted = on; update(); } } };
  }
  const vib = (t, seed) => Math.sin(t * 71 + seed) * .55 + Math.sin(t * 113 + seed * 2.3) * .3 + Math.sin(t * 29 + seed * .7) * .15;

  /** Scène « En route » : appelé par route.js juste après la construction du dessin. */
  function mountRoute(route, section, svg) {
    const model = routeModel(route);
    const truck = svg.querySelector('[data-route-truck]');
    const innerShadow = truck.querySelector('.route-truck-shadow');
    // Ombre posée au sol, décalée toujours du même côté (un seul soleil, comme pour les arbres), hors du groupe du camion.
    const shadow = el('g', { class: 'rx-shadow', 'aria-hidden': 'true', style: 'display:none' });
    shadow.innerHTML = '<rect x="-156" y="-30" width="332" height="62" rx="12" fill="#000" opacity=".3" filter="url(#route-blur)"/>';
    truck.before(shadow);
    // Caisse (tout sauf roues et ombre) : elle prend le roulis ; la pelle, plus haute, un peu plus.
    const body = el('g', { class: 'rx-body' });
    const wheels = [];
    [...truck.children].forEach(n => {
      if (n === innerShadow) return;
      if (n.tagName.toLowerCase() === 'rect' && n.getAttribute('height') === '9') { wheels.push(n); return; }
      body.append(n);
    });
    truck.append(body);
    const machine = body.querySelector('.route-machine');
    const front = wheels.filter(w => Number(w.getAttribute('x')) + 9 > 0).map(w => ({ n: w, cx: Number(w.getAttribute('x')) + 9, cy: Number(w.getAttribute('y')) + 4.5 }));
    // Arbres : plus hauts que la route, ils glissent un peu plus vite qu'elle (parallaxe de hauteur).
    const trees = [...svg.children].filter(n => n.tagName.toLowerCase() === 'g' && n.querySelector('circle[r="28"]'));
    const treeLayer = el('g', { class: 'rx-trees' });
    if (trees.length) { trees[0].before(treeLayer); trees.forEach(t => treeLayer.append(t)); }
    const puffLayer = el('g', { class: 'rx-puffs', 'aria-hidden': 'true' });
    model.puffs.forEach(() => puffLayer.append(el('circle', { r: '0', fill: '#5d5957', opacity: '0', filter: 'url(#route-blur)', style: 'display:none' })));
    svg.append(puffLayer);
    const puffNodes = [...puffLayer.children];
    // Téléphone : bande de route étroite, camion fixe ; il tient sa voie avec de petites corrections (fonction du défilement).
    const lane = section.querySelector('.route-lane-truck svg > g');
    let laneBody = null, laneWheels = [];
    if (lane) {
      const laneShadow = lane.querySelector('.route-truck-shadow');
      laneBody = el('g', { class: 'rx-body' });
      [...lane.children].forEach(n => {
        if (n === laneShadow) return;
        if (n.tagName.toLowerCase() === 'rect' && n.getAttribute('height') === '9') { if (Number(n.getAttribute('x')) + 9 > 0) laneWheels.push({ n, cx: Number(n.getAttribute('x')) + 9, cy: Number(n.getAttribute('y')) + 4.5 }); return; }
        laneBody.append(n);
      });
      lane.append(laneBody);
    }
    let active = null;
    function mode(on) {
      if (active === on) return;
      active = on;
      shadow.style.display = on ? '' : 'none';
      if (innerShadow) innerShadow.style.display = on ? 'none' : '';
      puffLayer.style.display = on ? '' : 'none';
      if (!on) {
        body.removeAttribute('transform'); if (machine) machine.removeAttribute('transform'); treeLayer.removeAttribute('transform');
        front.forEach(w => w.n.removeAttribute('transform'));
        if (lane) { lane.setAttribute('transform', 'rotate(90)'); laneBody.removeAttribute('transform'); laneWheels.forEach(w => w.n.removeAttribute('transform')); }
      }
    }
    return {
      sample: model.sample,
      model,
      /** Effets de l'état réaliste (on = animations permises) ; sans eux, la scène redevient exactement l'actuelle. */
      paint(state, on) {
        mode(on);
        if (!on) return;
        const { x, y, angle, steer } = state.truck;
        const r = angle * DEG, roll = state.roll;
        // Ombre : suit le camion, décalage fixe dans le monde (soleil en haut à gauche), poussée vers l'extérieur par le roulis.
        set(shadow, 'transform', `translate(${(x + 8 - Math.sin(r) * roll * 1.6).toFixed(1)} ${(y + 11 + Math.cos(r) * roll * 1.6).toFixed(1)}) rotate(${angle.toFixed(2)})`);
        set(body, 'transform', `translate(${(state.shake * .6).toFixed(2)} ${roll.toFixed(2)})`);
        if (machine) set(machine, 'transform', `translate(0 ${(roll * .7).toFixed(2)})`);
        front.forEach(w => set(w.n, 'transform', `rotate(${steer.toFixed(2)} ${w.cx} ${w.cy})`));
        const [vx, vy, vw, vh] = state.viewBox, cx = vx + vw / 2, cy = vy + vh / 2;
        set(treeLayer, 'transform', `translate(${cx.toFixed(1)} ${cy.toFixed(1)}) scale(1.035) translate(${(-cx).toFixed(1)} ${(-cy).toFixed(1)})`);
        state.puffs.forEach((pf, i) => {
          const n = puffNodes[i], show = pf.opacity > .004;
          n.style.display = show ? '' : 'none';
          if (!show) return;
          set(n, 'cx', pf.x.toFixed(1)); set(n, 'cy', pf.y.toFixed(1)); set(n, 'r', pf.r.toFixed(1)); set(n, 'opacity', pf.opacity.toFixed(3));
        });
      },
      /** Téléphone : petites corrections de trajectoire et vibrations, fonctions de la position de défilement. */
      lane(scroll, on) {
        mode(on);
        if (!on || !lane) return;
        const s = scroll * 1.4;
        const drift = 2.6 * Math.sin(s / 520) + 1.1 * Math.sin(s / 233 + 1.7);
        const heading = Math.atan((2.6 / 520) * Math.cos(s / 520) + (1.1 / 233) * Math.cos(s / 233 + 1.7)) / DEG;
        set(lane, 'transform', `translate(${(-drift).toFixed(2)} 0) rotate(${(90 + heading * 2.2).toFixed(2)})`);
        set(laneBody, 'transform', `translate(${(roadNoise(s) * .35).toFixed(2)} 0)`);
        laneWheels.forEach(w => set(w.n, 'transform', `rotate(${(heading * 6).toFixed(2)} ${w.cx} ${w.cy})`));
      }
    };
  }

  /** Scène « Livraison » : appelé par app.js à la préparation de la scène. */
  function mountArrival(element, motion) {
    const model = arrivalModel(motion);
    const truckBody = element.querySelector('.truck-body');
    const image = element.querySelector('.side-truck');
    const ramp = element.querySelector('.loading-ramp');
    const label = element.querySelector('.cab-label');
    const lights = element.querySelector('.truck-lights');
    const cargo = element.querySelector('.cargo-pose');
    // Châssis suspendu (tout sauf les roues) ; à l'intérieur, la vibration du moteur au ralenti. L'ordre de dessin
    // d'origine est gardé (rampe, poussière, caisse, roues, logo et feux) : trois enveloppes reçoivent la même suspension.
    const wrap = (node, cls) => { const g = el('g', { class: cls }); node.before(g); g.append(node); return g; };
    const chassisRamp = wrap(ramp, 'rx-chassis');
    const idle = wrap(image, 'rx-idle'), chassisBody = wrap(idle, 'rx-chassis');
    const top = [label, lights].filter(Boolean);
    const idleTop = el('g', { class: 'rx-idle' }), chassisTop = el('g', { class: 'rx-chassis' });
    if (top.length) { top[0].before(chassisTop); chassisTop.append(idleTop); top.forEach(n => idleTop.append(n)); }
    const chassisGroups = [chassisRamp, chassisBody, chassisTop], idleGroups = [idle, idleTop];
    // Ombre de contact du camion sur la route (ne monte ni ne descend avec la suspension).
    const groundShadow = el('ellipse', { class: 'rx-ground-shadow', cx: '1120', cy: String(motion.ground + 6), rx: '1060', ry: '20', fill: '#1a1714', opacity: '.22', style: 'display:none;filter:blur(9px)' });
    truckBody.prepend(groundShadow);
    // La pelle : son propre « ralenti » (moteur lancé avant de descendre).
    const cargoInner = cargo.querySelector(':scope > g');
    const cargoIdle = el('g', { class: 'rx-cargo-idle' });
    cargoInner.before(cargoIdle); cargoIdle.append(cargoInner);
    const world = element.querySelector('.travel-direction');
    const puffLayer = el('g', { class: 'rx-puffs', 'aria-hidden': 'true', style: 'display:none' });
    model.emitters.forEach(e => puffLayer.append(el('ellipse', { rx: '0', ry: '0', opacity: '0', fill: e.kind === 'smoke' ? '#3f3b38' : '#b9b2a4', style: 'display:none;filter:blur(8px)' })));
    world.append(puffLayer);
    const puffNodes = [...puffLayer.children];
    let current = null, lastDraw = 0;
    const loop = idleLoop(element, t => {
      // Pendant le défilement, le mouvement suffit : la vibration attend l'arrêt (aucune image de plus à dessiner).
      if (t !== null && current && performance.now() - lastDraw < 200) return;
      if (t === null || !current) { idleGroups.forEach(g => g.removeAttribute('transform')); cargoIdle.removeAttribute('transform'); return; }
      const truckIdle = current.p >= ARRIVAL.STOP ? 1 : 0;
      const machineIdle = current.p >= .47 ? 1 : 0;
      idleGroups.forEach(g => set(g, 'transform', truckIdle ? `translate(0 ${(vib(t, 1) * .9).toFixed(2)})` : ''));
      set(cargoIdle, 'transform', machineIdle ? `translate(0 ${(vib(t, 4) * 1.3).toFixed(2)})` : '');
    });
    return {
      sample: model.sample,
      model,
      /** Pose les effets par-dessus le dessin de drawTransport (on = animations permises). */
      apply(state, p, active) {
        groundShadow.style.display = active ? '' : 'none';
        puffLayer.style.display = active ? '' : 'none';
        // L'ombre de contact au sol remplace l'ombre portée CSS de l'illustration : même lumière, et une image légèrement
        // inclinée par la suspension n'a plus à recalculer ce filtre à chaque image (fluidité).
        image.style.filter = active ? 'none' : '';
        if (!active) {
          chassisGroups.forEach(g => g.removeAttribute('transform'));
          current = null; loop.want(false);
          return;
        }
        const fx = state.fx, c = model.chassis(fx);
        chassisGroups.forEach(g => set(g, 'transform', c.transform));
        image.removeAttribute('transform');
        set(ramp, 'transform', `translate(45 497) rotate(${model.rampAngle(state.rampAngle, c).toFixed(3)})`);
        // La pelle suit le châssis tant qu'elle est sur le pont, plus du tout une fois au sol.
        const w = fx.load, x = state.cargo.x - state.truckX;
        const dy = w * model.chassisDy(c, x, state.cargo.y);
        set(cargo, 'transform', `translate(${state.cargo.x.toFixed(2)} ${(state.cargo.y + dy).toFixed(2)}) rotate(${(state.cargo.angle + w * c.pitch + fx.rock).toFixed(3)})`);
        fx.puffs.forEach((pf, i) => {
          const n = puffNodes[i], show = pf.opacity > .004;
          n.style.display = show ? '' : 'none';
          if (!show) return;
          set(n, 'cx', pf.x.toFixed(1)); set(n, 'cy', pf.y.toFixed(1)); set(n, 'rx', pf.r.toFixed(1)); set(n, 'ry', (pf.r * .7).toFixed(1)); set(n, 'opacity', pf.opacity.toFixed(3));
        });
        current = { p }; lastDraw = performance.now();
        loop.want(p >= ARRIVAL.STOP - .002);
      }
    };
  }

  root.CLTRealisme = Object.assign({}, api, { mountRoute, mountArrival });
})(typeof globalThis === 'undefined' ? this : globalThis);
