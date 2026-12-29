import test from 'node:test';
import assert from 'node:assert/strict';
import { OPPORTUNITIES, SAMPLE_PROFILE } from '../src/data.js';
import {
  AVAILABILITY_CAP, AVAILABILITY_KEYS,
  scoreOpportunity, scoreAll, selectOpportunities, DEFAULT_FILTERS, WEIGHTS, ELIGIBILITY_CAP,
  checkDegree, checkGraduation, checkLocation, checkPay, checkHours, checkSchedule, checkGoals, hourlyRange,
} from '../src/scoring.js';
import { loadState, saveState, sanitizeProfile, STORAGE_KEY } from '../src/store.js';

const P = () => structuredClone(SAMPLE_PROFILE);
const O = (id) => structuredClone(OPPORTUNITIES.find((o) => o.id === id));

test('weights sum to 100 and are even, so half points stay whole', () => {
  assert.equal(Object.values(WEIGHTS).reduce((a, b) => a + b, 0), 100);
  for (const w of Object.values(WEIGHTS)) assert.equal(w % 2, 0);
});

test('shown points add up exactly to every uncapped score', () => {
  for (const o of OPPORTUNITIES) {
    const r = scoreOpportunity(P(), o);
    const sum = r.checks.reduce((a, c) => a + c.weight * ({ match: 1, partial: 0.5, unknown: 0.5, conflict: 0 }[c.status]), 0);
    assert.equal(r.raw, sum, o.id);
    if (!r.capped) assert.equal(r.score, sum, o.id);
  }
});

test('scoring is deterministic', () => {
  const a = scoreAll(P(), OPPORTUNITIES);
  const b = scoreAll(P(), OPPORTUNITIES);
  for (const o of OPPORTUNITIES) assert.deepEqual(a.get(o.id), b.get(o.id));
});

test('every score is between 0 and 100 with 7 explained checks', () => {
  for (const o of OPPORTUNITIES) {
    const r = scoreOpportunity(P(), o);
    assert.ok(r.score >= 0 && r.score <= 100, o.id);
    assert.equal(r.checks.length, 7);
    for (const c of r.checks) assert.ok(c.detail.length > 10, `${o.id} ${c.key} has an explanation`);
  }
});

test('a perfect match scores 100', () => {
  const r = scoreOpportunity(P(), O('lra-data-intern'));
  assert.equal(r.score, 100);
  assert.equal(r.band.id, 'strong');
});

test('degree level conflict is an eligibility conflict and caps the score', () => {
  const r = scoreOpportunity(P(), O('tcl-ds-fellow'));
  assert.equal(r.checks.find((c) => c.key === 'degree').status, 'conflict');
  assert.equal(r.eligibilityConflicts.length, 1);
  assert.equal(r.capped, true);
  assert.equal(r.score, ELIGIBILITY_CAP);
  assert.ok(r.raw > ELIGIBILITY_CAP);
});

test('changing degree level removes the conflict and recalculates', () => {
  const p = P();
  p.degreeLevel = 'Master';
  p.major = 'Data Science';
  const r = scoreOpportunity(p, O('tcl-ds-fellow'));
  assert.equal(r.eligibilityConflicts.length, 0);
  assert.equal(r.score, 100);
});

test('required major vs preferred major', () => {
  const p = P();
  p.major = 'Psychology';
  assert.equal(checkDegree(p, O('bps-swe-intern')).status, 'conflict');
  assert.equal(checkDegree(p, O('lra-data-intern')).status, 'partial');
  assert.equal(checkDegree(p, O('hlh-ux-intern')).status, 'match');
});

test('graduation window: inside, before, after and unknown', () => {
  const p = P();
  assert.equal(checkGraduation(p, O('lra-data-intern')).status, 'match');
  p.gradMonth = '2026-06';
  const before = checkGraduation(p, O('lra-data-intern'));
  assert.equal(before.status, 'conflict');
  assert.match(before.detail, /before/);
  p.gradMonth = '2029-01';
  assert.match(checkGraduation(p, O('lra-data-intern')).detail, /after/);
  assert.equal(checkGraduation(p, O('ccr-robotics-ra')).status, 'unknown');
});

