// Everything that stands on the building site apart from the K and the tower crane.
import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3 } from 'three';
import { Build, PAINT as P, TAU, clamp, lerp, mod, seeded, smooth } from './kit.js';
import { FRONT, X, Y } from './mark.js';
import { lattice } from './crane.js';

const meshOf = (b, material) => { const m = new Mesh(b.geometry(), material); m.castShadow = m.receiveShadow = true; return m; };

/** Tube scaffold with decks, toe boards, guard rails, braces and base plates. */
function scaffold(b, x0, x1, z0, z1, lifts, high = 2, bay = 2.1) {
  const n = Math.max(1, Math.round((x1 - x0) / bay)), w = (x1 - x0) / n, r = 0.035;
  for (let i = 0; i <= n; i++) for (const z of [z0, z1]) { const x = x0 + i * w; b.tube([x, 0.05, z], [x, lifts * high + 1.1, z], r, P.zinc); b.box(x, 0.03, z, 0.26, 0.06, 0.26, P.woodDark); }
  for (let l = 0; l <= lifts; l++) {
    const y = l * high + (l ? 0 : 0.25);
    for (const z of [z0, z1]) { b.tube([x0 - 0.15, y, z], [x1 + 0.15, y, z], r, P.zinc); if (l) { b.tube([x0 - 0.15, y + 1.05, z], [x1 + 0.15, y + 1.05, z], 0.028, P.zinc); b.tube([x0 - 0.15, y + 0.55, z], [x1 + 0.15, y + 0.55, z], 0.024, P.zinc); } }
    for (let i = 0; i <= n; i++) b.tube([x0 + i * w, y, z0 - 0.12], [x0 + i * w, y, z1 + 0.12], r, P.zinc);
    if (!l) continue;
    const boards = 4, d = (z1 - z0) / boards;
    for (let k = 0; k < boards; k++) for (let i = 0; i < n; i++) b.box(x0 + (i + 0.5) * w, y + 0.06 + (k % 2) * 0.006, z0 + (k + 0.5) * d, w - 0.03, 0.045, d - 0.02, (i + k) % 3 ? P.wood : '#c79e6e');
    b.box((x0 + x1) / 2, y + 0.17, z1 + 0.02, x1 - x0, 0.17, 0.03, P.wood);
  }
  for (let l = 0; l < lifts; l++) for (const z of [z0, z1]) { const i = l % n; const f = l % 2; b.tube([x0 + (i + f) * w, l * high + 0.2, z], [x0 + (i + 1 - f) * w, (l + 1) * high, z], 0.026, P.ochre); }
}
export function ladder(b, a, c, wide = 0.42) {
  const from = new Vector3(...a), to = new Vector3(...c), n = Math.round(from.distanceTo(to) / 0.3);
  // rails stand left and right of the way up, seen from the front
  const side = new Vector3().subVectors(to, from).cross(new Vector3(0, 0, 1)).setY(0); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize().multiplyScalar(wide / 2);
  for (const s of [-1, 1]) b.beam([from.x + side.x * s, from.y, from.z + side.z * s], [to.x + side.x * s, to.y, to.z + side.z * s], 0.05, P.zinc, 0.08);
  for (let i = 1; i < n; i++) { const p = from.clone().lerp(to, i / n); b.tube([p.x - side.x, p.y, p.z - side.z], [p.x + side.x, p.y, p.z + side.z], 0.02, P.zinc, 5); }
}
const pallet = (b, x, z, yaw = 0, rows = 3, mixTone = 3) => {
  const c = Math.cos(yaw), s = Math.sin(yaw), at = (u, v) => [x + u * c + v * s, z - u * s + v * c];
  const put = (u, y, v, sx, sy, sz, tint) => { const [a, d] = at(u, v); b.box(a, y, d, sx, sy, sz, tint, yaw); };
  for (const v of [-0.42, 0, 0.42]) put(0, 0.07, v, 1.4, 0.12, 0.1, P.woodDark);
  for (let i = 0; i < 6; i++) put(-0.6 + i * 0.24, 0.15, 0, 0.18, 0.03, 1.05, P.wood);
  for (let l = 0; l < rows; l++) for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) if (!(l === rows - 1 && i === 2)) put((i - 1) * 0.45, 0.32 + l * 0.29, (j - 0.5) * 0.48, 0.43, 0.275, 0.46, (i + j * 2 + l) % mixTone ? P.white : P.slate);
};

