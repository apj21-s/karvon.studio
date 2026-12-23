// The KARVON mark as an architectural model: every facet is a solid standing on the page, drawn in
// plan oblique (seen from above, heights drawn straight up) with the shadow the sun would cast.
// Pure functions of (sun, heights, time), so the build renders the same picture the browser animates.
import { SOLIDS, LIFT, clockwise } from './solids.js';
import { sketch, LAYERS } from './crew.js';
import { craneDrawing } from './site.js';

/* ---------- Drawing ---------- */
const f = (n) => Math.round(n * 10) / 10;
const path = (pts) => `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`;
const up = (pts, h) => pts.map(([x, y]) => [x, y - h]);

const NONE = { dx: 0, dy: 0, z: 0 };

/** The shadow of all solids as one path. sun = shadow offset on the ground per unit of height. */
export function shadowPath(sun, heights, moved = {}) {
  let d = '';
  SOLIDS.forEach((s, i) => {
    const h = heights[i] * LIFT, { dx, dy, z } = moved[i] || NONE;
    if (h < 1) return;
    const at = (zz) => s.pts.map(([x, y]) => [x + dx + sun[0] * zz, y + dy + sun[1] * zz]);
    const low = at(z), high = at(z + h);
    if (z > 1) d += path(low);
    d += path(high);
    low.forEach((p, j) => { const n = (j + 1) % low.length; d += path(clockwise([p, low[n], high[n], high[j]])); });
  });
  return d;
}

const shift = (pts, { dx, dy, z }) => pts.map(([x, y]) => [x + dx, y + dy - z]);
export const topPath = (s, h, off = NONE) => path(up(shift(s.pts, off), h * LIFT));
export const wallPath = (w, h, off = NONE) => { const [a, b] = shift([w.a, w.b], off); return path([a, b, [b[0], b[1] - h * LIFT], [a[0], a[1] - h * LIFT]]); };
export const outline = (ids) => SOLIDS.filter((s) => !ids || ids.includes(s.id)).map((s) => path(s.pts)).join('');

const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, k) => { const A = rgb(a), B = rgb(b); return `rgb(${A.map((x, i) => Math.round(x + (B[i] - x) * k)).join(' ')})`; };

/** Walls turned towards the sun are lighter. */
export function wallFill(w, sun, theme) {
  const len = Math.hypot(...sun) || 1;
  const facing = -(w.n[0] * sun[0] + w.n[1] * sun[1]) / len; // -1 away … 1 towards
  return mix(theme.wall[0], theme.wall[1], Math.min(1, Math.max(0, 0.42 + facing * 0.58)));
}

/* ---------- The whole drawing ----------
   compose() turns a scene at one moment into path data by key. The build writes it into the page
   (modelSVG) and src/model/view.js updates the same paths, so the two can never disagree. */
export const THEMES = {
  morning: {
    top: { charcoal: '#f7f5f0', slate: '#cbd3da', slateDark: '#aeb9c3' }, wall: ['#26303a', '#cdd6dd'], shadow: '#425363', roofShade: '#aebac5',
    person: '#161a20', helmet: '#e2803f', blockTop: '#f7f5f0', blockFront: '#93a4b4', crane: '#161a20',
  },
  day: {
    top: { charcoal: '#262b2f', slate: '#687a86', slateDark: '#45515a' }, wall: ['#4b5863', '#b7c1c9'], shadow: '#c3bcae', roofShade: '#14181b',
    person: '#1a1e24', helmet: '#c2622f', blockTop: '#f7f5f0', blockFront: '#93a0aa', crane: '#1a1e24',
  },
  dusk: {
    top: { charcoal: '#1a1e24', slate: '#5e7285', slateDark: '#3c4a57' }, wall: ['#39454f', '#8797a4'], shadow: '#7c3614', roofShade: '#0c0e11',
    person: '#1a1e24', helmet: '#f7f5f0', blockTop: '#f7f5f0', blockFront: '#c98b6c', crane: '#1a1e24',
  },
};

