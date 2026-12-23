// The 3D building site. Needs a graphics chip; without one the page falls back to the drawn version and these tests are skipped.
import { test, expect } from '@playwright/test';

test.use({ launchOptions: { args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=gl-egl'] } });
test.describe.configure({ mode: 'serial', timeout: 60_000 });

async function open(browser, width, height, more = {}) {
  const page = await browser.newPage({ viewport: { width, height }, ...more });
  page.faults = [];
  page.on('pageerror', (e) => page.faults.push(e.message));
  page.on('console', (m) => m.type() === 'error' && page.faults.push(m.text()));
  await page.goto('http://127.0.0.1:4173/?probe');
  await page.waitForFunction(() => window.karvon || !document.documentElement.classList.contains('live'), null, { timeout: 30_000 });
  test.skip(!(await page.evaluate(() => Boolean(window.karvon))), 'no graphics chip');
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
  return page;
}
/** Scrolls to where the camera reaches `stop` and waits until it is there. */
async function to(page, stop) {
  await page.evaluate((s) => { const m = karvon.marks(); let i = 0; while (i < m.length - 2 && m[i + 1][1] <= s) i++; const [a, x] = m[i], [b, z] = m[i + 1]; scrollTo(0, a + (b - a) * Math.min(1, (s - x) / (z - x))); }, stop);
  await page.waitForFunction((s) => Math.abs(karvon.s - s) < 0.05, stop, { timeout: 20_000 });
}

test('it starts, draws and reports no faults on the whole way', async ({ browser }) => {
  const page = await open(browser, 1280, 720);
  await expect(page.locator('.world')).toHaveClass(/is-on/);
  await expect(page.locator('[data-model="hero"]')).toBeHidden();
  for (const s of [1, 3, 5, 7, 8, 10, 12, 14]) { await to(page, s); expect(await page.evaluate(() => karvon.world.renderer.info.render.triangles)).toBeGreaterThan(10_000); }
  expect(page.faults).toEqual([]);
  await page.close();
});

test('the K is taken apart, planned, and built again by scrolling', async ({ browser }) => {
  const page = await open(browser, 1280, 720), standing = () => page.evaluate(() => karvon.world.mark.pieces.filter((p) => p.mesh.visible && p.air === 0).length);
  await expect.poll(standing, { timeout: 8000 }).toBe(12);
  await to(page, 11); await expect.poll(standing).toBe(0);
  await to(page, 12.1); await expect.poll(standing).toBeGreaterThan(3);
  await to(page, 12.95); await expect.poll(standing).toBe(12);
  await page.close();
});

test('the heavy hammer shakes the picture and raises dust', async ({ browser }) => {
  const page = await open(browser, 1280, 720);
  await to(page, 1);
  await page.waitForFunction(() => karvon.world.shakeState.power > 0.05, null, { timeout: 15_000 });
  await page.close();
});

test('pause stops the site and play starts it again', async ({ browser }) => {
  const page = await open(browser, 1280, 720), slew = () => page.evaluate(() => karvon.world.crane.arm.rotation.y + karvon.world.digger.group.children[1].rotation.y + karvon.world.crane.hook.position.y);
  await page.waitForTimeout(3000);
  await page.getByRole('button', { name: 'Pause motion' }).click();
  await page.waitForTimeout(200);
  const a = await slew(); await page.waitForTimeout(900); expect(await slew()).toBe(a);
  await page.getByRole('button', { name: 'Play motion' }).click();
  await page.waitForTimeout(1600); expect(await slew()).not.toBe(a);
  await page.close();
});

for (const [w, h] of [[1024, 768], [1366, 768], [1920, 1080]]) {
  test(`product screens hang beside the words at ${w}`, async ({ browser }) => {
    const page = await open(browser, w, h);
    for (const [s, id] of [[5.4, 'aceiiit'], [8.4, 'artora']]) {
      await to(page, s); await page.waitForTimeout(700);
      const slab = page.locator(`#product-${id} .slab`); await expect(slab).toBeVisible();
      const r = await page.evaluate((id) => { const b = (q) => { const { left, right, width, top, bottom } = document.querySelector(`#product-${id} ${q}`).getBoundingClientRect(); return { left, right, width, top, bottom }; }; return { slab: b('.slab__face'), words: b('.case__built') }; }, id);
      expect(r.slab.width).toBeGreaterThan(w * 0.36);
      expect(r.slab.left).toBeGreaterThan(-2); expect(r.slab.right).toBeLessThan(w + 2);
      if (id === 'aceiiit') expect(r.words.right).toBeLessThan(r.slab.left - w * 0.02); else expect(r.words.left).toBeGreaterThan(r.slab.right + w * 0.02);
    }
    // the visitor's choice wins over the scroll
    await to(page, 5.2); await page.locator('#product-aceiiit-tab-2').click(); await page.mouse.wheel(0, 900); await page.waitForTimeout(500);
    await expect(page.locator('#product-aceiiit-tab-2')).toHaveAttribute('aria-selected', 'true');
    await page.close();
  });
}

test('nothing sticks out sideways, from phones to wide screens', async ({ browser }) => {
  const page = await open(browser, 390, 844);
  for (const w of [320, 390, 768, 1000, 1280, 1920]) {
    await page.setViewportSize({ width: w, height: 800 }); await page.waitForTimeout(250);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `at ${w}`).toBeLessThanOrEqual(0);
  }
  await page.close();
});

test('reduced motion keeps the drawn page', async ({ browser }) => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.goto('http://127.0.0.1:4173/');
  await expect(page.locator('html')).not.toHaveClass(/live/);
  await expect(page.locator('[data-model="hero"] svg')).toBeVisible();
  await page.close();
});

for (const [w, h] of [[1440, 810], [390, 844]]) test(`the menu lands on the words, not on the empty way before them, at ${w}`, async ({ browser }) => {
  const page = await open(browser, w, h);
  for (const id of ['approach', 'contact']) {
    await page.evaluate((id) => { location.hash = ''; location.hash = id; }, id); await page.waitForTimeout(400);
    const y = await page.evaluate((id) => document.querySelector(`#${id} h2`).getBoundingClientRect().top / innerHeight, id);
    expect(y, id).toBeGreaterThan(0.02); expect(y, id).toBeLessThan(0.7);
  }
  await page.close();
});

test('the footer stays in line and clear of the pause button', async ({ browser }) => {
  const page = await open(browser, 390, 844);
  for (const w of [320, 410, 760, 960, 961, 1100, 1440]) {
    await page.setViewportSize({ width: w, height: 800 }); await page.waitForTimeout(150);
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await page.waitForTimeout(150);
    const r = await page.evaluate(() => {
      const box = (e) => { const g = document.createRange(); g.selectNodeContents(e); const { left, right, top, bottom } = g.getBoundingClientRect(); return { left, right, top, bottom }; };
      const k = document.querySelector('[data-still]').getBoundingClientRect(), all = [...document.querySelectorAll('.footer .lockup, .footer__links a, .footer p')].map(box);
      return { covered: all.filter((q) => q.right > k.left && q.left < k.right && q.bottom > k.top && q.top < k.bottom).length, edges: [all[0], all[1], all.at(-1)].map((q) => q.left), rows: [all[0], all.at(-1)].map((q) => (q.top + q.bottom) / 2) };
    });
    expect(r.covered, `covered at ${w}`).toBe(0);
    if (w <= 960) expect(Math.max(...r.edges) - Math.min(...r.edges), `left edges at ${w}`).toBeLessThan(3);
    else expect(Math.abs(r.rows[0] - r.rows[1]), `one row at ${w}`).toBeLessThan(6);
  }
  await page.close();
});
