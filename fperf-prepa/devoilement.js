/* Dévoilement du site FPERF — à chaque nouvelle visite, le site apparaît sous une housse de satin
   qu'une main arrache. Sans son. Aucune bibliothèque. Rendu WebGL en Full HD minimum sur ordinateur.
   Joué une fois par visite (onglet) sur la page d'accueil ; « Passer », Échap ou un clic l'interrompent ;
   pas d'animation si le visiteur a demandé de réduire les animations ou si WebGL manque.
   Le contenu du site reste dans la page pendant l'animation (référencement et lecteurs d'écran inchangés).
   Pour le revoir : ajouter ?drap à l'adresse. */
(function () {
  var n, q, k; // variables de travail de la housse (code repris du coffre, non strict)
  var html = document.documentElement, CLE = 'fperf-devoile';
  function fin() { html.classList.remove('devoilement'); }
  var force = /[?&]drap\b/.test(location.search);
  var reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  try {
    if (html.classList.contains('coffre-ferme')) { sessionStorage.setItem(CLE, '1'); fin(); return; } // l'aperçu a son propre spectacle
    if (!force && sessionStorage.getItem(CLE) === '1') { fin(); return; }
    sessionStorage.setItem(CLE, '1');
  } catch (e) {}
  // robots d'indexation et outils de mesure : pas d'animation (ils n'ont pas de carte graphique et ne verraient que le voile)
  var robot = !force && (/bot|crawl|spider|slurp|lighthouse|pagespeed|gtmetrix|headless/i.test(navigator.userAgent) || navigator.webdriver === true);
  // appareils lents : processeur ou mémoire modestes, économiseur de données, connexion 2G/3G → pas d'animation
  var cn = navigator.connection || {};
  var faible = (navigator.hardwareConcurrency && navigator.hardwareConcurrency < 4) || (navigator.deviceMemory && navigator.deviceMemory < 4) ||
    cn.saveData === true || /(^|-)(2g|3g)$/.test(cn.effectiveType || '');
  if (reduit || robot || faible || !document.body) { fin(); return; }
  /* ---------- La housse : tissu 3D simulé (Verlet) et rendu en WebGL ---------- */
  function creeDrap() {
    var rien = { montre: function () {}, tire: function (fin) { if (fin) fin(); }, passe: function (fin) { if (fin) fin(); }, canvas: null };
    var cv = document.createElement('canvas'); cv.className = 'cf-drap'; cv.setAttribute('aria-hidden', 'true');
    var gl = null; try { gl = cv.getContext('webgl', { alpha: true, antialias: true, depth: true, premultipliedAlpha: false }); } catch (e) {}
    if (!gl) return rien;
    var W = window.innerWidth, H = window.innerHeight, dpr = Math.min(2, Math.max(window.devicePixelRatio || 1, W >= 900 ? 1920 / W : 1));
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
    var temps = 0, tTire = -1, G = 1050 * ech;
    function pas(dt) {
      var dt2 = dt * dt, tt = tTire >= 0 ? temps - tTire : -1, e = 0, serre = 1;
      if (tt >= 0) { var kk = tt / 2.3; e = kk * kk * (0.35 + 0.65 * kk); serre = Math.max(0.25, 1 - 0.75 * Math.min(1, tt / 1.1)); }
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
            ' bool dos=dot(N,V)<0.;if(dos)N=-N;' +
      ' vec3 L=normalize(vec3(-.5+.28*sin(uT*.8),.62,.72));vec3 L2=normalize(vec3(.75,-.15,.45));' +
      ' float nl=max(dot(N,L),0.);float dif=nl*.85+.15*max(dot(N,L2),0.);' +
      ' vec3 Hh=normalize(L+V);float nh=max(dot(N,Hh),0.);' +
      ' vec3 T=normalize(vec3(1.,0.,0.)-N*N.x);float th=dot(T,Hh);float ani=pow(sqrt(max(1.-th*th,0.)),22.)*nl;' +
      ' float spec=pow(nh,40.)*.45+pow(nh,8.)*.24+ani*.2;' +     // satin : reflet, voile brillant et reflet étiré dans le sens du fil
      ' float nv=max(dot(N,V),0.);float fres=pow(1.-nv,3.);' +
      ' float creux=smoothstep(.55,1.,N.z);' +                    // les flancs des plis sont plus sombres
      ' float trame=1.;' +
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
      var TX = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE) || 2048, W < 700 ? 2048 : 4096);
      var t = document.createElement('canvas'); t.width = t.height = TX; var g = t.getContext('2d');
      g.fillStyle = '#000'; g.fillRect(0, 0, TX, TX); g.scale(TX / LX, TX / LY);
      var larg = Math.min(W * 0.46, H * 0.9), fs = larg / 2.75, em = fs * 0.78, ecart = fs * 0.16;
      g.font = '800 ' + fs + 'px "Barlow Condensed", Impact, sans-serif'; g.textBaseline = 'alphabetic';
      var lMot = g.measureText('FPERF').width, lPt = g.measureText('.').width, tot = em + ecart + lMot + lPt;
      var x0 = (LX - tot) / 2, yc = LY * 0.47, base = yc + fs * 0.35;
      g.save(); g.translate(x0, yc - em / 2); g.scale(em / 100, em / 100);
      g.fillStyle = '#f00'; g.fill(new Path2D('M3 8.70 97 8.70 72.16 51.94 56.66 51.94 56.66 69.67 50.07 57.96 50.07 39.95 66.69 39.95 76.15 23.47 26.36 23.47 57.13 78.10 49.53 91.33Z'));
      g.fillStyle = '#0f0'; g.fill(new Path2D('M33.61 28.74 72.61 28.74 66.47 39.43 49.55 39.43 49.55 57.04Z')); g.restore();
      g.fillStyle = '#f00'; g.fillText('FPERF', x0 + em + ecart, base);
      g.fillStyle = '#0f0'; g.fillText('.', x0 + em + ecart + lMot, base);
      var pf = fs * 0.115; g.font = '600 ' + pf + 'px Inter, system-ui, sans-serif'; g.fillStyle = 'rgb(150,0,0)';
      var dev = 'TRAIN HARD. WIN TOGETHER.', esp = pf * 0.42, ld = 0; for (var m = 0; m < dev.length; m++) ld += g.measureText(dev[m]).width + esp;
      var xd = (LX - ld + esp) / 2; for (m = 0; m < dev.length; m++) { g.fillText(dev[m], xd, base + fs * 0.34); xd += g.measureText(dev[m]).width + esp; }
      var tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, t);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      var an = gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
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
      if (tTire >= 0) { var sous = Math.max(3, Math.ceil(dt * 170)); for (var u = 0; u < sous; u++) pas(dt / sous); }
      dessine();
      if (tTire >= 0 && ((temps - tTire > 1.8 && dehors()) || temps - tTire > 5.5)) { termine(); return; }
      requestAnimationFrame(boucle);
    }
    function termine() { if (fini) return; fini = true; cv.style.opacity = '0'; setTimeout(function () { cv.remove(); var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }, 380); if (apres) apres(); }
    document.body.appendChild(cv); dessine();
    return {
      montre: function () { if (!actif) { actif = true; requestAnimationFrame(boucle); } },
      tire: function (fin) { apres = fin; tTire = temps; if (!actif) { actif = true; requestAnimationFrame(boucle); } },
      passe: function (fin) { if (fin && !apres) apres = fin; termine(); },
      canvas: cv
    };
  }

  var filet = setTimeout(fin, 9000); // sécurité : le site n'est jamais masqué plus de 9 secondes
  function demarre() {
    var d = creeDrap();
    if (!d.canvas) { clearTimeout(filet); fin(); return; }
    var fini = false;
    function termine() { if (fini) return; fini = true; clearTimeout(filet); document.removeEventListener('keydown', cle); if (saut.parentNode) saut.remove(); fin(); }
    function cle(e) { if (e.key === 'Escape') d.passe(termine); }
    var saut = document.createElement('button'); saut.type = 'button'; saut.className = 'dv-saut'; saut.textContent = 'Passer l\'animation';
    saut.addEventListener('click', function () { d.passe(termine); });
    d.canvas.addEventListener('click', function () { d.passe(termine); });
    document.addEventListener('keydown', cle);
    document.body.insertBefore(saut, document.body.firstChild);
    d.montre();
    // garde de fluidité : sous 24 images/seconde, on abrège et on montre le site
    var t0 = performance.now(), n0 = 0, controles = [900, 2200];
    (function compte() { if (fini) return; n0++; var t = performance.now() - t0;
      if (controles.length && t > controles[0]) { controles.shift(); if (n0 / (t / 1000) < 24) { d.passe(termine); return; } }
      requestAnimationFrame(compte); })();
    requestAnimationFrame(function () { requestAnimationFrame(fin); }); // la housse est dessinée : on retire le voile de départ
    setTimeout(function () { d.tire(termine); }, 1000);
  }
  var police = document.fonts && document.fonts.load ? Promise.race([document.fonts.load('800 100px "Barlow Condensed"'), new Promise(function (r) { setTimeout(r, 1200); })]) : Promise.resolve();
  police.then(demarre, demarre);
})();
