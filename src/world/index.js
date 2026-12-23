// Puts the building site together and draws it. `s` is the place on the camera's way (see shots.js), `time` runs by itself.
import { Group, Mesh, MeshLambertMaterial, MeshStandardMaterial, NeutralToneMapping, NoColorSpace, PCFShadowMap, PerspectiveCamera, Plane, PlaneGeometry, RepeatWrapping, Scene, ShaderChunk, SRGBColorSpace, TextureLoader, Vector3, WebGLRenderer } from 'three';
import { Build, PAINT, clamp, hump, lerp, mod, smooth } from './kit.js';
import { FRONT, H, X, createMark } from './mark.js';
import { createCrane, markTexture, nameTexture } from './crane.js';
import { createDigger, createMixer, createScreen, createWorks, createYard } from './site.js';
import { createGround } from './ground.js';
import { createLight } from './light.js';
import { createDust, createShake } from './dust.js';
import { azimuth, hourAt, shoot } from './shots.js';
import { createCrew } from './crew.js';
import { WORDMARK } from '../model/wordmark.js';
import { PIECES, TONES } from '../intro/mark-geometry.js';

/* Two samples per shadow instead of five turned ones: a crisp midday edge without grain, and about a third of the drawing time saved. */
ShaderChunk.shadowmap_pars_fragment = ShaderChunk.shadowmap_pars_fragment.replace(/float phi = interleavedGradientNoise[\s\S]*?\* 0\.2;/, 'vec2 o = vec2(.42, .22) * radius; shadow = .5 * (texture(shadowMap, vec3(shadowCoord.xy + o, shadowCoord.z)) + texture(shadowMap, vec3(shadowCoord.xy - o, shadowCoord.z)));');