export function compose(scene, { sun, heights, t }) {
  const theme = THEMES[scene.theme], out = {};
  const works = scene.works?.(t);
  const moved = works?.moved || {};
  out.shadow = { d: shadowPath(sun, heights, moved) };
  let flying = null;
  SOLIDS.forEach((s, i) => {
    const off = moved[i], away = off?.flying, h = heights[i];
    if (away) flying = { s, off };
    s.walls.forEach((w, j) => { out[`wall-${i}-${j}`] = away || h < 0.004 ? { d: '' } : { d: wallPath(w, h, off), c: wallFill(w, sun, theme) }; });
    out[`top-${i}`] = { d: away || h < 0.004 ? '' : topPath(s, h, off) };
  });
  if (scene.works) { // the facet that is off its place is drawn over the others
    for (let j = 0; j < 3; j++) { const w = flying?.s.walls[j]; out[`load-${j}`] = w ? { d: wallPath(w, 1, flying.off), c: wallFill(w, sun, theme) } : { d: '' }; }
    out['load-top'] = flying ? { d: topPath(flying.s, 1, flying.off), c: theme.top[flying.s.tone] } : { d: '' };
    const crane = craneDrawing(works, sun);
    for (const k of ['shade', 'mast', 'arm', 'cable', 'accent', 'base']) out[`crane-${k}`] = { d: crane[k] };
  }
  for (const [name, crew] of Object.entries(scene.crews || {})) {
    const pen = sketch(sun);
    crew.draw(pen, t, heights);
    for (const k of Object.keys(LAYERS)) out[`${name}-${k}`] = { d: pen.d[k] };
    out[`${name}-ground`] = { d: pen.ground };
    out[`${name}-roof`] = { d: pen.roof };
  }
  return out;
}

/** @param {typeof import('./scenes.js').HERO} scene */
export function modelSVG(scene, state = {}) {
  const theme = THEMES[scene.theme];
  const heights = scene.heights || SOLIDS.map(() => 1);
  const now = compose(scene, { sun: scene.sun, heights, t: 0, ...state });
  const clip = `roofs-${scene.theme}`;
  const el = (key, attrs = '') => `<path data-k="${key}" d="${now[key].d}"${now[key].c ? ` fill="${now[key].c}" stroke="${now[key].c}"` : ''}${attrs}/>`;
  const stroke = (c, w) => ` fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
  const crews = Object.entries(scene.crews || {});
  const paint = (name, own) => Object.entries(LAYERS).map(([k, l]) => {
    const c = { ...theme, ...own }[l.s ? l.s[0] : l.c];
    return el(`${name}-${k}`, l.s ? stroke(c, l.s[1]) : ` fill="${c}"`);
  }).join('');
  return `<svg class="model" viewBox="${scene.viewBox}" aria-hidden="true" focusable="false">` +
    `<clipPath id="${clip}">${SOLIDS.map((s) => `<path d="${topPath(s, 1)}"/>`).join('')}</clipPath>` +
    (scene.plan ? `<g class="model__plan"><path data-guides d="${guides()}"/><path data-outline d="${outline()}"/></g>` : '') +
    el('shadow', ` fill="${theme.shadow}"`) +
    (scene.works ? `<g data-part="crane">${el('crane-shade', stroke(theme.shadow, 20))}</g>` : '') +
    crews.map(([n]) => `<g data-part="${n}">${el(`${n}-ground`, stroke(theme.shadow, 12))}</g>`).join('') +
    (scene.pending ? `<path d="${outline(scene.pending)}" fill="none" stroke="${theme.blockTop}" stroke-width="2.6" stroke-linejoin="round" opacity="0.7"/>` : '') +
    `<g stroke-width="0.8" stroke-linejoin="round">${SOLIDS.map((s, i) => s.walls.map((_, j) => el(`wall-${i}-${j}`)).join('') + el(`top-${i}`, ` fill="${theme.top[s.tone]}" stroke="${theme.top[s.tone]}"`)).join('')}` +
    (scene.works ? [0, 1, 2].map((j) => el(`load-${j}`)).join('') + el('load-top') : '') + '</g>' +
    `<g clip-path="url(#${clip})">${crews.map(([n]) => `<g data-part="${n}">${el(`${n}-roof`, stroke(theme.roofShade, 12))}</g>`).join('')}</g>` +
    crews.map(([n, crew]) => `<g data-part="${n}">${paint(n, crew.colours)}</g>`).join('') +
    (scene.works ? `<g data-part="crane">${el('crane-base', ` fill="${theme.crane}"`)}${el('crane-cable', stroke(theme.crane, 2.4))}${el('crane-mast', stroke(theme.crane, 4.4))}${el('crane-arm', stroke(theme.crane, 3.8))}${el('crane-accent', ` fill="${theme.helmet}"`)}</g>` : '') +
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
