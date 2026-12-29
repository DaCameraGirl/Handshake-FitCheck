import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Every test starts with an empty localStorage (Playwright gives each test a fresh context).
const browserErrors = new WeakMap();
test.beforeEach(async ({ page }, info) => {
  const errors = [];
  browserErrors.set(info, errors);
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('requestfailed', (r) => errors.push(`request failed ${r.url()}`));
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  await page.goto('./');
  await expect(page.locator('#cards > li').first()).toBeVisible();
});
test.afterEach(async ({}, info) => {
  expect(browserErrors.get(info), 'browser console errors and failed requests').toEqual([]);
});

const card = (page, id) => page.locator(`#cards > li[data-id="${id}"]`);
const scoreOf = async (page, id) => Number((await card(page, id).locator('.ring').getAttribute('aria-label')).match(/Fit score (\d+)/)[1]);
const isMobile = (page) => page.viewportSize().width < 760;
const isNarrow = (page) => page.viewportSize().width < 1100;

async function noHorizontalOverflow(page, where) {
  const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  expect(o.sw, `horizontal overflow on ${where}`).toBeLessThanOrEqual(o.cw);
}
async function openFilters(page) {
  if (isMobile(page)) {
    const d = page.locator('#filters-details');
    if (!(await d.evaluate((el) => el.open))) await page.locator('#filters-details summary').click();
  }
}
async function openDetails(page, id) {
  await card(page, id).locator('[data-open]').click();
  const root = isNarrow(page) ? page.locator('#detail-dialog') : page.locator('#detail-pane');
  if (isNarrow(page)) await expect(root).toBeVisible();
  await expect(root.locator('.detail h2')).toBeVisible();
  return root;
}
async function closeDetails(page) {
  if (isNarrow(page)) {
    await page.keyboard.press('Escape');
    await expect(page.locator('#detail-dialog')).toBeHidden();
  }
}

test('shows the prototype notice, attribution and scored listings without overflow', async ({ page }) => {
  const banner = page.getByRole('region', { name: 'Prototype notice' });
  await expect(banner).toBeVisible();
  await expect(banner).toContainText('Prototype with made-up data.');
  await expect(banner).toContainText('independent feature concept');
  await expect(page.locator('footer')).toContainText('Angela Hudson Nelson');
  await expect(page.locator('footer')).toContainText('Founder & Creator, DaCameraGirl Studios');
  await expect(page.locator('#cards > li')).toHaveCount(15);
  await expect(page.locator('#result-count')).toContainText('Showing 15 of 15');
  await noHorizontalOverflow(page, 'discover');
  await openDetails(page, 'ccr-robotics-ra');
  await noHorizontalOverflow(page, 'details');
  await closeDetails(page);
  await page.getByRole('link', { name: 'My preferences' }).click();
  await expect(page.locator('#profile-heading')).toBeVisible();
  await noHorizontalOverflow(page, 'preferences');
  await page.locator('[data-open-how]').click();
  await expect(page.locator('#how-dialog')).toBeVisible();
  await noHorizontalOverflow(page, 'scoring dialog');
});

