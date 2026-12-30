// Students in this file are fictional. The demo listings below are fictional too, and are used
// for tests and the guided demo. Real postings come from src/live.js, built from employers' own
// public job boards by scripts/fetch-listings.mjs.
import { LIVE_LISTINGS, LIVE_META } from './live.js';

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
export const DAY_NAMES = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday' };
export const BLOCKS = ['morning', 'afternoon', 'evening'];
export const BLOCK_HOURS = { morning: '8 AM to 12 PM', afternoon: '12 PM to 5 PM', evening: '5 PM to 9 PM' };

export const OPPORTUNITY_TYPES = [
  { id: 'internship', label: 'Internship' },
  { id: 'entry', label: 'Entry level job' },
  { id: 'research', label: 'Research' },
];

export const WORK_MODES = [
  { id: 'remote', label: 'Remote' },
  { id: 'hybrid', label: 'Hybrid' },
  { id: 'onsite', label: 'On site' },
];

export const DEGREE_LEVELS = ['Associate', 'Bachelor', 'Master', 'PhD'];

export const MAJORS = [
  'Computer Science', 'Computer Engineering', 'Electrical Engineering', 'Mechanical Engineering',
  'Data Science', 'Statistics', 'Mathematics', 'Information Systems', 'Finance', 'Economics',
  'Marketing', 'Psychology', 'Linguistics', 'Biology', 'Chemistry', 'Design',
];

export const CAREER_FIELDS = [
  'Software Engineering', 'Data & Analytics', 'AI & ML', 'Research', 'UX & Design',
  'Finance', 'Marketing', 'IT & Support', 'Robotics', 'Life Sciences', 'Materials Science',
];

// Work authorization is described only as the student states it. FitCheck never decides
// legal status: it compares the student's own answer with what the posting says.
export const AUTHORIZATION = [
  { id: 'no-sponsorship', label: 'Authorized to work in the US, no sponsorship needed' },
  { id: 'needs-sponsorship', label: 'Will need visa sponsorship from the employer' },
];
export const POSTING_AUTH = {
  any: 'Open to students who need sponsorship',
  'no-sponsorship': 'Cannot sponsor work visas',
};

// Which listings to show: 'live' (real postings) or 'demo' (fictional, fixed date, used by tests).
// ?data=demo or ?data=live in the address picks one and is remembered in this browser.
export const DATA_KEY = 'fitcheck:data';
function pickMode() {
  if (!LIVE_LISTINGS.length) return 'demo';
  try {
    const asked = new URLSearchParams(globalThis.location?.search || '').get('data');
    if (asked === 'demo' || asked === 'live') { globalThis.localStorage?.setItem(DATA_KEY, asked); return asked; }
    return globalThis.localStorage?.getItem(DATA_KEY) === 'demo' ? 'demo' : 'live';
  } catch {
    return 'live';
  }
}
export const LIVE_AVAILABLE = LIVE_LISTINGS.length > 0;
export const DATA_MODE = pickMode();
export const IS_LIVE = DATA_MODE === 'live';
// Real postings include paid contract programs such as the Handshake AI Fellowship.
if (IS_LIVE) OPPORTUNITY_TYPES.push({ id: 'contract', label: 'Contract work' });
export { LIVE_META };
const todayIso = () => new Date().toISOString().slice(0, 10);
// Demo listings use a fixed date so countdowns are the same for every visitor. Real ones use today.
export const DEMO_DATE = IS_LIVE ? todayIso() : '2026-12-29';
// One way travel above this many minutes cannot fit between back to back blocks.
export const TRAVEL_BUFFER = 15;

export const TRACKER_STAGES = [
  { id: 'saved', label: 'Saved' },
  { id: 'researching', label: 'Researching' },
  { id: 'ready', label: 'Ready to apply' },
  { id: 'applied', label: 'Applied' },
  { id: 'interview', label: 'Interview' },
];

export const CITIES = [
  'Columbus, OH', 'Dayton, OH', 'Pittsburgh, PA', 'Boston, MA', 'New York, NY', 'Austin, TX', 'Chicago, IL',
];

