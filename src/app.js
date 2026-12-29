import {
  OPPORTUNITIES, OPPORTUNITY_TYPES, WORK_MODES, DEGREE_LEVELS, MAJORS, CAREER_FIELDS, CITIES,
  DAYS, DAY_NAMES, BLOCKS, BLOCK_HOURS, SAMPLE_PROFILE,
} from './data.js';
import {
  scoreAll, selectOpportunities, SORTS, DEFAULT_FILTERS, WEIGHTS, CHECK_LABELS, ELIGIBILITY_CAP, AVAILABILITY_CAP, CREDIT,
  describePay, describeHours, formatMonth, degreeName,
} from './scoring.js';
import { loadState, saveState, sanitizeProfile, defaultState } from './store.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const byId = new Map(OPPORTUNITIES.map((o) => [o.id, o]));
const typeLabel = (id) => OPPORTUNITY_TYPES.find((t) => t.id === id)?.label || id;
const modeLabel = (id) => WORK_MODES.find((m) => m.id === id)?.label || 'Work mode not listed';
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const narrow = window.matchMedia('(max-width: 1099px)');

const state = loadState();
if (!SORTS[state.sort]) state.sort = 'fit';
let scores = scoreAll(state.profile, OPPORTUNITIES);
let filters = structuredClone(DEFAULT_FILTERS);
let view = 'discover';
let selectedId = null;
let lastTrigger = null;
let undo = null;

function persist() {
  saveState(state);
}
function recompute() {
  scores = scoreAll(state.profile, OPPORTUNITIES);
}

function formatDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${MONTH_NAMES[m - 1].slice(0, 3)} ${d}, ${y}`;
}
const statusText = (c) => ({
  match: 'Fits',
  partial: c.availability ? 'Can go past your limit' : 'Partly fits',
  unknown: 'Not listed',
  conflict: c.eligibility ? 'Eligibility conflict' : c.availability ? 'Schedule conflict' : 'Conflict',
}[c.status]);
// A firm limit that is not fully met: an eligibility conflict, or an availability conflict or overrun.
const isFirmIssue = (c) => (c.eligibility && c.status === 'conflict') || (c.availability && (c.status === 'conflict' || c.status === 'partial'));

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

/* ---------- Saved and dismissed ---------- */
function toggleSave(id) {
  const o = byId.get(id);
  if (state.saved.includes(id)) {
    state.saved = state.saved.filter((x) => x !== id);
    toast(`Removed ${o.title} from saved.`);
  } else {
    state.saved.push(id);
    state.dismissed = state.dismissed.filter((x) => x !== id);
    toast(`Saved ${o.title}.`);
  }
  persist();
  render({ keepFocus: true });
}
function dismiss(id) {
  const o = byId.get(id);
  const wasSaved = state.saved.includes(id);
  const focusNext = nextFocusTarget(id);
  state.dismissed.push(id);
  state.saved = state.saved.filter((x) => x !== id);
  if (selectedId === id) selectedId = null;
  persist();
  closeDialog($('#detail-dialog'), false);
  render();
  focusNext();
  toast(`Dismissed ${o.title}.`, () => {
    state.dismissed = state.dismissed.filter((x) => x !== id);
    if (wasSaved) state.saved.push(id);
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
  if (view === 'saved') return OPPORTUNITIES.filter((o) => state.saved.includes(o.id) && !state.dismissed.includes(o.id));
  if (view === 'dismissed') return OPPORTUNITIES.filter((o) => state.dismissed.includes(o.id));
  return OPPORTUNITIES.filter((o) => !state.dismissed.includes(o.id));
}

function ring(result, size = '') {
  const b = result.band;
  return `<div class="ring band-${b.id} ${size}" style="--p:${result.score}" role="img" aria-label="Fit score ${result.score} out of 100, ${b.label}"><span aria-hidden="true">${result.score}</span></div>`;
}

function flagsHtml(r) {
  const out = [];
  if (r.eligibilityConflicts.length) out.push(`<li class="flag flag-danger">Eligibility conflict: ${esc(r.eligibilityConflicts.map((c) => c.label.toLowerCase()).join(' and '))}</li>`);
  if (r.availabilityConflicts.length) out.push(`<li class="flag flag-danger">Schedule conflict: ${esc(r.availabilityConflicts.map((c) => c.label.toLowerCase()).join(' and '))}</li>`);
  if (r.missing.length) out.push(`<li class="flag flag-warn">${r.missing.length} detail${r.missing.length > 1 ? 's' : ''} not listed</li>`);
  return out.length ? `<ul class="flags" aria-label="Warnings">${out.join('')}</ul>` : '';
}

function topReason(r) {
  const order = ['conflict', 'partial', 'unknown'];
  const firm = r.eligibilityConflicts[0] || r.availabilityConflicts[0];
  if (firm) return r.eligibilityConflicts[0] ? firm.detail : `${firm.label}: ${firm.detail}`;
  if (r.matches.length === r.checks.length) return 'Every check fits your preferences.';
  for (const s of order) {
    const c = r.checks.find((x) => x.status === s);
    if (c) return `${c.label}: ${c.detail}`;
  }
  return '';
}

function cardHtml(o) {
  const r = scores.get(o.id);
  const saved = state.saved.includes(o.id);
  const dismissed = state.dismissed.includes(o.id);
  const place = o.workMode === 'remote' ? 'Remote' : o.workMode ? `${modeLabel(o.workMode)}, ${o.city}` : 'Work mode not listed';
  return `<li class="card${o.id === selectedId ? ' is-selected' : ''}" data-id="${o.id}">
    ${ring(r)}
    <div class="card-main">
      <p class="card-band band-text-${r.band.id}">${r.band.label}</p>
      <h3 class="card-title"><button type="button" class="link-btn" data-open="${o.id}" aria-haspopup="${narrow.matches ? 'dialog' : 'false'}">${esc(o.title)}</button></h3>
      <p class="card-emp">${esc(o.employer)} <span aria-hidden="true">·</span> ${typeLabel(o.type)}</p>
      <ul class="meta">
        <li>${esc(place)}</li>
        <li>${esc(describePay(o.pay))}</li>
        <li>${esc(describeHours(o.hours))}</li>
        <li>Apply by ${formatDate(o.deadline)}</li>
      </ul>
      <p class="card-why">${esc(topReason(r))}</p>
      ${flagsHtml(r)}
    </div>
    <div class="card-actions">
      ${dismissed
        ? `<button type="button" class="btn btn-secondary btn-sm" data-restore="${o.id}" aria-label="Restore ${esc(o.title)} at ${esc(o.employer)}">Restore</button>`
        : `<button type="button" class="btn btn-sm ${saved ? 'btn-saved' : 'btn-secondary'}" data-save="${o.id}" aria-pressed="${saved}" aria-label="Save ${esc(o.title)} at ${esc(o.employer)}">${saved ? 'Saved' : 'Save'}</button>
           <button type="button" class="btn btn-ghost btn-sm" data-dismiss="${o.id}" aria-label="Dismiss ${esc(o.title)} at ${esc(o.employer)}">Dismiss</button>`}
    </div>
  </li>`;
}

function detailHtml(o, idPrefix) {
  const r = scores.get(o.id);
  const saved = state.saved.includes(o.id);
  const dismissed = state.dismissed.includes(o.id);
  const fits = r.checks.filter((c) => c.status === 'match').length;
  const checks = r.checks.map((c) => `<li class="chk s-${c.status}${isFirmIssue(c) ? ' is-elig' : ''}">
      <span class="status-dot s-${c.status}" aria-hidden="true"></span>
      <div>
        <p class="chk-head"><strong>${esc(c.label)}</strong> <span class="chk-status">${statusText(c)}</span> <span class="chk-points">${c.weight * CREDIT[c.status]} of ${c.weight} points</span></p>
        <p class="chk-detail">${esc(c.detail)}</p>
      </div>
    </li>`).join('');
  const missing = r.missing.length
    ? `<section class="callout callout-warn" aria-labelledby="${idPrefix}-missing">
        <h3 id="${idPrefix}-missing">Missing employer information</h3>
        <p>${esc(o.employer)} did not list: ${esc(r.missing.map((c) => c.label.toLowerCase()).join(', '))}. These count as half points and are not treated as confirmed. Ask the recruiter before you apply.</p>
      </section>` : '';
  const capped = r.eligibilityConflicts.length
    ? `<section class="callout callout-danger" aria-labelledby="${idPrefix}-elig">
        <h3 id="${idPrefix}-elig">You may not be eligible</h3>
        <p>${esc(r.eligibilityConflicts.map((c) => c.detail).join(' '))} ${r.capReason === 'eligibility' ? `The score is capped at ${ELIGIBILITY_CAP} (it would be ${r.raw} otherwise).` : ''}</p>
      </section>` : '';
  const schedule = r.availabilityConflicts.length
    ? `<section class="callout callout-danger" aria-labelledby="${idPrefix}-avail">
        <h3 id="${idPrefix}-avail">Schedule conflict</h3>
        <p>${esc(r.availabilityConflicts.map((c) => c.detail).join(' '))} Weekly hours and class times are firm limits, so this listing cannot be a Strong fit. ${r.capReason === 'availability' ? `The score is capped at ${AVAILABILITY_CAP} (it would be ${r.raw} otherwise).` : ''}</p>
      </section>` : '';
  const fact = (k, v) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`;
  const degree = o.degree
    ? `${o.degree.levels.map(degreeName).join(' or ')}. ${o.degree.majors === 'any' ? 'Any major' : `${o.degree.majorsRequired ? 'Requires' : 'Prefers'} ${o.degree.majors.join(', ')}`}`
    : 'Not listed';
  const sched = !o.schedule ? 'Not listed' : o.schedule.flexible ? 'Flexible' : o.schedule.shifts.map((s) => { const [d, b] = s.split('-'); return `${d} ${b}`; }).join(', ');
  return `<article class="detail">
    <p class="eyebrow">${typeLabel(o.type)} <span aria-hidden="true">·</span> Posted ${formatDate(o.posted)}</p>
    <h2 id="${idPrefix}-title" tabindex="-1">${esc(o.title)}</h2>
    <p class="detail-emp">${esc(o.employer)} <span aria-hidden="true">·</span> Recruiter: ${esc(o.recruiter)}</p>
    <div class="detail-score">
      ${ring(r, 'ring-lg')}
      <div>
        <p class="detail-band band-text-${r.band.id}">${r.band.label}</p>
        <p>${fits} of ${r.checks.length} checks fit your preferences.</p>
        <div class="confirm-bar" role="img" aria-label="Employer listed ${r.confirmedShare} percent of the details FitCheck checks"><span style="width:${r.confirmedShare}%"></span></div>
        <p class="hint">Employer listed ${r.confirmedShare}% of the details FitCheck checks.</p>
      </div>
    </div>
    ${capped}
    ${schedule}
    <p class="guarantee">A fit score helps you decide where to spend your time. It is not a promise of an interview or an offer.</p>
    <h3 class="section-title">Why it fits or conflicts</h3>
    <ul class="checks">${checks}</ul>
    ${missing}
    <h3 class="section-title">About the role</h3>
    <p>${esc(o.summary)}</p>
    <dl class="facts">
      ${fact('Location', o.workMode === 'remote' ? 'Remote' : o.workMode ? `${modeLabel(o.workMode)} in ${o.city}` : 'Not listed')}
      ${fact('Pay', describePay(o.pay))}
      ${fact('Hours', describeHours(o.hours))}
      ${fact('Schedule', sched)}
      ${fact('Degree', degree)}
      ${fact('Graduation window', o.grad ? `${formatMonth(o.grad.from)} to ${formatMonth(o.grad.to)}` : 'Not listed')}
      ${fact('Starts', formatMonth(o.start))}
      ${fact('Apply by', formatDate(o.deadline))}
    </dl>
    <div class="detail-actions">
      ${dismissed
        ? `<button type="button" class="btn btn-primary" data-restore="${o.id}">Restore to Discover</button>`
        : `<button type="button" class="btn ${saved ? 'btn-saved' : 'btn-primary'}" data-save="${o.id}" aria-pressed="${saved}">${saved ? 'Saved' : 'Save'}</button>
           <button type="button" class="btn btn-ghost" data-dismiss="${o.id}">Dismiss</button>`}
      <button type="button" class="btn btn-ghost" data-copy="${o.id}">Copy fit summary</button>
    </div>
  </article>`;
}

