// Takes the social preview image from the live 3D hero. Needs a graphics chip.
// Usage: npm run build && npx vite preview --port 4173, then: node tools/make-share.mjs [url]
import { chromium } from '@playwright/test';

const url = process.argv[2] ?? 'http://127.0.0.1:4173/';
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=gl-egl'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(url + '?probe');
await page.waitForFunction(() => window.karvon, null, { timeout: 60_000 });
await page.addStyleTag({ content: '.top__nav, .still, .hero__actions, .skip-link { display: none !important; } .top { padding-top: 44px !important; padding-inline: 56px !important; } .lockup__word { height: 17px !important; } .lockup__mark { width: 40px !important; } .hero__grid { min-height: 630px !important; padding-block: 90px 20px !important; padding-inline: 56px !important; } .hero__text h1 { font-size: 66px !important; } .hero__text p { font-size: 24px !important; max-width: 19em !important; }' });
// a moment with the crane's load over the roof and no dust from the opening
await page.waitForFunction(() => karvon.world.mark.pieces.every((p) => p.air === 0), null, { timeout: 60_000 });
await page.waitForTimeout(6500);
await page.screenshot({ path: 'public/og-image.png' });
await browser.close();
console.log('public/og-image.png written');
