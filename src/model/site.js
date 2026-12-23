// The building site: who works where, and what the crane is doing, at any time t (seconds).
import { route, wrap } from './crew.js';
import { SOLIDS, LIFT } from './solids.js';

const TAU = Math.PI * 2;
const inOut = (k) => (1 - Math.cos(Math.PI * k)) / 2;
const index = (id) => SOLIDS.findIndex((s) => s.id === id);
const centre = (id) => { const p = SOLIDS[index(id)].pts; return [0, 1].map((a) => p.reduce((s, q) => s + q[a], 0) / p.length); };

/* ---------- The crane ----------
   A tower crane beside the K. Its hook moves on [angle, reach, height] keys around the mast. */
export const CRANE = { x: 1165, y: 760, h: 640, jib: 600, back: 130 };
const polar = ([x, y]) => {
  const a = Math.atan2(y - CRANE.y, x - CRANE.x);
  return [a < -0.5 ? a + TAU : a, Math.hypot(x - CRANE.x, y - CRANE.y)];
};
const MID = centre('cubeMid'), TOP = centre('cubeTop'), YARD = [1500, 815];
const HIGH = 250;
const at = (place, z) => [...polar(place), z];
const near = at([MID[0] + 75, MID[1] + 70], HIGH);

// First the two missing facets go in, then the crane keeps one facet in the works for good:
// out to the yard, worked on, and back. [time, position]
const FIRST = [
  [0, near], [1.6, at(MID, HIGH)], [5.4, at(MID, 0)], [6.4, at(MID, 0)], [8.6, at(MID, HIGH)], [14.6, at(YARD, HIGH)], [17, at(YARD, 0)],
  [18, at(YARD, 0)], [20.8, at(YARD, HIGH)], [27.6, at(TOP, HIGH)], [31.6, at(TOP, 0)], [32.6, at(TOP, 0)],
];
const THEN = [
  [0, at(TOP, 0)], [2.4, at(TOP, HIGH)], [7, at([760, 330], HIGH)], [12, at([1010, 1180], HIGH)], [17, at(TOP, HIGH)], [19.4, at(TOP, 0)], [20.4, at(TOP, 0)],
  [23.2, at(TOP, HIGH)], [30, at(YARD, HIGH)], [33, at(YARD, 0)], [38, at(YARD, 0)], [40.8, at(YARD, HIGH)], [47.6, at(TOP, HIGH)], [51.6, at(TOP, 0)], [52.6, at(TOP, 0)],
];
const T1 = FIRST.at(-1)[0], T2 = THEN.at(-1)[0];
function hookAt(keys, t) {
  const i = Math.max(1, keys.findIndex(([time]) => time > t));
  const [t0, a] = keys[i - 1], [t1, b] = keys[i];
  const k = inOut(Math.min(1, (t - t0) / (t1 - t0)));
  return a.map((v, j) => v + (b[j] - v) * k);
}

/** Where the hook is and which facets are off their places. */
export function works(t) {
  const first = t < T1;
  const s = first ? t : (t - T1) % T2;
  const [angle, reach, z] = hookAt(first ? FIRST : THEN, s);
  const hook = [CRANE.x + reach * Math.cos(angle), CRANE.y + reach * Math.sin(angle)];
  const moved = {}; // solid index → { dx, dy, z, flying }
  const carried = (id, home) => {
    const dx = hook[0] - home[0], dy = hook[1] - home[1];
    const placed = Math.hypot(dx, dy) < 0.6;
    return { dx: placed ? 0 : dx, dy: placed ? 0 : dy, z, flying: !placed };
  };
  const inYard = { dx: YARD[0] - TOP[0], dy: YARD[1] - TOP[1], z: 0, flying: true };
  let load = null;
  if (first) {
    if (s < 5.4) { moved[index('cubeMid')] = carried('cubeMid', MID); load = 'cubeMid'; }
    if (s < 17.5) moved[index('cubeTop')] = inYard;
    else if (s < 31.6) { moved[index('cubeTop')] = carried('cubeTop', TOP); load = 'cubeTop'; }
  } else if (s > 20.4 && s < 51.6) { moved[index('cubeTop')] = carried('cubeTop', TOP); load = 'cubeTop'; }
  return { angle, hook, z, load, moved };
}

