// Who works where. Every builder has a job: a function of time that sets their pose, their tools, and what happens when a tool lands.
import { DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, AdditiveBlending, PlaneGeometry, Quaternion, Vector3 } from 'three';
import { Build, PAINT as P, TAU, clamp, hump, lerp, mod, smooth } from './kit.js';
import { FRONT, X, Y } from './mark.js';
import { createBodies, gait, loadBodies, pose, reach, rest, stand } from './body.js';

/* ---------- Tools ---------- built along +y from the grip */
const TOOLS = {
  sledge: (b) => b.tube([0, 0, 0], [0, 0.92, 0], 0.018, P.wood, 8).box(0, 0.93, 0, 0.09, 0.1, 0.24, P.steel).box(0, 0.93, 0.125, 0.1, 0.11, 0.02, P.zinc).box(0, 0.93, -0.125, 0.1, 0.11, 0.02, P.zinc),
  hammer: (b) => b.tube([0, -0.06, 0], [0, 0.27, 0], 0.014, P.ochre, 7).box(0, 0.28, 0.01, 0.034, 0.036, 0.13, P.zinc),
  block: (b) => b.box(0, 0, 0, 0.43, 0.275, 0.3, P.white),
  sheet: (b) => { for (let i = 0; i < 5; i++) b.box((i - 2) * 0.14, 0, -0.012 * Math.cos((i - 2) * 1.2), 0.142, 0.48, 0.004, i % 2 ? '#dfe7ee' : '#e9eef2', (i - 2) * 0.12); for (let i = 0; i < 6; i++) b.box(-0.2 + (i % 3) * 0.17, 0.1 - Math.floor(i / 3) * 0.19, 0.012, 0.11, 0.012, 0.004, P.slateDark); },
  roller: (b) => b.tube([0, -0.1, 0], [0, 0.85, 0], 0.013, P.ochre, 7).tube([-0.11, 0.9, 0.05], [0.11, 0.9, 0.05], 0.045, P.white, 10).tube([0, 0.85, 0], [0, 0.9, 0.05], 0.01, P.steel, 5),
  broom: (b) => b.tube([0, -0.1, 0], [0, 1.25, 0], 0.013, P.wood, 7).box(0, 1.28, 0, 0.42, 0.06, 0.06, P.ochre).box(0, 1.35, 0, 0.42, 0.1, 0.045, P.dark),
  torch: (b) => b.tube([0, -0.08, 0], [0, 0.12, 0], 0.016, P.dark, 7).tube([0, 0.12, 0], [0, 0.3, 0], 0.007, P.zinc, 6),
  grinder: (b) => b.tube([0, -0.12, 0], [0, 0.16, 0], 0.036, P.ochre, 9).tube([-0.045, 0.2, 0], [-0.035, 0.2, 0], 0.1, P.zinc, 16),
  staff: (b) => { for (let i = 0; i < 8; i++) b.box(0, i * 0.3 + 0.15, 0, 0.06, 0.3, 0.025, i % 2 ? P.white : P.red); },
  paddle: (b) => b.tube([0, -0.08, 0], [0, 0.16, 0], 0.013, P.dark, 6).tube([0, 0.29, -0.006], [0, 0.29, 0.006], 0.14, P.ochre, 16),
  barrow: (b) => { // the middle of the grips is at 0,0,0; it stands ahead
    for (const s of [-1, 1]) { b.beam([s * 0.27, 0, 0], [s * 0.2, -0.32, 1.25], 0.032, P.steel); b.beam([s * 0.24, -0.16, 0.55], [s * 0.26, -0.72, 0.42], 0.03, P.steel); }
    b.tube([-0.04, -0.52, 1.3], [0.04, -0.52, 1.3], 0.2, P.rubber, 16).box(0, -0.05, 0.86, 0.56, 0.03, 0.7, P.ochre).box(0, 0.05, 0.5, 0.6, 0.24, 0.03, P.ochre, 0, -0.3).box(0, 0.06, 1.24, 0.6, 0.26, 0.03, P.ochre, 0, 0.45);
    for (const s of [-1, 1]) b.box(s * 0.29, 0.06, 0.87, 0.03, 0.25, 0.76, P.ochre, 0, 0, s * -0.16);
    for (let i = 0; i < 9; i++) b.box(((i % 3) - 1) * 0.16, 0.06 + (i % 2) * 0.05, 0.68 + Math.floor(i / 3) * 0.17, 0.2, 0.18, 0.19, '#8d7f6f', i); },
};
const CAP = 9;

