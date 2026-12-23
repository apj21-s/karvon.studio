// Drives a model already on the page (written by modelSVG at build time). Only touches paths whose
// data changed since the last frame.
import { SOLIDS } from './solids.js';
import { compose } from './relief.js';

export function bindModel(svg, scene) {
  const paths = Object.fromEntries([...svg.querySelectorAll('[data-k]')].map((el) => [el.dataset.k, { el, d: null, c: null }]));
  const state = { sun: scene.sun, heights: scene.heights || SOLIDS.map(() => 1), t: 0 };
  return {
    draw(next) {
      Object.assign(state, next);
      for (const [k, { d, c }] of Object.entries(compose(scene, state))) {
        const p = paths[k];
        if (p.d !== d) p.el.setAttribute('d', (p.d = d));
        if (c && p.c !== c) { p.c = c; p.el.setAttribute('fill', c); p.el.setAttribute('stroke', c); }
      }
    },
    /** Fade a crew (or the crane) in or out, shadows included. */
    fade(part, opacity) {
      svg.querySelectorAll(`[data-part="${part}"]`).forEach((g) => { g.style.opacity = opacity; g.style.visibility = opacity < 0.01 ? 'hidden' : ''; });
    },
  };
}
