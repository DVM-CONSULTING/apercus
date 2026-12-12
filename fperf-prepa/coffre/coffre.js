/* Coffre d'accès de l'aperçu Fperf.
   Mise en scène pour la présentation au client : ce n'est PAS une protection réelle
   (le code des pages reste public sur GitHub Pages). Le code d'accès n'est stocké
   que sous forme d'empreinte SHA-256. Ouverture : cadran, boulons, porte, puis le
   drap de satin qu'on retire (simulation de tissu, sans bibliothèque). */
(function () {
  var EMPREINTE = '158a323a7ba44870f23d96f1516dd70aa48e9a72db4ebb026b0a89e212a208ab';
  var LONGUEUR = 4, CLE = 'fperf-coffre-ouvert';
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
    touche: function () { bruit(0.03, 2400, 3, 0.25); },
    erreur: function () { grave(120, 0.35, 0.25); grave(90, 0.4, 0.2, 0.12); },
    cliquetis: function () { for (var i = 0; i < 14; i++) bruit(0.02, 3200 - i * 60, 6, 0.12, i * 0.08); },
    boulons: function () { grave(70, 0.5, 0.5, 0); bruit(0.12, 600, 1.5, 0.35, 0); grave(60, 0.45, 0.35, 0.12); },
    porte: function () { bruit(1.2, 220, 4, 0.18, 0, 90); grave(45, 1.2, 0.25, 0.1); },
    drap: function () { bruit(1.1, 500, 0.8, 0.35, 0, 3800); }
  };

  /* ---------- Interface ---------- */
  var EMBLEME = '<svg viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" d="M3 7H97L87 26H31.5L40.2 43H47.5L44 50.5 58.8 79 50 96Z"/><path fill="#ff6a13" d="M53.5 32.5H83.6L63.6 71 53.6 52H59.6L56.2 44.5H50.2Z"/></svg>';
  var boulons = ''; for (var b = 0; b < 12; b++) boulons += '<i style="--a:' + (b * 30 + 15) + 'deg;--r:' + (b % 3) * 0.06 + 's"></i>';
  var touches = ''; ['1', '2', '3', '4', '5', '6', '7', '8', '9'].forEach(function (k) { touches += '<button type="button" data-k="' + k + '">' + k + '</button>'; });
  touches += '<button type="button" class="cf-eff" data-k="eff" aria-label="Effacer le dernier chiffre">Effacer</button><button type="button" data-k="0">0</button><button type="button" class="cf-ok-btn" data-k="ok">Ouvrir</button>';
  var slots = ''; for (var s = 0; s < LONGUEUR; s++) slots += '<span></span>';

  var c = document.createElement('div');
  c.id = 'coffre'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-modal', 'true'); c.setAttribute('aria-labelledby', 'cf-titre');
  c.innerHTML =
    '<div class="cf-fond"></div>' +
    '<div class="cf-scene">' +
      '<div class="cf-porte-zone" aria-hidden="true"><div class="cf-cadre"><div class="cf-porte"><div class="cf-boulons">' + boulons + '</div>' +
        '<div class="cf-face"><div class="cf-cadran"></div><div class="cf-repere"></div><div class="cf-centre">' + EMBLEME + '</div><div class="cf-poignee"></div></div>' +
      '</div></div></div>' +
      '<div class="cf-panneau">' +
        '<p class="cf-eyebrow">Accès privé<span class="cf-long"> · Aperçu confidentiel</span></p>' +
        '<h1 id="cf-titre">Ton nouveau site<br><em>t’attend.</em></h1>' +
        '<p class="cf-sous">Entre le code pour ouvrir le coffre.</p>' +
        '<div class="cf-slots" aria-hidden="true">' + slots + '</div>' +
        '<p class="cf-etat" aria-live="assertive"></p>' +
        '<div class="cf-pave" role="group" aria-label="Pavé numérique du code d’accès">' + touches + '</div>' +
      '</div>' +
    '</div>' +
    '<button type="button" class="cf-son" aria-pressed="true" aria-label="Son"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9H4Z"/><path class="cf-onde" d="M16.5 8.5a5 5 0 0 1 0 7M19.5 5.5a9 9 0 0 1 0 13"/></svg></button>' +
    '<p class="cf-signature">Belle Devanture · Maquette Fperf</p>';

  function monte() {
    document.body.appendChild(c);
    // cadran tourné au hasard au départ
    c.querySelector('.cf-cadran').style.transform = 'rotate(' + Math.round(Math.random() * 360) + 'deg)';
    var premier = c.querySelector('.cf-pave button'); if (premier) premier.focus({ preventScroll: true });
  }
  if (document.body) monte(); else document.addEventListener('DOMContentLoaded', monte);

  var code = '', occupe = false, etat = c.querySelector('.cf-etat');
  function affiche() {
    c.querySelectorAll('.cf-slots span').forEach(function (sp, i) { sp.classList.toggle('plein', i < code.length); });
  }
  function appui(k) {
    if (occupe) return;
    var bt = c.querySelector('[data-k="' + k + '"]'); if (bt) { bt.classList.add('appui'); setTimeout(function () { bt.classList.remove('appui'); }, 120); }
    c.classList.remove('cf-erreur'); etat.textContent = '';
    if (k === 'eff') { code = code.slice(0, -1); son.touche(); }
    else if (k === 'ok') { verifie(); return; }
    else if (code.length < LONGUEUR) { code += k; son.touche(); }
    affiche();
    if (code.length === LONGUEUR) setTimeout(verifie, 180);
    else etat.textContent = code.length ? code.length + ' chiffre' + (code.length > 1 ? 's' : '') + ' sur ' + LONGUEUR : '';
  }
  function empreinte(t) {
    if (!window.crypto || !crypto.subtle) return Promise.resolve('');
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)).then(function (h) {
      return Array.prototype.map.call(new Uint8Array(h), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    });
  }
  function verifie() {
    if (occupe || code.length < LONGUEUR) { if (code.length < LONGUEUR) { etat.textContent = 'Le code compte ' + LONGUEUR + ' chiffres.'; } return; }
    occupe = true;
    empreinte(code).then(function (h) {
      if (h === EMPREINTE) { ouvre(); return; }
      son.erreur(); c.classList.add('cf-erreur'); etat.textContent = 'Code incorrect. Réessaie.';
      var cad = c.querySelector('.cf-cadran'); cad.style.transform = 'rotate(' + Math.round(Math.random() * 360) + 'deg)';
      setTimeout(function () { code = ''; affiche(); occupe = false; }, 650);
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
    c.classList.add('cf-ok'); etat.textContent = 'Accès autorisé';
    if (reduit) { setTimeout(fin, 500); return; }
    var drap = creeDrap();
    setTimeout(function () { son.cliquetis(); c.classList.add('cf-ouvre'); c.style.setProperty('--tour', (-720 - Math.random() * 90) + 'deg'); c.querySelector('.cf-cadran').style.transform = ''; }, 350);
    setTimeout(function () { son.boulons(); }, 1450);
    setTimeout(function () { son.porte(); c.classList.add('cf-porte-ouverte'); }, 1900);
    setTimeout(function () { html.classList.remove('coffre-ferme'); c.classList.add('cf-fini'); }, 3000);
    setTimeout(function () { son.drap(); html.classList.add('cf-revele'); var l = document.createElement('div'); l.className = 'cf-lumiere'; document.body.appendChild(l); drap.tire(); }, 3700);
    setTimeout(function () { if (c.parentNode) c.remove(); }, 4300);
    setTimeout(function () { var l = document.querySelector('.cf-lumiere'); if (l) l.remove(); html.classList.remove('cf-revele'); focusSite(); }, 6600);
  }
  function fin() { html.classList.remove('coffre-ferme'); c.remove(); focusSite(); }
  function focusSite() { var m = document.getElementById('contenu') || document.querySelector('main'); if (m) m.focus({ preventScroll: true }); }

  /* ---------- Drap de satin : tissu simulé (intégration de Verlet) ---------- */
  function creeDrap() {
    var cv = document.createElement('canvas'); cv.className = 'cf-drap'; cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);
    var g = cv.getContext('2d'), dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = window.innerWidth, H = window.innerHeight; cv.width = W * dpr; cv.height = H * dpr; g.scale(dpr, dpr);
    var ec = document.createElement('canvas'), RED = 12; ec.width = Math.ceil(W / RED); ec.height = Math.ceil(H / RED);
    var e = ec.getContext('2d'); e.scale(1 / RED, 1 / RED);
    var mc = document.createElement('canvas'); mc.width = cv.width; mc.height = cv.height; var mk = mc.getContext('2d'); mk.scale(dpr, dpr); mk.fillStyle = mk.strokeStyle = '#000'; mk.lineWidth = 2.6;
    var C = W < 700 ? 30 : 54, R = Math.max(12, Math.round(C * H / W) + 2);
    var x0 = -W * 0.05, y0 = -H * 0.04, sx = (W * 1.1) / (C - 1), sy = (H * 1.08) / (R - 1);
    var P = [], L = [], LUM = new Float32Array(C * R);
    for (var j = 0; j < R; j++) for (var i = 0; i < C; i++) {
      var x = x0 + i * sx, y = y0 + j * sy;
      P.push({ x: x, y: y, px: x, py: y, rx: x, ry: y, fixe: j === 0, tenu: false, i: i, j: j });
    }
    function id(i, j) { return j * C + i; }
    for (j = 0; j < R; j++) for (i = 0; i < C; i++) {
      if (i < C - 1) L.push([id(i, j), id(i + 1, j), sx]);
      if (j < R - 1) L.push([id(i, j), id(i, j + 1), sy]);
    }
    // la main saisit le coin haut droit
    var main = P.filter(function (p) { return (p.j <= 2 && p.i >= C - Math.round(C * 0.28)) || (p.i === C - 1 && p.j <= R * 0.35); });
    var tire = false, t = 0, fini = false, dernier = 0;
    function plis(p) { return Math.sin(p.i * 0.55 + p.j * 0.18) * 0.5 + Math.sin(p.i * 0.17 - p.j * 0.5 + 1.3) * 0.35 + Math.sin((p.i + p.j) * 1.1) * 0.12; }
    function pas(dt) {
      var g2 = 2600 * dt * dt;
      if (tire) {
        t += dt; var k = Math.min(t / 1.25, 1), e = k * k * (3 - 2 * k) * 0.35 + k * k * 0.65;
        main.forEach(function (p) {
          if (k < 1) { p.tenu = true; p.x = p.rx + W * 1.9 * e + Math.sin(t * 7 + p.j) * 6; p.y = p.ry - H * 1.05 * e; }
          else if (p.tenu) { p.tenu = false; }
        });
      }
      P.forEach(function (p) {
        if (p.fixe || p.tenu) return;
        var vx = (p.x - p.px) * 0.985, vy = (p.y - p.py) * 0.985;
        p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + g2;
      });
      for (var it = 0; it < 5; it++) L.forEach(function (l) {
        var a = P[l[0]], b2 = P[l[1]], dx = b2.x - a.x, dy = b2.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 0.001;
        if (d < l[2]) return; // le tissu se plisse librement, il ne s'étire pas
        var f = (d - l[2]) / d * 0.5, ax = dx * f, ay = dy * f;
        var fa = a.fixe || a.tenu, fb = b2.fixe || b2.tenu;
        if (!fa && !fb) { a.x += ax; a.y += ay; b2.x -= ax; b2.y -= ay; }
        else if (!fa) { a.x += ax * 2; a.y += ay * 2; }
        else if (!fb) { b2.x -= ax * 2; b2.y -= ay * 2; }
      });
    }
    function dessine() {
      g.clearRect(0, 0, W, H); e.fillStyle = '#1a1512'; e.fillRect(-W, -H, W * 3, H * 3); mk.clearRect(0, 0, W, H);
      var dehors = true;
      // lumière calculée à chaque sommet (pente du tissu et froissement), puis moyennée par facette
      for (var jj = 0; jj < R; jj++) for (var ii = 0; ii < C; ii++) {
        var q = P[id(ii, jj)], qi = P[id(Math.min(ii + 1, C - 1), jj)], qm = P[id(Math.max(ii - 1, 0), jj)], qj = P[id(ii, Math.min(jj + 1, R - 1))], qn = P[id(ii, Math.max(jj - 1, 0))];
        var ux = (qi.x - qm.x), uy = (qi.y - qm.y), vx = (qj.x - qn.x), vy = (qj.y - qn.y);
        var nu = Math.max(1, Math.abs(qi.i - qm.i)) * sx, nv = Math.max(1, Math.abs(qj.j - qn.j)) * sy;
        var aire = (ux * vy - uy * vx) / (nu * nv), pente = (uy / nu) - (vx / nv);
        LUM[id(ii, jj)] = Math.max(0.02, Math.min(1, 0.4 + plis(q) * 0.14 + pente * 0.8 - (1 - Math.min(aire, 1)) * 0.5));
      }
      for (var j = 0; j < R - 1; j++) for (var i = 0; i < C - 1; i++) {
        var a = P[id(i, j)], b2 = P[id(i + 1, j)], c2 = P[id(i + 1, j + 1)], d = P[id(i, j + 1)];
        if (dehors && (a.x < W && a.y < H && a.x > -60 && a.y > -60)) dehors = false;
        var lum = (LUM[id(i, j)] + LUM[id(i + 1, j)] + LUM[id(i + 1, j + 1)] + LUM[id(i, j + 1)]) / 4;
        var r = 13 + lum * 58, gg = 11 + lum * 44, bb = 10 + lum * 37;
        if (lum > 0.66) { var s2 = Math.min(1, (lum - 0.66) * 2.6); r += 150 * s2; gg += 92 * s2; bb += 58 * s2; }
        e.fillStyle = 'rgb(' + Math.min(255, r | 0) + ',' + Math.min(255, gg | 0) + ',' + Math.min(255, bb | 0) + ')';
        e.beginPath(); e.moveTo(a.x, a.y); e.lineTo(b2.x, b2.y); e.lineTo(c2.x, c2.y); e.lineTo(d.x, d.y); e.closePath(); e.fill();
        e.strokeStyle = e.fillStyle; e.lineWidth = 14; e.stroke();
        mk.beginPath(); mk.moveTo(a.x, a.y); mk.lineTo(b2.x, b2.y); mk.lineTo(c2.x, c2.y); mk.lineTo(d.x, d.y); mk.closePath(); mk.fill(); mk.stroke();
      }
      // l'éclairage, peint en basse définition, est agrandi en douceur (effet satin),
      // puis découpé net à la forme exacte du tissu
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(ec, 0, 0, W, H);
      g.globalCompositeOperation = 'destination-in'; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(mc, 0, 0); g.restore();
      g.globalCompositeOperation = 'source-over';
      // liseré orange sur le bord bas et le bord gauche (finition « housse de luxe »)
      g.strokeStyle = 'rgba(255,106,19,.85)'; g.lineWidth = 3; g.beginPath();
      for (i = 0; i < C; i++) { var p = P[id(i, R - 1)]; if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); }
      g.stroke();
      return dehors;
    }
    dessine();
    function boucle(now) {
      if (fini) return;
      var dt = Math.min((now - (dernier || now)) / 1000, 1 / 30) || 1 / 60; dernier = now;
      pas(dt / 2); pas(dt / 2);
      var dehors = dessine();
      if ((tire && t > 1.4 && dehors) || t > 3.2) { fini = true; cv.remove(); return; }
      requestAnimationFrame(boucle);
    }
    return {
      tire: function () {
        P.forEach(function (p) { if (p.j === 0) p.fixe = false; });
        tire = true; requestAnimationFrame(boucle);
      }
    };
  }
})();