/* ---------- What stands still ---------- */
export function createYard(paint, nameplate) {
  const group = new Group();
  const rnd = seeded(9), b = new Build();
  // stacks of blocks, beams and pipes, kept away from the left of the picture where the words are
  pallet(b, 4.4, 8.6, 0.3); pallet(b, 6.3, 7.9, -0.2, 4); pallet(b, 5.9, 9.8, 0.9, 2);
  pallet(b, -4.6, -7.4, 0.2); pallet(b, -6.4, -6.6, -0.5, 4); pallet(b, 13.6, 3.6, 1.3, 3);
  for (let l = 0; l < 3; l++) for (let i = 0; i < 4 - l; i++) { const z = 5.6 + (i + l / 2) * 0.36, y = 0.3 + l * 0.32; b.box(14.4, y + 0.13, z, 6, 0.04, 0.26, P.ochreDark).box(14.4, y - 0.13, z, 6, 0.04, 0.26, P.ochreDark).box(14.4, y, z, 6, 0.24, 0.04, P.ochreDark); }
  for (const x of [12.4, 16.4]) b.box(x, 0.08, 6.1, 0.16, 0.16, 2, P.woodDark);
  for (let l = 0; l < 3; l++) for (let i = 0; i < 5 - l; i++) b.tube([-13.8, 0.2 + l * 0.33, -3.8 + (i + l / 2) * 0.38], [-9.4, 0.2 + l * 0.33, -3.8 + (i + l / 2) * 0.38], 0.18, P.zinc, 12);
  for (let i = 0; i < 14; i++) b.box(-3 + rnd() * 0.4, 0.05 + i * 0.045, -9.6 + rnd() * 0.1, 3.6, 0.04, 0.24 * 5, i % 2 ? P.wood : '#c79e6e', 0.05 * (rnd() - 0.5));
  // rebar mats leaning together
  for (let i = 0; i < 9; i++) b.tube([8.2 + i * 0.28, 0.12, 12.2], [8.2 + i * 0.28, 0.12, 15], 0.018, P.ochreDark, 5);
  for (let i = 0; i < 9; i++) b.tube([8, 0.15, 12.35 + i * 0.31], [10.7, 0.15, 12.35 + i * 0.31], 0.018, P.ochreDark, 5);
  // site office: two stacked containers with windows and a stair
  const office = new Group();
  {
    const b = new Build();
  for (const [y, tint] of [[1.35, P.slateDark], [4.0, P.ochre]]) {
    b.box(18.5, y, -11, 7, 2.5, 2.6, tint); for (let i = 0; i < 27; i++) b.box(15.2 + i * 0.255, y, -9.68, 0.12, 2.2, 0.05, tint); for (let i = 0; i < 9; i++) b.box(14.98, y, -12.1 + i * 0.27, 0.05, 2.2, 0.12, tint);
    for (const x of [16.6, 19.2]) b.box(x, y + 0.2, -9.64, 1.5, 1, 0.08, P.white).box(x, y + 0.2, -9.6, 1.32, 0.82, 0.06, '#22313d');
    b.box(18.5, y + 1.29, -11, 7.1, 0.1, 2.7, P.steel);
  }
  for (let i = 0; i < 9; i++) b.box(21.2 - i * 0.3, 0.3 + i * 0.3, -9.1, 0.32, 0.05, 0.9, P.zinc);
    office.add(meshOf(b, paint));
  }
  group.add(office);
  // barriers and cones along the edge
  for (const [x, z, a] of [[1.6, 13.6, 0.1], [3.9, 13.4, -0.06], [16.6, 9.6, -0.9]]) {
    for (let i = 0; i < 5; i++) b.box(x + (i - 2) * 0.36 * Math.cos(a), 0.86, z - (i - 2) * 0.36 * Math.sin(a), 0.361, 0.24, 0.04, i % 2 ? P.white : P.ochre, a);
    for (const s of [-1, 1]) for (const d of [-1, 1]) b.beam([x + s * 0.75 * Math.cos(a), 0.95, z - s * 0.75 * Math.sin(a)], [x + s * 0.75 * Math.cos(a) + d * 0.3 * Math.sin(a), 0, z - s * 0.75 * Math.sin(a) + d * 0.3 * Math.cos(a)], 0.05, P.steel);
  }
  const cone = new ConeGeometry(0.17, 0.52, 14, 1);
  for (const [x, z] of [[7.6, 13.9], [11.6, 11.4], [-2.4, 12.2], [12.6, 0.6], [-12.4, 1.8]]) { b.put(cone, P.ochre, x, 0.3, z); b.box(x, 0.03, z, 0.42, 0.05, 0.42, P.ochreDark); b.tube([x, 0.24, z], [x, 0.35, z], 0.114, P.white, 14, 0.078); }
  // spoil heap
  const heap = new ConeGeometry(1, 1, 18, 4), pos = heap.attributes.position;
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) < 0.49) { const r = 1 + 0.22 * Math.sin(i * 7.3) * (0.5 - pos.getY(i)); pos.setX(i, pos.getX(i) * r); pos.setZ(i, pos.getZ(i) * r); }
  heap.computeVertexNormals();
  const soil = new Mesh(heap, paint.clone()); soil.material.color.set('#8d7f6f'); soil.material.vertexColors = false; soil.scale.set(3.1, 1.9, 2.7); soil.position.set(-15.4, 0.9, 2.6); soil.castShadow = soil.receiveShadow = true; group.add(soil);
  group.add(meshOf(b, paint));

  // floodlight masts: they light the K at night
  const f = new Build(), lampsAt = [[15.5, 11], [-5.5, -11.5], [17, -4.5]];
  for (const [x, z] of lampsAt) {
    lattice(f, 0.1, 8.4, 0.24, 0.9, P.zinc, 0.06, x, z);
    f.box(x, 0.12, z, 1.7, 0.24, 1.7, P.concrete);
    const a = Math.atan2(-x, -z);
    f.box(x, 8.6, z, 2, 0.1, 0.12, P.steel, a);
    for (const s of [-0.72, -0.24, 0.24, 0.72]) f.box(x + s * Math.cos(a), 8.9, z - s * Math.sin(a), 0.42, 0.5, 0.18, P.dark, a, 0.12);
  }
  group.add(meshOf(f, paint));
  const bulbs = new Group();
  const glow = new MeshBasicMaterial({ color: '#fff3dc', transparent: true, opacity: 1 });
  for (const [x, z] of lampsAt) { const a = Math.atan2(-x, -z); for (const s of [-0.72, -0.24, 0.24, 0.72]) { const m = new Mesh(new PlaneGeometry(0.36, 0.42), glow); m.position.set(x + s * Math.cos(a) + Math.sin(a) * 0.11, 8.9, z - s * Math.sin(a) + Math.cos(a) * 0.11); m.rotation.y = a; bulbs.add(m); } }
  group.add(bulbs);
  // beams of light, drawn as soft cones
  const beam = new MeshBasicMaterial({ color: '#ffe9c4', transparent: true, opacity: 0, depthWrite: false, side: 2 });
  beam.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying float vD, vE;\nvoid main() { vD = position.y; vec3 nn = normalize(normalMatrix * normal), pv = normalize((modelViewMatrix * vec4(position, 1.)).xyz); vE = abs(dot(nn, pv));');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vD, vE;\nvoid main() {').replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a *= pow(clamp(vD + .5, 0., 1.), 1.6) * pow(vE, 2.2);');
  };
  const cones = new Group(), footlights = new Group(); group.add(footlights);
  // light caught in the dust behind the K
  const haze = new Mesh(new PlaneGeometry(64, 44), new MeshBasicMaterial({ color: '#d98a4e', transparent: true, opacity: 0, depthWrite: false, blending: 2, toneMapped: false }));
  haze.material.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 vQ;\nvoid main() { vQ = uv * 2. - 1.;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec2 vQ;\nvoid main() {').replace('#include <opaque_fragment>', 'float r = length(vQ * vec2(1., 1.1) + vec2(0., .28)); gl_FragColor = vec4(diffuse * opacity * pow(max(0., 1. - r), 2.2) * smoothstep(-.64, -.1, vQ.y), 1.);'); };
  haze.position.set(1.5, 14, -9); haze.renderOrder = -1; group.add(haze);
  for (const [x, z, a, c] of [[-10.2, 5.2, -1.5, 19], [10.4, 5.6, 2.5, 19], [0.6, 7.6, 1, 17]]) {
    const g = new CylinderGeometry(0.16, 2.6, 1, 28, 1, true), m = new Mesh(g, beam), from = new Vector3(x, 0.55, z), to = new Vector3(a, c, 0.5);
    const l = new Build(); l.box(0, 0.3, 0, 0.62, 0.46, 0.3, P.dark, 0, -0.6).beam([-0.34, 0, 0], [-0.34, 0.42, 0], 0.05, P.steel).beam([0.34, 0, 0], [0.34, 0.42, 0], 0.05, P.steel); const lamp = meshOf(l, paint); lamp.position.set(x, 0, z); lamp.rotation.y = Math.atan2(a - x, -z) ; footlights.add(lamp);
    const face = new Mesh(new PlaneGeometry(0.5, 0.36), glow); face.position.set(x, 0.5, z); face.lookAt(to); footlights.add(face);
    const dir = from.clone().sub(to), long = dir.length();
    m.position.copy(from).lerp(to, 0.5); m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize()); m.scale.set(1, long, 1); m.renderOrder = 3; cones.add(m);
  }
  group.add(cones);
  // hoarding with the studio's name, far side of the yard
  if (nameplate) { const m = new Mesh(new BoxGeometry(7.4, 1.36, 0.08), nameplate); m.position.set(18.5, 6.15, -9.75); m.castShadow = true; office.add(m); }
  return { group, office, heap: soil, night(k) { glow.opacity = 0.25 + 0.75 * k; glow.color.setRGB(lerp(0.5, 1.6, k), lerp(0.52, 1.45, k), lerp(0.55, 1.2, k)); beam.opacity = 0.42 * k; cones.visible = footlights.visible = haze.visible = k > 0.02; haze.material.opacity = 0.46 * k; } };
}

