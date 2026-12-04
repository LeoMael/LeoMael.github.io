// Arranca el 3D de inmediato: es lo primero que debe verse.
const heroBoot = import('./hero3d.js');

import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import './style.css';
import { ICONS } from './icons.js';
import { renderDiagram, DIAGRAMS } from './diagrams.js';
import { handSVG } from './asl-ref.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const SPRITE = 'assets/icons/tech.svg';

// ---------- Hero 3D ----------
const stage = $('.h3-stage');
const logEl = $('[data-h3=log]');
const statEls = Object.fromEntries($$('[data-h3s]').map(n => [n.dataset.h3s, n]));
function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}
if (webglOK()) {
  heroBoot.then(({ startHero }) => startHero(stage, {
    labels: $('.h3-labels'),
    avoid: () => [$('.hero-copy h1'), $('.hero-copy .lede'), $('.hero-copy .cta'), $('.hud')],
    log(msg, warn) {
      const li = document.createElement('li');
      const t = new Date();
      li.innerHTML = `<time>${[t.getHours(), t.getMinutes(), t.getSeconds()].map(x => String(x).padStart(2, '0')).join(':')}</time>${msg}`;
      if (warn) li.className = 'w';
      logEl.prepend(li);
      while (logEl.children.length > 4) logEl.lastChild.remove();
    },
    stats(s) {
      statEls.services.textContent = s.services;
      statEls.rate.textContent = s.rate;
      statEls.contained.textContent = s.contained;
    },
  }));
} else {
  document.body.classList.add('no-gl');
}

// ---------- Tecnologías (Simple Icons, sprite local) ----------
for (const ul of $$('[data-tech]')) {
  ul.classList.add('tech');
  ul.innerHTML = ul.dataset.tech.split(',').map(raw => {
    const k = raw.trim(), ic = ICONS[k];
    if (!ic) return `<li>${k}</li>`;
    return `<li style="--brand:${ic.c}"><svg aria-hidden="true"><use href="${SPRITE}#${k}"/></svg>${ic.t}</li>`;
  }).join('');
}
for (const ul of $$('[data-icons]')) {
  ul.classList.add('tech-icons');
  ul.innerHTML = ul.dataset.icons.split(',').map(k => {
    const ic = ICONS[k.trim()];
    return ic ? `<li style="--brand:${ic.c}" title="${ic.t}"><svg role="img" aria-label="${ic.t}"><use href="${SPRITE}#${k.trim()}"/></svg></li>` : '';
  }).join('');
}

// ---------- Diagramas ----------
for (const host of $$('[data-diagram]')) renderDiagram(host, DIAGRAMS[host.dataset.diagram]);
const dio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); dio.unobserve(e.target); } }), { threshold: 0.15 });
$$('.dg').forEach(d => dio.observe(d));

// ---------- Aparición de los bloques ----------
const tio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); tio.unobserve(e.target); } }), { rootMargin: '0px 0px -4% 0px' });
$$('.tile').forEach((t, i) => { t.style.setProperty('--d', `${(i % 4) * 60}ms`); tio.observe(t); });

// ---------- Demos embebidas: se cargan al pedirlas ----------
for (const box of $$('[data-embed]')) {
  box.querySelector('button').addEventListener('click', () => {
    const f = document.createElement('iframe');
    f.src = box.dataset.embed;
    f.title = box.dataset.title || 'Demo';
    f.setAttribute('allow', 'fullscreen');
    box.replaceChildren(f);
    box.classList.add('loaded');
  });
}

// ---------- Paneles de detalle con rutas (#uklass, #sshorus, …) ----------
const sheet = $('.sheet');
const panel = $('.panel', sheet);
const body = $('.panel-body', sheet);
const views = $$('.pv', sheet);
const routes = views.map(v => v.dataset.route);
const crumb = $('.panel-crumb', sheet);
const prev = $('.pn.prev', sheet), next = $('.pn.next', sheet);
const shortName = r => views[routes.indexOf(r)].dataset.crumb.replace(/^\d+ \/ /, '');
let current = null, lastFocus = null, aslStop = null;
const BASE_TITLE = document.title;