/** The crane as line work. Returns path data per paint. */
export function craneDrawing({ angle, hook, z, load }, sun) {
  const f = (n) => Math.round(n * 10) / 10;
  const { x, y, h, jib, back } = CRANE;
  const u = [Math.cos(angle), Math.sin(angle)];
  const P = (r, zz) => [x + u[0] * r, y + u[1] * r - zz];
  const L = (...pts) => `M${pts.map((p) => p.map(f).join(' ')).join('L')}`;
  let mast = L([x - 14, y], [x - 14, y - h]) + L([x + 14, y], [x + 14, y - h]);
  const zig = [];
  for (let i = 0; i <= 20; i++) zig.push([x + (i % 2 ? 14 : -14), y - (h * i) / 20]);
  mast += L(...zig);
  const top = h + 96, chord = h + 30;
  let arm = L(P(-back, h), P(jib, h)) + L(P(0, chord), P(jib - 20, chord), P(jib, h));
  const web = [];
  for (let i = 0; i <= 22; i++) web.push(P(((jib - 20) * i) / 22, i % 2 ? chord : h));
  arm += L(...web) + L([x - 14, y - h], [x, y - top], [x + 14, y - h]) + L(P(-back, h), [x, y - top], P(jib * 0.62, chord));
  const load0 = z + (load ? LIFT : 0), hz = load0 + 58;
  const [hx, hy] = hook;
  let cable = L([hx, hy - h], [hx, hy - hz]);
  if (load) {
    const c = centre(load);
    for (const [px, py] of SOLIDS[index(load)].pts) cable += L([hx, hy - hz], [hx + (px - c[0]) * 0.82, hy + (py - c[1]) * 0.82 - load0]);
  }
  const box = (cx, cy, w, hh) => `M${f(cx - w / 2)} ${f(cy)}h${w}v${-hh}h${-w}Z`;
  const cw = P(-back + 16, h);
  return {
    mast, arm, cable,
    accent: box(cw[0], cw[1] + 34, 40, 40) + box(x + 24, y - h + 8, 30, 34) + box(hx, hy - hz + 4, 15, 17) + box(hx, hy - h + 9, 26, 10),
    base: box(x, y + 26, 84, 22),
    shade: L([x, y], [x + sun[0] * h, y + sun[1] * h]) + L(...[-back, jib].map((r) => [x + u[0] * r + sun[0] * h, y + u[1] * r + sun[1] * h])),
  };
}

/* ---------- Hero crew ---------- */
const R = LIFT; // standing on the roof
// From the pile up the stem, out along the arm to leave the block, back and down the leg.
const ROUND = route([
  [505, 1222, 0, 1.4], [505, 1222, 0, 'walk', true], [330, 1190, 0, 'walk', true], [290, 1146, 0, 'climb', true], [290, 1080, R, 'walk', true], [290, 830, R, 'walk', true],
  [335, 735, R, 'walk', true], [430, 632, R, 'walk', true], [742, 312, R, 1.2], [788, 338, R], [560, 566, R], [500, 690, R], [838, 1040, R], [866, 1080, R, 'climb'],
  [866, 1146, 0], [790, 1240, 0], [600, 1262, 0],
]);
const CARRIERS = 9;

/** Ladders, scaffold, plank and blocks: drawn first, so people pass in front of them. */
export function heroStores(pen) {
  const { block, ladder, line, shape } = pen;
  // plank from the stem to the tall wall, and the scaffold in front of the left wall
  shape('deck', [274, 694 - R], [308, 694 - R], [308, 516 - R], [274, 516 - R]);
  for (let y = 528; y < 690; y += 22) line('tool', [277, y - R], [305, y - R]);
  for (const z of [78, 148]) shape('deck', [-16, 1142 - z], [178, 1142 - z], [178, 1104 - z], [-16, 1104 - z]);
  for (const x of [-16, 81, 178]) line('frame', [x, 1142], [x, 1142 - 262]);
  for (const z of [78, 148, 262, 236]) line('frame', [-16, 1142 - z], [178, 1142 - z]);
  line('frame', [-16, 1142], [81, 1142 - 78]); line('frame', [178, 1142 - 78], [81, 1142 - 148]);
  ladder(290, [1150, 0], [1087, R + 26]);
  ladder(866, [1150, 0], [1087, R + 26]);

  // materials
  for (const [x, y, z] of [[548, 1236, 0], [582, 1236, 0], [616, 1236, 0], [565, 1236, 18], [599, 1236, 18], [582, 1236, 36]]) block(x, y, z);
  for (const [x, y, z] of [[806, 306, R], [838, 306, R], [822, 306, R + 18]]) block(x, y, z);
  pen.shade(640, 1236, 26);
}

export function heroCrew(pen, t) {
  const { person } = pen;
  const beat = (k, o = 0) => t * k + o;
  // on the scaffold, on the tall wall, and by the cube
  person({ x: 36, y: 1132, z: 148, pose: 'paint', phase: beat(3.2), dir: 1, shadow: false });
  person({ x: 128, y: 1132, z: 78, pose: 'hammer', phase: beat(5.6, 1), dir: -1, vest: true, shadow: false });
  person({ x: 276, y: 330, z: R, pose: 'hammer', phase: beat(6.1), dir: 1 });
  person({ x: 330, y: 205, z: R, pose: 'hammer', phase: beat(5.3, 2.4), dir: -1, vest: true });
  person({ x: 962, y: 880, z: R, pose: 'signal', phase: beat(3.4), dir: -1, vest: true });
  person({ x: 1086, y: 1058, pose: 'point', phase: beat(2.1), dir: -1 });

  // the round
  for (let i = 0; i < CARRIERS; i++) person({ ...ROUND.at(t + 3 + (ROUND.total * i) / CARRIERS), vest: i % 4 === 1 });

  // the two with the drawing
  person({ x: 236, y: 1306, pose: 'plan', dir: 1 });
  person({ x: 300, y: 1300, pose: 'point', phase: beat(1.7), dir: 1, vest: true });
}

