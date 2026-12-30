// Decision intelligence built on top of the scoring results. Every function is pure and
// only restates what the fictional posting says or what the student entered. Nothing here
// invents employer facts: when the posting is silent, the output says so.
import { DAYS, DAY_NAMES, BLOCKS, BLOCK_HOURS, DEMO_DATE, TRACKER_STAGES, POSTING_AUTH, IS_LIVE } from './data.js';
import {
  hourlyRange, describePay, describeHours, formatMonth, onsiteShifts, scoreOpportunity, HOURS_PER_YEAR, degreeName,
} from './scoring.js';

const wholeMoney = (n) => `$${Math.round(n).toLocaleString('en-US')}`;
const money2 = (n) => `$${Number(n).toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
const range = (a, b, f) => (a === b ? f(a) : `${f(a)} to ${f(b)}`);

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function formatDay(iso) {
  if (!iso) return 'Not listed';
  const [y, m, d] = iso.split('-').map(Number);
  return `${SHORT_MONTHS[m - 1]} ${d}, ${y}`;
}

export function daysUntil(iso, from = DEMO_DATE) {
  if (!iso) return null;
  const a = Date.UTC(...from.split('-').map((n, i) => (i === 1 ? n - 1 : +n)));
  const b = Date.UTC(...iso.split('-').map((n, i) => (i === 1 ? n - 1 : +n)));
  return Math.round((b - a) / 86400000);
}

/* ---------------- Weekly schedule ---------------- */

/** Cell by cell picture of the week: classes, current job, shifts, overlaps and tight trips. */
export function weeklySchedule(profile, opp, result = scoreOpportunity(profile, opp)) {
  const sched = result.checks.find((c) => c.key === 'schedule');
  const shifts = new Set(opp.schedule?.shifts || []);
  const onsite = onsiteShifts(opp);
  const onsiteSet = new Set(onsite || []);
  const afterGrad = opp.start && profile.gradMonth < opp.start;
  const classes = new Set(afterGrad ? [] : profile.classes);
  const jobs = new Set(profile.jobBlocks || []);
  const travel = new Map((sched.travel || []).map((t) => [t.shift, t]));
  const cells = [];
  for (const block of BLOCKS) {
    for (const day of DAYS) {
      const slot = `${day}-${block}`;
      const cell = {
        slot, day, block, dayName: DAY_NAMES[day], hours: BLOCK_HOURS[block],
        cls: classes.has(slot), job: jobs.has(slot), shift: shifts.has(slot), onsite: onsiteSet.has(slot),
        travel: travel.get(slot) || null,
      };
      cell.overlap = cell.shift && (cell.cls || cell.job);
      cell.conflict = cell.overlap || Boolean(cell.travel);
      cell.label = describeCell(cell, opp);
      cells.push(cell);
    }
  }
  const onsiteDays = new Set((onsite || []).map((s) => s.split('-')[0]));
  const tripHours = opp.travelMinutes && opp.city === profile.city ? (onsiteDays.size * 2 * opp.travelMinutes) / 60 : 0;
  return {
    cells,
    flexible: Boolean(opp.schedule?.flexible),
    unknown: !opp.schedule,
    afterGrad: Boolean(afterGrad),
    onsiteUnknown: onsite === null,
    onsiteDays: [...onsiteDays],
    tripHours: Math.round(tripHours * 10) / 10,
    workHours: opp.hours,
    conflicts: cells.filter((c) => c.conflict).length,
  };
}

function describeCell(c, opp) {
  const parts = [];
  if (c.cls) parts.push('class');
  if (c.job) parts.push('current job');
  if (c.shift) parts.push(c.onsite ? `${opp.employer} shift in person` : `${opp.employer} shift`);
  let text = `${c.dayName} ${c.block}, ${c.hours}: ${parts.length ? parts.join(' and ') : 'free'}`;
  if (c.overlap) text += '. Conflict: the shift overlaps';
  if (c.travel) return `${text}. Travel conflict: ${c.travel.detail}`;
  return `${text}.`;
}

/* ---------------- Eligibility analysis ---------------- */

/** Splits the decision into hard constraints, flexible preferences, posting evidence and unknowns. */
export function eligibilityAnalysis(profile, opp, result = scoreOpportunity(profile, opp)) {
  const all = [...result.gates, ...result.checks];
  const hard = all.filter((c) => c.eligibility || c.availability).map((c) => ({ ...c, kind: c.eligibility ? 'Eligibility' : 'Availability' }));
  const preferences = all.filter((c) => !c.eligibility && !c.availability);
  const unknown = all.filter((c) => c.status === 'unknown');
  return { hard, preferences, evidence: postingEvidence(opp), unknown };
}

/** Exactly what the posting states, one line per fact, with nothing inferred. Missing facts read Not listed. */
export function postingEvidence(o) {
  const out = [];
  if (o.degree) {
    const majors = o.degree.majors === 'any' ? 'any major' : `${o.degree.majorsRequired ? 'requires' : 'prefers'} ${o.degree.majors.join(', ')}`;
    out.push({ topic: 'Degree', text: `${o.degree.levels.map(degreeName).join(' or ')}, ${majors}` });
  }
  if (o.grad) out.push({ topic: 'Graduation', text: o.gradStated ? `The posting says: "${o.gradStated}"` : `${formatMonth(o.grad.from)} to ${formatMonth(o.grad.to)}` });
  if (o.workAuth) out.push({ topic: 'Work authorization', text: POSTING_AUTH[o.workAuth] });
  if (o.workMode) out.push({ topic: 'Work mode', text: o.workMode === 'remote' ? 'Remote' : `${o.workMode === 'hybrid' ? 'Hybrid' : 'On site'} in ${o.city || 'a city the posting does not name'}${o.onsiteDays ? `, in person on ${o.onsiteDays.map((d) => DAY_NAMES[d]).join(' and ')}` : ''}` });
  if (o.pay) out.push({ topic: 'Pay', text: describePay(o.pay) });
  for (const [k, topic] of [['pay', 'Pay'], ['degree', 'Degree'], ['authorization', 'Work authorization'], ['hours', 'Hours']]) {
    if (o.notes?.[k] && !out.some((e) => e.topic === topic)) out.push({ topic, text: o.notes[k] });
  }
  if (o.hours) out.push({ topic: 'Hours', text: describeHours(o.hours) });
  if (o.schedule) out.push({ topic: 'Schedule', text: o.schedule.flexible ? 'Flexible, set by the student' : o.schedule.shifts.map((s) => s.replace('-', ' ')).join(', ') });
  if (o.real && !o.workMode && o.location) out.push({ topic: 'Location', text: `${o.location}. Work mode not listed` });
  out.push({ topic: 'Start', text: formatMonth(o.start) });
  out.push({ topic: 'Deadline', text: formatDay(o.deadline) });
  return out;
}

/* ---------------- Compensation ---------------- */

/** Normalizes pay to hourly, weekly and yearly figures, and says which assumption each uses. */
export function compensation(opp) {
  const r = hourlyRange(opp.pay);
  if (!opp.pay) return { status: 'unknown', note: opp.notes?.pay ? `${opp.notes.pay} There is no single rate for this role, so FitCheck cannot normalize it.` : 'The posting does not list pay, so FitCheck cannot compare it.' };
  if (opp.pay.type === 'unpaid') return { status: 'unpaid', hourly: { min: 0, max: 0 }, note: 'Unpaid. There is nothing to normalize.' };
  const out = { status: 'known', hourly: r, listed: describePay(opp.pay), assumptions: [] };
  if (opp.pay.type === 'annual') out.assumptions.push(`Hourly figure converts the listed salary at ${HOURS_PER_YEAR.toLocaleString('en-US')} hours a year.`);
  if (opp.hours) {
    out.weekly = { min: r.min * opp.hours.min, max: r.max * opp.hours.max };
    out.assumptions.push(`Weekly figure uses the listed ${describeHours(opp.hours)}.`);
    out.yearly = opp.pay.type === 'annual' ? { min: opp.pay.min, max: opp.pay.max } : { min: out.weekly.min * 52, max: out.weekly.max * 52 };
    if (opp.pay.type !== 'annual') out.assumptions.push('Yearly figure assumes those hours every week for 52 weeks. Most internships are shorter.');
  } else {
    out.status = 'partial';
    out.assumptions.push('The posting does not list weekly hours, so weekly and yearly pay cannot be worked out.');
  }
  out.text = {
    hourly: range(r.min, r.max, money2),
    weekly: out.weekly ? range(out.weekly.min, out.weekly.max, wholeMoney) : 'Not enough information',
    yearly: out.yearly ? range(out.yearly.min, out.yearly.max, wholeMoney) : 'Not enough information',
  };
  return out;
}

/* ---------------- Recruiter questions ---------------- */

/** Questions for genuinely missing or ambiguous posting details, most important first. */
export function recruiterQuestions(profile, opp, result = scoreOpportunity(profile, opp)) {
  const q = [];
  // required: the answer could change whether the student should apply. Optional ones are nice to know.
  const add = (id, topic, question, why, required = true) => q.push({ id, topic, question, why, required });
  const st = (k) => [...result.gates, ...result.checks].find((c) => c.key === k).status;
  if (st('authorization') === 'unknown') add('auth', 'Work authorization', 'Is this role open to students who will need visa sponsorship?', 'The posting does not say, and you said you will need sponsorship.');
  if (!opp.degree) add('degree', 'Eligibility', `Which degree levels and majors are eligible? I am a ${degreeName(profile.degreeLevel)} student in ${profile.major}.`, 'The posting lists no degree or major requirements.');
  else if (opp.degree.majors !== 'any' && !opp.degree.majorsRequired && !opp.degree.majors.includes(profile.major)) add('major', 'Eligibility', `The posting prefers ${opp.degree.majors.join(', ')}. Would a ${profile.major} major be considered?`, 'Your major is not on the preferred list, but the posting does not say it is required.');
  if (!opp.grad) add('grad', 'Eligibility', `Which graduation dates are you hiring for? I graduate in ${formatMonth(profile.gradMonth)}.`, 'The posting does not give a graduation window.');
  if (!opp.pay) add('pay', 'Pay', 'What is the hourly pay or stipend for this role?', 'The posting does not list pay.');
  else if (opp.pay.type !== 'unpaid' && opp.pay.max > opp.pay.min * 1.15) add('payrange', 'Pay', `What decides where an offer falls in the ${describePay(opp.pay)} range?`, 'The pay range is wide.', false);
  if (!opp.hours) add('hours', 'Hours', `How many hours a week does this role expect? I can work up to ${profile.maxHours}.`, 'The posting does not list weekly hours.');
  else if (opp.hours.min <= profile.maxHours && opp.hours.max > profile.maxHours) add('hourscap', 'Hours', `Could this role be capped at ${profile.maxHours} hours a week during the semester?`, `The posting says ${describeHours(opp.hours)}, and your firm limit is ${profile.maxHours}.`);
  if (!opp.schedule) add('schedule', 'Schedule', 'Which days and times are the shifts? I have classes at set times each week.', 'The posting does not give a schedule, so class conflicts cannot be checked.');
  if (!opp.workMode) add('mode', 'Location', 'Is this role remote, hybrid or on site?', 'The posting does not say.');
  else if (opp.workMode === 'hybrid' && !opp.onsiteDays) add('onsite', 'Location', 'Which days are in the office?', 'The posting says hybrid but not which days are in person.');
  const travel = result.checks.find((c) => c.key === 'schedule').travel || [];
  if (travel.length) add('travel', 'Schedule', `Could the ${travel.map((t) => t.shift.replace('-', ' ')).join(' and ')} shift start about ${opp.travelMinutes} minutes later so I can travel from class?`, travel[0].detail);
  return q;
}

/* ---------------- Readiness ---------------- */

/** A short report: where the student stands with this listing and the next steps that follow. */
export function readinessReport(profile, opp, stage, result = scoreOpportunity(profile, opp)) {
  const questions = recruiterQuestions(profile, opp, result);
  const required = questions.filter((q) => q.required);
  const days = daysUntil(opp.deadline);
  const steps = [];
  let level;
  if (result.eligibilityConflicts.length) {
    level = 'not-recommended';
    for (const c of result.eligibilityConflicts) steps.push({ kind: 'blocker', text: `${c.label}: ${c.detail}` });
    steps.push({ kind: 'action', text: 'Only apply if the recruiter confirms the requirement is flexible.' });
  } else if (result.availabilityConflicts.length) {
    level = 'resolve';
    for (const c of result.availabilityConflicts) steps.push({ kind: 'blocker', text: `${c.label}: ${c.detail}` });
    steps.push({ kind: 'action', text: 'Ask the recruiter whether the schedule or hours can change before you apply.' });
  } else if (required.length) {
    level = 'questions';
  } else if (result.checks.some((c) => !c.eligibility && !c.availability && c.status === 'conflict')) {
    level = 'tradeoffs';
  } else {
    level = 'ready';
  }
  for (const q of questions) steps.push({ kind: q.required ? 'question' : 'optional', text: `${q.required ? 'Ask' : 'Optional, ask'}: ${q.question}` });
  for (const c of result.checks.filter((x) => !x.eligibility && !x.availability && x.status !== 'match' && x.status !== 'unknown')) {
    steps.push({ kind: 'decide', text: `Decide whether this is acceptable. ${c.label}: ${c.detail}` });
  }
  const when = IS_LIVE ? 'today' : 'the demo date';
  if (days === null) steps.push({ kind: 'info', text: 'The posting does not list a deadline. Open roles can close without notice, so apply while it is still posted.' });
  else if (days < 0) steps.unshift({ kind: 'blocker', text: `The deadline was ${formatDay(opp.deadline)}, ${-days} days before ${when}.` });
  else if (IS_LIVE) steps.push({ kind: days <= 14 ? 'urgent' : 'info', text: `Apply by ${formatDay(opp.deadline)}, ${days} days from today.` });
  else steps.push({ kind: days <= 14 ? 'urgent' : 'info', text: `Apply by ${formatDay(opp.deadline)}, ${days} days after the demo date of ${formatDay(DEMO_DATE)}.` });
  if (level === 'ready' || level === 'tradeoffs') steps.push({ kind: 'action', text: stage === 'ready' || stage === 'applied' || stage === 'interview' ? 'Tracked as ready. Prepare your materials for this posting.' : 'Move it to Ready to apply in your tracker.' });
  const headline = {
    'not-recommended': 'Not recommended yet: an eligibility requirement does not match',
    resolve: 'Resolve the schedule conflict before applying',
    questions: `Nearly ready: ${required.length} question${required.length === 1 ? '' : 's'} for the recruiter first`,
    tradeoffs: 'Ready if you accept the trade offs below',
    ready: 'Ready to apply',
  }[level];
  return { level, headline, steps, questions, required, days, stage: TRACKER_STAGES.find((s) => s.id === stage) || null };
}

/* ---------------- Comparison ---------------- */

export function comparison(profile, opps) {
  return opps.map((o) => {
    const result = scoreOpportunity(profile, o);
    return { opp: o, result, pay: compensation(o), schedule: weeklySchedule(profile, o, result), questions: recruiterQuestions(profile, o, result) };
  });
}

/* ---------------- What if ---------------- */

/** Scores a draft profile against the saved one without changing anything. */
export function whatIf(saved, draft, opps) {
  return opps.map((o) => {
    const before = scoreOpportunity(saved, o);
    const after = scoreOpportunity(draft, o);
    return { id: o.id, before, after, delta: after.score - before.score, bandChanged: before.band.id !== after.band.id };
  });
}

export function profileDiff(a, b) {
  const keys = ['degreeLevel', 'major', 'gradMonth', 'city', 'willingToRelocate', 'minHourly', 'maxHours', 'authorization'];
  const out = keys.filter((k) => a[k] !== b[k]);
  for (const k of ['types', 'fields', 'workModes', 'classes', 'jobBlocks']) {
    if ([...(a[k] || [])].sort().join() !== [...(b[k] || [])].sort().join()) out.push(k);
  }
  return out;
}