const WEEKDAY_FULL_TIME = DAYS.flatMap((d) => [`${d}-morning`, `${d}-afternoon`]);

export const SAMPLE_PROFILE = {
  name: 'Jordan Rivera',
  degreeLevel: 'Bachelor',
  major: 'Computer Science',
  gradMonth: '2027-05',
  types: ['internship', 'research', 'entry'],
  fields: ['Software Engineering', 'Data & Analytics', 'AI & ML'],
  workModes: ['remote', 'hybrid'],
  city: 'Columbus, OH',
  willingToRelocate: false,
  minHourly: 20,
  maxHours: 20,
  classes: ['Mon-morning', 'Wed-morning', 'Fri-morning', 'Tue-afternoon', 'Thu-afternoon'],
  jobBlocks: [],
  authorization: 'no-sponsorship',
};

// Six fictional students. Each one exercises a different part of the matching logic.
export const SCENARIOS = [
  {
    id: 'undergrad', label: 'Undergraduate', summary: 'Computer Science junior with a full class load',
    profile: SAMPLE_PROFILE,
  },
  {
    id: 'graduate', label: 'Graduate', summary: "Data Science master's student, part time, December graduation",
    profile: {
      name: 'Amara Chen', degreeLevel: 'Master', major: 'Data Science', gradMonth: '2027-12',
      types: ['internship', 'research'], fields: ['Data & Analytics', 'AI & ML', 'Research'],
      workModes: ['remote', 'hybrid'], city: 'Chicago, IL', willingToRelocate: false,
      minHourly: 25, maxHours: 20, classes: ['Mon-evening', 'Wed-evening'], jobBlocks: [], authorization: 'no-sponsorship',
    },
  },
  {
    id: 'doctoral', label: 'Doctoral', summary: 'Mechanical Engineering PhD candidate, research only',
    profile: {
      name: 'Mateo Alvarez', degreeLevel: 'PhD', major: 'Mechanical Engineering', gradMonth: '2029-05',
      types: ['research'], fields: ['Research', 'Robotics', 'Materials Science'],
      workModes: ['onsite', 'hybrid'], city: 'Pittsburgh, PA', willingToRelocate: true,
      minHourly: 18, maxHours: 20, classes: ['Tue-morning'], jobBlocks: [], authorization: 'no-sponsorship',
    },
  },
  {
    id: 'international', label: 'International', summary: 'Statistics senior who will need visa sponsorship',
    profile: {
      name: 'Lin Zhao', degreeLevel: 'Bachelor', major: 'Statistics', gradMonth: '2027-05',
      types: ['internship', 'entry'], fields: ['Data & Analytics', 'Finance', 'AI & ML'],
      workModes: ['remote', 'hybrid', 'onsite'], city: 'Boston, MA', willingToRelocate: true,
      minHourly: 22, maxHours: 20, classes: ['Tue-morning', 'Thu-morning'], jobBlocks: [], authorization: 'needs-sponsorship',
    },
  },
  {
    id: 'part-time', label: 'Part time', summary: "Associate's student in IT, evenings free, 15 hours a week",
    profile: {
      name: 'Sam Okoro', degreeLevel: 'Associate', major: 'Information Systems', gradMonth: '2027-12',
      types: ['internship', 'entry'], fields: ['IT & Support', 'Software Engineering'],
      workModes: ['onsite', 'hybrid', 'remote'], city: 'Columbus, OH', willingToRelocate: false,
      minHourly: 17, maxHours: 15,
      classes: ['Mon-morning', 'Tue-morning', 'Wed-morning', 'Thu-morning', 'Mon-afternoon', 'Tue-afternoon', 'Wed-afternoon', 'Thu-afternoon'],
      jobBlocks: [], authorization: 'no-sponsorship',
    },
  },
  {
    id: 'working', label: 'Working student', summary: 'Information Systems senior with a current job three afternoons a week',
    profile: {
      name: 'Riley Thompson', degreeLevel: 'Bachelor', major: 'Information Systems', gradMonth: '2027-05',
      types: ['internship', 'entry'], fields: ['Data & Analytics', 'Finance', 'Software Engineering'],
      workModes: ['remote', 'hybrid'], city: 'Columbus, OH', willingToRelocate: false,
      minHourly: 20, maxHours: 12, classes: ['Tue-morning', 'Thu-morning'],
      jobBlocks: ['Mon-afternoon', 'Wed-afternoon', 'Fri-afternoon'], authorization: 'no-sponsorship',
    },
  },
];

