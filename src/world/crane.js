// A hammerhead tower crane: lattice mast, slewing ring, cab, tower head with tie bars, counterweights, trolley and hook.
import { BoxGeometry, CanvasTexture, CylinderGeometry, Group, Mesh, MeshBasicMaterial, SRGBColorSpace, SphereGeometry } from 'three';
import { Build, PAINT } from './kit.js';

export const MAST = { x: 11.2, z: -6.6, top: 21.9 };
const JIB = 25, TAIL = 8.5, P = PAINT;

/** A square lattice tower from y0 to y1. */
export function lattice(b, y0, y1, half, step, tint, thick = 0.13, x = 0, z = 0) {
  const n = Math.max(1, Math.round((y1 - y0) / step)), h = (y1 - y0) / n, C = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) => [x + a * half, z + c * half]);
  for (const [cx, cz] of C) b.beam([cx, y0, cz], [cx, y1, cz], thick, tint);
  for (let i = 0; i < n; i++) C.forEach(([ax, az], k) => {
    const [bx, bz] = C[(k + 1) % 4], y = y0 + i * h, flip = (i + k) % 2;
    b.beam([ax, y, az], [bx, y, bz], thick * 0.6, tint);
    b.beam([ax, y + (flip ? h : 0), az], [bx, y + (flip ? 0 : h), bz], thick * 0.5, tint);
  });
}

