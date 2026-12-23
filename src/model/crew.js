// Small people and their tools, drawn in the same plan oblique as the model. Every crew is a pure
// function of time that fills a few shared paths (one per colour), so a whole site of builders
// costs a dozen attribute updates per frame.

const f = (n) => Math.round(n * 10) / 10;
const TAU = Math.PI * 2;
export const SIZE = 1.24; // a person is 49 × SIZE mark units tall
const TALL = 49 * SIZE;

/** Paint order. `s` layers are stroked with [colour, width], the rest are filled. */
export const LAYERS = {
  frame: { s: ['person', 3.4] }, deck: { c: 'blockFront' }, limb: { s: ['person', 5.2] }, body: { c: 'person' }, vest: { c: 'helmet' },
  front: { c: 'blockFront' }, top: { c: 'blockTop' }, sheet: { c: 'blockTop' }, tool: { s: ['person', 3.2] }, head: { c: 'person' }, helmet: { c: 'helmet' },
};

/** Collects path data per layer, plus shadows on the ground and on the roofs. */
export function sketch(sun) {
  const d = Object.fromEntries(Object.keys(LAYERS).map((k) => [k, '']));
  let ground = '', roof = '';
  const line = (layer, ...pts) => { d[layer] += `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}`; };
  const shape = (layer, ...pts) => { line(layer, ...pts); d[layer] += 'Z'; };
  const shade = (x, y, h, onRoof = 0) => {
    const s = `M${f(x)} ${f(y - onRoof)}l${f(sun[0] * h)} ${f(sun[1] * h)}`;
    if (onRoof) roof += s; else ground += s;
  };
  /** A block w × depth × h with its front bottom centre at ground (x, y), height z. */
  const block = (x, y, z, w = 30, depth = 18, h = 18) => {
    const Y = y - z;
    shape('front', [x - w / 2, Y], [x + w / 2, Y], [x + w / 2, Y - h], [x - w / 2, Y - h]);
    shape('top', [x - w / 2, Y - h], [x + w / 2, Y - h], [x + w / 2, Y - h - depth], [x - w / 2, Y - h - depth]);
  };
  const ladder = (x, foot, top, w = 26) => { // foot, top = [y, z]
    const a = foot[0] - foot[1], b = top[0] - top[1];
    line('frame', [x - w / 2, a], [x - w / 2, b]); line('frame', [x + w / 2, a], [x + w / 2, b]);
    for (let y = a - 12; y > b + 4; y -= 17) line('frame', [x - w / 2, y], [x + w / 2, y]);
  };

  /** A person standing at ground (x, y), height z. */
  function person({ x, y, z = 0, pose = 'stand', phase = 0, dir = 1, helmet = true, vest = false, bag = false, shadow = true }) {
    const Y = y - z;
    const p = (px, py) => [x + px * dir * SIZE, Y + py * SIZE];
    const swing = Math.sin(phase);
    const limb = (...pts) => line('limb', ...pts.map(([a, b]) => p(a, b)));

    if (pose === 'climb') {
      limb([-2.5, -19], [-5.5, -5 - 5 * swing]); limb([2.5, -19], [5.5, -5 + 5 * swing]);
      limb([-4, -33], [-7, -44 + 5 * swing]); limb([4, -33], [7, -44 - 5 * swing]);
    } else if (pose === 'walk' || pose === 'carry') {
      limb([0, -20], [7.5 * swing, 0]); limb([0, -20], [-7.5 * swing, 0]);
      if (pose === 'walk') { limb([0, -33], [-6.5 * swing, -19]); limb([0, -33], [6.5 * swing, -19]); }
    } else {
      limb([-1, -20], [-4.5, 0]); limb([1, -20], [4.5, 0]);
    }
    if (pose === 'carry') limb([0, -33], [12, -26]);
    if (pose === 'hammer') { // slow up, quick down
      const k = ((phase / TAU) % 1 + 1) % 1;
      const a = k < 0.68 ? -0.15 - 2.0 * (k / 0.68) ** 0.7 : -2.15 + 2.0 * ((k - 0.68) / 0.16 > 1 ? 1 : ((k - 0.68) / 0.16) ** 2);
      const hand = [13 * Math.cos(a), -32 + 13 * Math.sin(a)];
      const tip = [hand[0] + 13 * Math.cos(a + 0.15), hand[1] + 13 * Math.sin(a + 0.15)];
      limb([0, -33], hand);
      line('tool', p(...hand), p(...tip));
      const n = [-Math.sin(a + 0.15) * 4.5, Math.cos(a + 0.15) * 4.5];
      line('limb', p(tip[0] - n[0], tip[1] - n[1]), p(tip[0] + n[0], tip[1] + n[1]));
    }
    if (pose === 'signal') {
      const a = 0.5 + 0.32 * swing;
      limb([-3, -33], [-15 * Math.cos(a), -33 - 17 * Math.sin(a + 0.5)]); limb([3, -33], [15 * Math.cos(a), -33 - 17 * Math.sin(a + 0.5)]);
    }
    if (pose === 'paint') {
      const h = -38 + 9 * swing;
      limb([0, -33], [11, h]); line('tool', p(11, h), p(15, h - 9)); line('limb', p(10, h - 9), p(20, h - 9));
    }
    if (pose === 'plan') { limb([-2, -32], [12, -25]); shape('sheet', p(7, -36), p(24, -32), p(22, -19), p(5, -23)); }
    if (pose === 'point') { limb([0, -33], [17, -40 - 1.5 * swing]); limb([0, -33], [-5, -20]); }
    if (pose === 'survey') { limb([0, -33], [12, -36]); }

    d[vest ? 'vest' : 'body'] += `M${p(-5.4, -17).map(f).join(' ')}L${p(-6.8, -33).map(f).join(' ')}Q${p(0, -40).map(f).join(' ')} ${p(6.8, -33).map(f).join(' ')}L${p(5.4, -17).map(f).join(' ')}Z`;
    const r = 4.9 * SIZE, [hx, hy] = p(0, -43);
    d.head += `M${f(hx - r)} ${f(hy)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`;
    if (helmet) {
      const [a, b] = [p(-6.4, -44), p(9, -44)];
      d.helmet += `M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}L${p(6, -46).map(f).join(' ')}Q${p(5, -52).map(f).join(' ')} ${p(0, -52).map(f).join(' ')}Q${p(-6, -52).map(f).join(' ')} ${p(-6.4, -44).map(f).join(' ')}Z`;
    }
    if (pose === 'carry') block(x + 15 * dir * SIZE, y, z + 22 * SIZE, 24, 11, 17);
    if (bag) { line('tool', p(-8, -31), p(-8, -21)); shape('vest', p(-13, -22), p(-3, -22), p(-3, -11), p(-13, -11)); }
    if (shadow) shade(x, y, TALL * 0.88, z);
  }
  return { d, line, shape, shade, block, ladder, person, get ground() { return ground; }, get roof() { return roof; } };
}

