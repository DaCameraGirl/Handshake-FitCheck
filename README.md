# Handshake FitCheck

**Prototype with made-up data.** Handshake FitCheck is an independent feature concept, created for the "Build Your Take on a Handshake Feature" challenge. It is not a Handshake product and is not affiliated with or endorsed by Handshake. Every student, employer, recruiter and listing in it is fictional.

- **Live prototype:** https://dacameragirl.github.io/Handshake-FitCheck/
- **Creator:** Angela Hudson Nelson, Founder & Creator, DaCameraGirl Studios

![FitCheck dashboard showing scored opportunities and a detail panel](docs/screenshot-desktop.png)

## 1. The student problem

Students lose hours reading long job descriptions only to find out at the end that the role needs a different degree, closes to their graduation year, clashes with their classes, pays less than they can accept, or wants more hours than they can give. Worse, many listings leave key details out, and it is easy to assume "not mentioned" means "not a problem". The cost is wasted applications, missed deadlines on roles that actually fit, and a lot of discouragement.

## 2. The proposed solution

FitCheck adds one focused step to job discovery: before a student applies, every opportunity shows a transparent **fit score** against the student's own preferences, with a plain explanation for each part of the score.

- **Seven checks per listing:** degree and major, graduation date, work mode and location, pay, weekly hours, class schedule, and career goals.
- **Eligibility conflicts are loud.** A degree, major or graduation conflict is marked "Eligibility conflict" and caps the score at 35, however good the rest looks.
- **Firm availability is respected.** Weekly hours and class times are firm limits, while location, pay and career goals are flexible preferences. A listing that can go past the student's hour limit or overlaps a class gets a prominent "Schedule conflict" warning and is capped at 79, so it is never labelled Strong fit.
- **Missing information is never treated as a match.** If the employer did not list pay, hours, schedule or requirements, the check reads "Not listed", earns half points, and the listing shows how much of the information the employer actually confirmed.
- **No promises.** Every detail view states that a fit score is a guide, not a guarantee of an interview, offer or employment.
- **Editable preferences** with a live preview, so students see scores and rankings change as they adjust degree, graduation month, work modes, home city, relocation, minimum pay, hour limit, class schedule, fields and opportunity types.
- **Discovery tools:** search, filters (type, work mode, minimum fit, hide eligibility conflicts, complete listings only), four sort orders, saved and dismissed lists with undo and restore, and a "Copy fit summary" action.

### How the score works

| Check | Points |
| --- | --- |
| Degree and major (eligibility) | 20 |
| Graduation date (eligibility) | 16 |
| Work mode and location | 14 |
| Pay | 16 |
| Weekly hours | 10 |
| Class schedule | 14 |
| Career goals | 10 |

Fits earns full points, partly fits and not listed earn half, and a conflict earns none. Every weight is even, so the points shown for each check always add up exactly to the score out of 100: 80+ Strong fit, 60 to 79 Good fit, 40 to 59 Partial fit, under 40 Low fit. Yearly salaries convert to hourly at 2,080 hours a year. A full time role that starts after the student graduates is not compared with their current class schedule. A degree, major or graduation conflict caps the score at 35. A firm availability conflict (hours above the limit, a range that can go past it, or any class overlap) caps it at 79, the top of Good fit. The logic is deterministic: the same preferences always produce the same scores. See [`src/scoring.js`](src/scoring.js).

## 3. Implementation and testing

**Stack:** plain HTML, CSS and JavaScript modules with no framework, no build step and no runtime dependencies, served as static files from GitHub Pages. State lives in `localStorage` under one key (`fitcheck:v1`) and is validated on load, so bad or old values cannot break the page.

```
index.html          Page structure, prototype notice, dialogs
styles.css          Responsive layout (desktop, tablet, mobile)
src/data.js         Fictional listings and the sample student
src/scoring.js      Pure scoring, filtering and sorting functions
src/store.js        localStorage load, save and repair
src/app.js          Rendering, routing and interactions
tests/              Unit tests and Playwright browser tests
scripts/            Local static server and static checks
```

**Run it locally:** `npm install`, then `npm start` and open http://localhost:4173/. No install is needed just to view it: any static file server works.

**Verification:**

- `npm test` runs 28 unit tests covering every check, the eligibility cap, the firm availability cap, unknown information, recalculation after profile changes, search, filters, all four sorts, storage round trips and repair of corrupted storage.
- `npm run lint` confirms every referenced file and every ARIA or label target exists, and that the notice and attribution are present.
- `npm run test:e2e` drives the real interface in Chromium at desktop (1440 px), tablet (820 px) and mobile (Pixel 7) sizes. It walks the complete student workflow (review, save, dismiss, undo, edit preferences, reload, restore), checks eligibility and missing information handling, search, filters and sorting, keyboard only use, accessible names, axe WCAG 2.1 AA scans, every link, horizontal overflow and zero console errors or failed requests.
- GitHub Actions runs all of this on every push and pull request, publishes `main` to GitHub Pages, then runs the browser suite again against the live URL.

Accessibility work includes a skip link, landmark regions, labelled controls, `aria-pressed` save buttons, polite live regions for result counts and score updates, native modal dialogs with Escape and focus return, visible focus rings and colour pairs that meet AA contrast.

## 4. How AI was used

I used Claude (Anthropic) as an engineering partner. I wrote the product brief, the requirements and the acceptance criteria, and I reviewed the result. Claude drafted the fictional dataset, the scoring rules, the interface code, the tests and these docs from that brief, ran the test suites and reported results. Every scoring rule is written as readable code with explanations shown to the student, so the logic can be checked by a person rather than trusted as a black box. No AI model runs inside the prototype: scores come from fixed rules, not from a model.

## Fictional data and simulated behavior

See [`docs/DATA.md`](docs/DATA.md). In short: all 15 listings, employers, recruiters and the sample student "Jordan Rivera" are invented. Cities are real place names used only for location matching. Nothing is sent to a server, there are no accounts and no real employer integrations, and applying is out of scope by design.

---

Created by **Angela Hudson Nelson**, Founder & Creator, DaCameraGirl Studios. Licensed under MIT.
