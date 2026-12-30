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
  await page.goto('./?data=demo');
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
  await expect(page.locator('#cards > li')).toHaveCount(21);
  await expect(page.locator('#result-count')).toContainText('Showing 21 of 21');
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
  await expect(detail.locator('.checks > li')).toHaveCount(8); // seven scored checks plus the authorization gate
  await expect(detail).toContainText('7 of 7 checks fit');
  await expect(detail).toContainText('not a promise of an interview');

  // 2. Save it from the detail panel.
  await detail.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('[data-count="tracker"]')).toHaveText('1');
  await closeDetails(page);
  await expect(card(page, 'lra-data-intern').locator('[data-save]')).toHaveAttribute('aria-pressed', 'true');

  // 3. Dismiss a poor fit, undo it, then dismiss it for good.
  await card(page, 'sbm-marketing').getByRole('button', { name: /^Dismiss/ }).click();
  await expect(card(page, 'sbm-marketing')).toHaveCount(0);
  await page.locator('#toast-undo').click();
  await expect(card(page, 'sbm-marketing')).toHaveCount(1);
  await card(page, 'sbm-marketing').getByRole('button', { name: /^Dismiss/ }).click();
  await expect(page.locator('[data-count="dismissed"]')).toHaveText('1');
  await expect(page.locator('#cards > li')).toHaveCount(20);

  // 4. Change preferences and watch scores recalculate.
  const before = await scoreOf(page, 'lfa-ml-intern');
  await page.getByRole('link', { name: 'My preferences' }).click();
  await page.getByLabel('Most hours I can work each week').fill('30');
  await expect(page.locator('#preview-stats')).toContainText('Scores updated');
  await page.getByRole('link', { name: /Discover/ }).first().click();
  await expect.poll(() => scoreOf(page, 'lfa-ml-intern')).toBeGreaterThan(before);

  // 5. Reload: saved, dismissed and preferences all persist.
  await page.reload();
  await expect(page.locator('[data-count="tracker"]')).toHaveText('1');
  await expect(page.locator('[data-count="dismissed"]')).toHaveText('1');
  await expect(card(page, 'sbm-marketing')).toHaveCount(0);
  expect(await scoreOf(page, 'lfa-ml-intern')).toBeGreaterThan(before);
  await expect(page.locator('#profile-chips')).toContainText('Up to 30 hours a week');

  // 6. Tracker shows the saved listing; removing it empties the tracker. Dismissed tab restores.
  await page.getByRole('link', { name: /^Tracker/ }).click();
  await expect(page.locator('#tracker-heading')).toBeFocused();
  await expect(page.locator('#stage-saved')).toContainText('1');
  await page.getByLabel('Stage for Data Analyst Intern').selectOption('');
  await expect(page.locator('#tracker-board')).toContainText('Nothing tracked yet');
  await page.getByRole('link', { name: /^Dismissed/ }).click();
  await expect(page.locator('#cards > li')).toHaveCount(1);
  await card(page, 'sbm-marketing').getByRole('button', { name: /^Restore/ }).click();
  await expect(page.locator('#empty')).toContainText('Nothing dismissed');
  await page.getByRole('link', { name: /Discover/ }).first().click();
  await expect(page.locator('#cards > li')).toHaveCount(21);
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
  await page.getByLabel('Major', { exact: true }).selectOption('Data Science');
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
  const total = pts.filter((t) => !t.startsWith('Gate')).reduce((sum, t) => sum + Number(t.split(' ')[0]), 0);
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
  // The two overlaps are gone. The Thursday shift still ends 20 minutes before a class across town, a travel conflict.
  const sched = d2.locator('.checks > li', { hasText: 'Class schedule' });
  await expect(sched).not.toContainText('overlap');
  await expect(sched).toContainText('On Thursday this shift ends at 12 PM when your class starts, about 20 minutes away');
});