export async function createWorld(canvas, { base = './', shadow = 2048, onHit = () => {} } = {}) {
  const load = (f) => new TextureLoader().loadAsync(`${base}world/${f}`);
  const [concreteMap, groundMap, dustMap] = await Promise.all(['concrete.webp', 'ground.webp', 'dust.webp'].map(load));
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
  // drawn by the processor instead of a graphics chip it would crawl: the page then keeps the drawn models
  const gl = renderer.getContext(), chip = gl.getExtension('WEBGL_debug_renderer_info');
  if (/swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(chip ? chip.UNMASKED_RENDERER_WEBGL : gl.RENDERER))) { renderer.dispose(); throw new Error('No graphics chip: showing the drawn page'); }
  renderer.toneMapping = NeutralToneMapping; renderer.toneMappingExposure = 1; renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  for (const t of [concreteMap, groundMap]) { t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 4; t.colorSpace = NoColorSpace; }
  dustMap.colorSpace = NoColorSpace; dustMap.generateMipmaps = false; dustMap.minFilter = 1006;

  renderer.localClippingEnabled = true;
  const scene = new Scene(), camera = new PerspectiveCamera(34, 1, 0.3, 260), light = createLight(scene, shadow);
  const paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.08 });
  const nightly = { value: 0 }, wind = { value: 0 };
  const concrete = new MeshLambertMaterial();
  concrete.onBeforeCompile = (s) => {
    s.uniforms.detail = { value: concreteMap }; s.uniforms.night = nightly;
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vSite; varying vec2 vForm;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\n vForm = uv; vSite = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform sampler2D detail; uniform float night; varying vec3 vSite; varying vec2 vForm;\nvoid main() {').replace('#include <opaque_fragment>', `
      // night: lamps at the foot wash up the face and run out towards the top
      float wash = exp(-max(0., vSite.y - 1.) * .135) * (.62 + .38 * cos(vSite.x * .62)) * smoothstep(-.2, 1.2, vSite.z);
      outgoingLight = mix(outgoingLight, outgoingLight * (.34 + 1.25 * wash) + diffuseColor.rgb * vec3(1., .62, .30) * wash * .34, night);
      #include <opaque_fragment>`).replace('#include <color_fragment>', `
      float grey = texture2D(detail, vForm).g - .5, wide = texture2D(detail, vForm * .23 + .31).g - .5;
      diffuseColor.rgb *= 1. + grey * .62 + wide * .30;
      diffuseColor.rgb *= mix(.80, 1., smoothstep(0., 2.6, vSite.y)) ;`);
  };
  paint.onBeforeCompile = (s) => {
    s.uniforms.detail = { value: groundMap };
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vSite;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\n vSite = position;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform sampler2D detail; varying vec3 vSite;\nvoid main() {').replace('#include <color_fragment>', `#include <color_fragment>
      vec3 wear = texture2D(detail, vSite.xy * .21 + vSite.zz * .17).rgb - .5; float worn = wear.g * .55 + wear.r * .35; diffuseColor.rgb *= 1. + worn;`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor - worn * .5, .2, 1.);');
  };
  const rising = () => { const m = paint.clone(), plane = new Plane(new Vector3(0, -1, 0), 40); m.onBeforeCompile = paint.onBeforeCompile; m.clippingPlanes = [plane]; m.clipShadows = true; return [m, (y) => (plane.constant = y)]; };
  const [frameMaterial, cutFrame] = rising(), [worksMaterial, cutWorks] = rising();
  const plate = new MeshStandardMaterial({ map: nameTexture(WORDMARK), roughness: 0.7 });

  const ground = createGround(groundMap); scene.add(ground.mesh);
  const mark = createMark(concrete, frameMaterial); scene.add(mark.group);
  const crane = createCrane(paint, plate); scene.add(crane.group);
  const yard = createYard(paint, plate); scene.add(yard.group);
  const works = createWorks(worksMaterial); scene.add(works.group);
  const digger = createDigger(paint); digger.group.position.set(-12.2, 0, 4.4); digger.group.rotation.y = 0.5; scene.add(digger.group);
  const mixer = createMixer(paint); mixer.group.position.set(10.2, 0, 2.9); mixer.group.rotation.y = 0.7; scene.add(mixer.group);
  const screens = [createScreen(paint), createScreen(paint)];
  screens[0].group.position.set(22, 0, -2); screens[0].group.rotation.y = Math.PI / 2;
  screens[1].group.position.set(-2, 0, -23); screens[1].group.rotation.y = Math.PI;
  screens.forEach((x) => scene.add(x.group));
  const dust = createDust(dustMap), shake = createShake(); scene.add(...dust.meshes);

  /* Topping out: a flag goes up on the highest point once the K stands. */
  const flagMap = markTexture(PIECES, TONES), flags = [[X(366), H, 0.2], [21.6, 5.3, -11.8]].map(([x, y, z], i) => {
    const g = new Group(), b = new Build(); b.tube([0, -0.4, 0], [0, 2.6, 0], 0.04, PAINT.zinc, 8); const pole = new Mesh(b.geometry(), paint); pole.castShadow = true;
    const cloth = new Mesh(new PlaneGeometry(1.9, 1.15, 16, 2), new MeshStandardMaterial({ map: flagMap, side: 2, roughness: 0.9 })); cloth.position.set(0.98, 1.98, 0); cloth.castShadow = true;
    cloth.material.onBeforeCompile = (s) => { s.uniforms.time = wind; s.vertexShader = s.vertexShader.replace('void main() {', 'uniform float time;\nvoid main() {').replace('#include <begin_vertex>', 'float fx = position.x + .95; vec3 transformed = position + vec3(-fx * fx * .02, sin(fx * 2. - time * 3.1) * .03 * fx - fx * .05, sin(fx * 3.4 - time * 6.2) * .13 * fx + sin(position.y * 2. + time * 4.) * .03 * fx);'); };
    g.add(pole, cloth); g.position.set(x, y, z); scene.add(g); if (i) g.scale.setScalar(0.8); return g;
  });
  const spot = new Vector3();
  /** Something hits something: dust there, and a shake that depends on how close the camera is. */
  function hit(x, y, z, power, wide) {
    dust.burst(x, y, z, power, wide);
    jolt(x, y, z, power);
  }
  function jolt(x, y, z, power) { const d = camera.position.distanceTo(spot.set(x, y, z)), k = power * clamp(1.25 - d / 62, 0.12, 1); shake.hit(k); onHit(k); }
  const landed = (p) => { dust.slam(p.left, p.right, p.low, FRONT, 1); if (p.low > 1) dust.slam(p.left, p.right, 0, FRONT + 0.8, 0.45); jolt(p.mid, p.low, FRONT, 0.62); };

  /* The crane never stops: pick up behind the site, swing over, set down, go back. [time, slew, out, rope, load] */
  const ROUTE = [[0, 3.94, 9.2, 4.2, 'blocks'], [5, 3.94, 9.2, 6.72, 'blocks'], [6.4, 3.94, 9.2, 6.72, ''], [9, 3.94, 9.2, 4, ''], [15.5, 1.2, 13, 9, ''], [19, 1.2, 13, 19.6, ''], [20.4, 1.2, 13, 19.6, 'beams'], [24.5, 1.2, 13, 9, 'beams'], [33, -1.38, 17, 8, 'beams'], [39, -1.38, 17, 18.6, 'beams'], [40.4, -1.38, 17, 18.6, ''], [44, -1.38, 15, 8, ''], [53, 2.35, 9, 10, ''], [57, 2.35, 9, 20.1, ''], [58.4, 2.35, 9, 20.1, 'blocks'], [62, 2.35, 9, 6, 'blocks'], [67, 3.94, 9.2, 4.2, 'blocks']];
  const ROUND = ROUTE.at(-1)[0];
  function craneAt(t, out) { const u = mod(t, ROUND); let i = 0; while (ROUTE[i + 1][0] <= u) i++; const A = ROUTE[i], B = ROUTE[i + 1], k = smooth(A[0], B[0], u); out.slew = lerp(A[1], B[1], k); out.out = lerp(A[2], B[2], k); out.low = lerp(A[3], B[3], k); out.load = A[4]; return out; }
  const c0 = {}, c1 = {};

  let built = 12, started = false;
  const state = { light, camera, scene, renderer, hit, jolt, dust, shake, mark, works, crane, screens, digger, mixer, yard, ground, paint, concrete, onDraw: [] };

  /** How many pieces of the K stand at `s`. */
  const wantAt = (s) => (s < 9.55 ? 12 : s < 10.55 ? Math.round(12 * (1 - (s - 9.55) / 0.95)) : s < 11.62 ? 0 : Math.round(clamp((s - 11.62) / 0.92) * 12));

  let lastDig = 0, beat = 0;
  light.sun.shadow.autoUpdate = false;
  state.draw = (dt, time, s, width, height, look) => {
    const [a, b, k] = hourAt(s), e = (state.shakeState = shake.step(dt, time)), at = shoot(camera, s, width, height, look, e);
    // the sun walks round with the camera, held back a little, so there is always light on what is shown
    light.set(a, b, k, azimuth(s) - 10, spot.set(lerp(at.x, 1, 0.3), 0, lerp(at.z, 0, 0.3)), s > 3.4 ? 30 : 27);
    const n = light.now, g = ground.uniforms;
    g.back.value.copy(n.back); g.shade.value.copy(n.shade); g.lit.value.copy(n.lit); g.pool.value = n.night;
    renderer.setClearColor(0, 1); scene.background = null; clear(n.back);

    const plan = hump(10.45, 10.95, 11.75, 12.5, s), night = n.night;
    const want = state.want ?? wantAt(s);
    if (!started) { mark.set(want); started = true; }
    mark.step(want, dt, landed);
    const steel = s < 9.9 ? 1 : s < 10.7 ? 1 - smooth(9.9, 10.6, s) : smooth(11.15, 11.7, s); mark.frame.visible = steel > 0.002; cutFrame(steel * 19);
    if (night > 0.02 && s > 13) mark.plan(1, night * 0.95, '#ffd9a0'); else mark.plan(smooth(10.4, 11.05, s), plan * 0.9, '#fff3e2');
    g.grid.value = plan * 0.55; g.amount.value = clamp(want / 4);
    const poles = s < 9.5 ? 1 : s < 10.4 ? 1 - smooth(9.5, 10.2, s) : hump(11.45, 11.95, 12.7, 13.2, s); works.group.visible = poles > 0.002; works.cradle.visible = poles > 0.86; cutWorks(poles * 20);
    works.lower((works.cradleY = 6.4 + 3.4 * Math.sin(time * 0.11 + 1.2)));
    yard.night(night); nightly.value = night;
    yard.office.visible = s < 10.35 || s > 13.4; yard.heap.visible = digger.group.visible = s < 13.12;

    // crane: the hook lags behind the trolley and swings out slowly
    craneAt(time, c0); craneAt(time - 0.55, c1);
    const lag = (c0.slew - c1.slew) * c0.out, pull = c0.out - c1.out;
    crane.pose(c0.slew, c0.out, c0.low, -pull * 0.09 + Math.sin(time * 1.15) * 0.008, lag * 0.07 + Math.sin(time * 0.93) * 0.008, c0.load);
    for (const l of crane.lamps) l.visible = night > 0.3 ? mod(time, 1.6) < 0.8 : true;
    const u = digger.pose(time);
    if (u < lastDig) lastDig = 0;
    if (s < 1.6 || (s > 9.4 && s < 13.1)) {
      if (u > 1.25 && lastDig <= 1.25) { const p = digger.tip(); hit(p.x, 0, p.z, 0.32, 0.4); }
      if (u > 5.6 && u < 6.6 && Math.random() < dt * 16) { const p = digger.tip(); dust.wisp(p.x, Math.max(0.3, p.y - 0.7), p.z, 0.8, 0.5, 0.2, -0.5); }
      if (u > 6.0 && lastDig <= 6.0) { const p = digger.tip(); dust.burst(p.x, 0.9, p.z, 0.34, 0.6); }
    }
    lastDig = u;
    mixer.turn(time); wind.value = time;
    flags[1].visible = yard.office.visible; const topped = smooth(12.72, 12.98, s); flags[0].visible = topped > 0.01; flags[0].scale.setScalar(Math.max(0.01, topped));
    screens[0].group.visible = s > 3.35 && s < 7.6; screens[1].group.visible = s > 6.4 && s < 9.9;
    for (const f of state.onDraw) f(dt, time, s, night);
    dust.step(dt, camera, light, (0.5 + night * 0.5) * (1 - 0.65 * hump(3.4, 4, 9.2, 9.8, s)), time);
    // shadows are redrawn every second picture: nobody sees the difference and it saves half the work
    light.sun.shadow.needsUpdate = beat++ % 2 === 0 || dt === 0;
    renderer.render(scene, camera);
  };
  /* The clear colour has to be the page colour exactly, untouched by tone mapping. */
  function clear(c) { canvas.style.backgroundColor = ''; renderer.setClearColor(tmp.setRGB(c.r, c.g, c.b, SRGBColorSpace), 1); }
  const tmp = light.now.back.clone();
  await createCrew(state, `${base}world/crew.bin`, paint);
  /** Compiles every material and uploads every mesh before the first picture, so that nothing stutters when it first appears. */
  state.warm = () => { const off = []; scene.traverse((o) => { if (!o.visible) { off.push(o); o.visible = true; } }); renderer.setSize(64, 64, false); light.sun.shadow.needsUpdate = true; renderer.render(scene, camera); for (const o of off) o.visible = false; };
  state.resize = (w, h, ratio) => { renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); };
  return state;
}