/* ---------- Routes ---------- */
const SPEED = { walk: 52, climb: 30 };

/**
 * A closed walk. points: [x, y, z, how to leave it ('walk' | 'climb' | seconds to stay), carrying?]
 * Returns at(t) → what a person is doing `t` seconds into the loop.
 */
export function route(points) {
  const legs = [];
  let total = 0;
  points.forEach(([x, y, z, how = 'walk', carrying = false], i) => {
    const [x2, y2, z2] = points[(i + 1) % points.length];
    const len = Math.hypot(x2 - x, y2 - y, z2 - z);
    const stay = typeof how === 'number';
    const time = (stay ? how : 0) + len / SPEED[stay ? 'walk' : how];
    legs.push({ a: [x, y, z], b: [x2, y2, z2], len, stay: stay ? how : 0, climb: how === 'climb', carrying, from: total, time });
    total += time;
  });
  const at = (t) => {
    const s = ((t % total) + total) % total;
    const g = legs.find((l) => s < l.from + l.time) || legs.at(-1);
    const moving = s - g.from - g.stay;
    const k = moving <= 0 ? 0 : Math.min(1, moving / (g.time - g.stay));
    const [x, y, z] = g.a.map((v, i) => v + (g.b[i] - v) * k);
    const dir = g.b[0] < g.a[0] - 1 ? -1 : 1;
    return { x, y, z, dir, phase: s * (g.climb ? 6 : 7.4), pose: moving <= 0 ? 'stand' : g.climb ? 'climb' : g.carrying ? 'carry' : 'walk', shadow: !g.climb };
  };
  return { at, total };
}

/** Position along a straight track that wraps round off screen. */
export function wrap(x, t, { from, to, speed }) {
  const span = to - from;
  return from + ((((x + speed * t - from) % span) + span) % span);
}
