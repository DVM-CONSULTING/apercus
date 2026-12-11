/* Pied de page : « FPERF. » en particules qu'on peut frapper.
   La souris bouscule les points ; un clic (ou un toucher) déclenche une onde de choc,
   les points s'embrasent, volent, puis reviennent former le mot. Sans bibliothèque.
   Repli : le mot en contour (CSS). Maquette de démonstration Fperf. */
(function () {
  var hote = document.querySelector('.pied-gl');
  if (!hote) return;
  var reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var canvas = hote.querySelector('canvas');
  var gl = canvas.getContext('webgl', { antialias: false, alpha: true });
  if (!gl) return;

  var N = window.innerWidth < 700 ? 6000 : 14000;
  var W = 1200, H = 420;
  var cible = new Float32Array(N * 2), pos = new Float32Array(N * 2), vit = new Float32Array(N * 2);
  var gpu = new Float32Array(N * 3), rnd = new Float32Array(N);
  var asp = 3, ondes = [], souris = { x: 9, y: 9, vx: 0, vy: 0, dedans: false };

  function mot() {
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d'); x.fillStyle = '#fff';
    x.font = '800 400px "Barlow Condensed", Impact, sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('FPERF.', W / 2, H / 2 + 14);
    var d = x.getImageData(0, 0, W, H).data, pts = [];
    for (var y = 0; y < H; y += 2) for (var i = 0; i < W; i += 2) if (d[(y * W + i) * 4 + 3] > 128) pts.push(i, y);
    var n = pts.length / 2;
    for (var k = 0; k < N; k++) {
      var j = (Math.random() * n) | 0;
      cible[k * 2] = (pts[j * 2] + Math.random() * 2) / W * 2 - 1;
      cible[k * 2 + 1] = -((pts[j * 2 + 1] + Math.random() * 2) / H * 2 - 1);
      // départ : dispersés, ils se rassemblent à l'arrivée
      pos[k * 2] = (Math.random() * 2 - 1) * 1.2; pos[k * 2 + 1] = (Math.random() * 2 - 1) * 1.6;
      rnd[k] = Math.random();
    }
  }

  var vs = [
    'attribute vec3 aP; attribute float aR; uniform float uPx; varying float vH; varying float vR;',
    'void main(){ gl_Position = vec4(aP.xy, 0.0, 1.0); vH = aP.z; vR = aR;',
    '  gl_PointSize = uPx * (1.3 + aR*1.5) * (1.0 + min(aP.z, 1.0)*1.6); }'].join('\n');
  var fs = [
    'precision mediump float; varying float vH; varying float vR;',
    'void main(){ vec2 c = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.1, length(c));',
    '  vec3 froid = mix(vec3(1.0,0.40,0.07), vec3(0.96,0.93,0.89), step(0.88, vR));',
    '  vec3 chaud = mix(vec3(1.0,0.62,0.12), vec3(1.0,0.97,0.85), smoothstep(0.5, 1.0, vH));',
    '  vec3 col = mix(froid, chaud, smoothstep(0.0, 0.5, vH));',
    '  gl_FragColor = vec4(col, a * (0.7 + vR*0.3)); }'].join('\n');
  function sh(t, src) { var s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); return s; }
  var prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  var bufP = gl.createBuffer(), bufR = gl.createBuffer();
  var locP = gl.getAttribLocation(prog, 'aP'), locR = gl.getAttribLocation(prog, 'aR'), uPx = gl.getUniformLocation(prog, 'uPx');

  function taille() {
    var r = canvas.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height); asp = r.width / r.height;
    gl.uniform1f(uPx, dpr * Math.max(1.1, r.width / 1000));
  }

  function frappe(x, y, force) {
    ondes.push({ x: x, y: y, t: 0, f: force });
    if (ondes.length > 4) ondes.shift();
    hote.classList.remove('coup'); void hote.offsetWidth; hote.classList.add('coup');
  }

  function pas(dt) {
    var i, o, k;
    for (o = 0; o < ondes.length; o++) ondes[o].t += dt;
    while (ondes.length && ondes[0].t > 1.4) ondes.shift();
    var sv = Math.min(Math.hypot(souris.vx, souris.vy) * 6, 1.5);
    for (i = 0; i < N; i++) {
      var ix = i * 2, x = pos[ix], y = pos[ix + 1], vx = vit[ix], vy = vit[ix + 1];
      // ressort vers la lettre
      vx += (cible[ix] - x) * 0.035; vy += (cible[ix + 1] - y) * 0.035;
      // la souris bouscule, d'autant plus fort qu'elle va vite
      if (souris.dedans) {
        var dx = (x - souris.x) * asp, dy = y - souris.y, d2 = dx * dx + dy * dy;
        if (d2 < 0.09) { var f = (0.09 - d2) * (0.06 + sv) * 0.9, d = Math.sqrt(d2) + 1e-4; vx += dx / d / asp * f + souris.vx * 0.5 * (0.09 - d2) * 8; vy += dy / d * f + souris.vy * 0.5 * (0.09 - d2) * 8; }
      }
      // ondes de choc : un anneau qui s'élargit et projette les points
      for (o = 0; o < ondes.length; o++) {
        var w = ondes[o], ex = (x - w.x) * asp, ey = y - w.y, r = Math.sqrt(ex * ex + ey * ey) + 1e-4, front = w.t * 4.2, e = r - front;
        if (e > -0.35 && e < 0.12) { var p = (1 - Math.abs(e) / 0.35) * w.f * (1 - w.t / 1.4) * (0.6 + rnd[i]); if (p > 0) { vx += ex / r / asp * p * 0.026; vy += ey / r * p * 0.026; } }
      }
      vx *= 0.9; vy *= 0.9; x += vx; y += vy;
      pos[ix] = x; pos[ix + 1] = y; vit[ix] = vx; vit[ix + 1] = vy;
      k = i * 3; gpu[k] = x; gpu[k + 1] = y; gpu[k + 2] = Math.min(Math.hypot(vx * asp, vy) * 28, 1.6);
    }
    souris.vx *= 0.8; souris.vy *= 0.8;
  }

  function dessine() {
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufP); gl.bufferData(gl.ARRAY_BUFFER, gpu, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(locP); gl.vertexAttribPointer(locP, 3, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.POINTS, 0, N);
  }

  var visible = false, lance = false, dernier = 0, auto = 0;
  function boucle(t) {
    if (!visible) { lance = false; return; }
    var dt = Math.min((t - dernier) / 1000, 0.05); dernier = t;
    // sans interaction, un coup part tout seul de temps en temps : le pied de page vit
    auto += dt; if (!souris.dedans && auto > 4.5) { auto = 0; var rr = canvas.getBoundingClientRect(), gauche = Math.random() < 0.5; coupDeGant(rr.width * (0.3 + Math.random() * 0.4), rr.height * (0.35 + Math.random() * 0.3), gauche ? (Math.random() - 0.5) * 0.6 : Math.PI + (Math.random() - 0.5) * 0.6, 1.2); setTimeout(function () { if (!souris.dedans && gant) gant.classList.remove('vu'); }, 650); }
    pas(dt); dessine(); requestAnimationFrame(boucle);
  }
  function demarre() { if (!lance && visible) { lance = true; dernier = performance.now(); requestAnimationFrame(boucle); } }

  function versGL(e) {
    var r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1)];
  }
  /* ---- Le gant : il suit le geste et frappe quand on accélère ---- */
  var gant = hote.querySelector('.gant'), gAngle = 0, dernierCoup = 0, dernierT = 0, dernierPx = null, cacheT = 0;
  function poseGant(px, py, angle) {
    if (!gant) return;
    var retourne = Math.abs(angle) > Math.PI / 2 ? -1 : 1;
    gant.style.transform = 'translate(' + px + 'px,' + py + 'px) rotate(' + angle + 'rad) scaleY(' + retourne + ')';
    gant.classList.add('vu');
  }
  function coupDeGant(px, py, angle, force) {
    var r = canvas.getBoundingClientRect();
    // point d'impact : un peu devant le gant, dans le sens du geste
    var ix = px + Math.cos(angle) * 46, iy = py + Math.sin(angle) * 46;
    frappe((ix / r.width) * 2 - 1, -((iy / r.height) * 2 - 1), force);
    // en plus de l'onde, les points partent dans la direction du coup
    var gx = (ix / r.width) * 2 - 1, gy = -((iy / r.height) * 2 - 1), dx = Math.cos(angle), dy = -Math.sin(angle);
    for (var i = 0; i < N; i++) {
      var ex = (pos[i * 2] - gx) * asp, ey = pos[i * 2 + 1] - gy, d2 = ex * ex + ey * ey;
      if (d2 < 0.16) { var f = (0.16 - d2) * force * 0.45 * (0.5 + rnd[i]); vit[i * 2] += dx / asp * f; vit[i * 2 + 1] += dy * f; }
    }
    poseGant(px, py, angle);
    if (gant) { gant.classList.remove('tape'); void gant.offsetWidth; gant.classList.add('tape'); }
    if (navigator.vibrate) { try { navigator.vibrate(force > 1.6 ? 28 : 14); } catch (e) {} }
    dernierCoup = performance.now();
  }
  function local(e) { var r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }

  canvas.addEventListener('pointermove', function (e) {
    var p = versGL(e), l = local(e), t = performance.now();
    if (souris.dedans) { souris.vx = p[0] - souris.x; souris.vy = p[1] - souris.y; }
    souris.x = p[0]; souris.y = p[1]; souris.dedans = true; auto = 0;
    if (dernierPx) {
      var dx = l[0] - dernierPx[0], dy = l[1] - dernierPx[1], dt = Math.max(t - dernierT, 1), v = Math.hypot(dx, dy) / dt; // px par ms
      if (Math.hypot(dx, dy) > 3) gAngle = Math.atan2(dy, dx);
      poseGant(l[0], l[1], gAngle);
      // geste rapide = coup. Plus c'est rapide, plus ça cogne.
      if (v > 1.0 && t - dernierCoup > 240) coupDeGant(l[0], l[1], gAngle, Math.min(0.9 + v * 0.55, 2.6));
    }
    dernierPx = l; dernierT = t; clearTimeout(cacheT);
    if (e.pointerType !== 'mouse') cacheT = setTimeout(function () { if (gant) gant.classList.remove('vu'); souris.dedans = false; dernierPx = null; }, 700);
  });
  canvas.addEventListener('pointerleave', function (e) { souris.dedans = false; dernierPx = null; if (e.pointerType === 'mouse' && gant) gant.classList.remove('vu'); });
  canvas.addEventListener('pointerdown', function (e) {
    var l = local(e); auto = 0;
    if (e.pointerType !== 'mouse') gAngle = l[0] < canvas.getBoundingClientRect().width / 2 ? 0.25 : Math.PI - 0.25; // au doigt : le gant vient du bord
    coupDeGant(l[0], l[1], gAngle, 1.7);
    if (e.pointerType !== 'mouse') { clearTimeout(cacheT); cacheT = setTimeout(function () { if (gant) gant.classList.remove('vu'); }, 700); }
    if (reduit) { visible = true; demarre(); setTimeout(function () { visible = false; }, 2500); }
  });
  canvas.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); var r = canvas.getBoundingClientRect(); coupDeGant(r.width * 0.42, r.height * 0.5, 0, 1.7); setTimeout(function () { if (gant) gant.classList.remove('vu'); }, 700); } });
  window.addEventListener('resize', taille);

  function init() {
    mot();
    gl.bindBuffer(gl.ARRAY_BUFFER, bufR); gl.bufferData(gl.ARRAY_BUFFER, rnd, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(locR); gl.vertexAttribPointer(locR, 1, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    taille(); hote.classList.add('gl-ok');
    if (reduit) { for (var i = 0; i < N * 2; i++) pos[i] = cible[i]; pas(0); dessine(); return; }
    new IntersectionObserver(function (e) { visible = e[0].isIntersecting; demarre(); }, { threshold: 0.15 }).observe(canvas);
  }
  (document.fonts && document.fonts.load ? document.fonts.load('800 100px "Barlow Condensed"') : Promise.resolve()).then(init, init);
})();
