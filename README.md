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

The page has one idea: the KARVON mark stands on it as an architectural model, and scrolling moves the
sun. The hero is morning (slate), with a crew building the K: carriers, a scaffold and a tower crane that
lifts the last facets in, the products are day (off-white), the approach raises the building from
its plan, and the contact is dusk (ochre). Screens of the products are slabs that cast the same shadow.
It scrolls normally, has no loader, and is fully readable without JavaScript or with reduced motion.

## Where things live

| What | Where |
|---|---|
| All content, links, contact email, products | `src/config/site.js` |
| Page markup (static, filled from the config at build time) | `index.html`, `src/config/render.js`, `vite.config.js` |
| Styles (brand tokens first) | `src/styles/site.css` |
| The model: solids, drawing, live view, scene settings | `src/model/solids.js`, `relief.js`, `view.js`, `scenes.js` |
| The building site: people and tools; who works where and the crane's timetable | `src/model/crew.js`, `site.js` |
| Scroll, pointer, tabs, copy button | `src/main.js` |
| Traced KARVON mark (polygon data, single source for SVG, model and icons) | `src/intro/mark-geometry.js`, `public/brand/` |
| Product screens (1600x900, plus an 800 px copy each) | `public/products/screens/` |

The previous version (GSAP scenes and the WebGL logo film) is no longer loaded by the page. Its files are
still here: `src/intro/` except `mark-geometry.js`, `src/scenes/`, `src/styles/` except `site.css`, `public/products/aceiiit/`,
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

## Tools

```bash
python3 tools/trace-mark.py           # re-trace the mark → src/intro/mark-geometry.js + public/brand/*.svg
node tools/make-icons.mjs             # favicons, touch icons, og-image.png, manifest
python3 tools/make-wordmark.py        # KARVON STUDIO as outlines → src/model/wordmark.js (needs fonttools, brotli)
node tools/screens.mjs                # full-page screenshots → reference/screens
```

`reference/` and the video are git-ignored.
