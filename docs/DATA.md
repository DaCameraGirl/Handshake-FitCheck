# Fictional data and simulated behavior

Handshake FitCheck is a prototype with made-up data. This page lists exactly what is invented and what is simulated.

## Fictional content

- **Student:** the sample profile "Jordan Rivera" (Bachelor's in Computer Science, graduating May 2027) is invented. Users can rename it, and the field is labelled as a fictional display name.
- **Employers and recruiters:** all 15 organizations (for example Lumen Ridge Analytics, Brightpine Software, Tidewater Climate Lab) and every recruiter name are invented. Any resemblance to a real organization or person is coincidental.
- **Listings:** titles, pay, hours, shifts, degree and graduation rules, dates and descriptions are invented to exercise every scoring case: perfect matches, partial matches, degree and graduation conflicts, unpaid work, salary conversion, schedule clashes, relocation, and listings with missing details.
- **Cities:** real city names are used only as location labels for matching. No real job market data is used.
- **Dates:** listing dates are fixed values around December 2026 so results stay deterministic.

## Simulated behavior

- **Scoring** is fixed rule logic in `src/scoring.js`. No AI model, network call or randomness is involved.
- **Saving, dismissing and preferences** are stored only in the browser's `localStorage` under `fitcheck:v1`. Clearing site data resets everything.
- **No accounts, no applications and no messaging.** The prototype never contacts employers or real student records and collects no personal data.
- **No real Handshake information** was scraped, copied or connected.
