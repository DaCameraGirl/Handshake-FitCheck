# Handshake FitCheck

**Real postings, sample students.** Handshake FitCheck is an independent feature concept, created for the "Build Your Take on a Handshake Feature" challenge. It is not a Handshake product and is not affiliated with or endorsed by Handshake. It scores real, currently open early career postings from employers' own public job boards, plus the Handshake AI Fellowship from Handshake's public pages, against six fictional sample students. Each listing links to its own application page and shows its source and when it was last verified.

- **Live prototype:** https://dacameragirl.github.io/Handshake-FitCheck/
- **Creator:** DaCameraGirl Studios (Angela Hudson Nelson, Founder & Creator)
- **Walkthrough on real postings:** https://dacameragirl.github.io/Handshake-FitCheck/media/fitcheck-walkthrough.mp4
- **Submission package:** [`docs/SUBMISSION.md`](docs/SUBMISSION.md)
- **Guided demo:** select **Guided demo** in the side rail for a ten step walk on the fictional demo listings from discovery to an informed application decision.
- **Demo video and screenshots:** https://dacameragirl.github.io/Handshake-FitCheck/media/fitcheck-demo.mp4, recorded by CI from the live build, with screenshots in the same folder

![FitCheck dashboard with scored opportunities, fit summary and the schedule tab](docs/screenshot-desktop.png)

## 1. The student problem

Students lose hours reading long job descriptions only to find out at the end that the role needs a different degree, closes to their graduation year, clashes with their classes or current job, cannot sponsor the visa they need, pays less than they can accept, or wants more hours than they can give. Many listings leave key details out, and it is easy to assume "not mentioned" means "not a problem". The cost is wasted applications, missed deadlines on roles that actually fit, and a lot of discouragement. Students who work, study part time, study at the graduate or doctoral level, or need sponsorship carry the most of that cost, because a generic recommendation feed knows the least about their limits.

## 2. The proposed solution

FitCheck adds one focused decision step to job discovery. Before a student applies, every opportunity shows a transparent **fit score** against the student's own preferences and firm limits, explains every point, and turns what is unclear into a short list of questions and next steps.

### How FitCheck goes beyond a conventional job recommendation

A recommendation feed ranks listings by a hidden relevance score and leaves the student to read each posting for deal breakers. FitCheck does the opposite.

| Conventional recommendation | FitCheck |
| --- | --- |
| One opaque relevance number | Seven weighted checks plus a work authorization gate, with the points for each one shown |
| Treats a missing detail as fine | Marks it "Not listed", gives half points, counts how much the employer confirmed, and drafts the question to ask |
| Mixes must haves with nice to haves | Separates hard constraints (eligibility, authorization, hours, class and job times, travel) from flexible preferences (location, pay, goals) |
| Shows a good match even when the schedule cannot work | Caps any firm availability conflict at 79, so it is never labelled Strong fit, and shows the clash on a weekly grid |
| No way to test a change | A What if simulation recalculates instantly and saves nothing until the student selects Apply |
| Stops at "Apply" | A readiness report gives the next step and the deadline, and a tracker moves each listing from Saved to Interview |

### Features

- **Fit scores with reasons:** degree and major, graduation date, work mode and location, pay, weekly hours, class schedule and career goals, plus a work authorization gate that compares only the student's own answer with the posting's own words.
- **Interactive weekly schedule:** a five day grid of classes, current job shifts, the role's shifts and in person days, with overlaps and travel conflicts marked. Travel time comes from a fictional per listing estimate and counts as a conflict when an in person shift sits next to a class or job with more than 15 minutes of travel.
- **Explainable eligibility analysis:** four groups for every listing: hard constraints, flexible preferences, exactly what the posting confirms, and what is unknown and not assumed.
- **Side by side comparison:** up to four listings with every check, readiness, normalized pay, hours, location, weekly travel, schedule clashes, completeness, open questions and deadline. The highest score and pay are marked.
- **What if simulation:** change weekly hours, minimum pay, work modes, relocation or class times, including by selecting cells on the schedule grid. Before and after scores and the listings that would change band appear at once. Apply saves, Discard leaves everything as it was.
- **Recruiter question assistant:** questions only for details the posting leaves out or leaves unclear, each with the reason, marked required or optional. The student picks which to copy as a message draft. Nothing is sent.
- **Application readiness report:** Ready, Ready with trade offs, Questions first, Resolve conflict, or Not recommended, with ordered next steps, the deadline counted from the fixed demo date, and a copy action.
- **Application tracker:** Saved, Researching, Ready to apply, Applied and Interview, with the readiness level and next step on each card. Stages are the student's own notes. FitCheck never applies.
- **Pay normalization:** hourly, weekly and yearly figures where the posting gives a figure, with each assumption stated. Missing pay or hours is never filled with a guess.
- **Completeness indicators:** how much of what FitCheck checks the employer listed, on every listing and in the comparison.
- **Six fictional sample students:** an undergraduate, a part time master's student, a doctoral candidate, an international student who needs sponsorship, a part time associate's student and a working student, each loading in one click to show the same rules at work for very different lives.
- **Discovery tools:** search, filters (type, work mode, minimum fit, hide eligibility conflicts, hide schedule conflicts, complete listings only), four sort orders, dismiss with undo and restore, and a copyable fit summary.
- **No promises:** every detail view says a fit score is a guide, never a guarantee of an interview, offer or employment.