test('full student workflow: review, save, dismiss, edit preferences, and persist after reload', async ({ page }) => {
  // 1. Review the top match and its explanation.
  const first = page.locator('#cards > li').first();
  await expect(first).toHaveAttribute('data-id', 'lra-data-intern');
  const detail = await openDetails(page, 'lra-data-intern');
  await expect(detail.locator('.checks > li')).toHaveCount(7);
  await expect(detail).toContainText('7 of 7 checks fit');
  await expect(detail).toContainText('not a promise of an interview');

  // 2. Save it from the detail panel.
  await detail.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('[data-count="saved"]')).toHaveText('1');
  await closeDetails(page);
  await expect(card(page, 'lra-data-intern').locator('[data-save]')).toHaveAttribute('aria-pressed', 'true');

  // 3. Dismiss a poor fit, undo it, then dismiss it for good.
  await card(page, 'sbm-marketing').getByRole('button', { name: /^Dismiss/ }).click();
  await expect(card(page, 'sbm-marketing')).toHaveCount(0);
  await page.locator('#toast-undo').click();
  await expect(card(page, 'sbm-marketing')).toHaveCount(1);
  await card(page, 'sbm-marketing').getByRole('button', { name: /^Dismiss/ }).click();
  await expect(page.locator('[data-count="dismissed"]')).toHaveText('1');
  await expect(page.locator('#cards > li')).toHaveCount(14);

  // 4. Change preferences and watch scores recalculate.
  const before = await scoreOf(page, 'lfa-ml-intern');
  await page.getByRole('link', { name: 'My preferences' }).click();
  await page.getByLabel('Most hours I can work each week').fill('30');
  await expect(page.locator('#preview-stats')).toContainText('Scores updated');
  await page.getByRole('link', { name: /Discover/ }).first().click();
  await expect.poll(() => scoreOf(page, 'lfa-ml-intern')).toBeGreaterThan(before);

  // 5. Reload: saved, dismissed and preferences all persist.
  await page.reload();
  await expect(page.locator('[data-count="saved"]')).toHaveText('1');
  await expect(page.locator('[data-count="dismissed"]')).toHaveText('1');
  await expect(card(page, 'sbm-marketing')).toHaveCount(0);
  expect(await scoreOf(page, 'lfa-ml-intern')).toBeGreaterThan(before);
  await expect(page.locator('#profile-chips')).toContainText('Up to 30 hours a week');

  // 6. Saved tab shows the shortlist; Dismissed tab restores.
  await page.getByRole('link', { name: /^Saved/ }).click();
  await expect(page.locator('#list-heading')).toHaveText('Saved opportunities');
  await expect(page.locator('#cards > li')).toHaveCount(1);
  await card(page, 'lra-data-intern').getByRole('button', { name: /^Save/ }).click();
  await expect(page.locator('#empty')).toContainText('Nothing saved yet');
  await page.getByRole('link', { name: /^Dismissed/ }).click();
  await expect(page.locator('#cards > li')).toHaveCount(1);
  await card(page, 'sbm-marketing').getByRole('button', { name: /^Restore/ }).click();
  await expect(page.locator('#empty')).toContainText('Nothing dismissed');
  await page.getByRole('link', { name: /Discover/ }).first().click();
  await expect(page.locator('#cards > li')).toHaveCount(15);
});

test('eligibility conflicts cap the score and clear when the profile changes', async ({ page }) => {
  await expect(card(page, 'tcl-ds-fellow')).toContainText('Eligibility conflict');
  expect(await scoreOf(page, 'tcl-ds-fellow')).toBe(35);
  const d = await openDetails(page, 'tcl-ds-fellow');
  await expect(d).toContainText('You may not be eligible');
  await expect(d).toContainText('capped at 35');
  await closeDetails(page);

  await page.getByRole('link', { name: 'My preferences' }).click();
  await page.getByLabel('Degree you are earning').selectOption('Master');
  await page.getByLabel('Major').selectOption('Data Science');
  await page.getByRole('link', { name: 'See my matches' }).click();
  await expect.poll(() => scoreOf(page, 'tcl-ds-fellow')).toBe(100);
  await expect(card(page, 'tcl-ds-fellow')).not.toContainText('Eligibility conflict');
  // A Bachelor only role now conflicts instead.
  await expect(card(page, 'bps-swe-intern')).toContainText('Eligibility conflict');
});

test('missing employer information is flagged and never shown as confirmed', async ({ page }) => {
  await expect(card(page, 'mgp-lab-intern')).toContainText('5 details not listed');
  const d = await openDetails(page, 'mgp-lab-intern');
  await expect(d).toContainText('Missing employer information');
  const degree = d.locator('.checks > li', { hasText: 'Degree and major' });
  await expect(degree.locator('.chk-status')).toHaveText('Not listed');
  await expect(d.locator('.checks .chk-status', { hasText: 'Not listed' })).toHaveCount(5);
  await expect(d).toContainText('Employer listed 24% of the details');
  // Points shown per check add up exactly to the score (half points are not rounded).
  const pts = await d.locator('.chk-points').allTextContents();
  const total = pts.reduce((sum, t) => sum + Number(t.split(' ')[0]), 0);
  expect(total).toBe(38);
  await expect(degree.locator('.chk-points')).toHaveText('10 of 20 points');
  await closeDetails(page);
  await openFilters(page);
  await page.getByLabel('Only listings with complete details').check();
  await expect(card(page, 'mgp-lab-intern')).toHaveCount(0);
});

