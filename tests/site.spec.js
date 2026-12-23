import { test, expect } from '@playwright/test';
import { works } from '../src/model/site.js';
import { compose } from '../src/model/relief.js';
import { SOLIDS } from '../src/model/solids.js';
import { HERO, APPROACH, CONTACT } from '../src/model/scenes.js';

function collectErrors(page) {
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}
const scrollTo = (page, selector) =>
  page.evaluate((s) => window.scrollTo({ top: document.querySelector(s).getBoundingClientRect().top + scrollY, behavior: 'instant' }), selector);
const shadow = (page, name) => page.locator(`[data-model="${name}"] [data-k="shadow"]`).getAttribute('d');
const shown = (page) => page.locator('[data-model="approach"] [data-k^="top-"]').evaluateAll((all) => all.filter((p) => p.getAttribute('d')).length);

test.describe('layout', () => {
  for (const width of [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920]) {
    test(`no sideways overflow, clipped text or errors at ${width}px`, async ({ page }) => {
      const errors = collectErrors(page);
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/?flat');
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      const outside = await page.evaluate(() =>
        [...document.querySelectorAll('h1 span, h2, h3, p, a, li, dt, dd, button')].filter((e) => {
          const r = e.getBoundingClientRect();
          return r.width > 1 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.skip-link') && (r.left < -1 || r.right > innerWidth + 1);
        }).map((e) => e.textContent.trim().slice(0, 40)));
      expect(outside).toEqual([]);
      // the first sentence of the headline stays on one line
      const lines = await page.locator('h1 span').first().evaluate((e) => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)));
      expect(lines).toBe(1);
      expect(errors).toEqual([]);
    });
  }
  test('hero text never runs into the model', async ({ page }) => {
    for (const [width, height] of [[1024, 768], [1280, 720], [1366, 657], [1440, 900], [1920, 1080]]) {
      await page.setViewportSize({ width, height });
      await page.goto('/?flat');
      const gap = await page.evaluate(() => {
        const x = document.querySelector('[data-model="hero"] [data-k="stores-frame"]').getBoundingClientRect().left;
        const right = Math.max(...[...document.querySelectorAll('.hero__text h1 span, .hero__text p, .hero__actions a')].map((e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().right; }));
        return x - right;
      });
      expect(gap, `${width}x${height}`).toBeGreaterThan(8);
    }
  });
});

test.describe('content and links', () => {
  test.beforeEach(({ page }) => page.goto('/?flat'));

  test('no placeholders, one h1, no empty links, in-page links resolve', async ({ page }) => {
    expect(await page.locator('body').innerText()).not.toMatch(/coming soon|placeholder|lorem|TODO/i);
    expect(await page.locator('h1').count()).toBe(1);
    const bad = await page.evaluate(() => [...document.querySelectorAll('a')].filter((a) => {
      const h = a.getAttribute('href');
      return !h || (!a.textContent.trim() && !a.getAttribute('aria-label')) || (h.startsWith('#') && !document.querySelector(h));
    }).map((a) => a.outerHTML.slice(0, 80)));
    expect(bad).toEqual([]);
  });

  test('product links use the verified URLs and open safely', async ({ page }) => {
    for (const [name, href] of [[/^Visit ACEIIIT/, 'https://aceiiit.in'], [/^Open the mock portal/, 'https://mock.aceiiit.in'], [/^Visit Artora/, 'https://artorabyjune.vercel.app']]) {
      const link = page.getByRole('link', { name });
      await expect(link).toHaveAttribute('href', href);
      await expect(link).toHaveAttribute('rel', /noopener/);
    }
    await expect(page.locator('.hero__actions').getByRole('link', { name: 'Start a project' })).toHaveAttribute('href', '#contact');
    await expect(page.locator('.hero__actions').getByRole('link', { name: 'See our work' })).toHaveAttribute('href', '#products');
  });

  test('every product image loads', async ({ page }) => {
    const imgs = page.locator('.case img');
    await expect(imgs).toHaveCount(10);
    await imgs.evaluateAll((all) => all.forEach((i) => (i.loading = 'eager')));
    await expect.poll(() => imgs.evaluateAll((all) => all.filter((i) => !(i.complete && i.naturalWidth > 0)).length)).toBe(0);
  });

  test('sharing metadata is present', async ({ page }) => {
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /^https:\/\/.+og-image\.png$/);
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
    for (const path of ['favicon.svg', 'favicon-32.png', 'apple-touch-icon.png', 'og-image.png', 'site.webmanifest']) {
      expect((await page.request.get(path)).status(), path).toBe(200);
    }
  });

  test('the page stays light: under 200 KB of code, styles and fonts, no 3D engine, in the drawn version', async ({ page }) => {
    const sizes = await page.evaluate(() => performance.getEntriesByType('resource').concat(performance.getEntriesByType('navigation'))
      .filter((r) => !/\.(webp|svg|png)$/.test(r.name)).map((r) => [r.name, r.encodedBodySize]));
    expect(sizes.reduce((s, [, n]) => s + n, 0), JSON.stringify(sizes)).toBeLessThan(200_000);
  });
});