/* ---------- What the builders stand on ---------- */
export function createWorks(paint) {
  const group = new Group(), b = new Build();
  scaffold(b, -8.6, -4.4, 2.1, 3.5, 2);
  scaffold(b, 4.0, 8.2, 2.1, 3.4, 1, 2.2);
  ladder(b, [-3.55, 0, 3.4], [-3.55, 5.9, FRONT + 0.12]);
  ladder(b, [5.9, 0, 4.9], [5.9, 2.35, 3.55]);
  ladder(b, [-7.4, 0, 4.7], [-7.4, 2.1, 3.7]);
  // props under the part that hangs out to the right
  for (const [x, y] of [[X(850), Y(890)], [X(905), Y(942)], [X(960), Y(996)]]) for (const z of [-1.1, 1.0]) { b.tube([x, 0.05, z], [x, y, z], 0.06, P.ochre, 8); b.box(x, 0.03, z, 0.36, 0.06, 0.36, P.steel); b.box(x, y, z, 0.3, 0.06, 0.3, P.steel); }
  // guard rails on the two flat roofs
  for (const [x0, x1, y] of [[X(690), X(896), Y(271)], [X(378), X(566), Y(272.6)]]) for (const z of [-1.55, 1.5]) {
    if (z > 0) continue;
    for (const h of [0.55, 1.05]) b.tube([x0, y + h, z], [x1, y + h, z], 0.025, P.yellow);
    for (let i = 0; i <= 3; i++) b.tube([lerp(x0, x1, i / 3), y, z], [lerp(x0, x1, i / 3), y + 1.08, z], 0.028, P.yellow);
  }
  const still = meshOf(b, paint); group.add(still);

  // the cradle on ropes in front of the tall stem
  const cradle = new Group(), c = new Build(), w = 2.5;
  c.box(0, 0.04, 0, w, 0.06, 0.76, P.zinc);
  for (const z of [-0.38, 0.38]) { for (const y of [0.5, 1]) c.tube([-w / 2, y, z], [w / 2, y, z], 0.028, P.zinc); for (let i = 0; i <= 4; i++) c.tube([-w / 2 + (i * w) / 4, 0.04, z], [-w / 2 + (i * w) / 4, 1, z], 0.024, P.zinc); c.box(0, 0.14, z, w, 0.2, 0.02, P.ochre); }
  for (const s of [-1, 1]) c.box(s * (w / 2 + 0.1), 0.62, 0, 0.22, 0.42, 0.34, P.ochre).beam([s * (w / 2 + 0.1), 0.05, 0], [s * (w / 2 + 0.1), 1.9, 0], 0.06, P.steel);
  c.tube([0.75, 0.07, 0.15], [0.75, 0.36, 0.15], 0.13, P.white, 12); // paint
  cradle.add(meshOf(c, paint)); cradle.position.set(X(270), 5, FRONT + 0.62);
  const rope = new Mesh(new CylinderGeometry(0.018, 0.018, 1, 5), new MeshBasicMaterial({ color: P.rope }));
  const ropes = [-1, 1].map((s) => { const r = rope.clone(); r.position.x = s * (w / 2 + 0.1); cradle.add(r); return r; });
  const davit = new Build();
  for (const s of [-1, 1]) { const x = X(270) + s * (w / 2 + 0.1), y = Y(s < 0 ? 170 : 30) + 0.3; davit.beam([x, y - 1.6, 0.2], [x, y + 0.2, 0.2], 0.12, P.ochre).beam([x, y + 0.15, 0], [x, y + 0.15, FRONT + 0.75], 0.1, P.ochre); }
  const arms = meshOf(davit, paint); group.add(cradle, arms);
  return {
    group, cradle,
    lower(y) { cradle.position.y = y; ropes.forEach((r, i) => { const top = Y(i ? 30 : 170) + 0.4 - y; r.scale.y = Math.max(0.1, top - 1.9); r.position.y = (top + 1.9) / 2; }); },
  };
}

