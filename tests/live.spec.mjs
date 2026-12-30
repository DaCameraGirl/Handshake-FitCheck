import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';

// Real posting mode. Most tests serve tests/fixtures/live-sample.js in place of src/live.js, so they
// behave the same before and after the deploy job fetches real postings. The "@real" test reads the
// real file and runs only when REAL_DATA is set (after a fetch, or against the published site).
const FIXTURE = readFileSync(new URL('./fixtures/live-sample.js', import.meta.url), 'utf8');
const useFixture = (page) => page.route('**/src/live.js*', (route) => route.fulfill({ contentType: 'text/javascript', body: FIXTURE }));

const errorsFor = new WeakMap();
test.beforeEach(async ({ page }, info) => {
  const errors = [];
  errorsFor.set(info, errors);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
});
test.afterEach(async ({}, info) => {
  expect(errorsFor.get(info), 'browser console errors').toEqual([]);
});

async function openLive(page, hash = '#discover') {
  await useFixture(page);
  await page.goto(`./?data=live${hash}`);
  await expect(page.locator('#cards > li').first()).toBeVisible();
}
const narrow = (page) => page.viewportSize().width < 1100;
async function openFirst(page) {
  await page.locator('#cards [data-open]').first().click();
  return narrow(page) ? page.locator('#detail-dialog') : page.locator('#detail-pane');
}

test('real posting mode says where listings come from and when they were verified', async ({ page }) => {
  await openLive(page);
  await expect(page.locator('#proto-text')).toContainText('Real postings, sample students');
  await expect(page.locator('#proto-text')).toContainText('not affiliated with or endorsed by Handshake');
  await expect(page.locator('#statusbar')).toContainText('4 real postings from 3 employer job boards');
  await expect(page.locator('#statusbar')).toContainText('Last verified');
  await expect(page.locator('#cards > li')).toHaveCount(4);
});

test('every real posting links straight to its own application page in a new tab', async ({ page }) => {
  await openLive(page);
  const links = page.locator('#cards a.apply-link');
  await expect(links).toHaveCount(4);
  for (const a of await links.all()) {
    await expect(a).toHaveAttribute('href', /^https:\/\/example\.com\/(jobs\/\d|fellowship)$/);
    await expect(a).toHaveAttribute('target', '_blank');
    await expect(a).toHaveAttribute('rel', /noopener/);
    await expect(a).toHaveAccessibleName(/^Apply on .+ site for .+, opens in a new tab$/);
  }
});

test('details the posting leaves out read Not listed, never a guess', async ({ page }) => {
  await openLive(page);
  const row = page.locator('#cards > li[data-id="gh-sample-1"]');
  await expect(row.locator('.m-due')).toHaveText('Deadline not listed');
  await expect(row.locator('.m-hours')).toHaveText('Not listed');
  await expect(row.locator('.m-place')).toHaveText('San Francisco, CA, work mode not listed');
  await row.locator('[data-open]').click();
  const d = narrow(page) ? page.locator('#detail-dialog') : page.locator('#detail-pane');
  await expect(d.locator('.source-line')).toContainText('Source: Sample Co careers on Greenhouse. Last verified');
  await expect(d.locator('.source-line a.apply-link')).toHaveAttribute('href', 'https://example.com/jobs/1');
  const facts = d.locator('dl.facts');
  for (const k of ['Hours', 'Schedule', 'Starts', 'Apply by', 'Visa sponsorship']) {
    await expect(facts.locator('div', { has: page.locator('dt', { hasText: new RegExp(`^${k}$`) }) }).locator('dd')).toHaveText('Not listed');
  }
  await expect(facts).toContainText('The posting says: "graduating between December 2027 and June 2028"');
  // Missing information is reported as missing, separate from conflicts.
  await expect(d).toContainText('Missing employer information');
  await expect(d).not.toContainText('Recruiter:');
});

