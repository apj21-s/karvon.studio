# karvon.studio
KARVON.STUDIO is an independent product studio focused on turning ideas into thoughtfully engineered digital products. We build, launch, and scale technology-driven platforms that solve real-world problems, with ACEIIIT as our first venture and Artora by June as our second. One studio. Multiple ideas. Built to make an impact.

## Running locally

```bash
npm install
npm run dev            # http://127.0.0.1:5173
npm run build          # production build in dist/
npm run preview        # serve dist/ locally
npm test               # Playwright smoke tests (uses your installed Google Chrome)
```

The page is one building site, filmed in one unbroken camera move while a day passes. Scrolling flies the
camera once around the KARVON mark: morning at the foot of the K with the hammer crew, up past the painters'
cradle to the roof, noon over the whole yard, along two big screens that the crane sets in place (the products),
into late gold where the K is taken down, surveyed, framed in steel and rebuilt block by block (the approach),
and the night shift, where the floodlights go on and the crew waves (the contact). Words stay ordinary HTML.

The 3D site runs on three.js with one shadow-casting light, 50 to 160 draw calls a frame and no post-processing.
Sharpness steps down on slow machines. Without WebGL 2, without a graphics chip, with reduced motion, with data
saving on, or with `?flat` in the address, the page shows the drawn version instead (SVG models, no 3D engine).
Without JavaScript everything can be read. The button at the bottom right pauses all motion.

## Where things live

| What | Where |
|---|---|
| All content, links, contact email, products | `src/config/site.js` |
| Page markup (static, filled from the config at build time) | `index.html`, `src/config/render.js`, `vite.config.js` |
| Styles: brand tokens and the drawn version, then the page over the 3D site | `src/styles/site.css`, `live.css` |
| Which version runs, tabs, copy button | `index.html` (inline script), `src/main.js` |
| **3D site** | `src/world/` |
| Camera way: one line per stop, with place, angle, distance and hour | `src/world/shots.js` |
| Which scroll position belongs to which stop, screens, shake of the words, pause | `src/world/page.js` |
| Hours of the day: ground colour, sun, sky | `src/world/light.js` |
| The K, tower crane, scaffold and machines | `src/world/mark.js`, `crane.js`, `site.js` |
| Builders: who does what and where; bodies and poses | `src/world/crew.js`, `body.js` |
| Dust, chips, sparks, shake | `src/world/dust.js` |
| Textures and bodies | `public/world/`, made by `tools/pack-textures.py` and `tools/crew_bodies.py` |
| **Drawn version** (fallback) | `src/flat.js`, `src/model/` |
| Traced KARVON mark (polygon data, single source for SVG, model and icons) | `src/intro/mark-geometry.js`, `public/brand/` |
| Product screens (1600x900, plus an 800 px copy each) | `public/products/screens/` |

The previous version (GSAP scenes and the WebGL logo film) is no longer loaded by the page. Its files are
still here: `src/intro/` except `mark-geometry.js`, `src/scenes/`, `src/styles/` except `site.css` and `live.css`, `public/products/aceiiit/`,
`public/products/artora/`, and `tools/capture.mjs`, `compare.py`.

## Before launch

- **Contact email:** `hello.karvon.studio@gmail.com`, set in `SITE.email` (`src/config/site.js`).
- **Domain:** `SITE.url` is the GitHub Pages URL. Change it if a custom domain is added.
- **ACEIIIT links** (`https://aceiiit.in`, `https://mock.aceiiit.in`) were taken from the ACEIIIT code; confirm them.
- **Artora link** (`https://artorabyjune.vercel.app`) is the live Vercel shop; update it in `site.js` if Artora moves to its own domain.
- **Brand approval:** the K is a traced vector derived from the brand-kit PNG (silhouette IoU 0.99), and the
  wordmark is outlined from Montserrat as the closest match to the reference. Neither is an official source file.

## Deploying (GitHub Pages)

`.github/workflows/pages.yml` builds and publishes `dist/` on every push to `main`.
One-time setup: repository **Settings → Pages → Source: GitHub Actions**.

## Credits

- Builders' bodies: made with [MakeHuman](http://www.makehumancommunity.org/) assets, CC0.
- Concrete and ground photos: [Poly Haven](https://polyhaven.com/), CC0 (`concrete_wall_008`, `sandy_gravel`, `sandy_gravel_02`, `dirt_aerial_02`).
- Dust pictures: a small simulation, the same sheet as in the portfolio site.
- Typeface: Schibsted Grotesk, SIL Open Font License, through Fontsource. 3D engine: [three.js](https://threejs.org/), MIT.

## Tools

```bash
python3 tools/trace-mark.py           # re-trace the mark → src/intro/mark-geometry.js + public/brand/*.svg
node tools/make-icons.mjs             # favicons, touch icons, manifest
node tools/make-share.mjs             # og-image.png from the live hero (preview server must run)
python3 tools/make-wordmark.py        # KARVON STUDIO as outlines → src/model/wordmark.js (needs fonttools, brotli)
node tools/screens.mjs                # full-page screenshots → reference/screens
```

`reference/` and the video are git-ignored.