test('class schedule changes recalculate conflicts', async ({ page }) => {
  const d = await openDetails(page, 'sli-it-support');
  await expect(d.locator('.checks > li', { hasText: 'Class schedule' })).toContainText('2 of 3 shifts overlap');
  await closeDetails(page);
  await page.getByRole('link', { name: 'My preferences' }).click();
  await page.getByLabel('Class on Monday morning').uncheck();
  await page.getByLabel('Class on Wednesday morning').uncheck();
  await page.getByRole('link', { name: 'See my matches' }).click();
  const d2 = await openDetails(page, 'sli-it-support');
  await expect(d2.locator('.checks > li', { hasText: 'Class schedule' })).toContainText('avoid all of your classes');
});

test('search, filters and sorting work together', async ({ page }) => {
  await page.getByLabel('Search opportunities').fill('lanternfish');
  await expect(page.locator('#cards > li')).toHaveCount(1);
  await page.getByLabel('Search opportunities').fill('no such job anywhere');
  await expect(page.locator('#empty')).toContainText('No opportunities match');
  await page.locator('#empty').getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.locator('#cards > li')).toHaveCount(15);

  await openFilters(page);
  await page.locator('#f-types').getByLabel('Research').check();
  const n = await page.locator('#cards > li').count();
  expect(n).toBe(5);
  await page.locator('#f-modes').getByLabel('Remote').check();
  await expect(page.locator('#cards > li')).toHaveCount(2);
  await expect(page.locator('#filter-count')).toHaveText('2');
  await page.getByRole('button', { name: 'Clear filters' }).first().click();

  await page.getByLabel('Minimum fit score').selectOption('80');
  for (const id of await page.locator('#cards > li').evaluateAll((els) => els.map((e) => e.dataset.id))) {
    expect(await scoreOf(page, id)).toBeGreaterThanOrEqual(80);
  }
  await page.getByLabel('Minimum fit score').selectOption('0');
  await page.getByLabel('Hide eligibility conflicts').check();
  await expect(page.locator('#cards')).not.toContainText('Eligibility conflict');
  await page.getByLabel('Hide eligibility conflicts').uncheck();

  await page.getByLabel('Sort by').selectOption('deadline');
  const dates = await page.locator('#cards .meta li:last-child').allTextContents();
  const parsed = dates.map((t) => Date.parse(t.replace('Apply by ', '')));
  expect(parsed).toEqual([...parsed].sort((a, b) => a - b));
  await page.getByLabel('Sort by').selectOption('fit');
  const scores = [];
  for (const id of await page.locator('#cards > li').evaluateAll((els) => els.map((e) => e.dataset.id))) scores.push(await scoreOf(page, id));
  expect(scores).toEqual([...scores].sort((a, b) => b - a));
  await page.reload();
  await expect(page.getByLabel('Sort by')).toHaveValue('fit');
});

test('invalid numbers are rejected without breaking scores', async ({ page }) => {
  await page.getByRole('link', { name: 'My preferences' }).click();
  const pay = page.getByLabel('Minimum pay ($ per hour)');
  await pay.fill('-5');
  await expect(pay).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#p-pay-hint')).toContainText('Enter a number from 0 to 200');
  await pay.fill('25');
  await expect(pay).toHaveAttribute('aria-invalid', 'false');
  await page.getByRole('button', { name: 'Reset to sample student' }).click();
  await expect(pay).toHaveValue('20');
});

test('keyboard only: skip link, open details, close and return focus', async ({ page }) => {
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip-link')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
  // Tab until the first card title button has focus.
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    if (await page.evaluate(() => document.activeElement?.dataset?.open)) break;
  }
  const opened = await page.evaluate(() => document.activeElement.dataset.open);
  expect(opened).toBeTruthy();
  await page.keyboard.press('Enter');
  if (isNarrow(page)) {
    await expect(page.locator('#detail-dialog')).toBeVisible();
    await expect(page.locator('#dlg-detail-title')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('#detail-dialog')).toBeHidden();
    await expect(page.locator(`#cards [data-open="${opened}"]`)).toBeFocused();
  } else {
    await expect(page.locator('#pane-title')).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter'); // first control in the pane is Save
    await expect(page.locator('[data-count="saved"]')).toHaveText('1');
  }
  // Every interactive element has an accessible name.
  const unnamed = await page.evaluate(() => [...document.querySelectorAll('button, a[href], input, select')]
    .filter((el) => el.offsetParent !== null || el.closest('dialog[open]'))
    .filter((el) => {
      const label = el.getAttribute('aria-label') || el.textContent.trim() || (el.id && document.querySelector(`label[for="${el.id}"]`)) || el.closest('label') || el.getAttribute('aria-labelledby');
      return !label;
    }).map((el) => el.outerHTML.slice(0, 80)));
  expect(unnamed).toEqual([]);
});

