// The KARVON mark as an architectural model: every facet is a solid standing on the page, drawn in
// plan oblique (seen from above, heights drawn straight up) with the shadow the sun would cast.
// Pure functions of (sun, heights, time), so the build renders the same picture the browser animates.
import { PIECES } from '../intro/mark-geometry.js';

export const LIFT = 190; // height of a finished solid, in mark units (the mark is 1000 wide)

/* ---------- Solids ---------- */
const area = (p) => p.reduce((s, [x, y], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * y; }, 0);
const clockwise = (p) => (area(p) < 0 ? [...p].reverse() : p);

function build({ id, tone, points }) {
  const pts = clockwise(points);
  const walls = [];
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = [(b[1] - a[1]) / len, (a[0] - b[0]) / len]; // outward
    if (n[1] > 0.02) walls.push({ a, b, n }); // only walls facing the viewer are seen
  });
  return { id, tone, pts, walls };
}

/** y-range of a polygon at a given x, or null. */
function slice(pts, x) {
  const ys = [];
  pts.forEach(([x1, y1], i) => {
    const [x2, y2] = pts[(i + 1) % pts.length];
    if ((x1 <= x && x2 > x) || (x2 <= x && x1 > x)) ys.push(y1 + ((x - x1) / (x2 - x1)) * (y2 - y1));
  });
  return ys.length ? [Math.min(...ys), Math.max(...ys)] : null;
}

/** True when `p` stands behind `q` somewhere, so it has to be drawn first. */
function behind(p, q) {
  const xs = (s) => s.pts.map(([x]) => x);
  const lo = Math.max(Math.min(...xs(p)), Math.min(...xs(q)));
  const hi = Math.min(Math.max(...xs(p)), Math.max(...xs(q)));
  let vote = 0;
  for (let i = 1; i < 12 && hi - lo > 1; i++) {
    const x = lo + ((hi - lo) * i) / 12;
    const s = slice(p.pts, x), t = slice(q.pts, x);
    if (s && t) vote += Math.sign(t[0] + t[1] - s[0] - s[1]);
  }
  return vote > 0;
}

/** Back-to-front order. */
function sorted(solids) {
  const left = [...solids], out = [];
  while (left.length) {
    const i = Math.max(0, left.findIndex((s) => !left.some((o) => o !== s && behind(o, s))));
    out.push(...left.splice(i, 1));
  }
  return out;
}

export const SOLIDS = sorted(PIECES.map(build));

/* ---------- Drawing ---------- */
const f = (n) => Math.round(n * 10) / 10;
const path = (pts) => `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`;
const up = (pts, h) => pts.map(([x, y]) => [x, y - h]);

/** The shadow of all solids as one path. sun = shadow offset on the ground per unit of height. */
export function shadowPath(sun, heights) {
  let d = '';
  SOLIDS.forEach((s, i) => {
    const h = heights[i] * LIFT;
    if (h < 1) return;
    const vx = sun[0] * h, vy = sun[1] * h;
    d += path(s.pts.map(([x, y]) => [x + vx, y + vy]));
    s.pts.forEach((a, j) => {
      const b = s.pts[(j + 1) % s.pts.length];
      d += path(clockwise([a, b, [b[0] + vx, b[1] + vy], [a[0] + vx, a[1] + vy]]));
    });
  });
  return d;
}

export const topPath = (s, h) => path(up(s.pts, h * LIFT));
export const wallPath = (w, h) => path([w.a, w.b, [w.b[0], w.b[1] - h * LIFT], [w.a[0], w.a[1] - h * LIFT]]);
export const outline = () => SOLIDS.map((s) => path(s.pts)).join('');

const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, k) => { const A = rgb(a), B = rgb(b); return `rgb(${A.map((x, i) => Math.round(x + (B[i] - x) * k)).join(' ')})`; };

/** Walls turned towards the sun are lighter. */
export function wallFill(w, sun, theme) {
  const len = Math.hypot(...sun) || 1;
  const facing = -(w.n[0] * sun[0] + w.n[1] * sun[1]) / len; // -1 away … 1 towards
  return mix(theme.wall[0], theme.wall[1], Math.min(1, Math.max(0, 0.42 + facing * 0.58)));
}

/* ---------- People: a small caravan that gives the model its scale ---------- */
export const PERSON = 46; // height, mark units
export const people = (n, gap = 92) =>
  Array.from({ length: n }, (_, i) => ({
    x: i * gap + [0, 14, -20, 22, -6, 16, -14, 8][i % 8],
    y: [0, 16, -8, 10, 20, -4, 12, 2][i % 8],
    step: i * 1.9,
    bag: i % 4 === 1,
    accent: i === 1,
  }));

const legs = (phase) => { const s = Math.sin(phase) * 7.5; return `M0 -20L${f(s)} 0M0 -20L${f(-s)} 0`; };
export const personLegs = legs;

