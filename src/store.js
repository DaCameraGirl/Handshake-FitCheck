// Local storage persistence. Nothing leaves the browser.
import {
  SAMPLE_PROFILE, DEGREE_LEVELS, MAJORS, CITIES, CAREER_FIELDS, OPPORTUNITY_TYPES, WORK_MODES, DAYS, BLOCKS,
  TRACKER_STAGES, AUTHORIZATION,
} from './data.js';

export const STORAGE_KEY = 'fitcheck:v1';
export const MAX_COMPARE = 4;

const clone = (o) => JSON.parse(JSON.stringify(o));
export const defaultState = () => ({ profile: clone(SAMPLE_PROFILE), tracker: {}, dismissed: [], compare: [], sort: 'fit', scenario: 'undergrad', density: 'comfortable', theme: 'light' });

const SLOTS = DAYS.flatMap((d) => BLOCKS.map((b) => `${d}-${b}`));
const STAGE_IDS = TRACKER_STAGES.map((s) => s.id);
const pick = (arr, allowed) => (Array.isArray(arr) ? arr.filter((x) => allowed.includes(x)) : []);

/** Repairs anything unexpected so a hand-edited or older storage value never breaks the app. */
export function sanitizeProfile(raw) {
  const base = clone(SAMPLE_PROFILE);
  if (!raw || typeof raw !== 'object') return base;
  const num = (v, lo, hi, fallback) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : fallback;
  };
  const classes = Array.isArray(raw.classes) ? pick(raw.classes, SLOTS) : base.classes;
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
    classes,
    // A block cannot be both a class and a current job shift. Classes win.
    jobBlocks: Array.isArray(raw.jobBlocks) ? pick(raw.jobBlocks, SLOTS).filter((s) => !classes.includes(s)) : base.jobBlocks,
    authorization: AUTHORIZATION.some((a) => a.id === raw.authorization) ? raw.authorization : base.authorization,
  };
}

export function loadState(storage = globalThis.localStorage) {
  const state = defaultState();
  try {
    const raw = JSON.parse(storage.getItem(STORAGE_KEY) || 'null');
    if (raw && typeof raw === 'object') {
      state.profile = sanitizeProfile(raw.profile);
      state.dismissed = Array.isArray(raw.dismissed) ? raw.dismissed.filter((x) => typeof x === 'string') : [];
      if (raw.tracker && typeof raw.tracker === 'object') {
        for (const [id, stage] of Object.entries(raw.tracker)) if (STAGE_IDS.includes(stage)) state.tracker[id] = stage;
      }
      // Version 1 stored a plain saved list. Carry it over as the first tracker stage.
      if (Array.isArray(raw.saved)) for (const id of raw.saved) if (typeof id === 'string' && !state.tracker[id]) state.tracker[id] = 'saved';
      state.compare = Array.isArray(raw.compare) ? raw.compare.filter((x) => typeof x === 'string').slice(0, MAX_COMPARE) : [];
      if (typeof raw.sort === 'string') state.sort = raw.sort;
      if (typeof raw.scenario === 'string') state.scenario = raw.scenario;
      if (['comfortable', 'compact'].includes(raw.density)) state.density = raw.density;
      if (['light', 'dark'].includes(raw.theme)) state.theme = raw.theme;
    }
  } catch {
    /* corrupted storage: fall back to defaults */
  }
  for (const id of state.dismissed) delete state.tracker[id];
  return state;
}

export function saveState(state, storage = globalThis.localStorage) {
  try {
    const { profile, tracker, dismissed, compare, sort, scenario, density, theme } = state;
    storage.setItem(STORAGE_KEY, JSON.stringify({ profile, tracker, dismissed, compare, sort, scenario, density, theme }));
    return true;
  } catch {
    return false;
  }
}