function renderChips() {
  const p = state.profile;
  const chips = [
    `${degreeName(p.degreeLevel)}, ${p.major}`,
    `Graduating ${formatMonth(p.gradMonth)}`,
    p.workModes.length ? p.workModes.map(modeLabel).join(', ') : 'No work modes picked',
    p.willingToRelocate ? `${p.city}, open to moving` : p.city,
    `$${p.minHourly}+ an hour`,
    `Up to ${p.maxHours} hours a week`,
    `${p.classes.length} class block${p.classes.length === 1 ? '' : 's'}`,
  ];
  $('#profile-chips').innerHTML = chips.map((c) => `<li class="chip">${esc(c)}</li>`).join('');
}

function renderList({ keepFocus = false } = {}) {
  const active = document.activeElement;
  const activeKey = active && (active.dataset.save || active.dataset.open || active.id);
  const activeAttr = active?.dataset.save ? 'data-save' : active?.dataset.open ? 'data-open' : null;
  const inDetail = active && active.closest && active.closest('#detail-pane, #detail-dialog');

  const base = collection();
  const list = selectOpportunities(base, scores, filters, state.sort);
  const titles = { discover: 'Opportunities that fit you', saved: 'Saved opportunities', dismissed: 'Dismissed opportunities' };
  $('#hero-eyebrow').textContent = { discover: 'Discover', saved: 'Saved', dismissed: 'Dismissed' }[view];
  $('#list-heading').textContent = titles[view];
  const allDiscover = OPPORTUNITIES.filter((o) => !state.dismissed.includes(o.id));
  const good = allDiscover.filter((o) => scores.get(o.id).score >= 60).length;
  $('#hero-sub').textContent = view === 'discover'
    ? `Hi ${state.profile.name}. ${good} of ${allDiscover.length} opportunities are a good fit or better for you.`
    : view === 'saved' ? 'Your shortlist, scored against your current preferences.'
      : 'Listings you set aside. Restore any of them to put them back in Discover.';
  renderChips();

  $('#cards').innerHTML = list.map(cardHtml).join('');
  const empty = $('#empty');
  if (!list.length) {
    const filtered = JSON.stringify(filters) !== JSON.stringify(DEFAULT_FILTERS);
    empty.hidden = false;
    if (base.length && filtered) empty.innerHTML = '<h3>No opportunities match these filters</h3><p>Try a wider search or fewer filters.</p><button type="button" class="btn btn-secondary" data-clear-filters>Clear filters</button>';
    else if (view === 'saved') empty.innerHTML = '<h3>Nothing saved yet</h3><p>Select Save on any opportunity to keep it here.</p><a class="btn btn-secondary" href="#discover">Browse opportunities</a>';
    else if (view === 'dismissed') empty.innerHTML = '<h3>Nothing dismissed</h3><p>Listings you dismiss move here so Discover stays focused.</p><a class="btn btn-secondary" href="#discover">Browse opportunities</a>';
    else empty.innerHTML = '<h3>You dismissed every listing</h3><p>Restore some from the Dismissed tab.</p><a class="btn btn-secondary" href="#dismissed">Open Dismissed</a>';
  } else {
    empty.hidden = true;
    empty.innerHTML = '';
  }
  const word = view === 'discover' ? 'opportunit' : `${view} opportunit`;
  $('#result-count').textContent = `Showing ${list.length} of ${base.length} ${word}${base.length === 1 ? 'y' : 'ies'}, sorted by ${SORTS[state.sort].label.toLowerCase()}.`;

  // Desktop detail pane keeps a selection; it falls back to the first visible listing.
  if (!list.some((o) => o.id === selectedId)) selectedId = narrow.matches ? null : list[0]?.id || null;
  $$('#cards > li').forEach((li) => li.classList.toggle('is-selected', li.dataset.id === selectedId));
  const pane = $('#detail-pane-body');
  pane.innerHTML = selectedId ? detailHtml(byId.get(selectedId), 'pane') : '<p class="pane-empty">Select an opportunity to see why it fits.</p>';
  if ($('#detail-dialog').open && dialogId) $('#detail-dialog-body').innerHTML = detailHtml(byId.get(dialogId), 'dlg-detail');

  if (keepFocus && activeKey && activeAttr) {
    const scope = inDetail ? (inDetail.id === 'detail-dialog' ? '#detail-dialog' : '#detail-pane') : '#cards';
    const again = $(`${scope} [${activeAttr}="${activeKey}"]`);
    if (again) again.focus();
  }
}

