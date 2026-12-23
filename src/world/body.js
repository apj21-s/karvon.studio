// The builders' bodies. Three people modelled from MakeHuman (CC0) by tools/crew_bodies.py hang on sixteen bones.
// A pose is a handful of numbers; the bones of everybody go to the graphics card as rows of one small texture.
import { BufferAttribute, BufferGeometry, DataTexture, DynamicDrawUsage, FloatType, InstancedBufferAttribute, InstancedMesh, MeshDepthMaterial, MeshLambertMaterial, NearestFilter, Quaternion, RGBAFormat, Vector3 } from 'three';
import { TAU, clamp, lerp, mod, smooth } from './kit.js';

const PELVIS = 0, SPINE = 1, CHEST = 2, HEAD = 3, ARM = [4, 7], FORE = [5, 8], HAND = [6, 9], THIGH = [10, 13], CALF = [11, 14], FOOT = [12, 15], BONES = 16;
const PARENT = [-1, 0, 1, 2, 2, 4, 5, 2, 7, 8, 0, 10, 11, 0, 13, 14], WIDE = BONES * 3;
export const SLOTS = 14;

export async function loadBodies(url) {
  const data = await (await fetch(url)).arrayBuffer(), size = new Uint32Array(data, 0, 1)[0];
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size)));
  let at = 4 + size;
  const next = (bytes) => { const from = at; at += Math.ceil(bytes / 4) * 4; return from; };
  return head.boys.map(({ points, corners, joints, tall }) => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(Float32Array.from(new Int16Array(data, next(points * 6), points * 3), (v) => (v / 32767) * head.size), 3));
    const bent = new Int8Array(data, next(points * 4), points * 4);
    g.setAttribute('normal', new BufferAttribute(bent.filter((_, i) => i % 4 < 3), 3, true));
    g.setAttribute('part', new BufferAttribute(Float32Array.from({ length: points }, (_, i) => bent[i * 4 + 3]), 1));
    g.setAttribute('tone', new BufferAttribute(new Uint8Array(data, next(points * 3), points * 3), 3, true));
    g.setAttribute('bone', new BufferAttribute(new Uint8Array(data, next(points * 3), points * 3), 3));
    g.setAttribute('pull', new BufferAttribute(new Uint8Array(data, next(points * 3), points * 3), 3, true));
    g.setIndex(new BufferAttribute(new Uint16Array(data, next(corners * 2), corners), 1));
    return { geometry: g, tall, joints: joints.map((j) => new Vector3(...j)) };
  });
}

/* ---------- Pose ---------- */
const X = new Vector3(1, 0, 0), Yv = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), rad = Math.PI / 180;
const HANG = [1, -1].map((s) => new Vector3(s * 0.5, -Math.cos(30 * rad), 0)), HINGE = [1, -1].map((s) => new Vector3(Math.cos(30 * rad), s * 0.5, 0));
/** Degrees, and the person's own metres: +x is their left, +z ahead. Arm and foot 0 are left, 1 are right. */
export const pose = {
  drop: 0, sway: 0, push: 0, twist: 0, lean: 0, side: 0, chest: 0, yaw: 0, nod: 0, tilt: 0,
  arms: [0, 1].map(() => ({ out: 8, swing: 0, bend: 12, turn: 0, twist: 0, reach: new Vector3(), hold: 0 })),
  feet: [0, 1].map(() => ({ y: 0, z: 0, pitch: 0 })),
};
export function rest() {
  pose.drop = pose.sway = pose.push = pose.twist = pose.lean = pose.side = pose.chest = pose.yaw = pose.nod = pose.tilt = 0;
  for (const a of pose.arms) { a.out = 9; a.swing = 2; a.bend = 14; a.turn = a.twist = a.hold = 0; }
  for (const f of pose.feet) f.y = f.z = f.pitch = 0;
}
export function reach(i, x, y, z, hold = 1) { const a = pose.arms[i]; a.reach.set(x, y, z); a.hold = hold; }

