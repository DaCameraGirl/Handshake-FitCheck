// Pulls real, currently open early career postings from employers' own public job boards
// (Greenhouse and Lever publish these as official open APIs for job board use) and writes
// src/live.js. Only facts the posting states are kept. Anything it does not state stays null,
// which FitCheck shows as "Not listed". Nothing here touches Handshake or any student data.
//
// Usage: node scripts/fetch-listings.mjs [--out src/live.js] [--min 12] [--previous prev-live.js]
//
// With --previous (the dataset now on the live site), a board that cannot be reached keeps its last
// verified postings instead of looking closed, and a posting that is still open on its board always
// stays in the list. A posting counts as closed only when its own board was read and no longer has it.
import { writeFile } from 'node:fs/promises';
import { MAJORS } from '../src/data.js';

const args = process.argv.slice(2);
const OUT = args.includes('--out') ? args[args.indexOf('--out') + 1] : 'src/live.js';
const MIN = args.includes('--min') ? Number(args[args.indexOf('--min') + 1]) : 12;
const PREVIOUS = args.includes('--previous') ? args[args.indexOf('--previous') + 1] : null;
const MAX_TOTAL = 60;
const MAX_PER_EMPLOYER = 4;
const UA = 'HandshakeFitCheck-prototype (public job board reader)';

// Public career boards. Token is the employer's own board name on that platform.
const GREENHOUSE = {
  stripe: 'Stripe', airbnb: 'Airbnb', robinhood: 'Robinhood', databricks: 'Databricks', cloudflare: 'Cloudflare',
  figma: 'Figma', discord: 'Discord', duolingo: 'Duolingo', gitlab: 'GitLab', coinbase: 'Coinbase', dropbox: 'Dropbox',
  pinterest: 'Pinterest', reddit: 'Reddit', roblox: 'Roblox', twilio: 'Twilio', asana: 'Asana', instacart: 'Instacart',
  lyft: 'Lyft', samsara: 'Samsara', brex: 'Brex', affirm: 'Affirm', chime: 'Chime', scaleai: 'Scale AI',
  anduril: 'Anduril Industries', datadog: 'Datadog', mongodb: 'MongoDB', elastic: 'Elastic', okta: 'Okta',
  squarespace: 'Squarespace', gusto: 'Gusto', vercel: 'Vercel', flexport: 'Flexport', toast: 'Toast',
  grammarly: 'Grammarly', nuro: 'Nuro', verkada: 'Verkada', waymo: 'Waymo', spacex: 'SpaceX',
};
const LEVER = { plaid: 'Plaid', palantir: 'Palantir Technologies', spotify: 'Spotify', kraken: 'Kraken' };

const EARLY = /\b(intern(ship)?s?|co-?op|new grad(uate)?|university grad(uate)?|early career|entry[- ]level|junior|apprentice(ship)?|student|associate engineer|graduate program)\b/i;
const SENIOR = /\b(senior|sr\.?|staff|principal|lead|manager|director|head of|vp|vice president)\b/i;
const US_STATE = /\b(AL|AK|AZ|AR|CA|CO|CT|DE|DC|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY)\b/;
const US_WORDS = /\b(united states|usa|u\.s\.|us remote|remote[,\s-]*us|new york|san francisco|seattle|chicago|austin|boston|los angeles|denver|atlanta|columbus|pittsburgh|washington)\b/i;

const FIELD_RULES = [
  [/machine learning|\bml\b|\bai\b|artificial intelligence|research scientist|llm/i, 'AI & ML'],
  [/data (science|scientist|analy|engineer)|analytics|business intelligence/i, 'Data & Analytics'],
  [/software|engineer|developer|backend|frontend|full[- ]stack|infrastructure|platform|mobile|ios|android|security/i, 'Software Engineering'],
  [/design|ux|ui\b|user research/i, 'UX & Design'],
  [/finance|accounting|treasury|investment|risk/i, 'Finance'],
  [/marketing|growth|brand|communications|content/i, 'Marketing'],
  [/\bit\b|support|help ?desk|technician/i, 'IT & Support'],
  [/robot|autonom|hardware|mechanical|electrical/i, 'Robotics'],
  [/research/i, 'Research'],
];

const decode = (s) => String(s || '')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const plain = (html) => decode(decode(html)).replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<br\s*\/?>|<\/(p|li|div|h\d)>/gi, '. ')
  .replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').replace(/(\.\s*){2,}/g, '. ').trim();
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const isoDay = (d) => (d && !Number.isNaN(new Date(d).getTime()) ? new Date(d).toISOString().slice(0, 10) : null);