test.describe('product screens', () => {
  test('tabs switch by click and by keyboard', async ({ page }) => {
    await page.goto('/?flat');
    const viewer = page.locator('.case--aceiiit [data-viewer]');
    await expect(viewer.getByRole('tabpanel')).toHaveCount(1);
    await expect(viewer.locator('figure.is-open img')).toHaveAttribute('src', /aceiiit-practice/);
    await viewer.getByRole('tab', { name: /^Analyse/ }).click();
    await expect(viewer.locator('figure.is-open img')).toHaveAttribute('src', /aceiiit-analyse/);
    await page.keyboard.press('ArrowDown');
    await expect(viewer.getByRole('tab', { name: /^Learn/ })).toBeFocused();
    await expect(viewer.getByRole('tab', { name: /^Learn/ })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('End');
    await expect(viewer.locator('figure.is-open img')).toHaveAttribute('src', /aceiiit-interview/);
  });
  test('phones show the description of the open screen', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/?flat');
    const viewer = page.locator('.case--artora [data-viewer]');
    await viewer.getByRole('tab', { name: /^Gifts/ }).click();
    await expect(viewer.locator('.viewer__caption')).toBeVisible();
    await expect(viewer.locator('.viewer__caption')).toHaveText(/occasion and the date/);
  });
});

test.describe('the building site', () => {
  test('the crane moves smoothly, and sets both facets down', () => {
    let last = null;
    for (let t = 0; t < 130; t += 0.05) {
      const w = works(t);
      if (last) expect(Math.hypot(w.hook[0] - last.hook[0], w.hook[1] - last.hook[1], w.z - last.z), `t=${t.toFixed(2)}`).toBeLessThan(18);
      for (const i of Object.keys({ ...last?.moved, ...w.moved })) {
        const [a, b] = [last?.moved[i], w.moved[i]].map((m) => m || { dx: 0, dy: 0, z: 0 });
        if (last) expect(Math.hypot(a.dx - b.dx, a.dy - b.dy, a.z - b.z), `facet ${i} at t=${t.toFixed(2)}`).toBeLessThan(18);
      }
      last = w;
    }
    expect(works(32.2).moved).toEqual({});
  });

  // split so the parts run at the same time: every scene, the same 100 moments as before
  for (const [name, scene] of Object.entries({ hero: HERO, approach: APPROACH, contact: CONTACT })) for (const part of [0, 1]) {
    test(`no broken frame in the ${name} (${part + 1} of 2)`, () => {
      for (let i = part; i * 1.3 < 130; i += 2) {
        const t = i * 1.3;
        for (const [k, { d }] of Object.entries(compose(scene, { sun: [1.4, 0.6], heights: SOLIDS.map(() => 1), t }))) expect(d, `${k} at ${t}`).not.toMatch(/NaN|undefined|Infinity/);
      }
    });
  }
  test('the crew is at work in the hero', async ({ page }) => {
    await page.goto('/?flat');
    const limbs = () => page.locator('[data-model="hero"] [data-k="builders-limb"]').getAttribute('d');
    const a = await limbs();
    await expect.poll(limbs).not.toBe(a);
  });
});

test.describe('the model and the sun', () => {
  test('the pointer moves the hero sun', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/?flat');
    await page.mouse.move(700, 120);
    await page.waitForTimeout(900);
    const a = await shadow(page, 'hero');
    await page.mouse.move(1400, 850);
    await expect.poll(() => shadow(page, 'hero')).not.toBe(a);
  });
  test('scrolling raises the building from its plan', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/?flat');
    await scrollTo(page, '.approach__grid');
    await expect.poll(() => shown(page)).toBe(0);
    await scrollTo(page, '.stage:nth-child(3)');
    await expect.poll(() => shown(page)).toBe(12);
  });
  test('slab shadows follow the sun across the screen', async ({ page }) => {
    await page.goto('/?flat');
    const slab = page.locator('.case--aceiiit .slab');
    const sx = () => slab.evaluate((s) => parseFloat(getComputedStyle(s).getPropertyValue('--sx')));
    await page.evaluate(() => window.scrollTo({ top: document.querySelector('.slab').getBoundingClientRect().top + scrollY - innerHeight + 60, behavior: 'instant' }));
    await expect.poll(sx).toBeGreaterThan(0.8);
    await page.evaluate(() => window.scrollTo({ top: document.querySelector('.slab').getBoundingClientRect().bottom + scrollY - 60, behavior: 'instant' }));
    await expect.poll(sx).toBeLessThan(-0.8);
  });
  test('the menu scrolls to its section', async ({ page }) => {
    await page.goto('/?flat');
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Contact' }).click();
    await expect(page).toHaveURL(/#contact$/);
    await expect(page.locator('#contact-title')).toBeInViewport({ timeout: 5_000 });
  });
});

test('the email link is live and the address can be copied', async ({ browser }) => {
  const ctx = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage();
  await page.goto('/?flat');
  await expect(page.locator('.contact a[href="mailto:hello.karvon.studio@gmail.com"]')).toHaveText('hello.karvon.studio@gmail.com');
  await page.getByRole('button', { name: 'Copy address' }).click();
  await expect(page.locator('.copy')).toHaveText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('hello.karvon.studio@gmail.com');
  await ctx.close();
});

test('without JavaScript everything is there', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('/?flat');
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('[data-model="hero"] svg')).toBeVisible();
  await expect(page.locator('.case figure').nth(3)).toBeVisible();
  await expect(page.locator('.viewer__tabs').first()).toBeHidden();
  await ctx.close();
});

test('reduced motion: the picture holds still', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  const errors = collectErrors(page);
  await page.goto('/?flat');
  await page.waitForTimeout(400);
  const walkers = () => page.locator('[data-model="hero"] [data-k="builders-limb"]').getAttribute('d');
  const [a, s] = [await walkers(), await shadow(page, 'hero')];
  await page.mouse.move(300, 300);
  await page.waitForTimeout(500);
  expect(await walkers()).toBe(a);
  expect(await shadow(page, 'hero')).toBe(s);
  expect(errors).toEqual([]);
  await ctx.close();
});