/* ---------- Ways on foot ---------- */
/** A round with stops: [x, y, z, seconds to stay, what happens there]. */
function route(stops, speed) {
  const legs = []; let t = 0;
  stops.forEach((a, i) => {
    const b = stops[(i + 1) % stops.length], long = Math.hypot(b[0] - a[0], b[2] - a[2]), last = stops[(i + stops.length - 1) % stops.length];
    const face = Math.atan2(b[0] - a[0], b[2] - a[2]), before = Math.atan2(a[0] - last[0], a[2] - last[2]), stay = a[3] ?? 0, walk = long / speed + 0.45;
    legs.push({ a, b, long, face, before, from: t, stay, walk }); t += stay + walk;
  });
  const total = t, out = {};
  return (time) => {
    const u = mod(time, total); let i = legs.length - 1; while (legs[i].from > u) i--;
    const L = legs[i], w = u - L.from; out.leg = i; out.total = total;
    if (w < L.stay) { const k = w / L.stay, d = Math.atan2(Math.sin(L.face - L.before), Math.cos(L.face - L.before)); Object.assign(out, { x: L.a[0], y: L.a[1], z: L.a[2], v: 0, gone: 0, k, doing: L.a[4], face: L.before + d * smooth(L.a[4] ? 0.72 : 0, 1, k) }); return out; }
    // even speed with a soft start and stop
    const T = L.walk, x = (w - L.stay) / T, e = 0.45 / T / 2 + 0.06, k = x < e ? (x * x) / (2 * e) / (1 - e) : x > 1 - e ? 1 - ((1 - x) * (1 - x)) / (2 * e) / (1 - e) : (x - e / 2) / (1 - e);
    const v = (L.long / T / (1 - e)) * Math.min(1, x / e, (1 - x) / e), d = L.stay ? 0 : Math.atan2(Math.sin(L.face - L.before), Math.cos(L.face - L.before)), turn = smooth(0, 0.7, k * L.long);
    Object.assign(out, { x: lerp(L.a[0], L.b[0], k), y: lerp(L.a[1], L.b[1], k), z: lerp(L.a[2], L.b[2], k), v, gone: k * L.long, k: 0, doing: '', face: L.before + d + (L.face - L.before - d) * 1 - d * (1 - turn) });
    return out;
  };
}

