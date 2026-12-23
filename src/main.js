import { bindModel } from './model/view.js';
import { HERO, APPROACH, CONTACT, SUN_HERO, SUN_CONTACT, raised } from './model/scenes.js';

const root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const lerp2 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
const easeOut = (k) => 1 - Math.pow(1 - k, 3);

document.querySelectorAll('[data-year]').forEach((el) => (el.textContent = String(new Date().getFullYear())));

/* ---------- The sun ----------
   Scrolling moves it from east to west. The models and every slab take their shadows from it. */
const box = (name) => document.querySelector(`[data-model="${name}"]`);
const models = {
  hero: { el: box('hero'), scene: HERO },
  approach: { el: box('approach'), scene: APPROACH },
  contact: { el: box('contact'), scene: CONTACT },
};
for (const m of Object.values(models)) {
  m.section = m.el.closest('section');
  m.svg = m.el.querySelector('svg');
  m.view = bindModel(m.svg, m.scene);
  m.sun = m.scene.sun;
  m.seen = false;
}
const slabs = [...document.querySelectorAll('.slab')];
const stages = [...document.querySelectorAll('.stage')];

/** 0 when the element enters at the bottom of the screen, 1 when it has left at the top. */
const passage = (el) => { const r = el.getBoundingClientRect(); return clamp((innerHeight - r.top) / (innerHeight + r.height)); };

function lightSlabs() {
  for (const s of slabs) {
    const r = s.getBoundingClientRect();
    if (r.bottom < -120 || r.top > innerHeight + 120) continue;
    const sx = lerp(1.5, -1.5, clamp((innerHeight - r.top) / (innerHeight + r.height)));
    s.style.setProperty('--sx', sx.toFixed(3));
    s.style.setProperty('--e', sx > 0 ? 1 : 0);
    s.style.setProperty('--w', sx > 0 ? 0 : 1);
  }
}

/* Approach: surveyors on the plan, builders raising the K, then the people it was built for. */
function approachState() {
  const mid = innerHeight * (innerWidth < 1000 ? 0.72 : 0.5);
  const at = (i) => { const r = stages[i].getBoundingClientRect(); return (mid - r.top) / r.height; };
  const built = clamp((at(1) + 0.18) / 0.95);
  const open = clamp((at(2) + 0.05) / 0.35);
  return { built: still ? Math.round(built) : built, open };
}
function drawApproach(a) {
  if (!dirty) return a.view.draw({ t: clock });
  const { built, open } = approachState();
  const building = Math.min(clamp(built / 0.08), 1 - open);
  a.view.fade('survey', 1 - clamp(built / 0.08));
  for (const part of ['stores', 'ground', 'roof', 'crane']) a.view.fade(part, building);
  a.view.fade('visitors', open);
  a.view.draw({ t: clock, heights: raised(built), sun: lerp2([0.9, 0.62], [-1.3, 0.62], passage(a.section)) });
}

/* Hero: the pointer carries the sun. */
let pointer = null;
const hero = document.querySelector('.hero');
if (matchMedia('(hover: hover) and (pointer: fine)').matches && !still) {
  hero.addEventListener('pointermove', (e) => (pointer = [e.clientX, e.clientY]), { passive: true });
  hero.addEventListener('pointerleave', () => (pointer = null));
}
function heroTarget() {
  const r = models.hero.el.getBoundingClientRect();
  if (!pointer) return lerp2(SUN_HERO, [0.35, 0.5], clamp(-r.top / innerHeight));
  const dx = r.left + r.width * 0.42 - pointer[0], dy = r.top + r.height * 0.45 - pointer[1];
  const d = Math.hypot(dx, dy) || 1;
  const len = clamp(d / (r.width * 0.42), 0.35, 1.9);
  return [(dx / d) * len, (dy / d) * len];
}

/* ---------- One loop, running only while a model is on screen ---------- */
let raf = 0, last = 0, clock = 0, dirty = true;
const near = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 0.002;

function frame(now) {
  raf = 0;
  const dt = Math.min(0.05, (now - (last || now)) / 1000);
  last = now;
  if (!still) clock += dt;
  const follow = still ? 1 : 1 - Math.exp(-dt * 3.2);

  const { hero: h, approach: a, contact: c } = models;
  if (h.seen) {
    const target = heroTarget();
    if (!near(h.sun, target)) h.sun = lerp2(h.sun, target, follow);
    h.view.draw({ t: clock, sun: h.sun });
  }
  if (a.seen) drawApproach(a);
  if (c.seen) c.view.draw({ t: clock, ...(dirty && { sun: lerp2([-1.1, 0.6], SUN_CONTACT, easeOut(clamp(passage(c.el) * 1.7))) }) });
  if (dirty) lightSlabs();
  dirty = false;
  if (!still && Object.values(models).some((m) => m.seen)) request();
}
function request() { if (!raf) raf = requestAnimationFrame(frame); }
function touch() { dirty = true; request(); }

const watch = new IntersectionObserver((entries) => {
  for (const e of entries) Object.values(models).find((m) => m.section === e.target).seen = e.isIntersecting;
  last = 0;
  touch();
}, { rootMargin: '80px' });
Object.values(models).forEach((m) => watch.observe(m.section));
addEventListener('scroll', touch, { passive: true });
addEventListener('resize', touch);
document.addEventListener('visibilitychange', () => { last = 0; });
if (still) models.hero.sun = SUN_HERO;
touch();

/* ---------- Product screens: tabs ---------- */
for (const viewer of document.querySelectorAll('[data-viewer]')) {
  const tabs = [...viewer.querySelectorAll('[role="tab"]')];
  const caption = viewer.querySelector('.viewer__caption'); // phones show one description at a time
  const open = (i, focus) => {
    tabs.forEach((t, j) => {
      t.setAttribute('aria-selected', String(i === j));
      t.tabIndex = i === j ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).classList.toggle('is-open', i === j);
    });
    caption.textContent = tabs[i].querySelector('span').textContent;
    if (focus) tabs[i].focus();
  };
  tabs.forEach((t, i) => t.addEventListener('click', () => open(i)));
  viewer.querySelector('[role="tablist"]').addEventListener('keydown', (e) => {
    const i = tabs.indexOf(document.activeElement);
    const to = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    open((to + tabs.length) % tabs.length, true);
  });
  // fetch the hidden screens once the viewer is close, so switching is instant
  new IntersectionObserver((entries, io) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    viewer.querySelectorAll('img').forEach((img) => (img.loading = 'eager'));
    io.disconnect();
  }, { rootMargin: '400px' }).observe(viewer);
}

/* ---------- Copy the address ---------- */
for (const button of document.querySelectorAll('[data-copy]')) {
  const label = button.querySelector('span'), idle = label.textContent;
  let timer = 0;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      label.textContent = 'Copied';
    } catch {
      label.textContent = 'Press Ctrl+C';
      getSelection().selectAllChildren(button.previousElementSibling);
    }
    clearTimeout(timer);
    timer = setTimeout(() => (label.textContent = idle), 2200);
  });
}
