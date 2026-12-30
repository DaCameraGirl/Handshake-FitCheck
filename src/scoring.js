// Deterministic compatibility scoring. Pure functions only: same profile + same listing = same result.
import { DAY_NAMES, OPPORTUNITY_TYPES, BLOCKS, TRAVEL_BUFFER, POSTING_AUTH } from './data.js';

// Every weight is even, so half points are whole numbers and the shown points always add up to the score.
export const WEIGHTS = { degree: 20, graduation: 16, location: 14, pay: 16, hours: 10, schedule: 14, goals: 10 };
export const CHECK_LABELS = {
  authorization: 'Work authorization',
  degree: 'Degree and major', graduation: 'Graduation date', location: 'Work mode and location',
  pay: 'Pay', hours: 'Weekly hours', schedule: 'Class schedule', goals: 'Career goals',
};
export const CREDIT = { match: 1, partial: 0.5, unknown: 0.5, conflict: 0 };
export const ELIGIBILITY_KEYS = ['degree', 'graduation'];
export const ELIGIBILITY_CAP = 35;
// Firm availability: weekly hours and class times are limits, not preferences.
// Location, pay and goals stay flexible preferences that only lower the score.
export const AVAILABILITY_KEYS = ['hours', 'schedule'];
// Highest score a listing can show while it goes past firm availability. 79 is the top of Good fit.
export const AVAILABILITY_CAP = 79;
export const HOURS_PER_YEAR = 2080;

export const BANDS = [
  { min: 80, id: 'strong', label: 'Strong fit' },
  { min: 60, id: 'good', label: 'Good fit' },
  { min: 40, id: 'partial', label: 'Partial fit' },
  { min: 0, id: 'low', label: 'Low fit' },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function monthIndex(ym) {
  const [y, m] = String(ym).split('-').map(Number);
  return y * 12 + (m - 1);
}
export function formatMonth(ym) {
  if (!ym) return 'Not listed';
  const [y, m] = String(ym).split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}
const money = (n) => `$${Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
const oppTypeLabel = (id) => (OPPORTUNITY_TYPES.find((t) => t.id === id) || { label: id }).label.toLowerCase();
function slotLabel(slot) {
  const [d, b] = slot.split('-');
  return `${DAY_NAMES[d]} ${b}`;
}
function listJoin(items, word = 'and') {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} ${word} ${items[items.length - 1]}`;
}
/** "Bachelor's", "Master's", "PhD" */
export function degreeName(level) {
  return level === 'PhD' ? 'PhD' : `${level}'s`;
}

/** Hourly range for a listing, or null when unknown. Unpaid returns {min:0,max:0}. */
export function hourlyRange(pay) {
  if (!pay) return null;
  if (pay.type === 'unpaid') return { min: 0, max: 0 };
  if (pay.type === 'annual') {
    return { min: Math.round((pay.min / HOURS_PER_YEAR) * 100) / 100, max: Math.round((pay.max / HOURS_PER_YEAR) * 100) / 100 };
  }
  return { min: pay.min, max: pay.max };
}

export function describePay(pay) {
  if (!pay) return 'Not listed';
  if (pay.type === 'unpaid') return 'Unpaid';
  const unit = pay.type === 'annual' ? ' a year' : ' an hour';
  return pay.min === pay.max ? `${money(pay.min)}${unit}` : `${money(pay.min)} to ${money(pay.max)}${unit}`;
}

export function describeHours(hours) {
  if (!hours) return 'Not listed';
  return hours.min === hours.max ? `${hours.min} hours a week` : `${hours.min} to ${hours.max} hours a week`;
}

function check(key, status, detail, extra = {}) {
  return {
    key, label: CHECK_LABELS[key], status, detail, weight: WEIGHTS[key] ?? 0,
    eligibility: ELIGIBILITY_KEYS.includes(key) || key === 'authorization',
    availability: AVAILABILITY_KEYS.includes(key),
    gate: key === 'authorization',
    ...extra,
  };
}

/**
 * Work authorization is a gate, not a scored check: it earns no points, but a stated
 * conflict caps the score like any other eligibility conflict. FitCheck only compares
 * the student's own answer with the posting's own words.
 */
export function checkAuthorization(p, o) {
  const needs = p.authorization === 'needs-sponsorship';
  if (!o.workAuth) {
    return needs
      ? check('authorization', 'unknown', 'The posting does not say whether it can sponsor work visas. Ask before you apply.')
      : check('authorization', 'match', 'You said you do not need sponsorship, so the posting not mentioning it does not limit you.');
  }
  if (o.workAuth === 'no-sponsorship' && needs) {
    return check('authorization', 'conflict', 'The posting says it cannot sponsor work visas. You said you will need sponsorship.');
  }
  if (needs) return check('authorization', 'match', 'The posting says it is open to students who need sponsorship.');
  return check('authorization', 'match', `The posting says: ${POSTING_AUTH[o.workAuth].toLowerCase()}. You do not need sponsorship.`);
}

