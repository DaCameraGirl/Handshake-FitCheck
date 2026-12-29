# Fictional data and simulated behavior

Handshake FitCheck is a prototype with made-up data. This page lists exactly what is invented and what is simulated.

## Fictional content

- **Students:** six invented sample students. Jordan Rivera (Bachelor's in Computer Science) is the default. Amara Chen (part time master's in Data Science), Mateo Alvarez (PhD candidate in Mechanical Engineering), Lin Zhao (Statistics senior who will need visa sponsorship), Sam Okoro (part time associate's in Information Technology) and Riley Thompson (Information Systems senior with a current job) cover other situations. Users can rename the profile, and the field is labelled as a fictional display name.
- **Employers and recruiters:** all 21 organizations (for example Lumen Ridge Analytics, Brightpine Software, Cobalt Harbor Software) and every recruiter name are invented. Any resemblance to a real organization or person is coincidental.
- **Listings:** titles, pay, hours, shifts, in person days, travel times, work authorization wording, degree and graduation rules, dates and descriptions are invented to exercise every scoring case: perfect matches, trade offs, degree, graduation and authorization conflicts, unpaid work, salary conversion, class, job and travel clashes, relocation, and listings with missing details.
- **Work authorization:** the student's own answer is a simple choice. FitCheck compares it only with what the fictional posting says and tells the student to confirm their situation with their school. It gives no immigration advice.
- **Cities:** real city names are used only as location labels for matching. No real job market data is used.
- **Dates:** listing dates and the demo date (December 29, 2026) are fixed values so results stay deterministic.

## Simulated behavior

- **Scoring, questions, readiness and comparisons** are fixed rule logic in `src/scoring.js` and `src/insights.js`. No AI model, network call or randomness is involved.
- **What if** changes stay in memory until the student selects Apply.
- **Tracker stages, comparison picks, dismissals and preferences** are stored only in the browser's `localStorage` under `fitcheck:v1`. Clearing site data resets everything. The guided demo works on a copy and restores the student's own data when it ends.
- **Copy actions** only place text on the clipboard. Nothing is sent to a recruiter.
- **No accounts, no applications and no messaging.** The prototype never contacts employers or real student records and collects no personal data.
- **No real Handshake information** was scraped, copied or connected.
