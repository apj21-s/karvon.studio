// Where each model stands, shared by the build (first picture) and src/main.js (live).
// sun = how far a shadow falls on the ground per unit of height: [right, down].
import { SOLIDS } from './solids.js';
import { works, swing, heroStores, heroCrew, yardCrew, surveyCrew, groundStores, groundCrew, roofCrew, visitors, homeward } from './site.js';

// The sun crosses the page once: low in the east at the top, low in the west at the contact.
export const SUN_LOW = [2.9, 0.42]; // first frame, just after sunrise
export const SUN_HERO = [1.62, 0.62];
export const SUN_CONTACT = [-2.5, 0.5];

// crews: who is on site (src/model/site.js). works: what the crane does.
export const HERO = {
  theme: 'morning', sun: SUN_LOW, viewBox: '-20 -210 1330 1590',
  works, pending: ['cubeMid', 'cubeTop'],
  crews: { stores: { draw: heroStores }, builders: { draw: heroCrew }, yard: { draw: yardCrew } },
};
export const APPROACH = {
  theme: 'day', sun: [-0.9, 0.62], viewBox: '-120 -210 1440 1590', plan: true,
  works: swing,
  crews: {
    survey: { draw: surveyCrew }, stores: { draw: groundStores }, ground: { draw: groundCrew }, roof: { draw: roofCrew, colours: { person: '#f7f5f0' } }, visitors: { draw: visitors },
  },
};
export const CONTACT = {
  theme: 'dusk', sun: SUN_CONTACT, viewBox: '-120 -210 1140 1540',
  crews: { homeward: { draw: homeward } },
};

/** Building order for the approach drawing: walls and stem first, the cube last. */
const ORDER = ['wallFace', 'wallSlate', 'stem', 'chimney', 'slateTop', 'arm', 'charBot', 'slateBot', 'leg', 'cubeRight', 'cubeMid', 'cubeTop'];
const easeOut = (k) => 1 - Math.pow(1 - k, 3);
/** Heights of every solid when the building is `k` (0 to 1) complete. */
export const raised = (k) =>
  SOLIDS.map((s) => {
    const at = (ORDER.indexOf(s.id) / ORDER.length) * 0.72;
    return easeOut(Math.min(1, Math.max(0, (k - at) / 0.28)));
  });
