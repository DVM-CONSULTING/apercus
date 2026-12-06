'use strict';
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const mediaMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let reduced = mediaMotion.matches;
try { const saved = localStorage.getItem('clt-reduced-motion'); if (saved !== null) reduced = saved === 'true'; } catch (_) {}
const motion = window.CLTMotion;
const heroVehicle = $('.hero-vehicle');
const transportConfig = [
  { id: 'livraison', sample: motion.sampleArrival, positions: [.22, .78], still: [.35, .96], copy: [
    ['ARRIVER', 'Nos camions amènent la pelle jusqu’à votre terrain : un accès préparé, un emplacement défini.'],
    ['DÉPOSER', 'La rampe s’abaisse, la pelle descend. Le chantier peut commencer, avec CLT de bout en bout.']
  ] }
];
const scenes = transportConfig.map(config => {
  const element = document.getElementById(config.id);
  const svg = $('.transport-world', element);
  svg.insertAdjacentHTML('afterbegin', CLTWheels.defs({ id: config.id }));
  $('.side-truck', element).setAttribute('mask', `url(#${config.id}-source-wheel-mask)`);
  $('.wheel-set', element).innerHTML = CLTWheels.markup({ id: config.id });
  // Effets de route : poussière derrière les roues (sous la caisse), gyrophare et phare (sur la cabine).
  $('.side-truck', element).insertAdjacentHTML('beforebegin', `<g class="truck-dust" aria-hidden="true">${'<ellipse rx="1" ry="1" opacity="0"/>'.repeat(10)}</g>`);
  $('.wheel-set', element).insertAdjacentHTML('afterend', `<g class="truck-lights" aria-hidden="true"><circle class="truck-headlight" cx="${motion.headlightPoint.x}" cy="${motion.headlightPoint.y}" r="34" opacity="0"/><circle class="truck-beacon-halo" cx="${motion.beaconPoint.x}" cy="${motion.beaconPoint.y}" r="46" opacity="0"/><circle class="truck-beacon" cx="${motion.beaconPoint.x}" cy="${motion.beaconPoint.y}" r="11" opacity="0"/></g>`);
  return { ...config, element, progress: 0, target: 0, phase: -1, manual: 0, initialized: false,
    truck: $('.truck-body', element), cargo: $('.cargo-pose', element), camera: $('.scene-camera', element),
    ramp: $('.loading-ramp', element), arm: $('.excavator-arm', element), tread: $('.track-tread', element),
    wheelSet: $('.wheel-set', element), roadLine: $('.road-line', element), roadTicks: $('.road-ticks', element),
    landscape: $('.landscape', element), heading: $('h2', element), lastDistance: null,
    body: $('.side-truck', element), track: $('.scene-services-track', element), dust: $$('.truck-dust ellipse', element), headlight: $('.truck-headlight', element),
    beacon: $('.truck-beacon', element), beaconHalo: $('.truck-beacon-halo', element), description: $('.journey-copy>p', element),
    stepNumber: $('.journey-eyebrow span', element), stops: $$('.journey-stop', element),
    percent: $('.journey-meter>span', element), meter: $('.journey-progress span', element) };
});
const illustratedScenes = [
  { id: 'terrassement', module: window.CLTEarthworks, controls: '[data-earth-step]', positions: [.15, .42, .82], still: [.15, .42, .94], reducedClass: 'earthworks-static' },
  { id: 'reseaux', module: window.CLTNetworks, controls: '[data-network-step]', positions: [.36, .62, .99], still: [.42, .72, 1] }
];
illustratedScenes.forEach(config => {
  const element = document.getElementById(config.id);
  if (!element || !config.module) return;
  config.module.mount(element);
  scenes.push({ ...config, element, progress: 0, target: 0, phase: 0, manual: 0, initialized: false });
});
function drawTransport(scene, p, elapsed) {
  const state = scene.sample(p, window.innerWidth <= 720);
  const speed = elapsed > 0 && scene.lastDistance !== null ? (state.distance - scene.lastDistance) / elapsed : 0;
  scene.lastDistance = state.distance;
  const fx = motion.roadEffects(state.distance, reduced ? 0 : speed);
  const onDeck = Math.abs(state.cargo.y - motion.deck) < .5 && Math.abs(state.cargo.angle) < .01;
  scene.truck.setAttribute('transform', `translate(${state.truckX} 0)`);
  scene.body.setAttribute('transform', `translate(0 ${fx.bob.toFixed(2)})`);
  scene.cargo.setAttribute('transform', `translate(${state.cargo.x} ${(state.cargo.y + (onDeck ? fx.bob : 0)).toFixed(2)}) rotate(${state.cargo.angle})`);
  scene.arm.setAttribute('transform', `rotate(${state.armAngle} 800 634)`);
  scene.ramp.setAttribute('transform', `translate(45 ${(497 + fx.bob).toFixed(2)}) rotate(${state.rampAngle})`);
  scene.dust.forEach((puff, i) => {
    const d = fx.dust[i];
    puff.setAttribute('cx', d.x.toFixed(1)); puff.setAttribute('cy', d.y.toFixed(1));
    puff.setAttribute('rx', d.r.toFixed(1)); puff.setAttribute('ry', (d.r * .55).toFixed(1));
    puff.setAttribute('opacity', d.opacity.toFixed(3));
  });
  scene.headlight.setAttribute('opacity', fx.headlight.toFixed(3));
  scene.beacon.setAttribute('opacity', (.5 + .5 * fx.beacon).toFixed(3));
  scene.beaconHalo.setAttribute('opacity', (fx.beacon * .8).toFixed(3));
  scene.camera.setAttribute('transform', `translate(${state.cameraX} 628) scale(${state.cameraZoom}) translate(0 -628)`);
  CLTWheels.update(scene.wheelSet, state.distance, elapsed);
  scene.tread.setAttribute('stroke-dashoffset', String(-state.trackDistance / motion.cargoScale));
  const units = $('.truck-scene', scene.element).clientWidth / 4000;
  const roadOffset = state.cameraX * units;
  scene.roadLine.style.backgroundPositionX = `${roadOffset}px`;
  scene.roadTicks.style.backgroundPositionX = `${roadOffset}px`;
  scene.landscape.style.transform = reduced ? 'none' : `translate3d(${roadOffset * .075}px,0,0)`;
  scene.meter.style.transform = `scaleX(${p})`;
  // Les prestations glissent de droite à gauche sous le camion, au rythme de la scène.
  if (scene.track) {
    const overflow = Math.max(0, scene.track.scrollWidth - scene.track.parentElement.clientWidth);
    scene.track.style.transform = reduced || innerWidth <= 720 ? '' : `translate3d(${(-p * overflow).toFixed(1)}px,0,0)`;
  }
  scene.percent.textContent = String(Math.round(p * 100)).padStart(2, '0');
  const phase = reduced ? scene.manual : state.phase;
  if (scene.phase !== phase) {
    scene.phase = phase;
    scene.heading.replaceChildren(document.createTextNode(scene.copy[phase][0]));
    const dot = document.createElement('span'); dot.className = 'red'; dot.textContent = '.';
    scene.heading.append(dot);
    scene.description.textContent = scene.copy[phase][1];
    scene.stepNumber.textContent = `0${phase + 1}`;
    scene.stops.forEach((button, i) => { button.classList.toggle('active', i === phase); button.setAttribute('aria-pressed', String(i === phase)); });
  }
}
function draw(scene, progress, elapsed = 0) {
  scene.progress = progress;
  if (scene.module) scene.module.render(scene.element, progress, window.innerWidth <= 720, reduced);
  else drawTransport(scene, progress, elapsed);
}
/* Scènes du camion : l'animation démarre dès que la scène entre à l'écran (pas seulement une fois épinglée en haut). */
const LEAD = .6;
const lead = scene => scene.module ? 0 : window.innerHeight * LEAD;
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
      draw(scene, Math.abs(scene.target - next) < .00002 ? scene.target : next, scene.initialized && visible ? dt : 0);
      if (visible && Math.abs(scene.target - scene.progress) >= .00002) unsettled = true;
    }
    scene.initialized = true;
  });
  const hero = $('.hero').getBoundingClientRect();
  if (!reduced && hero.bottom > 0) heroVehicle.style.transform = `translate3d(0,${clamp(-hero.top / hero.height) * -25}px,0)`;
  if (unsettled) frame = requestAnimationFrame(render);
  lastTime = frame ? time : 0;
}
function requestRender() { if (!frame) frame = requestAnimationFrame(render); }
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
  if (scene && !reduced) scene.manual = scene.module ? scene.module.sample(scene.progress).phase : scene.phase;
  reduced = !reduced;
  updateMotion(true);
  const top = section.getBoundingClientRect().top + window.scrollY;
  window.scrollTo({ top: reduced ? top : scrollFor(scene, scene.positions[scene.manual]), behavior: 'instant' });
}));
scenes.forEach(scene => {
  const buttons = scene.module ? $$(scene.controls, scene.element) : scene.stops;
  buttons.forEach((button, index) => button.addEventListener('click', () => {
    scene.manual = index;
    if (reduced) { draw(scene, scene.still[index]); return; }
    window.scrollTo({ top: scrollFor(scene, scene.positions[index]), behavior: 'smooth' });
  }));
});
mediaMotion.addEventListener('change', event => { reduced = event.matches; updateMotion(); });
// Téléphone : les étapes défilent sous la scène épinglée. Avec les animations réduites, l'image fixe suit l'étape lue.
if ('IntersectionObserver' in window) {
  const flowObserver = new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    const scene = scenes.find(item => item.element.contains(entry.target));
    if (!scene) return;
    scene.manual = Math.min(Number(entry.target.dataset.flowStep), scene.positions.length - 1);
    if (reduced) { scene.initialized = false; requestRender(); }
  }), { rootMargin: '-55% 0px -40% 0px' });
  $$('[data-flow-step]').forEach(step => flowObserver.observe(step));
}
window.addEventListener('scroll', requestRender, { passive: true });
window.addEventListener('resize', () => { scenes.forEach(scene => { scene.initialized = false; }); requestRender(); }, { passive: true });
updateMotion();
const menu = $('.menu-toggle');
const mobileNav = $('#mobile-nav');
function closeMenu() { mobileNav.hidden = true; menu.setAttribute('aria-expanded', 'false'); menu.setAttribute('aria-label', 'Ouvrir le menu'); }
menu.addEventListener('click', () => { const open = menu.getAttribute('aria-expanded') !== 'true'; mobileNav.hidden = !open; menu.setAttribute('aria-expanded', String(open)); menu.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu'); });
$$('a', mobileNav).forEach(a => a.addEventListener('click', closeMenu));
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
// Prestations empilées : même hauteur pour toutes ; chacune s'arrête un peu plus bas que la précédente,
// et une prestation plus haute que l'écran défile d'abord en entier avant d'être recouverte.
const servicePanels = $$('.service-panel');
let stackWidth = 0;
function stackServicePanels() {
  if (!servicePanels.length) return;
  stackWidth = window.innerWidth;
  servicePanels.forEach(panel => { panel.style.minHeight = ''; });
  const tallest = Math.max(...servicePanels.map(panel => panel.offsetHeight));
  const base = window.innerWidth <= 720 ? 10 : 20;
  servicePanels.forEach((panel, i) => {
    panel.style.minHeight = `${tallest}px`;
    const top = `${Math.round(Math.min(base + i * 14, window.innerHeight - tallest - 10))}px`;
    panel.style.setProperty('--stick', top);
    const mark = panel.previousElementSibling;
    if (mark && mark.classList.contains('service-anchor')) mark.style.setProperty('--stick', top);
  });
}
stackServicePanels();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(stackServicePanels);
window.addEventListener('resize', () => { if (window.innerWidth !== stackWidth) stackServicePanels(); }, { passive: true });
// « Voir l'animation et le détail » : ouvre la prestation correspondante avant d'y descendre.
$$('[data-open-service]').forEach(link => link.addEventListener('click', () => {
  const target = document.querySelector(link.getAttribute('href'));
  if (target && target.tagName === 'DETAILS') target.open = true;
}));
$$('.dialog-close').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));
$$('dialog').forEach(d => d.addEventListener('click', e => { if (e.target !== d) return; const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(); }));
$$('[data-annee]').forEach(e => { e.textContent = String(new Date().getFullYear()); });
