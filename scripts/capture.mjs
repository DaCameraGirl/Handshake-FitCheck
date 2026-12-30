// Captures the submission screenshots and the guided demo video with Playwright.
// Run in CI: node scripts/capture.mjs (expects the static server on BASE_URL or localhost:4173).
import { chromium, devices } from '@playwright/test';
import { mkdir, readdir, rename } from 'node:fs/promises';

const ROOT = process.env.BASE_URL || 'http://localhost:4173/';
// Most shots and the guided demo use the fictional demo listings so they never change between releases.
const BASE = `${ROOT}?data=demo`;
const OUT = 'media';
await mkdir(`${OUT}/video`, { recursive: true });
await mkdir(`${OUT}/walk`, { recursive: true });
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
let hasLive = false;
{
  const probe = await browser.newContext();
  const p = await probe.newPage();
  await p.goto(`${ROOT}?data=live`);
  await p.locator('#cards > li').first().waitFor();
  hasLive = /Real postings/.test(await p.locator('#proto-text').innerText());
  await probe.close();
}
if (hasLive) {
  const LIVE = `${ROOT}?data=live`;
  const firstIds = async (page, n) => page.locator('#cards > li').evaluateAll((els, k) => els.slice(0, k).map((e) => e.dataset.id), n);
  await shot('screenshot-real', { ...desktop, url: LIVE }, async (page) => {
    await page.locator('#cards [data-open]').first().click();
  });
  await shot('screenshot-real-compare', { ...desktop, url: LIVE }, async (page) => {
    for (const id of await firstIds(page, 3)) await page.locator(`#cards [data-compare="${id}"]`).click();
    await page.goto(`${LIVE}#compare`);
    await page.locator('#view-compare table, #view-compare .compare').first().waitFor();
  });
  await shot('screenshot-real-tracker', { ...desktop, url: LIVE }, async (page) => {
    for (const id of await firstIds(page, 3)) await page.locator(`#cards [data-save="${id}"]`).click();
    await page.goto(`${LIVE}#tracker`);
    await page.locator('#tracker-board .column').first().waitFor();
  });

  // Walkthrough on real postings, 1280 by 720, with on screen captions.
  const wctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: `${OUT}/walk`, size: { width: 1280, height: 720 } } });
  const w = await wctx.newPage();
  const say = async (text, ms = 3600) => {
    await w.evaluate((t) => {
      let el = document.getElementById('rec-caption');
      if (!el) {
        el = document.createElement('div');
        el.id = 'rec-caption';
        el.setAttribute('aria-hidden', 'true');
        el.style.cssText = 'position:fixed;left:50%;bottom:22px;transform:translateX(-50%);max-width:900px;z-index:9999;background:#0d1117;color:#fff;font:600 19px/1.4 system-ui,sans-serif;padding:12px 18px;border-radius:8px;border:2px solid #d4f65a;box-shadow:0 6px 24px rgba(0,0,0,.35);text-align:center';
        document.body.appendChild(el);
      }
      el.textContent = t;
    }, text);
    await pause(w, ms);
  };
  await w.goto(`${LIVE}#discover`);
  await w.locator('#cards > li').first().waitFor();
  await say('Real, open postings from employers\' own job boards, scored for Jordan, a fictional sample student.', 4200);
  await w.locator('#cards [data-open]').first().click();
  await say('Every point is explained. The fit score and information completeness are shown separately.', 4200);
  await w.locator('#detail-pane').evaluate((el) => el.scrollBy({ top: 420, behavior: 'smooth' }));
  await say('Details the employer left out are questions to ask, never conflicts.', 4200);
  await w.locator('#detail-pane').evaluate((el) => { el.scrollTop = 0; });
  await w.locator('#detail-pane [data-tab="eligibility"]').click();
  await say('Eligibility keeps hard limits, like the graduation window the posting states, apart from preferences.', 4200);
  const before = await w.locator('#hero-stats').innerText();
  await w.goto(`${LIVE}#profile`);
  await w.locator('#p-modes').scrollIntoViewIfNeeded();
  await say('Change a preference. Jordan now accepts on site roles and would relocate.', 2600);
  await w.locator('#p-modes label', { hasText: 'On site' }).click();
  await w.locator('#p-relocate').check();
  await pause(w, 900);
  await w.goto(`${LIVE}#discover`);
  await w.locator('#cards > li').first().waitFor();
  const after = await w.locator('#hero-stats').innerText();
  await say(before === after ? 'Every score is recalculated at once.' : 'Every score and conflict count is recalculated at once.', 4000);
  const ids = await firstIds(w, 3);
  for (const id of ids) { await w.locator(`#cards [data-compare="${id}"]`).click(); await pause(w, 400); }
  await w.goto(`${LIVE}#compare`);
  await say('Compare up to four postings side by side, with pay normalized to an hourly figure.', 4200);
  await w.goto(`${LIVE}#discover`);
  for (const id of ids.slice(0, 2)) { await w.locator(`#cards [data-save="${id}"]`).click(); await pause(w, 400); }
  await w.goto(`${LIVE}#tracker`);
  await say('Saved postings move through a tracker, from Saved to Interview.', 3800);
  await w.goto(`${LIVE}#discover`);
  await w.locator('#cards [data-open]').first().click();
  const apply = w.locator('#detail-pane a.apply-link');
  await apply.scrollIntoViewIfNeeded();
  await apply.hover();
  const href = await apply.getAttribute('href');
  await say('Apply opens the employer\'s own application page.', 3000);
  await w.goto(href);
  await pause(w, 4500);
  await wctx.close();
  const [walk] = (await readdir(`${OUT}/walk`)).filter((f) => f.endsWith('.webm'));
  await rename(`${OUT}/walk/${walk}`, `${OUT}/fitcheck-walkthrough.webm`);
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