export async function createCrew(world, url, paint) {
  const bodies = await loadBodies(url), draw = createBodies(bodies), group = new Group(); group.add(...draw.meshes);
  const tools = Object.fromEntries(Object.entries(TOOLS).map(([k, f]) => { const b = new Build(); f(b); const m = new InstancedMesh(b.geometry(), paint, CAP); m.instanceMatrix.setUsage(DynamicDrawUsage); m.frustumCulled = false; m.castShadow = true; m.count = 0; group.add(m); return [k, m]; }));
  // the arc of the welder: a glare that flickers
  const glare = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
  glare.material.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 vQ;\nvoid main() { vQ = uv * 2. - 1.;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec2 vQ;\nvoid main() {').replace('#include <opaque_fragment>', 'float r = length(vQ), g = pow(max(0., 1. - r), 3.) + .5 * pow(max(0., 1. - r * 5.), 1.) + .3 * pow(max(0., 1. - abs(vQ.y) * 14.), 2.) * max(0., 1. - r); gl_FragColor = vec4(vec3(.70, .86, 1.) * g * opacity, 1.);'); };
  glare.renderOrder = 8; group.add(glare);

  const M = new Matrix4(), T = new Matrix4(), Q = new Quaternion(), one = new Vector3(1, 1, 1), up = new Vector3(0, 1, 0), a = new Vector3(), b = new Vector3(), c = new Vector3();
  const { dust, hit } = world;

  /* What a job can use. All places are in the builder's own space unless said otherwise. */
  const me = {
    x: 0, y: 0, z: 0, face: 0,
    at(x, y, z, face) { me.x = x; me.y = y; me.z = z; me.face = face; M.makeRotationY(face).setPosition(x, y, z); },
    /** The tool goes from the grip `f` towards `t`; `roll` turns it about its length. */
    tool(name, f, t, roll = 0) {
      const m = tools[name]; if (m.count >= CAP) return;
      a.set(...f); b.set(...t).sub(a).normalize(); Q.setFromUnitVectors(up, b); if (roll) Q.multiply(new Quaternion().setFromAxisAngle(up, roll));
      m.setMatrixAt(m.count++, T.compose(a, Q, one).premultiply(M));
    },
    prop(name, x, y, z, yaw = 0, pitch = 0) { const m = tools[name]; if (m.count >= CAP) return; Q.setFromAxisAngle(up, yaw); if (pitch) Q.multiply(new Quaternion().setFromAxisAngle(c.set(1, 0, 0), pitch)); m.setMatrixAt(m.count++, T.compose(a.set(x, y, z), Q, one).premultiply(M)); },
    out: (x, y, z) => c.set(x, y, z).applyMatrix4(M),
  };
  /** True once each time `u` passes `mark`. */
  const passed = (job, u, mark, key = 'last') => { const l = job[key] ?? u; return l < mark && u >= mark ? true : l > u && u >= mark && l < mark; };
  const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

  /* ---------- Jobs ---------- */
  const walkOn = (r, stride = 1.36) => gait(r.gone / stride, stride, r.v);

  /** Heavy hammer on a steel pin. The whole site feels it. */
  const sledge = (x, z, dir, beat, power) => (t, job) => {
    const u = mod(t / beat + job.seed, 1);
    me.at(x, 0, z, dir);
    // up behind the shoulder, a short wait, down hard, a small bounce
    const angle = u < 0.42 ? lerp(-24, 132, smooth(0, 0.42, u)) : u < 0.52 ? lerp(132, 138, smooth(0.42, 0.52, u)) : u < 0.62 ? lerp(138, -24, Math.pow((u - 0.52) / 0.1, 1.9)) : -24 + 9 * Math.sin(clamp((u - 0.62) / 0.12) * Math.PI);
    const k = clamp((angle + 24) / 156), rad = angle * Math.PI / 180;
    stand(t, job.seed);
    pose.feet[0].z = 0.24; pose.feet[1].z = -0.2; pose.drop = 0.075 + 0.1 * (1 - k); pose.push = lerp(0.1, -0.05, k); pose.lean = lerp(40, -9, k); pose.chest = lerp(6, -16, k); pose.nod = lerp(-8, 14, k); pose.sway = 0;
    const hy = lerp(0.93, 1.5, k), hz = lerp(0.6, 0.1, k), hx = lerp(0, -0.1, k), d = [0, Math.sin(rad), Math.cos(rad)];
    const grip = [hx, hy, hz], slide = lerp(0.2, 0.42, k);
    me.tool('sledge', [grip[0] - d[0] * 0.05, grip[1] - d[1] * 0.05, grip[2] - d[2] * 0.05], [grip[0] + d[0], grip[1] + d[1], grip[2] + d[2]]);
    reach(0, ...grip); reach(1, grip[0], grip[1] + d[1] * slide, grip[2] + d[2] * slide);
    if (passed(job, u, 0.62)) { const p = me.out(0, 0.55, 1.42); hit(p.x, 0.02, p.z, power, 0.16); dust.spray(p.x, 0.56, p.z, 0, 1.2, 0, 7); }
    job.last = u;
  };
  /** Small hammer, on one knee. `y` is the floor. */
  const nail = (x, y, z, dir, beat = 0.62) => (t, job) => {
    const w = t + job.seed * 9, u = mod(w / beat, 1), rest_ = mod(w, 7.5) > 5.6;
    me.at(x, y, z, dir);
    pose.drop = 0.44; pose.lean = 30; pose.feet[0].z = 0.3; pose.feet[1].z = -0.42; pose.feet[1].y = 0.07; pose.feet[1].pitch = 52; pose.nod = 20; pose.chest = -8;
    const h = rest_ ? 0.6 : u < 0.6 ? smooth(0, 0.6, u) : 1 - Math.pow((u - 0.6) / 0.16, 1.6); const k = clamp(h);
    const hand = [-0.12, lerp(0.34, 0.72, k), lerp(0.52, 0.34, k)], an = lerp(-0.12, 1.45, k);
    me.tool('hammer', hand, [hand[0], hand[1] + Math.sin(an), hand[2] + Math.cos(an)]);
    reach(1, ...hand); reach(0, 0.12, 0.2, 0.62);
    if (!rest_ && passed(job, u, 0.76)) { const p = me.out(-0.12, 0.28, 0.8); dust.burst(p.x, Math.max(y, 0) + 0.02, p.z, 0.05, 0.05); if (y < 1) world.jolt(p.x, y, p.z, 0.07); }
    job.last = u;
  };
  /** Up a ladder, look around, down again. */
  const climb = (from, to, dir, up_ = 6, wait = 3) => (t, job) => {
    const long = Math.hypot(to[1] - from[1], to[2] - from[2], to[0] - from[0]), T_ = long / 0.55, all = T_ * 2 + wait + 2, u = mod(t + job.seed * all, all);
    const k = u < T_ ? u / T_ : u < T_ + wait ? 1 : u < T_ * 2 + wait ? 1 - (u - T_ - wait) / T_ : 0, moving = u < T_ || (u > T_ + wait && u < T_ * 2 + wait);
    const step = (k * long) / 0.6, lean = Math.atan2(Math.hypot(to[0] - from[0], to[2] - from[2]), to[1] - from[1]);
    me.at(lerp(from[0], to[0], k), lerp(from[1], to[1], k), lerp(from[2], to[2], k), dir);
    // rungs lie ahead: feet and hands take turns
    const back = 0.34; me.at(me.x - Math.sin(dir) * back, me.y, me.z - Math.cos(dir) * back, dir);
    pose.lean = 6 + lean * 40; pose.drop = 0.1; pose.nod = -22;
    for (const i of [0, 1]) {
      const p = mod(step + i * 0.5, 1), lift = p < 0.5 ? smooth(0, 0.5, p) * 0.6 : 0.6; // each foot goes up two rungs while the other one carries
      const f = pose.feet[i], h = lift - mod(step + i * 0.5, 1) * 0.6 + 0.02; f.y = Math.max(0, h + 0.12); f.z = back - 0.12; f.pitch = -6;
      const s = i ? -1 : 1, hh = 1.42 + (p < 0.5 ? smooth(0, 0.5, 0.5 - p) : 0) * 0.02 + (h - 0.1) * 0.9; reach(i, s * 0.2, hh, back + 0.05 + (hh - 0) * Math.tan(lean) * 0.8);
    }
    pose.sway = Math.sin(step * TAU) * 0.03; pose.side = Math.sin(step * TAU) * 3;
    if (!moving && k > 0.5) { pose.yaw = 50 * Math.sin((u - T_) * 1.1); pose.nod = -4; }
  };
  /** Takes a block, carries it over, sets it down, comes back. */
  const carry = (stops, load = 'block') => { const walk = route(stops, 1.05); return (t, job) => {
    const r = walk(t + job.seed * 60);
    me.at(r.x, r.y, r.z, r.face);
    let has = r.leg < job.half, low = 0;
    if (r.doing === 'take' || r.doing === 'leave') { low = hump(0, 0.36, 0.44, 0.72, r.k); has = r.doing === 'take' ? r.k > 0.4 : r.k < 0.4; stand(t, job.seed); if (r.doing === 'leave' && passed(job, r.k, 0.4)) { const p = me.out(0, 0.05, 0.5); dust.burst(p.x, r.y + 0.02, p.z, 0.12, 0.2); world.jolt(p.x, r.y, p.z, 0.1); } job.last = r.k; }
    else { walkOn(r); job.last = 0; }
    if (has || low > 0.05) {
      pose.lean += 50 * low - (has ? 5 : 0); pose.drop += 0.24 * low;
      const y = lerp(1.0, 0.34, low), z = lerp(0.36, 0.56, low);
      for (const i of [0, 1]) reach(i, (i ? -1 : 1) * 0.25, y - 0.03, z, has ? 1 : low);
      if (has) me.prop(load, 0, y, z);
    }
  }; };
  const barrow = (stops) => { const walk = route(stops, 1.0); return (t, job) => {
    const r = walk(t + job.seed * 60); me.at(r.x, r.y, r.z, r.face); walkOn(r); const tip = r.doing ? hump(0.1, 0.4, 0.6, 0.85, r.k) : 0;
    pose.lean += 7; const y = 0.86 + 0.3 * tip; me.prop('barrow', 0, y, 0.34, 0, tip * 0.5);
    for (const i of [0, 1]) reach(i, (i ? -1 : 1) * 0.27, y, 0.34);
    if (tip > 0.5 && Math.random() < 0.2) { const p = me.out(0, 0.3, 1.9); dust.wisp(p.x, 0.3, p.z, 0.6, 0.4); }
  }; };
  /** Arms tell the crane where to go. */
  const signal = (x, y, z, look) => (t, job) => {
    const p = look(), w = t * 0.9 + job.seed * 7, a_ = smooth(-0.3, 0.4, Math.sin(w * 0.6));
    me.at(x, y, z, face(x, z, p.x, p.z)); stand(t, job.seed); pose.nod = -clamp((p.y - y - 1.6) * 5, -20, 34);
    const beat = Math.sin(t * 3.4) * 0.12;
    const L = [0.62, 1.55 + 0.35 * a_ + beat, 0.22], R = [-0.6, 1.5 - beat + 0.3 * (1 - a_), 0.22];
    reach(0, ...L); reach(1, ...R); me.tool('paddle', L, [L[0] + 0.3, L[1] + 0.95, L[2]]); me.tool('paddle', R, [R[0] - 0.3, R[1] + 0.95, R[2]]);
  };
  const paint_ = (x, z, side) => (t, job) => {
    const y = world.works.cradleY + 0.07, w = t * 1.5 + job.seed * 4, k = 0.5 + 0.5 * Math.sin(w), over = Math.sin(t * 0.33 + job.seed * 3) * 0.3;
    me.at(x + over * 0.5, y, z, Math.PI); stand(t, job.seed); pose.nod = -12 * k; pose.lean = 3 + 5 * (1 - k);
    const hand = [side * 0.1, lerp(1.0, 1.42, k), 0.3];
    me.tool('roller', [hand[0], hand[1] - 0.12, hand[2] - 0.08], [hand[0], hand[1] + 0.62, hand[2] + 0.42]);
    reach(0, hand[0] + 0.02, hand[1] + 0.24, hand[2] + 0.13); reach(1, hand[0] - 0.02, hand[1], hand[2]);
  };
  const weld = (x, y, z, dir) => (t, job) => {
    me.at(x, y, z, dir); pose.drop = 0.46; pose.lean = 34; pose.feet[0].z = 0.28; pose.feet[1].z = -0.4; pose.feet[1].y = 0.07; pose.feet[1].pitch = 52; pose.nod = 24;
    const on = mod(t + job.seed * 6, 6.2) < 4.3, dx = 0.16 * Math.sin(t * 0.5), hand = [-0.08 + dx, 0.42, 0.5];
    me.tool('torch', hand, [hand[0], hand[1] - 0.55, hand[2] + 0.8]); reach(1, ...hand); reach(0, 0.2, 0.5, 0.42);
    const p = me.out(hand[0], 0.22, hand[2] + 0.26); glare.visible = on;
    if (on) { const f = 0.55 + 0.45 * Math.sin(t * 61) * Math.sin(t * 37 + 1); glare.position.copy(p); glare.quaternion.copy(world.camera.quaternion); glare.scale.setScalar(1.5 + 0.8 * f); glare.material.opacity = 0.5 + 0.5 * f; const n = world.dt * 85; for (let i = 0; i < n; i++) if (i + 1 <= n || Math.random() < n - i) dust.spray(p.x, p.y, p.z, Math.sin(dir) * 1.3, 0.7, Math.cos(dir) * 1.3, 1); if (Math.random() < world.dt * 5) dust.wisp(p.x, p.y + 0.2, p.z, 0.32, 0.22, 0.1, 0.7); }
  };
  const grind = (x, y, z, dir) => (t, job) => {
    me.at(x, y, z, dir); const on = mod(t + job.seed * 5, 5) < 3.4; pose.drop = 0.2; pose.lean = 44; pose.feet[0].z = 0.24; pose.feet[1].z = -0.22; pose.nod = 12;
    const w = 0.05 * Math.sin(t * 2.1), hand = [-0.12, 0.72, 0.5 + w]; me.tool('grinder', hand, [-0.05, 0.42, 0.95 + w]); reach(1, ...hand); reach(0, 0.0, 0.62, 0.66 + w);
    if (on) { const p = me.out(-0.05, 0.56, 0.72 + w), n = world.dt * 110; for (let i = 0; i < n; i++) if (i + 1 <= n || Math.random() < n - i) dust.spray(p.x, p.y, p.z, Math.sin(dir) * 4.6, 1.5, Math.cos(dir) * 4.6, 1); }
  };
  const sweep = (x, z, dir) => (t, job) => {
    const u = mod(t * 0.62 + job.seed, 1), k = 0.5 - 0.5 * Math.cos(u * TAU), go = Math.sin(t * 0.1) * 1.2; me.at(x + Math.cos(dir) * go, 0, z - Math.sin(dir) * go, dir); stand(t, job.seed);
    pose.lean = 14; pose.chest = lerp(24, -24, k); pose.feet[0].z = 0.14; pose.feet[1].z = -0.12; pose.nod = 14;
    const head = [lerp(0.55, -0.5, k), 0.06 + 0.1 * Math.max(0, Math.sin(u * TAU + Math.PI)), 1.02], hi = [lerp(0.06, -0.06, k), 1.18, 0.26], d = head.map((h, i) => h - hi[i]); me.tool('broom', hi, head);
    reach(1, ...hi); reach(0, hi[0] + d[0] * 0.38, hi[1] + d[1] * 0.38, hi[2] + d[2] * 0.38);
    if (u < 0.5 && Math.random() < world.dt * 9) { const p = me.out(...head); dust.wisp(p.x, 0.1, p.z, 0.36, 0.4, -Math.cos(dir) * 0.6, 0.25); }
  };
  const plan = (x, z, dir) => (t, job) => { me.at(x, 0, z, dir); stand(t, job.seed); pose.nod = lerp(26, -14, smooth(0.3, 0.7, Math.sin(t * 0.5))); me.prop('sheet', 0, 1.12, 0.42, 0, -0.7); reach(0, 0.34, 1.08, 0.36); reach(1, -0.34, 1.08, 0.36); };
  const point = (x, z, dir, up_ = 0.35) => (t, job) => { me.at(x, 0, z, dir); stand(t, job.seed); const k = smooth(-0.2, 0.3, Math.sin(t * 0.45 + job.seed * 3)); pose.yaw = -14 * k; pose.nod = -16 * k; pose.arms[0].bend = 40; reach(1, -0.42, 1.45 + up_, 0.6, k); };
  const theodolite = (x, z, dir) => (t) => { me.at(x, 0, z, dir); pose.lean = 17; pose.drop = 0.05; pose.feet[0].z = 0.12; pose.feet[1].z = -0.1; pose.nod = 4 + Math.sin(t * 0.7) * 2; reach(1, -0.08, 1.34, 0.44); reach(0, 0.12, 1.28, 0.42); };
  const staff = (x, z, dir) => (t, job) => { me.at(x, 0, z, dir); stand(t, job.seed); me.tool('staff', [-0.02, 0.02, 0.36], [0.01 * Math.sin(t), 1, 0.36]); reach(0, 0.02, 1.35, 0.34); reach(1, -0.04, 1.02, 0.34); };
  /** Everybody turns to the visitor and waves. */
  const hello = (x, y, z, k_ = 1) => (t, job) => { const c_ = world.camera.position, w = t + job.seed * 11, on = smooth(-0.5, 0.1, Math.sin(w * 0.42)) * k_; me.at(x, y, z, face(x, z, c_.x, c_.z)); stand(t, job.seed); pose.nod = -5; const r = job.seed > 0.5 ? 1 : 0, s = r ? -1 : 1, cheer = world.cheer ?? 0;
    pose.side += s * 4 * on; reach(r, s * (0.42 + 0.13 * Math.sin(w * 7.4)), 1.98, 0.16, Math.max(on, cheer)); if (cheer > 0.01) { reach(1 - r, -s * (0.42 + 0.1 * Math.sin(w * 8)), 1.98, 0.14, cheer); me.y += Math.abs(Math.sin(w * 5.2)) * 0.2 * cheer; me.at(me.x, me.y, me.z, me.face); } };
  const stroll = (stops, speed = 1.15) => { const walk = route(stops, speed); return (t, job) => { const r = walk(t + job.seed * 60); me.at(r.x, r.y, r.z, r.face); if (r.v > 0) walkOn(r); else stand(t, job.seed); }; };

  const roof = Y(271.4), roof2 = Y(272.6), hook = new Vector3(), S = Math.PI;
  const site = (s) => s < 9.75, build = (s) => s > 11.75 && s < 12.74, survey = (s) => s > 10.55 && s < 11.75, open = (s) => s > 12.74 && s < 13.6, night = (s) => s >= 13.3;
  const both = (s) => site(s) || build(s), ground = (s) => s < 13.2;
  const list = [
    // [when, body, job, seed, extra]
    [both, 0, sledge(1.5, 5.0, -0.35, 2.5, 0.46), 0.1],
    [both, 1, climb([-3.55, 0, 3.4], [-3.55, 4.1, 2.3], S), 0.2],
    [both, 2, climb([5.9, 0, 4.9], [5.9, 2.28, 3.6], S, 6, 1.5), 0.55],
    [site, 1, signal(3.4, roof, 1.15, () => world.crane.place(0, hook)), 0.3],
    [site, 0, nail(6.0, roof, 0.9, -1.2), 0.7],
    [site, 2, weld(0.35, roof2, -0.2, 0.9), 0.4],
    [(s) => s < 9.6 || (s > 12.3 && s < 12.74), 1, paint_(X(270) - 0.62, FRONT + 0.62, 1), 0.15],
    [(s) => s < 9.6 || (s > 12.3 && s < 12.74), 2, paint_(X(270) + 0.62, FRONT + 0.62, -1), 0.85],
    [both, 0, nail(-6.2, 4.09, 2.75, S - 0.5, 0.7), 0.35],
    [both, 1, carry([[4.6, 0, 7.5, 1.7, 'take'], [3.3, 0, 4.0], [-1.7, 0, 3.7, 1.7, 'leave'], [3.2, 0, 3.9]]), 0.0, { half: 2 }],
    [both, 0, carry([[6.4, 0, 7.0, 1.7, 'take'], [8.4, 0, 5.9], [8.9, 0, 3.4, 1.7, 'leave'], [7.4, 0, 5.4]]), 0.45, { half: 2 }],
    [both, 2, nail(6.9, 2.29, 2.75, S + 0.3, 0.66), 0.6],
    [ground, 1, barrow([[-10.4, 0, 7.4], [-4.8, 0, 7.8], [-0.6, 0, 9.6, 2, 'tip'], [-4.8, 0, 10.4], [-10.6, 0, 9.6]]), 0.5],
    [both, 2, plan(8.6, 7.8, -2.6), 0.25], [both, 0, point(7.6, 8.4, -2.4), 0.8],
    [ground, 2, sweep(-4.2, 6.0, 0.4), 0.3],
    [both, 1, grind(11.9, 0, 5.5, 1.5), 0.2],
    // east and north sides, seen from the big screens
    [(s) => s > 3 && s < 9.75, 0, carry([[12.9, 0, 3.0, 1.7, 'take'], [12.2, 0, -1.4], [9.9, 0, -2.6, 1.7, 'leave'], [11.4, 0, 0.6]]), 0.3, { half: 2 }],
    [(s) => s > 3 && s < 9.75, 2, carry([[-4.7, 0, -6.4, 1.7, 'take'], [-1.0, 0, -4.4], [2.4, 0, -4.2, 1.7, 'leave'], [-1.0, 0, -5.6]]), 0.1, { half: 2 }],
    [(s) => s > 4 && s < 9.75, 1, nail(-1.0, 0, -2.4, 0, 0.6), 0.5], [(s) => s > 4 && s < 9.75, 0, stroll([[12, 0, -13, 3], [2, 0, -12, 4], [-7, 0, -10.5, 3], [2, 0, -11]]), 0.4],
    // survey: an empty plot, pins and a level
    [survey, 0, theodolite(5.6, 9.2, -2.55), 0.2], [survey, 1, staff(-5.0, 1.6, 0.6), 0.5], [survey, 2, plan(1.4, 6.6, -2.8), 0.7], [survey, 0, point(0.3, 7.1, 2.9, 0.1), 0.1],
    [survey, 1, sledge(-1.6, 3.6, 2.6, 3.4, 0.3), 0.4], [survey, 2, stroll([[8, 0, 2, 2], [8, 0, -4], [-7, 0, -4, 2], [-7, 0, 1.4], [-2, 0, 1.6]], 1.1), 0.0],
    // open: people walk in and look up
    [open, 0, stroll([[14, 0, 9], [4, 0, 6, 5], [-6, 0, 6.4, 4], [-1, 0, 9.6]], 1.0), 0.1], [open, 1, point(3.0, 5.6, -2.7, 0.5), 0.3], [open, 2, stroll([[-12, 0, 8], [-3, 0, 5.4, 6], [6, 0, 5.8, 4], [0, 0, 9]], 1.0), 0.6],
    // night: the whole crew says goodbye
    [night, 0, hello(3.7, roof, 1.1), 0.1], [night, 2, hello(4.7, roof, 1.0), 0.62], [night, 1, hello(5.8, roof, 1.15), 0.3], [night, 1, hello(-1.4, roof2, 0.5), 0.75], [night, 0, hello(-0.3, roof2, 0.55), 0.9],
    [night, 0, hello(-7.0, 0, 4.2), 0.2], [night, 1, hello(-5.7, 0, 5.0), 0.8], [night, 2, hello(-4.6, 0, 4.4), 0.45], [night, 1, hello(-0.6, 0, 4.8), 0.05], [night, 0, hello(0.5, 0, 5.3), 0.7], [night, 2, hello(1.7, 0, 4.7), 0.35], [night, 0, hello(5.2, 0, 4.9), 0.55], [night, 1, hello(6.4, 0, 4.4), 0.95], [night, 2, hello(7.5, 0, 5.0), 0.15],
  ].map(([when, body, run, seed, extra], i) => ({ when, body, run, seed, ...extra, look: [((i * 7) % 10) / 9, body === 1 && i % 2 ? 0.1 : ((i * 5) % 9) / 9, i % 4 === 3 ? 0.9 : 0.1, i % 2] }));

  /* The tripod and the pin the hammer drives stand on their own. */
  const still = new Build();
  for (let i = 0; i < 3; i++) { const an = 0.4 + (i * TAU) / 3; still.beam([Math.sin(an) * 0.44, 0, Math.cos(an) * 0.44], [Math.sin(an) * 0.05, 1.3, Math.cos(an) * 0.05], 0.045, P.yellow); }
  still.tube([0, 1.3, 0], [0, 1.36, 0], 0.09, P.dark, 10).box(0, 1.46, 0, 0.13, 0.2, 0.15, P.white).tube([0, 1.47, -0.14], [0, 1.47, 0.14], 0.036, P.dark, 10);
  const tripod = new Mesh(still.geometry(), paint); tripod.castShadow = true; tripod.position.set(5.6 + Math.sin(-2.55) * 0.5, 0, 9.2 + Math.cos(-2.55) * 0.5); tripod.rotation.y = -2.55; group.add(tripod);
  const pins = new Build(); pins.tube([0, 0, 0], [0, 0.55, 0], 0.026, P.steel, 8).tube([0, 0.53, 0], [0, 0.56, 0], 0.05, P.zinc, 10);
  const pin = new Mesh(pins.geometry(), paint), pin2 = pin.clone(); pin.castShadow = pin2.castShadow = true;
  pin.position.set(1.5 + Math.sin(-0.35) * 1.42, 0, 5.0 + Math.cos(-0.35) * 1.42); pin2.position.set(-1.6 + Math.sin(2.6) * 1.42, 0, 3.6 + Math.cos(2.6) * 1.42); group.add(pin, pin2);

  world.scene.add(group);
  world.onDraw.push((dt, time, s, dark) => {
    world.dt = dt;
    draw.begin(); draw.night.value = dark; for (const k in tools) tools[k].count = 0;
    glare.visible = false; tripod.visible = pin2.visible = survey(s); pin.visible = both(s);
    for (const job of list) { if (!job.when(s)) continue; rest(); job.run(time, job); draw.add(job.body, M, job.look); }
    draw.end(); for (const k in tools) { tools[k].visible = tools[k].count > 0; tools[k].instanceMatrix.needsUpdate = true; }
  });
  return { list, group };
}
