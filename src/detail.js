// HTML builders for the opportunity detail panel and its tabs. Every value that comes from
// data or from the student is escaped. Builders return strings, app.js wires the events.
import { OPPORTUNITY_TYPES, WORK_MODES, DAYS, DAY_NAMES, BLOCKS, BLOCK_HOURS, TRACKER_STAGES, DEMO_DATE, IS_LIVE } from './data.js';
import { describePay, describeHours, formatMonth, degreeName, ELIGIBILITY_CAP, AVAILABILITY_CAP, CREDIT } from './scoring.js';
import { weeklySchedule, eligibilityAnalysis, compensation, recruiterQuestions, readinessReport, formatDay } from './insights.js';

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const typeLabel = (id) => OPPORTUNITY_TYPES.find((t) => t.id === id)?.label || id;
export const modeLabel = (id) => WORK_MODES.find((m) => m.id === id)?.label || 'Work mode not listed';

export const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'schedule', label: 'Schedule' },
  { id: 'eligibility', label: 'Eligibility' },
  { id: 'pay', label: 'Pay' },
  { id: 'questions', label: 'Questions' },
  { id: 'readiness', label: 'Readiness' },
  { id: 'whatif', label: 'What if' },
];

export const statusText = (c) => (c.varies ? 'Stated, not compared' : {
  match: 'Fits',
  partial: c.availability ? 'Can go past your limit' : 'Partly fits',
  unknown: 'Not listed',
  conflict: c.eligibility ? 'Eligibility conflict' : c.availability ? 'Schedule conflict' : 'Conflict',
}[c.status]);
export const isFirmIssue = (c) => (c.eligibility && c.status === 'conflict') || (c.availability && (c.status === 'conflict' || c.status === 'partial'));

export function ring(result, size = '') {
  const b = result.band;
  return `<div class="ring band-${b.id} ${size}" style="--p:${result.score}" role="img" aria-label="Fit score ${result.score} out of 100, ${b.label}"><span aria-hidden="true">${result.score}</span></div>`;
}

/** Seven segments, one per check, sized by weight and filled by how many points it earned. */
export function breakdownHtml(r, large = false) {
  const desc = r.checks.map((c) => `${c.label}: ${statusText(c).toLowerCase()}`).join('. ');
  return `<div class="breakdown${large ? ' breakdown-lg' : ''}" role="img" aria-label="Score breakdown: ${esc(desc)}">${r.checks.map((c) => `<span class="bd bd-${c.status}" style="flex-grow:${c.weight}"></span>`).join('')}</div>`;
}

export function placeText(o) {
  if (o.workMode === 'remote') return 'Remote';
  if (o.workMode) return o.city ? `${modeLabel(o.workMode)}, ${o.city}` : modeLabel(o.workMode);
  return o.city ? `${o.city}, work mode not listed` : 'Work mode not listed';
}

