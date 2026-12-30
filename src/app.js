import {
  OPPORTUNITIES, OPPORTUNITY_TYPES, WORK_MODES, DEGREE_LEVELS, MAJORS, CAREER_FIELDS, CITIES,
  DAYS, DAY_NAMES, BLOCKS, BLOCK_HOURS, SAMPLE_PROFILE, SCENARIOS, AUTHORIZATION, TRACKER_STAGES,
  IS_LIVE, LIVE_AVAILABLE, LIVE_META, DATA_KEY,
} from './data.js';
import {
  scoreAll, selectOpportunities, SORTS, DEFAULT_FILTERS, WEIGHTS, CHECK_LABELS, ELIGIBILITY_KEYS,
  describePay, describeHours, formatMonth, degreeName,
} from './scoring.js';
import { loadState, saveState, sanitizeProfile, defaultState, MAX_COMPARE, STORAGE_KEY } from './store.js';
import { weeklySchedule, compensation, recruiterQuestions, readinessReport, whatIf, profileDiff, formatDay, daysUntil } from './insights.js';
import {
  esc, typeLabel, modeLabel, TABS, statusText, ring, placeText, readinessBadge, detailHtml, breakdownHtml, verifiedText,
} from './detail.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const byId = new Map(OPPORTUNITIES.map((o) => [o.id, o]));
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const narrow = window.matchMedia('(max-width: 1099px)');
const copyOf = (o) => JSON.parse(JSON.stringify(o));

let state = loadState();
// A posting merged into another (the same role at another location) keeps the student's saved state.
{
  const alias = new Map(OPPORTUNITIES.flatMap((o) => (o.aliases || []).map((a) => [a, o.id])));
  const to = (id) => alias.get(id) || id;
  for (const [id, stage] of Object.entries(state.tracker)) if (alias.has(id)) { delete state.tracker[id]; state.tracker[to(id)] ||= stage; }
  state.compare = [...new Set(state.compare.map(to))];
  state.dismissed = [...new Set(state.dismissed.map(to))];
}
// Postings that closed since the last visit drop out of comparison and dismissed lists. Tracked ones stay, marked closed.
state.compare = state.compare.filter((id) => byId.has(id));
state.dismissed = state.dismissed.filter((id) => byId.has(id));
if (!SORTS[state.sort]) state.sort = 'fit';
let scores;
let filters = copyOf(DEFAULT_FILTERS);
let view = 'discover';
let selectedId = null;
let dialogId = null;
let detailTab = 'overview';
let lastTrigger = null;
let undo = null;
let tour = null;
const bulk = new Set(); // rows ticked for a bulk action, kept in memory only // { step, snapshot } while the guided demo runs

// What if simulation. The draft is never saved until the student selects Apply.
let draft;
let draftScores;
let draftImpact = [];

function persist() {
  if (tour) return;
  state.snap = state.snap || {};
  for (const id of Object.keys(state.tracker)) {
    const o = byId.get(id);
    if (o) state.snap[id] = { title: o.title, employer: o.employer };
  }
  for (const id of Object.keys(state.snap)) if (!state.tracker[id]) delete state.snap[id];
  saveState(state);
}
let lastScoreMs = 0;
function recompute() {
  const t0 = performance.now();
  scores = scoreAll(state.profile, OPPORTUNITIES);
  lastScoreMs = performance.now() - t0;
  resetDraft();
}
function resetDraft() {
  draft = copyOf(state.profile);
  recomputeDraft();
}
function recomputeDraft() {
  draft = sanitizeProfile(draft);
  draftScores = scoreAll(draft, OPPORTUNITIES);
  draftImpact = whatIf(state.profile, draft, OPPORTUNITIES);
}
const ctx = () => ({
  profile: state.profile, state, scores, draft, draftScores, draftImpact, byId,
  draftChanges: profileDiff(state.profile, draft),
});

/* ---------- Toast ---------- */
let toastTimer;
function toast(message, undoFn) {
  const el = $('#toast');
  undo = undoFn || null;
  el.innerHTML = `<span>${esc(message)}</span>${undoFn ? '<button type="button" class="toast-undo" id="toast-undo">Undo</button>' : ''}`;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 6000);
}
$('#toast').addEventListener('click', (e) => {
  if (e.target.id === 'toast-undo' && undo) {
    const fn = undo;
    undo = null;
    fn();
    $('#toast').classList.remove('show');
  }
});

/* ---------- Tracker, compare and dismissed ---------- */
const stageLabel = (id) => TRACKER_STAGES.find((s) => s.id === id)?.label || 'Not tracked';
function setStage(id, stage, { quiet = false } = {}) {
  const o = byId.get(id);
  const before = state.tracker[id];
  if (stage) {
    state.tracker[id] = stage;
    state.dismissed = state.dismissed.filter((x) => x !== id);
  } else delete state.tracker[id];
  persist();
  render({ keepFocus: true });
  if (!quiet) {
    toast(stage ? `${o.title} is now in ${stageLabel(stage)}.` : `Removed ${o.title} from your tracker.`, () => {
      if (before) state.tracker[id] = before;
      else delete state.tracker[id];
      persist();
      render();
    });
  }
}
function toggleSave(id) {
  setStage(id, state.tracker[id] ? null : 'saved');
}
function toggleCompare(id) {
  const o = byId.get(id);
  if (state.compare.includes(id)) {
    state.compare = state.compare.filter((x) => x !== id);
    toast(`Removed ${o.title} from the comparison.`);
  } else if (state.compare.length >= MAX_COMPARE) {
    toast(`You can compare up to ${MAX_COMPARE} listings. Remove one first.`);
    return;
  } else {
    state.compare.push(id);
    toast(`Added ${o.title} to the comparison (${state.compare.length} of ${MAX_COMPARE}).`);
  }
  persist();
  render({ keepFocus: true });
}
function dismiss(id) {
  const o = byId.get(id);
  const stage = state.tracker[id];
  const wasComparing = state.compare.includes(id);
  const focusNext = nextFocusTarget(id);
  state.dismissed.push(id);
  delete state.tracker[id];
  state.compare = state.compare.filter((x) => x !== id);
  if (selectedId === id) selectedId = null;
  persist();
  closeDialog($('#detail-dialog'), false);
  render();
  focusNext();
  toast(`Dismissed ${o.title}.`, () => {
    state.dismissed = state.dismissed.filter((x) => x !== id);
    if (stage) state.tracker[id] = stage;
    if (wasComparing && state.compare.length < MAX_COMPARE) state.compare.push(id);
    persist();
    render();
  });
}
function restore(id) {
  const o = byId.get(id);
  const focusNext = nextFocusTarget(id);
  state.dismissed = state.dismissed.filter((x) => x !== id);
  if (selectedId === id) selectedId = null;
  persist();
  closeDialog($('#detail-dialog'), false);
  render();
  focusNext();
  toast(`Restored ${o.title} to Discover.`);
}
function nextFocusTarget(id) {
  const ids = $$('#cards > li').map((li) => li.dataset.id);
  const i = ids.indexOf(id);
  const next = ids[i + 1] || ids[i - 1];
  return () => {
    const btn = next && $(`#cards [data-open="${next}"]`);
    (btn || $('#list-heading')).focus();
  };
}

/* ---------- List views ---------- */
function collection() {
  if (view === 'dismissed') return OPPORTUNITIES.filter((o) => state.dismissed.includes(o.id));
  return OPPORTUNITIES.filter((o) => !state.dismissed.includes(o.id));
}

function flagsHtml(r) {
  const out = [];
  if (r.eligibilityConflicts.length) out.push(`<li class="flag flag-danger">Eligibility conflict: ${esc(r.eligibilityConflicts.map((c) => c.label.toLowerCase()).join(' and '))}</li>`);
  if (r.availabilityConflicts.length) out.push(`<li class="flag flag-danger">Schedule conflict: ${esc(r.availabilityConflicts.map((c) => c.label.toLowerCase()).join(' and '))}</li>`);
  if (r.missing.length) out.push(`<li class="flag flag-warn">${r.missing.length} detail${r.missing.length > 1 ? 's' : ''} not listed</li>`);
  return out.length ? `<ul class="flags" aria-label="Warnings">${out.join('')}</ul>` : '';
}

function topReason(r) {
  const firm = r.eligibilityConflicts[0] || r.availabilityConflicts[0];
  if (firm) return r.eligibilityConflicts[0] ? firm.detail : `${firm.label}: ${firm.detail}`;
  if (r.matches.length === r.checks.length) return 'Every check fits your preferences.';
  for (const s of ['conflict', 'partial', 'unknown']) {
    const c = r.checks.find((x) => x.status === s);
    if (c) return `${c.label}: ${c.detail}`;
  }
  return '';
}

