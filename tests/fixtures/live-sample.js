// Test fixture shaped exactly like the src/live.js that scripts/fetch-listings.mjs writes.
// The employers and URLs here are placeholders, used only by tests. The live site uses real postings.
export const LIVE_META = { verifiedAt: '2026-12-30T11:00:00.000Z', boards: 3, sources: ['Greenhouse public job board API', 'Lever public postings API'] };
const base = {
  real: true, schedule: null, travelMinutes: null, onsiteDays: null, start: null, deadline: null, recruiter: null,
  gradStated: null, verifiedAt: '2026-12-30T11:00:00.000Z',
};
export const LIVE_LISTINGS = [
  {
    ...base, id: 'gh-sample-1', title: 'Software Engineering Intern, Summer 2027', employer: 'Sample Co', type: 'internship',
    workMode: null, city: 'San Francisco, CA', location: 'San Francisco, CA', pay: { type: 'hourly', min: 50, max: 60 }, hours: null,
    degree: { levels: ['Bachelor', 'Master'], majors: ['Computer Science'], majorsRequired: false },
    grad: { from: '2027-01', to: '2028-12' }, gradStated: 'graduating between December 2027 and June 2028', workAuth: null,
    posted: '2026-12-10', fields: ['Software Engineering'], team: 'Engineering', summary: 'Build product features with a mentor.',
    url: 'https://example.com/jobs/1', source: 'Sample Co careers on Greenhouse', sourceBoard: 'Greenhouse',
  },
  {
    ...base, id: 'lv-sample-2', title: 'Data Analyst, New Grad', employer: 'Sample Labs', type: 'entry',
    workMode: 'remote', city: null, location: 'Remote, US', pay: { type: 'annual', min: 90000, max: 110000 }, hours: null,
    degree: null, grad: null, workAuth: 'no-sponsorship', posted: '2026-12-20', fields: ['Data & Analytics'], team: null,
    summary: 'Analyze product data and share findings.', url: 'https://example.com/jobs/2', source: 'Sample Labs careers on Lever', sourceBoard: 'Lever',
  },
  {
    ...base, id: 'gh-sample-3', title: 'IT Support Intern', employer: 'Sample Health', type: 'internship',
    workMode: 'hybrid', city: 'Columbus, OH', location: 'Columbus, OH', pay: null, hours: { min: 15, max: 20 },
    degree: null, grad: null, workAuth: 'any', posted: '2026-12-28', fields: ['IT & Support'], team: 'IT',
    summary: 'Help staff with devices and accounts.', url: 'https://example.com/jobs/3', source: 'Sample Health careers on Greenhouse', sourceBoard: 'Greenhouse',
  },
];