### How the score works

| Check | Kind | Points |
| --- | --- | --- |
| Work authorization | Hard limit | Gate, no points |
| Degree and major | Hard limit | 20 |
| Graduation date | Hard limit | 16 |
| Work mode and location | Preference | 14 |
| Pay | Preference | 16 |
| Weekly hours | Hard limit | 10 |
| Class schedule (classes, current job and travel) | Hard limit | 14 |
| Career goals | Preference | 10 |

Fits earns full points, partly fits and not listed earn half, and a conflict earns none. Every weight is even, so the points shown always add up exactly to the score out of 100: 80+ Strong fit, 60 to 79 Good fit, 40 to 59 Partial fit, under 40 Low fit. A degree, major, graduation or work authorization conflict caps the score at 35. A firm availability conflict (hours above the limit, a range that can go past it, an overlap with a class or current job, or a travel conflict) caps it at 79, the top of Good fit. Yearly salaries convert to hourly at 2,080 hours a year. A full time role that starts after graduation is not compared with current classes. The logic is deterministic: the same preferences always produce the same scores. See [`src/scoring.js`](src/scoring.js) and [`src/insights.js`](src/insights.js).

### Visual design and power tools

FitCheck is designed as a working product rather than a landing page. A dark navigation rail holds the workspace views, a sample student switcher and the guided demo. Listings sit in dense rows like a data table, each with a square score tile, a seven part score breakdown bar, normalized hourly pay and days to the deadline, and a KPI strip sums up the whole list. Figures use tabular numbers, controls are square with hairline borders, and Handshake AI's lime and aqua appear only as small accents. FitCheck keeps its own name, mark and layout and does not copy the Handshake interface. Every state is shown in words as well as colour, and all text meets WCAG AA contrast.

- **Command palette:** Ctrl+K (Cmd+K on a Mac) searches listings, sample students, views and actions.
- **Keyboard shortcuts:** J and K move through listings, S saves, C adds to the comparison, 1 to 7 switch detail tabs, / searches, G then D, T, C or P changes view, ? lists them all.
- **Export and print:** the comparison exports as a CSV file, and the readiness report and comparison print cleanly.

## 3. Implementation and testing

**Stack:** plain HTML, CSS and JavaScript modules with no framework, no build step and no runtime dependencies, served as static files from GitHub Pages. Real postings are fetched once per release and every morning by the deploy job, never from the student's browser. State lives in `localStorage` (`fitcheck:live:v1` for real postings, `fitcheck:v1` for demo listings), is validated on load, and version 1 saved lists migrate into the tracker.

```
index.html          Page structure, prototype notice, dialogs, guided demo
styles.css          Palette and responsive layout (desktop, tablet, mobile)
src/data.js         Six fictional students, 21 fictional demo listings, real or demo mode
src/live.js         Real postings, written by scripts/fetch-listings.mjs at deploy time
src/scoring.js      Pure scoring, caps, filtering and sorting
src/insights.js     Schedule grid, eligibility analysis, pay, questions, readiness, what if
src/store.js        localStorage load, save, repair and migration
src/detail.js       Detail panel tabs, built from the pure functions
src/app.js          Rendering, routing, compare, tracker, simulation and demo
tests/              Unit tests and Playwright browser tests
scripts/            Local static server, static checks, posting fetcher, media capture
```

**Run it locally:** `npm install`, then `npm start` and open http://localhost:4173/. Any static file server works for viewing.

**Verification:**

- `npm test` runs the unit tests for every check, both caps, the authorization gate, current job and travel conflicts, the schedule grid, eligibility grouping, pay normalization, question generation, readiness levels, comparison, the What if simulation, all six sample students, storage repair and version 1 migration. One test confirms that no listing is ever a Strong fit while a firm limit is in conflict, for every student.
- `npm run lint` confirms every referenced file and every ARIA or label target exists, and that the notice and attribution are present.
- `npm run test:e2e` drives the real interface in Chromium at desktop (1440 px), tablet (820 px) and mobile (Pixel 7) sizes: the complete student journey, each detail tab, the simulation with and without Apply, comparison limits, the tracker, sample students, the guided demo and its state restore, keyboard only use including tab arrow keys, accessible names, axe WCAG 2.1 AA scans of every screen and tab, persistence after reload, horizontal overflow, load time, rescoring speed and zero console errors or failed requests.
- `tests/live.spec.mjs` covers real posting mode: source and last verified lines, direct apply links, Not listed for every missing detail, stated sponsorship limits as confirmed conflicts, closed postings in the tracker, switching to demo listings and back, the guided demo round trip and an axe scan. Its `@real` check runs on the freshly fetched postings and on the live site, and confirms the apply links are not dead.
- GitHub Actions runs all of this on every push and pull request, fetches real postings, publishes `main` to GitHub Pages, then runs the browser suite again against the live URL. A daily schedule refreshes the postings the same way.

