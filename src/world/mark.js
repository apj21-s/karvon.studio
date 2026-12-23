// The K as a real building: twelve concrete solids on a steel frame, 18 metres tall.
import { BufferAttribute, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, Shape } from 'three';
import { PIECES } from '../intro/mark-geometry.js';
import { Build, PAINT, clamp, seeded } from './kit.js';

export const S = 0.0165, H = 1086.8 * S;
/** Mark units to metres. The K stands on y = 0, its middle at x = 0, its face towards +z. */
export const X = (px) => (px - 500) * S, Y = (py) => H - py * S;

const TONE = { charcoal: PAINT.white, slate: PAINT.slate, slateDark: PAINT.slateDark };
/** How far each tone stands out: slate facets lie deeper, so the sun draws the mark. */
const FACE = { charcoal: 1.7, slate: 1.0, slateDark: 1.3 }, BACK = -1.7;
export const FRONT = FACE.charcoal;
/** Bottom to top, the way it gets built. */
export const ORDER = ['wallFace', 'stem', 'charBot', 'leg', 'slateBot', 'wallSlate', 'arm', 'slateTop', 'chimney', 'cubeRight', 'cubeMid', 'cubeTop'];

function solid({ tone, points }) {
  const bevel = 0.045, shape = new Shape();
  // Drawn a little smaller, so that neighbours keep a joint between them.
  points.forEach(([x, y], i) => shape[i ? 'lineTo' : 'moveTo'](X(x), Y(y)));
  const g = new ExtrudeGeometry(shape, { depth: FACE[tone] - BACK - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel - 0.012, bevelSegments: 2 });
  g.translate(0, 0, BACK + bevel);
  // Formwork panels run on from one side to the next.
  const P = g.attributes.position, N = g.attributes.normal, uv = new Float32Array(P.count * 2);
  for (let i = 0; i < P.count; i++) {
    const x = Math.abs(N.getX(i)), y = Math.abs(N.getY(i)), z = Math.abs(N.getZ(i));
    const flat = z > 0.6 ? [P.getX(i), P.getY(i)] : y > x ? [P.getX(i), P.getZ(i)] : [P.getZ(i), P.getY(i)];
    uv[i * 2] = flat[0] / 5.2; uv[i * 2 + 1] = flat[1] / 5.2;
  }
  g.setAttribute('uv', new BufferAttribute(uv, 2));
  return g;
}

export function createMark(concrete, steel) {
  const group = new Group();
  const materials = Object.fromEntries(Object.entries(TONE).map(([k, tint]) => { const m = concrete.clone(); m.onBeforeCompile = concrete.onBeforeCompile; m.color.set(tint); return [k, m]; }));
  const rnd = seeded(4);
  const pieces = ORDER.map((id) => {
    const source = PIECES.find((p) => p.id === id), mesh = new Mesh(solid(source), materials[source.tone]);
    mesh.castShadow = mesh.receiveShadow = true;
    const xs = source.points.map(([x]) => X(x)), ys = source.points.map(([, y]) => Y(y));
    group.add(mesh);
    return { id, mesh, low: Math.min(...ys), left: Math.min(...xs), right: Math.max(...xs), mid: (Math.min(...xs) + Math.max(...xs)) / 2, turn: rnd() - 0.5, air: 0, speed: 0, up: false };
  });

  // The frame the pieces hang on. It shows in the joints, and alone while the K is being built.
  const b = new Build(), z0 = -1.15, z1 = 0.55;
  const bar = (x1, y1, x2, y2, thick = 0.24) => { for (const z of [z0, z1]) b.beam([X(x1), Y(y1), z], [X(x2), Y(y2), z], thick, PAINT.steel); };
  bar(80, 1086, 80, 600); bar(292, 1086, 292, 120); bar(292, 720, 760, 285); bar(480, 640, 860, 1040); bar(420, 1086, 420, 880); bar(440, 285, 330, 285);
  bar(80, 900, 292, 900); bar(80, 640, 292, 640); bar(292, 470, 420, 330); bar(680, 850, 900, 640); bar(775, 760, 775, 560); bar(775, 560, 900, 660); bar(900, 640, 900, 930); bar(700, 860, 900, 930);
  for (const [x, y] of [[80, 1000], [80, 800], [80, 640], [292, 1000], [292, 800], [292, 600], [292, 400], [292, 200], [420, 960], [480, 640], [600, 760], [720, 890], [400, 620], [520, 505], [640, 395], [750, 295], [775, 660], [900, 760], [900, 900]]) {
    b.beam([X(x), Y(y), z0], [X(x), Y(y), z1], 0.18, PAINT.ochreDark);
  }
  const frame = new Mesh(b.geometry(), steel);
  frame.castShadow = frame.receiveShadow = true;
  group.add(frame);

  // The plan of the K in thin light: first as a survey drawing, at night as lamps in the joints.
  const o = new Build(), along = [];
  let far = 0;
  for (const p of PIECES) p.points.forEach((a, i) => {
    const c = p.points[(i + 1) % p.points.length], z = FACE[p.tone] + 0.03, before = o.p.length / 3, long = Math.hypot(a[0] - c[0], a[1] - c[1]);
    o.beam([X(a[0]), Y(a[1]), z], [X(c[0]), Y(c[1]), z], 0.055, '#ffffff');
    for (let k = before; k < o.p.length / 3; k++) along.push(far + (o.p[k * 3 + 1] - Math.min(Y(a[1]), Y(c[1])) > 0.01 ? 40 : 0));
    far += long;
  });
  const lines = new Mesh(o.geometry(), new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }));
  lines.geometry.setAttribute('along', new BufferAttribute(new Float32Array(along.map((a) => a / far)), 1));
  const drawn = { value: 1 };
  lines.material.onBeforeCompile = (s) => {
    s.uniforms.drawn = drawn;
    s.vertexShader = s.vertexShader.replace('void main() {', 'attribute float along; varying float vAlong;\nvoid main() { vAlong = along;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float drawn; varying float vAlong;\nvoid main() { if (vAlong > drawn) discard;');
  };
  lines.renderOrder = 2;
  group.add(lines);

  const FALL = 13;
  return {
    group, pieces, frame, lines,
    /** Sets how much is drawn (0 to 1), how bright the lines are and what colour they have. */
    plan(amount, bright, tint) { drawn.value = amount; lines.material.opacity = bright; lines.visible = bright > 0.01; if (tint) lines.material.color.set(tint); },
    /** Puts every piece at rest or away, without a fall. */
    set(want) { pieces.forEach((p, i) => { p.up = i < want; p.air = p.up ? 0 : FALL; p.speed = 0; place(p); }); },
    /** The first `want` pieces belong to the building. A piece that joins falls into place, one that leaves is lifted off. */
    step(want, dt, landed) {
      pieces.forEach((p, i) => {
        const up = i < want;
        if (up !== p.up) { p.up = up; p.speed = up ? -5 : 0; }
        if (up && p.air > 0) {
          p.speed -= 46 * dt; p.air += p.speed * dt;
          if (p.air <= 0) { p.air = 0; p.speed = 0; landed(p); }
        } else if (!up && p.air < FALL) { p.speed = Math.min(26, p.speed + 34 * dt); p.air = Math.min(FALL, p.air + p.speed * dt); }
        place(p);
      });
    },
  };
  function place(p) {
    const k = clamp(p.air / FALL);
    p.mesh.visible = k < 0.999;
    p.mesh.position.set(0, p.air, 0);
  }
}