/** Standing, with the weight going slowly from one leg to the other. */
export function stand(time, seed) {
  const w = Math.sin(time * 0.55 + seed * 5);
  pose.sway = 0.018 * w; pose.side = 2.2 * w; pose.drop = 0.008;
  pose.feet[w > 0 ? 0 : 1].z = -0.02; pose.feet[w > 0 ? 1 : 0].z = 0.05;
  pose.lean = 1.5 + Math.sin(time * 1.6 + seed) * 0.8;
  pose.arms[0].swing = 3 + Math.sin(time * 1.6 + seed) * 1.5; pose.arms[1].swing = -2 + Math.sin(time * 1.6 + seed + 1) * 1.5;
}
/** One step cycle. `u` counts strides, `long` is the length of one, `v` the speed. The foot on the ground goes back exactly as fast as the body goes forward. */
export function gait(u, long, v) {
  const duty = 0.6, span = duty * long, go = smooth(0.02, 0.5, v);
  for (let i = 0; i < 2; i++) {
    const k = mod(u + i * 0.5, 1), f = pose.feet[i], a = pose.arms[i];
    if (k < duty) { const s = k / duty, heel = smooth(0.62, 1, s); f.z = span * (0.5 - s) * go; f.pitch = lerp(-14 * (1 - smooth(0, 0.16, s)), 26, heel) * go; f.y = 0.062 * heel * go; }
    else { const s = (k - duty) / (1 - duty), e = s * s * (3 - 2 * s); f.z = span * (-0.5 + e) * go; f.y = (0.062 * (1 - smooth(0, 0.6, s)) + 0.06 * Math.sin(Math.PI * Math.min(1, s * 1.08)) * (1 - 0.25 * s)) * go; f.pitch = lerp(26, -14, smooth(0.1, 0.95, s)) * go; }
    const swing = Math.cos((k - duty * 0.5 + 0.25) * TAU - Math.PI / 2);
    a.swing = 4 - swing * 23 * go; a.bend = 18 - 6 * swing; a.out = 9;
  }
  const beat = Math.cos((u * 2 - duty) * TAU);
  pose.drop = 0.008 + (0.028 + beat * 0.013) * go; pose.sway = Math.sin((u - 0.05) * TAU) * 0.012 * go;
  pose.twist = Math.sin((u - 0.3) * TAU + Math.PI / 2) * 5 * go; pose.lean = 2 + 2 * go; pose.side = Math.sin((u - 0.05) * TAU) * -1.6 * go;
}