function cardHtml(o) {
  const r = scores.get(o.id);
  const stage = state.tracker[o.id];
  const dismissed = state.dismissed.includes(o.id);
  const comparing = state.compare.includes(o.id);
  const name = `${esc(o.title)} at ${esc(o.employer)}`;
  const pay = compensation(o);
  const days = daysUntil(o.deadline);
  const payCell = o.payShort ? `<strong>${esc(o.payShort)}</strong><span>${esc(o.payShortUnit || 'per hour')}</span>`
    : pay.status === 'unknown' ? '<strong>Not listed</strong><span>pay</span>'
    : pay.status === 'unpaid' ? '<strong>Unpaid</strong><span>no pay</span>'
      : `<strong>${esc(pay.text.hourly)}</strong><span>per hour${o.pay.type === 'annual' ? ', from salary' : ''}</span>`;
  const dueCell = days === null ? '<strong>Not listed</strong><span>deadline</span>'
    : `<strong>${formatDay(o.deadline).replace(/, \d{4}$/, '')}</strong><span>${days < 0 ? 'closed' : days === 0 ? 'today' : `in ${days} day${days === 1 ? '' : 's'}`}</span>`;
  return `<li class="card${o.id === selectedId ? ' is-selected' : ''}${bulk.has(o.id) ? ' is-checked' : ''}" data-id="${o.id}">
    <label class="row-check"><input type="checkbox" data-select="${o.id}"${bulk.has(o.id) ? ' checked' : ''}><span class="visually-hidden">Select ${name}</span></label>
    <div class="card-score">
      ${ring(r)}
      <div class="score-meta"><p class="card-band band-text-${r.band.id}">${r.band.label}${stage ? ` <span class="stage-tag">${stageLabel(stage)}</span>` : ''}</p>${breakdownHtml(r)}</div>
    </div>
    <div class="card-main">
      <h3 class="card-title"><button type="button" class="link-btn" data-open="${o.id}" aria-haspopup="${narrow.matches ? 'dialog' : 'false'}">${esc(o.title)}</button></h3>
      <p class="card-emp">${esc(o.employer)} <span aria-hidden="true">·</span> ${typeLabel(o.type)}</p>
      <ul class="meta">
        <li class="m-place">${esc(placeText(o))}</li>
        <li class="m-pay">${esc(o.notes?.pay && !o.pay ? o.payShort ? `${o.payShort} ${o.payShortUnit || ''}`.trim() : 'Varies' : describePay(o.pay))}</li>
        <li class="m-hours">${esc(describeHours(o.hours))}</li>
        <li class="m-due">${o.deadline ? `Apply by ${formatDay(o.deadline)}` : 'Deadline not listed'}</li>
      </ul>
      <p class="card-why">${esc(topReason(r))}</p>
      ${flagsHtml(r)}
    </div>
    <div class="card-pay" aria-hidden="true">${payCell}</div>
    <div class="card-due${days === null ? ' due-none' : days < 0 ? ' due-past' : days <= 14 ? ' due-soon' : ''}" aria-hidden="true">${dueCell}</div>
    <div class="card-actions">
      ${dismissed
        ? `<button type="button" class="btn btn-secondary btn-sm" data-restore="${o.id}" aria-label="Restore ${name}">Restore</button>`
        : `<button type="button" class="btn btn-sm ${stage ? 'btn-saved' : 'btn-secondary'}" data-save="${o.id}" aria-pressed="${Boolean(stage)}" aria-label="${stage ? 'Saved' : 'Save'} ${name}">${stage ? 'Saved' : 'Save'}</button>
           <button type="button" class="btn btn-ghost btn-sm" data-compare="${o.id}" aria-pressed="${comparing}" aria-label="${comparing ? 'Comparing' : 'Compare'} ${name}">${comparing ? 'Comparing' : 'Compare'}</button>
           <button type="button" class="btn btn-ghost btn-sm" data-dismiss="${o.id}" aria-label="Dismiss ${name}">Dismiss</button>`}
      ${o.real ? `<a class="btn btn-ghost btn-sm apply-link" href="${esc(o.url)}" target="_blank" rel="noopener noreferrer" aria-label="Apply on ${esc(o.employer)}'s site for ${esc(o.title)}, opens in a new tab">Apply</a>` : ''}
    </div>
  </li>`;
}

function renderChips() {
  const p = state.profile;
  const scen = SCENARIOS.find((s) => s.id === state.scenario);
  $('#hero-student').textContent = scen && !profileDiff(p, scen.profile).length ? `${p.name}, sample ${scen.label.toLowerCase()} student` : `${p.name}, custom preferences`;
  const chips = [
    `${degreeName(p.degreeLevel)}, ${p.major}`,
    `Graduating ${formatMonth(p.gradMonth)}`,
    p.workModes.length ? p.workModes.map(modeLabel).join(', ') : 'No work modes picked',
    p.willingToRelocate ? `${p.city}, open to moving` : p.city,
    `$${p.minHourly}+ an hour`,
    `Up to ${p.maxHours} hours a week`,
    `${p.classes.length} class block${p.classes.length === 1 ? '' : 's'}`,
    p.jobBlocks.length ? `${p.jobBlocks.length} current job block${p.jobBlocks.length === 1 ? '' : 's'}` : null,
    p.authorization === 'needs-sponsorship' ? 'Needs visa sponsorship' : null,
  ].filter(Boolean);
  $('#profile-chips').innerHTML = chips.map((c) => `<li class="chip">${esc(c)}</li>`).join('');
}

function renderHeroStats(all) {
  const rs = all.map((o) => scores.get(o.id));
  const stats = [
    ['Strong fit', rs.filter((r) => r.score >= 80).length, 'strong'],
    ['Good or better', rs.filter((r) => r.score >= 60).length, 'good'],
    ['Eligibility conflicts', rs.filter((r) => r.eligibilityConflicts.length).length, 'low'],
    ['Schedule conflicts', rs.filter((r) => r.availabilityConflicts.length).length, 'low'],
    ['Missing details', rs.filter((r) => r.missing.length).length, 'partial'],
  ];
  $('#hero-stats').innerHTML = stats.map(([l, n, b]) => `<li class="stat stat-${b}"><span class="stat-n">${n}</span><span class="stat-l">${l}</span><span class="stat-bar" aria-hidden="true"><span style="width:${rs.length ? Math.round((n / rs.length) * 100) : 0}%"></span></span></li>`).join('');
}