export function createCrane(paint, nameplate) {
  const group = new Group(); group.position.set(MAST.x, 0, MAST.z);
  const add = (parent, b) => { const mesh = new Mesh(b.geometry(), paint); mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh; };

  /* Mast: base on ballast, sections with a flange every three metres, a ladder inside. */
  const b = new Build();
  b.box(0, 0.22, 0, 5.4, 0.44, 0.5, P.steel, Math.PI / 4).box(0, 0.22, 0, 5.4, 0.44, 0.5, P.steel, -Math.PI / 4);
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const y of [0.72, 1.24]) b.box(x * 1.75, y, z * 1.75, x ? 1.1 : 2.3, 0.48, z ? 1.1 : 2.3, y > 1 ? '#aeaca5' : P.concrete);
  lattice(b, 0.4, MAST.top - 1, 0.82, 1.5, P.ochre, 0.17);
  for (let y = 3; y < MAST.top - 2; y += 3) for (const s of [-1, 1]) { b.box(s * 0.82, y, 0, 0.24, 0.1, 1.9, P.ochreDark); b.box(0, y, s * 0.82, 1.9, 0.1, 0.24, P.ochreDark); }
  for (const x of [-0.2, 0.2]) b.beam([x, 0.5, -0.55], [x, MAST.top - 1, -0.55], 0.045, P.zinc);
  for (let y = 0.8; y < MAST.top - 1.2; y += 0.42) b.beam([-0.2, y, -0.55], [0.2, y, -0.55], 0.035, P.zinc);
  // climbing frame and slewing ring
  b.box(0, MAST.top - 1, 0, 2.3, 0.16, 2.3, P.steel);
  b.tube([0, MAST.top - 0.95, 0], [0, MAST.top - 0.55, 0], 1.02, P.steel, 24).tube([0, MAST.top - 0.55, 0], [0, MAST.top - 0.32, 0], 1.18, P.dark, 24);
  add(group, b);

  /* Everything that turns. +x is out along the jib. */
  const arm = new Group(); arm.position.y = MAST.top - 0.3; group.add(arm);
  const t = new Build();
  t.box(0, 0.12, 0, 2.5, 0.24, 2.3, P.ochreDark);
  lattice(t, 0.2, 2.0, 0.7, 1.8, P.ochre, 0.15);
  // tower head
  const head = [0, 6.6, 0];
  for (const [x, z] of [[-0.7, -0.7], [0.7, -0.7], [0.7, 0.7], [-0.7, 0.7]]) t.beam([x, 2, z], [x * 0.16, 6.6, z * 0.16], 0.13, P.ochre);
  for (const k of [0.3, 0.55, 0.78]) { const r = 0.7 * (1 - k * 0.84), y = 2 + 4.6 * k; for (const s of [-1, 1]) t.beam([-r, y, s * r], [r, y, s * r], 0.07, P.ochre).beam([s * r, y, -r], [s * r, y, r], 0.07, P.ochre); }
  t.box(0, 6.66, 0, 0.5, 0.26, 0.42, P.steel);
  // jib: a triangle in section, two rails below and one chord above
  const y0 = 1.35, y1 = 2.5, half = 0.62, bay = 1.25, n = Math.floor((JIB - 0.7) / bay);
  for (const s of [-1, 1]) t.beam([0.7, y0, s * half], [JIB, y0, s * half], 0.13, P.ochre);
  t.beam([0.7, y1, 0], [JIB - 0.9, y1, 0], 0.13, P.ochre);
  for (let i = 0; i <= n; i++) {
    const x = 0.7 + i * bay, x2 = Math.min(JIB, x + bay), mid = Math.min(x + bay / 2, JIB - 0.9);
    t.beam([x, y0, -half], [x, y0, half], 0.07, P.ochre);
    if (i < n) t.beam([x, y0, i % 2 ? -half : half], [x2, y0, i % 2 ? half : -half], 0.055, P.ochre);
    for (const s of [-1, 1]) { t.beam([x, y0, s * half], [mid, y1, 0], 0.065, P.ochre); t.beam([x2, y0, s * half], [mid, y1, 0], 0.065, P.ochre); }
  }
  t.box(JIB, y0, 0, 0.16, 0.3, 1.5, P.dark);
  // tie bars
  for (const x of [9.2, 18.4]) t.tube(head, [x, y1 + 0.05, 0], 0.05, P.dark, 6);
  for (const s of [-1, 1]) t.tube(head, [-TAIL + 1, 1.5, s * 0.55], 0.05, P.dark, 6);
  // counter-jib with a walkway, handrails, winch and concrete weights
  for (const s of [-1, 1]) { t.beam([-0.7, y0, s * 0.62], [-TAIL, y0, s * 0.62], 0.2, P.ochre, 0.12); t.beam([-0.9, y0 + 1.05, s * 0.72], [-TAIL + 2, y0 + 1.05, s * 0.72], 0.04, P.yellow); t.beam([-0.9, y0 + 0.55, s * 0.72], [-TAIL + 2, y0 + 0.55, s * 0.72], 0.03, P.yellow); for (let x = -1; x > -TAIL + 1.8; x -= 1.15) t.beam([x, y0, s * 0.72], [x, y0 + 1.05, s * 0.72], 0.045, P.yellow); }
  t.box(-TAIL / 2, y0 + 0.08, 0, TAIL - 1.4, 0.05, 1.2, P.zinc);
  for (let i = 0; i < 4; i++) t.box(-TAIL + 0.35 + i * 0.5, y0 - 0.55, 0, 0.44, 2.3, 1.5, i % 2 ? '#a9a7a0' : P.concrete);
  t.tube([-5, y0 + 0.62, -0.45], [-5, y0 + 0.62, 0.45], 0.42, P.steel, 16).box(-4.1, y0 + 0.45, 0, 0.8, 0.7, 0.8, P.slateDark).box(-5, y0 + 0.25, 0, 1.2, 0.3, 1.1, P.dark);
  // cab
  t.box(1.05, 0.15, 1.3, 1.5, 0.1, 1.3, P.ochreDark).box(1.05, 2.02, 1.3, 1.6, 0.1, 1.4, P.white).box(0.36, 1.1, 1.3, 0.1, 1.8, 1.3, P.white).box(1.05, 0.5, 1.93, 1.5, 0.7, 0.06, P.white).box(1.05, 0.5, 0.67, 1.5, 0.7, 0.06, P.white);
  for (const z of [0.68, 1.92]) t.beam([1.78, 0.2, z], [1.62, 2, z], 0.07, P.white);
  add(arm, t);
  const glass = new Mesh(new BoxGeometry(1.32, 1.12, 1.24), new MeshBasicMaterial({ color: '#20303c' })); glass.position.set(1.06, 1.42, 1.3); arm.add(glass);
  // the operator's silhouette is dark glass; a lamp shows at night
  const lamp = new Mesh(new SphereGeometry(0.16, 10, 8), new MeshBasicMaterial({ color: '#ff4a26' })); lamp.position.set(0, 7, 0); arm.add(lamp);
  const lamp2 = lamp.clone(); lamp2.position.set(JIB, y0 + 0.3, 0); arm.add(lamp2);
  // name board along the counter-jib
  if (nameplate) for (const s of [-1, 1]) { const plate = new Mesh(new BoxGeometry(4.6, 0.84, 0.05), [0, 0, 0, 0, 0, 0].map((_, i) => (i === (s > 0 ? 4 : 5) ? nameplate : paint))); plate.position.set(-3.5, y0 + 0.62, s * 0.8); plate.castShadow = true; plate.geometry.setAttribute('color', plate.geometry.attributes.normal.clone()); plate.geometry.attributes.color.array.fill(0.05); arm.add(plate); }

  /* Trolley, ropes, hook and whatever hangs on it. */
  const trolley = new Group(); trolley.position.y = y0 - 0.12; arm.add(trolley);
  const c = new Build();
  c.box(0, -0.06, 0, 1.3, 0.14, 1.2, P.steel);
  for (const x of [-0.48, 0.48]) for (const z of [-0.62, 0.62]) c.tube([x, 0.06, z - 0.06], [x, 0.06, z + 0.06], 0.14, P.dark, 12);
  c.tube([-0.28, -0.16, -0.3], [-0.28, -0.16, 0.3], 0.13, P.zinc, 10).tube([0.28, -0.16, -0.3], [0.28, -0.16, 0.3], 0.13, P.zinc, 10);
  add(trolley, c);
  const rope = new Mesh(new CylinderGeometry(0.028, 0.028, 1, 5), new MeshBasicMaterial({ color: P.rope }));
  const ropes = [[-0.28, -0.2], [0.28, -0.2], [-0.28, 0.2], [0.28, 0.2]].map(([x, z]) => { const r = rope.clone(); r.position.set(x, 0, z); r.castShadow = true; trolley.add(r); return r; });
  const hook = new Group(); trolley.add(hook);
  const k = new Build();
  k.box(0, 0.16, 0, 0.86, 0.5, 0.3, P.yellow).box(-0.2, 0.16, 0, 0.14, 0.51, 0.31, P.dark).box(0.2, 0.16, 0, 0.14, 0.51, 0.31, P.dark);
  for (const x of [-0.28, 0.28]) k.tube([x, 0.34, -0.21], [x, 0.34, 0.21], 0.21, P.steel, 12);
  k.tube([0, -0.08, 0], [0, -0.34, 0], 0.07, P.steel, 8);
  for (let i = 0; i < 6; i++) { const a = 0.5 + i * 0.78, e = a + 0.78, r = 0.17; k.beam([Math.sin(a) * r, -0.5 + Math.cos(a) * r, 0], [Math.sin(e) * r, -0.5 + Math.cos(e) * r, 0], 0.08, P.steel); }
  add(hook, k);

  /* Loads: a bundle of beams, and a pallet of blocks. */
  const loads = {};
  const sling = (b_, x, y) => { for (const [a, z] of [[-1, 0], [1, 0]]) for (const s of [-1, 1]) b_.beam([0, -0.62, 0], [a * x, y, (z || s) * 0.28], 0.035, P.rope); };
  { const g = new Build(); sling(g, 1.7, -2.5); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const z = (i - 1) * 0.3, y = -2.72 - j * 0.32; g.box(0, y + 0.13, z, 5.6, 0.035, 0.24, P.ochreDark).box(0, y - 0.13, z, 5.6, 0.035, 0.24, P.ochreDark).box(0, y, z, 5.6, 0.26, 0.035, P.ochreDark); } g.box(-1.7, -2.86, 0, 0.08, 0.68, 0.98, P.dark).box(1.7, -2.86, 0, 0.08, 0.68, 0.98, P.dark); loads.beams = add(hook, g); }
  { const g = new Build(); sling(g, 0.7, -1.7); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) for (let l = 0; l < 2; l++) g.box((i - 1) * 0.52, -1.95 - j * 0.33, (l - 0.5) * 0.5, 0.49, 0.31, 0.47, (i + j + l) % 3 ? P.white : P.slate); g.box(0, -2.5, 0, 1.7, 0.12, 1.1, P.wood); for (const x of [-0.7, 0, 0.7]) g.box(x, -2.6, 0, 0.12, 0.1, 1.1, P.woodDark); loads.blocks = add(hook, g); }

  return {
    group, arm, trolley, hook, loads, lamps: [lamp, lamp2],
    /** `slew` in radians (0 = +x), `out` metres along the jib, `low` metres of rope; `lean` swings the hook. */
    pose(slew, out, low, leanX, leanZ, load) {
      arm.rotation.y = slew; trolley.position.x = out;
      hook.position.set(leanX * low, -low, leanZ * low); hook.rotation.set(-leanZ, -slew, leanX);
      for (const r of ropes) { r.position.y = -low / 2 - 0.1; r.scale.y = low; r.rotation.set(leanZ, 0, -leanX); }
      for (const key in loads) loads[key].visible = key === load;
    },
    place(out, to) { hook.updateWorldMatrix(true, false); return to.setFromMatrixPosition(hook.matrixWorld); },
  };
}

/** The studio's name, as painted on boards around the site. */
export function nameTexture(wordmark) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 188;
  const x = c.getContext('2d'), [, , w, h] = wordmark.viewBox.split(' ').map(Number), k = Math.min(900 / w, 90 / h);
  x.fillStyle = '#1a1e24'; x.fillRect(0, 0, 1024, 188);
  x.translate(512 - (w * k) / 2, 94 - (h * k) / 2); x.scale(k, k); x.fillStyle = '#f7f5f0'; x.fill(new Path2D(wordmark.d));
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** The mark on an off-white flag. */
export function markTexture(pieces, tones) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 310;
  const x = c.getContext('2d'); x.fillStyle = '#f7f5f0'; x.fillRect(0, 0, 512, 310);
  const k = 220 / 1086.8; x.translate(256 - 500 * k, 45); x.scale(k, k);
  for (const p of pieces) { x.fillStyle = tones[p.tone]; x.beginPath(); p.points.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.fill(); }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
  return t;
}