/** The yard lies past the right edge; on wide screens it is in view, with two people at work. */
export function yardCrew(pen, t) {
  pen.person({ x: 1500, y: 985, pose: 'hammer', phase: t * 5.8, dir: 1 });
  pen.person({ x: 1640, y: 1000, pose: 'plan', dir: -1, vest: true });
}

/* ---------- Approach crews: surveyors, builders, then the people it was built for ---------- */
export function surveyCrew(pen, t) {
  const tripod = (x, y) => { for (const dx of [-11, 0, 11]) pen.line('frame', [x, y - 42], [x + dx, y]); pen.block(x, y, 42, 15, 4, 9); };
  tripod(98, 1212);
  pen.person({ x: 74, y: 1214, pose: 'survey', dir: 1 });
  pen.line('frame', [886, 1212], [886, 1212 - 92]); // levelling staff
  pen.person({ x: 904, y: 1214, pose: 'survey', dir: -1 });
  pen.person({ x: 486, y: 1262, pose: 'plan', dir: 1 });
  pen.person({ x: 548, y: 1256, pose: 'point', phase: t * 1.7, dir: 1, vest: true });
}
export function groundStores(pen, t, heights) {
  const z = heights[index('stem')] * LIFT;
  if (z > 24) pen.ladder(290, [1148, 0], [1087, z + 24]);
  for (const [x, y, k] of [[600, 1230, 0], [634, 1230, 0], [617, 1230, 18]]) pen.block(x, y, k);
}
export function groundCrew(pen, t, heights) {
  const z = heights[index('stem')] * LIFT;
  pen.person({ x: 290, y: 1138, z: z * (0.42 + 0.3 * Math.sin(t * 0.5)), pose: 'climb', phase: t * 5, shadow: false });
  pen.person({ x: 122, y: 1172, pose: 'hammer', phase: t * 5.8, dir: 1, vest: true });
  pen.person({ x: 700, y: 1180, pose: 'hammer', phase: t * 5.2 + 2, dir: 1 });
  pen.person({ x: 1052, y: 1120, pose: 'signal', phase: t * 3.4, dir: -1, vest: true });
  for (let i = 0; i < 3; i++) pen.person({ x: wrap(i * 150, t, { from: 380, to: 830, speed: -44 }), y: 1284 + (i % 2) * 14, pose: 'carry', phase: t * 7.4 + i * 2, dir: -1 });
}
/** These ride up with the solid they stand on. */
export function roofCrew(pen, t, heights) {
  for (const [id, x, y, o] of [['chimney', 292, 300, 0], ['arm', 650, 420, 1.7], ['leg', 730, 960, 3.1], ['wallFace', 82, 900, 4.2]]) {
    const h = heights[index(id)];
    if (h > 0.02) pen.person({ x, y, z: h * LIFT, pose: 'hammer', phase: t * 5.6 + o, dir: o > 2 ? -1 : 1 });
  }
}
/** The crane over the approach drawing just swings a block about. */
export function swing(t) {
  const angle = Math.PI + 0.5 * Math.sin(t * 0.22) - 0.1, reach = 380 + 90 * Math.sin(t * 0.17);
  return { angle, hook: [CRANE.x + reach * Math.cos(angle), CRANE.y + reach * Math.sin(angle)], z: 330 + 40 * Math.sin(t * 0.31), load: null, moved: {} };
}

const line = (n, gap) => Array.from({ length: n }, (_, i) => ({ x: i * gap + [0, 14, -20, 22, -6, 16][i % 6], y: [0, 16, -8, 10, 20, -4][i % 6], o: i * 1.9 }));
export function visitors(pen, t) {
  for (const [i, p] of line(7, 104).entries()) pen.person({ x: wrap(180 + p.x, t, { from: -900, to: 1900, speed: -40 }), y: 1252 + p.y, pose: 'walk', phase: t * 6 + p.o, dir: -1, helmet: false, bag: i % 3 === 1, vest: i === 4 });
}

/** Dusk: the builders walk home, two of them with the ladder. */
export function homeward(pen, t) {
  const at0 = line(6, 118).map((p) => ({ ...p, x: wrap(-300 + p.x, t, { from: -2600, to: 1700, speed: -40 }), y: 1236 + p.y }));
  const [a, b] = [at0[2], at0[3]];
  a.y = b.y = 1240;
  at0.forEach((p, i) => pen.person({ x: p.x, y: p.y, pose: 'walk', phase: t * 6 + p.o, dir: -1, vest: i === 0, bag: i === 5 }));
  if (b.x > a.x && b.x - a.x < 400) {
    const y = a.y - 47;
    for (const dy of [0, 11]) pen.line('frame', [a.x - 34, y + dy], [b.x + 34, y + dy]);
    for (let x = a.x - 22; x < b.x + 30; x += 17) pen.line('frame', [x, y], [x, y + 11]);
  }
}