function renderCounts() {
  $('[data-count="saved"]').textContent = state.saved.filter((id) => !state.dismissed.includes(id)).length;
  $('[data-count="dismissed"]').textContent = state.dismissed.length;
  const n = filters.types.length + filters.modes.length + (filters.minScore ? 1 : 0) + (filters.hideIneligible ? 1 : 0) + (filters.completeOnly ? 1 : 0);
  const fc = $('#filter-count');
  fc.textContent = n;
  fc.hidden = n === 0;
}

/* ---------- Detail selection ---------- */
let dialogId = null;
function openDetail(id, trigger) {
  selectedId = id;
  lastTrigger = trigger;
  if (narrow.matches) {
    dialogId = id;
    $('#detail-dialog-body').innerHTML = detailHtml(byId.get(id), 'dlg-detail');
    const dlg = $('#detail-dialog');
    if (!dlg.open) dlg.showModal();
    $('#dlg-detail-title').focus();
  } else {
    $$('#cards > li').forEach((li) => li.classList.toggle('is-selected', li.dataset.id === id));
    $('#detail-pane-body').innerHTML = detailHtml(byId.get(id), 'pane');
    $('#detail-pane').scrollTop = 0;
    $('#pane-title').focus({ preventScroll: true });
  }
}
function closeDialog(dlg, restoreFocus = true) {
  if (!dlg.open) return;
  dlg.close();
  if (dlg.id === 'detail-dialog') dialogId = null;
  if (restoreFocus && lastTrigger && document.contains(lastTrigger)) lastTrigger.focus();
}

