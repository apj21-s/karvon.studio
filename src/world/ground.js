// The yard. It takes the colour of the page and fades into it, so the site stands in one endless space and words stay readable.
import { Color, Mesh, PlaneGeometry, ShaderChunk, ShaderMaterial, UniformsLib, UniformsUtils, Vector2, Vector3 } from 'three';

export function createGround(detail) {
  const uniforms = UniformsUtils.merge([UniformsLib.lights, {
    back: { value: new Color() }, shade: { value: new Color() }, lit: { value: new Color() }, amount: { value: 1 }, grid: { value: 0 }, ink: { value: new Color('#ffffff') },
    centre: { value: new Vector2(1, 0) }, near: { value: 13 }, far: { value: 36 }, pool: { value: 0 }, eye: { value: new Vector3() },
  }]);
  uniforms.detail = { value: detail };
  const mesh = new Mesh(new PlaneGeometry(420, 420), new ShaderMaterial({
    uniforms, lights: true,
    vertexShader: ShaderChunk.shadow_vert.replace('void main() {', 'varying vec3 vAt;\nvoid main() {').replace('#include <worldpos_vertex>', 'vAt = (modelMatrix * vec4(position, 1.)).xyz;\n#include <worldpos_vertex>'),
    fragmentShader: ShaderChunk.shadow_frag.replace('uniform vec3 color;\nuniform float opacity;', `
      uniform vec3 back, shade, lit, ink, eye; uniform float amount, grid, near, far, pool; uniform vec2 centre; uniform sampler2D detail; varying vec3 vAt;
      float box2(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
      float rule(vec2 p, float every, float wide) { vec2 g = abs(fract(p / every - .5) - .5) * every, w = max(fwidth(p), vec2(.0001)); vec2 l = 1. - smoothstep(vec2(wide), vec2(wide) + w * 1.5, g); return max(l.x, l.y) * clamp(wide * 9. / max(w.x, w.y), 0., 1.); }`)
      .replace(/gl_FragColor = [^;]+;/, `
      vec2 p = vAt.xz;
      float r = length((p - centre) * vec2(.86, 1.)), here = 1. - smoothstep(near, far, r);
      vec3 a = texture2D(detail, p / 3.1).rgb, b = texture2D(detail, mat2(.8, .6, -.6, .8) * p / 17.).rgb;
      float grain = (a.r - .5) * 1.5 + (a.b - .5) * .8, patches = b.g - .5;
      float k = box2(p, vec2(8.4, 1.75)), touch = 1. - .5 * exp(-max(k, 0.) * .85) * amount;
      float sun = getShadowMask();
      vec3 c = back * (1. + here * (grain * .34 + min(patches, .10) * .42));
      c = mix(c, c * lit, here * .55);
      c = mix(c, c * mix(vec3(1.), shade, mix(.9, 1., here)), 1. - sun);
      c *= mix(1., touch, here);
      c += pool * lit * exp(-r * r / 150.) * .10 * (.6 + .4 * sun) * (1. + grain);
      if (grid > .001) { float g = max(rule(p, 2., .012) * .5, rule(p, 10., .03)); c = mix(c, ink, g * grid * (1. - smoothstep(12., 30., r))); }
      gl_FragColor = vec4(c, 1.);`)
      .replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', '').replace('#include <fog_fragment>', ''),
  }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  return { mesh, uniforms };
}