function renderList({ keepFocus = false } = {}) {
  const base = collection();
  const list = selectOpportunities(base, scores, filters, state.sort);
  $('#hero-eyebrow').textContent = view === 'dismissed' ? 'Dismissed' : 'Discover';
  $('#list-heading').textContent = view === 'dismissed' ? 'Dismissed opportunities' : 'Opportunities that fit you';
  const allDiscover = OPPORTUNITIES.filter((o) => !state.dismissed.includes(o.id));
  const good = allDiscover.filter((o) => scores.get(o.id).score >= 60).length;
  $('#hero-sub').textContent = view === 'discover'
    ? `Hi ${state.profile.name}. ${good} of ${allDiscover.length} opportunities are a good fit or better for you. Every score shows its reasons.`
    : 'Listings you set aside. Restore any of them to put them back in Discover.';
  $('#hero-stats').hidden = view !== 'discover';
  if (view === 'discover') renderHeroStats(allDiscover);
  renderChips();

  $('#cards').innerHTML = list.map(cardHtml).join('');
  const empty = $('#empty');
  if (!list.length) {
    const filtered = JSON.stringify(filters) !== JSON.stringify(DEFAULT_FILTERS);
    empty.hidden = false;
    if (base.length && filtered) empty.innerHTML = '<h3>No opportunities match these filters</h3><p>Try a wider search or fewer filters.</p><button type="button" class="btn btn-secondary" data-clear-filters>Clear filters</button>';
    else if (view === 'dismissed') empty.innerHTML = '<h3>Nothing dismissed</h3><p>Listings you dismiss move here so Discover stays focused.</p><a class="btn btn-secondary" href="#discover">Browse opportunities</a>';
    else empty.innerHTML = '<h3>You dismissed every listing</h3><p>Restore some from the Dismissed tab.</p><a class="btn btn-secondary" href="#dismissed">Open Dismissed</a>';
  } else {
    empty.hidden = true;
    empty.innerHTML = '';
  }
  const word = view === 'discover' ? 'opportunit' : 'dismissed opportunit';
  $$('[data-sort-col]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sortCol === state.sort)));
  $('#result-count').textContent = `Showing ${list.length} of ${base.length} ${word}${base.length === 1 ? 'y' : 'ies'}, sorted by ${SORTS[state.sort].label.toLowerCase()}.`;

  if (!list.some((o) => o.id === selectedId)) selectedId = narrow.matches ? null : list[0]?.id || null;
  $$('#cards > li').forEach((li) => li.classList.toggle('is-selected', li.dataset.id === selectedId));
  renderBulk();
  renderDetail(keepFocus);
}

/* ---------- Detail rendering with focus kept ---------- */
const FOCUS_KEYS = ['tab', 'wi', 'wiMode', 'wkToggle', 'stage', 'save', 'compare', 'open', 'question', 'copy', 'copyQuestions', 'copyReport'];
function focusKey(el) {
  if (!el || el === document.body) return null;
  const scope = el.closest('#detail-pane') ? '#detail-pane' : el.closest('#detail-dialog') ? '#detail-dialog' : el.closest('#cards') ? '#cards' : el.closest('#view-compare') ? '#view-compare' : el.closest('#view-tracker') ? '#view-tracker' : null;
  if (!scope) return null;
  for (const k of FOCUS_KEYS) {
    if (el.dataset[k] !== undefined) {
      const attr = `data-${k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`;
      const extra = k === 'question' ? `[value="${el.value}"]` : '';
      return `${scope} [${attr}="${el.dataset[k]}"]${extra}`;
    }
  }
  return el.id ? `#${el.id}` : null;
}
function withFocus(fn, keep = true) {
  const key = keep ? focusKey(document.activeElement) : null;
  fn();
  if (key) {
    const again = $(key);
    if (again) again.focus({ preventScroll: true });
  }
}
function renderDetail(keepFocus) {
  withFocus(() => {
    const c = ctx();
    const pane = $('#detail-pane-body');
    if ((view === 'discover' || view === 'dismissed') && !narrow.matches) {
      pane.innerHTML = selectedId ? detailHtml(c, byId.get(selectedId), 'pane', detailTab) : '<p class="pane-empty">Select an opportunity to see why it fits.</p>';
    }
    if ($('#detail-dialog').open && dialogId) $('#detail-dialog-body').innerHTML = detailHtml(c, byId.get(dialogId), 'dlg-detail', detailTab);
  }, keepFocus);
}

function renderCounts() {
  $('[data-count="tracker"]').textContent = Object.keys(state.tracker).length;
  $('[data-count="compare"]').textContent = state.compare.length;
  $('[data-count="dismissed"]').textContent = state.dismissed.length;
  const n = filters.types.length + filters.modes.length + (filters.minScore ? 1 : 0) + (filters.hideIneligible ? 1 : 0) + (filters.hideSchedule ? 1 : 0) + (filters.completeOnly ? 1 : 0);
  const fc = $('#filter-count');
  fc.textContent = n;
  fc.hidden = n === 0;
  const tray = $('#compare-tray');
  tray.hidden = !state.compare.length || view === 'compare';
  $('#compare-tray-text').textContent = `${state.compare.length} of ${MAX_COMPARE} listings picked to compare.`;
}

/* ---------- Detail selection ---------- */
function openDetail(id, trigger, tab = detailTab) {
  selectedId = id;
  lastTrigger = trigger;
  detailTab = tab;
  const c = ctx();
  if (narrow.matches || !['discover', 'dismissed'].includes(view)) {
    dialogId = id;
    $('#detail-dialog-body').innerHTML = detailHtml(c, byId.get(id), 'dlg-detail', detailTab);
    const dlg = $('#detail-dialog');
    // During the guided demo the dialog stays non modal so the demo controls remain usable.
    if (!dlg.open) { if (tour) dlg.show(); else dlg.showModal(); }
    $('#dlg-detail-title').focus();
  } else {
    $$('#cards > li').forEach((li) => li.classList.toggle('is-selected', li.dataset.id === id));
    $('#detail-pane-body').innerHTML = detailHtml(c, byId.get(id), 'pane', detailTab);
    $('#detail-pane').scrollTop = 0;
    $('#pane-title').focus({ preventScroll: true });
  }
}
function selectTab(tab, focus = true) {
  detailTab = tab;
  const inDialog = document.activeElement?.closest('#detail-dialog') || ($('#detail-dialog').open && dialogId);
  renderDetail(false);
  if (focus) $(`${inDialog ? '#detail-dialog' : '#detail-pane'} [data-tab="${tab}"]`)?.focus();
}
function closeDialog(dlg, restoreFocus = true) {
  if (!dlg.open) return;
  dlg.close();
  if (dlg.id === 'detail-dialog') dialogId = null;
  if (restoreFocus && lastTrigger && document.contains(lastTrigger)) lastTrigger.focus();
}

/* ---------- Copy helpers ---------- */
async function copyText(text, okMsg) {
  let ok = false;
  try {
    await navigator.clipboard.writeText(text);
    ok = true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
  }
  toast(ok ? okMsg : 'Copy is blocked in this browser.');
}
const FOOTER = IS_LIVE
  ? 'FitCheck prototype. Real posting, sample student. A fit score is not a guarantee of an interview or offer.'
  : 'Prototype with made-up data. A fit score is not a guarantee of an interview or offer.';
const listingNote = (o) => (o.real ? `real posting: ${o.url}` : 'fictional listing');
function copySummary(id) {
  const o = byId.get(id);
  const r = scores.get(id);
  copyText([
    `${o.title} at ${o.employer} (${listingNote(o)})`,
    `FitCheck score: ${r.score}/100, ${r.band.label}`,
    ...[...r.gates, ...r.checks].map((c) => `- ${c.label}: ${statusText(c)}. ${c.detail}`),
    FOOTER,
  ].join('\n'), 'Fit summary copied to your clipboard.');
}
function copyQuestions(id, root) {
  const o = byId.get(id);
  const qs = recruiterQuestions(state.profile, o, scores.get(id));
  const picked = $$(`[data-question="${id}"]:checked`, root).map((i) => qs[Number(i.value)]).filter(Boolean);
  if (!picked.length) { toast('Tick at least one question to copy.'); return; }
  copyText([
    o.recruiter ? `Hi ${o.recruiter.split(' ')[0]},` : 'Hello,',
    '',
    `I am interested in the ${o.title} role at ${o.employer}. Before I apply, could you help with a few questions?`,
    '',
    ...picked.map((q, i) => `${i + 1}. ${q.question}`),
    '',
    'Thank you,',
    state.profile.name,
  ].join('\n'), `${picked.length} question${picked.length === 1 ? '' : 's'} copied as a message draft.`);
}
function copyReport(id) {
  const o = byId.get(id);
  const rep = readinessReport(state.profile, o, state.tracker[id], scores.get(id));
  copyText([
    `Application readiness: ${o.title} at ${o.employer} (${listingNote(o)})`,
    rep.headline,
    ...rep.steps.map((s, i) => `${i + 1}. ${s.text}`),
    FOOTER,
  ].join('\n'), 'Readiness report copied to your clipboard.');
}

/* ---------- What if ---------- */
function applyDraft() {
  const before = copyOf(state.profile);
  const changes = profileDiff(before, draft);
  if (!changes.length) return;
  state.profile = sanitizeProfile(draft);
  persist();
  recompute();
  render({ keepFocus: false });
  toast(`Applied ${changes.length} change${changes.length === 1 ? '' : 's'} to your preferences.`, () => {
    state.profile = before;
    persist();
    recompute();
    render();
  });
  (document.querySelector('#detail-dialog[open] [data-tab="whatif"]') || $('#detail-pane [data-tab="whatif"]'))?.focus();
}
function discardDraft() {
  resetDraft();
  renderDetail(false);
  (document.querySelector('#detail-dialog[open] [data-tab="whatif"]') || $('#detail-pane [data-tab="whatif"]'))?.focus();
  toast('Simulation discarded. Your preferences did not change.');
}
let wiTimer;
function onWhatIfInput(t) {
  if (t.dataset.wi === 'maxHours' || t.dataset.wi === 'minHourly') {
    const n = Number(t.value);
    const [lo, hi] = t.dataset.wi === 'maxHours' ? [1, 60] : [0, 200];
    if (t.value === '' || !Number.isFinite(n) || n < lo || n > hi) return;
    draft[t.dataset.wi] = n;
  } else if (t.dataset.wi === 'willingToRelocate') draft.willingToRelocate = t.checked;
  else if (t.dataset.wiMode) {
    const m = t.dataset.wiMode;
    draft.workModes = t.checked ? [...new Set([...draft.workModes, m])] : draft.workModes.filter((x) => x !== m);
  }
  clearTimeout(wiTimer);
  wiTimer = setTimeout(() => { recomputeDraft(); renderDetail(true); }, t.type === 'number' ? 250 : 0);
}
function toggleDraftClass(slot) {
  draft.classes = draft.classes.includes(slot) ? draft.classes.filter((s) => s !== slot) : [...draft.classes, slot];
  draft.jobBlocks = draft.jobBlocks.filter((s) => s !== slot);
  recomputeDraft();
  renderDetail(true);
}

/* ---------- Tracker view ---------- */
function closedHtml() {
  const gone = Object.keys(state.tracker).filter((id) => !byId.has(id));
  if (!gone.length) return '';
  return `<section class="callout callout-warn closed-list" aria-labelledby="closed-head">
    <h2 id="closed-head">No longer posted <span class="count">${gone.length}</span></h2>
    <p>These were taken down by the employer or closed since you saved them, so FitCheck can no longer score them.</p>
    <ul>${gone.map((id) => {
      const s = state.snap?.[id];
      return `<li><span><strong>${esc(s?.title || 'A saved posting')}</strong>${s?.employer ? ` at ${esc(s.employer)}` : ''}. Was in ${esc(stageLabel(state.tracker[id]))}.</span>
        <button type="button" class="btn btn-ghost btn-sm" data-forget="${esc(id)}" aria-label="Remove ${esc(s?.title || 'this posting')} from your tracker">Remove</button></li>`;
    }).join('')}</ul></section>`;
}
function renderTracker() {
  const ids = Object.keys(state.tracker).filter((id) => byId.has(id));
  const board = $('#tracker-board');
  if (!ids.length && closedHtml()) {
    board.innerHTML = closedHtml();
    return;
  }
  if (!ids.length) {
    board.innerHTML = '<div class="empty"><h3>Nothing tracked yet</h3><p>Select Save on any opportunity to start tracking it. Then move it through Researching, Ready to apply, Applied and Interview.</p><a class="btn btn-secondary" href="#discover">Browse opportunities</a></div>';
    return;
  }
  board.innerHTML = closedHtml() + TRACKER_STAGES.map((s) => {
    const items = ids.filter((id) => state.tracker[id] === s.id).map((id) => byId.get(id)).sort((a, b) => scores.get(b.id).score - scores.get(a.id).score);
    return `<section class="column" id="stage-${s.id}" aria-labelledby="col-${s.id}">
      <h2 id="col-${s.id}">${s.label} <span class="count">${items.length}</span></h2>
      ${items.length ? `<ul class="column-list">${items.map((o) => {
        const r = scores.get(o.id);
        const rep = readinessReport(state.profile, o, s.id, r);
        return `<li class="tcard">
          <div class="tcard-head">${ring(r, 'ring-sm')}<div><h3><button type="button" class="link-btn" data-open="${o.id}" data-open-tab="readiness" aria-haspopup="dialog">${esc(o.title)}</button></h3><p class="card-emp">${esc(o.employer)}</p></div></div>
          <p>${readinessBadge(rep.level)} <span class="hint">${o.deadline ? `Apply by ${formatDay(o.deadline)}` : 'Deadline not listed'}</span></p>
          <p class="tcard-next">${esc((rep.steps.find((x) => x.kind !== 'optional') || rep.steps[0])?.text || '')}</p>
          <label class="visually-hidden" for="tstage-${o.id}">Stage for ${esc(o.title)}</label>
          <select id="tstage-${o.id}" data-stage="${o.id}">
            <option value="">Remove from tracker</option>
            ${TRACKER_STAGES.map((x) => `<option value="${x.id}"${x.id === s.id ? ' selected' : ''}>${x.label}</option>`).join('')}
          </select>
        </li>`;
      }).join('')}</ul>` : '<p class="column-empty">None yet</p>'}
    </section>`;
  }).join('');
}

/* ---------- Compare view ---------- */
function renderCompare() {
  const body = $('#compare-body');
  const list = state.compare.map((id) => byId.get(id)).filter(Boolean);
  if (!list.length) {
    body.innerHTML = `<div class="empty"><h3>Nothing to compare yet</h3><p>Select Compare on up to ${MAX_COMPARE} opportunities in Discover.</p><a class="btn btn-secondary" href="#discover">Browse opportunities</a></div>`;
    return;
  }
  const rows = list.map((o) => {
    const r = scores.get(o.id);
    return { o, r, pay: compensation(o), week: weeklySchedule(state.profile, o, r), qs: recruiterQuestions(state.profile, o, r), rep: readinessReport(state.profile, o, state.tracker[o.id], r) };
  });
  const best = (fn) => {
    const vals = rows.map(fn);
    const top = Math.max(...vals.filter((v) => v !== null));
    return vals.map((v) => v !== null && v === top && vals.filter((x) => x === top).length < rows.length);
  };
  const bestScore = best((x) => x.r.score);
  const bestPay = best((x) => (x.pay.hourly ? x.pay.hourly.max : null));
  const cell = (s) => `<td>${s}</td>`;
  const top = (flag) => (flag ? ' <span class="tag tag-best">Highest</span>' : '');
  const statusCell = (c) => `<span class="chk-inline s-${c.status}"><span class="status-dot s-${c.status}" aria-hidden="true"></span> ${statusText(c)}</span>`;
  const line = (label, fn) => `<tr><th scope="row">${label}</th>${rows.map((x, i) => cell(fn(x, i))).join('')}</tr>`;
  body.innerHTML = `<div class="compare-tools"><p class="hint">${list.length} of ${MAX_COMPARE} listings, scored for ${esc(state.profile.name)}.</p><div class="page-actions"><button type="button" class="btn btn-secondary btn-sm" id="export-csv">Export CSV</button><button type="button" class="btn btn-ghost btn-sm" data-print>Print</button></div></div>
  <div class="table-wrap compare-wrap"><table class="compare">
    <caption class="visually-hidden">Comparison of ${list.length} listings</caption>
    <thead><tr><td></td>${rows.map(({ o }) => `<th scope="col"><button type="button" class="link-btn" data-open="${o.id}" aria-haspopup="dialog">${esc(o.title)}</button><span class="card-emp">${esc(o.employer)}</span><button type="button" class="btn btn-ghost btn-sm" data-compare="${o.id}" aria-label="Remove ${esc(o.title)} from comparison">Remove</button></th>`).join('')}</tr></thead>
    <tbody>
      ${line('Fit score', (x, i) => `<div class="cmp-score">${ring(x.r, 'ring-sm')}<span class="band-text-${x.r.band.id}">${x.r.band.label}</span>${top(bestScore[i])}</div>`)}
      ${line('Readiness', (x) => `${readinessBadge(x.rep.level)}`)}
      ${[...rows[0].r.gates, ...rows[0].r.checks].map((c0) => line(esc(c0.label), (x) => statusCell([...x.r.gates, ...x.r.checks].find((c) => c.key === c0.key)))).join('')}
      ${line('Hourly pay', (x, i) => `${esc(x.pay.text?.hourly || x.pay.note || 'Not listed')}${top(bestPay[i])}`)}
      ${line('Weekly pay', (x) => esc(x.pay.text?.weekly || 'Not available'))}
      ${line('Yearly pay', (x) => esc(x.pay.text?.yearly || 'Not available'))}
      ${line('Weekly hours', (x) => esc(describeHours(x.o.hours)))}
      ${line('Where', (x) => esc(placeText(x.o)))}
      ${line('Travel each week', (x) => (x.week.tripHours ? `About ${x.week.tripHours} hours` : x.o.workMode === 'remote' ? 'None' : !x.o.workMode ? 'Work mode not listed' : x.o.city !== state.profile.city ? `Outside ${esc(state.profile.city)}` : x.week.onsiteUnknown ? 'In person days not listed' : 'Not estimated'))}
      ${line('Schedule clashes', (x) => { const n = x.week.cells.filter((c) => c.conflict).length; return n ? `<span class="chk-inline s-conflict">${n} time block${n === 1 ? '' : 's'}</span>` : x.week.unknown ? 'Shift times not listed' : 'None'; })}
      ${line('Details listed', (x) => `${x.r.confirmedShare}%`)}
      ${line('Questions to ask', (x) => String(x.qs.length))}
      ${line('Apply by', (x) => formatDay(x.o.deadline))}
    </tbody>
  </table></div>
  <p class="hint">Pay is normalized only where the posting gives a figure. Weekly and yearly figures assume the hours shown in each listing. FitCheck never fills a gap with a guess.</p>`;
}

/* ---------- Filters UI ---------- */
function buildFilters() {
  $('#f-types').innerHTML = OPPORTUNITY_TYPES.map((t) => `<label class="check"><input type="checkbox" name="ftype" value="${t.id}"> ${t.label}</label>`).join('');
  $('#f-modes').innerHTML = WORK_MODES.map((m) => `<label class="check"><input type="checkbox" name="fmode" value="${m.id}"> ${m.label}</label>`).join('');
  $('#sort').innerHTML = Object.entries(SORTS).map(([k, s]) => `<option value="${k}">${s.label}</option>`).join('');
  $('#sort').value = state.sort;
}
function syncFilterInputs() {
  $('#search').value = filters.query;
  $$('input[name="ftype"]').forEach((i) => { i.checked = filters.types.includes(i.value); });
  $$('input[name="fmode"]').forEach((i) => { i.checked = filters.modes.includes(i.value); });
  $('#f-min').value = String(filters.minScore);
  $('#f-hide-ineligible').checked = filters.hideIneligible;
  $('#f-hide-schedule').checked = filters.hideSchedule;
  $('#f-complete').checked = filters.completeOnly;
}
function readFilterInputs() {
  filters = {
    query: $('#search').value.trim(),
    types: $$('input[name="ftype"]:checked').map((i) => i.value),
    modes: $$('input[name="fmode"]:checked').map((i) => i.value),
    minScore: Number($('#f-min').value),
    hideIneligible: $('#f-hide-ineligible').checked,
    hideSchedule: $('#f-hide-schedule').checked,
    completeOnly: $('#f-complete').checked,
  };
}
function clearFilters() {
  filters = copyOf(DEFAULT_FILTERS);
  syncFilterInputs();
  render();
  toast('Filters cleared.');
}

/* ---------- Preferences form ---------- */
function opt(value, label, selected) {
  return `<option value="${esc(value)}"${selected ? ' selected' : ''}>${esc(label)}</option>`;
}
function schedRows(name, what) {
  return BLOCKS.map((b) => `<tr><th scope="row">${b[0].toUpperCase() + b.slice(1)}<span class="sched-hours">${BLOCK_HOURS[b]}</span></th>${DAYS.map((d) => `<td><label class="sched-cell"><input type="checkbox" name="${name}" value="${d}-${b}" aria-label="${what} on ${DAY_NAMES[d]} ${b}"><span aria-hidden="true"></span></label></td>`).join('')}</tr>`).join('');
}
function buildProfileForm() {
  $('#p-degree').innerHTML = DEGREE_LEVELS.map((d) => opt(d, degreeName(d))).join('');
  $('#p-major').innerHTML = MAJORS.map((m) => opt(m, m)).join('');
  $('#p-grad-month').innerHTML = MONTH_NAMES.map((m, i) => opt(String(i + 1).padStart(2, '0'), m)).join('');
  $('#p-grad-year').innerHTML = [2026, 2027, 2028, 2029, 2030].map((y) => opt(y, y)).join('');
  $('#p-city').innerHTML = CITIES.map((c) => opt(c, c)).join('');
  $('#p-auth').innerHTML = AUTHORIZATION.map((a) => opt(a.id, a.label)).join('');
  $('#p-types').innerHTML = OPPORTUNITY_TYPES.map((t) => `<label class="check"><input type="checkbox" name="ptype" value="${t.id}"> ${t.label}</label>`).join('');
  $('#p-fields').innerHTML = CAREER_FIELDS.map((f) => `<label class="check"><input type="checkbox" name="pfield" value="${esc(f)}"> ${esc(f)}</label>`).join('');
  $('#p-modes').innerHTML = WORK_MODES.map((m) => `<label class="check"><input type="checkbox" name="pmode" value="${m.id}"> ${m.label}</label>`).join('');
  const head = `<td></td>${DAYS.map((d) => `<th scope="col"><abbr title="${DAY_NAMES[d]}">${d}</abbr></th>`).join('')}`;
  $('#sched-head').innerHTML = head;
  $('#job-head').innerHTML = head;
  $('#sched-body').innerHTML = schedRows('pclass', 'Class');
  $('#job-body').innerHTML = schedRows('pjob', 'Current job');
  $('#scenario-grid').innerHTML = SCENARIOS.map((s) => `<button type="button" class="scenario" data-scenario="${s.id}" aria-pressed="false"><span class="scenario-label">${esc(s.label)}</span><span class="scenario-name">${esc(s.profile.name)}</span><span class="scenario-sum">${esc(s.summary)}</span></button>`).join('');
}
function syncProfileForm() {
  const p = state.profile;
  $('#p-name').value = p.name;
  $('#p-degree').value = p.degreeLevel;
  $('#p-major').value = p.major;
  const [y, m] = p.gradMonth.split('-');
  $('#p-grad-month').value = m;
  if (![...$('#p-grad-year').options].some((o) => o.value === y)) $('#p-grad-year').insertAdjacentHTML('beforeend', opt(y, y));
  $('#p-grad-year').value = y;
  $('#p-city').value = p.city;
  $('#p-auth').value = p.authorization;
  $('#p-relocate').checked = p.willingToRelocate;
  $('#p-pay').value = p.minHourly;
  $('#p-hours').value = p.maxHours;
  $$('input[name="ptype"]').forEach((i) => { i.checked = p.types.includes(i.value); });
  $$('input[name="pfield"]').forEach((i) => { i.checked = p.fields.includes(i.value); });
  $$('input[name="pmode"]').forEach((i) => { i.checked = p.workModes.includes(i.value); });
  $$('input[name="pclass"]').forEach((i) => { i.checked = p.classes.includes(i.value); });
  $$('input[name="pjob"]').forEach((i) => { i.checked = p.jobBlocks.includes(i.value); });
  setInvalid($('#p-pay'), false);
  setInvalid($('#p-hours'), false);
  syncScenarioButtons();
}
function syncScenarioButtons() {
  $$('[data-scenario]').forEach((b) => {
    const s = SCENARIOS.find((x) => x.id === b.dataset.scenario);
    b.setAttribute('aria-pressed', String(!profileDiff(state.profile, s.profile).length));
  });
}
function setInvalid(input, bad, msg) {
  input.setAttribute('aria-invalid', String(bad));
  const hint = $(`#${input.getAttribute('aria-describedby')}`);
  if (!hint.dataset.base) hint.dataset.base = hint.textContent;
  hint.textContent = bad ? msg : hint.dataset.base;
  hint.classList.toggle('hint-error', bad);
}
function readProfileForm(changed) {
  const p = state.profile;
  const pay = $('#p-pay');
  const hours = $('#p-hours');
  const payN = Number(pay.value);
  const hoursN = Number(hours.value);
  const payOk = pay.value !== '' && Number.isFinite(payN) && payN >= 0 && payN <= 200;
  const hoursOk = hours.value !== '' && Number.isFinite(hoursN) && hoursN >= 1 && hoursN <= 60;
  setInvalid(pay, !payOk, 'Enter a number from 0 to 200. The last valid value is still in use.');
  setInvalid(hours, !hoursOk, 'Enter a number from 1 to 60. The last valid value is still in use.');
  // A time block is either a class or a current job. The box just ticked wins.
  if (changed?.name === 'pclass' && changed.checked) { const j = $(`input[name="pjob"][value="${changed.value}"]`); if (j) j.checked = false; }
  if (changed?.name === 'pjob' && changed.checked) { const c = $(`input[name="pclass"][value="${changed.value}"]`); if (c) c.checked = false; }
  state.profile = sanitizeProfile({
    name: $('#p-name').value,
    degreeLevel: $('#p-degree').value,
    major: $('#p-major').value,
    gradMonth: `${$('#p-grad-year').value}-${$('#p-grad-month').value}`,
    types: $$('input[name="ptype"]:checked').map((i) => i.value),
    fields: $$('input[name="pfield"]:checked').map((i) => i.value),
    workModes: $$('input[name="pmode"]:checked').map((i) => i.value),
    city: $('#p-city').value,
    willingToRelocate: $('#p-relocate').checked,
    minHourly: payOk ? payN : p.minHourly,
    maxHours: hoursOk ? hoursN : p.maxHours,
    classes: $$('input[name="pclass"]:checked').map((i) => i.value),
    jobBlocks: $$('input[name="pjob"]:checked').map((i) => i.value),
    authorization: $('#p-auth').value,
  });
}
function loadScenario(id, { quiet = false } = {}) {
  const s = SCENARIOS.find((x) => x.id === id);
  if (!s) return;
  const before = { profile: copyOf(state.profile), scenario: state.scenario };
  state.profile = sanitizeProfile(copyOf(s.profile));
  state.scenario = id;
  persist();
  recompute();
  if (view === 'profile') syncProfileForm();
  render();
  if (!quiet) {
    toast(`Loaded ${s.profile.name}, the sample ${s.label.toLowerCase()} student.`, () => {
      state.profile = before.profile;
      state.scenario = before.scenario;
      persist();
      recompute();
      if (view === 'profile') syncProfileForm();
      render();
    });
  }
}
let previewMsgTimer;
function renderPreview(announce) {
  const visible = OPPORTUNITIES.filter((o) => !state.dismissed.includes(o.id));
  const sorted = selectOpportunities(visible, scores, DEFAULT_FILTERS, 'fit');
  $('#preview-list').innerHTML = sorted.slice(0, 5).map((o) => {
    const r = scores.get(o.id);
    return `<li>${ring(r, 'ring-sm')}<div><p class="pv-title">${esc(o.title)}</p><p class="pv-emp">${esc(o.employer)} <span aria-hidden="true">·</span> <span class="band-text-${r.band.id}">${r.band.label}</span></p></div></li>`;
  }).join('');
  const strong = sorted.filter((o) => scores.get(o.id).score >= 80).length;
  const good = sorted.filter((o) => scores.get(o.id).score >= 60).length;
  const elig = sorted.filter((o) => scores.get(o.id).eligibilityConflicts.length).length;
  const sched = sorted.filter((o) => scores.get(o.id).availabilityConflicts.length).length;
  const text = `${strong} strong and ${good} good or better fits out of ${sorted.length}. ${elig} with eligibility conflicts, ${sched} with schedule conflicts.`;
  clearTimeout(previewMsgTimer);
  if (announce) previewMsgTimer = setTimeout(() => { $('#preview-stats').textContent = `Scores updated. ${text}`; }, 400);
  else $('#preview-stats').textContent = text;
}

/* ---------- Routing and render ---------- */
const VIEWS = ['discover', 'insights', 'tracker', 'compare', 'dismissed', 'profile'];
const VIEW_TITLES = { insights: 'Insights', discover: 'Discover', tracker: 'Tracker', compare: 'Compare', dismissed: 'Dismissed', profile: 'My preferences' };
const HEADINGS = { insights: '#insights-heading', discover: '#list-heading', dismissed: '#list-heading', tracker: '#tracker-heading', compare: '#compare-heading', profile: '#profile-heading' };
function setView(v) {
  view = VIEWS.includes(v) ? v : 'discover';
  $('#view-list').hidden = !['discover', 'dismissed'].includes(view);
  $('#view-tracker').hidden = view !== 'tracker';
  $('#view-insights').hidden = view !== 'insights';
  $('#view-compare').hidden = view !== 'compare';
  $('#view-profile').hidden = view !== 'profile';
  $$('[data-view-link]').forEach((a) => {
    if (a.dataset.viewLink === view) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  document.title = `${VIEW_TITLES[view]} | Handshake FitCheck prototype`;
}
function render(opts = {}) {
  renderCounts();
  syncStudentSwitch();
  renderStatusbar();
  applyPrefs();
  if (view === 'profile') { renderPreview(false); syncScenarioButtons(); }
  else if (view === 'tracker') withFocus(renderTracker, opts.keepFocus);
  else if (view === 'insights') withFocus(renderInsights, opts.keepFocus);
  else if (view === 'compare') withFocus(renderCompare, opts.keepFocus);
  else renderList(opts);
  if (view !== 'discover' && view !== 'dismissed') renderDetail(opts.keepFocus);
}
function onRoute(initial = false) {
  let v = location.hash.replace('#', '') || 'discover';
  if (v === 'saved') v = 'tracker'; // links from version 1
  const prev = view;
  setView(v);
  if (view === 'profile') syncProfileForm();
  if (view !== prev) selectedId = null;
  render();
  if (!initial) {
    window.scrollTo(0, 0);
    $(HEADINGS[view]).focus({ preventScroll: true });
  }
}
function go(v) {
  if (location.hash === `#${v}`) onRoute();
  else location.hash = v;
}

/* ---------- Guided demo ---------- */
const TOUR_STEPS = [
  {
    title: 'Meet a fictional student',
    text: 'Jordan is a sample Computer Science junior. FitCheck scores all 20 made-up listings against Jordan\'s degree, graduation date, schedule, pay and goals, and shows every reason.',
    run: () => { loadScenario('undergrad', { quiet: true }); detailTab = 'overview'; closeDialog($('#detail-dialog'), false); go('discover'); },
  },
  {
    title: 'A strong fit, explained',
    text: 'Every point is visible. Seven checks, each with its weight and the posting\'s own words. Nothing is hidden behind a single number.',
    run: () => { go('discover'); openDetail('lra-data-intern', null, 'overview'); },
  },
  {
    title: 'Firm limits come first',
    text: 'This backend internship fits Jordan on every preference, but two of its three afternoon shifts land on Jordan\'s classes. Class times, weekly hours, a current job and travel time are firm limits, so a clash like this can never be a Strong fit, and the grid shows exactly where it happens.',
    run: () => { go('discover'); openDetail('chs-backend-intern', null, 'schedule'); },
  },
  {
    title: 'Try a change without risk',
    text: 'The What if simulation moves a class and recalculates instantly. Nothing is saved until the student selects Apply.',
    run: () => {
      go('discover');
      const o = byId.get('chs-backend-intern');
      const week = weeklySchedule(state.profile, o, scores.get(o.id));
      draft.classes = draft.classes.filter((s) => !week.cells.some((c) => c.slot === s && c.cls && c.shift));
      recomputeDraft();
      openDetail('chs-backend-intern', null, 'whatif');
    },
  },
  {
    title: 'Eligibility, separated from preference',
    text: 'Hard constraints, flexible preferences, what the posting confirms and what it leaves unknown are kept apart. Unknown is never treated as yes.',
    run: () => { resetDraft(); go('discover'); openDetail('qsc-fin-analyst', null, 'eligibility'); },
  },
  {
    title: 'Questions from real gaps',
    text: 'FitCheck drafts recruiter questions only for details this posting leaves out. The student copies them into their own message. Nothing is sent.',
    run: () => { go('discover'); openDetail('hlh-ux-intern', null, 'questions'); },
  },
  {
    title: 'Compare up to four',
    text: 'Scores, firm limits, normalized pay, travel and open questions side by side. Pay is converted only where the listing gives a figure.',
    run: () => { detailTab = 'overview'; closeDialog($('#detail-dialog'), false); state.compare = ['lra-data-intern', 'bps-swe-intern', 'kae-test-intern', 'qsc-fin-analyst']; go('compare'); },
  },
  {
    title: 'From saved to interview',
    text: 'The tracker turns each listing into a readiness report with the next step and the deadline, so the student knows what to do today.',
    run: () => { detailTab = 'overview'; state.tracker = { 'lra-data-intern': 'ready', 'kae-test-intern': 'researching', 'gpu-nlp-ra': 'saved' }; go('tracker'); },
  },
  {
    title: 'The whole picture',
    text: 'Insights sums up every listing with the same rules: how many fit, what blocks the rest, pay against fit, and which deadlines come first.',
    run: () => { detailTab = 'overview'; go('insights'); },
  },
  {
    title: 'Same listings, a different student',
    text: 'Lin will need visa sponsorship. Postings that say they cannot sponsor move down with a clear eligibility conflict, and listings that say nothing get a question instead of a guess. Try the other sample students in My preferences.',
    run: () => { detailTab = 'overview'; loadScenario('international', { quiet: true }); go('discover'); },
  },
];
const TOUR_FLAG = 'fitcheck:tour';
function startTour() {
  // The guided demo walks through the fictional demo listings, so it runs there and comes back afterwards.
  if (IS_LIVE) {
    try { sessionStorage.setItem(TOUR_FLAG, 'from-live'); } catch { /* private mode */ }
    location.href = `${location.pathname}?data=demo#discover`;
    return;
  }
  tour = { step: 0, snapshot: copyOf({ profile: state.profile, tracker: state.tracker, dismissed: state.dismissed, compare: state.compare, scenario: state.scenario }), filters: copyOf(filters), hash: location.hash };
  filters = copyOf(DEFAULT_FILTERS);
  syncFilterInputs();
  document.body.classList.add('touring');
  $('#tour').hidden = false;
  showTourStep();
}
function showTourStep() {
  const s = TOUR_STEPS[tour.step];
  s.run();
  $('#tour-step').textContent = `Step ${tour.step + 1} of ${TOUR_STEPS.length}`;
  $('#tour-title').textContent = s.title;
  $('#tour-text').textContent = s.text;
  $('#tour-back').disabled = tour.step === 0;
  $('#tour-next').textContent = tour.step === TOUR_STEPS.length - 1 ? 'Finish' : 'Next';
  setTimeout(() => {
    // Bring what the step talks about into view: the detail pane on wide screens, otherwise the top of the view.
    const pane = $('#detail-pane');
    const showPane = ['discover', 'dismissed'].includes(view) && !narrow.matches && selectedId && tour.step > 0 && tour.step < 6;
    if (showPane) { $('.layout').scrollIntoView({ block: 'start' }); pane.scrollTop = 0; } else window.scrollTo(0, 0);
    $('#tour-title').focus({ preventScroll: true });
  }, 0);
}
function endTour() {
  if (!tour) return;
  const { snapshot, hash } = tour;
  filters = tour.filters;
  tour = null;
  Object.assign(state, snapshot);
  recompute();
  closeDialog($('#detail-dialog'), false);
  $('#tour').hidden = true;
  document.body.classList.remove('touring');
  syncFilterInputs();
  if (location.hash !== (hash || '#discover')) location.hash = hash || 'discover';
  else onRoute();
  $('#start-tour').focus();
  toast('Demo finished. Your own preferences and tracker are back.');
  let back = null;
  try { back = sessionStorage.getItem(TOUR_FLAG); sessionStorage.removeItem(TOUR_FLAG); } catch { /* private mode */ }
  if (back === 'from-live') location.href = `${location.pathname}?data=live#discover`;
}
$('#start-tour').addEventListener('click', () => (tour ? showTourStep() : startTour()));
$('#tour-next').addEventListener('click', () => {
  if (tour.step === TOUR_STEPS.length - 1) endTour();
  else { tour.step += 1; showTourStep(); }
});
$('#tour-back').addEventListener('click', () => { if (tour.step > 0) { tour.step -= 1; showTourStep(); } });
$('#tour-exit').addEventListener('click', endTour);
$('#tour').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); endTour(); } });



