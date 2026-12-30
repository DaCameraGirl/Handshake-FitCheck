# Project status

Last updated: 2026-12-30 (version 5: real public postings with direct apply links and daily refresh, Handshake AI Fellowship from public pages, after version 4's Insights dashboard, bulk actions, compact rows and dark theme)

| Area | Status |
| --- | --- |
| Scoring engine (7 checks, authorization gate, eligibility cap 35, firm availability cap 79, unknown handling) | Done, unit tested |
| Firm limits: weekly hours, classes, current job, travel between in person shifts and commitments | Done, unit and browser tested |
| Detail tabs: overview, schedule grid, eligibility analysis, pay, questions, readiness, what if | Done |
| Compare up to 4, tracker (Saved to Interview), six sample students, guided demo | Done |
| Dashboard: search, filters, sorting, dismiss, undo, restore | Done |
| Preferences with work authorization, current job blocks and live preview | Done |
| Palette inspired by Handshake AI, independent FitCheck identity, AA contrast | Done, axe scanned |
| Real postings: fetcher, Not listed for missing facts, source and last verified, closed posting handling, daily refresh | Done, unit and browser tested |
| Refresh reliability: carry over boards that are down, no false closures, duplicates merged, saved items follow merges | Done, browser tested |
| Unit tests (`npm test`) | 54 passing |
| Browser tests (`npm run test:e2e`, 3 viewports) | 125 passing in CI, plus the `@real` check on fetched postings and on the live site (128 in the live run) |
| GitHub Pages deploy and live verification | See the latest CI run on `main` |
| Challenge submission | Package ready in `docs/SUBMISSION.md`. Not submitted. Waiting on Angela's approval. |

## Checkpoint

- Branch flow: feature branch, pull request, CI green, merge to `main`, Pages deploy, live verification.
- Submission material: `docs/SUBMISSION.md`.
- Module filenames in `src/` stay flat and lowercase so the deploy step can stamp cache busting versions on every import.

## Known limits (by design)

- Real postings come only from public Greenhouse and Lever boards and Handshake's public Fellowship pages. Students are fictional. No accounts, no messaging, and applying happens on the employer's site. Copy actions only fill the clipboard.
- Postings rarely state weekly hours, class time shifts or deadlines, so those show as Not listed and count as half points, never as confirmed.
- Demo listings stay fixed at 21, with deadlines counted from December 29, 2026.
