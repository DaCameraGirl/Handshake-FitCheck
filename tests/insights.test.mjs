import test from 'node:test';
import assert from 'node:assert/strict';
import { OPPORTUNITIES, SAMPLE_PROFILE, SCENARIOS, POSTING_AUTH } from '../src/data.js';
import { scoreOpportunity, scoreAll, AVAILABILITY_CAP, ELIGIBILITY_CAP } from '../src/scoring.js';
import {
  weeklySchedule, eligibilityAnalysis, compensation, recruiterQuestions, readinessReport, comparison, whatIf, profileDiff, daysUntil, formatDay, postingEvidence,
} from '../src/insights.js';
import { loadState, saveState, sanitizeProfile, STORAGE_KEY, MAX_COMPARE } from '../src/store.js';

const P = (over = {}) => ({ ...structuredClone(SAMPLE_PROFILE), ...over });
const O = (id) => structuredClone(OPPORTUNITIES.find((o) => o.id === id));
const scen = (id) => structuredClone(SCENARIOS.find((s) => s.id === id).profile);

/* ---------- Work authorization gate ---------- */

test('a posting that cannot sponsor is an eligibility conflict for a student who needs sponsorship', () => {
  const r = scoreOpportunity(scen('international'), O('lra-data-intern'));
  const gate = r.gates.find((c) => c.key === 'authorization');
  assert.equal(gate.status, 'conflict');
  assert.ok(r.eligibilityConflicts.some((c) => c.key === 'authorization'));
  assert.equal(r.score, ELIGIBILITY_CAP);
});

test('the authorization gate never adds or removes points on its own', () => {
  for (const o of OPPORTUNITIES) {
    const a = scoreOpportunity(P({ authorization: 'no-sponsorship' }), o);
    const gate = a.gates.find((c) => c.key === 'authorization');
    assert.equal(gate.weight, 0);
    assert.equal(gate.status, 'match', `${o.id}: no sponsorship needed always passes`);
  }
});

test('a posting silent on sponsorship is unknown for a student who needs it, never a match', () => {
  const p = scen('international');
  const silent = OPPORTUNITIES.filter((o) => !o.workAuth);
  assert.ok(silent.length > 0, 'fixture has at least one silent posting');
  for (const o of silent) {
    const r = scoreOpportunity(p, o);
    assert.equal(r.gates[0].status, 'unknown');
    assert.ok(recruiterQuestions(p, o, r).some((q) => q.id === 'auth'));
  }
});

test('every workAuth value in the data has posting wording', () => {
  for (const o of OPPORTUNITIES) if (o.workAuth) assert.ok(POSTING_AUTH[o.workAuth], o.id);
});

/* ---------- Schedule, current job and travel ---------- */

test('a current job block is a firm limit just like a class', () => {
  const o = O('ccr-robotics-ra');
  const r = scoreOpportunity(scen('working'), o);
  const s = r.checks.find((c) => c.key === 'schedule');
  assert.equal(s.status, 'conflict');
  assert.match(s.detail, /current job/);
  assert.ok(r.score <= AVAILABILITY_CAP);
});

test('in person shifts with long travel next to a class are a travel conflict', () => {
  const r = scoreOpportunity(P(), O('ccu-biz-analyst'));
  const s = r.checks.find((c) => c.key === 'schedule');
  assert.equal(s.status, 'conflict');
  assert.ok(s.travel.length >= 1);
  const week = weeklySchedule(P(), O('ccu-biz-analyst'), r);
  assert.ok(week.cells.some((c) => c.travel));
  assert.ok(!week.cells.some((c) => c.label.includes('..')), 'cell labels never double their full stop');
});

test('short travel within the buffer is not a conflict', () => {
  const r = scoreOpportunity(P(), O('lra-data-intern')); // 10 minutes away
  assert.equal(r.checks.find((c) => c.key === 'schedule').status, 'match');
});

test('classes are ignored for a role that starts after graduation', () => {
  const o = O('oct-fullstack');
  const week = weeklySchedule(P(), o);
  assert.equal(week.afterGrad, true);
  assert.ok(week.cells.every((c) => !c.cls));
});

test('the week grid marks each overlap and counts only real conflicts', () => {
  const o = O('chs-backend-intern');
  const week = weeklySchedule(P(), o);
  const overlaps = week.cells.filter((c) => c.overlap).map((c) => c.slot).sort();
  assert.deepEqual(overlaps, ['Thu-afternoon', 'Tue-afternoon']);
  assert.equal(week.conflicts, 2);
  assert.equal(week.cells.length, 15);
});

/* ---------- Eligibility analysis ---------- */