// pay: { type: 'hourly' | 'annual', min, max } | { type: 'unpaid' } | null (employer did not say)
// hours: { min, max } per week | null
// schedule: { flexible: true } | { shifts: ['Mon-morning', ...] } | null
// degree: { levels: [...], majors: [...] | 'any', majorsRequired: bool } | null
// grad: { from: 'YYYY-MM', to: 'YYYY-MM' } | null
// workMode: 'remote' | 'hybrid' | 'onsite' | null
export const DEMO_OPPORTUNITIES = [
  {
    id: 'lra-data-intern', travelMinutes: 10, onsiteDays: ['Tue', 'Thu'], workAuth: 'no-sponsorship', title: 'Data Analyst Intern', employer: 'Lumen Ridge Analytics', type: 'internship',
    workMode: 'hybrid', city: 'Columbus, OH', pay: { type: 'hourly', min: 24, max: 28 }, hours: { min: 15, max: 20 },
    schedule: { shifts: ['Tue-morning', 'Thu-morning'] },
    degree: { levels: ['Bachelor', 'Master'], majors: ['Computer Science', 'Statistics', 'Mathematics', 'Data Science'], majorsRequired: false },
    grad: { from: '2027-01', to: '2028-06' }, start: '2027-02', deadline: '2027-01-24', posted: '2026-12-18',
    fields: ['Data & Analytics'], recruiter: 'Priya Okafor',
    summary: 'Build weekly dashboards for a regional logistics client and clean shipment data with SQL and Python. Two office mornings each week.',
  },
  {
    id: 'bps-swe-intern', travelMinutes: null, onsiteDays: null, workAuth: 'any', title: 'Software Engineering Intern', employer: 'Brightpine Software', type: 'internship',
    workMode: 'remote', city: null, pay: { type: 'hourly', min: 30, max: 30 }, hours: { min: 20, max: 25 },
    schedule: { flexible: true },
    degree: { levels: ['Bachelor'], majors: ['Computer Science', 'Computer Engineering'], majorsRequired: true },
    grad: { from: '2027-05', to: '2028-05' }, start: '2027-01', deadline: '2027-01-10', posted: '2026-12-20',
    fields: ['Software Engineering'], recruiter: 'Marcus Lindqvist',
    summary: 'Ship small features in a TypeScript web app used by community libraries. Fully remote with async standups and flexible hours.',
  },
  {
    id: 'ccr-robotics-ra', travelMinutes: 15, onsiteDays: null, workAuth: 'any', title: 'Robotics Research Assistant', employer: 'Cedar & Coil Robotics Lab', type: 'research',
    workMode: 'onsite', city: 'Pittsburgh, PA', pay: { type: 'hourly', min: 16, max: 16 }, hours: { min: 10, max: 12 },
    schedule: { shifts: ['Mon-afternoon', 'Wed-afternoon', 'Fri-afternoon'] },
    degree: { levels: ['Bachelor', 'Master'], majors: ['Mechanical Engineering', 'Electrical Engineering', 'Computer Science'], majorsRequired: false },
    grad: null, start: '2027-01', deadline: '2027-01-15', posted: '2026-12-10',
    fields: ['Research', 'Robotics'], recruiter: 'Dr. Helena Vasquez',
    summary: 'Help calibrate sensors on a warehouse picking arm and log test runs. The lab has not said which graduation years it accepts.',
  },
  {
    id: 'hlh-ux-intern', travelMinutes: 25, onsiteDays: null, workAuth: null, title: 'UX Research Intern', employer: 'Harborlight Health', type: 'internship',
    workMode: 'hybrid', city: 'Boston, MA', pay: null, hours: { min: 10, max: 15 }, schedule: null,
    degree: { levels: ['Bachelor', 'Master'], majors: 'any', majorsRequired: false },
    grad: { from: '2027-05', to: '2027-12' }, start: '2027-03', deadline: '2027-02-01', posted: '2026-12-22',
    fields: ['UX & Design', 'Research'], recruiter: 'Tomasz Reyes',
    summary: 'Run patient interviews and usability sessions for a scheduling app. Pay and weekly schedule were not listed by the employer.',
  },
  {
    id: 'qsc-fin-analyst', travelMinutes: 35, onsiteDays: null, workAuth: 'no-sponsorship', title: 'Financial Analyst I', employer: 'Quarry Street Capital', type: 'entry',
    workMode: 'onsite', city: 'New York, NY', pay: { type: 'annual', min: 72000, max: 80000 }, hours: { min: 40, max: 45 },
    schedule: { shifts: WEEKDAY_FULL_TIME },
    degree: { levels: ['Bachelor'], majors: ['Finance', 'Economics', 'Mathematics'], majorsRequired: true },
    grad: { from: '2026-12', to: '2027-06' }, start: '2027-07', deadline: '2027-02-28', posted: '2026-12-05',
    fields: ['Finance'], recruiter: 'Adaeze Brooks',
    summary: 'Join a two year analyst rotation covering portfolio reporting and budgeting models. Full time, in office five days a week.',
  },
  {
    id: 'tcl-ds-fellow', travelMinutes: null, onsiteDays: null, workAuth: 'any', title: 'Data Science Research Fellow', employer: 'Tidewater Climate Lab', type: 'research',
    workMode: 'remote', city: null, pay: { type: 'hourly', min: 22, max: 22 }, hours: { min: 10, max: 15 },
    schedule: { flexible: true },
    degree: { levels: ['Master', 'PhD'], majors: ['Data Science', 'Statistics', 'Computer Science'], majorsRequired: true },
    grad: { from: '2027-05', to: '2029-05' }, start: '2027-02', deadline: '2027-01-31', posted: '2026-12-15',
    fields: ['Data & Analytics', 'Research', 'AI & ML'], recruiter: 'Dr. Kenji Albright',
    summary: 'Model coastal flood risk with open satellite data. Open to graduate students only.',
  },
  {
    id: 'fhg-gameplay', travelMinutes: 30, onsiteDays: null, workAuth: null, title: 'Junior Gameplay Programmer', employer: 'Fernhollow Games', type: 'entry',
    workMode: 'hybrid', city: 'Austin, TX', pay: { type: 'annual', min: 68000, max: 75000 }, hours: { min: 40, max: 40 },
    schedule: { shifts: WEEKDAY_FULL_TIME },
    degree: { levels: ['Bachelor'], majors: ['Computer Science', 'Computer Engineering'], majorsRequired: false },
    grad: { from: '2026-05', to: '2027-06' }, start: '2027-08', deadline: '2027-03-15', posted: '2026-12-12',
    fields: ['Software Engineering'], recruiter: 'Sofia Andersen',
    summary: 'Prototype combat mechanics for an unannounced indie title. Three studio days each week in Austin.',
  },
  {
    id: 'sbm-marketing', travelMinutes: 25, onsiteDays: null, workAuth: 'no-sponsorship', title: 'Marketing Coordinator Intern', employer: 'Saltbox Media', type: 'internship',
    workMode: 'onsite', city: 'Columbus, OH', pay: { type: 'hourly', min: 17, max: 17 }, hours: { min: 20, max: 25 },
    schedule: { shifts: DAYS.map((d) => `${d}-afternoon`) },
    degree: { levels: ['Associate', 'Bachelor'], majors: 'any', majorsRequired: false },
    grad: { from: '2027-01', to: '2028-12' }, start: '2027-01', deadline: '2027-01-12', posted: '2026-12-21',
    fields: ['Marketing'], recruiter: 'Noor Haddad',
    summary: 'Schedule social posts and help film short videos for local business clients. Weekday afternoons in the studio.',
  },
  {
    id: 'oct-fullstack', travelMinutes: null, onsiteDays: null, workAuth: 'no-sponsorship', title: 'Junior Full Stack Developer', employer: 'Openfield Civic Tech', type: 'entry',
    workMode: 'remote', city: null, pay: { type: 'annual', min: 78000, max: 78000 }, hours: { min: 40, max: 40 },
    schedule: { shifts: WEEKDAY_FULL_TIME },
    degree: { levels: ['Bachelor'], majors: ['Computer Science', 'Information Systems'], majorsRequired: false },
    grad: { from: '2026-05', to: '2027-06' }, start: '2027-06', deadline: '2027-03-01', posted: '2026-12-19',
    fields: ['Software Engineering'], recruiter: 'Gabriel Moreau',
    summary: 'Build accessible forms and dashboards for city service requests. Fully remote with a June start for spring graduates.',
  },
  {
    id: 'mgp-lab-intern', travelMinutes: 20, onsiteDays: null, workAuth: null, title: 'Laboratory Research Intern', employer: 'Mossgate Biosciences', type: 'research',
    workMode: 'onsite', city: 'Columbus, OH', pay: null, hours: null, schedule: null,
    degree: null, grad: null, start: '2027-05', deadline: '2027-03-30', posted: '2026-12-01',
    fields: ['Research', 'Life Sciences'], recruiter: 'Recruiting team',
    summary: 'Support assay preparation in a protein chemistry lab. The posting leaves out degree, graduation, pay and hours.',
  },
  {
    id: 'sli-it-support', travelMinutes: 20, onsiteDays: null, workAuth: 'no-sponsorship', title: 'IT Support Intern', employer: 'Silverleaf Mutual', type: 'internship',
    workMode: 'onsite', city: 'Columbus, OH', pay: { type: 'hourly', min: 19, max: 19 }, hours: { min: 16, max: 20 },
    schedule: { shifts: ['Mon-morning', 'Wed-morning', 'Thu-morning'] },
    degree: { levels: ['Associate', 'Bachelor'], majors: 'any', majorsRequired: false },
    grad: { from: '2027-01', to: '2028-12' }, start: '2027-01', deadline: '2027-01-08', posted: '2026-12-11',
    fields: ['IT & Support'], recruiter: 'Dana Whitfield',
    summary: 'Image laptops, answer help desk tickets and keep the hardware inventory current.',
  },
  {
    id: 'kae-test-intern', travelMinutes: 70, onsiteDays: ['Tue', 'Thu'], workAuth: 'no-sponsorship', title: 'Software Test Intern', employer: 'Kestrel Aerospace Systems', type: 'internship',
    workMode: 'hybrid', city: 'Dayton, OH', pay: { type: 'hourly', min: 26, max: 26 }, hours: { min: 18, max: 20 },
    schedule: { shifts: ['Tue-morning', 'Thu-morning', 'Fri-afternoon'] },
    degree: { levels: ['Bachelor'], majors: ['Computer Science', 'Computer Engineering', 'Electrical Engineering'], majorsRequired: true },
    grad: { from: '2027-05', to: '2028-12' }, start: '2027-01', deadline: '2027-01-20', posted: '2026-12-17',
    fields: ['Software Engineering'], recruiter: 'Lucas Ferreira',
    summary: 'Write automated tests for flight scheduling software. Hybrid with three set lab shifts in Dayton.',
  },
  {
    id: 'bem-dataviz', travelMinutes: null, onsiteDays: null, workAuth: 'any', title: 'Data Visualization Volunteer', employer: 'Brook & Ember Community Fund', type: 'research',
    workMode: 'remote', city: null, pay: { type: 'unpaid' }, hours: { min: 3, max: 5 }, schedule: { flexible: true },
    degree: { levels: ['Associate', 'Bachelor', 'Master'], majors: 'any', majorsRequired: false },
    grad: null, start: '2027-01', deadline: '2027-02-15', posted: '2026-12-23',
    fields: ['Data & Analytics', 'Research'], recruiter: 'Imani Castellano',
    summary: 'Turn grant survey results into charts for a nonprofit annual report. Unpaid volunteer project.',
  },
  {
    id: 'gpu-nlp-ra', travelMinutes: 0, onsiteDays: ['Wed'], workAuth: 'any', title: 'Undergraduate Research Assistant, Language Lab', employer: 'Granite Peak University', type: 'research',
    workMode: 'hybrid', city: 'Columbus, OH', pay: { type: 'hourly', min: 18, max: 18 }, hours: { min: 8, max: 10 },
    schedule: { shifts: ['Wed-afternoon', 'Fri-afternoon'] },
    degree: { levels: ['Bachelor'], majors: ['Computer Science', 'Linguistics', 'Data Science'], majorsRequired: false },
    grad: { from: '2027-05', to: '2029-05' }, start: '2027-01', deadline: '2027-01-18', posted: '2026-12-14',
    fields: ['Research', 'AI & ML'], recruiter: 'Dr. Ruth Okonkwo',
    summary: 'Label speech transcripts and run evaluation scripts for a small language model study.',
  },
  {
    id: 'lfa-ml-intern', travelMinutes: null, onsiteDays: null, workAuth: 'any', title: 'Machine Learning Intern', employer: 'Lanternfish AI', type: 'internship',
    workMode: 'remote', city: null, pay: { type: 'hourly', min: 35, max: 38 }, hours: { min: 25, max: 30 },
    schedule: { flexible: true },
    degree: { levels: ['Bachelor', 'Master'], majors: ['Computer Science', 'Mathematics', 'Statistics'], majorsRequired: true },
    grad: { from: '2027-05', to: '2028-06' }, start: '2027-02', deadline: '2027-01-28', posted: '2026-12-24',
    fields: ['AI & ML', 'Software Engineering'], recruiter: 'Wren Takahashi',
    summary: 'Fine tune small vision models and write evaluation reports. Remote, but expects 25 to 30 hours a week.',
  },
  {
    id: 'iwi-phd-fellow', travelMinutes: 15, onsiteDays: null, workAuth: 'any',
    title: 'Doctoral Research Fellow, Composite Materials', employer: 'Ironwood Materials Institute', type: 'research',
    workMode: 'onsite', city: 'Pittsburgh, PA', pay: { type: 'annual', min: 38000, max: 38000 }, hours: { min: 20, max: 20 },
    schedule: { flexible: true },
    degree: { levels: ['PhD'], majors: ['Mechanical Engineering', 'Electrical Engineering', 'Chemistry'], majorsRequired: true },
    grad: { from: '2028-05', to: '2030-12' }, start: '2027-08', deadline: '2027-02-12', posted: '2026-12-16',
    fields: ['Research', 'Materials Science'], recruiter: 'Dr. Anika Strand',
    summary: 'Run fatigue tests on recycled carbon fiber panels. A year long fellowship for doctoral candidates, 20 hours a week at the lab.',
  },
  {
    id: 'ngc-it-evening', travelMinutes: 15, onsiteDays: null, workAuth: 'no-sponsorship',
    title: 'Evening IT Help Desk Assistant', employer: 'Northgate Community College', type: 'internship',
    workMode: 'onsite', city: 'Columbus, OH', pay: { type: 'hourly', min: 18, max: 18 }, hours: { min: 10, max: 12 },
    schedule: { shifts: ['Mon-evening', 'Tue-evening', 'Wed-evening'] },
    degree: { levels: ['Associate', 'Bachelor'], majors: 'any', majorsRequired: false },
    grad: { from: '2026-12', to: '2029-06' }, start: '2027-01', deadline: '2027-01-15', posted: '2026-12-26',
    fields: ['IT & Support'], recruiter: 'Hector Villanueva',
    summary: 'Reset passwords, check out laptops and log tickets for the evening learning center. Three evening shifts a week.',
  },
  {
    id: 'hcf-data-eng', travelMinutes: null, onsiteDays: null, workAuth: 'no-sponsorship',
    title: 'Data Engineering Intern', employer: 'Halcyon Freight Systems', type: 'internship',
    workMode: 'remote', city: null, pay: { type: 'hourly', min: 32, max: 32 }, hours: { min: 15, max: 20 },
    schedule: { flexible: true },
    degree: { levels: ['Bachelor', 'Master'], majors: ['Computer Science', 'Statistics', 'Data Science', 'Information Systems'], majorsRequired: true },
    grad: { from: '2027-05', to: '2028-06' }, start: '2027-02', deadline: '2027-01-30', posted: '2026-12-27',
    fields: ['Data & Analytics', 'Software Engineering'], recruiter: 'Ines Kovac',
    summary: 'Build and test data pipelines that track delivery delays. Remote with flexible hours. The posting says it cannot sponsor work visas.',
  },
  {
    id: 'bwa-quant-intern', travelMinutes: 30, onsiteDays: ['Mon'], workAuth: 'any',
    title: 'Quantitative Research Intern', employer: 'Bramblewood Analytics', type: 'internship',
    workMode: 'hybrid', city: 'Boston, MA', pay: { type: 'hourly', min: 40, max: 40 }, hours: { min: 16, max: 20 },
    schedule: { shifts: ['Mon-afternoon', 'Wed-afternoon'] },
    degree: { levels: ['Bachelor', 'Master'], majors: ['Statistics', 'Mathematics', 'Computer Science'], majorsRequired: true },
    grad: { from: '2027-05', to: '2028-05' }, start: '2027-02', deadline: '2027-02-05', posted: '2026-12-22',
    fields: ['Data & Analytics', 'Finance'], recruiter: 'Theo Marchetti',
    summary: 'Back test pricing signals for municipal bonds. In the office on Mondays, remote on Wednesdays. Open to students who need sponsorship.',
  },
  {
    id: 'ccu-biz-analyst', travelMinutes: 20, onsiteDays: ['Tue'], workAuth: 'no-sponsorship',
    title: 'Part Time Business Analyst', employer: 'Copperline Credit Union', type: 'entry',
    workMode: 'hybrid', city: 'Columbus, OH', pay: { type: 'hourly', min: 24, max: 24 }, hours: { min: 10, max: 12 },
    schedule: { shifts: ['Tue-evening', 'Thu-evening'] },
    degree: { levels: ['Bachelor'], majors: ['Information Systems', 'Finance', 'Economics'], majorsRequired: false },
    grad: { from: '2026-05', to: '2028-12' }, start: '2027-01', deadline: '2027-01-22', posted: '2026-12-20',
    fields: ['Finance', 'Data & Analytics'], recruiter: 'Monique Barrett',
    summary: 'Turn member survey data into monthly reports for branch managers. Two evening shifts, one of them in the office.',
  },
  {
    id: 'chs-backend-intern', travelMinutes: 15, onsiteDays: ['Wed'], workAuth: 'any', title: 'Backend Developer Intern', employer: 'Cobalt Harbor Software', type: 'internship',
    workMode: 'hybrid', city: 'Columbus, OH', pay: { type: 'hourly', min: 27, max: 27 }, hours: { min: 15, max: 18 },
    schedule: { shifts: ['Tue-afternoon', 'Wed-afternoon', 'Thu-afternoon'] },
    degree: { levels: ['Bachelor'], majors: ['Computer Science', 'Computer Engineering'], majorsRequired: false },
    grad: { from: '2027-01', to: '2027-12' }, start: '2027-02', deadline: '2027-02-05', posted: '2026-12-23',
    fields: ['Software Engineering'], recruiter: 'Talia Brennan',
    summary: 'Build and test small API endpoints for a fictional parking app. Three fixed afternoons a week, with Wednesdays in the office.',
  },
];

export const OPPORTUNITIES = IS_LIVE ? LIVE_LISTINGS : DEMO_OPPORTUNITIES;