test('search, filters and sorting work together', async ({ page }) => {
  await page.getByLabel('Search opportunities').fill('lanternfish');
  await expect(page.locator('#cards > li')).toHaveCount(1);
  await page.getByLabel('Search opportunities').fill('no such job anywhere');
  await expect(page.locator('#empty')).toContainText('No opportunities match');
  await page.locator('#empty').getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.locator('#cards > li')).toHaveCount(21);

  await openFilters(page);
  await page.locator('#f-types').getByLabel('Research').check();
  const n = await page.locator('#cards > li').count();
  expect(n).toBe(6);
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
    await page.keyboard.press('Tab'); // the selected tab is the next stop
    await expect(page.locator('#detail-pane [data-tab="overview"]')).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#detail-pane [data-tab="schedule"]')).toBeFocused();
    await expect(page.locator('#detail-pane [data-tab="schedule"]')).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('End');
    await expect(page.locator('#detail-pane [data-tab="whatif"]')).toHaveAttribute('aria-selected', 'true');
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
      await page.goto(`./?data=demo${h}`);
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

/* ---------------- Version 2: decision intelligence ---------------- */

const tab = (root, id) => root.locator(`[role="tab"][data-tab="${id}"]`);
const panel = (root) => root.locator('[role="tabpanel"]');
async function showTab(root, id) {
  await tab(root, id).click();
  await expect(tab(root, id)).toHaveAttribute('aria-selected', 'true');
  return panel(root);
}

test('schedule grid shows class overlaps and the travel legend', async ({ page }) => {
  const d = await openDetails(page, 'chs-backend-intern');
  await expect(d.locator('.tab-dot')).toHaveCount(1);
  const p = await showTab(d, 'schedule');
  await expect(p.locator('.week')).toBeVisible();
  await expect(p.locator('.week .wk-overlap')).toHaveCount(2);
  await expect(p.getByRole('img', { name: /Tuesday afternoon.*Conflict: the shift overlaps/ })).toBeVisible();
  await expect(p.locator('.wk-legend')).toContainText('Travel conflict');
  await noHorizontalOverflow(page, 'schedule tab');
  await closeDetails(page);
  const t = await openDetails(page, 'ccu-biz-analyst');
  const tp = await showTab(t, 'schedule');
  await expect(tp.locator('.week .wk-travel')).toHaveCount(1);
  await expect(tp).toContainText('about 20 minutes away');
});

test('eligibility analysis separates hard limits, preferences, posting evidence and unknowns', async ({ page }) => {
  const d = await openDetails(page, 'qsc-fin-analyst');
  const p = await showTab(d, 'eligibility');
  for (const h of ['Hard constraints', 'Flexible preferences', 'What the posting confirms', 'Unknown, not assumed']) await expect(p.getByRole('heading', { name: h })).toBeVisible();
  await expect(p.locator('section', { hasText: 'Hard constraints' }).locator('.ea-row')).toHaveCount(5);
  await expect(p.locator('section', { hasText: 'Flexible preferences' }).locator('.ea-row')).toHaveCount(3);
  await expect(p).toContainText('Eligibility conflict');
  await closeDetails(page);
  const m = await openDetails(page, 'mgp-lab-intern');
  const mp = await showTab(m, 'eligibility');
  await expect(mp.locator('section', { hasText: 'Unknown, not assumed' }).locator('.ea-row')).toHaveCount(5);
});

test('pay is normalized only where the posting gives a figure', async ({ page }) => {
  const d = await openDetails(page, 'qsc-fin-analyst');
  const p = await showTab(d, 'pay');
  await expect(p.locator('.pay-table')).toContainText('$34.62 to $38.46');
  await expect(p.locator('.pay-table')).toContainText('$72,000 to $80,000');
  await expect(p).toContainText('2,080 hours a year');
  await closeDetails(page);
  const m = await openDetails(page, 'mgp-lab-intern');
  const mp = await showTab(m, 'pay');
  await expect(mp).toContainText('does not list pay');
  await expect(mp.locator('.pay-table')).toHaveCount(0);
});

test('recruiter questions come from real gaps and copy as a message draft', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const full = await openDetails(page, 'kae-test-intern');
  await expect(await showTab(full, 'questions')).toContainText('nothing missing to ask about');
  await closeDetails(page);
  const d = await openDetails(page, 'hlh-ux-intern');
  const p = await showTab(d, 'questions');
  const boxes = p.locator('[data-question]');
  expect(await boxes.count()).toBeGreaterThan(0);
  await boxes.first().uncheck();
  await p.getByRole('button', { name: 'Copy selected questions' }).click();
  await expect(page.locator('#toast')).toContainText('copied as a message draft');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain('Before I apply, could you help with a few questions?');
  expect(text).toContain('Jordan Rivera');
  const first = (await p.locator('[data-question] + span strong').first().textContent()).trim();
  expect(text).not.toContain(first);
});