test('eligibility analysis keeps hard limits, preferences and unknowns apart', () => {
  for (const o of OPPORTUNITIES) {
    const a = eligibilityAnalysis(P(), o);
    const hardKeys = a.hard.map((c) => c.key).sort();
    assert.deepEqual(hardKeys, ['authorization', 'degree', 'graduation', 'hours', 'schedule']);
    assert.deepEqual(a.preferences.map((c) => c.key).sort(), ['goals', 'location', 'pay']);
    for (const u of a.unknown) assert.equal(u.status, 'unknown');
    for (const e of a.evidence) assert.ok(e.text && !/undefined|null/.test(e.text), `${o.id} ${e.topic}`);
  }
});

test('posting evidence only states what the listing gives', () => {
  const o = O('mgp-lab-intern');
  const topics = eligibilityAnalysis(P(), o).evidence.map((e) => e.topic);
  if (!o.pay) assert.ok(!topics.includes('Pay'));
  if (!o.hours) assert.ok(!topics.includes('Hours'));
  if (!o.schedule) assert.ok(!topics.includes('Schedule'));
});

/* ---------- Compensation ---------- */

test('pay is normalized from salary with the stated assumption', () => {
  const c = compensation(O('qsc-fin-analyst'));
  assert.equal(c.status, 'known');
  assert.equal(c.text.hourly, '$34.62 to $38.46');
  assert.equal(c.text.yearly, '$72,000 to $80,000');
  assert.ok(c.assumptions.some((a) => a.includes('2,080')));
});

test('hourly pay weekly and yearly figures follow the listed hours', () => {
  const c = compensation(O('lra-data-intern'));
  assert.equal(c.text.weekly, '$360 to $560');
  assert.equal(c.text.yearly, '$18,720 to $29,120');
});

test('missing pay or hours is never filled with a guess', () => {
  for (const o of OPPORTUNITIES) {
    const c = compensation(o);
    if (!o.pay) { assert.equal(c.status, 'unknown'); assert.equal(c.text, undefined); }
    else if (o.pay.type !== 'unpaid' && !o.hours) { assert.equal(c.status, 'partial'); assert.equal(c.text.weekly, 'Not enough information'); }
  }
});

/* ---------- Recruiter questions ---------- */

test('questions only come from genuinely missing or unclear details', () => {
  const full = recruiterQuestions(P(), O('kae-test-intern'));
  assert.deepEqual(full, [], 'a complete posting with no ambiguity needs no questions');
  for (const o of OPPORTUNITIES) {
    const r = scoreOpportunity(P(), o);
    const qs = recruiterQuestions(P(), o, r);
    if (!o.pay) assert.ok(qs.some((q) => q.id === 'pay'), `${o.id} asks about pay`);
    if (o.pay) assert.ok(!qs.some((q) => q.id === 'pay'), `${o.id} does not ask about listed pay`);
    if (!o.schedule) assert.ok(qs.some((q) => q.id === 'schedule'), `${o.id} asks about shifts`);
    assert.equal(new Set(qs.map((q) => q.id)).size, qs.length, 'no duplicate questions');
  }
});

test('a wide pay range question is optional and does not block readiness', () => {
  const o = O('lra-data-intern');
  const qs = recruiterQuestions(P(), o);
  assert.ok(qs.every((q) => !q.required));
  assert.equal(readinessReport(P(), o).level, 'ready');
});

/* ---------- Readiness ---------- */

test('readiness levels follow firm limits first, then open questions', () => {
  const lvl = (id, p = P()) => readinessReport(p, O(id)).level;
  assert.equal(lvl('qsc-fin-analyst'), 'not-recommended', 'eligibility conflict');
  assert.equal(lvl('chs-backend-intern'), 'resolve', 'schedule conflict');
  assert.equal(lvl('hlh-ux-intern'), 'questions', 'missing details');
  assert.equal(lvl('lra-data-intern'), 'ready');
  assert.equal(lvl('kae-test-intern'), 'tradeoffs', 'flexible preference miss only');
});

test('readiness reports carry a deadline relative to the fixed demo date', () => {
  assert.equal(daysUntil('2026-12-30'), 1);
  assert.equal(daysUntil('2026-12-28'), -1);
  for (const o of OPPORTUNITIES) {
    const rep = readinessReport(P(), o);
    assert.ok(rep.steps.some((s) => s.kind === 'urgent' || s.kind === 'info' || s.kind === 'blocker'), o.id);
    assert.ok(rep.headline.length > 0);
  }
});

/* ---------- Comparison and what if ---------- */

test('comparison scores each listing exactly as the main list does', () => {
  const ids = ['lra-data-intern', 'bps-swe-intern', 'kae-test-intern', 'qsc-fin-analyst'];
  const scores = scoreAll(P(), OPPORTUNITIES);
  for (const row of comparison(P(), ids.map(O))) assert.equal(row.result.score, scores.get(row.opp.id).score);
});