/* ---------- Insights ---------- */
/** Nudges chart points that would sit on top of each other, so every listing stays visible and clickable. */
function dodge(items, fx, fy) {
  const placed = [];
  return items.map((x) => {
    const px = fx(x);
    const py = fy(x);
    let dx = 0;
    let dy = 0;
    const offsets = [[0, 0], [32, 0], [-32, 0], [0, -24], [32, -24], [-32, -24], [64, 0], [-64, 0]];
    for (const [ox, oy] of offsets) {
      if (!placed.some((p) => Math.abs((p.px - px) * 900 + (p.dx - ox)) < 32 && Math.abs((p.py - py) * 280 - (p.dy - oy)) < 24)) { dx = ox; dy = oy; break; }
    }
    placed.push({ px, py, dx, dy });
    return { ...x, dx, dy };
  });
}
const CHECK_KEYS_HARD = ['authorization', 'degree', 'graduation', 'hours', 'schedule'];
const CHECK_KEYS_PREF = ['location', 'pay', 'goals'];
function renderInsights() {
  const list = OPPORTUNITIES.filter((o) => !state.dismissed.includes(o.id));
  const rs = list.map((o) => ({ o, r: scores.get(o.id) }));
  const n = rs.length || 1;
  $('#insights-sub').textContent = `${list.length} listings scored for ${state.profile.name}. Every figure comes from the same rules as the list.`;
  const bands = [
    ['strong', 'Strong fit', '80 to 100', 80], ['good', 'Good fit', '60 to 79', 60], ['partial', 'Partial fit', '40 to 59', 40], ['low', 'Low fit', 'under 40', null],
  ].map(([id, label, range, min]) => ({ id, label, range, min, count: rs.filter((x) => x.r.band.id === id).length }));
  const dist = `<section class="ipanel" aria-labelledby="in-dist"><h2 id="in-dist">Fit distribution</h2>
    <ul class="hbars">${bands.map((b) => `<li><span class="hb-label">${b.label}<span class="hint"> ${b.range}</span></span><span class="hb-track" aria-hidden="true"><span class="hb-fill band-${b.id}" style="width:${(b.count / n) * 100}%"></span></span><span class="hb-n">${b.count}</span>${b.min !== null ? `<button type="button" class="btn btn-link btn-sm" data-band-filter="${b.min}" aria-label="Show ${b.label.toLowerCase()} or better in Discover">Show</button>` : '<span></span>'}</li>`).join('')}</ul></section>`;

  const row = (k) => {
    const cs = rs.map((x) => [...x.r.gates, ...x.r.checks].find((c) => c.key === k));
    const c = { conflict: cs.filter((x) => x.status === 'conflict').length, partial: cs.filter((x) => x.status === 'partial').length, unknown: cs.filter((x) => x.status === 'unknown').length };
    const label = cs[0].label;
    return `<li><span class="hb-label">${esc(label)}</span><span class="hb-track hb-stack" aria-hidden="true"><span class="hb-seg s-conflict" style="width:${(c.conflict / n) * 100}%"></span><span class="hb-seg s-partial" style="width:${(c.partial / n) * 100}%"></span><span class="hb-seg s-unknown" style="width:${(c.unknown / n) * 100}%"></span></span><span class="hb-n">${c.conflict} conflict, ${c.partial} partly, ${c.unknown} not listed</span></li>`;
  };
  const blockers = `<section class="ipanel" aria-labelledby="in-block"><h2 id="in-block">What stands in the way</h2>
    <p class="hint">Listings per check that miss in full, in part, or say nothing.</p>
    <h3 class="ih3">Hard limits</h3><ul class="hbars hbars-wide">${CHECK_KEYS_HARD.map(row).join('')}</ul>
    <h3 class="ih3">Flexible preferences</h3><ul class="hbars hbars-wide">${CHECK_KEYS_PREF.map(row).join('')}</ul>
    <ul class="wk-legend" aria-hidden="true"><li><span class="wk-key hb-key s-conflict"></span>Conflict</li><li><span class="wk-key hb-key s-partial"></span>Partly fits</li><li><span class="wk-key hb-key s-unknown"></span>Not listed</li></ul></section>`;

  const paid = rs.map((x) => ({ ...x, pay: compensation(x.o) })).filter((x) => x.pay.hourly && x.pay.status !== 'unpaid');
  const unpaid = rs.filter((x) => !compensation(x.o).hourly || compensation(x.o).status === 'unpaid');
  const maxPay = Math.max(state.profile.minHourly, ...paid.map((x) => x.pay.hourly.max)) || 10;
  const xMax = Math.ceil((maxPay + 2) / 10) * 10;
  const pos = (v) => `${(v / xMax) * 100}%`;
  const ticks = Array.from({ length: xMax / 10 + 1 }, (_, i) => i * 10);
  const map = `<section class="ipanel ipanel-wide" aria-labelledby="in-map"><h2 id="in-map">Pay against fit</h2>
    <p class="hint">Each square is a listing at its top hourly rate. Top right is high fit and high pay. The dashed line is your $${state.profile.minHourly} minimum.</p>
    <div class="scatter">
      <div class="sc-plot">
        ${[20, 40, 60, 80].map((y) => `<span class="sc-grid${y === 80 ? ' sc-grid-strong' : ''}" style="bottom:${y}%"><span>${y}</span></span>`).join('')}
        <span class="sc-min" style="left:${pos(state.profile.minHourly)}" aria-hidden="true"></span>
        ${dodge(paid, (x) => x.pay.hourly.max / xMax, (x) => x.r.score / 100).map((x) => `<button type="button" class="sc-pt band-${x.r.band.id}" style="left:${pos(x.pay.hourly.max)};bottom:${x.r.score}%;--dx:${x.dx}px;--dy:${x.dy}px" data-open="${x.o.id}" data-open-tab="pay" aria-haspopup="dialog" aria-label="${esc(x.o.title)} at ${esc(x.o.employer)}: fit ${x.r.score}, up to ${esc(x.pay.text.hourly.split(' to ').pop())} an hour"><span aria-hidden="true">${x.r.score}</span></button>`).join('')}
      </div>
      <div class="sc-x" aria-hidden="true">${ticks.map((t) => `<span style="left:${pos(t)}">$${t}</span>`).join('')}</div>
      <p class="sc-axis" aria-hidden="true">Top hourly pay</p>
    </div>
    ${unpaid.length ? `<p class="hint">Not on the chart, pay not listed or unpaid: ${unpaid.map((x) => esc(x.o.title)).join(', ')}.</p>` : ''}</section>`;

  const buckets = [['Closes within 14 days', 0, 14], ['15 to 30 days', 15, 30], ['31 to 60 days', 31, 60], ['Later', 61, 9999], ['Deadline not listed', null, null]];
  const runway = `<section class="ipanel" aria-labelledby="in-run"><h2 id="in-run">Deadline runway</h2>
    ${buckets.map(([label, lo, hi]) => {
      const items = rs.filter((x) => { const d = daysUntil(x.o.deadline); return lo === null ? d === null : d !== null && d >= lo && d <= hi; })
        .sort((a, b) => String(a.o.deadline).localeCompare(String(b.o.deadline)) || b.r.score - a.r.score);
      if (lo === null && !items.length) return '';
      return `<h3 class="ih3">${label} <span class="count">${items.length}</span></h3>${items.length ? `<ul class="runway">${items.map((x) => `<li>${ring(x.r, 'ring-sm')}<button type="button" class="link-btn" data-open="${x.o.id}" data-open-tab="readiness" aria-haspopup="dialog">${esc(x.o.title)}</button><span class="hint">${formatDay(x.o.deadline)}</span></li>`).join('')}</ul>` : '<p class="column-empty">None</p>'}`;
    }).join('')}</section>`;

  const LEVEL_ORDER = { ready: 0, tradeoffs: 1, questions: 2, resolve: 3, 'not-recommended': 4 };
  const moves = rs.map((x) => ({ ...x, rep: readinessReport(state.profile, x.o, state.tracker[x.o.id], x.r) }))
    .filter((x) => (x.rep.days === null || x.rep.days >= 0) && LEVEL_ORDER[x.rep.level] <= 2)
    .sort((a, b) => LEVEL_ORDER[a.rep.level] - LEVEL_ORDER[b.rep.level] || a.rep.days - b.rep.days).slice(0, 4);
  const next = `<section class="ipanel" aria-labelledby="in-next"><h2 id="in-next">Best next moves</h2>
    <p class="hint">Ready listings first, then the nearest deadline.</p>
    ${moves.length ? `<ol class="moves">${moves.map((x) => `<li>${ring(x.r, 'ring-sm')}<div><button type="button" class="link-btn" data-open="${x.o.id}" data-open-tab="readiness" aria-haspopup="dialog">${esc(x.o.title)}</button><p class="hint">${esc(x.o.employer)} · ${x.o.deadline ? `apply by ${formatDay(x.o.deadline)}` : 'deadline not listed'}</p><p>${readinessBadge(x.rep.level)} ${esc((x.rep.steps.find((s) => !['optional', 'info', 'urgent'].includes(s.kind)) || x.rep.steps[0]).text)}</p></div></li>`).join('')}</ol>` : '<p class="column-empty">No listing is ready yet. The What if tab shows what would change that.</p>'}</section>`;

  const avg = Math.round(rs.reduce((a, x) => a + x.r.confirmedShare, 0) / n);
  const gaps = [...rs].sort((a, b) => a.r.confirmedShare - b.r.confirmedShare)[0];
  const complete = `<section class="ipanel" aria-labelledby="in-comp"><h2 id="in-comp">Information quality</h2>
    <p class="big-n">${avg}%</p><p class="hint">Average share of the details FitCheck checks that employers listed.</p>
    <p>${rs.filter((x) => !x.r.missing.length).length} of ${rs.length} listings are complete. ${gaps ? `The biggest gap is ${esc(gaps.o.title)} at ${gaps.r.confirmedShare}%.` : ''}</p></section>`;

  $('#insights-body').innerHTML = `${dist}${next}${map}${blockers}${runway}${complete}`;
}