test('the Handshake AI Fellowship shows what its public pages state and nothing more', async ({ page }) => {
  await openLive(page);
  const row = page.locator('#cards > li[data-id="hai-fellowship"]');
  await expect(row.locator('.card-emp')).toContainText('Contract work');
  await expect(row.locator('.m-place')).toHaveText('Remote');
  await expect(row.locator('.m-pay')).toHaveText('Up to $125 an hour, varies');
  await expect(row.locator('.m-due')).toHaveText('Deadline not listed');
  await row.locator('[data-open]').click();
  const d = narrow(page) ? page.locator('#detail-dialog') : page.locator('#detail-pane');
  const facts = d.locator('dl.facts');
  await expect(facts).toContainText('from up to $17 an hour to up to $125 an hour');
  await expect(facts).toContainText('STEM OPT is not supported');
  await expect(d.locator('.checks')).toContainText('The program page lists pay by project');
  await expect(d.locator('.checks')).toContainText('Class schedule');
});

test('a good score with missing details explains itself and lists what to ask', async ({ page }) => {
  await openLive(page);
  await page.locator('#cards > li[data-id="gh-sample-1"] [data-open]').click();
  const d = narrow(page) ? page.locator('#detail-dialog') : page.locator('#detail-pane');
  await expect(d.locator('.completeness-label')).toHaveText('Information completeness, separate from the fit score');
  await expect(d).toContainText(/Why a (strong|good) fit can still need questions/);
  await expect(d).toContainText('A missing detail is never counted as a conflict');
  await expect(d.locator('.missing-qs li').first()).toBeVisible();
  await d.getByRole('button', { name: 'Draft these questions' }).click();
  await expect(d.getByRole('tab', { name: /Questions/ })).toHaveAttribute('aria-selected', 'true');
});

test('a role posted in several places is listed once, with links to the other locations', async ({ page }) => {
  await openLive(page);
  await page.locator('#cards > li[data-id="gh-sample-1"] [data-open]').click();
  const d = narrow(page) ? page.locator('#detail-dialog') : page.locator('#detail-pane');
  const also = d.locator('.also-at a');
  await expect(also).toHaveCount(1);
  await expect(also).toHaveAttribute('href', 'https://example.com/jobs/1b');
  await expect(also).toHaveAttribute('target', '_blank');
});

test('a posting from a board that was down at the last check says so and keeps its own verified time', async ({ page }) => {
  await openLive(page);
  await page.locator('#cards > li[data-id="gh-sample-3"] [data-open]').click();
  const d = narrow(page) ? page.locator('#detail-dialog') : page.locator('#detail-pane');
  await expect(d.locator('.source-line')).toContainText('could not be reached at the latest check, so this is the last verified version');
  await expect(d.locator('.source-line')).toContainText('Last verified Dec 29, 2026');
});

test('changing a preference rescores real postings and updates the conflict counts at once', async ({ page }) => {
  await openLive(page);
  const before = await page.locator('#cards > li[data-id="gh-sample-1"] .ring').getAttribute('aria-label');
  await page.goto('./?data=live#profile');
  await page.locator('#p-pay').fill('70');
  await page.locator('#p-pay').dispatchEvent('change');
  await page.goto('./?data=live#discover');
  await expect(page.locator('#cards > li[data-id="gh-sample-1"] .ring')).not.toHaveAttribute('aria-label', before);
  await expect(page.getByText('$70+ an hour').first()).toBeVisible();
});

test('a stated sponsorship limit is a confirmed conflict, while silence is only a question', async ({ page }) => {
  await openLive(page);
  await page.getByRole('combobox', { name: 'Sample student' }).selectOption('international');
  const capped = page.locator('#cards > li[data-id="lv-sample-2"]');
  await expect(capped.locator('.ring')).toHaveAttribute('aria-label', /Fit score (\d|[12]\d|3[0-5]) out of 100/);
  const silent = page.locator('#cards > li[data-id="gh-sample-1"]');
  await expect(silent.locator('.ring')).not.toHaveAttribute('aria-label', /Low fit/);
});