async function getJson(url) {
  const res = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

function isUS(location) {
  return US_STATE.test(location) || US_WORDS.test(location) || /^remote$/i.test(location.trim());
}

/** Work mode exactly as the posting states it, otherwise null. */
function workModeOf(location, text, stated) {
  if (stated === 'remote' || /\bremote\b/i.test(location)) return 'remote';
  if (stated === 'hybrid' || /\bhybrid\b/i.test(location)) return 'hybrid';
  if (stated === 'on-site' || stated === 'onsite') return 'onsite';
  // Explicit sentences about this role, strongest first.
  if (/\b(this|the) (role|position|job|internship) is (fully |100% )?remote\b/i.test(text)) return 'remote';
  if (/\bon-?site\s+(?:on\s+)?(?:mondays?|tuesdays?|wednesdays?|thursdays?|fridays?)\b/i.test(text) || /\bhybrid (role|position|schedule|work|internship)\b|\b(this|the) (role|position|internship) is hybrid\b/i.test(text)) return 'hybrid';
  if (/\b(this (role|position|internship) is|we are|work|working) (fully )?(in[- ]office|on[- ]?site|in person)\b/i.test(text)
    || /\brequires? (you )?(to )?work on-?site\b|\bin-person internship\b|\bon-?site internship\b/i.test(text)) return 'onsite';
  return null;
}

/** Weekday shifts only when the posting gives days and hours, such as "Monday - Friday from 7:00am - 4:00pm". */
const BLOCK_SPANS = { morning: [8, 12], afternoon: [12, 17], evening: [17, 21] };
function scheduleOf(text) {
  const m = text.match(/monday\s*(?:-|–|to|through)\s*friday[^.]{0,40}?(\d{1,2})(?::\d\d)?\s*(am|pm)\s*(?:-|–|to)\s*(\d{1,2})(?::\d\d)?\s*(am|pm)/i);
  if (!m) return null;
  const h = (n, ap) => (Number(n) % 12) + (ap.toLowerCase() === 'pm' ? 12 : 0);
  const start = h(m[1], m[2]);
  const end = h(m[3], m[4]);
  if (!(end > start)) return null;
  const blocks = Object.entries(BLOCK_SPANS).filter(([, [a, b]]) => start < b && end > a).map(([k]) => k);
  return { shifts: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].flatMap((d) => blocks.map((b) => `${d}-${b}`)), stated: m[0].trim().slice(0, 120) };
}

/** First place in a location string, as "City, ST" when it reads that way. */
function cityOf(location) {
  const first = location.split(/;|\||\/| or /i)[0].replace(/\b(remote|hybrid|in[- ]office)\b[\s,-]*/gi, '').replace(/,?\s*(united states|usa|us)$/i, '').trim();
  return first.replace(/^[,\s-]+|[,\s-]+$/g, '') || null;
}

/** Pay only when the posting gives a dollar range or amount. Returns null otherwise. */
function payOf(text, structured) {
  if (structured) return structured;
  const num = (v, k) => Number(v.replace(/,/g, '')) * (k ? 1000 : 1);
  const re = /\$\s?(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?)\s?([kK])?(?:\s?USD)?\s*(?:-|–|—|to)\s*\$?\s?(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?)\s?([kK])?/g;
  for (const m of text.matchAll(re)) {
    const min = num(m[1], m[2]);
    const max = num(m[3], m[4] || m[2]);
    if (!(min > 0 && max >= min)) continue;
    const near = text.slice(m.index, m.index + m[0].length + 60).toLowerCase();
    if (/month/.test(near)) return { type: 'monthly', min, max };
    if (/hour|\/hr|\bhr\b|hourly/.test(near) || max < 300) return { type: 'hourly', min: Math.round(min * 100) / 100, max: Math.round(max * 100) / 100 };
    if (max >= 20000) return { type: 'annual', min: Math.round(min), max: Math.round(max) };
  }
  return null;
}