/* ---------- Density, theme, bulk actions and status bar ---------- */
function applyPrefs() {
  document.documentElement.dataset.theme = state.theme;
  document.documentElement.dataset.density = state.density;
  $('#theme-toggle').setAttribute('aria-pressed', String(state.theme === 'dark'));
  $('#density-toggle').setAttribute('aria-pressed', String(state.density === 'compact'));
}
$('#theme-toggle').addEventListener('click', () => { state.theme = state.theme === 'dark' ? 'light' : 'dark'; persist(); applyPrefs(); toast(state.theme === 'dark' ? 'Dark theme on.' : 'Light theme on.'); });
$('#density-toggle').addEventListener('click', () => { state.density = state.density === 'compact' ? 'comfortable' : 'compact'; persist(); applyPrefs(); });
function renderBulk() {
  for (const id of [...bulk]) if (!byId.has(id) || !$(`#cards > li[data-id="${id}"]`)) bulk.delete(id);
  const bar = $('#bulk-bar');
  bar.hidden = bulk.size === 0;
  $('#bulk-count').textContent = `${bulk.size} selected`;
  $('#bulk-save').hidden = view === 'dismissed';
  $('#bulk-compare').hidden = view === 'dismissed';
  $('#bulk-dismiss').textContent = view === 'dismissed' ? 'Restore selected' : 'Dismiss selected';
}
function bulkAction(kind) {
  const ids = [...bulk];
  if (!ids.length) return;
  if (kind === 'save') {
    for (const id of ids) if (!state.tracker[id]) state.tracker[id] = 'saved';
    toast(`Saved ${ids.length} listing${ids.length === 1 ? '' : 's'} to your tracker.`);
  } else if (kind === 'compare') {
    const room = MAX_COMPARE - state.compare.length;
    const add = ids.filter((id) => !state.compare.includes(id)).slice(0, Math.max(0, room));
    state.compare.push(...add);
    const left = ids.filter((id) => !state.compare.includes(id)).length;
    toast(left ? `Added ${add.length}. The comparison holds ${MAX_COMPARE}, so ${left} did not fit.` : `Added ${add.length} to the comparison.`);
  } else if (kind === 'dismiss') {
    const before = { dismissed: [...state.dismissed], tracker: { ...state.tracker }, compare: [...state.compare] };
    if (view === 'dismissed') {
      state.dismissed = state.dismissed.filter((x) => !ids.includes(x));
      toast(`Restored ${ids.length} listing${ids.length === 1 ? '' : 's'} to Discover.`);
    } else {
      state.dismissed.push(...ids.filter((x) => !state.dismissed.includes(x)));
      for (const id of ids) delete state.tracker[id];
      state.compare = state.compare.filter((x) => !ids.includes(x));
      toast(`Dismissed ${ids.length} listing${ids.length === 1 ? '' : 's'}.`, () => { Object.assign(state, before); persist(); render(); });
    }
    if (ids.includes(selectedId)) selectedId = null;
  }
  bulk.clear();
  persist();
  render();
  $('#list-heading').focus({ preventScroll: true });
}
$('#bulk-save').addEventListener('click', () => bulkAction('save'));
$('#bulk-compare').addEventListener('click', () => bulkAction('compare'));
$('#bulk-dismiss').addEventListener('click', () => bulkAction('dismiss'));
$('#bulk-clear').addEventListener('click', () => { bulk.clear(); render(); $('#list-heading').focus({ preventScroll: true }); });
document.addEventListener('change', (e) => {
  const id = e.target.dataset?.select;
  if (!id) return;
  if (e.target.checked) bulk.add(id); else bulk.delete(id);
  e.target.closest('li')?.classList.toggle('is-checked', e.target.checked);
  renderBulk();
});
function renderStatusbar() {
  const data = IS_LIVE
    ? `${OPPORTUNITIES.length} real postings from ${LIVE_META.boards} employer job boards · Last verified ${verifiedText(LIVE_META.verifiedAt)}`
    : `${OPPORTUNITIES.length} fictional demo listings · Demo date ${formatDay('2026-12-29')}`;
  $('#statusbar').textContent = `Ruleset 4.0 · ${data} · ${SCENARIOS.length} fictional sample students · Scored in ${lastScoreMs < 1 ? 'under 1' : Math.round(lastScoreMs)} ms · Stored only in this browser`;
}