export function checkDegree(p, o) {
  const d = o.degree;
  if (!d) return check('degree', 'unknown', 'The employer did not list degree or major requirements. Confirm with them before applying.');
  if (!d.levels.includes(p.degreeLevel)) {
    return check('degree', 'conflict', `This role accepts ${listJoin(d.levels.map(degreeName), 'or')} students. Your profile says ${degreeName(p.degreeLevel)}.`);
  }
  if (d.majors === 'any') return check('degree', 'match', `Open to ${degreeName(p.degreeLevel)} students in any major.`);
  if (d.majors.includes(p.major)) return check('degree', 'match', `${degreeName(p.degreeLevel)} in ${p.major} is listed as eligible.`);
  if (d.majorsRequired) {
    return check('degree', 'conflict', `Requires a major in ${listJoin(d.majors, 'or')}. Your major, ${p.major}, is not on that list.`);
  }
  return check('degree', 'partial', `Prefers ${listJoin(d.majors, 'or')} majors. ${p.major} is not listed, but it is not required.`);
}

export function checkGraduation(p, o) {
  if (!o.grad) return check('graduation', 'unknown', 'The employer did not say which graduation dates it accepts. Do not assume you qualify.');
  const g = monthIndex(p.gradMonth);
  const window = `${formatMonth(o.grad.from)} to ${formatMonth(o.grad.to)}`;
  if (g >= monthIndex(o.grad.from) && g <= monthIndex(o.grad.to)) {
    return check('graduation', 'match', `You graduate ${formatMonth(p.gradMonth)}, inside the accepted window of ${window}.`);
  }
  const side = g < monthIndex(o.grad.from) ? 'before' : 'after';
  return check('graduation', 'conflict', `You graduate ${formatMonth(p.gradMonth)}, ${side} the accepted window of ${window}.`);
}

export function checkLocation(p, o) {
  if (!o.workMode) return check('location', 'unknown', 'The employer did not say whether this role is remote, hybrid or on site.');
  const modeLabel = { remote: 'remote', hybrid: 'hybrid', onsite: 'on site' }[o.workMode];
  if (!p.workModes.includes(o.workMode)) {
    const wanted = p.workModes.length ? listJoin(p.workModes.map((m) => ({ remote: 'remote', hybrid: 'hybrid', onsite: 'on site' }[m])), 'or') : 'no work modes';
    return check('location', 'conflict', `This role is ${modeLabel}. You asked for ${wanted}.`);
  }
  if (o.workMode === 'remote') return check('location', 'match', 'Fully remote, which you accept.');
  if (!o.city) return check('location', 'unknown', `${modeLabel[0].toUpperCase()}${modeLabel.slice(1)}, but the posting does not name a city.`);
  if (o.city === p.city) return check('location', 'match', `${modeLabel[0].toUpperCase()}${modeLabel.slice(1)} in ${o.city}, your home city.`);
  if (p.willingToRelocate) return check('location', 'partial', `${modeLabel[0].toUpperCase()}${modeLabel.slice(1)} in ${o.city}. You said you would relocate.`);
  return check('location', 'conflict', `${modeLabel[0].toUpperCase()}${modeLabel.slice(1)} in ${o.city}, and you are not open to relocating from ${p.city}.`);
}

export function checkPay(p, o) {
  const r = hourlyRange(o.pay);
  if (!r) return check('pay', 'unknown', 'The employer did not list pay. Ask before you commit your time.');
  const target = Number(p.minHourly) || 0;
  const shown = o.pay.type === 'annual' ? `${describePay(o.pay)} (about ${money(r.min)}${r.max !== r.min ? ` to ${money(r.max)}` : ''} an hour)` : describePay(o.pay);
  if (o.pay.type === 'unpaid' && target > 0) return check('pay', 'conflict', `Unpaid. Your minimum is ${money(target)} an hour.`);
  if (r.min >= target) return check('pay', 'match', `${shown} meets your ${money(target)} an hour minimum.`);
  if (r.max >= target) return check('pay', 'partial', `${shown}. Only the top of the range meets your ${money(target)} an hour minimum.`);
  return check('pay', 'conflict', `${shown} is below your ${money(target)} an hour minimum.`);
}

export function checkHours(p, o) {
  if (!o.hours) return check('hours', 'unknown', 'The employer did not list weekly hours.');
  const cap = Number(p.maxHours) || 0;
  if (o.hours.max <= cap) return check('hours', 'match', `${describeHours(o.hours)}, within your ${cap} hour limit.`);
  if (o.hours.min <= cap) return check('hours', 'partial', `${describeHours(o.hours)}. Weeks above ${cap} hours would go past your firm ${cap} hour limit.`);
  return check('hours', 'conflict', `${describeHours(o.hours)}, more than your firm ${cap} hour limit.`);
}