test('no serious accessibility violations on each screen', async ({ page }) => {
  const scan = async (where) => {
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    const bad = r.violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => `${where}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
    expect(bad).toEqual([]);
  };
  await scan('discover');
  await openDetails(page, 'hlh-ux-intern');
  await scan('details');
  await closeDetails(page);
  await page.getByRole('link', { name: 'My preferences' }).click();
  await scan('preferences');
});

test('every link on the page resolves', async ({ page, request }) => {
  const hrefs = await page.locator('a[href]').evaluateAll((els) => [...new Set(els.map((a) => a.getAttribute('href')))]);
  for (const h of hrefs) {
    if (h.startsWith('#')) {
      await page.goto(`./${h}`);
      await expect(page.locator('main')).toBeVisible();
    } else if (/^https?:/.test(h)) {
      if (process.env.CHECK_EXTERNAL) {
        const res = await request.get(h);
        expect(res.status(), h).toBeLessThan(400);
      }
    } else {
      const res = await request.get(h);
      expect(res.status(), h).toBe(200);
    }
  }
});

test('listings past firm weekly availability show a schedule conflict and are never Strong fit', async ({ page }) => {
  // Brightpine asks 20 to 25 hours a week. The sample student's firm limit is 20.
  const bps = card(page, 'bps-swe-intern');
  await expect(bps).toContainText('Schedule conflict: weekly hours');
  await expect(bps.locator('.card-band')).toHaveText('Good fit');
  expect(await scoreOf(page, 'bps-swe-intern')).toBe(79);
  const d = await openDetails(page, 'bps-swe-intern');
  const callout = d.getByRole('region', { name: 'Schedule conflict' });
  await expect(callout).toBeVisible();
  await expect(callout).toContainText('cannot be a Strong fit');
  await expect(callout).toContainText('capped at 79 (it would be 95 otherwise)');
  await expect(d.locator('.checks > li', { hasText: 'Weekly hours' }).locator('.chk-status')).toHaveText('Can go past your limit');
  await closeDetails(page);
  // No card that shows a schedule conflict is labelled Strong fit.
  const flagged = page.locator('#cards > li', { hasText: 'Schedule conflict' });
  expect(await flagged.count()).toBeGreaterThan(0);
  await expect(flagged.locator('.card-band', { hasText: 'Strong fit' })).toHaveCount(0);
  // Strong fit only filter leaves out every schedule conflict.
  await openFilters(page);
  await page.getByLabel('Minimum fit score').selectOption('80');
  await expect(page.locator('#cards')).not.toContainText('Schedule conflict');
  await page.getByLabel('Minimum fit score').selectOption('0');

  // Raising the firm limit clears the conflict and the score recalculates.
  await page.getByRole('link', { name: 'My preferences' }).click();
  await page.getByLabel('Most hours I can work each week').fill('25');
  await page.getByRole('link', { name: 'See my matches' }).click();
  await expect(card(page, 'bps-swe-intern')).not.toContainText('Schedule conflict');
  await expect(card(page, 'bps-swe-intern').locator('.card-band')).toHaveText('Strong fit');
  expect(await scoreOf(page, 'bps-swe-intern')).toBe(100);
});

test('a class that overlaps one shift is a schedule conflict, while a location mismatch is not', async ({ page }) => {
  expect(await scoreOf(page, 'lra-data-intern')).toBe(100);
  // Kestrel only misses the flexible location preference, so it stays Strong fit with no schedule warning.
  await expect(card(page, 'kae-test-intern').locator('.card-band')).toHaveText('Strong fit');
  await expect(card(page, 'kae-test-intern')).not.toContainText('Schedule conflict');
  await page.getByRole('link', { name: 'My preferences' }).click();
  await page.getByLabel('Class on Tuesday morning').check();
  await page.getByRole('link', { name: 'See my matches' }).click();
  await expect(card(page, 'lra-data-intern')).toContainText('Schedule conflict: class schedule');
  expect(await scoreOf(page, 'lra-data-intern')).toBe(79);
  const d = await openDetails(page, 'lra-data-intern');
  await expect(d.locator('.checks > li', { hasText: 'Class schedule' }).locator('.chk-status')).toHaveText('Schedule conflict');
  await expect(d.getByRole('region', { name: 'Schedule conflict' })).toContainText('1 of 2 shifts overlap');
});
