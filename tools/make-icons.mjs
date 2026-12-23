// Generates favicons, touch icons, the logo PNG and the social preview image
// from the traced mark (public/brand/karvon-mark.svg) and the hero model.
// Usage: node tools/make-icons.mjs
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { modelSVG } from '../src/model/relief.js';
import { HERO, SUN_HERO } from '../src/model/scenes.js';
import { WORDMARK } from '../src/model/wordmark.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pub = (p) => resolve(root, 'public', p);
const markSvg = readFileSync(pub('brand/karvon-mark.svg'), 'utf8');
const [, vw, vh] = markSvg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).map(Number);
const inner = markSvg.replace(/^[\s\S]*?<title>KARVON<\/title>/, '').replace(/<\/svg>\s*$/, '');
// The font is inlined as a data URL (file:// fonts are blocked from a setContent page).
const font = 'data:font/woff2;base64,' + readFileSync(resolve(root, 'node_modules/@fontsource-variable/schibsted-grotesk/files/schibsted-grotesk-latin-wght-normal.woff2')).toString('base64');

// favicon.svg: the mark on a softly rounded off-white tile
const pad = 0.16, side = Math.max(vw, vh) / (1 - 2 * pad);
const ox = (side - vw) / 2, oy = (side - vh) / 2;
const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side.toFixed(1)} ${side.toFixed(1)}">
  <rect width="${side.toFixed(1)}" height="${side.toFixed(1)}" rx="${(side * 0.18).toFixed(1)}" fill="#F7F5F0"/>
  <g transform="translate(${ox.toFixed(1)} ${oy.toFixed(1)})">${inner}</g>
</svg>
`;
writeFileSync(pub('favicon.svg'), favicon);

writeFileSync(pub('site.webmanifest'), JSON.stringify({
  name: 'KARVON.STUDIO',
  short_name: 'KARVON',
  start_url: './',
  display: 'standalone',
  background_color: '#5E7285',
  theme_color: '#5E7285',
  icons: [
    { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
  ],
}, null, 2) + '\n');
writeFileSync(pub('.nojekyll'), '');

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();

async function shot(html, w, h, path, transparent = false) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<!doctype html><html><head><style>
    @font-face { font-family: S; font-weight: 400 900; src: url(${font}); }
    html,body { margin:0; width:${w}px; height:${h}px; overflow:hidden; background:${transparent ? 'transparent' : '#F7F5F0'}; }
    svg { display:block; }
  </style></head><body>${html}</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path, omitBackground: transparent });
}

for (const [size, name] of [[32, 'favicon-32.png'], [180, 'apple-touch-icon.png'], [192, 'icon-192.png'], [512, 'icon-512.png']]) {
  await shot(favicon.replace('<svg ', `<svg width="${size}" height="${size}" `), size, size, pub(name), true);
}
await shot(markSvg.replace('<svg ', `<svg width="512" height="${Math.round((512 * vh) / vw)}" `), 512, Math.round((512 * vh) / vw), pub('brand/karvon-mark.png'), true);

// Social preview: the hero as a picture.
const og = `
<div style="position:relative;width:1200px;height:630px;background:#5E7285;color:#F7F5F0;overflow:hidden;font-family:S">
  <svg viewBox="${WORDMARK.viewBox}" style="position:absolute;left:64px;top:62px;height:20px"><path d="${WORDMARK.d}" fill="#F7F5F0"/></svg>
  <div style="position:absolute;left:62px;top:236px;font-weight:600;font-size:76px;line-height:0.98;letter-spacing:-0.038em">Find the problem.<br>Build the thing<br>that matters.</div>
  <div style="position:absolute;left:64px;bottom:58px;font-size:25px">Products for our clients, and for ourselves</div>
  <div style="position:absolute;left:728px;top:22px;width:424px">${modelSVG(HERO, { sun: SUN_HERO, t: 37 }).replace('<svg ', '<svg style="overflow:visible" ')}</div>
</div>`;
await shot(og, 1200, 630, pub('og-image.png'));
await browser.close();
console.log('icons, manifest and og-image written to public/');