/* ---------- Copy summary ---------- */
async function copySummary(id) {
  const o = byId.get(id);
  const r = scores.get(id);
  const text = [
    `${o.title} at ${o.employer} (fictional listing)`,
    `FitCheck score: ${r.score}/100, ${r.band.label}`,
    ...r.checks.map((c) => `- ${c.label}: ${statusText(c)}. ${c.detail}`),
    'Prototype with made-up data. A fit score is not a guarantee of an interview or offer.',
  ].join('\n');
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
  toast(ok ? 'Fit summary copied to your clipboard.' : 'Copy is blocked in this browser.');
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
  $('#f-complete').checked = filters.completeOnly;
}
function readFilterInputs() {
  filters = {
    query: $('#search').value.trim(),
    types: $$('input[name="ftype"]:checked').map((i) => i.value),
    modes: $$('input[name="fmode"]:checked').map((i) => i.value),
    minScore: Number($('#f-min').value),
    hideIneligible: $('#f-hide-ineligible').checked,
    completeOnly: $('#f-complete').checked,
  };
}
function clearFilters() {
  filters = structuredClone(DEFAULT_FILTERS);
  syncFilterInputs();
  render();
  toast('Filters cleared.');
}

/* ---------- Preferences form ---------- */
function opt(value, label, selected) {
  return `<option value="${esc(value)}"${selected ? ' selected' : ''}>${esc(label)}</option>`;
}
function buildProfileForm() {
  $('#p-degree').innerHTML = DEGREE_LEVELS.map((d) => opt(d, degreeName(d))).join('');
  $('#p-major').innerHTML = MAJORS.map((m) => opt(m, m)).join('');
  $('#p-grad-month').innerHTML = MONTH_NAMES.map((m, i) => opt(String(i + 1).padStart(2, '0'), m)).join('');
  $('#p-grad-year').innerHTML = [2026, 2027, 2028, 2029, 2030].map((y) => opt(y, y)).join('');
  $('#p-city').innerHTML = CITIES.map((c) => opt(c, c)).join('');
  $('#p-types').innerHTML = OPPORTUNITY_TYPES.map((t) => `<label class="check"><input type="checkbox" name="ptype" value="${t.id}"> ${t.label}</label>`).join('');
  $('#p-fields').innerHTML = CAREER_FIELDS.map((f) => `<label class="check"><input type="checkbox" name="pfield" value="${esc(f)}"> ${esc(f)}</label>`).join('');
  $('#p-modes').innerHTML = WORK_MODES.map((m) => `<label class="check"><input type="checkbox" name="pmode" value="${m.id}"> ${m.label}</label>`).join('');
  $('#sched-head').innerHTML = `<td></td>${DAYS.map((d) => `<th scope="col"><abbr title="${DAY_NAMES[d]}">${d}</abbr></th>`).join('')}`;
  $('#sched-body').innerHTML = BLOCKS.map((b) => `<tr><th scope="row">${b[0].toUpperCase() + b.slice(1)}<span class="sched-hours">${BLOCK_HOURS[b]}</span></th>${DAYS.map((d) => `<td><label class="sched-cell"><input type="checkbox" name="pclass" value="${d}-${b}" aria-label="Class on ${DAY_NAMES[d]} ${b}"><span aria-hidden="true"></span></label></td>`).join('')}</tr>`).join('');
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
  $('#p-relocate').checked = p.willingToRelocate;
  $('#p-pay').value = p.minHourly;
  $('#p-hours').value = p.maxHours;
  $$('input[name="ptype"]').forEach((i) => { i.checked = p.types.includes(i.value); });
  $$('input[name="pfield"]').forEach((i) => { i.checked = p.fields.includes(i.value); });
  $$('input[name="pmode"]').forEach((i) => { i.checked = p.workModes.includes(i.value); });
  $$('input[name="pclass"]').forEach((i) => { i.checked = p.classes.includes(i.value); });
  setInvalid($('#p-pay'), false);
  setInvalid($('#p-hours'), false);
}
function setInvalid(input, bad, msg) {
  input.setAttribute('aria-invalid', String(bad));
  const hint = $(`#${input.getAttribute('aria-describedby')}`);
  if (!hint.dataset.base) hint.dataset.base = hint.textContent;
  hint.textContent = bad ? msg : hint.dataset.base;
  hint.classList.toggle('hint-error', bad);
}
function readProfileForm() {
  const p = state.profile;
  const pay = $('#p-pay');
  const hours = $('#p-hours');
  const payN = Number(pay.value);
  const hoursN = Number(hours.value);
  const payOk = pay.value !== '' && Number.isFinite(payN) && payN >= 0 && payN <= 200;
  const hoursOk = hours.value !== '' && Number.isFinite(hoursN) && hoursN >= 1 && hoursN <= 60;
  setInvalid(pay, !payOk, 'Enter a number from 0 to 200. The last valid value is still in use.');
  setInvalid(hours, !hoursOk, 'Enter a number from 1 to 60. The last valid value is still in use.');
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
  });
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
  const text = `${strong} strong and ${good} good or better fits out of ${sorted.length}. ${elig} with eligibility conflicts.`;
  clearTimeout(previewMsgTimer);
  if (announce) previewMsgTimer = setTimeout(() => { $('#preview-stats').textContent = `Scores updated. ${text}`; }, 400);
  else $('#preview-stats').textContent = text;
}