const usd = (n) => `$${Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
/** Monthly pay is shown as the posting states it and not converted, since that would need an hours guess. */
function payFields(p) {
  if (!p) return { pay: null };
  if (p.type !== 'monthly') return { pay: p };
  const r = p.min === p.max ? usd(p.min) : `${usd(p.min)} to ${usd(p.max)}`;
  return { pay: null, payShort: usd(p.max), payShortUnit: 'a month', notes: { pay: `The posting lists ${r} a month.` } };
}

/** Pay from Greenhouse's own pay transparency ranges for one posting, when the employer filled them in. */
async function greenhousePay(token, id) {
  try {
    const j = await getJson(`https://boards-api.greenhouse.io/v1/boards/${token}/jobs/${id}?pay_transparency=true`);
    const r = (j.pay_input_ranges || []).find((x) => x.currency_type === 'USD' && x.min_cents > 0);
    if (!r) return null;
    const min = r.min_cents / 100;
    const max = (r.max_cents || r.min_cents) / 100;
    const label = `${r.title || ''} ${r.blurb || ''}`.toLowerCase();
    if (/month/.test(label)) return { type: 'monthly', min, max };
    if (/hour/.test(label) || max < 300) return { type: 'hourly', min, max };
    return max >= 20000 ? { type: 'annual', min, max } : null;
  } catch {
    return null;
  }
}

/** Weekly hours only when the posting names a number of hours a week. */
function hoursOf(text) {
  const m = text.match(/(\d{1,2})\s*(?:-|–|to)\s*(\d{1,2})\s*hours?\s*(?:per|a|each|\/)\s*week/i) || text.match(/(\d{1,2})\s*hours?\s*(?:per|a|each|\/)\s*week/i);
  if (!m) return null;
  const min = Number(m[1]);
  const max = Number(m[2] || m[1]);
  return min > 0 && max <= 60 && max >= min ? { min, max } : null;
}