test('readiness report gives next steps and moves the tracker stage', async ({ page }) => {
  const d = await openDetails(page, 'chs-backend-intern');
  const p = await showTab(d, 'readiness');
  await expect(p.locator('.badge')).toHaveText('Resolve conflict');
  await expect(p.locator('.ready-steps li').first()).toContainText('Blocker');
  await p.getByLabel('Tracker stage').selectOption('researching');
  await expect(page.locator('[data-count="tracker"]')).toHaveText('1');
  await closeDetails(page);
  await page.getByRole('link', { name: /^Tracker/ }).click();
  await expect(page.locator('#stage-researching')).toContainText('Backend Developer Intern');
  await page.getByLabel('Stage for Backend Developer Intern').selectOption('interview');
  await expect(page.locator('#stage-interview')).toContainText('Backend Developer Intern');
  await noHorizontalOverflow(page, 'tracker');
  await page.reload();
  await expect(page.locator('#stage-interview')).toContainText('Backend Developer Intern');
});

test('what if simulates changes instantly and saves nothing until Apply', async ({ page }) => {
  const d = await openDetails(page, 'chs-backend-intern');
  const p = await showTab(d, 'whatif');
  await expect(p).toContainText('Nothing here changes your saved preferences');
  await expect(p.getByRole('button', { name: 'Apply to my preferences' })).toBeDisabled();
  await p.getByRole('button', { name: /Tuesday afternoon/ }).click();
  await p.getByRole('button', { name: /Thursday afternoon/ }).click();
  await expect(p.locator('.wi-compare .ring').nth(1)).toHaveAttribute('aria-label', /Fit score 100 out of 100/);
  await expect(p.locator('.wi-compare .ring').first()).toHaveAttribute('aria-label', /Fit score 79/);
  await expect(p.locator('.wi-summary')).toContainText('class times');
  await p.getByLabel('Most hours each week').fill('30');
  await expect(p.locator('.wi-summary')).toContainText('weekly hours');
  // Not saved: the card and storage still use the real preferences.
  expect(await scoreOf(page, 'chs-backend-intern')).toBe(79);
  await page.reload();
  expect(await scoreOf(page, 'chs-backend-intern')).toBe(79);
  await expect(page.locator('#profile-chips')).toContainText('Up to 20 hours a week');

  const d2 = await openDetails(page, 'chs-backend-intern');
  const p2 = await showTab(d2, 'whatif');
  await p2.getByRole('button', { name: /Tuesday afternoon/ }).click();
  await p2.getByRole('button', { name: 'Discard simulation' }).click();
  await expect(p2.locator('.wi-summary')).toContainText('No changes yet');
  await p2.getByRole('button', { name: /Tuesday afternoon/ }).click();
  await p2.getByRole('button', { name: /Thursday afternoon/ }).click();
  await p2.getByRole('button', { name: 'Apply to my preferences' }).click();
  await expect(page.locator('#toast')).toContainText('Applied 1 change');
  await closeDetails(page);
  await expect.poll(() => scoreOf(page, 'chs-backend-intern')).toBe(100);
  await page.reload();
  expect(await scoreOf(page, 'chs-backend-intern')).toBe(100);
});