Accessibility work includes a skip link, landmark regions, labelled controls, the ARIA tabs pattern with arrow, Home and End keys, `aria-pressed` toggles, polite live regions for result counts and score updates, native dialogs with Escape and focus return, a non modal guided demo that Escape closes, visible focus rings and AA colour contrast.

## Architecture, data sources and refresh

```
Employers' public job boards            Handshake AI Fellowship public pages
(Greenhouse and Lever open APIs)        (program page and Help Center)
              \                              /
        scripts/fetch-listings.mjs  (runs in GitHub Actions only)
        reads the published dataset first, keeps only stated facts,
        merges duplicates, carries over boards that are down
                          |
                     src/live.js  (static file on GitHub Pages)
                          |
   Browser: src/data.js picks real postings or demo listings
            src/scoring.js and src/insights.js score each one by fixed rules
            src/app.js and src/detail.js render; state stays in localStorage
```

- **Data sources:** about 40 employers' own public Greenhouse and Lever job boards, filtered to open early career roles in the United States (at most 4 new roles per employer, 60 new in all), plus the Handshake AI Fellowship built only from Handshake's public pages. No Handshake data, signed in pages, private project information or personal student information is read or stored.
- **Only stated facts:** pay, degree, graduation window, sponsorship, work mode, weekly hours and weekday schedules are read from each posting's own wording, and graduation windows and schedules are quoted. Anything not stated is null and shows as Not listed. Nothing is guessed.
- **Refresh:** the deploy job fetches postings on every release of `main` and on a daily schedule (11:00 UTC, 6 AM Eastern, `.github/workflows/ci.yml`). It first downloads the dataset now on the live site. A board that cannot be reached keeps its last verified postings, marked as carried over with their own verified time. A posting counts as closed only when its own board was read and no longer lists it. Postings already on the site stay while they are open. The same role at several locations appears once with links to the others, and saved items follow the merge. A saved posting that closes stays named in the tracker under No longer posted. If the fetch fails outright, the deploy stops and the last published site stays live.
- **Attribution:** every real listing shows its source and last verified time and links straight to its own application page in a new tab.

## Known limitations

- Most postings do not state weekly hours, shift times or a deadline, so those read Not listed and count as half points. Pay is stated on roughly three in four postings.
- Wording is read with fixed patterns, not a language model, so an unusual phrasing can be missed. A missed fact shows as Not listed, never as a wrong conflict, and graduation windows and schedules are quoted so a student can check them.
- A board that is down keeps its last verified postings until it is back, which can show a posting that closed in the meantime. Those listings say so.
- GitHub pauses scheduled workflows in a repository with no activity for 60 days. A push or a manual run of the workflow turns the daily refresh back on.
- Students are fictional samples, and nothing is sent to employers. Applying happens on the employer's own site.

## Test evidence

- `npm test`: 54 unit tests for every check, both caps, the authorization gate, schedule and travel conflicts, readiness, comparison, What if, storage repair and missing deadlines.
- `npm run test:e2e`: 143 browser tests at desktop, tablet and phone sizes, covering both real posting mode (with a fixed sample dataset) and demo listings: preference editing that rescores at once, save, compare, dismiss and restore, the tracker and closed postings, carried over and merged postings, Apply links, keyboard use, axe WCAG 2.1 AA scans in light and dark themes, layout overflow and zero console errors.
- An `@real` check runs on the freshly fetched postings and again on production, confirming at least 12 real postings, an Apply link on each and no dead links among those checked.
- After every deploy, GitHub Actions runs the whole browser suite again against https://dacameragirl.github.io/Handshake-FitCheck/.
- Hand checks against original postings (Dec 30, 2026): Verkada (hourly pay, 40 hours a week, on site, weekday schedule), Pinterest (monthly pay, remote), Roblox (hourly pay, on site three days), Scale AI (graduation window Fall 2027 to Spring 2028) and Palantir (graduating in 2028, on site).

## 4. How AI was used

I used Claude (Anthropic) as an engineering partner. I wrote the product brief, the requirements and the acceptance criteria, and I reviewed the result. Claude drafted the fictional students and demo listings, the posting fetcher, the scoring rules, the interface code, the tests and these docs from that brief, ran the test suites and reported results. Every rule is readable code with explanations shown to the student, so a person can check the logic rather than trust a black box. No AI model runs inside the prototype: scores, questions and reports come from fixed rules, not from a model.

## Data sources and simulated behavior

See [`docs/DATA.md`](docs/DATA.md). In short: listings are real public postings read from employers' own Greenhouse and Lever job boards, plus the Handshake AI Fellowship from Handshake's public pages, and only what each posting states is used. Missing details show as Not listed. The six students are fictional, and 21 fictional demo listings power the guided demo and tests. No Handshake data, signed in pages or personal information is used, nothing is sent to a server, and applying happens on the employer's own site.

---

Created by **Angela Hudson Nelson**, Founder & Creator, DaCameraGirl Studios. Licensed under MIT.