/** Degree levels and majors the posting names. Null when it names none. */
function degreeOf(text) {
  const levels = [];
  if (/associate'?s degree/i.test(text)) levels.push('Associate');
  if (/bachelor|\bb\.?s\.?\b|\bba\/bs\b|undergraduate/i.test(text)) levels.push('Bachelor');
  if (/master'?s|\bm\.?s\.?\b|\bmba\b/i.test(text)) levels.push('Master');
  if (/\bph\.?\s?d\b|doctoral|doctorate/i.test(text)) levels.push('PhD');
  if (!levels.length) return null;
  const majors = MAJORS.filter((m) => new RegExp(`\\b${m.replace(/ /g, '\\s')}\\b`, 'i').test(text));
  return { levels, majors: majors.length ? majors : 'any', majorsRequired: false };
}

/** Sponsorship only when the posting says it. */
function authOf(text) {
  if (/(not|unable to|cannot|can ?not|won'?t|will not|does not|do not)\s+(be able to\s+)?(offer\s+|provide\s+)?(visa\s+)?sponsor/i.test(text) || /without (the )?(need for |requiring )?(current or future |now or in the future )?(visa |immigration |employment )?sponsorship/i.test(text)
    || /not (be )?(eligible|available) for (visa |immigration )?sponsorship|sponsorship (is )?not (available|offered|provided)|no (visa )?sponsorship/i.test(text)) return 'no-sponsorship';
  if (/(will|can|able to|happy to)\s+(offer\s+|provide\s+)?(visa\s+)?sponsor|sponsorship (is )?available/i.test(text)) return 'any';
  return null;
}

/** A graduation window only when the posting names graduation years. Months are kept when stated. */
const MONTH_RE = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?';
const MONTH_IX = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const SEASON = { spring: 5, summer: 8, fall: 12, autumn: 12, winter: 12 };
function gradOf(text) {
  const m = text.match(/\bgraduat(?:ing|ion|es?)\b[^.]{0,60}?\b20[2-3]\d\b(?:[^.]{0,30}?\b20[2-3]\d\b)?(?:[^.]{0,20}?\b(or later|or after|and beyond|onward|onwards)\b)?/i);
  if (!m) return null;
  const phrase = m[0];
  const dates = [...phrase.matchAll(new RegExp(`(?:\\b(?:${MONTH_RE}|(spring|summer|fall|autumn|winter))\\s+)?\\b(20[2-3]\\d)\\b`, 'gi'))].map((x) => {
    const mon = x[1] ? MONTH_IX.indexOf(x[1].toLowerCase()) + 1 : x[2] ? SEASON[x[2].toLowerCase()] : null;
    return { y: Number(x[3]), m: mon };
  });
  if (!dates.length) return null;
  const pad = (n) => String(n).padStart(2, '0');
  const first = dates[0];
  const last = dates[dates.length - 1];
  let from = `${first.y}-${pad(dates.length > 1 && first.m ? first.m : 1)}`;
  let to = `${last.y}-${pad(last.m || 12)}`;
  if (dates.length === 1 && first.m) { from = `${first.y}-${pad(first.m)}`; to = from; }
  if (/\b(or later|or after|and beyond|onward|onwards)\b/i.test(phrase)) to = '2035-12';
  if (/\b(by|before|no later than|prior to)\b/i.test(phrase)) from = '2000-01';
  if (from > to) [from, to] = [to, from];
  // A window that has already closed is history, not a requirement for applicants.
  if (to < new Date().toISOString().slice(0, 7)) return null;
  return { from, to, stated: phrase.trim().slice(0, 140) };
}

function typeOf(title) {
  if (/\bintern(ship)?s?\b|co-?op|apprentice/i.test(title)) return 'internship';
  if (/research/i.test(title) && /assistant|fellow|scientist/i.test(title)) return 'research';
  return 'entry';
}

function fieldsOf(title, team) {
  const s = `${title} ${team || ''}`;
  const out = [];
  for (const [re, f] of FIELD_RULES) if (re.test(s) && !out.includes(f)) out.push(f);
  return out.slice(0, 3);
}

function summaryOf(text) {
  const sentences = text.split(/(?<=[.!?])\s+/).filter((x) => x.length > 40 && !/^(about|who we are|our mission)/i.test(x));
  let s = '';
  for (const x of sentences) { if ((s + x).length > 240) break; s += (s ? ' ' : '') + x; }
  return (s || text.slice(0, 220)).trim();
}

function build({ source, token, employer, id, title, location, url, text, team, posted, structuredPay, statedMode, ghToken, ghId }) {
  const workMode = workModeOf(location, text, statedMode);
  const grad = gradOf(text);
  const sched = scheduleOf(text);
  return {
    id: `${source === 'Greenhouse' ? 'gh' : 'lv'}-${slug(token)}-${String(id).slice(-10)}`,
    real: true,
    title: title.trim(),
    employer,
    type: typeOf(title),
    workMode,
    city: workMode === 'remote' ? null : cityOf(location),
    location: location.trim(),
    ...payFields(payOf(text, structuredPay)),
    hours: hoursOf(text),
    schedule: sched ? { shifts: sched.shifts } : null,
    scheduleStated: sched ? sched.stated : null,
    degree: degreeOf(text),
    grad: grad ? { from: grad.from, to: grad.to } : null,
    gradStated: grad ? grad.stated : null,
    workAuth: authOf(text),
    travelMinutes: null,
    onsiteDays: null,
    start: null,
    deadline: null,
    posted,
    fields: fieldsOf(title, team),
    recruiter: null,
    team: team || null,
    summary: summaryOf(text),
    url,
    source: `${employer} careers on ${source}`,
    sourceBoard: source,
    board: token,
    ghToken, ghId,
  };
}

async function fromGreenhouse(token, employer) {
  const data = await getJson(`https://boards-api.greenhouse.io/v1/boards/${token}/jobs?content=true`);
  return (data.jobs || [])
    .filter((j) => EARLY.test(j.title) && !SENIOR.test(j.title) && isUS(j.location?.name || ''))
    .map((j) => build({
      source: 'Greenhouse', token, employer, id: j.id, title: j.title, location: j.location?.name || '',
      url: j.absolute_url, text: plain(j.content), ghToken: token, ghId: j.id, team: j.departments?.[0]?.name, posted: isoDay(j.first_published || j.updated_at),
    }));
}

async function fromLever(token, employer) {
  const data = await getJson(`https://api.lever.co/v0/postings/${token}?mode=json`);
  const lp = (r) => {
    if (!r || r.currency !== 'USD' || !(r.min > 0)) return null;
    if (/hour/.test(r.interval || '')) return { type: 'hourly', min: r.min, max: r.max || r.min };
    if (/year|annual/.test(r.interval || '')) return { type: 'annual', min: r.min, max: r.max || r.min };
    return null;
  };
  return (Array.isArray(data) ? data : [])
    .filter((j) => EARLY.test(j.text) && !SENIOR.test(j.text) && isUS(j.categories?.location || ''))
    .map((j) => build({
      source: 'Lever', token, employer, id: j.id, title: j.text, location: j.categories?.location || '',
      url: j.hostedUrl, text: plain(`${j.descriptionPlain || j.description || ''} ${(j.lists || []).map((l) => `${l.text}. ${l.content}`).join(' ')} ${j.additionalPlain || ''}`),
      team: j.categories?.team, posted: isoDay(j.createdAt), structuredPay: lp(j.salaryRange), statedMode: j.workplaceType,
    }));
}

const verifiedAt = new Date().toISOString();

// The Handshake AI Fellowship, built only from Handshake's public program page and Help Center.
// Individual HAI projects are offered inside the signed in fellows' portal, so they are never listed.
// Each fact below is what those public pages state. The listing is kept only while the program page
// still says the same things, so a change on Handshake's side drops it until it is checked again.
const HAI_PAGE = 'https://joinhandshake.com/fellowship-program';
const HAI_HELP = 'https://support.joinhandshake.com/hc/en-us/articles/32244754462615-Apply-to-the-Handshake-AI-Fellowship';
const HAI_PHRASES = ['Work from anywhere', 'Up to $125/hr', 'STEM OPT is not supported'];
async function haiFellowship() {
  const res = await fetch(HAI_PAGE, { headers: { 'user-agent': UA, accept: 'text/html' }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`${res.status} ${HAI_PAGE}`);
  const page = plain(await res.text());
  const missing = HAI_PHRASES.filter((p) => !page.includes(p));
  // The page answered but no longer states these facts: leave the listing out rather than keep stale facts.
  if (missing.length) { console.log(`Handshake AI Fellowship left out: the program page no longer states ${missing.join('; ')}`); return null; }
  return {
    board: 'handshake-ai-fellowship',
    id: 'hai-fellowship', real: true, curated: true,
    title: 'Handshake AI Fellowship', employer: 'Handshake AI', type: 'contract',
    workMode: 'remote', city: null,
    location: 'Remote. Open to people based in the U.S., Canada, Guatemala, India, Mexico, Puerto Rico, Spain and the UK',
    pay: null, payShort: 'Up to $125', payShortUnit: 'an hour, varies',
    hours: null, schedule: { flexible: true },
    degree: null, grad: null, gradStated: null, workAuth: null,
    notes: {
      pay: 'The program page lists pay by project, from up to $17 an hour to up to $125 an hour.',
      degree: 'The program page says degree levels vary by project, from Associate\'s to postdoctoral.',
      authorization: 'In the U.S. you need valid work authorization that Handshake can support. F-1 students eligible for CPT or OPT may be eligible. STEM OPT is not supported.',
      hours: 'The program page describes remote, part time work you can do anytime.',
    },
    travelMinutes: null, onsiteDays: null, start: null, deadline: null, posted: null,
    fields: ['AI & ML', 'Research'], recruiter: null, team: 'Fellowship program',
    summary: 'Paid, remote AI training work for experts and generalists, with no AI experience required. Projects launch on a rolling basis, and fellows are matched to projects and invited by email after applying.',
    url: HAI_PAGE,
    source: 'Handshake AI Fellowship program page and Handshake Help Center',
    sourcePages: [HAI_PAGE, HAI_HELP],
    sourceBoard: 'Handshake public pages',
  };
}
const results = await Promise.allSettled([
  haiFellowship().then((o) => (o ? [o] : [])),
  ...Object.entries(GREENHOUSE).map(([t, e]) => fromGreenhouse(t, e)),
  ...Object.entries(LEVER).map(([t, e]) => fromLever(t, e)),
]);
const boards = ['handshake-ai-fellowship', ...Object.keys(GREENHOUSE), ...Object.keys(LEVER)];
const failed = [];
let all = [];
results.forEach((r, i) => { if (r.status === 'fulfilled') all.push(...r.value); else failed.push(`${boards[i]}: ${r.reason.message}`); });

// The dataset now on the live site, if given.
let previous = [];
if (PREVIOUS) {
  try {
    const mod = await import(new URL(PREVIOUS, `file://${process.cwd()}/`).href);
    previous = Array.isArray(mod.LIVE_LISTINGS) ? mod.LIVE_LISTINGS : [];
    console.log(`Previous dataset: ${previous.length} postings.`);
  } catch (e) {
    console.log(`No previous dataset read (${e.message}).`);
  }
}
const prevIds = new Set(previous.map((o) => o.id));
const failedBoards = new Set(failed.map((f) => f.split(':')[0]));
const boardOf = (o) => o.board || (o.id === 'hai-fellowship' ? 'handshake-ai-fellowship' : String(o.id).split('-')[1]);

// One listing per employer and title. Extra locations of the same role become "also posted for" links.
const seen = new Set();
all = all.filter((o) => o.url && /^https:\/\//.test(o.url) && !seen.has(o.id) && seen.add(o.id));
all.sort((a, b) => (b.curated ? 1 : 0) - (a.curated ? 1 : 0) || (prevIds.has(b.id) ? 1 : 0) - (prevIds.has(a.id) ? 1 : 0)
  || (a.type === 'internship' ? 0 : 1) - (b.type === 'internship' ? 0 : 1) || String(b.posted).localeCompare(String(a.posted)));
const byRole = new Map();
for (const o of all) {
  const key = `${o.employer}|${o.title.toLowerCase().replace(/\s+/g, ' ').trim()}`;
  const first = byRole.get(key);
  if (!first) byRole.set(key, { ...o, alsoAt: [] });
  else {
    if (first.alsoAt.length < 5) first.alsoAt.push({ location: o.location, url: o.url });
    // Saved items keep pointing at the merged role.
    (first.aliases ||= []).push(o.id);
  }
}
const roles = [...byRole.values()];
const duplicates = all.length - roles.length;

// Postings already on the site stay while their board still lists them. New ones fill the remaining room.
const perEmployer = {};
const picked = [];
for (const o of roles) {
  const stays = prevIds.has(o.id);
  perEmployer[o.employer] = (perEmployer[o.employer] || 0) + 1;
  if (stays || (picked.length < MAX_TOTAL && perEmployer[o.employer] <= MAX_PER_EMPLOYER)) picked.push({ ...o, verifiedAt });
}
// A board that could not be reached keeps its last verified postings, marked as carried over.
const carried = previous.filter((o) => failedBoards.has(boardOf(o)) && !picked.some((p) => p.id === o.id)).map((o) => ({ ...o, carried: true }));
const merged = new Set(picked.flatMap((p) => p.aliases || []));
const closed = previous.filter((o) => !failedBoards.has(boardOf(o)) && !picked.some((p) => p.id === o.id) && !carried.some((c) => c.id === o.id) && !merged.has(o.id));
console.log(`Duplicates merged: ${duplicates}. Carried over from unreachable boards: ${carried.length}. Closed since the last run: ${closed.length}.`);
picked.push(...carried);

// Fill pay from Greenhouse's structured pay ranges where the text gave none.
await Promise.all(picked.map(async (o, i) => {
  if (o.ghToken && !o.pay && !o.notes?.pay) {
    const p = await greenhousePay(o.ghToken, o.ghId);
    if (p) picked[i] = { ...o, ...payFields(p) };
  }
}));
for (const o of picked) { delete o.ghToken; delete o.ghId; }
console.log(`Boards read: ${boards.length - failed.length} of ${boards.length}. Early career US postings found: ${all.length}. Kept: ${picked.length}.`);
if (failed.length) console.log(`Skipped boards: ${failed.join('; ')}`);
const count = (k) => picked.filter((o) => o[k]).length;
console.log(`Stated in postings: pay ${picked.filter((o) => o.pay || o.notes?.pay).length}, hours ${count('hours')}, degree ${count('degree')}, graduation ${count('grad')}, sponsorship ${count('workAuth')}, work mode ${count('workMode')}.`);
if (picked.length < MIN) {
  console.error(`Only ${picked.length} postings, fewer than ${MIN}. Not writing ${OUT}.`);
  process.exit(1);
}

if (!picked.some((o) => o.id === 'hai-fellowship')) console.log('Handshake AI Fellowship left out this time: its public program page could not be confirmed.');
const meta = { verifiedAt, carriedBoards: [...failedBoards].filter((b) => carried.some((o) => boardOf(o) === b)), closedSinceLastRun: closed.length, boards: boards.length - failed.length - (failedBoards.has('handshake-ai-fellowship') ? 0 : 1), sources: ['Greenhouse public job board API', 'Lever public postings API', 'Handshake AI Fellowship public pages'] };
await writeFile(OUT, `// Generated by scripts/fetch-listings.mjs on ${verifiedAt}. Do not edit by hand.
// Real postings from employers' own public job boards. Every field is what the posting states, or null when it does not say.
export const LIVE_META = ${JSON.stringify(meta)};
export const LIVE_LISTINGS = ${JSON.stringify(picked, null, 1)};
`);
console.log(`Wrote ${OUT}`);
