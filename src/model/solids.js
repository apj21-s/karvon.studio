// The twelve facets of the traced mark as solids, in back-to-front order.
import { PIECES } from '../intro/mark-geometry.js';

export const LIFT = 190; // height of a finished solid, in mark units (the mark is 1000 wide)

/* ---------- Solids ---------- */
const area = (p) => p.reduce((s, [x, y], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * y; }, 0);
export const clockwise = (p) => (area(p) < 0 ? [...p].reverse() : p);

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