test('a tracked posting that closes stays named in the tracker until removed', async ({ page }) => {
  await useFixture(page);
  await page.goto('./?data=live#discover');
  await page.evaluate(() => localStorage.setItem('fitcheck:live:v1', JSON.stringify({
    tracker: { 'gh-sample-1': 'saved', 'gh-closed-9': 'applied' },
    snap: { 'gh-closed-9': { title: 'Robotics Intern', employer: 'Closed Co' } },
    compare: ['gh-closed-9'],
  })));
  await page.goto('./?data=live#tracker');
  await page.reload();
  const closed = page.locator('.closed-list');
  await expect(closed).toContainText('No longer posted');
  await expect(closed).toContainText('Robotics Intern at Closed Co. Was in Applied.');
  await expect(page.locator('#stage-saved')).toContainText('Software Engineering Intern');
  await expect(page.locator('[data-count="compare"]')).toHaveText('0');
  await closed.getByRole('button', { name: 'Remove Robotics Intern from your tracker' }).click();
  await expect(page.locator('.closed-list')).toHaveCount(0);
  await expect(page.locator('[data-count="tracker"]')).toHaveText('1');
});

test('a saved posting that merged into the same role elsewhere stays saved', async ({ page }) => {
  await useFixture(page);
  await page.goto('./?data=live#discover');
  await page.evaluate(() => localStorage.setItem('fitcheck:live:v1', JSON.stringify({ tracker: { 'gh-sample-1b': 'researching' } })));
  await page.goto('./?data=live#tracker');
  await page.reload();
  await expect(page.locator('#stage-researching')).toContainText('Software Engineering Intern, Summer 2027');
  await expect(page.locator('.closed-list')).toHaveCount(0);
});

test('switching between real postings and demo listings keeps each one separate', async ({ page }) => {
  await openLive(page);
  await page.locator('#cards [data-save]').first().click();
  await page.locator('#data-toggle').evaluate((b) => b.click());
  await expect(page.locator('#proto-text')).toContainText('Prototype with made-up data');
  await expect(page.locator('#cards > li')).toHaveCount(21);
  await expect(page.locator('[data-count="tracker"]')).toHaveText('0');
  await page.locator('#data-toggle').evaluate((b) => b.click());
  await expect(page.locator('#cards > li')).toHaveCount(4);
  await expect(page.locator('[data-count="tracker"]')).toHaveText('1');
});

test('the guided demo runs on the demo listings and returns to real postings', async ({ page }) => {
  await openLive(page);
  await page.locator('#start-tour').evaluate((b) => b.click());
  await expect(page.locator('#tour')).toBeVisible();
  await expect(page.locator('#tour-step')).toHaveText('Step 1 of 10');
  await expect(page.locator('#proto-text')).toContainText('Prototype with made-up data');
  await page.locator('#tour-exit').click();
  await expect(page.locator('#proto-text')).toContainText('Real postings, sample students');
});

test('real posting mode passes the accessibility scan', async ({ page }) => {
  await openLive(page);
  await openFirst(page);
  const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(res.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
});

test('@real the published postings are real, current and link to live application pages', async ({ page, request }) => {
  test.skip(!process.env.REAL_DATA, 'runs after real postings are fetched');
  await page.goto('./?data=live#discover');
  await expect(page.locator('#proto-text')).toContainText('Real postings, sample students');
  const rows = page.locator('#cards > li');
  await expect(rows.first()).toBeVisible();
  expect(await rows.count()).toBeGreaterThanOrEqual(12);
  const hrefs = await page.locator('#cards a.apply-link').evaluateAll((els) => els.map((a) => a.href));
  expect(hrefs.length).toBe(await rows.count());
  for (const h of hrefs) expect(h).toMatch(/^https:\/\//);
  if (process.env.CHECK_EXTERNAL && test.info().project.name === 'desktop') {
    // Dead links come back 404 or 410. Some career sites turn automated readers away with 403 or 429, which is not a closed posting.
    for (const h of hrefs.slice(0, 8)) {
      const res = await request.get(h, { maxRedirects: 5, failOnStatusCode: false });
      expect([404, 410], `${h} returned ${res.status()}`).not.toContain(res.status());
    }
  }
});
