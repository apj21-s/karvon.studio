// Drives a model already on the page (rendered by modelSVG at build time): moves its sun, raises
// its solids and walks its people. Only touches attributes that change.
import { SOLIDS, THEMES, shadowPath, topPath, wallPath, wallFill, walkX, people, personLegs, personShadow } from './relief.js';

export function bindModel(svg, walk = null) {
  const theme = THEMES[svg.dataset.theme];
  const $ = (s) => svg.querySelector(s);
  const shadow = $('[data-shadow]'), shades = $('[data-shades]');
  const solids = [...svg.querySelectorAll('[data-solid]')].map((g) => ({
    g, top: g.querySelector('[data-top]'), walls: [...g.querySelectorAll('[data-wall]')],
  }));
  const crowd = walk
    ? [...svg.querySelectorAll('[data-person]')].map((g, i) => ({ g, legs: g.querySelector('[data-legs]'), p: people(walk.n)[i] }))
    : [];
  let sun = [1, 0.6], heights = SOLIDS.map(() => 1), time = 0;

  function drawSolids() {
    shadow.setAttribute('d', shadowPath(sun, heights));
    solids.forEach((el, i) => {
      const s = SOLIDS[i], h = heights[i];
      el.g.style.visibility = h < 0.004 ? 'hidden' : '';
      el.top.setAttribute('d', topPath(s, h));
      el.walls.forEach((w, j) => {
        const c = wallFill(s.walls[j], sun, theme);
        w.setAttribute('d', wallPath(s.walls[j], h));
        w.setAttribute('fill', c);
        w.setAttribute('stroke', c);
      });
    });
  }
  function drawPeople() {
    if (!walk) return;
    let d = '';
    for (const c of crowd) {
      const x = walkX(c.p, time, walk), y = walk.y + c.p.y;
      c.g.setAttribute('transform', `translate(${x.toFixed(1)} ${y})`);
      c.legs.setAttribute('d', personLegs(c.p.step + time * 5.2));
      d += personShadow(x, y, sun);
    }
    shades.setAttribute('d', d);
  }
  return {
    set(nextSun, nextHeights = heights) { sun = nextSun; heights = nextHeights; drawSolids(); drawPeople(); },
    walk(t) { time = t; drawPeople(); },
    crowd,
  };
}