/* ---------- Digger ---------- */
export function createDigger(paint) {
  const group = new Group(), O = P.ochre, D = P.dark;
  const base = new Build();
  for (const s of [-1, 1]) {
    base.box(0, 0.42, s * 1.02, 2.9, 0.62, 0.52, P.rubber);
    for (const x of [-1.45, 1.45]) base.tube([x, 0.42, s * 1.28], [x, 0.42, s * 0.76], 0.36, P.rubber, 16);
    for (let i = 0; i < 6; i++) base.tube([-1.2 + i * 0.48, 0.32, s * 1.3], [-1.2 + i * 0.48, 0.32, s * 1.22], 0.17, P.steel, 12);
    for (let i = 0; i < 17; i++) base.box(-1.6 + i * 0.2, 0.765, s * 1.02, 0.12, 0.05, 0.58, '#0e1012');
  }
  base.box(0, 0.62, 0, 1.7, 0.36, 1.7, P.steel);
  group.add(meshOf(base, paint));
  const house = new Group(); house.position.y = 0.88; group.add(house);
  const h = new Build();
  h.tube([0, -0.1, 0], [0, 0.08, 0], 0.72, D, 20).box(-0.35, 0.2, 0, 3.1, 0.24, 2.3, D);
  h.box(-1.15, 0.86, 0, 1.35, 1.1, 2.2, O).box(-1.86, 0.72, 0, 0.36, 0.95, 2.26, P.steel).box(-0.1, 0.72, -0.72, 1.1, 0.84, 0.72, O).box(-1.1, 1.44, 0.2, 0.9, 0.08, 1.2, D).tube([-1.35, 1.4, -0.6], [-1.35, 1.95, -0.6], 0.07, D, 10);
  // cab
  for (const [x, z] of [[0.12, 0.3], [1.08, 0.3], [0.12, 1.12], [1.08, 1.12]]) h.beam([x, 0.3, z], [x === 1.08 ? 0.96 : x, 1.98, z], 0.08, D);
  h.box(0.56, 2.03, 0.71, 1.08, 0.1, 0.98, O).box(0.6, 0.5, 0.71, 1.02, 0.42, 0.9, O).box(0.35, 0.95, 0.71, 0.4, 0.5, 0.45, '#22262b');
  house.add(meshOf(h, paint));
  const glass = new Mesh(new BoxGeometry(0.88, 1.18, 0.8), new MeshBasicMaterial({ color: '#2b3d49', transparent: true, opacity: 0.55 })); glass.position.set(0.57, 1.36, 0.71); house.add(glass);
  const link = (long, thick, tint, bent) => { const g = new Group(), b = new Build(); if (bent) { b.beam([0, 0, 0], [long * 0.48, bent, 0], thick, tint, thick * 0.8).beam([long * 0.45, bent, 0], [long, 0, 0], thick * 0.86, tint, thick * 0.8); } else b.beam([-0.45, 0.08, 0], [long, 0, 0], thick, tint, thick * 0.8); b.tube([long, 0, -0.17], [long, 0, 0.17], thick * 0.4, D, 10); g.add(meshOf(b, paint)); return g; };
  const boom = link(3.5, 0.42, O, 0.62); boom.position.set(0.75, 0.55, -0.12); house.add(boom);
  const stick = link(2, 0.3, O, 0); stick.position.x = 3.5; boom.add(stick);
  const bucket = new Group(); bucket.position.x = 2; stick.add(bucket);
  const k = new Build();
  for (let i = 0; i < 7; i++) { const a = 0.5 + i * 0.42, e = a + 0.42, r = 0.5; k.beam([0.42 - Math.cos(a) * r, -0.35 - Math.sin(a) * r + 0.35, 0], [0.42 - Math.cos(e) * r, -Math.sin(e) * r, 0], 0.05, P.steel, 0.95); }
  for (const s of [-1, 1]) k.box(0.42, -0.22, s * 0.47, 0.78, 0.46, 0.04, P.steel);
  for (let i = 0; i < 5; i++) k.box(0.95, -0.12, -0.38 + i * 0.19, 0.2, 0.06, 0.08, P.zinc);
  bucket.add(meshOf(k, paint));
  const soil = new Mesh(new ConeGeometry(0.44, 0.34, 10), new MeshBasicMaterial({ color: '#6f6255' })); soil.position.set(0.42, 0.02, 0); bucket.add(soil);
  // rams follow the arms
  const ram = (parent) => { const g = new Group(), a = new Mesh(new CylinderGeometry(0.075, 0.075, 1, 10), paint.clone()), c = new Mesh(new CylinderGeometry(0.045, 0.045, 1, 8), paint.clone()); a.material.vertexColors = c.material.vertexColors = false; a.material.color.set(D); c.material.color.set('#c9d0d4'); a.castShadow = true; g.add(a, c); parent.add(g); return { a, c }; };
  const r1 = ram(house), r2 = ram(boom), up = new Vector3(0, 1, 0), dir = new Vector3(), q = new Quaternion();
  const stretch = (r, from, to) => { dir.subVectors(to, from); const L = dir.length(); q.setFromUnitVectors(up, dir.divideScalar(L)); for (const [m, s, e] of [[r.a, 0, 0.62], [r.c, 0.5, 1]]) { m.quaternion.copy(q); m.position.copy(from).addScaledVector(dir, (L * (s + e)) / 2); m.scale.y = L * (e - s); } };
  const from = new Vector3(), to = new Vector3(), tip = new Vector3();
  // dig, lift, turn, tip, back: [time, turn, boom, stick, bucket]
  const KEYS = [[0, 0, 0.30, -1.15, -0.4], [1.3, 0, -0.02, -1.0, 0.1], [2.6, 0, 0.02, -1.75, -1.1], [3.8, 0, 0.62, -1.7, -1.35], [5.2, 1.5, 0.7, -1.35, -1.3], [6.1, 1.5, 0.66, -1.0, 0.75], [7.0, 1.5, 0.7, -1.05, 0.6], [8.6, 0, 0.45, -1.1, -0.2], [9.4, 0, 0.30, -1.15, -0.4]];
  const LONG = KEYS.at(-1)[0];
  return {
    group,
    /** Returns the time inside the cycle, so that dust can follow the bucket. */
    pose(t) {
      const u = mod(t, LONG); let i = 0; while (KEYS[i + 1][0] < u) i++;
      const A = KEYS[i], B = KEYS[i + 1], k = smooth(A[0], B[0], u), v = (n) => lerp(A[n], B[n], k);
      house.rotation.y = v(1); boom.rotation.z = v(2); stick.rotation.z = v(3); bucket.rotation.z = v(4);
      soil.visible = u > 2.3 && u < 5.95; soil.scale.setScalar(clamp((u - 2.3) * 3) * (1 - smooth(5.5, 5.95, u)) + 0.01);
      from.set(1.1, 0.2, -0.12); to.set(1.6, 0.42, 0).applyAxisAngle(new Vector3(0, 0, 1), v(2)).add(boom.position); stretch(r1, from, to);
      from.set(1.5, 0.95, 0); to.set(-0.42, 0.2, 0).applyAxisAngle(new Vector3(0, 0, 1), v(3)).add(stick.position); stretch(r2, from, to);
      return u;
    },
    tip: () => { bucket.updateWorldMatrix(true, false); return tip.set(0.6, -0.4, 0).applyMatrix4(bucket.matrixWorld); },
  };
}

