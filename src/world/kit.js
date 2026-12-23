// Small helpers for the 3D site: numbers, and a builder that merges many simple parts into one mesh.
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, Matrix4, Quaternion, Vector3 } from 'three';

export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export const mod = (a, n) => ((a % n) + n) % n;
/** 0 to 1 and back: rises over [a, b], falls over [c, d]. */
export const hump = (a, b, c, d, x) => smooth(a, b, x) * (1 - smooth(c, d, x));

export function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const m = new Matrix4(), q = new Quaternion(), v = new Vector3(), w = new Vector3(), one = new Vector3(1, 1, 1), UP = new Vector3(0, 1, 0);
const color = new Color();
const BOX = new BoxGeometry(1, 1, 1);
const tubes = {};

/** Collects coloured boxes, beams and tubes, and returns them as one geometry. */
export class Build {
  p = []; n = []; c = []; i = [];

  add(geometry, tint, matrix) {
    const base = this.p.length / 3, P = geometry.attributes.position, N = geometry.attributes.normal;
    color.set(tint);
    for (let k = 0; k < P.count; k++) {
      v.fromBufferAttribute(P, k).applyMatrix4(matrix);
      w.fromBufferAttribute(N, k).transformDirection(matrix);
      this.p.push(v.x, v.y, v.z); this.n.push(w.x, w.y, w.z); this.c.push(color.r, color.g, color.b);
    }
    const I = geometry.index;
    if (I) for (let k = 0; k < I.count; k++) this.i.push(base + I.getX(k));
    else for (let k = 0; k < P.count; k++) this.i.push(base + k);
    return this;
  }
  /** A box by its centre and size, turned by `yaw`, `pitch` and `roll` if given. */
  box(x, y, z, sx, sy, sz, tint, yaw = 0, pitch = 0, roll = 0) {
    m.makeRotationY(yaw).multiply(new Matrix4().makeRotationX(pitch)).multiply(new Matrix4().makeRotationZ(roll)).setPosition(x, y, z).scale(new Vector3(sx, sy, sz));
    return this.add(BOX, tint, m.clone());
  }
  /** A square bar from a to b. */
  beam(a, b, thick, tint, deep = thick) {
    const from = new Vector3(...a), to = new Vector3(...b), dir = to.clone().sub(from), long = dir.length();
    q.setFromUnitVectors(UP, dir.divideScalar(long));
    return this.add(BOX, tint, new Matrix4().compose(from.lerp(to, 0.5), q, new Vector3(thick, long, deep)));
  }
  /** A round bar from a to b. */
  tube(a, b, r, tint, sides = 6, r2 = r) {
    const key = `${sides}/${(r2 / r).toFixed(3)}`;
    const g = (tubes[key] ??= new CylinderGeometry(r2 / r, 1, 1, sides, 1));
    const from = new Vector3(...a), to = new Vector3(...b), dir = to.clone().sub(from), long = dir.length();
    q.setFromUnitVectors(UP, dir.divideScalar(long));
    return this.add(g, tint, new Matrix4().compose(from.lerp(to, 0.5), q, new Vector3(r, long, r)));
  }
  /** Any geometry at a place. */
  put(geometry, tint, x = 0, y = 0, z = 0, yaw = 0, scale = 1) {
    q.setFromAxisAngle(UP, yaw);
    return this.add(geometry, tint, new Matrix4().compose(new Vector3(x, y, z), q, one.clone().multiplyScalar(scale)));
  }
  geometry() {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.c), 3));
    g.setIndex(new BufferAttribute(this.p.length / 3 > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1));
    return g;
  }
}

/** Site colours. */
export const PAINT = {
  ochre: '#c8622f', ochreDark: '#8f431f', white: '#f1eee7', concrete: '#b9b7b0', slate: '#8c9dac', slateDark: '#566675',
  steel: '#39424b', dark: '#1d2228', rubber: '#17191c', rope: '#14171a', wood: '#b98d5c', woodDark: '#8d6a44', zinc: '#9aa4ab', yellow: '#e2a53a', red: '#b23a22',
};
