// Ties the page to the building site: scrolling moves the camera, the product screens hang in the scene, blows shake the words too.
import { Raycaster, SRGBColorSpace, TextureLoader, Vector2, Vector3 } from 'three';
import { createWorld } from './index.js';
import { clamp, hump, lerp, smooth } from './kit.js';

const $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)];

/** CSS matrix that puts a w by h box onto four points (top left, top right, bottom right, bottom left). */
function pin(w, h, [p0, p1, p2, p3]) {
  const dx1 = p1.x - p2.x, dx2 = p3.x - p2.x, dx3 = p0.x - p1.x + p2.x - p3.x, dy1 = p1.y - p2.y, dy2 = p3.y - p2.y, dy3 = p0.y - p1.y + p2.y - p3.y;
  const det = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / det, k = (dx1 * dy3 - dx3 * dy1) / det;
  const a = p1.x - p0.x + g * p1.x, b = p3.x - p0.x + k * p3.x, d = p1.y - p0.y + g * p1.y, e = p3.y - p0.y + k * p3.y;
  return `matrix3d(${[a / w, d / w, 0, g / w, b / h, e / h, 0, k / h, 0, 0, 1, 0, p0.x, p0.y, 0, 1].map((n) => n.toFixed(8)).join(',')})`;
}