function open(route) {
  const v = views[routes.indexOf(route)];
  if (!current) {
    lastFocus = document.activeElement;
    sheet.hidden = false;
    requestAnimationFrame(() => sheet.classList.add('on'));
    document.documentElement.classList.add('locked');
  }
  if (current !== route && aslStop) { aslStop(); aslStop = null; }
  views.forEach(x => x.classList.toggle('on', x === v));
  if (current !== route) body.scrollTop = 0;
  current = route;
  crumb.textContent = v.dataset.crumb;
  const i = routes.indexOf(route);
  const p = routes[(i - 1 + routes.length) % routes.length], n = routes[(i + 1) % routes.length];
  prev.href = '#' + p; prev.querySelector('span').textContent = shortName(p);
  next.href = '#' + n; next.querySelector('span').textContent = shortName(n);
  $('.close', sheet).focus({ preventScroll: true });
  document.title = `${shortName(route)} · Leo Mael Chacca Charca`;
}
function close(updateHash = true) {
  if (!current) return;
  if (aslStop) { aslStop(); aslStop = null; }
  current = null;
  sheet.classList.remove('on');
  document.documentElement.classList.remove('locked');
  setTimeout(() => { if (!current) sheet.hidden = true; }, 260);
  if (updateHash) history.pushState(null, '', '#proyectos');
  document.title = BASE_TITLE;
  lastFocus?.focus?.({ preventScroll: true });
}
function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (routes.includes(h)) open(h);
  else if (current) close(false);
}
addEventListener('hashchange', route);
route();
$$('[data-close]', sheet).forEach(b => b.addEventListener('click', () => close()));
addEventListener('keydown', e => {
  if (!current) return;
  const typing = /input|textarea/i.test(e.target.tagName);
  if (e.key === 'Escape') close();
  else if (e.key === 'ArrowRight' && !typing) location.hash = next.getAttribute('href');
  else if (e.key === 'ArrowLeft' && !typing) location.hash = prev.getAttribute('href');
  else if (e.key === 'Tab') { // foco atrapado dentro del panel
    const f = $$('a[href], button:not([disabled]), [tabindex="0"]', panel).filter(x => x.offsetParent);
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); }
    else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
  }
});

// ---------- Demo ASL ----------
const asl = $('.asl');
const aslBtn = $('[data-asl=start]', asl);
if (!navigator.mediaDevices?.getUserMedia) { aslBtn.disabled = true; aslBtn.textContent = 'Este navegador no da acceso a la cámara'; }
aslBtn.addEventListener('click', async () => {
  aslBtn.disabled = true;
  try {
    const { startASL } = await import('./asl.js');
    aslStop = await startASL(asl);
  } catch (err) {
    $('[data-asl=status]', asl).textContent = err?.name === 'NotAllowedError'
      ? 'Permiso de cámara denegado. La demo necesita la cámara; nada se envía a ningún servidor.'
      : 'No se pudo iniciar la demo en este navegador (' + (err?.message || err) + ').';
  }
  aslBtn.disabled = false;
});