test('unknown information is never shown as confirmed eligibility', () => {
  const r = scoreOpportunity(P(), O('mgp-lab-intern'));
  for (const key of ['degree', 'graduation', 'pay', 'hours', 'schedule']) {
    const c = r.checks.find((x) => x.key === key);
    assert.equal(c.status, 'unknown', key);
  }
  assert.equal(r.eligibilityConflicts.length, 0);
  assert.equal(r.missing.length, 5);
  assert.ok(r.confirmedShare < 50);
  assert.ok(r.score < 80, 'incomplete listing cannot reach Strong fit');
});

test('work mode and location', () => {
  const p = P();
  assert.equal(checkLocation(p, O('bps-swe-intern')).status, 'match');
  assert.equal(checkLocation(p, O('sbm-marketing')).status, 'conflict'); // on site not accepted
  assert.equal(checkLocation(p, O('fhg-gameplay')).status, 'conflict'); // Austin, no relocation
  p.willingToRelocate = true;
  assert.equal(checkLocation(p, O('fhg-gameplay')).status, 'partial');
  p.workModes = ['onsite'];
  assert.equal(checkLocation(p, O('bps-swe-intern')).status, 'conflict');
});

test('pay normalizes salaries and handles unpaid and unlisted pay', () => {
  assert.deepEqual(hourlyRange({ type: 'annual', min: 78000, max: 78000 }), { min: 37.5, max: 37.5 });
  const p = P();
  assert.equal(checkPay(p, O('bem-dataviz')).status, 'conflict');
  assert.equal(checkPay(p, O('hlh-ux-intern')).status, 'unknown');
  assert.equal(checkPay(p, O('gpu-nlp-ra')).status, 'conflict');
  p.minHourly = 0;
  assert.equal(checkPay(p, O('bem-dataviz')).status, 'match');
  p.minHourly = 26;
  assert.equal(checkPay(p, O('lra-data-intern')).status, 'partial');
});

test('weekly hours', () => {
  const p = P();
  assert.equal(checkHours(p, O('lra-data-intern')).status, 'match');
  assert.equal(checkHours(p, O('bps-swe-intern')).status, 'partial');
  assert.equal(checkHours(p, O('lfa-ml-intern')).status, 'conflict');
  p.maxHours = 30;
  assert.equal(checkHours(p, O('lfa-ml-intern')).status, 'match');
});

test('class schedule conflicts recalculate when classes change', () => {
  const p = P();
  const it = O('sli-it-support'); // Mon, Wed, Thu mornings
  const r1 = checkSchedule(p, it);
  assert.equal(r1.status, 'conflict');
  assert.match(r1.detail, /2 of 3 shifts/);
  p.classes = p.classes.filter((c) => c !== 'Wed-morning');
  // Class times are firm: even one overlapping shift is a conflict.
  assert.equal(checkSchedule(p, it).status, 'conflict');
  assert.match(checkSchedule(p, it).detail, /1 of 3 shifts/);
  p.classes = [];
  assert.equal(checkSchedule(p, it).status, 'match');
  assert.equal(checkSchedule(P(), O('hlh-ux-intern')).status, 'unknown');
  assert.equal(checkSchedule(P(), O('bps-swe-intern')).status, 'match');
});

test('full time roles that start after graduation ignore current classes', () => {
  const p = P();
  assert.equal(checkSchedule(p, O('oct-fullstack')).status, 'match');
  p.gradMonth = '2027-12';
  assert.notEqual(checkSchedule(p, O('oct-fullstack')).status, 'match');
});

test('career goals and opportunity types', () => {
  const p = P();
  assert.equal(checkGoals(p, O('bps-swe-intern')).status, 'match');
  assert.equal(checkGoals(p, O('sbm-marketing')).status, 'conflict');
  p.types = ['internship'];
  assert.equal(checkGoals(p, O('oct-fullstack')).status, 'partial');
});

test('profile changes genuinely change scores and ranking', () => {
  const before = scoreAll(P(), OPPORTUNITIES);
  const p = P();
  p.fields = ['Marketing'];
  p.workModes = ['onsite'];
  p.maxHours = 25;
  p.minHourly = 15;
  p.classes = [];
  const after = scoreAll(p, OPPORTUNITIES);
  assert.ok(after.get('sbm-marketing').score > before.get('sbm-marketing').score);
  assert.ok(after.get('bps-swe-intern').score < before.get('bps-swe-intern').score);
  const topBefore = selectOpportunities(OPPORTUNITIES, before, DEFAULT_FILTERS, 'fit')[0].id;
  const topAfter = selectOpportunities(OPPORTUNITIES, after, DEFAULT_FILTERS, 'fit')[0].id;
  assert.notEqual(topBefore, topAfter);
});

