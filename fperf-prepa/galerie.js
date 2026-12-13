/* Galerie FPERF — carrousel WebGL (transition « liquide » + séparation des couleurs) piloté par GSAP.
   Sans WebGL ou avec « réduire les animations » : fondu simple d'images. Aucune bibliothèque externe
   hormis vendor/gsap.min.js (hébergé sur le site). */
(function () {
  'use strict';
  var donnees = document.getElementById('galerie-data');
  var scene = document.getElementById('gal-scene');
  if (!donnees || !scene || !window.gsap) return;
  var D = JSON.parse(donnees.textContent);
  var N = D.length;
  var gsap = window.gsap;
  var reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var etage = scene.querySelector('.gal-etage');
  var canvas = scene.querySelector('.gal-gl');
  var repli = scene.querySelector('.gal-repli');
  var numCur = scene.querySelector('.gal-num-cur');
  var legende = scene.querySelector('.gal-leg');
  var barre = scene.querySelector('.gal-barre i');
  var annonce = scene.querySelector('.gal-annonce');
  var btnPrec = scene.querySelector('[data-gal="prec"]');
  var btnSuiv = scene.querySelector('[data-gal="suiv"]');
  var btnLecture = scene.querySelector('[data-gal="lecture"]');
  var cadreTxt = scene.querySelector('.gal-cadre-aria');
  var cur = 0, occupe = false, enAttente = null, visible = false, survol = false, pauseUtilisateur = reduit, focusDedans = false;
  var etat = { p: 0, dir: 1, vel: 0, ox: 0, oy: 0 };
  var deux = function (n) { return (n < 9 ? '0' : '') + (n + 1); };
  var src = function (i) { return 'img/galerie/' + D[i].s + '.webp'; };

  /* ---------- WebGL ---------- */
  var gl = null, prog, U = {}, textures = {}, t0 = null, t1 = null, s0 = [1, 1], s1 = [1, 1], carte = [0, 0, 1, 1], dpr = 1, W = 1, H = 1;
  function initGL() {
    if (reduit) return false;
    try { gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' }); } catch (e) { gl = null; }
    if (!gl) return false;
    var vs = 'attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}';
    var fs = [
      'precision highp float;',
      'uniform sampler2D t0,t1;uniform vec2 s0,s1,res;uniform vec4 carte;uniform float p,dir,tps,vel;varying vec2 v;',
      'vec2 couvre(vec2 uv,vec2 b,vec2 im){float rb=b.x/b.y,ri=im.x/im.y;vec2 sc=rb>ri?vec2(1.,ri/rb):vec2(rb/ri,1.);return (uv-.5)*sc+.5;}',
      'float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}',
      'float bruit(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}',
      'float fbm(vec2 q){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*bruit(q);q*=2.03;a*=.5;}return s;}',
      'vec3 flou(sampler2D t,vec2 uv){vec3 c=vec3(0.);for(int i=0;i<10;i++){float a=float(i)*2.39996;float r=sqrt(float(i)+.5)*.022;c+=texture2D(t,uv+vec2(cos(a),sin(a))*r).rgb;}return c/10.;}',
      'vec3 rgb(sampler2D t,vec2 uv,float k){return vec3(texture2D(t,uv+vec2(k,0.)).r,texture2D(t,uv).g,texture2D(t,uv-vec2(k,0.)).b);}',
      'void main(){',
      ' vec2 px=vec2(v.x*res.x,(1.-v.y)*res.y);vec2 q=px/res;',
      ' float pe=smoothstep(0.,1.,p);',
      ' vec2 b0=(couvre(q,res,s0)-.5)*.9+.5,b1=(couvre(q,res,s1)-.5)*.9+.5;',
      ' vec3 fond=mix(flou(t0,b0),flou(t1,b1),pe)*.3;',
      ' fond*=1.-.6*length(q-vec2(.62,.5));',
      ' fond+=vec3(1.,.42,.07)*.06*max(0.,1.-length(q-vec2(.72,.62))*1.4);',
      ' vec2 cu=(px-carte.xy)/carte.zw;',
      ' cu.x+=sin(cu.y*3.14159)*vel*.05;',
      ' float dedans=step(0.,cu.x)*step(cu.x,1.)*step(0.,cu.y)*step(cu.y,1.);',
      ' if(cu.x>.9&&cu.y<.06)dedans*=step((cu.x-.9)/.1,cu.y/.06);',
      ' if(cu.x<.1&&cu.y>.94)dedans*=step((.1-cu.x)/.1,(1.-cu.y)/.06);',
      ' vec2 fr=px-carte.xy-vec2(18.,18.);',
      ' float cadre=step(0.,fr.x)*step(fr.x,carte.z)*step(0.,fr.y)*step(fr.y,carte.w);',
      ' float bord=1.-step(2.,min(min(fr.x,carte.z-fr.x),min(fr.y,carte.w-fr.y)));',
      ' fond=mix(fond,vec3(1.,.416,.075),cadre*bord*(1.-dedans));',
      ' float n=fbm(cu*3.2+vec2(tps*.04,0.));',
      ' float e=(dir>0.?1.-cu.x:cu.x)+(n-.5)*.5;',
      ' float bordT=p*1.7-.35;',
      ' float m=1.-smoothstep(bordT-.1,bordT+.1,e);',
      ' float k=sin(p*3.14159)*.014+abs(vel)*.012;',
      ' vec2 uA=couvre(cu,carte.zw,s0);uA=(uA-.5)*(1.-pe*.08)+.5;uA.x+=dir*pe*.18*(n-.2);',
      ' vec2 uB=couvre(cu,carte.zw,s1);uB=(uB-.5)*(1.+(1.-pe)*.14)+.5;uB.x-=dir*(1.-pe)*.18*(n-.2);',
      ' vec3 cA=rgb(t0,uA,k),cB=rgb(t1,uB,k);',
      ' vec3 c=mix(cA,cB,m);',
      ' float lueur=max(0.,1.-abs(e-bordT)/.1)*sin(p*3.14159);',
      ' c+=vec3(1.,.42,.07)*lueur*.9;',
      ' vec3 col=mix(fond,c,dedans);',
      ' col+=(h(px+fract(tps)*97.)-.5)*.035;',
      ' gl_FragColor=vec4(col,1.);',
      '}'
    ].join('\n');
    function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }
    try {
      prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('lien');
    } catch (e) { gl = null; return false; }
    gl.useProgram(prog);
    var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var a = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    ['t0', 't1', 's0', 's1', 'res', 'carte', 'p', 'dir', 'tps', 'vel'].forEach(function (k) { U[k] = gl.getUniformLocation(prog, k); });
    gl.uniform1i(U.t0, 0); gl.uniform1i(U.t1, 1);
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); gl = null; scene.classList.add('sans-gl'); montreRepli(cur); });
    return true;
  }
  function texture(i) {
    if (textures[i]) return textures[i].pret;
    var o = {};
    o.pret = new Promise(function (ok, ko) {
      var im = new Image(); im.decoding = 'async'; im.src = src(i);
      im.onload = function () {
        if (!gl) return ok(o);
        var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        o.t = t; o.s = [im.naturalWidth, im.naturalHeight]; ok(o);
      };
      im.onerror = ko;
    });
    textures[i] = o;
    return o.pret;
  }
  function menage() { // garde en mémoire la photo courante et ses voisines
    Object.keys(textures).forEach(function (k) {
      var i = +k, d = Math.min(Math.abs(i - cur), N - Math.abs(i - cur));
      if (d > 3 && textures[i].t && textures[i].t !== t0 && textures[i].t !== t1) { gl.deleteTexture(textures[i].t); delete textures[i]; }
    });
  }
  function prechargeVoisins() { [1, -1, 2].forEach(function (d) { texture((cur + d + N) % N); }); }

  /* ---------- mise en page ---------- */
  function mesure() {
    var r = etage.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height);
    var mobile = W < 760, h, w, x, y;
    if (mobile) { w = Math.min(W * 0.8, 420); h = w / 0.66; x = (W - w) / 2 - 9; y = 18; }
    else { h = H * 0.84; w = Math.min(h * 0.68, W * 0.42); h = w / 0.68; x = W * 0.66 - w / 2; y = (H - h) / 2 - 9; }
    carte = [x, y, w, h];
    scene.style.setProperty('--carte-x', x + 'px'); scene.style.setProperty('--carte-y', y + 'px');
    scene.style.setProperty('--carte-w', w + 'px'); scene.style.setProperty('--carte-h', h + 'px');
    if (gl) { dpr = Math.min(window.devicePixelRatio || 1, W < 760 ? 1.5 : 1.75); canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); gl.viewport(0, 0, canvas.width, canvas.height); }
    dessine();
  }
  var debut = performance.now();
  function dessine() {
    if (!gl || !t0) return;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t1 || t0);
    gl.uniform2f(U.s0, s0[0], s0[1]); gl.uniform2f(U.s1, s1[0], s1[1]);
    gl.uniform2f(U.res, W * dpr, H * dpr);
    gl.uniform4f(U.carte, (carte[0] + etat.ox) * dpr, (carte[1] + etat.oy) * dpr, carte[2] * dpr, carte[3] * dpr);
    gl.uniform1f(U.p, etat.p); gl.uniform1f(U.dir, etat.dir); gl.uniform1f(U.vel, etat.vel);
    gl.uniform1f(U.tps, (performance.now() - debut) / 1000);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function boucle() { if (visible && !document.hidden) dessine(); requestAnimationFrame(boucle); }

  /* ---------- repli sans WebGL ---------- */
  function montreRepli(i, dir) {
    var img = document.createElement('img');
    img.src = src(i); img.alt = ''; img.decoding = 'async';
    repli.appendChild(img);
    var anciens = [].slice.call(repli.querySelectorAll('img')).slice(0, -1);
    if (reduit) { anciens.forEach(function (x) { x.remove(); }); return Promise.resolve(); }
    return new Promise(function (ok) {
      gsap.fromTo(img, { opacity: 0, xPercent: (dir || 1) * 6, scale: 1.06 }, { opacity: 1, xPercent: 0, scale: 1, duration: 0.9, ease: 'power3.out', onComplete: function () { anciens.forEach(function (x) { x.remove(); }); ok(); } });
    });
  }

  /* ---------- textes ---------- */
  function ecritLegende(i, anime) {
    var mots = D[i].c.split(' ');
    legende.innerHTML = '<span class="gal-tag"><span class="m"><span>' + D[i].k.replace(/[<>&]/g, '') + '</span></span></span>' + mots.map(function (m) { return '<span class="m"><span>' + m.replace(/[<>&]/g, '') + '</span></span>'; }).join(' ');
    cadreTxt.setAttribute('aria-label', 'Photo ' + (i + 1) + ' sur ' + N + ' : ' + D[i].a);
    if (anime && !reduit) gsap.fromTo(legende.querySelectorAll('.m > span'), { yPercent: 110 }, { yPercent: 0, duration: 0.8, ease: 'power3.out', stagger: 0.035, delay: 0.25 });
  }
  function ecritNumero(i, dir, anime) {
    var ancien = numCur.querySelector('span');
    var neuf = document.createElement('span'); neuf.textContent = deux(i);
    numCur.appendChild(neuf);
    if (!anime || reduit || !ancien) { if (ancien) ancien.remove(); return; }
    gsap.fromTo(neuf, { yPercent: dir > 0 ? 100 : -100 }, { yPercent: 0, duration: 0.8, ease: 'expo.out' });
    gsap.to(ancien, { yPercent: dir > 0 ? -100 : 100, duration: 0.8, ease: 'expo.out', onComplete: function () { ancien.remove(); } });
  }

  /* ---------- navigation ---------- */
  function va(i, dir, parUtilisateur) {
    i = (i + N) % N;
    if (i === cur && !occupe) return;
    if (occupe) { enAttente = [i, dir, parUtilisateur]; return; }
    occupe = true; etat.dir = dir || 1;
    ecritNumero(i, etat.dir, true); ecritLegende(i, true);
    if (parUtilisateur) annonce.textContent = 'Photo ' + (i + 1) + ' sur ' + N + ' : ' + D[i].a;
    var fin = function () {
      cur = i; occupe = false; relanceMinuterie();
      if (enAttente) { var a = enAttente; enAttente = null; va(a[0], a[1], a[2]); }
    };
    if (!gl) { montreRepli(i, etat.dir).then(fin); prechargeVoisins(); return; }
    texture(i).then(function (o) {
      t1 = o.t; s1 = o.s;
      gsap.fromTo(etat, { p: 0 }, {
        p: 1, duration: reduit ? 0.01 : 1.35, ease: 'power3.inOut',
        onComplete: function () { t0 = t1; s0 = s1; etat.p = 0; cur = i; menage(); prechargeVoisins(); fin(); }
      });
    }, fin);
  }
  function suivant(u) { va(cur + 1, 1, u); }
  function precedent(u) { va(cur - 1, -1, u); }
  btnSuiv.addEventListener('click', function () { suivant(true); });
  btnPrec.addEventListener('click', function () { precedent(true); });
  scene.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') { e.preventDefault(); suivant(true); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); precedent(true); }
  });

  /* défilement automatique */
  var minuterie = null, tweenBarre = null, DUREE = 5.5;
  function peutDefiler() { return visible && !survol && !focusDedans && !pauseUtilisateur && !document.hidden; }
  function relanceMinuterie() {
    if (minuterie) minuterie.kill(); if (tweenBarre) tweenBarre.kill();
    if (!peutDefiler()) { gsap.set(barre, { scaleX: 0 }); return; }
    tweenBarre = gsap.fromTo(barre, { scaleX: 0 }, { scaleX: 1, duration: DUREE, ease: 'none' });
    minuterie = gsap.delayedCall(DUREE, function () { suivant(false); });
  }
  btnLecture.addEventListener('click', function () {
    pauseUtilisateur = !pauseUtilisateur;
    btnLecture.setAttribute('aria-pressed', pauseUtilisateur ? 'true' : 'false');
    btnLecture.setAttribute('aria-label', pauseUtilisateur ? 'Reprendre le défilement' : 'Mettre le défilement en pause');
    relanceMinuterie();
  });
  if (reduit) { btnLecture.setAttribute('aria-pressed', 'true'); btnLecture.setAttribute('aria-label', 'Reprendre le défilement'); }
  etage.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { survol = true; relanceMinuterie(); } });
  etage.addEventListener('pointerleave', function (e) {
    if (e.pointerType === 'mouse') { survol = false; relanceMinuterie(); }
    gsap.to(etat, { ox: 0, oy: 0, duration: 1, ease: 'power3.out' });
  });
  scene.addEventListener('focusin', function () { focusDedans = true; relanceMinuterie(); });
  scene.addEventListener('focusout', function (e) { if (!scene.contains(e.relatedTarget)) { focusDedans = false; relanceMinuterie(); } });
  document.addEventListener('visibilitychange', relanceMinuterie);

  /* parallaxe à la souris + glisser au doigt */
  var versOx = gsap.quickTo(etat, 'ox', { duration: 0.9, ease: 'power3.out' });
  var versOy = gsap.quickTo(etat, 'oy', { duration: 0.9, ease: 'power3.out' });
  var versVel = gsap.quickTo(etat, 'vel', { duration: 0.5, ease: 'power3.out' });
  var x0 = null, dx = 0;
  etage.addEventListener('pointermove', function (e) {
    if (x0 !== null) { dx = e.clientX - x0; versVel(Math.max(-1, Math.min(1, -dx / 260))); return; }
    if (e.pointerType !== 'mouse' || reduit) return;
    var r = etage.getBoundingClientRect();
    versOx(((e.clientX - r.left) / r.width - 0.5) * 24); versOy(((e.clientY - r.top) / r.height - 0.5) * 18);
  });
  etage.addEventListener('pointerdown', function (e) { if (e.button !== 0) return; x0 = e.clientX; dx = 0; });
  function lache() {
    if (x0 === null) return;
    if (dx < -50) suivant(true); else if (dx > 50) precedent(true);
    x0 = null; dx = 0; versVel(0);
  }
  etage.addEventListener('pointerup', lache); etage.addEventListener('pointercancel', lache);

  /* vignettes de la grille : ouvrent la photo dans le carrousel */
  [].slice.call(document.querySelectorAll('.gal-vig')).forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      var i = +a.dataset.i;
      scene.scrollIntoView({ behavior: reduit ? 'auto' : 'smooth', block: 'start' });
      va(i, i >= cur ? 1 : -1, true);
      setTimeout(function () { cadreTxt.focus({ preventScroll: true }); }, reduit ? 0 : 600);
    });
  });
  /* apparition de la grille */
  if (!reduit && 'IntersectionObserver' in window) {
    var vigs = [].slice.call(document.querySelectorAll('.gal-vig'));
    gsap.set(vigs, { opacity: 0, y: 50 });
    var ioG = new IntersectionObserver(function (es) {
      var lot = es.filter(function (x) { return x.isIntersecting; }).map(function (x) { ioG.unobserve(x.target); return x.target; });
      if (lot.length) gsap.to(lot, { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.06 });
    }, { rootMargin: '0px 0px -8% 0px' });
    vigs.forEach(function (v) { ioG.observe(v); });
  }


  /* ---------- le mur : toile mouvante de toutes les photos ---------- */
  (function () {
    var mur = document.querySelector('.gal-mur'); if (!mur) return;
    var toile = mur.querySelector('.gal-mur-toile');
    var tuiles = D.map(function (d, i) {
      var t = document.createElement('div'); t.className = 'gal-tuile'; t.dataset.i = i;
      t.innerHTML = '<img alt="" decoding="async" draggable="false"><span class="gal-tuile-tag">' + d.k.replace(/[<>&]/g, '') + '</span>';
      toile.appendChild(t); return t;
    });
    var MW, MH, cols, tw, th, cw, ch, gW, gH, fac = [], ox = 0, oy = 0, vx = 0, vy = 0, vivant = false, charge = false, entre = false;
    function place() {
      MW = mur.clientWidth; MH = mur.clientHeight;
      var petit = MW < 760; cols = petit ? 4 : 8;
      tw = petit ? MW / 2.3 : Math.max(MW / 6.4, 190); th = tw * 1.38; cw = tw + 12; ch = th + 12;
      gW = cols * cw; gH = Math.ceil(N / cols) * ch;
      for (var c = 0; c < cols; c++) fac[c] = 1 + ((c % 3) - 1) * 0.22;
      tuiles.forEach(function (t) { t.style.width = tw + 'px'; t.style.height = th + 'px'; });
      rend();
    }
    function mod(a, b) { return ((a % b) + b) % b; }
    function rend() {
      for (var i = 0; i < N; i++) {
        var c = i % cols, r = Math.floor(i / cols);
        var x = mod(c * cw + ox, gW) - cw;
        var y = mod(r * ch + oy * fac[c] + (c % 2) * ch * 0.45, gH) - ch;
        tuiles[i].style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
      }
      var v = Math.min(1, Math.hypot(vx, vy) / 40);
      mur.style.setProperty('--v', v.toFixed(3));
    }
    var tire = false, px0 = 0, py0 = 0, lx = 0, ly = 0, bouge = 0;
    function tic() {
      if (!vivant) return;
      if (!tire) {
        vx *= 0.94; vy *= 0.94;
        if (!reduit) { ox += vx - 0.35; oy += vy - 0.5; } else { ox += vx; oy += vy; }
      }
      rend();
    }
    mur.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return; tire = true; bouge = 0; px0 = lx = e.clientX; py0 = ly = e.clientY; vx = vy = 0;
      mur.setPointerCapture(e.pointerId); mur.classList.add('tire');
    });
    mur.addEventListener('pointermove', function (e) {
      if (!tire) return;
      var dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY;
      ox += dx; oy += dy; vx = dx; vy = dy; bouge += Math.abs(dx) + Math.abs(dy);
      if (!vivant) rend();
    });
    function fin(e) {
      if (!tire) return; tire = false; mur.classList.remove('tire');
      if (bouge < 8) {
        var el = document.elementFromPoint(e.clientX, e.clientY); var t = el && el.closest('.gal-tuile');
        if (t) { vx = vy = 0; ouvre(+t.dataset.i, t); }
      }
    }
    mur.addEventListener('pointerup', fin); mur.addEventListener('pointercancel', function () { tire = false; mur.classList.remove('tire'); });
    function ouvre(i, t) {
      if (!reduit) gsap.fromTo(t, { scale: 1 }, { scale: 0.92, duration: 0.15, yoyo: true, repeat: 1 });
      scene.scrollIntoView({ behavior: reduit ? 'auto' : 'smooth', block: 'start' });
      va(i, i >= cur ? 1 : -1, true);
    }
    new IntersectionObserver(function (es) {
      var proche = es[0].isIntersecting;
      if (proche && !charge) { charge = true; tuiles.forEach(function (t, i) { t.firstChild.src = 'img/galerie/' + D[i].s + '-m.webp'; }); }
      vivant = proche;
      if (proche && !entre && !reduit) { entre = true; gsap.from(mur.querySelectorAll('.gal-tuile img'), { scale: 0.4, opacity: 0, duration: 0.9, ease: 'expo.out', stagger: { amount: 0.6, from: 'random' }, clearProps: 'transform,opacity' }); }
    }, { rootMargin: '300px 0px' }).observe(mur);
    window.addEventListener('resize', place);
    place(); gsap.ticker.add(tic);
  })();

  /* ---------- démarrage ---------- */
  var avecGL = initGL();
  scene.classList.toggle('sans-gl', !avecGL);
  ecritNumero(0, 1, false); ecritLegende(0, false);
  scene.querySelector('.gal-num-tot').textContent = deux(N - 1);
  new IntersectionObserver(function (es) { visible = es[0].isIntersecting; relanceMinuterie(); }, { threshold: 0.25 }).observe(scene);
  window.addEventListener('resize', mesure);
  if (avecGL) {
    texture(0).then(function (o) {
      t0 = o.t; s0 = o.s; t1 = o.t; s1 = o.s; mesure(); scene.classList.add('pret');
      if (!reduit) {
        etat.dir = 1;
        gsap.fromTo(etat, { p: 0.55, vel: 0.8 }, { p: 0, vel: 0, duration: 1.6, ease: 'expo.out' });
      }
      prechargeVoisins(); requestAnimationFrame(boucle);
    }, function () { scene.classList.add('sans-gl'); montreRepli(0); });
  } else { mesure(); montreRepli(0); scene.classList.add('pret'); }
  if (!reduit) {
    gsap.from(scene.querySelectorAll('.gal-intro > *'), { y: 40, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.08, delay: 0.1 });
  }
})();