/* ---------- Drum mixer ---------- */
export function createMixer(paint) {
  const group = new Group(), b = new Build();
  for (const s of [-1, 1]) { b.beam([-0.5, 0.1, s * 0.4], [0, 0.95, s * 0.36], 0.07, P.steel).beam([0.5, 0.1, s * 0.4], [0, 0.95, s * 0.36], 0.07, P.steel); b.tube([-0.5, 0.24, s * 0.5], [-0.5, 0.24, s * 0.42], 0.24, P.rubber, 16); }
  b.box(0, 0.36, 0, 1.0, 0.07, 0.8, P.steel).box(-0.55, 0.85, 0, 0.36, 0.42, 0.36, P.ochre);
  group.add(meshOf(b, paint));
  const drum = new Group(); drum.position.set(0.05, 1.02, 0); drum.rotation.z = -0.62; group.add(drum);
  const d = new Build();
  d.tube([0, -0.42, 0], [0, -0.1, 0], 0.3, P.ochre, 16, 0.46).tube([0, -0.1, 0], [0, 0.18, 0], 0.46, P.ochre, 16).tube([0, 0.18, 0], [0, 0.56, 0], 0.46, P.ochre, 16, 0.27).tube([0, 0.561, 0], [0, 0.57, 0], 0.24, P.dark, 16);
  for (let i = 0; i < 3; i++) { const a = (i * TAU) / 3; d.beam([Math.cos(a) * 0.47, -0.08, Math.sin(a) * 0.47], [Math.cos(a) * 0.47, 0.16, Math.sin(a) * 0.47], 0.05, P.dark); }
  const m = meshOf(d, paint); drum.add(m);
  return { group, turn: (t) => { m.rotation.y = t * 2.6; } };
}

