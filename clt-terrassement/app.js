'use strict';
/* Accueil : menu, « Réduire les animations », et les scènes au défilement (livraison, terrassement, VRD).
   Chaque scène (et son script) n'est préparée qu'à l'approche de sa section : au démarrage, seul le premier
   écran travaille. L'ordre de la page ne change pas (route → livraison → terrassement → VRD) et chaque
   scène reste réversible : son état ne dépend que de la position de défilement. */
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const mediaMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let reduced = mediaMotion.matches;
try { const saved = localStorage.getItem('clt-reduced-motion'); if (saved !== null) reduced = saved === 'true'; } catch (_) {}
let motion = window.CLTMotion || null;

/* ---- Chargement à l'approche ------------------------------------------------------------------------
   Les adresses versionnées (?v=) viennent du manifeste de la page (#clt-scripts, tenu par tools/versions.py).
   async=false : des scripts insérés ensemble s'exécutent dans l'ordre d'insertion. */
const manifeste = (() => { try { return JSON.parse(document.getElementById('clt-scripts').textContent); } catch (_) { return {}; } })();
const charges = {};
function charger(nom) {
  if (!charges[nom]) charges[nom] = new Promise((ok, ko) => {
    const script = document.createElement('script');
    script.src = manifeste[nom] || nom;
    script.async = false;
    script.onload = ok;
    script.onerror = () => ko(new Error('script non chargé : ' + nom));
    document.head.append(script);
  });
  return charges[nom];
}
const chargerTous = noms => Promise.all(noms.map(charger));
/* Prépare chaque section une seule fois, un peu avant qu’elle entre dans l’écran. */
function aApproche(plan) {
  const actions = new Map();
  plan.forEach(([selecteur, action]) => { const el = document.querySelector(selecteur); if (el) actions.set(el, action); });
  if (!('IntersectionObserver' in window)) { actions.forEach(action => action()); return; }
  const observer = new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    observer.unobserve(entry.target);
    const action = actions.get(entry.target);
    if (action) action();
  }), { rootMargin: '60% 0px 60% 0px' });
  actions.forEach((_, el) => observer.observe(el));
}

