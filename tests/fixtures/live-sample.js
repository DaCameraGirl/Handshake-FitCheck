// Test fixture shaped exactly like the src/live.js that scripts/fetch-listings.mjs writes.
// The employers and URLs here are placeholders, used only by tests. The live site uses real postings.
export const LIVE_META = { verifiedAt: '2026-12-30T11:00:00.000Z', boards: 3, sources: ['Greenhouse public job board API', 'Lever public postings API'] };
const base = {
  real: true, schedule: null, travelMinutes: null, onsiteDays: null, start: null, deadline: null, recruiter: null,
  gradStated: null, verifiedAt: '2026-12-30T11:00:00.000Z',
};
export const LIVE_LISTINGS = [
  {
    ...base, id: 'hai-fellowship', curated: true, title: 'Handshake AI Fellowship', employer: 'Handshake AI', type: 'contract',
    workMode: 'remote', city: null, location: 'Remote. Open to people based in the U.S. and other listed countries',
    pay: null, payShort: 'Up to $125', payShortUnit: 'an hour, varies', hours: null, schedule: { flexible: true },
    degree: null, grad: null, workAuth: null,
    notes: {
      pay: 'The program page lists pay by project, from up to $17 an hour to up to $125 an hour.',
      degree: 'The program page says degree levels vary by project, from Associate\'s to postdoctoral.',
      authorization: 'In the U.S. you need valid work authorization that Handshake can support. STEM OPT is not supported.',
      hours: 'The program page describes remote, part time work you can do anytime.',
    },
    posted: null, fields: ['AI & ML', 'Research'], team: 'Fellowship program',
    summary: 'Paid, remote AI training work.', url: 'https://example.com/fellowship', source: 'Program page and Help Center', sourceBoard: 'Handshake public pages',
  },
  {
    ...base, id: 'gh-sample-1', title: 'Software Engineering Intern, Summer 2027', employer: 'Sample Co', type: 'internship',
    workMode: null, city: 'San Francisco, CA', location: 'San Francisco, CA', pay: { type: 'hourly', min: 50, max: 60 }, hours: null,
    degree: { levels: ['Bachelor', 'Master'], majors: ['Computer Science'], majorsRequired: false },
    grad: { from: '2027-01', to: '2028-12' }, gradStated: 'graduating between December 2027 and June 2028', workAuth: null,
    posted: '2026-12-10', fields: ['Software Engineering'], team: 'Engineering', summary: 'Build product features with a mentor.',
    url: 'https://example.com/jobs/1', source: 'Sample Co careers on Greenhouse', sourceBoard: 'Greenhouse',
    alsoAt: [{ location: 'New York, NY', url: 'https://example.com/jobs/1b' }], aliases: ['gh-sample-1b'],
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
    summary: 'Help staff with devices and accounts.', carried: true, verifiedAt: '2026-12-29T11:00:00.000Z', url: 'https://example.com/jobs/3', source: 'Sample Health careers on Greenhouse', sourceBoard: 'Greenhouse',
  },
];
