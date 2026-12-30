# AGENTS.md

Guidance for any AI coding agent working in this repository.

## Project

Handshake FitCheck: a static, single feature prototype (student job compatibility scoring) for the "Build Your Take on a Handshake Feature" challenge. Owner: Angela Hudson Nelson, DaCameraGirl Studios.

## Rules

1. Keep it one focused feature. Do not add accounts, backends, analytics or a general job board. Real postings come only from public employer job board APIs and Handshake's public Fellowship pages, read at deploy time by `scripts/fetch-listings.mjs`.
2. Students stay fictional. Never add real student or recruiter information, never read signed in or private pages, and never scrape Handshake. Use only what a posting states and show everything else as Not listed.
3. Keep the data notice (real postings or made-up demo data), the independent concept statement and the creator attribution visible.
4. Scoring must stay deterministic and explainable. Firm limits (eligibility, authorization, weekly hours, class, job and travel conflicts) keep their caps. Unknown employer information must never be shown as confirmed, and no copy may imply that a score guarantees employment.
5. No build step and no runtime dependencies. Plain HTML, CSS and ES modules served from GitHub Pages. Keep module filenames in `src/` flat and lowercase so the deploy cache busting covers them.
6. Before pushing: `npm run lint`, `npm test` and `npm run test:e2e` must pass. Do not skip or weaken tests to get green.
7. Work is complete only when it is reviewed, merged into `main`, CI is green and the GitHub Pages deploy plus the live verification job pass. Never leave finished work stranded on a branch or draft PR.
8. Check `PROJECT_STATUS.md` before starting, update it when you finish, and do not overwrite another agent's in-progress work.

## Architecture and data (final, Dec 30 2026)

- `scripts/fetch-listings.mjs` runs only in GitHub Actions (each release of `main` and daily at 11:00 UTC). It reads the published `src/live.js` first with `--previous`, keeps a board's last verified postings when that board is down, treats a posting as closed only when its own board was read without it, keeps open postings in the list, merges duplicate roles (`alsoAt`, `aliases`) and writes `src/live.js`.
- `src/data.js` picks real postings or the 21 fictional demo listings (`?data=demo`, used by tests, screenshots and the guided demo). Real and demo state use separate localStorage keys.
- Never invent a fact for a real posting. Unstated fields stay null and read Not listed. Missing information is never a conflict.
- Tests: `tests/fitcheck.spec.mjs` (demo listings), `tests/live.spec.mjs` (real posting mode with `tests/fixtures/live-sample.js`, plus `@real` on fetched data). `scripts/capture.mjs` records the screenshots, the guided demo and the real postings walkthrough.