export function checkSchedule(p, o) {
  const s = o.schedule;
  if (!s) return check('schedule', 'unknown', 'The employer did not share when shifts happen, so class conflicts cannot be checked.');
  if (s.flexible) return check('schedule', 'match', 'Flexible hours you set yourself, so classes are not a problem.');
  const afterGrad = o.start && monthIndex(p.gradMonth) < monthIndex(o.start);
  const jobs = new Set(p.jobBlocks || []);
  if (afterGrad && jobs.size === 0) {
    return check('schedule', 'match', `Starts ${formatMonth(o.start)}, after you graduate in ${formatMonth(p.gradMonth)}, so your current classes will be finished.`);
  }
  const classes = new Set(afterGrad ? [] : p.classes);
  const classClash = s.shifts.filter((slot) => classes.has(slot));
  const jobClash = s.shifts.filter((slot) => jobs.has(slot));
  const travel = travelConflicts(p, o).filter((t) => !classes.has(t.shift) && !jobs.has(t.shift));
  const parts = [];
  if (classClash.length) parts.push(`${classClash.length} of ${s.shifts.length} shifts overlap your classes: ${listJoin(classClash.map(slotLabel))}.`);
  if (jobClash.length) parts.push(`${jobClash.length} of ${s.shifts.length} shifts overlap your current job: ${listJoin(jobClash.map(slotLabel))}.`);
  for (const t of travel) parts.push(t.detail);
  const extra = { classClash, jobClash, travel };
  if (!parts.length) {
    const what = jobs.size ? 'your classes, your current job and travel time' : 'all of your classes';
    return check('schedule', 'match', `Shifts on ${listJoin(s.shifts.map(slotLabel))} avoid ${what}.`, extra);
  }
  // Class times, current job hours and travel are firm, so any clash is a conflict, not a partial fit.
  return check('schedule', 'conflict', parts.join(' '), extra);
}

const BLOCK_EDGES = { 'morning|afternoon': '12 PM', 'afternoon|evening': '5 PM' };

/** Which shift days need a trip to the workplace. Null means the posting does not say. */
export function onsiteShifts(o) {
  if (!o.schedule || o.schedule.flexible || o.workMode === 'remote' || !o.workMode) return [];
  if (o.workMode === 'onsite') return o.schedule.shifts;
  if (!o.onsiteDays) return null;
  return o.schedule.shifts.filter((slot) => o.onsiteDays.includes(slot.split('-')[0]));
}

/**
 * A trip conflict happens when an in person shift sits right before or after a class or
 * current job block on the same day and the one way trip is longer than TRAVEL_BUFFER.
 */
export function travelConflicts(p, o) {
  const shifts = onsiteShifts(o);
  if (!shifts || !shifts.length || o.travelMinutes == null || o.travelMinutes <= TRAVEL_BUFFER || o.city !== p.city) return [];
  const busy = new Map([...(p.classes || []).map((c) => [c, 'class']), ...(p.jobBlocks || []).map((j) => [j, 'current job'])]);
  const out = [];
  for (const shift of shifts) {
    const [day, block] = shift.split('-');
    const i = BLOCKS.indexOf(block);
    const before = BLOCKS[i - 1] && `${day}-${BLOCKS[i - 1]}`;
    const after = BLOCKS[i + 1] && `${day}-${BLOCKS[i + 1]}`;
    if (before && busy.has(before)) {
      out.push({ shift, other: before, detail: `On ${DAY_NAMES[day]} your ${busy.get(before)} ends at ${BLOCK_EDGES[`${BLOCKS[i - 1]}|${block}`]} and this shift starts then, about ${o.travelMinutes} minutes away.` });
    } else if (after && busy.has(after)) {
      out.push({ shift, other: after, detail: `On ${DAY_NAMES[day]} this shift ends at ${BLOCK_EDGES[`${block}|${BLOCKS[i + 1]}`]} when your ${busy.get(after)} starts, about ${o.travelMinutes} minutes away.` });
    }
  }
  return out;
}

export function checkGoals(p, o) {
  const overlap = o.fields.filter((f) => p.fields.includes(f));
  const typeWanted = p.types.includes(o.type);
  if (overlap.length && typeWanted) return check('goals', 'match', `Matches your interest in ${listJoin(overlap)}.`);
  if (overlap.length) return check('goals', 'partial', `Matches ${listJoin(overlap)}, but you are not looking for ${oppTypeLabel(o.type)} roles right now.`);
  return check('goals', 'conflict', `Focused on ${listJoin(o.fields)}, which is not one of your career goals.`);
}

