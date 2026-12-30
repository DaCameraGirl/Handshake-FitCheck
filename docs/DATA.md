# Data sources and simulated behavior

Handshake FitCheck scores **real public job postings** against **fictional sample students**. This page lists where every listing comes from, what is invented and what is simulated.

## Real postings

- **Where they come from:** employers' own public job boards, read through the open APIs that Greenhouse and Lever publish for job board use (about 40 employers, such as Scale AI, Roblox, Databricks, Figma, Pinterest, Robinhood and Palantir Technologies). `scripts/fetch-listings.mjs` reads them, keeps open early career roles in the United States (internships, co-ops, new grad and entry level), at most 4 per employer and 60 in all, and writes `src/live.js`.
- **Handshake AI Fellowship:** one listing built only from Handshake's public program page (joinhandshake.com/fellowship-program) and its public Help Center articles. Individual HAI projects are offered inside the signed in fellows' portal, so they are never listed. The fetch step keeps the listing only while the program page still states the same facts, so a change on Handshake's side drops it until it is checked again.
- **Only stated facts:** each field is what the posting states. Pay comes from the posting text or the employer's own Greenhouse pay range. Degree, graduation years, sponsorship, work mode and weekly hours are read from the posting's wording, and graduation windows keep the posting's own words, shown as "The posting says ...". Anything a posting does not state is null and shows as **Not listed**. Nothing is guessed: no deadline, schedule, recruiter, travel time or start date is invented. Monthly pay and "up to" rates are shown as stated and not converted, because converting them would need an hours guess.
- **Source and verification:** every real listing names its source and the time it was last verified, and links straight to its own application page on the employer's site, opening in a new tab.
- **Freshness:** the deploy job fetches postings on every release of `main` and on a daily schedule (6 AM Eastern). A posting the employer closes is gone from the next refresh. If a student had tracked it, the Tracker keeps its title under **No longer posted** until they remove it, and it leaves comparisons and dismissed lists.
- **Not used:** no Handshake data, no private or signed in pages, no scraping around access limits, and no personal information about anyone.

## Fictional content

- **Students:** six invented sample students. Jordan Rivera (Bachelor's in Computer Science) is the default. Amara Chen (part time master's in Data Science), Mateo Alvarez (PhD candidate in Mechanical Engineering), Lin Zhao (Statistics senior who will need visa sponsorship), Sam Okoro (part time associate's in Information Technology) and Riley Thompson (Information Systems senior with a current job) cover other situations. Users can rename the profile, and the field is labelled as a fictional display name.
- **Demo listings:** 21 invented listings (for example Lumen Ridge Analytics, Brightpine Software, Cobalt Harbor Software) with invented recruiters. They exercise every scoring case, including class, job and travel clashes, and stay fixed so the guided demo, the screenshots and the tests never change. **Show demo listings** in the side rail, or `?data=demo` in the address, switches to them, and the guided demo runs on them and then returns to real postings.
- **Work authorization:** the student's own answer is a simple choice. FitCheck compares it only with what the posting says and tells the student to confirm their situation. It gives no immigration advice.

## Simulated behavior

- **Scoring, questions, readiness and comparisons** are fixed rule logic in `src/scoring.js` and `src/insights.js`. No AI model, network call or randomness is involved when a student uses the page.
- **What if** changes stay in memory until the student selects Apply.
- **Tracker stages, comparison picks, dismissals and preferences** are stored only in the browser's `localStorage`, under `fitcheck:live:v1` for real postings and `fitcheck:v1` for demo listings, so the two never mix. Clearing site data resets everything.
- **Copy actions** only place text on the clipboard. Nothing is sent to a recruiter, and applying happens on the employer's own site.
- **No accounts and no messaging.** The prototype never contacts employers or real student records and collects no personal data.
