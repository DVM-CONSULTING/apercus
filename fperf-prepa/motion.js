/* Motion design — maquette de démonstration Fperf (non publiée). Aucune bibliothèque. */
/* Année de la signature, toujours à jour */
document.querySelectorAll('[data-annee]').forEach(function (e) { e.textContent = new Date().getFullYear(); });
(function () {
  var reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var doc = document.documentElement;
  doc.classList.add('js');
  if (reduit) { doc.classList.add('reduit'); return; }

  // 1. Titre : chaque mot monte depuis un masque
  var h1 = document.querySelector('h1');
  if (h1) {
    var i = 0;
    (function decoupe(n) {
      Array.prototype.slice.call(n.childNodes).forEach(function (c) {
        if (c.nodeType === 3) {
          var f = document.createDocumentFragment();
          c.textContent.split(/(\s+)/).forEach(function (m) {
            if (!m.trim()) { f.appendChild(document.createTextNode(m)); return; }
            var o = document.createElement('span'); o.className = 'mot';
            var s = document.createElement('span'); s.textContent = m;
            s.style.transitionDelay = (0.15 + i++ * 0.07) + 's';
            o.appendChild(s); f.appendChild(o);
          });
          n.replaceChild(f, c);
        } else if (c.nodeType === 1) decoupe(c);
      });
    })(h1);
  }

  // 2. Apparitions au défilement, en cascade
  var cibles = document.querySelectorAll('.eyebrow, .h2, .intro, .lead, .offre, .profil, .atout, .carte, .stat, .video, .canal, form, .citation-geante, .pilier, .etapes li, .mots li, .cta-bande, .chiffres div, .ctas, .apropos-photo, .multi-photo, .multi-liste li');
  cibles.forEach(function (el) {
    el.classList.add('rv');
    var p = el.parentElement, rang = Array.prototype.indexOf.call(p.children, el);
    el.style.transitionDelay = Math.min(rang, 6) * 0.08 + 's';
  });
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('vu'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  cibles.forEach(function (el) { io.observe(el); });

  // 3. Compteurs
  document.querySelectorAll('.chiffres b').forEach(function (b) {
    var n = b.firstChild; if (!n || n.nodeType !== 3) return;
    var fin = parseInt(n.textContent, 10); if (isNaN(fin) || fin < 10) return;
    var t0 = null;
    function pas(t) { t0 = t0 || t; var k = Math.min(1, (t - t0) / 1400); n.textContent = Math.round(fin * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(pas); }
    n.textContent = '0'; setTimeout(function () { requestAnimationFrame(pas); }, 700);
  });

  // 4. Parallaxe légère
  var px = document.querySelectorAll('[data-parallax]');
  function maj() {
    var y = window.scrollY;
    px.forEach(function (el) {
      var r = el.getBoundingClientRect(), c = r.top + r.height / 2 - window.innerHeight / 2;
      var v = Math.max(-60, Math.min(60, c * -parseFloat(el.dataset.parallax)));
      el.style.setProperty('--py', v.toFixed(1) + 'px');
    });
    doc.style.setProperty('--scroll', y);
  }
  window.addEventListener('scroll', function () { requestAnimationFrame(maj); }, { passive: true });
  maj();

  // 5. Départ
  requestAnimationFrame(function () { requestAnimationFrame(function () { doc.classList.add('pret'); }); });
})();

/* Le bouton WhatsApp fixe s'efface quand le pied de page est visible (il le reprend en grand). */
(function () {
  var pied = document.querySelector('footer'); if (!pied || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(function (e) { document.body.classList.toggle('pied-visible', e[0].isIntersecting); }).observe(pied);
})();

/* Menu plein écran sur téléphone : focus gardé dans le menu, fond inerte */
(function () {
  var b = document.querySelector('.menu'), m = document.getElementById('menu-mobile'); if (!b || !m) return;
  var tm = 0;
  function fond() { return [document.getElementById('contenu'), document.querySelector('footer'), document.querySelector('.barre-mobile'), document.querySelector('aside.demo'), document.querySelector('.evitement')].filter(Boolean)
    .concat([].slice.call(document.querySelectorAll('header > *')).filter(function (x) { return x !== b && x !== m && !x.contains(b) && !x.contains(m); })); }
  function focusables() { return [b].concat([].slice.call(m.querySelectorAll('a[href],button:not([disabled])'))); }
  function etat(o) {
    clearTimeout(tm);
    b.setAttribute('aria-expanded', o ? 'true' : 'false'); b.setAttribute('aria-label', o ? 'Fermer le menu' : 'Ouvrir le menu');
    document.documentElement.classList.toggle('menu-ouvert', o);
    fond().forEach(function (x) { if (o) x.setAttribute('inert', ''); else x.removeAttribute('inert'); });
    if (o) { m.hidden = false; requestAnimationFrame(function () { m.classList.add('ouvert'); }); }
    else { m.classList.remove('ouvert'); tm = setTimeout(function () { if (b.getAttribute('aria-expanded') !== 'true') m.hidden = true; }, 350); }
  }
  b.addEventListener('click', function () { etat(b.getAttribute('aria-expanded') !== 'true'); });
  m.addEventListener('click', function (e) { if (e.target.closest('a')) etat(false); });
  document.addEventListener('keydown', function (e) {
    if (b.getAttribute('aria-expanded') !== 'true') return;
    if (e.key === 'Escape') { etat(false); b.focus(); return; }
    if (e.key === 'Tab') {
      var l = focusables(), i = l.indexOf(document.activeElement);
      if (e.shiftKey && (i <= 0)) { e.preventDefault(); l[l.length - 1].focus(); }
      else if (!e.shiftKey && (i === l.length - 1 || i === -1)) { e.preventDefault(); l[0].focus(); }
    }
  });
  window.addEventListener('resize', function () { if (window.innerWidth > 900 && b.getAttribute('aria-expanded') === 'true') etat(false); });
})();

/* Téléphone : un élément qui reçoit le focus ne reste pas caché sous la barre fixe du bas */
(function () {
  var barre = document.querySelector('.barre-mobile'); if (!barre) return;
  document.addEventListener('focusin', function (e) {
    var t = e.target; if (!t.getBoundingClientRect || barre.contains(t)) return;
    var rb = barre.getBoundingClientRect(); if (rb.height === 0 || getComputedStyle(barre).visibility === 'hidden' || getComputedStyle(barre).opacity === '0') return;
    var r = t.getBoundingClientRect(), marge = window.innerHeight - rb.top + 12;
    var lim = window.innerHeight - marge;
    if (r.bottom > lim) window.scrollBy({ top: Math.max(0, Math.min(r.bottom - lim, r.top - 90)), behavior: 'instant' });
  });
})();

/* Pause des animations automatiques (bandeau, galerie, film, pied de page) */
(function () {
  var html = document.documentElement, KEY = 'fperf-pause';
  function applique(p) {
    html.classList.toggle('anim-pause', p);
    document.querySelectorAll('[data-pause-anim]').forEach(function (b) {
      b.setAttribute('aria-pressed', p ? 'true' : 'false');
      b.querySelector('.pa-txt').textContent = p ? 'Relancer les animations' : 'Mettre les animations en pause';
    });
    var v = document.querySelector('.film-boucle'); if (v) { if (p) v.pause(); else if (v.dataset.visible === '1') { var q = v.play(); if (q && q.catch) q.catch(function () {}); } }
    try { sessionStorage.setItem(KEY, p ? '1' : '0'); } catch (e) {}
  }
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-pause-anim]'); if (b) applique(!html.classList.contains('anim-pause')); });
  var depart = false; try { depart = sessionStorage.getItem(KEY) === '1'; } catch (e) {}
  if (document.querySelector('[data-pause-anim]')) applique(depart);
})();

/* Film : extrait muet en boucle quand il est visible, film complet avec le son au clic */
(function () {
  var sec = document.getElementById('film'); if (!sec) return;
  var boucle = sec.querySelector('.film-boucle'), modal = sec.querySelector('.film-modal'), complet = sec.querySelector('.film-complet');
  var reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches, charge = false, html = document.documentElement;
  function joue() { if (html.classList.contains('anim-pause') || html.classList.contains('film-ouvert')) return; var p = boucle.play(); if (p && p.catch) p.catch(function () {}); }
  if (!reduit && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (e) {
      boucle.dataset.visible = e[0].isIntersecting ? '1' : '0';
      if (e[0].isIntersecting) {
        if (!charge) {
          [['webm', 'video/webm'], ['mp4', 'video/mp4']].forEach(function (t) { var s = document.createElement('source'); s.src = boucle.dataset[t[0]]; s.type = t[1]; boucle.appendChild(s); });
          boucle.load(); charge = true;
        }
        joue();
      } else boucle.pause();
    }, { threshold: 0.25 }).observe(sec);
  }
  function ferme() { complet.pause(); if (modal.open) modal.close(); html.classList.remove('film-ouvert'); joue(); }
  sec.querySelector('.film-play').addEventListener('click', function () {
    if (!complet.src) complet.src = 'video/film.mp4?v=1797029957';
    boucle.pause();
    if (modal.showModal) modal.showModal(); else modal.setAttribute('open', '');
    html.classList.add('film-ouvert');
    var p = complet.play(); if (p && p.catch) p.catch(function () {});
  });
  sec.querySelector('.film-fermer').addEventListener('click', ferme);
  modal.addEventListener('close', function () { complet.pause(); html.classList.remove('film-ouvert'); if (boucle.dataset.visible === '1') joue(); });
  modal.addEventListener('click', function (e) { if (e.target === modal) ferme(); });
})();

/* Téléphone : la barre de contact fixe se cache tant que le premier écran est visible (il a déjà ses boutons) */
(function () {
  var hero = document.querySelector('.hero'); if (!hero || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(function (e) { document.body.classList.toggle('hero-visible', e[0].isIntersecting); }, { threshold: 0.35 }).observe(hero);
})();

/* Blog : filtres par rubrique, état annoncé aux aides techniques */
(function () {
  var f = document.querySelector('.b-filtres'); if (!f) return;
  var bs = [].slice.call(f.querySelectorAll('button'));
  var annonce = document.createElement('p'); annonce.className = 'sr-only'; annonce.setAttribute('aria-live', 'polite'); f.after(annonce);
  bs.forEach(function (x) { x.setAttribute('aria-pressed', x.classList.contains('actif') ? 'true' : 'false'); });
  f.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    bs.forEach(function (x) { var on = x === b; x.classList.toggle('actif', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    var n = 0;
    document.querySelectorAll('.b-carte').forEach(function (c) { c.hidden = !!b.dataset.f && c.dataset.rub !== b.dataset.f; if (!c.hidden) n++; });
    annonce.textContent = n + (n > 1 ? ' articles affichés' : ' article affiché');
  });
})();

/* Échelle des forfaits : apparition, choix d'un forfait, compteurs */
(function () {
  var box = document.querySelector('[data-echelle]'); if (!box) return;
  var reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var cols = [].slice.call(box.querySelectorAll('.ech'));
  var lecture = box.querySelector('.ech-lecture');
  var lPs = box.querySelector('[data-l-ps]'), lEco = box.querySelector('[data-l-eco]'), lN = box.querySelector('[data-l-n]');
  cols.forEach(function (c, i) { c.style.setProperty('--i', i); });
  function compte(el, de, a, ms) {
    el._jeton = (el._jeton || 0) + 1; var jeton = el._jeton;
    if (reduit || de === a) { el.textContent = a; return; }
    var t0 = null;
    (function pas(t) {
      if (el._jeton !== jeton) return;
      if (!t0) t0 = t; var k = Math.min(1, (t - t0) / ms); k = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(de + (a - de) * k);
      if (k < 1) requestAnimationFrame(pas);
    })(performance.now()); requestAnimationFrame(function (t) { t0 = t; });
  }
  var cour = { ps: 70, eco: 0 }, choixFait = false;
  function choisir(c, duree) {
    cols.forEach(function (x) { var on = x === c; x.classList.toggle('est-actif', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    var ps = +c.dataset.ps, eco = +c.dataset.eco, n = +c.dataset.n;
    compte(lPs, cour.ps, ps, duree || 500); compte(lEco, cour.eco, eco, duree || 500);
    lN.textContent = n > 1 ? 'avec ' + n + ' séances' : 'sans forfait';
    cour = { ps: ps, eco: eco };
    if (!reduit) { lecture.classList.remove('flash'); void lecture.offsetWidth; lecture.classList.add('flash'); }
  }
  cols.forEach(function (c) {
    c.addEventListener('click', function () { choixFait = true; choisir(c); });
    c.addEventListener('mouseenter', function () { if (window.matchMedia('(hover:hover)').matches) { choixFait = true; choisir(c, 350); } });
  });
  var meilleur = cols[cols.length - 1];
  lPs.textContent = 70; lEco.textContent = 0;
  function lancer() { box.classList.add('vu'); setTimeout(function () { if (!choixFait) choisir(meilleur, 1400); }, reduit ? 0 : 700); }
  if (reduit || !('IntersectionObserver' in window)) { box.classList.add('vu'); choisir(meilleur, 0); return; }
  var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { io.disconnect(); lancer(); } }, { threshold: 0.35 });
  io.observe(box);
})();

/* Formulaire de bilan : envoi au service Belle Devanture, suivi bdFormSent / bdFormFailed
   (bdFormSent seulement après la vraie réponse positive { ok: true }). */
(function () {
  var CHAMPS = { nom: 1, telephone: 1, email: 1, message: 1, site_web: 1 };
  document.querySelectorAll('form[data-bd-form]').forEach(function (form) {
    var debut = Date.now();
    var NOM = form.dataset.bdForm || 'contact', retour = form.querySelector('[data-form-retour]'), bouton = form.querySelector('button[type="submit"]');
    function libelle(nom) {
      var c = form.querySelector('[name="' + nom + '"]'), l = c && c.closest('fieldset') ? c.closest('fieldset').querySelector('legend') : (c && c.id ? form.querySelector('label[for="' + c.id + '"]') : null);
      return l ? l.textContent.replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim() : nom;
    }
    function corps() {
      var b = new URLSearchParams(), extra = {}, fd = new FormData(form);
      b.append('_ts', String(debut));
      fd.forEach(function (v, k) { v = String(v).trim(); if (k.charAt(0) === '_' || CHAMPS[k]) b.append(k, v); else if (v) (extra[k] = extra[k] || []).push(v); });
      var lignes = Object.keys(extra).map(function (k) { return libelle(k) + ' : ' + extra[k].join(', '); });
      if (lignes.length) b.set('message', lignes.join('\n') + (b.get('message') ? '\n\n' + b.get('message') : ''));
      return b;
    }
    function echec(details) {
      if (typeof window.bdFormFailed === 'function') window.bdFormFailed(NOM);
      if (bouton) bouton.disabled = false;
      if (!retour) return;
      var base = details.length ? 'Ta demande n’est pas partie : ' + details.join(' ') : 'Ta demande n’est pas partie. Réessaie dans un instant.';
      retour.textContent = base + (form.dataset.telephone ? ' Tu peux aussi appeler ou écrire sur WhatsApp au ' + form.dataset.telephone + '.' : '');
      retour.hidden = false;
    }
    form.addEventListener('submit', function (e) {
      if (typeof window.fetch !== 'function') return;
      e.preventDefault();
      if (retour) retour.hidden = true;
      if (bouton) bouton.disabled = true;
      var adresse = form.getAttribute('action') || '';
      if (!adresse || adresse === '#' || /^\s*\[/.test(adresse)) { echec([]); return; }
      fetch(adresse, { method: 'POST', headers: { Accept: 'application/json' }, body: corps() })
        .then(function (r) { return r.json().catch(function () { return null; }).then(function (d) { return { r: r, d: d }; }); })
        .then(function (x) {
          if (x.r.ok && x.d && x.d.ok === true) {
            if (typeof window.bdFormSent === 'function') window.bdFormSent(NOM);
            setTimeout(function () { window.location.assign(form.dataset.merci || 'merci/'); }, 350);
            return;
          }
          echec(x.d && Array.isArray(x.d.erreurs) ? x.d.erreurs.filter(function (t) { return typeof t === 'string'; }) : []);
        })
        .catch(function () { echec([]); });
    });
  });
})();

/* Section multisport : choix du sport (onglets accessibles), défilement automatique tant qu'on n'a pas choisi */
(function () {
  var sec = document.getElementById('multisport'); if (!sec) return;
  var D = {
    combat: ['Tenir les rounds, frapper fort jusqu’au bout.', ['Explosivité', 'Cardio des rounds', 'Gainage et encaissement'], 'MMA · Boxe anglaise · Muay thaï · Kickboxing · Judo · Grappling'],
    tennis: ['Être en place à chaque frappe.', ['Appuis et déplacements latéraux', 'Explosivité', 'Épaules et poignets protégés']],
    football: ['Répéter les sprints jusqu’à la dernière minute.', ['Sprints répétés', 'Changements de direction', 'Ischios et genoux protégés']],
    course: ['Courir plus vite, plus longtemps, sans casse.', ['Puissance des jambes', 'Économie de course', 'Tendons et mollets protégés']],
    rugby: ['Gagner les contacts, et les répéter.', ['Force et puissance', 'Efforts répétés', 'Haut du corps renforcé']],
    ski: ['Des cuisses solides, des genoux stables.', ['Force des cuisses', 'Gainage', 'Équilibre et stabilité']],
    fitness: ['Se sentir fort, au quotidien.', ['Force', 'Cardio', 'Mobilité']],
    autre: ['Ton sport n’est pas dans la liste ? On en parle au bilan.', ['Analyse de ta discipline', 'Objectifs et calendrier', 'Programme sur mesure']]
  };
  var onglets = [].slice.call(sec.querySelectorAll('[role="tab"]'));
  var panneau = sec.querySelector('.multi-panneau'), acc = panneau.querySelector('.multi-accroche'), liste = panneau.querySelector('.multi-qualites');
  var imgs = [].slice.call(sec.querySelectorAll('.multi-photo img'));
  var reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches, html = document.documentElement;
  var choisiParVisiteur = false, minuterie = 0, visible = false;
  function montre(o, focus) {
    var k = o.dataset.sport, d = D[k]; if (!d) return;
    onglets.forEach(function (x) { var on = x === o; x.setAttribute('aria-selected', on ? 'true' : 'false'); x.tabIndex = on ? 0 : -1; });
    panneau.setAttribute('aria-labelledby', o.id);
    acc.textContent = d[0];
    var disc = panneau.querySelector('.multi-disciplines'); if (disc) { disc.textContent = d[2] || ''; disc.hidden = !d[2]; }
    liste.innerHTML = d[1].map(function (q) { return '<li>' + q + '</li>'; }).join('');
    panneau.classList.remove('change'); void panneau.offsetWidth; panneau.classList.add('change');
    var groupe = imgs.filter(function (im) { return im.dataset.pour === k; });
    if (!groupe.length) groupe = [imgs[0]];
    var n = 0;
    function affiche() { imgs.forEach(function (im) { im.classList.toggle('actif', im === groupe[n]); }); }
    affiche();
    clearInterval(sec._diapo);
    if (groupe.length > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      sec._diapo = setInterval(function () { n = (n + 1) % groupe.length; affiche(); }, 1500);
    }
    var leg = sec.querySelector('.multi-legende span'); if (leg) { leg.textContent = o.textContent.replace(' ?', ''); leg.parentElement.classList.remove('change'); void leg.offsetWidth; leg.parentElement.classList.add('change'); }
    if (focus) o.focus();
    // sur téléphone, l'onglet choisi reste visible dans la rangée
    var rangee = o.parentElement; if (rangee.scrollWidth > rangee.clientWidth) rangee.scrollTo({ left: o.offsetLeft - 16, behavior: reduit ? 'auto' : 'smooth' });
  }
  onglets.forEach(function (o, i) {
    o.addEventListener('click', function () { choisiParVisiteur = true; montre(o); });
    o.addEventListener('keydown', function (e) {
      var j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? onglets.length - 1 : null;
      if (j === null) return; e.preventDefault(); choisiParVisiteur = true; montre(onglets[(j + onglets.length) % onglets.length], true);
    });
  });
  // tant que le visiteur n'a pas choisi, les sports défilent seuls : on voit tout de suite qu'il n'y a pas que le combat
  function suivant() {
    if (choisiParVisiteur || !visible || html.classList.contains('anim-pause') || sec.contains(document.activeElement)) return;
    var i = onglets.findIndex(function (x) { return x.getAttribute('aria-selected') === 'true'; });
    montre(onglets[(i + 1) % onglets.length]);
  }
  if (!reduit && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (e) {
      visible = e[0].isIntersecting;
      clearInterval(minuterie); if (visible && !choisiParVisiteur) minuterie = setInterval(suivant, 3200);
    }, { threshold: 0.35 }).observe(sec);
  }
  sec.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') clearInterval(minuterie); });
  sec.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse' && visible && !choisiParVisiteur) { clearInterval(minuterie); minuterie = setInterval(suivant, 3200); } });
})();