test('compare up to four listings side by side, with the limit enforced', async ({ page }) => {
  for (const id of ['lra-data-intern', 'bps-swe-intern', 'kae-test-intern', 'qsc-fin-analyst']) {
    await card(page, id).getByRole('button', { name: /^Compare/ }).click();
  }
  await expect(page.locator('[data-count="compare"]')).toHaveText('4');
  await card(page, 'gpu-nlp-ra').getByRole('button', { name: /^Compare/ }).click();
  await expect(page.locator('#toast')).toContainText('up to 4 listings');
  await expect(card(page, 'gpu-nlp-ra').locator('[data-compare]')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#compare-tray')).toBeVisible();
  await page.locator('#compare-tray').getByRole('link', { name: 'Open comparison' }).click();
  await expect(page.locator('#compare-heading')).toBeFocused();
  const table = page.locator('table.compare');
  await expect(table.locator('thead th')).toHaveCount(4);
  await expect(table.locator('tbody tr', { hasText: 'Yearly pay' })).toContainText('$72,000 to $80,000');
  await expect(table.locator('tbody tr', { hasText: 'Fit score' })).toContainText('Highest');
  await expect(table.locator('tbody tr', { hasText: 'Degree and major' })).toContainText('Eligibility conflict');
  await noHorizontalOverflow(page, 'compare');
  await table.getByRole('button', { name: 'Remove Software Engineering Intern from comparison' }).click();
  await expect(table.locator('thead th')).toHaveCount(3);
  await page.reload();
  await expect(page.locator('table.compare thead th')).toHaveCount(3);
});

test('sample students change every score through the same rules', async ({ page }) => {
  await page.getByRole('link', { name: 'My preferences' }).click();
  await expect(page.locator('[data-scenario]')).toHaveCount(6);
  await expect(page.locator('[data-scenario="undergrad"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-scenario="international"]').click();
  await expect(page.locator('[data-scenario="international"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel(/Work authorization/)).toHaveValue('needs-sponsorship');
  await page.getByRole('link', { name: 'See my matches' }).click();
  await expect(page.locator('#hero-student')).toContainText('Lin Zhao, sample international student');
  await expect(page.locator('#profile-chips')).toContainText('Needs visa sponsorship');
  await expect(card(page, 'lra-data-intern')).toContainText('Eligibility conflict: work authorization');
  await expect(page.locator('#cards > li').first()).toHaveAttribute('data-id', 'bwa-quant-intern');
  await page.locator('#toast-undo').click();
  await expect(page.locator('#hero-student')).toContainText('Jordan Rivera');
  // A working student: current job hours are firm limits.
  await page.getByRole('link', { name: 'My preferences' }).click();
  await page.locator('[data-scenario="working"]').click();
  await page.getByRole('link', { name: 'See my matches' }).click();
  await expect(card(page, 'ccr-robotics-ra')).toContainText('Schedule conflict');
  const d = await openDetails(page, 'ccr-robotics-ra');
  await expect(d).toContainText('overlap your current job');
});

test('current job blocks and classes never share a time block', async ({ page }) => {
  await page.getByRole('link', { name: 'My preferences' }).click();
  await page.getByLabel('Current job on Tuesday morning').check();
  await expect(page.locator('#preview-stats')).toContainText('Scores updated');
  await page.getByLabel('Class on Tuesday morning').check();
  await expect(page.getByLabel('Current job on Tuesday morning')).not.toBeChecked();
  await page.getByLabel('Current job on Tuesday morning').check();
  await expect(page.getByLabel('Class on Tuesday morning')).not.toBeChecked();
  await page.getByRole('link', { name: 'See my matches' }).click();
  await expect(card(page, 'lra-data-intern')).toContainText('Schedule conflict');
  const d = await openDetails(page, 'lra-data-intern');
  await expect(d).toContainText('overlap your current job');
  await page.reload();
  await expect(page.locator('#profile-chips')).toContainText('1 current job block');
});

test('guided demo walks from discovery to a decision and restores the student state', async ({ page }) => {
  await card(page, 'kae-test-intern').getByRole('button', { name: /^Save/ }).click();
  const stored = await page.evaluate(() => localStorage.getItem('fitcheck:v1'));
  await page.getByRole('button', { name: 'Guided demo' }).click();
  const tour = page.getByRole('dialog', { name: 'Meet a fictional student' });
  await expect(tour).toBeVisible();
  await expect(page.locator('#tour-title')).toBeFocused();
  const titles = [];
  for (let i = 0; i < 10; i++) {
    titles.push(await page.locator('#tour-title').textContent());
    await expect(page.locator('#tour-step')).toHaveText(`Step ${i + 1} of 10`);
    if (i === 3) {
      const root = isNarrow(page) ? page.locator('#detail-dialog') : page.locator('#detail-pane');
      await expect(panel(root).locator('.wi-compare .ring').nth(1)).toHaveAttribute('aria-label', /Fit score 100/);
    }
    if (i === 6) await expect(page.locator('table.compare thead th')).toHaveCount(4);
    if (i === 7) await expect(page.locator('#stage-ready')).toContainText('Data Analyst Intern');
    await page.locator('#tour-next').click();
  }
  expect(new Set(titles).size).toBe(10);
  await expect(page.locator('#tour')).toBeHidden();
  await expect(page.locator('#toast')).toContainText('Demo finished');
  expect(await page.evaluate(() => localStorage.getItem('fitcheck:v1'))).toBe(stored);
  await expect(page.locator('[data-count="tracker"]')).toHaveText('1');
  await expect(page.locator('#hero-student')).toContainText('Jordan Rivera');
  // Escape also ends the demo.
  await page.getByRole('button', { name: 'Guided demo' }).click();
  await expect(page.locator('#tour-title')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#tour')).toBeHidden();
});

test('every detail tab, the tracker and the comparison pass accessibility checks', async ({ page }) => {
  const scan = async (where) => {
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    const bad = r.violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => `${where}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
    expect(bad).toEqual([]);
  };
  const d = await openDetails(page, 'chs-backend-intern');
  for (const t of ['overview', 'schedule', 'eligibility', 'pay', 'questions', 'readiness', 'whatif']) {
    await showTab(d, t);
    await scan(`tab ${t}`);
  }
  await closeDetails(page);
  await card(page, 'lra-data-intern').getByRole('button', { name: /^Save/ }).click();
  await card(page, 'lra-data-intern').getByRole('button', { name: /^Compare/ }).click();
  await card(page, 'qsc-fin-analyst').getByRole('button', { name: /^Compare/ }).click();
  await page.getByRole('link', { name: /^Tracker/ }).click();
  await scan('tracker');
  await page.getByRole('link', { name: /^Compare/ }).click();
  await scan('compare');
  await page.getByRole('button', { name: 'Guided demo' }).click();
  await scan('guided demo');
});

test('loads fast and recalculates every score quickly', async ({ page }) => {
  const nav = await page.evaluate(() => performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd);
  expect(nav).toBeLessThan(3000);
  await page.getByRole('link', { name: 'My preferences' }).click();
  const ms = await page.evaluate(async () => {
    const input = document.querySelector('#p-hours');
    const t0 = performance.now();
    for (let i = 0; i < 20; i++) {
      input.value = String(10 + i);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    return (performance.now() - t0) / 20;
  });
  expect(ms, 'average time to rescore all listings').toBeLessThan(100);
});

/* ---------------- Version 3: enterprise tools ---------------- */

test('command palette finds listings, students and views from the keyboard', async ({ page }) => {
  await page.keyboard.press('Control+k');
  const dlg = page.getByRole('dialog', { name: 'Search everything' });
  await expect(dlg).toBeVisible();
  await expect(page.locator('#cmdk-q')).toBeFocused();
  await page.locator('#cmdk-q').fill('backend');
  await expect(dlg.getByRole('option').first()).toContainText('Backend Developer Intern');
  await page.keyboard.press('Enter');
  await expect(dlg).toBeHidden();
  const root = isNarrow(page) ? page.locator('#detail-dialog') : page.locator('#detail-pane');
  await expect(root.locator('.detail h2')).toHaveText('Backend Developer Intern');
  if (isNarrow(page)) await closeDetails(page);
  await page.locator('#open-cmdk').click();
  await page.locator('#cmdk-q').fill('lin zhao');
  await page.keyboard.press('Enter');
  await expect(page.locator('#hero-student')).toContainText('Lin Zhao');
  await expect(page.locator('#student-switch')).toHaveValue('international');
  await page.keyboard.press('Control+k');
  await page.locator('#cmdk-q').fill('go to compare');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect(page.locator('#compare-heading')).toBeVisible();
});

test('keyboard shortcuts move through listings, save, compare and switch tabs', async ({ page }) => {
  test.skip(isNarrow(page), 'list shortcuts drive the desktop detail pane');
  await page.locator('#list-heading').focus();
  await page.keyboard.press('j');
  await expect(page.locator('#cards > li.is-selected')).toHaveAttribute('data-id', 'hcf-data-eng');
  await page.keyboard.press('k');
  await expect(page.locator('#cards > li.is-selected')).toHaveAttribute('data-id', 'lra-data-intern');
  await page.keyboard.press('s');
  await expect(page.locator('[data-count="tracker"]')).toHaveText('1');
  await page.keyboard.press('c');
  await expect(page.locator('[data-count="compare"]')).toHaveText('1');
  await page.keyboard.press('2');
  await expect(page.locator('#detail-pane [data-tab="schedule"]')).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('/');
  await expect(page.locator('#search')).toBeFocused();
  await page.locator('#list-heading').focus();
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('g');
  await page.keyboard.press('t');
  await expect(page.locator('#tracker-heading')).toBeVisible();
});

test('the comparison exports as a CSV file with every check', async ({ page }) => {
  for (const id of ['lra-data-intern', 'qsc-fin-analyst']) await card(page, id).getByRole('button', { name: /^Compare/ }).click();
  await page.getByRole('link', { name: /^Compare/ }).first().click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export CSV' }).click()]);
  expect(download.suggestedFilename()).toBe('fitcheck-comparison.csv');
  const text = await (await download.createReadStream()).toArray().then((chunks) => Buffer.concat(chunks).toString('utf8'));
  const lines = text.trim().split(/\r\n/);
  expect(lines[0]).toContain('Prototype with made-up data');
  expect(lines[1]).toContain('Work authorization');
  expect(lines[1]).toContain('Yearly pay');
  expect(lines).toHaveLength(4);
  expect(lines[3]).toContain('Quarry Street Capital');
  expect(lines[3]).toContain('Eligibility conflict');
  expect(lines[3]).toContain('"$72,000 to $80,000"');
});

test('each row shows a score breakdown, normalized pay and days to the deadline', async ({ page }) => {
  const row = card(page, 'qsc-fin-analyst');
  await expect(row.getByRole('img', { name: /Score breakdown: .*Degree and major: eligibility conflict/ })).toBeAttached();
  await expect(row.locator('.bd')).toHaveCount(7);
  await expect(row.locator('.card-pay')).toContainText('$34.62 to $38.46');
  await expect(card(page, 'lra-data-intern').locator('.card-due')).toContainText('in 26 days');
  await page.locator('#student-switch').selectOption('doctoral');
  await expect(page.locator('#hero-student')).toContainText('Mateo Alvarez');
  await expect(page.locator('#cards > li').first()).toHaveAttribute('data-id', 'iwi-phd-fellow');
});

test('every part of a listing row responds: row body, title, save, compare and dismiss', async ({ page }) => {
  const root = () => (isNarrow(page) ? page.locator('#detail-dialog') : page.locator('#detail-pane'));
  for (const target of ['.card-why', '.meta', '.card-score', '.card-pay', '.card-due']) {
    const el = card(page, 'kae-test-intern').locator(target);
    if (!(await el.isVisible())) continue;
    await el.click();
    await expect(root().locator('.detail h2')).toHaveText('Software Test Intern');
    await closeDetails(page);
  }
  await card(page, 'kae-test-intern').locator('[data-open]').click();
  await expect(root().locator('.detail h2')).toHaveText('Software Test Intern');
  await closeDetails(page);
  await card(page, 'kae-test-intern').getByRole('button', { name: /^Save/ }).click();
  await expect(page.locator('[data-count="tracker"]')).toHaveText('1');
  await card(page, 'kae-test-intern').getByRole('button', { name: /^Compare/ }).click();
  await expect(page.locator('[data-count="compare"]')).toHaveText('1');
  await card(page, 'kae-test-intern').getByRole('button', { name: /^Dismiss/ }).click();
  await expect(card(page, 'kae-test-intern')).toHaveCount(0);
});

test('column headers sort the list and show which sort is active', async ({ page }) => {
  test.skip(isNarrow(page), 'column headers show on wide screens, the Sort menu covers smaller ones');
  const head = page.getByRole('group', { name: 'Sort the list by column' });
  await expect(head.getByRole('button', { name: 'Fit' })).toHaveAttribute('aria-pressed', 'true');
  await head.getByRole('button', { name: 'Deadline' }).click();
  await expect(page.getByLabel('Sort by')).toHaveValue('deadline');
  await expect(head.getByRole('button', { name: 'Deadline' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#cards > li').first()).toHaveAttribute('data-id', 'sli-it-support');
  await head.getByRole('button', { name: 'Pay' }).click();
  await expect(page.locator('#cards > li').first()).toHaveAttribute('data-id', 'bwa-quant-intern');
  await head.getByRole('button', { name: 'Opportunity' }).click();
  const titles = await page.locator('#cards .card-title').allTextContents();
  expect(titles).toEqual([...titles].sort((a, b) => a.localeCompare(b)));
  await head.getByRole('button', { name: 'Fit' }).click();
  await expect(page.locator('#cards > li').first()).toHaveAttribute('data-id', 'lra-data-intern');
});

/* ---------------- Version 4: insights, bulk actions, density, dark theme ---------------- */

async function axeClean(page, where) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const bad = r.violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => `${where}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  expect(bad).toEqual([]);
}

test('insights dashboard charts every listing and links back to the details', async ({ page }) => {
  await page.getByRole('link', { name: 'Insights' }).click();
  await expect(page.locator('#insights-heading')).toBeFocused();
  for (const h of ['Fit distribution', 'Best next moves', 'Pay against fit', 'What stands in the way', 'Deadline runway', 'Information quality']) {
    await expect(page.getByRole('heading', { name: h })).toBeVisible();
  }
  const counts = await page.locator('.hbars').first().locator('.hb-n').allTextContents();
  expect(counts.map(Number).reduce((a, b) => a + b, 0)).toBe(21);
  const points = page.locator('.sc-pt');
  expect(await points.count()).toBeGreaterThan(10);
  await page.getByRole('button', { name: /^Financial Analyst I at Quarry Street Capital: fit 35/ }).click();
  await expect(page.locator('#detail-dialog')).toBeVisible();
  await expect(page.locator('#detail-dialog [data-tab="pay"]')).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Escape');
  await noHorizontalOverflow(page, 'insights');
  await axeClean(page, 'insights');
  await page.getByRole('button', { name: 'Show strong fit or better in Discover' }).click();
  await expect(page.getByLabel('Minimum fit score')).toHaveValue('80');
  await expect(page.locator('#cards > li')).toHaveCount(5);
});

test('bulk select saves, compares within the limit and dismisses with undo', async ({ page }) => {
  const ids = ['lra-data-intern', 'hcf-data-eng', 'bwa-quant-intern', 'kae-test-intern', 'gpu-nlp-ra'];
  for (const id of ids.slice(0, 2)) await card(page, id).getByLabel(/^Select /).check();
  const bar = page.getByRole('region', { name: 'Selected listings' });
  await expect(bar).toContainText('2 selected');
  await bar.getByRole('button', { name: 'Save selected' }).click();
  await expect(page.locator('[data-count="tracker"]')).toHaveText('2');
  await expect(bar).toBeHidden();
  for (const id of ids) await card(page, id).getByLabel(/^Select /).check();
  await bar.getByRole('button', { name: 'Compare selected' }).click();
  await expect(page.locator('[data-count="compare"]')).toHaveText('4');
  await expect(page.locator('#toast')).toContainText('1 did not fit');
  await card(page, 'sbm-marketing').getByLabel(/^Select /).check();
  await card(page, 'sli-it-support').getByLabel(/^Select /).check();
  await bar.getByRole('button', { name: 'Dismiss selected' }).click();
  await expect(page.locator('#cards > li')).toHaveCount(19);
  await page.locator('#toast-undo').click();
  await expect(page.locator('#cards > li')).toHaveCount(21);
});

test('compact rows and the dark theme persist after reload', async ({ page }) => {
  await page.keyboard.press('Control+k');
  await page.locator('#cmdk-q').fill('compact rows');
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('data-density', 'compact');
  await expect(page.locator('#cards .card-why').first()).toBeHidden();
  await page.keyboard.press('Control+k');
  await page.locator('#cmdk-q').fill('dark theme');
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-density', 'compact');
  if (!isMobile(page)) await expect(page.getByRole('button', { name: 'Dark theme' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#statusbar')).toContainText('21 fictional demo listings');
});

test('the dark theme passes accessibility checks on every screen', async ({ page }) => {
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('fitcheck:v1') || '{}');
    localStorage.setItem('fitcheck:v1', JSON.stringify({ ...s, theme: 'dark' }));
  });
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await axeClean(page, 'dark discover');
  const d = await openDetails(page, 'chs-backend-intern');
  for (const t of ['overview', 'schedule', 'eligibility', 'pay', 'readiness']) {
    await d.locator(`[role="tab"][data-tab="${t}"]`).click();
    await axeClean(page, `dark ${t}`);
  }
  await closeDetails(page);
  await card(page, 'lra-data-intern').getByRole('button', { name: /^Compare/ }).click();
  await page.getByRole('link', { name: 'Insights' }).click();
  await axeClean(page, 'dark insights');
  await page.getByRole('link', { name: /^Compare/ }).first().click();
  await axeClean(page, 'dark compare');
  await page.getByRole('link', { name: 'My preferences' }).click();
  await axeClean(page, 'dark preferences');
});