const UNKNOWN_TAIL = {
  pay: 'It does not give one rate for this role, so FitCheck cannot compare it with your minimum.',
  degree: 'It does not set one requirement, so confirm it for the project you are offered.',
  authorization: 'Confirm your situation with the employer before you apply.',
  hours: 'It does not give a number of hours a week.',
};
const CHECKS = [checkDegree, checkGraduation, checkLocation, checkPay, checkHours, checkSchedule, checkGoals];

export function bandFor(score) {
  return BANDS.find((b) => score >= b.min);
}

/** Full, explainable fit result for one listing. */
export function scoreOpportunity(profile, opp) {
  // A posting can state a fact in words that varies by project (pay "up to" a rate, several degree levels).
  // That stays unknown for scoring, but the reason quotes what the posting does say.
  const noted = (c) => (c.status === 'unknown' && opp.notes?.[c.key] ? { ...c, varies: true, detail: `${opp.notes[c.key]} ${UNKNOWN_TAIL[c.key] || ''}`.trim() } : c);
  const checks = CHECKS.map((fn) => noted(fn(profile, opp)));
  const gates = [noted(checkAuthorization(profile, opp))];
  const raw = Math.round(checks.reduce((sum, c) => sum + c.weight * CREDIT[c.status], 0));
  const eligibilityConflicts = [...gates, ...checks].filter((c) => c.eligibility && c.status === 'conflict');
  // Any firm availability check that is not fully met (conflict, or a range that can go past the limit).
  const availabilityConflicts = checks.filter((c) => c.availability && (c.status === 'conflict' || c.status === 'partial'));
  const missing = [...gates, ...checks].filter((c) => c.status === 'unknown');
  let score = raw;
  let capReason = null;
  if (eligibilityConflicts.length && raw > ELIGIBILITY_CAP) {
    score = ELIGIBILITY_CAP;
    capReason = 'eligibility';
  } else if (availabilityConflicts.length && raw > AVAILABILITY_CAP) {
    score = AVAILABILITY_CAP;
    capReason = 'availability';
  }
  const capped = capReason !== null;
  const knownWeight = checks.filter((c) => c.status !== 'unknown').reduce((s, c) => s + c.weight, 0);
  return {
    id: opp.id,
    score,
    raw,
    capped,
    capReason,
    band: bandFor(score),
    checks,
    gates,
    eligibilityConflicts,
    availabilityConflicts,
    missing,
    confirmedShare: knownWeight, // weights sum to 100, so this is a percent
    matches: checks.filter((c) => c.status === 'match'),
  };
}

export function scoreAll(profile, opps) {
  const out = new Map();
  for (const o of opps) out.set(o.id, scoreOpportunity(profile, o));
  return out;
}

const payKey = (o) => {
  const r = hourlyRange(o.pay);
  return r ? r.max : -1;
};

export const SORTS = {
  fit: { label: 'Best fit', cmp: (a, b, s) => s.get(b.id).score - s.get(a.id).score || a.title.localeCompare(b.title) },
  pay: { label: 'Highest pay', cmp: (a, b, s) => payKey(b) - payKey(a) || s.get(b.id).score - s.get(a.id).score },
  deadline: { label: 'Deadline soonest', cmp: (a, b) => (a.deadline ? 0 : 1) - (b.deadline ? 0 : 1) || String(a.deadline).localeCompare(String(b.deadline)) || a.title.localeCompare(b.title) },
  title: { label: 'Title A to Z', cmp: (a, b) => a.title.localeCompare(b.title) },
  newest: { label: 'Newest posted', cmp: (a, b) => b.posted.localeCompare(a.posted) || a.title.localeCompare(b.title) },
};

export const DEFAULT_FILTERS = { query: '', types: [], modes: [], minScore: 0, hideIneligible: false, hideSchedule: false, completeOnly: false };

export function matchesFilters(opp, result, f) {
  if (f.query) {
    const hay = [opp.title, opp.employer, opp.city || 'remote', opp.workMode, ...opp.fields, opp.summary].join(' ').toLowerCase();
    const words = f.query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.every((w) => hay.includes(w))) return false;
  }
  if (f.types.length && !f.types.includes(opp.type)) return false;
  if (f.modes.length && !f.modes.includes(opp.workMode)) return false;
  if (result.score < f.minScore) return false;
  if (f.hideIneligible && result.eligibilityConflicts.length) return false;
  if (f.hideSchedule && result.availabilityConflicts.length) return false;
  if (f.completeOnly && result.missing.length) return false;
  return true;
}

export function selectOpportunities(opps, scores, filters, sortKey) {
  const sort = SORTS[sortKey] || SORTS.fit;
  return opps.filter((o) => matchesFilters(o, scores.get(o.id), filters)).sort((a, b) => sort.cmp(a, b, scores));
}
