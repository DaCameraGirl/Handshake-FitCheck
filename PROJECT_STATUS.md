# Project status

Last updated: 2026-12-30 (version 3: enterprise interface with navigation rail, dense rows, command palette, shortcuts and CSV export)

| Area | Status |
| --- | --- |
| Scoring engine (7 checks, authorization gate, eligibility cap 35, firm availability cap 79, unknown handling) | Done, unit tested |
| Firm limits: weekly hours, classes, current job, travel between in person shifts and commitments | Done, unit and browser tested |
| Detail tabs: overview, schedule grid, eligibility analysis, pay, questions, readiness, what if | Done |
| Compare up to 4, tracker (Saved to Interview), six sample students, guided demo | Done |
| Dashboard: search, filters, sorting, dismiss, undo, restore | Done |
| Preferences with work authorization, current job blocks and live preview | Done |
| Palette inspired by Handshake AI, independent FitCheck identity, AA contrast | Done, axe scanned |
| Unit tests (`npm test`) | 53 passing |
| Browser tests (`npm run test:e2e`, 3 viewports) | 82 passing in CI and against the live site |
| GitHub Pages deploy and live verification | See the latest CI run on `main` |
| Challenge submission | Not submitted. Waiting on Angela's approval of the revised design. |

## Checkpoint

- Branch flow: feature branch, pull request, CI green, merge to `main`, Pages deploy, live verification.
- Submission material: `docs/SUBMISSION.md`.
- Module filenames in `src/` stay flat and lowercase so the deploy step can stamp cache busting versions on every import.

## Known limits (by design)

- Fictional data only, no accounts, no applying, no messaging. Copy actions only fill the clipboard.
- Opportunity list is fixed at 21 listings. Deadlines count from a fixed demo date, December 29, 2026.