/* ---------- Big screens for the products ---------- */
export const SCREEN = { w: 10.4, h: 5.85 };
export function createScreen(paint) {
  const group = new Group(), b = new Build(), { w, h } = SCREEN, y0 = 2.1;
  for (const s of [-1, 1]) { lattice(b, 0.2, y0 + h + 0.5, 0.36, 1.05, P.steel, 0.09, s * (w / 2 + 0.75), -0.5); b.box(s * (w / 2 + 0.75), 0.2, -0.5, 2, 0.4, 2, P.concrete); b.beam([s * (w / 2 + 0.75), 0.4, -4], [s * (w / 2 + 0.75), y0 + h * 0.7, -0.8], 0.14, P.steel); b.box(s * (w / 2 + 0.75), 0.25, -4, 1.4, 0.5, 1.4, P.concrete); }
  for (const y of [y0 - 0.35, y0 + h + 0.35]) b.box(0, y, -0.5, w + 1.6, 0.22, 0.5, P.steel);
  for (let i = -3; i <= 3; i++) b.beam([i * 1.6, y0 - 0.3, -0.62], [i * 1.6, y0 + h + 0.3, -0.62], 0.1, P.steel);
  // deck below the screen for the crew
  b.box(0, y0 - 0.82, 0.25, w + 2.2, 0.08, 1.3, P.wood); for (let i = -3; i <= 3; i++) b.beam([i * 1.9, y0 - 0.88, -0.4], [i * 1.9, y0 - 0.88, 0.85], 0.09, P.steel);
  for (const s of [-1, 1]) for (const z of [-0.2, 0.75]) b.tube([s * (w / 2 + 0.4), 0, z], [s * (w / 2 + 0.4), y0 - 0.85, z], 0.05, P.zinc);
  const still = meshOf(b, paint); group.add(still);
  // the screen itself hangs from the crane and is lowered into the frame
  const panel = new Group(), c = new Build();
  c.box(0, 0, -0.17, w + 0.3, h + 0.3, 0.26, P.dark);
  for (let i = -2; i <= 2; i++) c.box(i * 2, 0, -0.33, 1.6, h - 0.4, 0.08, P.steel);
  panel.add(meshOf(c, paint)); group.add(panel);
  const face = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: '#f1eee7', toneMapped: false })); panel.add(face);
  const s = new Build();
  for (const x of [-1, 1]) s.beam([x * w * 0.36, h / 2 + 0.1, -0.15], [0, h / 2 + 5, -0.15], 0.05, P.rope);
  s.beam([0, h / 2 + 5, -0.15], [0, h / 2 + 40, -0.15], 0.06, P.rope);
  const ropes = meshOf(s, paint); panel.add(ropes);
  const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => new Vector3((x * w) / 2, (y * h) / 2, 0.01));
  const out = corners.map(() => new Vector3());
  return {
    group, panel, face,
    rest: y0 + h / 2,
    /** `up` metres above its place; the ropes leave when it is bolted in. */
    hang(up, sway, ropesOn) { panel.position.set(sway * 0.35, y0 + h / 2 + up, 0); panel.rotation.z = -sway * 0.02; panel.rotation.y = sway * 0.03; ropes.visible = ropesOn; },
    corners() { panel.updateWorldMatrix(true, false); return corners.map((v, i) => out[i].copy(v).applyMatrix4(panel.matrixWorld)); },
  };
}
