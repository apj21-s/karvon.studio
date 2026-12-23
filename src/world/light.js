// One sun and one sky. The day passes as the page is scrolled: morning, noon, late gold, night shift.
import { Color, DirectionalLight, HemisphereLight, Vector3 } from 'three';
import { clamp, lerp } from './kit.js';

const hex = (c) => new Color(c);
/** `back` is the page colour of that hour, in sRGB numbers because the ground shader writes them out unchanged. */
const raw = (c) => { const k = parseInt(c.slice(1), 16); return new Color().setRGB(((k >> 16) & 255) / 255, ((k >> 8) & 255) / 255, (k & 255) / 255); };
const hour = (o) => ({ ...o, page: o.back, back: raw(o.back), shade: raw(o.shade), lit: new Color(...o.lit), sun: hex(o.sun), sky: hex(o.sky), earth: hex(o.earth) });
export const HOURS = {
  morning: hour({ back: '#5e7285', shade: '#8d95a2', lit: [1.10, 1.07, 1.02], sun: '#fff0db', power: 3.5, sky: '#c9d1da', earth: '#8b8a88', fill: 1.75, az: -52, el: 36, night: 0 }),
  noon: hour({ back: '#e9e4d9', shade: '#a9adb6', lit: [1.0, 0.985, 0.95], sun: '#fff4e2', power: 3.3, sky: '#dfe4e8', earth: '#b7ab98', fill: 1.75, az: -30, el: 54, night: 0 }),
  gold: hour({ back: '#a9522a', shade: '#8b7b86', lit: [1.16, 1.04, 0.92], sun: '#ffd9a6', power: 4.1, sky: '#d8ae93', earth: '#94583a', fill: 1.6, az: -28, el: 24, night: 0 }),
  night: hour({ back: '#1a1e24', shade: '#7b8290', lit: [1.35, 1.22, 1.02], sun: '#ffdcb0', power: 3.2, sky: '#4a5668', earth: '#3a332c', fill: 0.9, az: 58, el: 27, night: 1 }),
};
const KEYS = ['back', 'shade', 'lit', 'sun', 'sky', 'earth'], NUMBERS = ['power', 'fill', 'el', 'az', 'night'];

export function createLight(scene, size) {
  const sun = new DirectionalLight('#fff', 3), sky = new HemisphereLight('#fff', '#888', 1);
  sun.castShadow = true; sun.shadow.mapSize.set(size, size); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.045; sun.shadow.radius = 2.2;
  scene.add(sun, sun.target, sky);
  const now = { ...HOURS.morning }; for (const k of KEYS) now[k] = HOURS.morning[k].clone();
  const dir = new Vector3();
  return {
    sun, sky, now, dir,
    /** Mixes two hours. `round` turns the sun with the camera, so that what is shown always has light on it. */
    set(a, b, k, round, middle, reach) {
      const A = HOURS[a], B = HOURS[b];
      for (const n of KEYS) now[n].copy(A[n]).lerp(B[n], k);
      for (const n of NUMBERS) now[n] = lerp(A[n], B[n], k);
      sun.color.copy(now.sun); sun.intensity = now.power; sky.color.copy(now.sky); sky.groundColor.copy(now.earth); sky.intensity = now.fill;
      const az = (now.az + round) * Math.PI / 180, el = now.el * Math.PI / 180;
      dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
      // move in whole texels, or the shadow edges crawl
      const texel = (reach * 2) / sun.shadow.mapSize.x, snap = (v) => Math.round(v / texel) * texel;
      sun.target.position.set(snap(middle.x), snap(middle.y), snap(middle.z)); sun.position.copy(sun.target.position).addScaledVector(dir, 60);
      const c = sun.shadow.camera;
      if (c.right !== reach) { c.left = c.bottom = -reach; c.right = c.top = reach; c.near = 5; c.far = 125; c.updateProjectionMatrix(); }
    },
  };
}