const scenes = [];
function addIllustrated(config) {
  const element = document.getElementById(config.id);
  const module = window[config.global];
  if (!element || !module || scenes.some(scene => scene.element === element)) return;
  motion = window.CLTMotion;
  module.mount(element);
  register({ ...config, module, element, progress: 0, target: 0, phase: 0, manual: 0, initialized: false });
}
/** Une scène prête rejoint la boucle de rendu : ses boutons d'étape répondent, elle se dessine à la position courante. */
function register(scene) {
  scenes.push(scene);
  // Toujours dans l'ordre de la page, quel que soit l'ordre d'arrivée des scripts.
  scenes.sort((a, b) => a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
  if (scene.reducedClass) scene.element.classList.toggle(scene.reducedClass, reduced);
  const buttons = $$(scene.controls, scene.element);
  buttons.forEach((button, index) => button.addEventListener('click', () => {
    scene.manual = index;
    if (reduced) { draw(scene, scene.still[index]); return; }
    window.scrollTo({ top: scrollFor(scene, scene.positions[index]), behavior: 'smooth' });
  }));
  if (flowObserver) $$('[data-flow-step]', scene.element).forEach(step => flowObserver.observe(step));
  requestRender();
}
function draw(scene, progress) {
  scene.progress = progress;
  scene.module.render(scene.element, progress, window.innerWidth <= 720, reduced);
}
/* `lead` : part d'écran d'avance. La livraison démarre dès que la scène entre à l'écran, pas seulement une fois épinglée en haut. */
const lead = scene => window.innerHeight * (scene.lead || 0);
const travelOf = scene => Math.max(1, scene.element.offsetHeight - window.innerHeight) + lead(scene);
/** Position de défilement qui affiche l'étape p de la scène (boutons d'étape, « Réduire les animations »). */
const scrollFor = (scene, p) => scene.element.getBoundingClientRect().top + window.scrollY - lead(scene) + p * travelOf(scene);
let frame = 0, lastTime = 0;
function render(time) {
  frame = 0;
  const dt = lastTime ? time - lastTime : 16;
  let unsettled = false;
  scenes.forEach(scene => {
    const rect = scene.element.getBoundingClientRect();
    const visible = rect.top < window.innerHeight && rect.bottom > 0;
    scene.target = clamp((lead(scene) - rect.top) / travelOf(scene));
    if (reduced) {
      if (visible || !scene.initialized) draw(scene, scene.still[scene.manual]);
    } else if (visible || !scene.initialized || scene.progress !== scene.target) {
      const next = !scene.initialized || !visible ? scene.target : motion.follow(scene.progress, scene.target, dt);
      draw(scene, Math.abs(scene.target - next) < .00002 ? scene.target : next);
      if (visible && Math.abs(scene.target - scene.progress) >= .00002) unsettled = true;
    }
    scene.initialized = true;
  });
  if (unsettled) frame = requestAnimationFrame(render);
  lastTime = frame ? time : 0;
}
function requestRender() { if (!frame && scenes.length) frame = requestAnimationFrame(render); }
function updateMotion(save = false) {
  document.body.classList.toggle('motion-reduced', reduced);
  $$('.motion-toggle').forEach(button => {
    button.setAttribute('aria-pressed', String(reduced));
    $('.motion-label', button).textContent = reduced ? 'Activer les animations' : 'Réduire les animations';
    $('.motion-icon', button).textContent = reduced ? '▷' : 'Ⅱ';
  });
  if (save) { try { localStorage.setItem('clt-reduced-motion', String(reduced)); } catch (_) {} }
  scenes.forEach(scene => {
    if (scene.reducedClass) scene.element.classList.toggle(scene.reducedClass, reduced);
    scene.initialized = false;
  });
  requestRender();
}
$$('.motion-toggle').forEach(button => button.addEventListener('click', () => {
  const section = button.closest('section');
  const scene = scenes.find(item => item.element === section);
  if (scene && !reduced) scene.manual = scene.module.sample(scene.progress).phase;
  reduced = !reduced;
  updateMotion(true);
  if (!section) return;
  const top = section.getBoundingClientRect().top + window.scrollY;
  window.scrollTo({ top: reduced || !scene ? top : scrollFor(scene, scene.positions[scene.manual]), behavior: 'instant' });
}));
mediaMotion.addEventListener('change', event => { reduced = event.matches; updateMotion(); });
// Téléphone : les étapes défilent sous la scène épinglée. Avec les animations réduites, l'image fixe suit l'étape lue.
const flowObserver = 'IntersectionObserver' in window ? new IntersectionObserver(entries => entries.forEach(entry => {
  if (!entry.isIntersecting) return;
  const scene = scenes.find(item => item.element.contains(entry.target));
  if (!scene) return;
  scene.manual = Math.min(Number(entry.target.dataset.flowStep), scene.positions.length - 1);
  if (reduced) { scene.initialized = false; requestRender(); }
}), { rootMargin: '-55% 0px -40% 0px' }) : null;
window.addEventListener('scroll', requestRender, { passive: true });
window.addEventListener('resize', () => { scenes.forEach(scene => { scene.initialized = false; }); requestRender(); }, { passive: true });
updateMotion();
const menu = $('.menu-toggle');
const mobileNav = $('#mobile-nav');
function closeMenu() { mobileNav.hidden = true; menu.setAttribute('aria-expanded', 'false'); menu.setAttribute('aria-label', 'Ouvrir le menu'); }
menu.addEventListener('click', () => { const open = menu.getAttribute('aria-expanded') !== 'true'; mobileNav.hidden = !open; menu.setAttribute('aria-expanded', String(open)); menu.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu'); });
$$('a', mobileNav).forEach(a => a.addEventListener('click', closeMenu));
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
// Zone d'intervention : sur téléphone, le schéma se replie derrière « Voir le schéma » (ouvert sans JavaScript et sur ordinateur).
const schemaMobile = window.matchMedia('(max-width: 720px)');
const reglerSchemas = () => $$('[data-replie-mobile]').forEach(d => { d.open = !schemaMobile.matches; });
reglerSchemas();
if (schemaMobile.addEventListener) schemaMobile.addEventListener('change', reglerSchemas);
// Prestations empilées : même hauteur pour toutes ; chacune s'arrête un peu plus bas que la précédente,
// et une prestation plus haute que l'écran défile d'abord en entier avant d'être recouverte.
const servicePanels = $$('.service-panel');
let stackWidth = 0, stackReady = false;
function stackServicePanels() {
  if (!servicePanels.length || !stackReady) return;
  stackWidth = window.innerWidth;
  servicePanels.forEach(panel => { panel.style.minHeight = ''; });
  const tallest = Math.max(...servicePanels.map(panel => panel.offsetHeight));
  const base = window.innerWidth <= 720 ? 10 : 20;
  servicePanels.forEach((panel, i) => {
    panel.style.minHeight = `${tallest}px`;
    // Panneaux à grande photo (.presta) : bord à bord, chaque photo recouvre entièrement la précédente.
    const top = panel.classList.contains('presta') ? `${Math.min(0, window.innerHeight - tallest)}px` : `${Math.round(Math.min(base + i * 14, window.innerHeight - tallest - 10))}px`;
    panel.style.setProperty('--stick', top);
    const mark = panel.previousElementSibling;
    if (mark && mark.classList.contains('service-anchor')) mark.style.setProperty('--stick', top);
  });
}
window.addEventListener('resize', () => { if (window.innerWidth !== stackWidth) stackServicePanels(); }, { passive: true });
// Un détail de prestation qu'on ouvre ou qu'on referme change la hauteur : les panneaux empilés se recalculent.
$$('.service-panel details').forEach(d => d.addEventListener('toggle', stackServicePanels));
// « Voir l'animation et le détail » : ouvre la prestation correspondante avant d'y descendre.
$$('[data-open-service]').forEach(link => link.addEventListener('click', () => {
  const target = document.querySelector(link.getAttribute('href'));
  if (target && target.tagName === 'DETAILS') target.open = true;
}));
$$('.dialog-close').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));
$$('dialog').forEach(d => d.addEventListener('click', e => { if (e.target !== d) return; const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(); }));

/* ---- Ce qui se prépare à l'approche, dans l'ordre de la page ---- */
const signaler = error => { console.warn(error && error.message ? error.message : error); };
// realisme.js : physique du camion vu de haut (scène « En route »).
aApproche([
  ['#en-route', () => chargerTous(['motion.js', 'realisme.js', 'route.js']).catch(signaler)],
  ['#livraison', () => chargerTous(['motion.js', 'couches.js', 'livraison.js']).then(() => addIllustrated({ id: 'livraison', global: 'CLTLivraison', controls: '.journey-stop', positions: [.37, .97], still: [.37, 1], lead: .6 })).catch(signaler)],
  ['#terrassement', () => chargerTous(['motion.js', 'couches.js', 'terrassement.js']).then(() => addIllustrated({ id: 'terrassement', global: 'CLTTerrassement', controls: '[data-earth-step]', positions: [.15, .50, .80], still: [.15, .55, 1], reducedClass: 'earthworks-static' })).catch(signaler)],
  ['#reseaux', () => chargerTous(['motion.js', 'networks.js']).then(() => addIllustrated({ id: 'reseaux', global: 'CLTNetworks', controls: '[data-network-step]', positions: [.40, .62, .99], still: [.42, .62, 1] })).catch(signaler)],
  ['#prestations', () => {
    stackReady = true;
    stackServicePanels();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(stackServicePanels);
  }],
  ['[data-news-rail]', () => chargerTous(['news-rail.js']).catch(signaler)],
  ['[data-reel]', () => chargerTous(['reel.js']).catch(signaler)]
]);