const q = Array.from({ length: BONES }, () => new Quaternion()), j = Array.from({ length: BONES }, () => new Vector3());
const r1 = new Quaternion(), r2 = new Quaternion(), v1 = new Vector3(), v2 = new Vector3(), v3 = new Vector3(), v4 = new Vector3();
const spin = (axis, a) => r1.setFromAxisAngle(axis, a * rad);
/** Turns the pose into bones and writes them to `out`. */
function bend(J, out, at) {
  const hang = (i) => j[i].copy(J[i]).sub(J[PARENT[i]]).applyQuaternion(q[PARENT[i]]).add(j[PARENT[i]]);
  j[PELVIS].copy(J[PELVIS]); j[PELVIS].x += pose.sway; j[PELVIS].y -= pose.drop; j[PELVIS].z += pose.push;
  q[PELVIS].copy(spin(Yv, pose.twist)).multiply(spin(X, pose.lean * 0.3));
  hang(SPINE); q[SPINE].copy(q[PELVIS]).multiply(spin(X, pose.lean * 0.35)).multiply(spin(Z, pose.side));
  hang(CHEST); q[CHEST].copy(q[SPINE]).multiply(spin(Yv, pose.chest - pose.twist * 1.8)).multiply(spin(X, pose.lean * 0.35));
  hang(HEAD); q[HEAD].copy(q[CHEST]).multiply(spin(Yv, pose.yaw - pose.chest + pose.twist * 0.8)).multiply(spin(X, pose.nod - pose.lean * 0.6)).multiply(spin(Z, pose.tilt - pose.side));
  for (let i = 0; i < 2; i++) {
    const s = i ? -1 : 1, a = pose.arms[i], A = ARM[i], F = FORE[i], H = HAND[i];
    hang(A);
    q[A].copy(q[CHEST]).multiply(spin(X, -a.swing)).multiply(spin(Z, s * (a.out - 30)));
    q[F].copy(q[A]).multiply(spin(Z, a.turn)).multiply(spin(HINGE[i], -a.bend)).multiply(spin(HANG[i], a.twist * 0.5));
    if (a.hold > 0.001) {
      // The hand goes to a place: the elbow falls down and outwards.
      const L1 = J[F].distanceTo(J[A]), L2 = J[H].distanceTo(J[F]);
      v1.copy(a.reach).sub(j[A]); const d = Math.min(v1.length(), (L1 + L2) * 0.995); v1.normalize();
      const c = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
      v2.set(s * 0.55, -0.8, -0.25).addScaledVector(v1, -v2.dot(v1)).normalize();
      v3.copy(v1).multiplyScalar(c).addScaledVector(v2, Math.sqrt(1 - c * c));
      v4.copy(v1).multiplyScalar(d).addScaledVector(v3, -L1).normalize();
      r1.copy(q[CHEST]).invert(); v3.applyQuaternion(r1); r2.setFromUnitVectors(HANG[i], v3); r1.copy(q[CHEST]).multiply(r2); q[A].slerp(r1, a.hold);
      r1.copy(q[A]).invert(); v4.applyQuaternion(r1); r2.setFromUnitVectors(HANG[i], v4); r1.copy(q[A]).multiply(r2); q[F].slerp(r1, a.hold);
    }
    hang(F); hang(H);
    q[H].copy(q[F]).multiply(spin(HANG[i], a.twist * 0.5));
    const T = THIGH[i], C = CALF[i], P = FOOT[i], f = pose.feet[i];
    hang(T);
    const L1 = J[T].y - J[C].y, L2 = J[C].y - J[P].y, dy = j[T].y - (J[P].y + f.y), dz = f.z + J[P].z - j[T].z, d = clamp(Math.hypot(dy, dz), 0.2, (L1 + L2) * 0.9995);
    const knee = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1)), hip = Math.atan2(dz, dy) + Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
    q[T].setFromAxisAngle(X, -hip); hang(C);
    q[C].setFromAxisAngle(X, knee - hip); hang(P);
    q[P].setFromAxisAngle(X, f.pitch * rad);
  }
  for (let i = 0; i < BONES; i++) {
    const { x, y, z, w } = q[i], o = at + i * 12, B = J[i], t = j[i];
    const a = 1 - 2 * (y * y + z * z), b = 2 * (x * y - w * z), c = 2 * (x * z + w * y), d = 2 * (x * y + w * z), e = 1 - 2 * (x * x + z * z), f = 2 * (y * z - w * x), g = 2 * (x * z - w * y), h = 2 * (y * z + w * x), k = 1 - 2 * (x * x + y * y);
    out[o] = a; out[o + 1] = b; out[o + 2] = c; out[o + 3] = t.x - a * B.x - b * B.y - c * B.z;
    out[o + 4] = d; out[o + 5] = e; out[o + 6] = f; out[o + 7] = t.y - d * B.x - e * B.y - f * B.z;
    out[o + 8] = g; out[o + 9] = h; out[o + 10] = k; out[o + 11] = t.z - g * B.x - h * B.y - k * B.z;
  }
}

/* ---------- Drawing ---------- */
const SKIN = `
  uniform highp sampler2D uBones; uniform float uRow; attribute vec3 bone, pull; attribute float part; attribute vec4 look;
  mat4 boneAt(float b) { ivec2 at = ivec2(int(b + .5) * 3, int(uRow + .5) + gl_InstanceID);
    vec4 r0 = texelFetch(uBones, at, 0), r1 = texelFetch(uBones, at + ivec2(1, 0), 0), r2 = texelFetch(uBones, at + ivec2(2, 0), 0);
    return mat4(vec4(r0.x, r1.x, r2.x, 0.), vec4(r0.y, r1.y, r2.y, 0.), vec4(r0.z, r1.z, r2.z, 0.), vec4(r0.w, r1.w, r2.w, 1.)); }`;