/** Position of a walker after `t` seconds along a track [from, to] (wraps around, off screen). */
export function walkX(p, t, { from, to, start, speed }) {
  const span = to - from;
  return from + ((((start + p.x + speed * t - from) % span) + span) % span);
}

export const personShadow = (x, y, sun) => `M${f(x)} ${f(y)}l${f(sun[0] * PERSON * 0.9)} ${f(sun[1] * PERSON * 0.9)}`;

function personSVG(p, x, y, theme, dir) {
  const body = p.accent ? theme.accent : theme.person;
  return `<g data-person transform="translate(${f(x)} ${f(y)})">` +
    `<path data-legs d="${legs(p.step)}" fill="none" stroke="${theme.person}" stroke-width="4.4" stroke-linecap="round"/>` +
    `<path d="M-5.2 -17L-6.6 -33Q0 -40 6.6 -33L5.2 -17Z" fill="${body}"/><circle cy="-43" r="4.8" fill="${theme.person}"/>` +
    (p.bag ? `<path d="M${dir * -8} -30L${dir * -8} -21" stroke="${theme.person}" stroke-width="1.6"/><rect x="${dir * -8 - 5}" y="-22" width="10" height="11" fill="${theme.accent}"/>` : '') +
    '</g>';
}

/* ---------- The whole drawing ---------- */
export const THEMES = {
  morning: { top: { charcoal: '#f7f5f0', slate: '#cbd3da', slateDark: '#aeb9c3' }, wall: ['#26303a', '#cdd6dd'], shadow: '#425363', person: '#1a1e24', accent: '#b55a30' },
  day: { top: { charcoal: '#262b2f', slate: '#687a86', slateDark: '#45515a' }, wall: ['#4b5863', '#b7c1c9'], shadow: '#c3bcae', person: '#1a1e24', accent: '#b55a30' },
  dusk: { top: { charcoal: '#1a1e24', slate: '#5e7285', slateDark: '#3c4a57' }, wall: ['#39454f', '#8797a4'], shadow: '#7c3614', person: '#1a1e24', accent: '#f7f5f0' },
};

/**
 * @param {{ theme: keyof THEMES, sun: number[], viewBox: string, heights?: number[], plan?: boolean,
 *   walk?: { n: number, y: number, from: number, to: number, start: number, speed: number } }} o
 */
export function modelSVG({ theme: name, sun, viewBox, heights = SOLIDS.map(() => 1), plan = false, walk = null }) {
  const theme = THEMES[name];
  const crowd = walk ? people(walk.n).map((p) => ({ p, x: walkX(p, 0, walk), y: walk.y + p.y })) : [];
  const solids = SOLIDS.map((s, i) =>
    '<g data-solid>' +
    s.walls.map((w) => { const c = wallFill(w, sun, theme); return `<path data-wall d="${wallPath(w, heights[i])}" fill="${c}" stroke="${c}"/>`; }).join('') +
    `<path data-top d="${topPath(s, heights[i])}" fill="${theme.top[s.tone]}" stroke="${theme.top[s.tone]}"/></g>`).join('');
  return `<svg class="model" data-theme="${name}" viewBox="${viewBox}" aria-hidden="true" focusable="false">` +
    (plan ? `<g class="model__plan"><path data-guides d="${guides()}"/><path data-outline d="${outline()}"/></g>` : '') +
    `<path data-shadow d="${shadowPath(sun, heights)}" fill="${theme.shadow}"/>` +
    (walk ? `<path data-shades d="${crowd.map(({ x, y }) => personShadow(x, y, sun)).join('')}" fill="none" stroke="${theme.shadow}" stroke-width="11" stroke-linecap="round"/>` : '') +
    `<g stroke-width="0.8" stroke-linejoin="round">${solids}</g>` +
    crowd.map(({ p, x, y }) => personSVG(p, x, y, theme, Math.sign(walk.speed))).join('') +
    '</svg>';
}

/** Setting-out lines of the plan: the verticals and 45° lines the mark is drawn on. */
function guides() {
  const v = [0, 162.6, 210.3, 374.1, 716.4, 1000].map((x) => `M${x} -120V1200`);
  const h = [271.4, 1086.8].map((y) => `M-120 ${y}H1140`);
  const slope = (x, y) => { // the line through (x, y) rising to the right at 45°, clipped to the sheet
    const x0 = Math.max(-120, x + y - 1200), x1 = Math.min(1140, x + y + 120);
    return `M${f(x0)} ${f(x + y - x0)}L${f(x1)} ${f(x + y - x1)}`;
  };
  return [...v, ...h, slope(374.1, 0), slope(374.1, 474.3), slope(374.1, 585.6), slope(902.2, 271.4)].join('');
}