/* ---------- Routing and render ---------- */
function setView(v) {
  view = ['discover', 'saved', 'dismissed', 'profile'].includes(v) ? v : 'discover';
  $('#view-list').hidden = view === 'profile';
  $('#view-profile').hidden = view !== 'profile';
  $$('[data-view-link]').forEach((a) => {
    if (a.dataset.viewLink === view) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  document.title = `${{ discover: 'Discover', saved: 'Saved', dismissed: 'Dismissed', profile: 'My preferences' }[view]} | Handshake FitCheck prototype`;
}
function render(opts) {
  renderCounts();
  if (view === 'profile') renderPreview(false);
  else renderList(opts);
}
function onRoute(initial = false) {
  const v = location.hash.replace('#', '') || 'discover';
  const prev = view;
  setView(v);
  if (view === 'profile') syncProfileForm();
  selectedId = view === prev ? selectedId : null;
  render();
  if (!initial) {
    window.scrollTo(0, 0);
    $(view === 'profile' ? '#profile-heading' : '#list-heading').focus({ preventScroll: true });
  }
}

/* ---------- Events ---------- */
document.addEventListener('click', (e) => {
  const t = e.target.closest('button, a');
  if (!t) return;
  if (t.dataset.open) openDetail(t.dataset.open, t);
  else if (t.dataset.save) toggleSave(t.dataset.save);
  else if (t.dataset.dismiss) dismiss(t.dataset.dismiss);
  else if (t.dataset.restore) restore(t.dataset.restore);
  else if (t.dataset.copy) copySummary(t.dataset.copy);
  else if ('clearFilters' in t.dataset || t.id === 'clear-filters') clearFilters();
  else if ('openHow' in t.dataset) { lastTrigger = t; $('#how-dialog').showModal(); }
  else if ('closeDialog' in t.dataset) closeDialog(t.closest('dialog'));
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
const onProfileChange = () => {
  readProfileForm();
  persist();
  recompute();
  renderCounts();
  renderPreview(true);
};
profileForm.addEventListener('input', onProfileChange);
profileForm.addEventListener('change', onProfileChange);
$('#reset-profile').addEventListener('click', () => {
  state.profile = defaultState().profile;
  persist();
  recompute();
  syncProfileForm();
  renderCounts();
  renderPreview(true);
  toast(`Preferences reset to the sample student, ${SAMPLE_PROFILE.name}.`);
});

const VIEWS = ['discover', 'saved', 'dismissed', 'profile'];
window.addEventListener('hashchange', () => {
  // Only view names route. Anything else (such as the skip link's #main) keeps the current view.
  if (VIEWS.includes(location.hash.slice(1)) || !location.hash) onRoute();
});
$('.skip-link').addEventListener('click', (e) => {
  e.preventDefault();
  $('#main').focus();
});
window.addEventListener('storage', (e) => {
  if (e.key !== 'fitcheck:v1') return;
  Object.assign(state, loadState());
  recompute();
  if (view === 'profile') syncProfileForm();
  render();
});
narrow.addEventListener('change', () => {
  if (!narrow.matches) closeDialog($('#detail-dialog'), false);
  render();
});

// Weights table in the "How scoring works" dialog.
$('#weights-body').innerHTML = Object.entries(WEIGHTS).map(([k, w]) => `<tr><td>${CHECK_LABELS[k]}${['degree', 'graduation'].includes(k) ? ' <span class="tag">eligibility</span>' : ''}</td><td>${w}</td></tr>`).join('');

buildFilters();
buildProfileForm();
syncFilterInputs();
onRoute(true);
document.documentElement.classList.add('js-ready');