export async function start() {
  const canvas = $('[data-world]'), phone = matchMedia('(max-width: 999px)'), coarse = matchMedia('(pointer: coarse)').matches;
  const world = await createWorld(canvas, { base: import.meta.env.BASE_URL, shadow: coarse ? 1024 : 2048 });

  /* ---------- Where the camera is for every place on the page ---------- */
  const hero = $('.hero'), flight = $('[data-flight]'), head = $('.products__head'), cases = $$('.case'), stages = $$('.stage'), contact = $('.contact__grid');
  let marks = [], width = 0, height = 0;
  function measure() {
    width = canvas.clientWidth; height = canvas.clientHeight;
    const view = innerHeight, top = (el) => el.getBoundingClientRect().top + scrollY, end = (el) => el.getBoundingClientRect().bottom + scrollY, tall = phone.matches;
    const fly = flight.offsetHeight, from = top(flight) - view, one = [top(cases[0]) - view * (tall ? 0.95 : 0.42), end(cases[0]) - view * (tall ? 0.4 : 0.8)], two = [top(cases[1]) - view * (tall ? 0.95 : 0.42), end(cases[1]) - view * (tall ? 0.4 : 0.8)];
    const first = top(stages[0]) - view * (tall ? 0.9 : 0.55), text = stages[1].firstElementChild.offsetHeight, build = tall ? [top(stages[1]) + text - view * 0.55, end(stages[1]) - view * 1.02] : [top(stages[1]) - view * 0.5, end(stages[1]) - view * 1.15], gone = top(contact) - view * 0.12;
    marks = [[0, 0], [from + fly * 0.44, 1], [from + fly * 0.7, 2], [from + fly * 0.98, 3], [top(head) - view * 0.04, 3.96], [top(head) + view * 0.22, 4.04], [one[0], 5], [one[1], 6], [lerp(one[1], two[0], 0.5), 7], [two[0], 8], [two[1], 9],
      [lerp(two[1], first, 0.52), 10], [first, 11], [build[0], 11.45], [build[1], 12.62], [lerp(build[1], top(stages[2]) + view * 0.2, 0.7), 12.95], [end(stages[2]) - view * 0.8, 13.12], [gone, 14]];
    for (let i = 1; i < marks.length; i++) marks[i][0] = Math.max(marks[i][0], marks[i - 1][0] + 1);
  }
  function place(y) { if (y <= 0) return 0; let i = 0; while (i < marks.length - 1 && marks[i + 1][0] <= y) i++; if (i === marks.length - 1) return 14; const [a, s] = marks[i], [b, e] = marks[i + 1]; return lerp(s, e, clamp((y - a) / (b - a))); }

  /* ---------- Sharpness follows the speed of the machine ---------- */
  const most = Math.min(devicePixelRatio || 1, coarse ? 1.6 : 1.5), least = 0.7;
  let ratio = Math.min(most, coarse ? 1.3 : most), slow = 0, fast = 0;
  const size = () => { measure(); world.resize(width, height, ratio); };
  function pace(ms) {
    if (ms > 21) { slow++; fast = Math.max(0, fast - 3); } else { slow = Math.max(0, slow - 2); if (ms < 17.6) fast++; }
    if (slow > 36 && ratio > least) { ratio = Math.max(least, ratio * 0.84); slow = fast = 0; best = ratio; world.resize(width, height, ratio); }
    else if (fast > 900 && ratio < best) { ratio = Math.min(best, ratio * 1.1); fast = 0; world.resize(width, height, ratio); }
  }
  let best = most;

  /* ---------- Screens ---------- */
  const viewers = $$('[data-viewer]').map((el, i) => ({ el, slab: el.querySelector('.slab'), does: el.parentElement.querySelector('.case__does'), screen: world.screens[i], come: i ? 7.05 : 4.15, fall: i ? 7.72 : 4.74, up: 15, speed: 0, down: false, on: false, shown: 0 }));
  // the 3D screen carries the first picture itself; on wide windows the live tabs lie exactly on top of it
  for (const w of viewers) new TextureLoader().load(w.el.querySelector('img').src.replace(/(-800)?\.webp$/, '-800.webp'), (t) => { t.colorSpace = SRGBColorSpace; t.anisotropy = 4; w.screen.face.material.map = t; w.screen.face.material.color.set('#ffffff'); w.screen.face.material.needsUpdate = true; });
  const v = new Vector3();
  function hang(w, dt, time, s) {
    const { screen } = w;
    if (!screen.group.visible) { if (w.on) { w.slab.classList.remove('is-up'); w.on = false; } if (s < w.fall) { w.down = false; w.up = 15; } else { w.down = true; w.up = 0; } return; }
    const down = s > w.fall;
    if (down !== w.down) { w.down = down; w.speed = down ? -1 : 0; }
    if (down) { if (w.up > 0) { w.speed -= 24 * dt; w.up += w.speed * dt; if (w.up <= 0) { w.up = 0; screen.hang(0, 0, false); screen.group.updateWorldMatrix(true, false); for (const x of [-5.9, 5.9]) { v.set(x, 0, 0.6).applyMatrix4(screen.group.matrixWorld); world.dust.burst(v.x, 0.05, v.z, 0.9, 0.6); } v.set(0, 1.3, 0.8).applyMatrix4(screen.group.matrixWorld); world.dust.burst(v.x, v.y, v.z, 0.8, 2.4); world.jolt(v.x, 1, v.z, 0.6); } } }
    else { const want = lerp(15, 1.5, smooth(w.come, w.fall - 0.06, s)); w.up += (want - w.up) * (1 - Math.exp(-dt * 7)); }
    screen.hang(w.up, w.up > 0 ? Math.sin(time * 1.3) * Math.min(1, w.up) : 0, w.up > 0);
    if (phone.matches) { if (w.on) { w.slab.classList.remove('is-up'); w.slab.style.cssText = ''; w.on = false; } return; }
    const pts = screen.corners().map((c) => { c.project(world.camera); return { x: (c.x * 0.5 + 0.5) * width, y: (0.5 - c.y * 0.5) * height, z: c.z }; });
    const seen = pts.every((p) => p.z < 1) && Math.max(...pts.map((p) => p.x)) > 0 && Math.min(...pts.map((p) => p.x)) < width && (pts[1].x - pts[0].x) * (pts[3].y - pts[0].y) - (pts[1].y - pts[0].y) * (pts[3].x - pts[0].x) > 50;
    if (seen) w.slab.style.transform = pin(1280, 720, pts);
    if (seen !== w.on) { w.slab.classList.toggle('is-up', seen); w.on = seen; }
    // while the list of features passes, the screen goes through the product, unless the visitor chose a screen
    const r = w.does.getBoundingClientRect(), k = (innerHeight * 0.62 - r.top) / r.height;
    if (!w.el.dataset.picked) { const n = k < 0 ? 0 : Math.min(3, Math.floor(k * 4)); if (n !== w.shown) { w.shown = n; w.el.show(n); } }
  }

  /* ---------- Pointer, knocks and the shake ---------- */
  const look = { x: 0, y: 0 }, aim = { x: 0, y: 0 };
  if (!coarse) addEventListener('pointermove', (e) => { aim.x = (e.clientX / innerWidth) * 2 - 1; aim.y = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });
  const ray = new Raycaster(), at = new Vector2();
  addEventListener('click', (e) => {
    if (e.target.closest('a, button, .slab, .hero__text > *, .case, .stage__text, .contact__text > *, .top, .footer, .products__head > *') || still) return;
    at.set((e.clientX / width) * 2 - 1, 1 - (e.clientY / height) * 2); ray.setFromCamera(at, world.camera);
    const hit = ray.intersectObjects([...world.mark.pieces.filter((p) => p.mesh.visible).map((p) => p.mesh), world.ground.mesh], false)[0];
    if (!hit || hit.distance > 80) return;
    const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).multiplyScalar(0.2);
    world.hit(hit.point.x + n.x, Math.max(0.03, hit.point.y + n.y), hit.point.z + n.z, 0.5, 0.2);
    world.dust.spray(hit.point.x + n.x, hit.point.y + 0.1, hit.point.z + n.z, n.x * 8, 2.4, n.z * 8, 16);
  });
  const words = [$('.hero__text'), head, ...$$('.stage__text'), $('.contact__text')];
  let moved = false;
  function shakeWords() {
    const e = world.shakeState, on = e && e.power > 0.004;
    if (!on && !moved) return;
    for (const w of words) w.style.translate = on ? `${(e.x * 15).toFixed(2)}px ${(e.y * 13).toFixed(2)}px` : '';
    moved = on;
  }
  let cheer = 0, wantCheer = 0;
  const mail = $('.contact__mail'); for (const [n, k] of [['pointerenter', 1], ['focusin', 1], ['pointerleave', 0], ['focusout', 0]]) mail.addEventListener(n, () => (wantCheer = k));
  addEventListener('karvon:cheer', () => { wantCheer = 1; setTimeout(() => (wantCheer = 0), 3000); });

  /* ---------- Pause ---------- */
  let still = false;
  const button = $('[data-still]');
  button.addEventListener('click', () => { still = !still; button.setAttribute('aria-pressed', String(still)); button.setAttribute('aria-label', still ? 'Play motion' : 'Pause motion'); });

  /* ---------- One loop ---------- */
  const mistL = $('[data-mist="left"]'), mistR = $('[data-mist="right"]'), theme = $('meta[name="theme-color"]');
  setTimeout(() => { for (const w of viewers) w.slab.querySelectorAll('img').forEach((i) => { i.loading = 'eager'; i.decode().catch(() => {}); }); }, 3500);
  let last = 0, time = 0, s = 0, begun = 0, page = '';
  const css = (c) => `rgb(${Math.round(c.r * 255)} ${Math.round(c.g * 255)} ${Math.round(c.b * 255)})`;
  function frame(now) {
    requestAnimationFrame(frame);
    const raw = now - (last || now); last = now;
    const real = Math.min(0.05, raw / 1000), dt = still ? 0 : real;
    if (raw > 0 && raw < 250) pace(raw);
    time += dt; begun += dt;
    const want = place(scrollY), step = (want - s) * (1 - Math.exp(-real * 5.5));
    s += clamp(step, -real * 4.6, real * 4.6);
    // the last three pieces drop in when the page opens
    world.want = begun < 2.4 && s < 1 ? 9 + (begun > 0.55) + (begun > 0.95) + (begun > 1.35) : undefined;
    look.x += (aim.x - look.x) * (1 - Math.exp(-real * 3)); look.y += (aim.y - look.y) * (1 - Math.exp(-real * 3));
    cheer += (wantCheer - cheer) * (1 - Math.exp(-real * 6)); world.cheer = cheer;
    for (const w of viewers) hang(w, dt || (w.up > 0 ? real : 0), time, s);
    world.draw(dt, time, s, width, height, look);
    shakeWords();
    const back = css(world.light.now.back);
    if (back !== page) { page = back; mistL.style.color = mistR.style.color = back; document.documentElement.style.backgroundColor = back; theme?.setAttribute('content', back); }
    mistL.style.opacity = Math.max(hump(4.55, 4.9, 6.1, 6.5, s), 0).toFixed(3);
    mistR.classList.toggle('mist--wide', s > 10);
    mistR.style.opacity = Math.max(hump(7.55, 7.9, 9.1, 9.5, s), hump(10.6, 11, 13.2, 13.5, s)).toFixed(3);
  }
  measure(); world.draw(0, 0, 14, width, height, look); world.warm(); size(); s = place(scrollY);
  new ResizeObserver(size).observe(document.body); addEventListener('resize', size); phone.addEventListener('change', () => { viewers.forEach((w) => { w.slab.style.cssText = ''; w.on = false; }); size(); });
  if (s > 1) begun = 9;
  world.draw(0, 0, s, width, height, look); // compiles the shaders before anything is shown
  requestAnimationFrame((n) => { last = n; canvas.classList.add('is-on'); frame(n); });
  if (import.meta.env.DEV || /[?&]probe\b/.test(location.search)) window.karvon = { world, get s() { return s; }, get ratio() { return ratio; }, marks: () => marks };
}