/* ---------- Export, print and the student switcher ---------- */
function csvCell(v) {
  const t = String(v ?? '');
  return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}
export function comparisonCsv(ids) {
  const head = ['Listing', 'Employer', 'Fit score', 'Band', 'Readiness', ...CHECK_ORDER.map((k) => CHECK_LABELS[k]), 'Hourly pay', 'Weekly pay', 'Yearly pay', 'Weekly hours', 'Where', 'Details listed', 'Questions to ask', 'Apply by'];
  const rows = ids.map((id) => {
    const o = byId.get(id);
    const r = scores.get(id);
    const pay = compensation(o);
    const rep = readinessReport(state.profile, o, state.tracker[id], r);
    const all = [...r.gates, ...r.checks];
    return [o.title, o.employer, r.score, r.band.label, rep.headline, ...CHECK_ORDER.map((k) => statusText(all.find((c) => c.key === k))),
      pay.text?.hourly || pay.note, pay.text?.weekly || '', pay.text?.yearly || '', describeHours(o.hours), placeText(o), `${r.confirmedShare}%`,
      recruiterQuestions(state.profile, o, r).length, o.deadline];
  });
  return [`# FitCheck comparison for ${state.profile.name}. Prototype with made-up data.`, head, ...rows].map((r) => (Array.isArray(r) ? r.map(csvCell).join(',') : r)).join('\r\n');
}
const CHECK_ORDER = ['authorization', 'degree', 'graduation', 'location', 'pay', 'hours', 'schedule', 'goals'];
function exportCsv() {
  const blob = new Blob([comparisonCsv(state.compare)], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'fitcheck-comparison.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast(`Exported ${state.compare.length} listings as a CSV file.`);
}
function syncStudentSwitch() {
  const sel = $('#student-switch');
  const match = SCENARIOS.find((s) => !profileDiff(state.profile, s.profile).length);
  sel.innerHTML = (match ? '' : '<option value="">Custom preferences</option>') + SCENARIOS.map((s) => `<option value="${s.id}">${esc(s.profile.name)}, ${esc(s.label.toLowerCase())}</option>`).join('');
  sel.value = match ? match.id : '';
}

/* ---------- Command palette ---------- */
let cmdkItems = [];
let cmdkIndex = 0;
function cmdkCandidates(q) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hit = (text) => words.every((w) => text.toLowerCase().includes(w));
  const go = [
    { kind: 'View', label: 'Go to Discover', hint: 'All listings', run: () => navTo('discover') },
    { kind: 'View', label: 'Go to Insights', hint: 'Charts across every listing', run: () => navTo('insights') },
    { kind: 'View', label: 'Go to Tracker', hint: `${Object.keys(state.tracker).length} tracked`, run: () => navTo('tracker') },
    { kind: 'View', label: 'Go to Compare', hint: `${state.compare.length} picked`, run: () => navTo('compare') },
    { kind: 'View', label: 'Go to Dismissed', hint: `${state.dismissed.length} dismissed`, run: () => navTo('dismissed') },
    { kind: 'View', label: 'Go to My preferences', hint: 'Edit what fits you', run: () => navTo('profile') },
    { kind: 'Action', label: 'Start the guided demo', hint: 'Ten steps', run: () => (tour ? showTourStep() : startTour()) },
    { kind: 'Action', label: 'How scoring works', hint: 'Weights and caps', run: () => $('#how-dialog').showModal() },
    { kind: 'Action', label: 'Keyboard shortcuts', hint: 'Press ?', run: () => $('#keys-dialog').showModal() },
    { kind: 'Action', label: state.theme === 'dark' ? 'Switch to the light theme' : 'Switch to the dark theme', hint: 'Theme', run: () => $('#theme-toggle').click() },
    { kind: 'Action', label: state.density === 'compact' ? 'Use comfortable rows' : 'Use compact rows', hint: 'Row density', run: () => { state.density = state.density === 'compact' ? 'comfortable' : 'compact'; persist(); applyPrefs(); } },
  ];
  const students = SCENARIOS.map((s) => ({ kind: 'Student', label: `Load ${s.profile.name}`, hint: s.summary, run: () => loadScenario(s.id) }));
  const listings = OPPORTUNITIES.filter((o) => !state.dismissed.includes(o.id)).map((o) => {
    const r = scores.get(o.id);
    return { kind: 'Listing', label: o.title, hint: `${o.employer} · ${r.band.label}`, result: r, search: `${o.title} ${o.employer} ${o.fields.join(' ')} ${o.city || 'remote'}`, run: () => { navTo('discover'); openDetail(o.id, null, 'overview'); } };
  }).sort((a, b) => b.result.score - a.result.score);
  const all = [...listings, ...students, ...go];
  return (words.length ? all.filter((x) => hit(`${x.label} ${x.hint} ${x.search || ''}`)) : [...listings.slice(0, 5), ...go.slice(0, 5), ...students.slice(0, 3)]).slice(0, 14);
}
function navTo(v) {
  if (location.hash !== `#${v}`) location.hash = v;
  else onRoute();
}
function renderCmdk() {
  const q = $('#cmdk-q').value;
  cmdkItems = cmdkCandidates(q);
  cmdkIndex = Math.min(cmdkIndex, Math.max(0, cmdkItems.length - 1));
  let lastKind = '';
  $('#cmdk-list').innerHTML = cmdkItems.length ? cmdkItems.map((x, i) => {
    const group = x.kind !== lastKind ? `<li class="cmdk-group" role="presentation">${x.kind === 'Listing' ? 'Listings' : x.kind === 'Student' ? 'Sample students' : x.kind === 'View' ? 'Go to' : 'Actions'}</li>` : '';
    lastKind = x.kind;
    return `${group}<li class="cmdk-item" role="option" id="cmdk-opt-${i}" data-cmdk="${i}" aria-selected="${i === cmdkIndex}">${x.result ? ring(x.result, 'ring-sm') : `<span class="cmdk-kind">${x.kind}</span>`}<span class="cmdk-main"><strong>${esc(x.label)}</strong><span>${esc(x.hint)}</span></span></li>`;
  }).join('') : '<li class="cmdk-empty" role="presentation">No matches</li>';
  $('#cmdk-q').setAttribute('aria-activedescendant', cmdkItems.length ? `cmdk-opt-${cmdkIndex}` : '');
  $(`#cmdk-opt-${cmdkIndex}`)?.scrollIntoView({ block: 'nearest' });
}
function openCmdk() {
  lastTrigger = document.activeElement;
  const dlg = $('#cmdk');
  $('#cmdk-q').value = '';
  cmdkIndex = 0;
  renderCmdk();
  if (!dlg.open) dlg.showModal();
  $('#cmdk-q').focus();
}
function runCmdk(i) {
  const item = cmdkItems[i];
  if (!item) return;
  $('#cmdk').close();
  item.run();
}
$('#cmdk-q').addEventListener('input', () => { cmdkIndex = 0; renderCmdk(); });
$('#cmdk-q').addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') { e.preventDefault(); cmdkIndex = (cmdkIndex + 1) % Math.max(1, cmdkItems.length); renderCmdk(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); cmdkIndex = (cmdkIndex - 1 + cmdkItems.length) % Math.max(1, cmdkItems.length); renderCmdk(); }
  else if (e.key === 'Enter') { e.preventDefault(); runCmdk(cmdkIndex); }
});
$('#cmdk-list').addEventListener('click', (e) => {
  const li = e.target.closest('[data-cmdk]');
  if (li) runCmdk(Number(li.dataset.cmdk));
});
$('#open-cmdk').addEventListener('click', openCmdk);
$('#open-keys').addEventListener('click', (e) => { lastTrigger = e.currentTarget; $('#keys-dialog').showModal(); });
$('#student-switch').addEventListener('change', (e) => { if (e.target.value) loadScenario(e.target.value); });

