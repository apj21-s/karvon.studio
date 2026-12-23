// Dust, chips, sparks and the shake: everything that happens when something hits something.
import { BufferAttribute, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NormalBlending, AdditiveBlending, ShaderMaterial, Vector3 } from 'three';
import { TAU, clamp, seeded } from './kit.js';

const PUFFS = 190, CHIPS = 150, SPARKS = 220, MOTES = 130;
const fly = 9.8;

export function createDust(sheet) {
  const r = seeded(21), rnd = (a = 0, b = 1) => a + (b - a) * r();
  /* Puffs: pictures from a small smoke simulation, lit by the sun of the hour. */
  const puff = Array.from({ length: PUFFS }, () => ({ age: 9, life: 1 })), a0 = new Float32Array(PUFFS * 4), a1 = new Float32Array(PUFFS * 4);
  const g = new InstancedBufferGeometry(), K = 0.42;
  g.setAttribute('position', new BufferAttribute(new Float32Array([-K, -1, 0, K, -1, 0, 1, -K, 0, 1, K, 0, K, 1, 0, -K, 1, 0, -1, K, 0, -1, -K, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 7]);
  const A0 = new InstancedBufferAttribute(a0, 4).setUsage(DynamicDrawUsage), A1 = new InstancedBufferAttribute(a1, 4).setUsage(DynamicDrawUsage);
  g.setAttribute('place', A0); g.setAttribute('state', A1); g.instanceCount = 0;
  const u = { sheet: { value: sheet }, toSun: { value: new Vector3() }, sun: { value: new Vector3() }, sky: { value: new Vector3() } };
  const cloud = new Mesh(g, new ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: NormalBlending,
    vertexShader: /* glsl */ `
      attribute vec4 place, state; varying vec2 vUv; varying vec3 vL; varying float vA, vN, vW, vH; uniform vec3 toSun;
      void main() {
        vec4 e = viewMatrix * vec4(place.xyz, 1.); float c = cos(state.x), s = sin(state.x);
        vec2 k = mat2(c, s, -s, c) * position.xy * place.w;
        vA = state.y * smoothstep(1., 4., -e.z); vN = state.z; vW = state.w; vUv = position.xy * .5 + .5;
        vL = vec3(mat2(c, -s, s, c) * toSun.xy, toSun.z);
        vH = place.y + viewMatrix[0][1] * k.x + viewMatrix[1][1] * k.y;
        e.xy += k; gl_Position = projectionMatrix * e;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D sheet; uniform vec3 sun, sky; varying vec2 vUv; varying vec3 vL; varying float vA, vN, vW, vH;
      vec4 at(float f) { return texture2D(sheet, (vec2(mod(f, 8.), 5. - floor(f / 8.)) + vUv) / vec2(8., 6.)); }
      void main() {
        float n = clamp(vN, 0., 22.99), f = floor(n) + vW * 24.; vec4 s = mix(at(f), at(f + 1.), fract(n));
        float a = s.a * vA * smoothstep(-.05, .25, vH); if (a < .004) discard;
        vec3 w = vL * vL; float l = w.x * (vL.x > 0. ? s.r : s.b) + w.y * (vL.y > 0. ? s.g : 1. - .85 * s.g) + w.z * (vL.z > 0. ? .45 + .5 * max(s.g, max(s.r, s.b)) : .25 + .9 * (1. - s.a));
        gl_FragColor = vec4(sun * pow(l, 1.2) + sky * (.75 + .25 * s.g), a);
      }`,
  }));
  cloud.frustumCulled = false; cloud.renderOrder = 4;

  /* Chips and sparks: short streaks along their own speed. */
  const bits = (n, glow) => {
    const list = Array.from({ length: n }, () => ({ age: 9, life: 1, p: new Vector3(), v: new Vector3(), size: 0.02, tint: 0 })), p = new Float32Array(n * 4), v = new Float32Array(n * 4);
    const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const P = new InstancedBufferAttribute(p, 4).setUsage(DynamicDrawUsage), V = new InstancedBufferAttribute(v, 4).setUsage(DynamicDrawUsage); g.setAttribute('place', P); g.setAttribute('speed', V); g.instanceCount = 0;
    const mesh = new Mesh(g, new ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false, blending: glow ? AdditiveBlending : NormalBlending,
      vertexShader: `attribute vec4 place, speed; varying vec2 vUv; varying float vA; void main() { vec4 e = viewMatrix * vec4(place.xyz, 1.); vec2 d = (viewMatrix * vec4(speed.xyz, 0.)).xy; float l = length(d); d = l > .01 ? d / l : vec2(0., 1.);
        float len = ${glow ? 'place.w + l * .022' : 'place.w * 1.3'}, wide = max(place.w, -e.z * ${glow ? '.0011' : '.0009'}); e.xy += d * position.y * len + vec2(-d.y, d.x) * position.x * wide; vUv = position.xy; vA = speed.w; gl_Position = projectionMatrix * e; }`,
      fragmentShader: glow ? 'varying vec2 vUv; varying float vA; void main() { float k = (1. - vUv.x * vUv.x) * smoothstep(-1., .8, vUv.y); gl_FragColor = vec4(mix(vec3(1., .42, .1), vec3(1., .9, .62), k * vA) * k * min(1., vA * 2.), 1.); }'
        : 'uniform vec3 sun, sky; varying vec2 vUv; varying float vA; void main() { if (abs(vUv.x) + abs(vUv.y) > 1.25) discard; gl_FragColor = vec4((sun * (.35 + .4 * vUv.y) + sky * .7) * .62, min(1., vA * 4.)); }',
    }));
    mesh.frustumCulled = false; mesh.renderOrder = glow ? 6 : 5;
    let next = 0;
    return {
      mesh, throw(x, y, z, vx, vy, vz, size, life) { const b = list[next = (next + 1) % n]; b.p.set(x, y, z); b.v.set(vx, vy, vz); b.size = size; b.life = life; b.age = 0; },
      step(dt) {
        let c = 0;
        for (const b of list) {
          if ((b.age += dt) >= b.life) continue;
          b.v.y -= fly * dt * (glow ? 0.8 : 1.25); b.p.addScaledVector(b.v, dt);
          if (b.p.y < b.size) { b.p.y = b.size; b.v.y *= -0.34; b.v.x *= 0.6; b.v.z *= 0.6; }
          p.set([b.p.x, b.p.y, b.p.z, b.size], c * 4); v.set([b.v.x, b.v.y, b.v.z, 1 - b.age / b.life], c * 4); c++;
        }
        g.instanceCount = c; mesh.visible = c > 0; if (c) { P.needsUpdate = V.needsUpdate = true; }
      },
    };
  };
  const chips = bits(CHIPS, false), sparks = bits(SPARKS, true);
  let next = 0;
  const blow = (x, y, z, vx, vy, vz, size, grow, life, dense, drag = 2.2) => { const b = puff[next = (next + 1) % PUFFS]; Object.assign(b, { x, y, z, vx, vy, vz, size, grow, life, dense, drag, age: 0, turn: rnd(0, TAU), spin: rnd(-0.6, 0.6), kind: r() > 0.5 ? 1 : 0 }); };

  /* Motes: fine dust hanging in the light. */
  const mg = new InstancedBufferGeometry(); mg.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); mg.setIndex([0, 1, 2, 0, 2, 3]);
  mg.setAttribute('seed', new InstancedBufferAttribute(Float32Array.from({ length: MOTES * 4 }, () => r()), 4)); mg.instanceCount = MOTES;
  const mu = { time: { value: 0 }, eye: { value: new Vector3() }, tint: { value: new Vector3(1, 1, 1) }, amount: { value: 0.5 } };
  const motes = new Mesh(mg, new ShaderMaterial({
    uniforms: mu, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `attribute vec4 seed; uniform float time; uniform vec3 eye; varying vec2 vUv; varying float vA; void main() { vec3 box = vec3(26., 15., 26.); vec3 p = seed.xyz * box + vec3(time * .24, sin(time * .3 + seed.w * 40.) * .4 + time * .05, time * .13); p = mod(p - eye, box) - box * .5 + eye;
      vec4 e = viewMatrix * vec4(p, 1.); float s = (.010 + .018 * seed.w); vA = smoothstep(.6, 3., -e.z) * smoothstep(13., 7., length(p - eye)) * (.35 + .65 * pow(.5 + .5 * sin(time * (.6 + seed.w) + seed.x * 60.), 2.)) * step(.05, p.y); e.xy += position.xy * s; vUv = position.xy; gl_Position = projectionMatrix * e; }`,
    fragmentShader: 'uniform vec3 tint; uniform float amount; varying vec2 vUv; varying float vA; void main() { float k = max(0., 1. - dot(vUv, vUv)); gl_FragColor = vec4(tint * k * vA * amount, 1.); }',
  }));
  motes.frustumCulled = false; motes.renderOrder = 7;

  return {
    meshes: [cloud, chips.mesh, sparks.mesh, motes],
    /** A blow on the ground or on concrete: a low ring, a little cloud above it, and chips. */
    burst(x, y, z, power = 1, wide = 0.3) {
      const n = Math.round(5 + power * 13);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + rnd(-0.3, 0.3), v = (1.1 + 3.4 * power) * rnd(0.55, 1.15), up = r() > 0.7;
        blow(x + Math.cos(a) * wide * rnd(0.4, 1), y + 0.05, z + Math.sin(a) * wide * rnd(0.4, 1), Math.cos(a) * v * (up ? 0.4 : 1), up ? rnd(0.8, 1.7) * (0.5 + power) : rnd(0.12, 0.5), Math.sin(a) * v * (up ? 0.4 : 1), 0.12 + 0.18 * power, (0.55 + 1.5 * power) * rnd(0.7, 1.2), rnd(1.1, 2.1) * (0.75 + power * 0.6), 0.6);
      }
      for (let i = 0; i < 5 + power * 16; i++) { const a = rnd(0, TAU), v = rnd(0.6, 3) * (0.6 + power); chips.throw(x, y + 0.05, z, Math.cos(a) * v, rnd(1.4, 4.2) * (0.55 + power * 0.7), Math.sin(a) * v, rnd(0.008, 0.026) * (0.8 + power), rnd(0.7, 1.4)); }
    },
    /** Dust along the whole foot of something wide that lands. */
    slam(x0, x1, y, z, power) {
      const n = Math.round(clamp((x1 - x0) * 3.2, 6, 24));
      for (let i = 0; i < n; i++) { const x = x0 + ((i + r()) / n) * (x1 - x0), side = i % 3 ? 1 : -1; blow(x, y + 0.1, side > 0 ? z : -z, (x - (x0 + x1) / 2) * 0.5 + rnd(-0.6, 0.6), rnd(0.15, 0.8), side * rnd(1.4, 4.4) * power, 0.35, rnd(1.2, 2.6) * power, rnd(1.5, 2.8), 0.7, 1.9); }
      for (let i = 0; i < 22; i++) chips.throw(x0 + r() * (x1 - x0), y + 0.1, z, rnd(-1.5, 1.5), rnd(1, 4), rnd(0.5, 4), rnd(0.012, 0.035), rnd(0.8, 1.5));
    },
    wisp(x, y, z, size = 0.3, dense = 0.35, vx = 0.2, vy = 0.35, vz = 0.1) { blow(x + rnd(-0.1, 0.1), y, z + rnd(-0.1, 0.1), vx + rnd(-0.2, 0.2), vy * rnd(0.6, 1.3), vz + rnd(-0.2, 0.2), size * 0.45, size * rnd(1.2, 2.2), rnd(1.4, 2.6), dense, 0.7); },
    spray(x, y, z, dx, dy, dz, n = 3) { for (let i = 0; i < n; i++) sparks.throw(x, y, z, dx + rnd(-1.6, 1.6), dy + rnd(-0.6, 2.4), dz + rnd(-1.6, 1.6), rnd(0.004, 0.009), rnd(0.35, 1.1)); },
    step(dt, camera, light, moteAmount, time) {
      let c = 0;
      const e = camera.matrixWorldInverse;
      u.toSun.value.copy(light.dir).transformDirection(e);
      const n = light.now, s = 0.30 * Math.min(1.2, n.power / 3.3);
      // dust takes the colour of the ground it came from
      u.sun.value.set(s + n.back.r * 0.30, s * 0.95 + n.back.g * 0.30, s * 0.86 + n.back.b * 0.30); u.sky.value.set(0.11 + n.back.r * 0.52, 0.10 + n.back.g * 0.52, 0.10 + n.back.b * 0.50);
      const live = [];
      for (const b of puff) {
        if ((b.age += dt) >= b.life) continue;
        const d = Math.exp(-b.drag * dt); b.vx *= d; b.vz *= d; b.vy *= Math.exp(-1.1 * dt); b.x += (b.vx + 0.12) * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.turn += b.spin * dt;
        const k = b.age / b.life; b.now = b.size + b.grow * (1 - Math.exp(-3 * k)) ; b.alpha = Math.min(1, k * 14) * Math.pow(1 - k, 1.4) * b.dense; b.far = -(e.elements[2] * b.x + e.elements[6] * b.y + e.elements[10] * b.z);
        live.push(b);
      }
      live.sort((p, q) => q.far - p.far);
      for (const b of live) { a0.set([b.x, b.y + b.now * 0.3, b.z, b.now], c * 4); a1.set([b.turn, b.alpha, (b.age / b.life) * 20 + 1.5, b.kind], c * 4); c++; }
      g.instanceCount = c; cloud.visible = c > 0; if (c) { A0.needsUpdate = A1.needsUpdate = true; }
      chips.step(dt); sparks.step(dt);
      motes.visible = moteAmount > 0.01; mu.time.value = time; mu.eye.value.copy(camera.position); mu.amount.value = moteAmount; mu.tint.value.set(n.sun.r, n.sun.g, n.sun.b);
    },
  };
}

/** Shake that grows with the square of the trauma and follows smooth noise, so small blows stay small. */
export function createShake() {
  const wave = (t, s) => Math.sin(t * 31 + s * 7) * 0.5 + Math.sin(t * 47.3 + s * 13) * 0.32 + Math.sin(t * 71.7 + s * 29) * 0.18;
  let trauma = 0;
  const out = { x: 0, y: 0, roll: 0, power: 0 };
  return {
    hit(k) { trauma = Math.min(1, Math.max(trauma, k) + k * 0.25); },
    step(dt, time) { trauma = Math.max(0, trauma - dt * (0.9 + trauma * 1.1)); const p = trauma * trauma; out.x = wave(time, 1) * p; out.y = wave(time, 2) * p; out.roll = wave(time, 3) * p; out.power = p; return out; },
  };
}
