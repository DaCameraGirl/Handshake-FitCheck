// Local storage persistence. Nothing leaves the browser.
import { SAMPLE_PROFILE, DEGREE_LEVELS, MAJORS, CITIES, CAREER_FIELDS, OPPORTUNITY_TYPES, WORK_MODES, DAYS, BLOCKS } from './data.js';

export const STORAGE_KEY = 'fitcheck:v1';

const clone = (o) => JSON.parse(JSON.stringify(o));
export const defaultState = () => ({ profile: clone(SAMPLE_PROFILE), saved: [], dismissed: [], sort: 'fit' });

const SLOTS = DAYS.flatMap((d) => BLOCKS.map((b) => `${d}-${b}`));
const pick = (arr, allowed) => (Array.isArray(arr) ? arr.filter((x) => allowed.includes(x)) : []);

/** Repairs anything unexpected so a hand-edited or older storage value never breaks the app. */
export function sanitizeProfile(raw) {
  const base = clone(SAMPLE_PROFILE);
  if (!raw || typeof raw !== 'object') return base;
  const num = (v, lo, hi, fallback) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : fallback;
  };
  return {
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 40) : base.name,
    degreeLevel: DEGREE_LEVELS.includes(raw.degreeLevel) ? raw.degreeLevel : base.degreeLevel,
    major: MAJORS.includes(raw.major) ? raw.major : base.major,
    gradMonth: /^\d{4}-(0[1-9]|1[0-2])$/.test(raw.gradMonth) ? raw.gradMonth : base.gradMonth,
    types: Array.isArray(raw.types) ? pick(raw.types, OPPORTUNITY_TYPES.map((t) => t.id)) : base.types,
    fields: Array.isArray(raw.fields) ? pick(raw.fields, CAREER_FIELDS) : base.fields,
    workModes: Array.isArray(raw.workModes) ? pick(raw.workModes, WORK_MODES.map((m) => m.id)) : base.workModes,
    city: CITIES.includes(raw.city) ? raw.city : base.city,
    willingToRelocate: Boolean(raw.willingToRelocate),
    minHourly: num(raw.minHourly, 0, 200, base.minHourly),
    maxHours: num(raw.maxHours, 1, 60, base.maxHours),
    classes: Array.isArray(raw.classes) ? pick(raw.classes, SLOTS) : base.classes,
  };
}

export function loadState(storage = globalThis.localStorage) {
  const state = defaultState();
  try {
    const raw = JSON.parse(storage.getItem(STORAGE_KEY) || 'null');
    if (raw && typeof raw === 'object') {
      state.profile = sanitizeProfile(raw.profile);
      state.saved = Array.isArray(raw.saved) ? raw.saved.filter((x) => typeof x === 'string') : [];
      state.dismissed = Array.isArray(raw.dismissed) ? raw.dismissed.filter((x) => typeof x === 'string') : [];
      if (typeof raw.sort === 'string') state.sort = raw.sort;
    }
  } catch {
    /* corrupted storage: fall back to defaults */
  }
  return state;
}

export function saveState(state, storage = globalThis.localStorage) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