// ---------- Referencia de señas (de mi propio dataset) y modo práctica ----------
{
  const NAMES = { SPACE: 'Espacio', DELETE: 'Borrar' };
  const SHORT = { SPACE: '␣', DELETE: '⌫' };
  const MOTION = new Set(['J', 'Z']);
  const order = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'SPACE', 'DELETE'];
  const refBox = $('[data-asl=ref]', asl);
  const pv = $('[data-asl=preview]', asl);
  const pvLetter = $('[data-asl=pv-letter]', asl), pvNote = $('[data-asl=pv-note]', asl), pvHand = $('[data-asl=pv-hand]', asl);
  const score = $('[data-asl=score]', asl);
  const btnPractice = $('[data-asl=practice]', asl);
  let pinned = null, hovering = null, target = null, hits = 0, tries = 0;

  refBox.innerHTML = order.map(l => `<button type="button" class="ref-cell${MOTION.has(l) ? ' motion' : ''}" data-l="${l}" role="listitem" aria-label="Seña ${NAMES[l] || l}">${handSVG(l)}<b>${SHORT[l] || l}</b>${MOTION.has(l) ? '<i>mov.</i>' : ''}</button>`).join('');
  const cells = Object.fromEntries($$('.ref-cell', refBox).map(c => [c.dataset.l, c]));

  function show(l, note) {
    if (!l) { pv.hidden = true; return; }
    pv.hidden = false;
    pvLetter.textContent = NAMES[l] || l;
    pvNote.textContent = note || (MOTION.has(l) ? 'en ASL lleva movimiento; aquí cuenta la pose' : 'vista en espejo, como en la cámara');
    pvHand.innerHTML = handSVG(l, 'big');
  }
  const refresh = () => show(hovering || pinned, hovering ? null : target ? `Hazla tú · ${hits} de ${tries}` : null);

  refBox.addEventListener('pointerover', e => { const c = e.target.closest('.ref-cell'); if (c && e.pointerType === 'mouse') { hovering = c.dataset.l; refresh(); } });
  refBox.addEventListener('pointerleave', () => { hovering = null; refresh(); });
  refBox.addEventListener('focusin', e => { const c = e.target.closest('.ref-cell'); if (c) { hovering = c.dataset.l; refresh(); } });
  refBox.addEventListener('focusout', () => { hovering = null; refresh(); });
  refBox.addEventListener('click', e => {
    const c = e.target.closest('.ref-cell'); if (!c || target) return;
    pinned = pinned === c.dataset.l ? null : c.dataset.l;
    $$('.ref-cell', refBox).forEach(x => x.classList.toggle('pinned', x.dataset.l === pinned));
    refresh();
  });

  // Lo que el modelo detecta en vivo se resalta en la grilla
  let live = null;
  asl.addEventListener('asl:pred', e => {
    if (live) cells[live]?.classList.remove('live');
    live = e.detail.label; if (live) cells[live]?.classList.add('live');
  });

  // Modo práctica: pide una letra al azar y marca cuando la escribes bien
  const letters = [...'ABCDEFGHIKLMNOPQRSTUVWXY'];
  function next() {
    let l; do { l = letters[(Math.random() * letters.length) | 0]; } while (l === target);
    $$('.ref-cell', refBox).forEach(x => x.classList.remove('target', 'pinned'));
    target = l; pinned = l; tries++;
    cells[l].classList.add('target');
    score.textContent = `· práctica ${hits}/${tries - 1}`;
    refresh();
  }
  function practice(on) {
    btnPractice.setAttribute('aria-pressed', on);
    btnPractice.textContent = on ? 'Terminar práctica' : 'Practicar';
    asl.classList.toggle('practicing', on);
    if (on) { hits = 0; tries = 0; target = null; next(); }
    else { $$('.ref-cell', refBox).forEach(x => x.classList.remove('target', 'pinned', 'ok')); target = null; pinned = null; score.textContent = ''; refresh(); }
  }
  btnPractice.addEventListener('click', () => practice(!target));
  asl.addEventListener('asl:commit', e => {
    if (!target || e.detail.label !== target) return;
    hits++;
    const c = cells[target]; c.classList.add('ok');
    score.textContent = `· práctica ${hits}/${tries}`;
    show(target, 'Bien');
    setTimeout(() => { c.classList.remove('ok'); if (target) next(); }, 900);
  });
  asl.addEventListener('asl:stop', () => { if (target) practice(false); });
}

// ---------- Barra superior ----------
addEventListener('scroll', () => document.body.classList.toggle('scrolled', scrollY > 30), { passive: true });
$$('[data-year]').forEach(n => { n.textContent = new Date().getFullYear(); });
