// The camera's way through the site: one unbroken shot, a full turn around the K.
import { Vector3 } from 'three';
import { clamp, lerp } from './kit.js';

/** at: what the camera looks at; az/el: where it stands, in degrees round the site and above it; far: metres away;
    wide: half the width in metres that must fit into the picture; on: where `at` appears on the screen, wide and tall screens (-1 to 1). */
const K = [
  { at: [2.2, 10.2, 0], az: 17, el: 5, far: 44.5, fov: 33, wide: 12.5, on: [0.40, 0], tall: [0, -0.34], hour: 'morning' },
  { at: [1.7, 1.5, 5.4], az: 26, el: 5, far: 8.2, fov: 42, wide: 3.4, on: [0.12, -0.2], tall: [0, -0.1], hour: 'morning' },
  { at: [-1.9, 8.0, 1.8], az: 30, el: 1, far: 13, fov: 44, wide: 5, on: [0, 0], tall: [0, 0], hour: 'morning' },
  { at: [4.6, 14.2, 0], az: 30, el: 17, far: 12, fov: 44, wide: 4.6, on: [0.1, -0.05], tall: [0, 0], hour: 'morning' },
  { at: [1.5, 6.5, 0], az: 62, el: 47, far: 43, fov: 36, wide: 14, on: [0.42, -0.12], tall: [0, -0.45], hour: 'noon' },
  { at: [22, 5.0, -2], az: 86, el: 3, far: 17.4, fov: 36, wide: 7.8, on: [0.38, 0.02], tall: [0, 0.05], hour: 'noon' },
  { at: [22, 5.0, -2], az: 95, el: 5, far: 17.8, fov: 36, wide: 7.8, on: [0.38, 0.02], tall: [0, 0.05], hour: 'noon' },
  { at: [6, 7, -8], az: 140, el: 26, far: 40, fov: 36, wide: 12, on: [0, -0.05], tall: [0, 0], hour: 'noon' },
  { at: [-2, 5.0, -23], az: 175, el: 3, far: 17.4, fov: 36, wide: 7.8, on: [-0.38, 0.02], tall: [0, 0.05], hour: 'noon' },
  { at: [-2, 5.0, -23], az: 184, el: 5, far: 17.8, fov: 36, wide: 7.8, on: [-0.38, 0.02], tall: [0, 0.05], hour: 'noon' },
  { at: [-1, 7.5, 0], az: 304, el: 9, far: 37, fov: 38, wide: 11, on: [0, -0.1], tall: [0, -0.1], hour: 'gold' },
  { at: [0, 7.0, 0], az: 332, el: 15, far: 37, fov: 34, wide: 11.6, on: [-0.36, -0.04], tall: [0, 0], hour: 'gold' },
  { at: [0, 7.6, 0], az: 350, el: 7, far: 34, fov: 34, wide: 11.6, on: [-0.36, -0.04], tall: [0, 0], hour: 'gold' },
  { at: [0, 8.6, 0], az: 368, el: 4, far: 35, fov: 34, wide: 11.6, on: [-0.36, -0.04], tall: [0, 0], hour: 'gold' },
  { at: [0, 9.2, 0], az: 360, el: 2.2, far: 41, fov: 31, wide: 11.4, on: [0.42, 0.0], tall: [0, 0.04], hour: 'night' },
];
const LAST = K.length - 1;

/** A smooth curve through all stops that never swings past one (Fritsch-Carlson). */
function track(values) {
  const n = values.length, d = values.slice(1).map((v, i) => v - values[i]), m = values.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return (s) => { const i = clamp(Math.floor(s), 0, n - 2), t = clamp(s - i), t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * values[i] + (t3 - 2 * t2 + t) * m[i] + (-2 * t3 + 3 * t2) * values[i + 1] + (t3 - t2) * m[i + 1]; };
}
const T = Object.fromEntries(Object.entries({
  x: (k) => k.at[0], y: (k) => k.at[1], z: (k) => k.at[2], az: (k) => k.az, el: (k) => k.el, far: (k) => k.far, fov: (k) => k.fov, wide: (k) => k.wide, ox: (k) => k.on[0], oy: (k) => k.on[1], tx: (k) => k.tall[0], ty: (k) => k.tall[1],
}).map(([n, f]) => [n, track(K.map(f))]));

/** The two hours a place on the way lies between. The change happens in the middle of the way, not at the stops. */
export function hourAt(s) { const i = clamp(Math.floor(s), 0, LAST - 1), t = clamp((s - i - 0.12) / 0.7); return [K[i].hour, K[i + 1].hour, t * t * (3 - 2 * t)]; }
export const azimuth = (s) => T.az(s);

const at = new Vector3(), from = new Vector3(), right = new Vector3(), up = new Vector3();
/** Places the camera. `look` is the pointer (-1 to 1), `shake` the state of the shake. */
export function shoot(camera, s, width, height, look, shake) {
  const tall = clamp((1.15 - width / height) / 0.45), rad = Math.PI / 180;
  const fov = T.fov(s), ox = lerp(T.ox(s), T.tx(s), tall), oy = lerp(T.oy(s), T.ty(s), tall);
  // on narrow screens step back until the subject fits beside its place in the picture
  const room = Math.tan((fov * rad) / 2) * (width / height) * (1 - Math.abs(ox) * 0.62), far = Math.max(T.far(s), T.wide(s) / room);
  const az = (T.az(s) + look.x * 3.2) * rad, el = Math.max(0.6, T.el(s) - look.y * 1.8) * rad;
  at.set(T.x(s), T.y(s), T.z(s));
  from.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(far).add(at);
  from.y = Math.max(from.y, 0.7);
  camera.position.copy(from); camera.up.set(0, 1, 0); camera.lookAt(at);
  // blows move the lens, not the world: the same number of pixels near and far
  const k = 0.03;
  camera.rotateZ(shake.roll * 0.018); camera.rotateX(shake.y * k); camera.rotateY(shake.x * k * 0.8);
  camera.fov = fov; camera.aspect = width / height;
  camera.setViewOffset(width, height, (-ox * width) / 2, (oy * height) / 2, width, height);
  camera.updateMatrixWorld();
  return at;
}