/* ---------- Keyboard shortcuts ---------- */
let gPending = 0;
function moveSelection(step) {
  if (!['discover', 'dismissed'].includes(view)) return;
  const ids = $$('#cards > li').map((li) => li.dataset.id);
  if (!ids.length) return;
  const i = ids.indexOf(selectedId);
  const next = ids[Math.min(ids.length - 1, Math.max(0, i + step))] || ids[0];
  const btn = $(`#cards [data-open="${next}"]`);
  if (narrow.matches) { btn.focus(); return; }
  openDetail(next, btn, detailTab);
  btn.focus({ preventScroll: true });
  btn.closest('li').scrollIntoView({ block: 'nearest' });
}
document.addEventListener('keydown', (e) => {
  const t = e.target;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openCmdk(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (t.closest && (t.closest('input, select, textarea, [contenteditable]') || t.closest('dialog[open]:not(#detail-dialog)'))) return;
  const k = e.key;
  if (gPending && Date.now() - gPending < 1200) {
    gPending = 0;
    const dest = { d: 'discover', i: 'insights', t: 'tracker', c: 'compare', p: 'profile', x: 'dismissed' }[k.toLowerCase()];
    if (dest) { e.preventDefault(); navTo(dest); }
    return;
  }
  if (k === 'g') { gPending = Date.now(); return; }
  if (k === '?') { e.preventDefault(); lastTrigger = t; $('#keys-dialog').showModal(); return; }
  if (k === '/' && ['discover', 'dismissed'].includes(view)) { e.preventDefault(); $('#search').focus(); return; }
  if (k === 'j') { e.preventDefault(); moveSelection(1); return; }
  if (k === 'k') { e.preventDefault(); moveSelection(-1); return; }
  const current = $('#detail-dialog').open ? dialogId : selectedId;
  if (!current || !['discover', 'dismissed'].includes(view)) return;
  if (k === 's' && !state.dismissed.includes(current)) { e.preventDefault(); toggleSave(current); }
  else if (k === 'c' && !state.dismissed.includes(current)) { e.preventDefault(); toggleCompare(current); }
  else if (/^[1-7]$/.test(k)) { e.preventDefault(); selectTab(TABS[Number(k) - 1].id, false); }
});

/* ---------- Events ---------- */
document.addEventListener('click', (e) => {
  const t = e.target.closest('button, a, input, label, select, summary');
  // A click anywhere on a listing row that is not one of its controls opens the listing.
  if (!t) {
    const row = e.target.closest('#cards > li');
    if (row && !window.getSelection()?.toString()) {
      const btn = row.querySelector('[data-open]');
      openDetail(row.dataset.id, btn, detailTab);
      if (!narrow.matches) btn.focus({ preventScroll: true });
    }
    return;
  }
  if (t.dataset.bandFilter !== undefined) { filters = { ...copyOf(DEFAULT_FILTERS), minScore: Number(t.dataset.bandFilter) }; syncFilterInputs(); navTo('discover'); return; }
  if (t.dataset.sortCol) { state.sort = t.dataset.sortCol; $('#sort').value = state.sort; persist(); render(); toast(`Sorted by ${SORTS[state.sort].label.toLowerCase()}.`); return; }
  if (t.dataset.open) openDetail(t.dataset.open, t, t.dataset.openTab || (view === 'tracker' ? 'readiness' : detailTab));
  else if (t.dataset.tab) selectTab(t.dataset.tab);
  else if (t.dataset.save) toggleSave(t.dataset.save);
  else if (t.dataset.compare) toggleCompare(t.dataset.compare);
  else if (t.dataset.dismiss) dismiss(t.dataset.dismiss);
  else if (t.dataset.forget) { delete state.tracker[t.dataset.forget]; persist(); render(); toast('Removed from your tracker.'); }
  else if (t.dataset.restore) restore(t.dataset.restore);
  else if (t.dataset.copy) copySummary(t.dataset.copy);
  else if (t.dataset.copyQuestions) copyQuestions(t.dataset.copyQuestions, t.closest('.detail'));
  else if (t.dataset.copyReport) copyReport(t.dataset.copyReport);
  else if (t.dataset.wkToggle) toggleDraftClass(t.dataset.wkToggle);
  else if ('wiApply' in t.dataset) applyDraft();
  else if ('wiReset' in t.dataset) discardDraft();
  else if (t.dataset.scenario) loadScenario(t.dataset.scenario);
  else if (t.id === 'export-csv') exportCsv();
  else if ('print' in t.dataset) window.print();
  else if (t.id === 'compare-clear') { const before = [...state.compare]; state.compare = []; persist(); render(); toast('Comparison cleared.', () => { state.compare = before; persist(); render(); }); }
  else if ('clearFilters' in t.dataset || t.id === 'clear-filters') clearFilters();
  else if ('openHow' in t.dataset) { lastTrigger = t; $('#how-dialog').showModal(); }
  else if ('closeDialog' in t.dataset) closeDialog(t.closest('dialog'));
});
// Tabs follow the ARIA tabs pattern: arrows, Home and End move between tabs.
document.addEventListener('keydown', (e) => {
  const t = e.target;
  if (!t.dataset?.tab || t.getAttribute('role') !== 'tab') return;
  const ids = TABS.map((x) => x.id);
  let i = ids.indexOf(t.dataset.tab);
  if (e.key === 'ArrowRight') i = (i + 1) % ids.length;
  else if (e.key === 'ArrowLeft') i = (i - 1 + ids.length) % ids.length;
  else if (e.key === 'Home') i = 0;
  else if (e.key === 'End') i = ids.length - 1;
  else return;
  e.preventDefault();
  selectTab(ids[i]);
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.stage !== undefined) setStage(t.dataset.stage, t.value || null);
  else if (t.dataset.wiMode || t.dataset.wi === 'willingToRelocate') onWhatIfInput(t);
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.wi === 'maxHours' || t.dataset.wi === 'minHourly') onWhatIfInput(t);
});
$$('dialog').forEach((d) => {
  d.addEventListener('cancel', (e) => { e.preventDefault(); closeDialog(d); });
  d.addEventListener('click', (e) => { if (e.target === d) closeDialog(d); });
});
let searchTimer;
$('#search').addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => { readFilterInputs(); render(); }, 150);
});
$('#search').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { clearTimeout(searchTimer); readFilterInputs(); render(); }
});
$('#filter-form').addEventListener('change', () => { readFilterInputs(); render(); });
$('#sort').addEventListener('change', (e) => { state.sort = e.target.value; persist(); render(); });
$('#filters-details').addEventListener('toggle', (e) => $('#filters').classList.toggle('open', e.target.open));