const POSED = 'mat4 posed = boneAt(bone.x) * pull.x; if (pull.y > .004) posed += boneAt(bone.y) * pull.y; if (pull.z > .004) posed += boneAt(bone.z) * pull.z;';

export function createBodies(bodies) {
  const table = new Float32Array(WIDE * 4 * SLOTS * bodies.length), bones = new DataTexture(table, WIDE, SLOTS * bodies.length, RGBAFormat, FloatType);
  bones.minFilter = bones.magFilter = NearestFilter;
  const night = { value: 0 };
  const meshes = bodies.map((b, i) => {
    const uniforms = { uBones: { value: bones }, uRow: { value: i * SLOTS }, uNight: night }, m = new MeshLambertMaterial();
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${SKIN}\nattribute vec3 tone; varying vec3 vTone; varying float vTape;`)
        .replace('#include <beginnormal_vertex>', `${POSED}\nvec3 objectNormal = mat3(posed) * normal;`)
        .replace('#include <begin_vertex>', `vec3 transformed = (posed * vec4(position, 1.)).xyz; vTone = pow(tone, vec3(2.2)); vTape = 0.;
          if (part < .5) vTone *= mix(vec3(.23, .115, .068), vec3(.60, .36, .24), look.x);
          else if (part < 1.5) vTape = smoothstep(.42, .6, vTone.g) ;
          else if (part < 2.5) vTone *= look.y < .33 ? vec3(.92, .90, .86) : look.y < .66 ? vec3(.86, .50, .05) : vec3(.70, .16, .035);
          else if (part < 3.5) vTone *= look.z < .5 ? vec3(.92, .20, .03) : vec3(.80, .74, .06);
          else vTone *= look.w < .5 ? vec3(.055, .068, .09) : vec3(.12, .105, .085);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTone; varying float vTape; uniform float uNight;').replace('#include <color_fragment>', 'diffuseColor.rgb = vTone;')
        .replace('#include <opaque_fragment>', 'float rim = 1. - abs(dot(normalize(vNormal), normalize(vViewPosition))); outgoingLight += vTone * (.10 + .5 * pow(rim, 2.5)); outgoingLight += vTape * vec3(.55, .6, .62) * uNight;\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'builder';
    const mesh = new InstancedMesh(b.geometry.clone(), m, SLOTS);
    mesh.geometry.setAttribute('look', new InstancedBufferAttribute(new Float32Array(SLOTS * 4), 4).setUsage(DynamicDrawUsage));
    mesh.instanceMatrix.setUsage(DynamicDrawUsage); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true;
    const depth = new MeshDepthMaterial();
    depth.onBeforeCompile = (s) => { Object.assign(s.uniforms, uniforms); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${SKIN}`).replace('#include <begin_vertex>', `${POSED}\nvec3 transformed = (posed * vec4(position, 1.)).xyz;`); };
    depth.customProgramCacheKey = () => 'builder-depth';
    mesh.customDepthMaterial = depth;
    return mesh;
  });
  const used = bodies.map(() => 0);
  return {
    meshes, night,
    begin() { used.fill(0); },
    /** Draws the current pose at `matrix`. */
    add(which, matrix, look) {
      const n = used[which]; if (n >= SLOTS) return; used[which]++;
      bend(bodies[which].joints, table, (which * SLOTS + n) * WIDE * 4);
      meshes[which].setMatrixAt(n, matrix); meshes[which].geometry.attributes.look.array.set(look, n * 4);
    },
    end() { bones.needsUpdate = true; meshes.forEach((m, i) => { m.count = used[i]; m.visible = used[i] > 0; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.look.needsUpdate = true; }); },
  };
}
