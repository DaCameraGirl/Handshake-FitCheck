# Project status

Last updated: 2026-12-29 (firm availability rules added)

| Area | Status |
| --- | --- |
| Scoring engine (7 checks, eligibility cap, firm availability cap, unknown handling) | Done, unit tested |
| Dashboard: search, filters, sorting, saved, dismissed, undo, restore | Done |
| Detail panel and mobile details dialog | Done |
| Preferences with live preview and localStorage | Done |
| Responsive desktop, tablet and mobile layouts | Done |
| Accessibility: keyboard, labels, live regions, axe AA scan | Done |
| Unit tests (`npm test`) | 28 passing |
| Browser tests (`npm run test:e2e`, 3 viewports) | Run in CI |
| GitHub Pages deploy and live verification | Live at https://dacameragirl.github.io/Handshake-FitCheck/, browser suite passes against it |
| Challenge submission | Prepared, not submitted. Waiting on Angela's approval. |

## Checkpoint

- Branch flow: feature branch, pull request, CI green, merge to `main`, Pages deploy, live verification.
- Submission material: `docs/SUBMISSION.md`.

## Known limits (by design)

- Fictional data only, no accounts, no applying.
- Opportunity list is fixed at 15 listings.
