/* Coffre d'accès de l'aperçu Fperf.
   Mise en scène pour la présentation au client : ce n'est PAS une protection réelle
   (le code des pages reste public sur GitHub Pages). Le code d'accès n'est stocké
   que sous forme d'empreinte SHA-256.
   - Le coffre : porte ronde reprise de l'application Aeralto de David (pênes qui
     s'allument à chaque chiffre, molette, porte qui pivote, lumière).
   - Le dévoilement : une housse de satin en vrai tissu 3D (WebGL, simulation de
     Verlet, éclairage par pixel), tirée par un coin comme à la livraison d'une voiture. */
(function () {
  var EMPREINTE = '158a323a7ba44870f23d96f1516dd70aa48e9a72db4ebb026b0a89e212a208ab';
  var LONGUEUR = 4, PENES = 8, CLE = 'fperf-coffre-ouvert';
  var html = document.documentElement;
  var force = /[?&]coffre\b/.test(location.search);
  try { if (!force && sessionStorage.getItem(CLE) === '1') { html.classList.remove('coffre-ferme'); return; } } catch (e) {}
  html.classList.add('coffre-ferme');
  var reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Sons synthétisés (aucun fichier) ---------- */
  var ctx = null, sonActif = true;
  function audio() { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (ctx && ctx.state === 'suspended') ctx.resume(); return ctx; }
  function bruit(duree, freq, q, vol, t0, glisse) {
    var a = audio(); if (!a || !sonActif) return; t0 = a.currentTime + (t0 || 0);
    var n = Math.floor(a.sampleRate * duree), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    var s = a.createBufferSource(); s.buffer = buf;
    var f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t0); if (glisse) f.frequency.exponentialRampToValueAtTime(glisse, t0 + duree); f.Q.value = q;
    var g = a.createGain(); g.gain.setValueAtTime(vol, t0);
    s.connect(f); f.connect(g); g.connect(a.destination); s.start(t0);
  }
  function grave(freq, duree, vol, t0) {
    var a = audio(); if (!a || !sonActif) return; t0 = a.currentTime + (t0 || 0);
    var o = a.createOscillator(), g = a.createGain(); o.type = 'sine';
    o.frequency.setValueAtTime(freq, t0); o.frequency.exponentialRampToValueAtTime(freq * 0.5, t0 + duree);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + duree);
    o.connect(g); g.connect(a.destination); o.start(t0); o.stop(t0 + duree);
  }
  var son = {
    touche: function () { bruit(0.03, 2400, 3, 0.25); bruit(0.05, 900, 4, 0.12, 0.02); },
    erreur: function () { grave(120, 0.35, 0.25); grave(90, 0.4, 0.2, 0.12); },
    penes: function () { for (var i = 0; i < PENES; i++) { bruit(0.05, 700, 2, 0.3, i * 0.07); grave(95, 0.12, 0.25, i * 0.07); } },
    molette: function () { for (var i = 0; i < 12; i++) bruit(0.02, 3000 - i * 70, 6, 0.11, i * 0.075); },
    porte: function () { bruit(1.1, 220, 4, 0.18, 0, 90); grave(45, 1.1, 0.28, 0.1); },
    souffle: function () { bruit(0.9, 300, 0.7, 0.22, 0, 2400); },
    drap: function () { bruit(1.3, 420, 0.7, 0.4, 0, 4200); bruit(0.5, 1800, 1.2, 0.18, 0.25, 600); }
  };

  /* ---------- Interface ---------- */
  var EMBLEME = '<svg viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" d="M3 7H97L87 26H31.5L40.2 43H47.5L44 50.5 58.8 79 50 96Z"/><path fill="#ff6a13" d="M53.5 32.5H83.6L63.6 71 53.6 52H59.6L56.2 44.5H50.2Z"/></svg>';
  var penes = '', tranches = '', touches = '', cases = '', k;
  for (k = 0; k < PENES; k++) penes += '<span class="cf-pene" data-allume="false" style="--a:' + (k * (360 / PENES) - 90) + 'deg;--i:' + k + '"><i></i></span>';
  for (k = 7; k >= 1; k--) tranches += '<span class="cf-tranche' + (k === 7 ? ' cf-dos' : '') + '" style="--k:' + k + '"></span>';
  ['1', '2', '3', '4', '5', '6', '7', '8', '9'].forEach(function (t) { touches += '<button type="button" data-k="' + t + '">' + t + '</button>'; });
  touches += '<button type="button" class="cf-eff" data-k="eff" aria-label="Effacer le dernier chiffre">Effacer</button><button type="button" data-k="0">0</button><button type="button" class="cf-ouvrir" data-k="ok">Ouvrir</button>';
  for (k = 0; k < LONGUEUR; k++) cases += '<span></span>';

  var c = document.createElement('div');
  c.id = 'coffre'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-modal', 'true'); c.setAttribute('aria-labelledby', 'cf-titre'); c.dataset.etat = 'repos';
  c.innerHTML =
    '<div class="cf-aurore" aria-hidden="true"></div>' +
    '<header class="cf-entete"><span class="cf-marque">' + EMBLEME + '<span>FPERF<i>.</i></span></span>' +
      '<span class="cf-conf"><svg width="14" height="16" viewBox="0 0 14 16" fill="none" aria-hidden="true"><rect x="2" y="7" width="10" height="8" rx="2" stroke="currentColor"/><path d="M4 7V4a3 3 0 0 1 6 0v3" stroke="currentColor"/></svg>Aperçu confidentiel</span></header>' +
    '<div class="cf-compo">' +
      '<aside class="cf-illu" aria-hidden="true">' +
        '<div class="cf-objet"><div class="cf-bati"></div><div class="cf-trou"></div><div class="cf-lumiere"></div>' +
          '<div class="cf-porte">' + tranches + '<div class="cf-face"></div>' + penes +
            '<div class="cf-molette"><div class="cf-grad"></div><span class="cf-repere"></span><div class="cf-centre">' + EMBLEME + '</div></div>' +
          '</div></div>' +
        '<p class="cf-legende">Ton nouveau site. <em>Sous clé.</em></p><p class="cf-sous-legende">Un aperçu privé, rien que pour toi.</p>' +
      '</aside>' +
      '<main class="cf-contenu">' +
        '<p class="cf-surtitre">Accès privé</p>' +
        '<h1 id="cf-titre">Ton nouveau site <em>t’attend.</em></h1>' +
        '<p class="cf-chapo">Entre le code à 4 chiffres pour ouvrir le coffre.</p>' +
        '<div class="cf-cases" aria-hidden="true">' + cases + '</div>' +
        '<p class="cf-etat" aria-live="assertive"></p>' +
        '<div class="cf-pave" role="group" aria-label="Pavé numérique du code d’accès">' + touches + '</div>' +
      '</main>' +
    '</div>' +
    '<footer class="cf-pied"><span>© FPERF · Maquette Belle Devanture</span>' +
      '<button type="button" class="cf-son" aria-pressed="true" aria-label="Son"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Z"/><path class="cf-onde" d="M16.5 8.5a5 5 0 0 1 0 7M19.5 5.5a9 9 0 0 1 0 13"/></svg><span>Son</span></button></footer>';

  function monte() {
    document.body.appendChild(c);
    var premier = c.querySelector('.cf-pave button'); if (premier) premier.focus({ preventScroll: true });
  }
  if (document.body) monte(); else document.addEventListener('DOMContentLoaded', monte);

  var code = '', occupe = false, etat = c.querySelector('.cf-etat'), objet = c.querySelector('.cf-objet');
  /* Seul le NOMBRE de chiffres pilote le dessin (--n), jamais leur valeur. */
  function affiche(tape) {
    var n = code.length;
    objet.style.setProperty('--n', n);
    c.querySelectorAll('.cf-cases span').forEach(function (sp, i) {
      sp.classList.toggle('pleine', i < n);
      sp.classList.remove('tape'); if (tape && i === n - 1) { void sp.offsetWidth; sp.classList.add('tape'); }
    });
    c.querySelectorAll('.cf-pene').forEach(function (p, i) { p.dataset.allume = i < n * (PENES / LONGUEUR) ? 'true' : 'false'; });
  }
  function appui(t) {
    if (occupe) return;
    var bt = c.querySelector('[data-k="' + t + '"]'); if (bt) { bt.classList.add('appui'); setTimeout(function () { bt.classList.remove('appui'); }, 120); }
    if (c.dataset.etat === 'echec') c.dataset.etat = 'repos';
    etat.textContent = '';
    if (t === 'eff') { code = code.slice(0, -1); son.touche(); affiche(false); }
    else if (t === 'ok') { verifie(); return; }
    else if (code.length < LONGUEUR) { code += t; son.touche(); affiche(true); }
    if (code.length === LONGUEUR) setTimeout(verifie, 260);
  }
  function empreinte(t) {
    if (!window.crypto || !crypto.subtle) return Promise.resolve('');
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)).then(function (h) {
      return Array.prototype.map.call(new Uint8Array(h), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    });
  }
  function verifie() {
    if (occupe) return;
    if (code.length < LONGUEUR) { etat.textContent = 'Le code compte ' + LONGUEUR + ' chiffres.'; return; }
    occupe = true;
    empreinte(code).then(function (h) {
      if (h === EMPREINTE) { ouvre(); return; }
      son.erreur(); c.dataset.etat = 'echec'; etat.textContent = 'Code incorrect. Réessaie.';
      setTimeout(function () { code = ''; affiche(false); c.dataset.etat = 'repos'; occupe = false; }, 750);
    });
  }
  c.addEventListener('click', function (e) {
    var bt = e.target.closest('[data-k]'); if (bt) { audio(); appui(bt.dataset.k); return; }
    var sn = e.target.closest('.cf-son'); if (sn) { sonActif = !sonActif; sn.setAttribute('aria-pressed', sonActif ? 'true' : 'false'); }
  });
  document.addEventListener('keydown', function onKey(e) {
    if (!document.getElementById('coffre')) { document.removeEventListener('keydown', onKey); return; }
    if (/^[0-9]$/.test(e.key)) { audio(); appui(e.key); e.preventDefault(); }
    else if (e.key === 'Backspace') { appui('eff'); e.preventDefault(); }
    else if (e.key === 'Enter' && !(e.target.closest && e.target.closest('[data-k]'))) { appui('ok'); e.preventDefault(); }
    else if (e.key === 'Tab') { // le focus reste dans le coffre
      var l = [].slice.call(c.querySelectorAll('button')), i = l.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); l[l.length - 1].focus(); } else if (!e.shiftKey && i === l.length - 1) { e.preventDefault(); l[0].focus(); }
    }
  });

  /* ---------- Ouverture ---------- */
  function ouvre() {
    try { sessionStorage.setItem(CLE, '1'); } catch (e) {}
    etat.textContent = 'Accès autorisé';
    if (reduit) { setTimeout(function () { html.classList.remove('coffre-ferme'); c.remove(); focusSite(); }, 500); return; }
    var drap = creeDrap();
    c.dataset.etat = 'ouverture';
    son.penes();
    setTimeout(son.molette, 450);
    setTimeout(son.porte, 1150);
    // la lumière du coffre envahit l'écran
    setTimeout(function () {
      var r = objet.getBoundingClientRect(), f = document.createElement('div');
      f.className = 'cf-flash'; f.style.setProperty('--fx', (r.left + r.width / 2) + 'px'); f.style.setProperty('--fy', (r.top + r.height / 2) + 'px');
      document.body.appendChild(f); void f.offsetWidth; f.classList.add('go'); son.souffle();
      setTimeout(function () { f.remove(); }, 1600);
    }, 2600);
    // derrière l'éclair : le coffre disparaît, le site est là, sous sa housse
    setTimeout(function () { html.classList.remove('coffre-ferme'); c.remove(); drap.montre(); }, 3400);
    setTimeout(function () { son.drap(); drap.tire(function () { focusSite(); }); }, 5200);
  }
  function focusSite() { var m = document.getElementById('contenu') || document.querySelector('main'); if (m) m.focus({ preventScroll: true }); }

  /* ---------- La housse : tissu 3D simulé (Verlet) et rendu en WebGL ---------- */
  function creeDrap() {
    var rien = { montre: function () {}, tire: function (fin) { if (fin) fin(); } };
    var cv = document.createElement('canvas'); cv.className = 'cf-drap'; cv.setAttribute('aria-hidden', 'true');
    var gl = null; try { gl = cv.getContext('webgl', { alpha: true, antialias: true, depth: true, premultipliedAlpha: false }); } catch (e) {}
    if (!gl) return rien;
    var dpr = Math.min(window.devicePixelRatio || 1, 2), W = window.innerWidth, H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);

    var C = W < 700 ? 36 : 66, R = Math.max(26, Math.min(64, Math.round(C * H / W)));
    var LX = W * 1.2, LY = H * 1.2, sx = LX / (C - 1), sy = LY / (R - 1), D = Math.max(W, H) * 1.6, ech = Math.min(W, H) / 800;
    var N = C * R, pos = new Float32Array(N * 3), prev = new Float32Array(N * 3), nor = new Float32Array(N * 3), uv = new Float32Array(N * 2);
    var tenu = new Uint8Array(N), ancre = new Float32Array(N * 3);
    function plis(x, y) { // les grands plis de la housse au repos
      var X = x / ech, Y = y / ech; // plis larges et irréguliers, comme une étoffe posée
      return ech * (50 * Math.sin(0.0038 * X + 1.2 * Math.sin(0.0031 * Y + 1.0) + 0.8) + 24 * Math.sin(0.0071 * X - 0.0023 * Y + 2.0 * Math.sin(0.002 * X + 0.5)) + 9 * Math.sin(0.013 * X + 0.004 * Y + 1.7 * Math.sin(0.006 * Y)));
    }
    var i, j, n, q;
    for (j = 0; j < R; j++) for (i = 0; i < C; i++) {
      n = j * C + i; q = n * 3;
      var x = -LX / 2 + i * sx, y = LY / 2 - j * sy;
      pos[q] = prev[q] = x; pos[q + 1] = prev[q + 1] = y; pos[q + 2] = prev[q + 2] = plis(x, y);
      uv[n * 2] = i / (C - 1); uv[n * 2 + 1] = j / (R - 1);
    }
    // liaisons : mailles et diagonales ; longueur au repos = longueur initiale (la housse est à l'équilibre)
    var la = [], lb = [];
    for (j = 0; j < R; j++) for (i = 0; i < C; i++) {
      n = j * C + i;
      if (i < C - 1) { la.push(n); lb.push(n + 1); }
      if (j < R - 1) { la.push(n); lb.push(n + C); }
      if (i < C - 1 && j < R - 1) { la.push(n); lb.push(n + C + 1); la.push(n + 1); lb.push(n + C); }
    }
    var NL = la.length, LA = new Uint16Array(la), LB = new Uint16Array(lb), LR = new Float32Array(NL);
    for (k = 0; k < NL; k++) { var a3 = LA[k] * 3, b3 = LB[k] * 3; LR[k] = Math.hypot(pos[b3] - pos[a3], pos[b3 + 1] - pos[a3 + 1], pos[b3 + 2] - pos[a3 + 2]); }
    // la main saisit le coin haut droit
    var rayon = Math.min(LX, LY) * 0.2, cx = LX / 2, cy = LY / 2;
    for (n = 0; n < N; n++) { q = n * 3; if (Math.hypot(pos[q] - cx, pos[q + 1] - cy) < rayon) { tenu[n] = 1; ancre[q] = pos[q]; ancre[q + 1] = pos[q + 1]; ancre[q + 2] = pos[q + 2]; } }
    var idx = new Uint16Array((C - 1) * (R - 1) * 6), p = 0;
    for (j = 0; j < R - 1; j++) for (i = 0; i < C - 1; i++) { n = j * C + i; idx[p++] = n; idx[p++] = n + C; idx[p++] = n + 1; idx[p++] = n + 1; idx[p++] = n + C; idx[p++] = n + C + 1; }

    /* -- simulation -- */
    var temps = 0, tTire = -1, G = 1500 * ech;
    function pas(dt) {
      var dt2 = dt * dt, tt = tTire >= 0 ? temps - tTire : -1, e = 0, serre = 1;
      if (tt >= 0) { var kk = tt / 1.25; e = kk * kk; serre = Math.max(0.25, 1 - 0.75 * Math.min(1, kk * 1.6)); }
      for (n = 0; n < N; n++) {
        q = n * 3;
        if (tenu[n]) { // la main : elle resserre le tissu dans le poing et part en haut à droite, vers nous
          pos[q] = cx + (ancre[q] - cx) * serre + e * W * 1.9;
          pos[q + 1] = cy + (ancre[q + 1] - cy) * serre + e * H * 0.7;
          pos[q + 2] = ancre[q + 2] * serre + Math.min(D * 0.3, e * D * 0.38);
          continue;
        }
        var x0 = pos[q], y0 = pos[q + 1], z0 = pos[q + 2];
        var vx = (x0 - prev[q]) * 0.992, vy = (y0 - prev[q + 1]) * 0.992, vz = (z0 - prev[q + 2]) * 0.985;
        // l'air s'engouffre sous le tissu : il gonfle et ondule
        var vent = Math.sin(x0 * 0.007 / ech + temps * 9) * Math.cos(y0 * 0.009 / ech - temps * 7) * 2600 * ech + 900 * ech;
        prev[q] = x0; prev[q + 1] = y0; prev[q + 2] = z0;
        pos[q] = x0 + vx; pos[q + 1] = y0 + vy - G * dt2; pos[q + 2] = Math.min(D * 0.55, z0 + vz + vent * dt2);
      }
      for (var it = 0; it < 7; it++) for (k = 0; k < NL; k++) {
        var a = LA[k], b = LB[k], qa = a * 3, qb = b * 3;
        var dx = pos[qb] - pos[qa], dy = pos[qb + 1] - pos[qa + 1], dz = pos[qb + 2] - pos[qa + 2];
        var d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.0001, r0 = LR[k];
        if (d <= r0) continue; // le tissu se plisse librement, mais ne s'étire pas
        var f = (d - r0) / d, ta = tenu[a], tb = tenu[b];
        if (ta && tb) continue;
        if (!ta && !tb) { f *= 0.5; pos[qa] += dx * f; pos[qa + 1] += dy * f; pos[qa + 2] += dz * f; pos[qb] -= dx * f; pos[qb + 1] -= dy * f; pos[qb + 2] -= dz * f; }
        else if (!ta) { pos[qa] += dx * f; pos[qa + 1] += dy * f; pos[qa + 2] += dz * f; }
        else { pos[qb] -= dx * f; pos[qb + 1] -= dy * f; pos[qb + 2] -= dz * f; }
      }
    }
    function normales() {
      for (j = 0; j < R; j++) for (i = 0; i < C; i++) {
        var g = (j * C + Math.max(i - 1, 0)) * 3, d = (j * C + Math.min(i + 1, C - 1)) * 3, h = (Math.max(j - 1, 0) * C + i) * 3, b = (Math.min(j + 1, R - 1) * C + i) * 3;
        var ux = pos[d] - pos[g], uy = pos[d + 1] - pos[g + 1], uz = pos[d + 2] - pos[g + 2];
        var vx = pos[b] - pos[h], vy = pos[b + 1] - pos[h + 1], vz = pos[b + 2] - pos[h + 2];
        var nx = vy * uz - vz * uy, ny = vz * ux - vx * uz, nz = vx * uy - vy * ux, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        q = (j * C + i) * 3; nor[q] = nx / l; nor[q + 1] = ny / l; nor[q + 2] = nz / l;
      }
    }

    /* -- rendu -- */
    var VS = 'attribute vec3 aP;attribute vec3 aN;attribute vec2 aU;uniform vec2 uDemi;uniform float uD;uniform vec3 uDec;varying vec3 vP;varying vec3 vN;varying vec2 vU;' +
      'void main(){vec3 p=aP+uDec;float w=(uD-p.z)/uD;gl_Position=vec4(p.x/uDemi.x,p.y/uDemi.y,(-p.z/uD)*w,w);vP=aP;vN=aN;vU=aU;}';
    var FS = 'precision highp float;varying vec3 vP;varying vec3 vN;varying vec2 vU;uniform sampler2D uLogo;uniform float uD;uniform float uT;uniform float uOmbre;uniform vec2 uTaille;' +
      'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}' +
      'float br(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}' +
      'float fbm(vec2 p){return br(p)*.7+br(p*2.3+7.)*.3;}' +
      'void main(){' +
      ' if(uOmbre>.5){gl_FragColor=vec4(0.,0.,0.,.085);return;}' +
      ' vec3 N=normalize(vN);vec3 V=normalize(vec3(0.,0.,uD)-vP);' +
      // petits froissements du tissu : relief fin ajouté à la normale
      ' vec2 pt=vU*uTaille/230.;float e=.3;float b0=fbm(pt);vec2 gr=vec2(fbm(pt+vec2(e,0.))-b0,fbm(pt+vec2(0.,e))-b0)/e;' +
      ' N=normalize(N+vec3(-gr.x,gr.y,0.)*.09);' +
      ' bool dos=dot(N,V)<0.;if(dos)N=-N;' +
      ' vec3 L=normalize(vec3(-.5+.28*sin(uT*.8),.62,.72));vec3 L2=normalize(vec3(.75,-.15,.45));' +
      ' float nl=max(dot(N,L),0.);float dif=nl*.85+.15*max(dot(N,L2),0.);' +
      ' vec3 Hh=normalize(L+V);float nh=max(dot(N,Hh),0.);' +
      ' vec3 T=normalize(vec3(1.,0.,0.)-N*N.x);float th=dot(T,Hh);float ani=pow(sqrt(max(1.-th*th,0.)),22.)*nl;' +
      ' float spec=pow(nh,40.)*.45+pow(nh,8.)*.24+ani*.2;' +     // satin : reflet, voile brillant et reflet étiré dans le sens du fil
      ' float nv=max(dot(N,V),0.);float fres=pow(1.-nv,3.);' +
      ' float creux=smoothstep(.55,1.,N.z);' +                    // les flancs des plis sont plus sombres
      ' float trame=.93+.07*sin(vU.x*uTaille.x*1.9)*sin(vU.y*uTaille.y*1.9);' +
      ' vec4 lg=texture2D(uLogo,vU);' +
      ' vec3 base=vec3(.105,.098,.094);vec3 lustre=vec3(1.,.95,.9);' +
      ' if(dos){base=vec3(.78,.29,.03);lustre=vec3(1.,.75,.5);}' +
      ' else{base=mix(base,vec3(.78,.74,.70),lg.r*.92);base=mix(base,vec3(1.,.416,.075),lg.g);spec*=1.+lg.r*.6;}' +
      ' float bord=min(min(vU.x,1.-vU.x),min(vU.y,1.-vU.y));float gance=1.-smoothstep(.0045,.0065,bord);' +
      ' base=mix(base,vec3(1.,.416,.075),gance);' +
      ' vec3 col=base*trame*(.2+1.1*dif)*(.5+.5*creux)+lustre*spec*(dos?.5:.8)*(.6+.4*creux)+vec3(1.,.55,.25)*fres*.09+lustre*fres*.04;' +
      ' gl_FragColor=vec4(col,1.);}';
    function sh(t, src) { var s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); return s; }
    var prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return rien;
    gl.useProgram(prog);
    var bP = gl.createBuffer(), bN = gl.createBuffer(), bU = gl.createBuffer(), bI = gl.createBuffer();
    var aP = gl.getAttribLocation(prog, 'aP'), aN = gl.getAttribLocation(prog, 'aN'), aU = gl.getAttribLocation(prog, 'aU');
    gl.bindBuffer(gl.ARRAY_BUFFER, bU); gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW); gl.enableVertexAttribArray(aU); gl.vertexAttribPointer(aU, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bI); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    function U(nom) { return gl.getUniformLocation(prog, nom); }
    gl.uniform2f(U('uDemi'), W / 2, H / 2); gl.uniform1f(U('uD'), D); gl.uniform2f(U('uTaille'), LX, LY);
    var uDec = U('uDec'), uOmbre = U('uOmbre'), uT = U('uT');
    // le logo brodé sur la housse : crème dans le canal rouge, orange dans le canal vert
    (function () {
      var t = document.createElement('canvas'); t.width = t.height = 1024; var g = t.getContext('2d');
      g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024); g.scale(1024 / LX, 1024 / LY);
      var larg = Math.min(W * 0.46, H * 0.9), fs = larg / 2.75, em = fs * 0.78, ecart = fs * 0.16;
      g.font = '800 ' + fs + 'px "Barlow Condensed", Impact, sans-serif'; g.textBaseline = 'alphabetic';
      var lMot = g.measureText('FPERF').width, lPt = g.measureText('.').width, tot = em + ecart + lMot + lPt;
      var x0 = (LX - tot) / 2, yc = LY * 0.47, base = yc + fs * 0.35;
      g.save(); g.translate(x0, yc - em / 2); g.scale(em / 100, em / 100);
      g.fillStyle = '#f00'; g.fill(new Path2D('M3 7H97L87 26H31.5L40.2 43H47.5L44 50.5 58.8 79 50 96Z'));
      g.fillStyle = '#0f0'; g.fill(new Path2D('M53.5 32.5H83.6L63.6 71 53.6 52H59.6L56.2 44.5H50.2Z')); g.restore();
      g.fillStyle = '#f00'; g.fillText('FPERF', x0 + em + ecart, base);
      g.fillStyle = '#0f0'; g.fillText('.', x0 + em + ecart + lMot, base);
      var pf = fs * 0.115; g.font = '600 ' + pf + 'px Inter, system-ui, sans-serif'; g.fillStyle = 'rgb(150,0,0)';
      var dev = 'TRAIN HARD. WIN TOGETHER.', esp = pf * 0.42, ld = 0; for (var m = 0; m < dev.length; m++) ld += g.measureText(dev[m]).width + esp;
      var xd = (LX - ld + esp) / 2; for (m = 0; m < dev.length; m++) { g.fillText(dev[m], xd, base + fs * 0.34); xd += g.measureText(dev[m]).width + esp; }
      var tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, t);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(U('uLogo'), 0);
    })();
    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    function dessine() {
      normales();
      gl.bindBuffer(gl.ARRAY_BUFFER, bP); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(aP); gl.vertexAttribPointer(aP, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bN); gl.bufferData(gl.ARRAY_BUFFER, nor, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(aN); gl.vertexAttribPointer(aN, 3, gl.FLOAT, false, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(uT, temps);
      if (tTire >= 0) { // ombre portée sur le site : plusieurs passes décalées, pour un bord doux
        gl.enable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.uniform1f(uOmbre, 1);
        for (var o = 1; o <= 6; o++) { gl.uniform3f(uDec, 7 * o * ech, -10 * o * ech, -40); gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0); }
        gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
      }
      gl.uniform1f(uOmbre, 0); gl.uniform3f(uDec, 0, 0, 0);
      gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
    }
    function dehors() { // toute la housse a quitté l'écran ?
      for (n = 0; n < N; n += 3) { q = n * 3; var w = (D - pos[q + 2]) / D, px = pos[q] / w, py = pos[q + 1] / w; if (px > -W / 2 - 30 && px < W / 2 + 30 && py > -H / 2 - 30 && py < H / 2 + 30) return false; }
      return true;
    }
    var actif = false, dernier = 0, fini = false, apres = null, images = 0, cumul = 0, qualite = 1;
    function boucle(now) {
      if (fini) return;
      var brut = (now - (dernier || now)) / 1000, dt = Math.min(brut, 1 / 18) || 1 / 60; dernier = now; temps += dt;
      // appareil lent : on baisse la définition de la housse plutôt que de ralentir le mouvement
      if (brut > 0 && ++images > 2) { // les deux premières images (compilation) ne comptent pas
        cumul += brut;
        if ((images - 2) % 8 === 0) {
          if (cumul / 8 > 0.03 && qualite > 0.3) { qualite *= 0.55; cv.width = Math.round(W * dpr * qualite); cv.height = Math.round(H * dpr * qualite); gl.viewport(0, 0, cv.width, cv.height); }
          cumul = 0;
        }
      }
      if (tTire >= 0) { var sous = Math.max(3, Math.ceil(dt * 170)); for (var u = 0; u < sous; u++) pas(dt / sous); }
      dessine();
      if (tTire >= 0 && ((temps - tTire > 1.0 && dehors()) || temps - tTire > 3.4)) { termine(); return; }
      requestAnimationFrame(boucle);
    }
    function termine() { if (fini) return; fini = true; cv.style.opacity = '0'; setTimeout(function () { cv.remove(); var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }, 380); if (apres) apres(); }
    document.body.appendChild(cv); dessine();
    return {
      montre: function () { if (!actif) { actif = true; requestAnimationFrame(boucle); } },
      tire: function (fin) { apres = fin; tTire = temps; if (!actif) { actif = true; requestAnimationFrame(boucle); } }
    };
  }
})();