/** When a date and time was, in the visitor's own time zone. */
export function verifiedText(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? 'Not recorded' : d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

/** The source line and apply link a real posting carries. Empty for demo listings. */
export function sourceHtml(o) {
  if (!o.real) return '';
  return `<div class="source-line">
    <a class="btn btn-primary btn-sm apply-link" href="${esc(o.url)}" target="_blank" rel="noopener noreferrer">Apply on ${esc(o.employer)}'s site<span class="visually-hidden"> (opens in a new tab)</span></a>
    <p class="hint">Source: ${esc(o.source)}. Last verified ${esc(verifiedText(o.verifiedAt))}.${o.carried ? ' The employer\'s job board could not be reached at the latest check, so this is the last verified version.' : ''} Details the posting does not state show as Not listed.</p>
    ${o.alsoAt?.length ? `<p class="hint also-at">Also posted for ${o.alsoAt.map((a) => `<a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">${esc(a.location || 'another location')}<span class="visually-hidden"> (opens in a new tab)</span></a>`).join(', ')}.</p>` : ''}
  </div>`;
}

const LEVEL_TONE = { ready: 'good', tradeoffs: 'info', questions: 'warn', resolve: 'danger', 'not-recommended': 'danger' };
const LEVEL_SHORT = { ready: 'Ready', tradeoffs: 'Trade offs', questions: 'Questions first', resolve: 'Resolve conflict', 'not-recommended': 'Not recommended' };
export function readinessBadge(level) {
  return `<span class="badge badge-${LEVEL_TONE[level]}">${LEVEL_SHORT[level]}</span>`;
}

/* ---------- Detail shell with tabs ---------- */

export function detailHtml(ctx, o, idPrefix, tab) {
  const r = ctx.scores.get(o.id);
  const tabs = TABS.map((t) => `<button type="button" role="tab" id="${idPrefix}-tab-${t.id}" aria-controls="${idPrefix}-panel" aria-selected="${t.id === tab}" tabindex="${t.id === tab ? 0 : -1}" data-tab="${t.id}" data-opp="${o.id}">${t.label}${tabBadge(ctx, o, r, t.id)}</button>`).join('');
  const body = {
    overview: overviewTab, schedule: scheduleTab, eligibility: eligibilityTab, pay: payTab,
    questions: questionsTab, readiness: readinessTab, whatif: whatIfTab,
  }[tab](ctx, o, r, idPrefix);
  return `<article class="detail" data-detail="${o.id}">
    <p class="eyebrow">${typeLabel(o.type)} <span aria-hidden="true">·</span> Posted ${formatDay(o.posted)}${o.real ? ' <span aria-hidden="true">·</span> Real posting' : ''}</p>
    <h2 id="${idPrefix}-title" tabindex="-1">${esc(o.title)}</h2>
    <p class="detail-emp">${esc(o.employer)}${o.recruiter ? ` <span aria-hidden="true">·</span> Recruiter: ${esc(o.recruiter)}` : o.team ? ` <span aria-hidden="true">·</span> ${esc(o.team)}` : ''}</p>
    ${sourceHtml(o)}
    <div class="tabs" role="tablist" aria-label="Details for ${esc(o.title)}">${tabs}</div>
    <div class="tab-panel" role="tabpanel" id="${idPrefix}-panel" aria-labelledby="${idPrefix}-tab-${tab}" tabindex="0">${body}</div>
    ${actionsHtml(ctx, o)}
  </article>`;
}

function tabBadge(ctx, o, r, id) {
  if (id === 'schedule' && r.availabilityConflicts.some((c) => c.key === 'schedule')) return ' <span class="tab-dot" aria-hidden="true"></span><span class="visually-hidden">, has a conflict</span>';
  if (id === 'questions') {
    const n = recruiterQuestions(ctx.profile, o, r).length;
    return n ? ` <span class="tab-count"><span aria-hidden="true">${n}</span><span class="visually-hidden">, ${n} to ask</span></span>` : '';
  }
  return '';
}

export function actionsHtml(ctx, o) {
  const stage = ctx.state.tracker[o.id];
  const dismissed = ctx.state.dismissed.includes(o.id);
  const comparing = ctx.state.compare.includes(o.id);
  if (dismissed) {
    return `<div class="detail-actions"><button type="button" class="btn btn-primary" data-restore="${o.id}">Restore to Discover</button></div>`;
  }
  return `<div class="detail-actions">
    <button type="button" class="btn ${stage ? 'btn-saved' : 'btn-primary'}" data-save="${o.id}" aria-pressed="${Boolean(stage)}">${stage ? 'Saved' : 'Save'}</button>
    <button type="button" class="btn btn-ghost" data-compare="${o.id}" aria-pressed="${comparing}">${comparing ? 'In comparison' : 'Compare'}</button>
    <button type="button" class="btn btn-ghost" data-dismiss="${o.id}">Dismiss</button>
    <button type="button" class="btn btn-ghost" data-copy="${o.id}">Copy fit summary</button>
  </div>`;
}

/* ---------- Overview ---------- */

function checkRow(c) {
  return `<li class="chk s-${c.status}${isFirmIssue(c) ? ' is-elig' : ''}">
    <span class="status-dot s-${c.status}" aria-hidden="true"></span>
    <div>
      <p class="chk-head"><strong>${esc(c.label)}</strong> <span class="chk-status">${statusText(c)}</span> <span class="chk-points">${c.gate ? 'Gate, no points' : `${c.weight * CREDIT[c.status]} of ${c.weight} points`}</span></p>
      <p class="chk-detail">${esc(c.detail)}</p>
    </div>
  </li>`;
}

function overviewTab(ctx, o, r, idPrefix) {
  const fits = r.checks.filter((c) => c.status === 'match').length;
  const missingQs = r.missing.length ? recruiterQuestions(ctx.profile, o, r).filter((q) => q.required).slice(0, 3) : [];
  const missing = r.missing.length
    ? `<section class="callout callout-warn" aria-labelledby="${idPrefix}-missing">
        <h3 id="${idPrefix}-missing">Missing employer information</h3>
        <p>${esc(o.employer)} did not list: ${esc(r.missing.map((c) => c.label.toLowerCase()).join(', '))}. These count as half points and are not treated as confirmed. A missing detail is never counted as a conflict, only as something to ask.</p>
        ${r.band.id === 'strong' || r.band.id === 'good' ? `<p><strong>Why a ${r.band.label.toLowerCase()} can still need questions:</strong> the fit score measures how well the details ${esc(o.employer)} did state match you. Information completeness, ${r.confirmedShare}% here, measures how much it stated. Confirm the missing details before you rely on the score.</p>` : ''}
        ${missingQs.length ? `<p class="missing-qs-head">Ask the recruiter first:</p><ul class="missing-qs">${missingQs.map((q) => `<li>${esc(q.question)}</li>`).join('')}</ul>` : ''}
        <button type="button" class="btn btn-secondary btn-sm" data-tab="questions" data-opp="${o.id}">Draft these questions</button>
      </section>` : '';
  const elig = r.eligibilityConflicts.length
    ? `<section class="callout callout-danger" aria-labelledby="${idPrefix}-elig">
        <h3 id="${idPrefix}-elig">You may not be eligible</h3>
        <p>${esc(r.eligibilityConflicts.map((c) => c.detail).join(' '))} ${r.capReason === 'eligibility' ? `The score is capped at ${ELIGIBILITY_CAP} (it would be ${r.raw} otherwise).` : ''}</p>
      </section>` : '';
  const sched = r.availabilityConflicts.length
    ? `<section class="callout callout-danger" aria-labelledby="${idPrefix}-avail">
        <h3 id="${idPrefix}-avail">Schedule conflict</h3>
        <p>${esc(r.availabilityConflicts.map((c) => c.detail).join(' '))} Weekly hours, class times, current job hours and travel time are firm limits, so this listing cannot be a Strong fit. ${r.capReason === 'availability' ? `The score is capped at ${AVAILABILITY_CAP} (it would be ${r.raw} otherwise).` : ''}</p>
      </section>` : '';
  const fact = (k, v) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`;
  const degree = o.degree
    ? `${o.degree.levels.map(degreeName).join(' or ')}. ${o.degree.majors === 'any' ? 'Any major' : `${o.degree.majorsRequired ? 'Requires' : 'Prefers'} ${o.degree.majors.join(', ')}`}`
    : 'Not listed';
  const sch = !o.schedule ? 'Not listed' : o.schedule.flexible ? 'Flexible' : o.schedule.shifts.map((s) => s.replace('-', ' ')).join(', ');
  return `<div class="detail-score">
      ${ring(r, 'ring-lg')}
      <div>
        <p class="detail-band band-text-${r.band.id}">${r.band.label}</p>
        <p>${fits} of ${r.checks.length} checks fit your preferences.</p>
        ${breakdownHtml(r, true)}
        <ul class="breakdown-legend" aria-hidden="true">${r.checks.map((c) => `<li><span>${esc(c.label)}</span><b>${c.weight * CREDIT[c.status]}/${c.weight}</b></li>`).join('')}</ul>
        <p class="completeness-label">Information completeness, separate from the fit score</p>
        <div class="confirm-bar" role="img" aria-label="Employer listed ${r.confirmedShare} percent of the details FitCheck checks"><span style="width:${r.confirmedShare}%"></span></div>
        <p class="hint">Employer listed ${r.confirmedShare}% of the details FitCheck checks.</p>
      </div>
    </div>
    ${elig}
    ${sched}
    <p class="guarantee">A fit score helps you decide where to spend your time. It is not a promise of an interview or an offer.</p>
    <h3 class="section-title">Why it fits or conflicts</h3>
    <ul class="checks">${[...r.gates, ...r.checks].map(checkRow).join('')}</ul>
    ${missing}
    <h3 class="section-title">About the role</h3>
    <p>${esc(o.summary)}${o.real ? ' <span class="hint">(excerpt from the posting)</span>' : ''}</p>
    <dl class="facts">
      ${fact('Location', o.real ? `${o.location || 'Not listed'}${o.workMode ? `. ${modeLabel(o.workMode)}` : '. Work mode not listed'}` : o.workMode === 'remote' ? 'Remote' : o.workMode ? `${modeLabel(o.workMode)} in ${o.city}` : 'Not listed')}
      ${fact('Pay', !o.pay && o.notes?.pay ? o.notes.pay : describePay(o.pay))}
      ${fact('Hours', !o.hours && o.notes?.hours ? o.notes.hours : describeHours(o.hours))}
      ${fact('Schedule', o.scheduleStated ? `The posting says: "${o.scheduleStated}"` : sch)}
      ${fact('Degree', !o.degree && o.notes?.degree ? o.notes.degree : degree)}
      ${fact('Graduation window', o.gradStated ? `The posting says: "${o.gradStated}"` : o.grad ? `${formatMonth(o.grad.from)} to ${formatMonth(o.grad.to)}` : 'Not listed')}
      ${fact('Visa sponsorship', o.workAuth === 'any' ? 'Offered' : o.workAuth === 'no-sponsorship' ? 'Not offered' : o.notes?.authorization || 'Not listed')}
      ${fact('Starts', formatMonth(o.start))}
      ${fact('Apply by', formatDay(o.deadline))}
    </dl>`;
}

/* ---------- Schedule ---------- */

export function scheduleGridHtml(week, { interactive = false, caption = 'Your week with this role' } = {}) {
  const head = `<tr><td></td>${DAYS.map((d) => `<th scope="col"><abbr title="${DAY_NAMES[d]}">${d}</abbr></th>`).join('')}</tr>`;
  const rows = BLOCKS.map((b) => `<tr><th scope="row">${b[0].toUpperCase() + b.slice(1)}<span class="sched-hours">${BLOCK_HOURS[b]}</span></th>${DAYS.map((d) => {
    const c = week.cells.find((x) => x.slot === `${d}-${b}`);
    const cls = ['wk', c.cls && 'wk-class', c.job && 'wk-job', c.shift && 'wk-shift', c.overlap && 'wk-overlap', c.travel && 'wk-travel'].filter(Boolean).join(' ');
    const marks = [c.cls && 'Class', c.job && 'Job', c.shift && (c.onsite ? 'Shift, in person' : 'Shift')].filter(Boolean);
    const inner = `<span class="wk-marks">${marks.map((m) => `<span>${m}</span>`).join('') || '<span class="wk-free">Free</span>'}</span>${c.travel ? '<span class="wk-flag">Travel</span>' : c.overlap ? '<span class="wk-flag">Overlap</span>' : ''}`;
    return interactive
      ? `<td><button type="button" class="${cls}" data-wk-toggle="${c.slot}" aria-pressed="${c.cls}"><span class="visually-hidden">${esc(c.label)} Select to ${c.cls ? 'remove' : 'add'} a class here in the simulation. </span><span aria-hidden="true" class="wk-inner">${inner}</span></button></td>`
      : `<td><div class="${cls}" role="img" aria-label="${esc(c.label)}">${inner}</div></td>`;
  }).join('')}</tr>`).join('');
  return `<div class="table-wrap"><table class="week"><caption>${esc(caption)}</caption><thead>${head}</thead><tbody>${rows}</tbody></table></div>
    <ul class="wk-legend" aria-label="Legend">
      <li><span class="wk-key wk-class"></span>Class</li><li><span class="wk-key wk-job"></span>Current job</li>
      <li><span class="wk-key wk-shift"></span>Shift</li><li><span class="wk-key wk-overlap"></span>Overlap</li><li><span class="wk-key wk-travel"></span>Travel conflict</li>
    </ul>`;
}

function scheduleTab(ctx, o, r) {
  const week = weeklySchedule(ctx.profile, o, r);
  const sched = r.checks.find((c) => c.key === 'schedule');
  const hoursCheck = r.checks.find((c) => c.key === 'hours');
  let lead;
  if (week.unknown) lead = '<p class="callout callout-warn">The posting does not give shift times, so the grid shows only your own commitments. The Questions tab has a question for the recruiter.</p>';
  else if (week.flexible) lead = '<p class="callout callout-good">Flexible hours that you set yourself, so no shift can clash with your classes.</p>';
  else lead = `<p class="callout ${sched.status === 'conflict' ? 'callout-danger' : 'callout-good'}">${esc(sched.detail)}</p>`;
  const time = o.hours
    ? `Work: ${describeHours(o.hours)}${week.tripHours ? `. Travel: about ${week.tripHours} hours a week (${week.onsiteDays.length} in person day${week.onsiteDays.length === 1 ? '' : 's'}, ${o.travelMinutes} minutes each way, fictional estimate)` : ''}.`
    : 'Weekly hours are not listed.';
  return `${lead}
    ${week.afterGrad ? `<p class="hint">This role starts ${formatMonth(o.start)}, after you graduate, so your current classes are left out of the grid.</p>` : ''}
    ${scheduleGridHtml(week)}
    <h3 class="section-title">Weekly time</h3>
    <p>${esc(time)} Your firm limit is ${ctx.profile.maxHours} hours.</p>
    <p class="chk-inline s-${hoursCheck.status}"><strong>${statusText(hoursCheck)}:</strong> ${esc(hoursCheck.detail)}</p>
    ${week.onsiteUnknown ? '<p class="hint">The posting says hybrid but not which days are in person, so travel cannot be checked.</p>' : ''}`;
}

/* ---------- Eligibility ---------- */

function eligibilityTab(ctx, o, r) {
  const a = eligibilityAnalysis(ctx.profile, o, r);
  const row = (c) => `<li class="ea-row s-${c.status}"><span class="status-dot s-${c.status}" aria-hidden="true"></span><div><p><strong>${esc(c.label)}</strong> <span class="chk-status">${statusText(c)}</span>${c.kind ? ` <span class="tag tag-${c.kind.toLowerCase()}">${c.kind}</span>` : ''}</p><p class="chk-detail">${esc(c.detail)}</p></div></li>`;
  return `<section class="ea-block" aria-labelledby="ea-hard"><h3 id="ea-hard" class="section-title">Hard constraints</h3>
      <p class="hint">A conflict here caps the score. Eligibility at ${ELIGIBILITY_CAP}, availability at ${AVAILABILITY_CAP}.</p>
      <ul class="ea-list">${a.hard.map(row).join('')}</ul></section>
    <section class="ea-block" aria-labelledby="ea-pref"><h3 id="ea-pref" class="section-title">Flexible preferences</h3>
      <p class="hint">These lower the score but never block a match.</p>
      <ul class="ea-list">${a.preferences.map(row).join('')}</ul></section>
    <section class="ea-block" aria-labelledby="ea-evidence"><h3 id="ea-evidence" class="section-title">What the posting confirms</h3>
      <dl class="evidence">${a.evidence.map((e) => `<div><dt>${esc(e.topic)}</dt><dd>${esc(e.text)}</dd></div>`).join('')}</dl></section>
    <section class="ea-block" aria-labelledby="ea-unknown"><h3 id="ea-unknown" class="section-title">Unknown, not assumed</h3>
      ${a.unknown.length ? `<ul class="ea-list">${a.unknown.map(row).join('')}</ul>` : '<p>The posting covers every detail FitCheck checks.</p>'}</section>`;
}

/* ---------- Pay ---------- */

function payTab(ctx, o, r) {
  const c = compensation(o);
  const payCheck = r.checks.find((x) => x.key === 'pay');
  if (c.status === 'unknown' || c.status === 'unpaid') {
    return `<p class="callout ${c.status === 'unknown' ? 'callout-warn' : 'callout-danger'}">${esc(c.note)}</p><p class="chk-inline s-${payCheck.status}"><strong>${statusText(payCheck)}:</strong> ${esc(payCheck.detail)}</p>`;
  }
  const target = ctx.profile.minHourly;
  const pct = Math.min(100, Math.round((c.hourly.max / Math.max(target, c.hourly.max, 1)) * 100));
  const minPct = Math.round((target / Math.max(target, c.hourly.max, 1)) * 100);
  return `<p>Listed as <strong>${esc(c.listed)}</strong>.</p>
    <div class="paybar" role="img" aria-label="Pay ${esc(c.text.hourly)} an hour compared with your minimum of $${target} an hour">
      <span class="paybar-fill band-${payCheck.status === 'match' ? 'strong' : payCheck.status === 'partial' ? 'partial' : 'low'}" style="width:${pct}%"></span>
      <span class="paybar-min" style="left:${minPct}%"><span>Your minimum $${target}</span></span>
    </div>
    <table class="pay-table"><caption class="visually-hidden">Normalized pay</caption>
      <tbody>
        <tr><th scope="row">Hourly</th><td>${esc(c.text.hourly)}</td></tr>
        <tr><th scope="row">Weekly</th><td>${esc(c.text.weekly)}</td></tr>
        <tr><th scope="row">Yearly</th><td>${esc(c.text.yearly)}</td></tr>
      </tbody>
    </table>
    <ul class="assumptions">${c.assumptions.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
    <p class="chk-inline s-${payCheck.status}"><strong>${statusText(payCheck)}:</strong> ${esc(payCheck.detail)}</p>`;
}

/* ---------- Questions ---------- */

function questionsTab(ctx, o, r) {
  const qs = recruiterQuestions(ctx.profile, o, r);
  if (!qs.length) return '<p class="callout callout-good">The posting answers everything FitCheck checks, so there is nothing missing to ask about.</p>';
  return `<p>These come only from details the posting leaves out or leaves unclear. Untick any you do not need, then copy them into your own message to ${o.recruiter ? esc(o.recruiter) : `the ${esc(o.employer)} recruiting team`}.</p>
    <ul class="questions">${qs.map((q, i) => `<li><label class="check"><input type="checkbox" data-question="${o.id}" value="${i}" ${q.required ? 'checked' : ''}> <span><strong>${esc(q.question)}</strong><span class="q-why">${q.required ? '' : 'Optional. '}${esc(q.why)}</span></span></label></li>`).join('')}</ul>
    <button type="button" class="btn btn-secondary" data-copy-questions="${o.id}">Copy selected questions</button>
    <p class="hint">FitCheck does not send anything.${o.real ? '' : ' Recruiter names are fictional.'}</p>`;
}

/* ---------- Readiness ---------- */

function readinessTab(ctx, o, r, idPrefix) {
  const stage = ctx.state.tracker[o.id];
  const rep = readinessReport(ctx.profile, o, stage, r);
  const icons = { blocker: 'Blocker', action: 'Next step', question: 'Ask', optional: 'Optional', decide: 'Decide', urgent: 'Deadline soon', info: 'Deadline' };
  return `<div class="ready-head">${readinessBadge(rep.level)}<p class="ready-headline">${esc(rep.headline)}</p></div>
    <ol class="ready-steps">${rep.steps.map((s) => `<li class="step-${s.kind}"><span class="step-kind">${icons[s.kind]}</span> ${esc(s.text)}</li>`).join('')}</ol>
    <div class="field ready-stage">
      <label for="${idPrefix}-stage">Tracker stage</label>
      <select id="${idPrefix}-stage" data-stage="${o.id}">
        <option value="">Not tracked</option>
        ${TRACKER_STAGES.map((s) => `<option value="${s.id}"${stage === s.id ? ' selected' : ''}>${s.label}</option>`).join('')}
      </select>
    </div>
    <div class="wi-actions"><button type="button" class="btn btn-secondary" data-copy-report="${o.id}">Copy readiness report</button><button type="button" class="btn btn-ghost" data-print>Print report</button></div>
    <p class="hint">Applied and Interview are your own notes. FitCheck never applies for you. Deadlines count from the demo date, ${formatDay(DEMO_DATE)}.</p>`;
}

/* ---------- What if ---------- */

const CHANGE_LABELS = {
  maxHours: 'weekly hours', minHourly: 'minimum pay', willingToRelocate: 'relocation', workModes: 'work modes', classes: 'class times',
  jobBlocks: 'current job times', city: 'home city', degreeLevel: 'degree', major: 'major', gradMonth: 'graduation', types: 'opportunity types', fields: 'career fields', authorization: 'work authorization',
};

function whatIfTab(ctx, o, r, idPrefix) {
  const d = ctx.draft;
  const before = ctx.scores.get(o.id);
  const after = ctx.draftScores.get(o.id);
  const changes = ctx.draftChanges;
  const week = weeklySchedule(d, o, after);
  const moved = ctx.draftImpact.filter((x) => x.bandChanged);
  return `<p class="callout callout-info">Simulation only. Nothing here changes your saved preferences until you select Apply.</p>
    <div class="wi-compare" aria-live="polite">
      <div><p class="hint">Now</p>${ring(before, 'ring-sm')}<p class="band-text-${before.band.id}">${before.band.label}</p></div>
      <span class="wi-arrow" aria-hidden="true">→</span>
      <div><p class="hint">With these changes</p>${ring(after, 'ring-sm')}<p class="band-text-${after.band.id}">${after.band.label}</p></div>
      <p class="wi-summary" id="${idPrefix}-wi-summary">${changes.length ? `Simulating a change to ${changes.map((k) => CHANGE_LABELS[k] || k).join(', ')}. ${moved.length} listing${moved.length === 1 ? '' : 's'} would change band.` : 'No changes yet. Adjust anything below.'}</p>
    </div>
    <div class="grid-2 wi-controls">
      <div class="field"><label for="${idPrefix}-wi-hours">Most hours each week</label><input id="${idPrefix}-wi-hours" type="number" min="1" max="60" value="${d.maxHours}" data-wi="maxHours"></div>
      <div class="field"><label for="${idPrefix}-wi-pay">Minimum pay ($ per hour)</label><input id="${idPrefix}-wi-pay" type="number" min="0" max="200" value="${d.minHourly}" data-wi="minHourly"></div>
      <div class="field field-check"><label class="check"><input type="checkbox" id="${idPrefix}-wi-relocate" data-wi="willingToRelocate" ${d.willingToRelocate ? 'checked' : ''}> Willing to relocate</label></div>
      <fieldset class="field"><legend>Work modes</legend><div class="check-list check-row">${WORK_MODES.map((m) => `<label class="check"><input type="checkbox" data-wi-mode="${m.id}" ${d.workModes.includes(m.id) ? 'checked' : ''}> ${m.label}</label>`).join('')}</div></fieldset>
    </div>
    <h3 class="section-title">Simulate your class schedule</h3>
    ${scheduleGridHtml(week, { interactive: true, caption: 'Select a time to add or remove a class in the simulation' })}
    ${moved.length ? `<h3 class="section-title">Listings that would change band</h3><ul class="wi-moved">${moved.slice(0, 6).map((x) => `<li>${esc(ctx.byId.get(x.id).title)}: ${x.before.band.label} (${x.before.score}) to ${x.after.band.label} (${x.after.score})</li>`).join('')}</ul>` : ''}
    <div class="wi-actions">
      <button type="button" class="btn btn-primary" data-wi-apply ${changes.length ? '' : 'disabled'}>Apply to my preferences</button>
      <button type="button" class="btn btn-ghost" data-wi-reset ${changes.length ? '' : 'disabled'}>Discard simulation</button>
    </div>`;
}