test('search, filters and sorting', () => {
  const s = scoreAll(P(), OPPORTUNITIES);
  const f = (over) => ({ ...DEFAULT_FILTERS, ...over });
  assert.deepEqual(selectOpportunities(OPPORTUNITIES, s, f({ query: 'lanternfish' }), 'fit').map((o) => o.id), ['lfa-ml-intern']);
  assert.equal(selectOpportunities(OPPORTUNITIES, s, f({ query: 'zzz nothing' }), 'fit').length, 0);
  assert.ok(selectOpportunities(OPPORTUNITIES, s, f({ types: ['research'] }), 'fit').every((o) => o.type === 'research'));
  assert.ok(selectOpportunities(OPPORTUNITIES, s, f({ modes: ['remote'] }), 'fit').every((o) => o.workMode === 'remote'));
  assert.ok(selectOpportunities(OPPORTUNITIES, s, f({ minScore: 80 }), 'fit').every((o) => s.get(o.id).score >= 80));
  assert.ok(selectOpportunities(OPPORTUNITIES, s, f({ hideIneligible: true }), 'fit').every((o) => !s.get(o.id).eligibilityConflicts.length));
  assert.ok(selectOpportunities(OPPORTUNITIES, s, f({ completeOnly: true }), 'fit').every((o) => !s.get(o.id).missing.length));
  const byFit = selectOpportunities(OPPORTUNITIES, s, DEFAULT_FILTERS, 'fit').map((o) => s.get(o.id).score);
  assert.deepEqual(byFit, [...byFit].sort((a, b) => b - a));
  const byDeadline = selectOpportunities(OPPORTUNITIES, s, DEFAULT_FILTERS, 'deadline').map((o) => o.deadline);
  assert.deepEqual(byDeadline, [...byDeadline].sort());
  const byNew = selectOpportunities(OPPORTUNITIES, s, DEFAULT_FILTERS, 'newest').map((o) => o.posted);
  assert.deepEqual(byNew, [...byNew].sort().reverse());
  const byPay = selectOpportunities(OPPORTUNITIES, s, DEFAULT_FILTERS, 'pay');
  assert.equal(byPay[0].id, 'bwa-quant-intern');
  assert.equal(byPay.at(-1).pay, null, 'unlisted pay sorts last');
});

test('storage round trip and repair of bad values', () => {
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
  const s = loadState(storage);
  s.tracker['lra-data-intern'] = 'applied';
  s.dismissed.push('sbm-marketing');
  s.compare.push('lra-data-intern', 'kae-test-intern');
  s.profile.minHourly = 25;
  assert.equal(saveState(s, storage), true);
  const again = loadState(storage);
  assert.deepEqual(again.tracker, { 'lra-data-intern': 'applied' });
  assert.deepEqual(again.compare, ['lra-data-intern', 'kae-test-intern']);
  assert.deepEqual(again.dismissed, ['sbm-marketing']);
  assert.equal(again.profile.minHourly, 25);
  mem.set(STORAGE_KEY, '{not json');
  assert.equal(loadState(storage).profile.name, SAMPLE_PROFILE.name);
  const fixed = sanitizeProfile({ degreeLevel: 'Wizard', minHourly: 9999, maxHours: -4, classes: ['Sun-night', 'Mon-morning'], gradMonth: '2027-13' });
  assert.equal(fixed.degreeLevel, SAMPLE_PROFILE.degreeLevel);
  assert.equal(fixed.minHourly, 200);
  assert.equal(fixed.maxHours, 1);
  assert.deepEqual(fixed.classes, ['Mon-morning']);
  assert.equal(fixed.gradMonth, SAMPLE_PROFILE.gradMonth);
});

