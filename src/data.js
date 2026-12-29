// All employers, recruiters, students and listings in this file are fictional.
// Any resemblance to real organizations or people is coincidental.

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
  'Finance', 'Marketing', 'IT & Support', 'Robotics', 'Life Sciences',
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
};

// pay: { type: 'hourly' | 'annual', min, max } | { type: 'unpaid' } | null (employer did not say)
// hours: { min, max } per week | null
// schedule: { flexible: true } | { shifts: ['Mon-morning', ...] } | null
// degree: { levels: [...], majors: [...] | 'any', majorsRequired: bool } | null
// grad: { from: 'YYYY-MM', to: 'YYYY-MM' } | null
// workMode: 'remote' | 'hybrid' | 'onsite' | null
export const OPPORTUNITIES = [
  {
    id: 'lra-data-intern', title: 'Data Analyst Intern', employer: 'Lumen Ridge Analytics', type: 'internship',
    workMode: 'hybrid', city: 'Columbus, OH', pay: { type: 'hourly', min: 24, max: 28 }, hours: { min: 15, max: 20 },
    schedule: { shifts: ['Tue-morning', 'Thu-morning'] },
    degree: { levels: ['Bachelor', 'Master'], majors: ['Computer Science', 'Statistics', 'Mathematics', 'Data Science'], majorsRequired: false },
    grad: { from: '2027-01', to: '2028-06' }, start: '2027-02', deadline: '2027-01-24', posted: '2026-12-18',
    fields: ['Data & Analytics'], recruiter: 'Priya Okafor',
    summary: 'Build weekly dashboards for a regional logistics client and clean shipment data with SQL and Python. Two in-office mornings each week.',
  },
  {
    id: 'bps-swe-intern', title: 'Software Engineering Intern', employer: 'Brightpine Software', type: 'internship',
    workMode: 'remote', city: null, pay: { type: 'hourly', min: 30, max: 30 }, hours: { min: 20, max: 25 },
    schedule: { flexible: true },
    degree: { levels: ['Bachelor'], majors: ['Computer Science', 'Computer Engineering'], majorsRequired: true },
    grad: { from: '2027-05', to: '2028-05' }, start: '2027-01', deadline: '2027-01-10', posted: '2026-12-20',
    fields: ['Software Engineering'], recruiter: 'Marcus Lindqvist',
    summary: 'Ship small features in a TypeScript web app used by community libraries. Fully remote with async standups and flexible hours.',
  },
  {
    id: 'ccr-robotics-ra', title: 'Robotics Research Assistant', employer: 'Cedar & Coil Robotics Lab', type: 'research',
    workMode: 'onsite', city: 'Pittsburgh, PA', pay: { type: 'hourly', min: 16, max: 16 }, hours: { min: 10, max: 12 },
    schedule: { shifts: ['Mon-afternoon', 'Wed-afternoon', 'Fri-afternoon'] },
    degree: { levels: ['Bachelor', 'Master'], majors: ['Mechanical Engineering', 'Electrical Engineering', 'Computer Science'], majorsRequired: false },
    grad: null, start: '2027-01', deadline: '2027-01-15', posted: '2026-12-10',
    fields: ['Research', 'Robotics'], recruiter: 'Dr. Helena Vasquez',
    summary: 'Help calibrate sensors on a warehouse picking arm and log test runs. The lab has not said which graduation years it accepts.',
  },
  {
    id: 'hlh-ux-intern', title: 'UX Research Intern', employer: 'Harborlight Health', type: 'internship',
    workMode: 'hybrid', city: 'Boston, MA', pay: null, hours: { min: 10, max: 15 }, schedule: null,
    degree: { levels: ['Bachelor', 'Master'], majors: 'any', majorsRequired: false },
    grad: { from: '2027-05', to: '2027-12' }, start: '2027-03', deadline: '2027-02-01', posted: '2026-12-22',
    fields: ['UX & Design', 'Research'], recruiter: 'Tomasz Reyes',
    summary: 'Run patient interviews and usability sessions for a scheduling app. Pay and weekly schedule were not listed by the employer.',
  },
  {
    id: 'qsc-fin-analyst', title: 'Financial Analyst I', employer: 'Quarry Street Capital', type: 'entry',
    workMode: 'onsite', city: 'New York, NY', pay: { type: 'annual', min: 72000, max: 80000 }, hours: { min: 40, max: 45 },
    schedule: { shifts: WEEKDAY_FULL_TIME },
    degree: { levels: ['Bachelor'], majors: ['Finance', 'Economics', 'Mathematics'], majorsRequired: true },
    grad: { from: '2026-12', to: '2027-06' }, start: '2027-07', deadline: '2027-02-28', posted: '2026-12-05',
    fields: ['Finance'], recruiter: 'Adaeze Brooks',
    summary: 'Join a two year analyst rotation covering portfolio reporting and budgeting models. Full time, in office five days a week.',
  },
  {
    id: 'tcl-ds-fellow', title: 'Data Science Research Fellow', employer: 'Tidewater Climate Lab', type: 'research',
    workMode: 'remote', city: null, pay: { type: 'hourly', min: 22, max: 22 }, hours: { min: 10, max: 15 },
    schedule: { flexible: true },
    degree: { levels: ['Master', 'PhD'], majors: ['Data Science', 'Statistics', 'Computer Science'], majorsRequired: true },
    grad: { from: '2027-05', to: '2029-05' }, start: '2027-02', deadline: '2027-01-31', posted: '2026-12-15',
    fields: ['Data & Analytics', 'Research', 'AI & ML'], recruiter: 'Dr. Kenji Albright',
    summary: 'Model coastal flood risk with open satellite data. Open to graduate students only.',
  },
  {
    id: 'fhg-gameplay', title: 'Junior Gameplay Programmer', employer: 'Fernhollow Games', type: 'entry',
    workMode: 'hybrid', city: 'Austin, TX', pay: { type: 'annual', min: 68000, max: 75000 }, hours: { min: 40, max: 40 },
    schedule: { shifts: WEEKDAY_FULL_TIME },
    degree: { levels: ['Bachelor'], majors: ['Computer Science', 'Computer Engineering'], majorsRequired: false },
    grad: { from: '2026-05', to: '2027-06' }, start: '2027-08', deadline: '2027-03-15', posted: '2026-12-12',
    fields: ['Software Engineering'], recruiter: 'Sofia Andersen',
    summary: 'Prototype combat mechanics for an unannounced indie title. Three studio days each week in Austin.',
  },
  {
    id: 'sbm-marketing', title: 'Marketing Coordinator Intern', employer: 'Saltbox Media', type: 'internship',
    workMode: 'onsite', city: 'Columbus, OH', pay: { type: 'hourly', min: 17, max: 17 }, hours: { min: 20, max: 25 },
    schedule: { shifts: DAYS.map((d) => `${d}-afternoon`) },
    degree: { levels: ['Associate', 'Bachelor'], majors: 'any', majorsRequired: false },
    grad: { from: '2027-01', to: '2028-12' }, start: '2027-01', deadline: '2027-01-12', posted: '2026-12-21',
    fields: ['Marketing'], recruiter: 'Noor Haddad',
    summary: 'Schedule social posts and help film short videos for local business clients. Weekday afternoons in the studio.',
  },
  {
    id: 'oct-fullstack', title: 'Junior Full Stack Developer', employer: 'Openfield Civic Tech', type: 'entry',
    workMode: 'remote', city: null, pay: { type: 'annual', min: 78000, max: 78000 }, hours: { min: 40, max: 40 },
    schedule: { shifts: WEEKDAY_FULL_TIME },
    degree: { levels: ['Bachelor'], majors: ['Computer Science', 'Information Systems'], majorsRequired: false },
    grad: { from: '2026-05', to: '2027-06' }, start: '2027-06', deadline: '2027-03-01', posted: '2026-12-19',
    fields: ['Software Engineering'], recruiter: 'Gabriel Moreau',
    summary: 'Build accessible forms and dashboards for city service requests. Fully remote with a June start for spring graduates.',
  },
  {
    id: 'mgp-lab-intern', title: 'Laboratory Research Intern', employer: 'Mossgate Biosciences', type: 'research',
    workMode: 'onsite', city: 'Columbus, OH', pay: null, hours: null, schedule: null,
    degree: null, grad: null, start: '2027-05', deadline: '2027-03-30', posted: '2026-12-01',
    fields: ['Research', 'Life Sciences'], recruiter: 'Recruiting team',
    summary: 'Support assay preparation in a protein chemistry lab. The posting leaves out degree, graduation, pay and hours.',
  },
  {
    id: 'sli-it-support', title: 'IT Support Intern', employer: 'Silverleaf Mutual', type: 'internship',
    workMode: 'onsite', city: 'Columbus, OH', pay: { type: 'hourly', min: 19, max: 19 }, hours: { min: 16, max: 20 },
    schedule: { shifts: ['Mon-morning', 'Wed-morning', 'Thu-morning'] },
    degree: { levels: ['Associate', 'Bachelor'], majors: 'any', majorsRequired: false },
    grad: { from: '2027-01', to: '2028-12' }, start: '2027-01', deadline: '2027-01-08', posted: '2026-12-11',
    fields: ['IT & Support'], recruiter: 'Dana Whitfield',
    summary: 'Image laptops, answer help desk tickets and keep the hardware inventory current.',
  },
  {
    id: 'kae-test-intern', title: 'Software Test Intern', employer: 'Kestrel Aerospace Systems', type: 'internship',
    workMode: 'hybrid', city: 'Dayton, OH', pay: { type: 'hourly', min: 26, max: 26 }, hours: { min: 18, max: 20 },
    schedule: { shifts: ['Tue-morning', 'Thu-morning', 'Fri-afternoon'] },
    degree: { levels: ['Bachelor'], majors: ['Computer Science', 'Computer Engineering', 'Electrical Engineering'], majorsRequired: true },
    grad: { from: '2027-05', to: '2028-12' }, start: '2027-01', deadline: '2027-01-20', posted: '2026-12-17',
    fields: ['Software Engineering'], recruiter: 'Lucas Ferreira',
    summary: 'Write automated tests for flight scheduling software. Hybrid with three set lab shifts in Dayton.',
  },
  {
    id: 'bem-dataviz', title: 'Data Visualization Volunteer', employer: 'Brook & Ember Community Fund', type: 'research',
    workMode: 'remote', city: null, pay: { type: 'unpaid' }, hours: { min: 3, max: 5 }, schedule: { flexible: true },
    degree: { levels: ['Associate', 'Bachelor', 'Master'], majors: 'any', majorsRequired: false },
    grad: null, start: '2027-01', deadline: '2027-02-15', posted: '2026-12-23',
    fields: ['Data & Analytics', 'Research'], recruiter: 'Imani Castellano',
    summary: 'Turn grant survey results into charts for a nonprofit annual report. Unpaid volunteer project.',
  },
  {
    id: 'gpu-nlp-ra', title: 'Undergraduate Research Assistant, Language Lab', employer: 'Granite Peak University', type: 'research',
    workMode: 'hybrid', city: 'Columbus, OH', pay: { type: 'hourly', min: 18, max: 18 }, hours: { min: 8, max: 10 },
    schedule: { shifts: ['Wed-afternoon', 'Fri-afternoon'] },
    degree: { levels: ['Bachelor'], majors: ['Computer Science', 'Linguistics', 'Data Science'], majorsRequired: false },
    grad: { from: '2027-05', to: '2029-05' }, start: '2027-01', deadline: '2027-01-18', posted: '2026-12-14',
    fields: ['Research', 'AI & ML'], recruiter: 'Dr. Ruth Okonkwo',
    summary: 'Label speech transcripts and run evaluation scripts for a small language model study.',
  },
  {
    id: 'lfa-ml-intern', title: 'Machine Learning Intern', employer: 'Lanternfish AI', type: 'internship',
    workMode: 'remote', city: null, pay: { type: 'hourly', min: 35, max: 38 }, hours: { min: 25, max: 30 },
    schedule: { flexible: true },
    degree: { levels: ['Bachelor', 'Master'], majors: ['Computer Science', 'Mathematics', 'Statistics'], majorsRequired: true },
    grad: { from: '2027-05', to: '2028-06' }, start: '2027-02', deadline: '2027-01-28', posted: '2026-12-24',
    fields: ['AI & ML', 'Software Engineering'], recruiter: 'Wren Takahashi',
    summary: 'Fine tune small vision models and write evaluation reports. Remote, but expects 25 to 30 hours a week.',
  },
];