test('what if leaves the saved profile untouched and reports band changes', () => {
  const saved = P();
  const frozen = JSON.stringify(saved);
  const draft = P({ classes: saved.classes.filter((c) => !c.endsWith('afternoon')) });
  const impact = whatIf(saved, draft, OPPORTUNITIES);
  assert.equal(JSON.stringify(saved), frozen);
  const chs = impact.find((x) => x.id === 'chs-backend-intern');
  assert.equal(chs.before.score, AVAILABILITY_CAP);
  assert.equal(chs.after.score, 100);
  assert.equal(chs.bandChanged, true);
  assert.deepEqual(profileDiff(saved, draft), ['classes']);
  assert.deepEqual(profileDiff(saved, P()), []);
});

/* ---------- Scenarios ---------- */

test('every sample student is valid and has at least one strong fit', () => {
  assert.equal(SCENARIOS.length, 6);
  for (const s of SCENARIOS) {
    assert.deepEqual(sanitizeProfile(structuredClone(s.profile)), s.profile, `${s.id} survives sanitizing unchanged`);
    const scores = [...scoreAll(s.profile, OPPORTUNITIES).values()];
    assert.ok(scores.some((r) => r.score >= 80), `${s.id} has a strong fit`);
    assert.ok(scores.some((r) => r.eligibilityConflicts.length || r.availabilityConflicts.length), `${s.id} meets a firm limit somewhere`);
  }
});

test('a doctoral student only matches listings that accept a PhD', () => {
  const p = scen('doctoral');
  for (const o of OPPORTUNITIES) {
    const r = scoreOpportunity(p, o);
    if (o.degree && !o.degree.levels.includes('PhD')) assert.equal(r.checks.find((c) => c.key === 'degree').status, 'conflict', o.id);
  }
});

test('no listing is a Strong fit while any firm limit is in conflict, for every student', () => {
  for (const s of SCENARIOS) {
    for (const o of OPPORTUNITIES) {
      const r = scoreOpportunity(s.profile, o);
      if (r.eligibilityConflicts.length) assert.ok(r.score <= ELIGIBILITY_CAP, `${s.id} ${o.id}`);
      if (r.availabilityConflicts.length) assert.ok(r.score <= AVAILABILITY_CAP, `${s.id} ${o.id}`);
    }
  }
});

/* ---------- Storage ---------- */

test('version 1 saved lists migrate into the tracker', () => {
  const mem = new Map([[STORAGE_KEY, JSON.stringify({ saved: ['lra-data-intern', 'sbm-marketing'], dismissed: ['sbm-marketing'], profile: SAMPLE_PROFILE })]]);
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
  const s = loadState(storage);
  assert.deepEqual(s.tracker, { 'lra-data-intern': 'saved' }, 'dismissed items are not tracked');
  assert.deepEqual(s.profile.jobBlocks, []);
  assert.equal(s.profile.authorization, 'no-sponsorship');
});

test('storage repairs bad tracker stages, compare overflow and overlapping blocks', () => {
  const mem = new Map([[STORAGE_KEY, JSON.stringify({
    tracker: { 'lra-data-intern': 'hired', 'kae-test-intern': 'interview' },
    compare: ['a', 'b', 'c', 'd', 'e', 'f'],
    profile: { ...SAMPLE_PROFILE, jobBlocks: ['Mon-morning', 'Tue-evening', 'Sat-noon'], authorization: 'alien' },
  })]]);
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
  const s = loadState(storage);
  assert.deepEqual(s.tracker, { 'kae-test-intern': 'interview' });
  assert.equal(s.compare.length, MAX_COMPARE);
  assert.deepEqual(s.profile.jobBlocks, ['Tue-evening'], 'a class wins over a job in the same block, unknown slots dropped');
  assert.equal(s.profile.authorization, 'no-sponsorship');
  assert.equal(saveState(s, storage), true);
});

test('real postings: a missing deadline or start reads Not listed and never counts as closed', () => {
  assert.equal(formatDay(null), 'Not listed');
  assert.equal(daysUntil(null), null);
  const o = { ...OPPORTUNITIES[0], id: 'real-x', real: true, deadline: null, start: null, recruiter: null };
  const rep = readinessReport(SAMPLE_PROFILE, o, undefined);
  assert.ok(!rep.steps.some((s) => s.kind === 'blocker' && /deadline/i.test(s.text)));
  assert.ok(rep.steps.some((s) => /does not list a deadline/.test(s.text)));
  const ev = postingEvidence(o);
  assert.equal(ev.find((e) => e.topic === 'Deadline').text, 'Not listed');
  assert.equal(ev.find((e) => e.topic === 'Start').text, 'Not listed');
});