test('all listing data is internally consistent', () => {
  const ids = new Set();
  for (const o of OPPORTUNITIES) {
    assert.ok(!ids.has(o.id), `duplicate ${o.id}`);
    ids.add(o.id);
    assert.match(o.deadline, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(o.posted, /^\d{4}-\d{2}-\d{2}$/);
    if (o.workMode && o.workMode !== 'remote') assert.ok(o.city, `${o.id} needs a city`);
  }
});

// ---- Firm availability vs flexible preferences (regression tests) ----

test('hours above the firm weekly limit flag a schedule conflict and block Strong fit', () => {
  const r = scoreOpportunity(P(), O('lfa-ml-intern')); // 25 to 30 hours, limit 20
  assert.equal(r.checks.find((c) => c.key === 'hours').status, 'conflict');
  assert.deepEqual(r.availabilityConflicts.map((c) => c.key), ['hours']);
  assert.ok(r.raw >= 80, 'would have been Strong fit without the rule');
  assert.equal(r.score, AVAILABILITY_CAP);
  assert.equal(r.capReason, 'availability');
  assert.notEqual(r.band.id, 'strong');
});

test('an hours range that can go past the limit is also flagged and not Strong fit', () => {
  const r = scoreOpportunity(P(), O('bps-swe-intern')); // 20 to 25 hours, limit 20
  assert.equal(r.checks.find((c) => c.key === 'hours').status, 'partial');
  assert.equal(r.availabilityConflicts.length, 1);
  assert.equal(r.raw, 95);
  assert.equal(r.score, 79);
  assert.equal(r.band.id, 'good');
  assert.match(r.checks.find((c) => c.key === 'hours').detail, /firm 20 hour limit/);
});

test('raising the firm hour limit clears the conflict and restores Strong fit', () => {
  const p = P();
  p.maxHours = 30;
  for (const id of ['lfa-ml-intern', 'bps-swe-intern']) {
    const r = scoreOpportunity(p, O(id));
    assert.equal(r.availabilityConflicts.length, 0, id);
    assert.equal(r.capped, false, id);
    assert.equal(r.band.id, 'strong', id);
  }
});

test('a single class overlap is a schedule conflict and blocks Strong fit', () => {
  const p = P();
  p.classes = [...p.classes, 'Tue-morning']; // Lumen Ridge shifts are Tue and Thu mornings
  const r = scoreOpportunity(p, O('lra-data-intern'));
  assert.equal(r.checks.find((c) => c.key === 'schedule').status, 'conflict');
  assert.deepEqual(r.availabilityConflicts.map((c) => c.key), ['schedule']);
  assert.equal(r.score, AVAILABILITY_CAP);
  assert.notEqual(r.band.id, 'strong');
});

test('flexible preferences lower the score but never trigger the availability cap', () => {
  const r = scoreOpportunity(P(), O('kae-test-intern')); // location conflict only (Dayton, no relocation)
  assert.equal(r.checks.find((c) => c.key === 'location').status, 'conflict');
  assert.equal(r.availabilityConflicts.length, 0);
  assert.equal(r.capped, false);
  assert.equal(r.band.id, 'strong');
  const pay = scoreOpportunity(P(), O('gpu-nlp-ra')); // pay below minimum only
  assert.equal(pay.availabilityConflicts.length, 0);
  assert.equal(pay.band.id, 'strong');
});

test('unlisted hours or schedule are flagged as missing, not as a schedule conflict', () => {
  const r = scoreOpportunity(P(), O('mgp-lab-intern'));
  assert.equal(r.availabilityConflicts.length, 0);
  assert.ok(r.missing.some((c) => c.key === 'hours'));
  assert.ok(r.missing.some((c) => c.key === 'schedule'));
});

test('the eligibility cap still wins over the availability cap', () => {
  const r = scoreOpportunity(P(), O('qsc-fin-analyst')); // major conflict and 40+ hours
  assert.ok(r.availabilityConflicts.length > 0);
  assert.equal(r.capReason, 'eligibility');
  assert.equal(r.score, 35);
});

test('no listing with a firm availability issue is ever Strong fit, across many profiles', () => {
  assert.deepEqual(AVAILABILITY_KEYS, ['hours', 'schedule']);
  const slots = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].flatMap((d) => ['morning', 'afternoon'].map((b) => `${d}-${b}`));
  let checked = 0;
  for (const maxHours of [5, 10, 15, 20, 25, 30, 40, 60]) {
    for (let i = 0; i < slots.length; i++) {
      const p = P();
      p.maxHours = maxHours;
      p.classes = slots.slice(0, i);
      p.gradMonth = i % 2 ? '2027-05' : '2028-05';
      for (const o of OPPORTUNITIES) {
        const r = scoreOpportunity(p, o);
        if (r.availabilityConflicts.length) assert.notEqual(r.band.id, 'strong', `${o.id} hours ${maxHours}`);
        checked++;
      }
    }
  }
  assert.ok(checked > 1000);
});