const profileForm = $('#profile-form');
const onProfileChange = (e) => {
  if (e.target.closest('#scenario-grid')) return;
  readProfileForm(e.target);
  persist();
  recompute();
  renderCounts();
  renderPreview(true);
  syncScenarioButtons();
};
profileForm.addEventListener('input', onProfileChange);
profileForm.addEventListener('change', onProfileChange);
$('#reset-profile').addEventListener('click', () => {
  state.profile = defaultState().profile;
  state.scenario = 'undergrad';
  persist();
  recompute();
  syncProfileForm();
  renderCounts();
  renderPreview(true);
  toast(`Preferences reset to the sample student, ${SAMPLE_PROFILE.name}.`);
});

window.addEventListener('hashchange', () => {
  // Only view names route. Anything else (such as the skip link's #main) keeps the current view.
  const h = location.hash.slice(1);
  if (VIEWS.includes(h) || h === 'saved' || !h) onRoute();
});
$('.skip-link').addEventListener('click', (e) => {
  e.preventDefault();
  $('#main').focus();
});
window.addEventListener('storage', (e) => {
  if (e.key !== STORAGE_KEY || tour) return;
  state = Object.assign(state, loadState());
  recompute();
  if (view === 'profile') syncProfileForm();
  render();
});
narrow.addEventListener('change', () => {
  if (!narrow.matches && ['discover', 'dismissed'].includes(view)) closeDialog($('#detail-dialog'), false);
  render();
});

// Weights table in the "How scoring works" dialog.
$('#weights-body').innerHTML = [
  `<tr><td>${CHECK_LABELS.authorization}</td><td><span class="tag tag-hard">Hard limit</span></td><td>Gate</td></tr>`,
  ...Object.entries(WEIGHTS).map(([k, w]) => `<tr><td>${CHECK_LABELS[k]}</td><td>${ELIGIBILITY_KEYS.includes(k) || ['hours', 'schedule'].includes(k) ? '<span class="tag tag-hard">Hard limit</span>' : '<span class="tag tag-pref">Preference</span>'}</td><td>${w}</td></tr>`),
].join('');

recompute();
buildFilters();
buildProfileForm();
syncFilterInputs();
onRoute(true);
document.documentElement.classList.add('js-ready');

/* ---------- Real postings or demo listings ---------- */
function renderDataNotice() {
  const banner = $('#proto-text');
  banner.innerHTML = IS_LIVE
    ? `<strong>Real postings, sample students.</strong> Handshake FitCheck is an independent feature concept by DaCameraGirl Studios, not affiliated with or endorsed by Handshake. Listings come from employers' own public job boards, last verified ${esc(verifiedText(LIVE_META.verifiedAt))}. Students are fictional samples.`
    : '<strong>Prototype with made-up data.</strong> Handshake FitCheck is an independent feature concept by DaCameraGirl Studios. It is not affiliated with or endorsed by Handshake. Every student, employer, recruiter and listing here is fictional.';
  const btn = $('#data-toggle');
  btn.hidden = !LIVE_AVAILABLE;
  btn.textContent = IS_LIVE ? 'Show demo listings' : 'Show real postings';
}
$('#data-toggle').addEventListener('click', () => {
  try { localStorage.setItem(DATA_KEY, IS_LIVE ? 'demo' : 'live'); } catch { /* private mode */ }
  location.href = `${location.pathname}?data=${IS_LIVE ? 'demo' : 'live'}#discover`;
});
renderDataNotice();
let autoTour = null;
try { autoTour = sessionStorage.getItem(TOUR_FLAG); } catch { /* private mode */ }
if (autoTour === 'from-live' && !IS_LIVE) startTour();
