// Captures the submission screenshots and the guided demo video with Playwright.
// Run in CI: node scripts/capture.mjs (expects the static server on BASE_URL or localhost:4173).
import { chromium, devices } from '@playwright/test';
import { mkdir, readdir, rename } from 'node:fs/promises';

const ROOT = process.env.BASE_URL || 'http://localhost:4173/';
// Most shots and the guided demo use the fictional demo listings so they never change between releases.
const BASE = `${ROOT}?data=demo`;
const OUT = 'media';
await mkdir(`${OUT}/video`, { recursive: true });
const browser = await chromium.launch();
const pause = (page, ms) => page.waitForTimeout(ms);

async function shot(name, ctxOpts, setup) {
  const { url, ...opts } = ctxOpts;
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  await page.goto(url || BASE);
  await page.locator('#cards > li').first().waitFor();
  await setup(page);
  await page.evaluate(() => { window.scrollTo(0, 0); document.querySelector('#detail-pane').scrollTop = 0; document.querySelector('#toast').classList.remove('show'); });
  await pause(page, 400);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  await ctx.close();
}

const desktop = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };
await shot('screenshot-desktop', desktop, async (page) => {
  await page.locator('#cards [data-open="chs-backend-intern"]').click();
  await page.locator('#detail-pane [data-tab="schedule"]').click();
});
await shot('screenshot-compare', desktop, async (page) => {
  for (const id of ['lra-data-intern', 'chs-backend-intern', 'kae-test-intern', 'qsc-fin-analyst']) await page.locator(`#cards [data-compare="${id}"]`).click();
  await page.goto(`${BASE}#compare`);
  await page.locator('table.compare').waitFor();
});
await shot('screenshot-whatif', desktop, async (page) => {
  await page.locator('#cards [data-open="chs-backend-intern"]').click();
  await page.locator('#detail-pane [data-tab="whatif"]').click();
  await page.locator('#detail-pane [data-wk-toggle="Tue-afternoon"]').click();
  await page.locator('#detail-pane [data-wk-toggle="Thu-afternoon"]').click();
});
await shot('screenshot-insights', desktop, async (page) => {
  await page.goto(`${BASE}#insights`);
  await page.locator('.scatter').waitFor();
});
await shot('screenshot-dark', desktop, async (page) => {
  await page.locator('#theme-toggle').click();
  await page.locator('#cards [data-open="chs-backend-intern"]').click();
});
await shot('screenshot-tablet', { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 1, hasTouch: true }, async () => {});
await shot('screenshot-mobile', { ...devices['Pixel 7'] }, async (page) => {
  await page.locator('#cards [data-open="chs-backend-intern"]').click();
  await page.locator('#detail-dialog [data-tab="schedule"]').click();
});

// Real postings, when the release has them (the deploy job fetches them first).
{
  const probe = await browser.newContext();
  const p = await probe.newPage();
  await p.goto(`${ROOT}?data=live`);
  await p.locator('#cards > li').first().waitFor();
  const live = await p.locator('#proto-text').innerText();
  await probe.close();
  if (/Real postings/.test(live)) {
    await shot('screenshot-real', { ...desktop, url: `${ROOT}?data=live` }, async (page) => {
      await page.locator('#cards [data-open]').first().click();
    });
  }
}

// Guided demo video, 1280 by 720.
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: `${OUT}/video`, size: { width: 1280, height: 720 } } });
const page = await ctx.newPage();
await page.goto(BASE);
await page.locator('#cards > li').first().waitFor();
await pause(page, 1500);
await page.getByRole('button', { name: 'Guided demo' }).click();
for (let i = 0; i < 10; i++) {
  await pause(page, 600);
  if (i === 1 || i === 2 || i === 4 || i === 5) {
    // Let the viewer read the open tab, then scroll the detail pane a little.
    await pause(page, 1500);
    await page.locator('#detail-pane').evaluate((el) => el.scrollBy({ top: 260, behavior: 'smooth' }));
  }
  await pause(page, 3800);
  await page.locator('#tour-next').click();
}
await pause(page, 1500);
await ctx.close();
const [webm] = (await readdir(`${OUT}/video`)).filter((f) => f.endsWith('.webm'));
await rename(`${OUT}/video/${webm}`, `${OUT}/fitcheck-demo.webm`);
await browser.close();
console.log('captured', (await readdir(OUT)).join(', '));
