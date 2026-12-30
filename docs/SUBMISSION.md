# Challenge submission package

- **Challenge:** Build Your Take on a Handshake Feature
- **Project title:** Handshake FitCheck
- **Creator:** DaCameraGirl Studios (Angela Hudson Nelson, Founder & Creator)
- **Status:** prepared for Angela's approval. Not submitted.
- **Disclaimer:** Handshake FitCheck is an independent feature concept. It is not a Handshake product and is not affiliated with, endorsed by or integrated with Handshake.

## Links

- **Live production URL:** https://dacameragirl.github.io/Handshake-FitCheck/
- **GitHub repository:** https://github.com/DaCameraGirl/Handshake-FitCheck
- **Walkthrough recording (real postings, captioned, about one minute):** https://dacameragirl.github.io/Handshake-FitCheck/media/fitcheck-walkthrough.mp4. It shows a preference change rescoring every posting, the score explanation, eligibility, comparison, tracking and an Apply link opening the employer's own application page.
- **Guided demo recording (fictional demo listings, ten steps):** https://dacameragirl.github.io/Handshake-FitCheck/media/fitcheck-demo.mp4

## Screenshots of the main workflow

1. **Discover with real postings and a scored listing:** https://dacameragirl.github.io/Handshake-FitCheck/media/screenshot-real.png
2. **Compare real postings side by side:** https://dacameragirl.github.io/Handshake-FitCheck/media/screenshot-real-compare.png
3. **Track saved postings:** https://dacameragirl.github.io/Handshake-FitCheck/media/screenshot-real-tracker.png
4. **Insights across every listing:** https://dacameragirl.github.io/Handshake-FitCheck/media/screenshot-insights.png
5. **Schedule clash on the weekly grid (demo listing):** https://dacameragirl.github.io/Handshake-FitCheck/media/screenshot-desktop.png
6. **Dark theme, tablet and phone:** https://dacameragirl.github.io/Handshake-FitCheck/media/screenshot-dark.png, https://dacameragirl.github.io/Handshake-FitCheck/media/screenshot-tablet.png, https://dacameragirl.github.io/Handshake-FitCheck/media/screenshot-mobile.png

CI records every screenshot and both recordings fresh from the deployed build on each release.

## Real postings and fictional students

- **Real:** every listing in the default view is a real, currently open posting read from an employer's own public job board (Greenhouse and Lever open job board APIs), plus the Handshake AI Fellowship built only from Handshake's public program page and Help Center. Each one links straight to its own application page and shows its source and when it was last verified.
- **Fictional:** all six students are invented sample profiles. No real student data is collected. A set of 21 fictional demo listings, clearly labelled, powers the guided demo and the automated tests.

## Problem statement

Students spend hours reading postings only to find a deal breaker at the end: the wrong degree, a graduation window they miss, hours that clash with their classes or job, no visa sponsorship, or pay below what they can accept. Postings also leave key details out, and a missing detail is easy to mistake for a green light. Working, part time, graduate, doctoral and international students pay the highest price.

## The proposed Handshake feature

FitCheck adds a transparent compatibility check to every opportunity. Before applying, a student sees a fit score out of 100 built from seven weighted checks (degree and major, graduation date, location and work mode, pay, weekly hours, class schedule, career goals) and a work authorization gate, each explained in plain words and tied to what the posting actually says.

## Explainable compatibility scoring

- **Every point shown:** each check shows its weight, its points and the posting's own wording.
- **Hard limits apart from preferences:** a confirmed eligibility or authorization conflict caps the score at 35. A confirmed clash with weekly hours or class times caps it at 79, so it can never read as a Strong fit.
- **Missing is not a conflict:** a detail the employer left out counts as half points and reads Not listed. It is never treated as a confirmed conflict.
- **Two separate numbers:** the fit score measures how well the stated details match the student. Information completeness measures how much the employer stated. When a good score still has gaps, the overview says why and lists the questions to ask the recruiter, and the Questions tab drafts them.

## Real employer posting integration

Postings are read once per release and every morning at 6 AM Eastern by the deploy job, never from the student's browser. Only what a posting states is used: pay from its text or the employer's own pay range, degree, graduation years, sponsorship, work mode, weekly hours and weekday schedules from its wording. If a job board cannot be reached, its last verified postings stay with a note instead of looking closed. A posting is treated as closed only when its own board was read and no longer has it, and a saved posting that closes stays named in the tracker. The same role posted in several cities appears once, with links to the other locations.

## Student schedule and eligibility awareness

Each student sets class times, a current job, weekly hour limit, graduation date, degree, work authorization, pay minimum, work modes and goals. A weekly grid shows exactly where a stated shift clashes with a class or job, and the What if simulation shows how a change would move every score before anything is saved.

## Submission description (ready to paste)

Handshake FitCheck tells a student, before they apply, whether a real opportunity fits their life: degree, graduation date, class times, a current job, work authorization, pay and career goals. It scores real, currently open postings from employers' own public job boards, plus the Handshake AI Fellowship from Handshake's public pages, against six fictional sample students. Every listing gets a score out of 100 with seven weighted checks and a work authorization gate, and every point is explained. Confirmed eligibility conflicts cap the score at 35 and confirmed schedule or hour clashes cap it at 79, so they never read as a Strong fit. Details the employer left out read Not listed and become questions for the recruiter, never assumed conflicts, and information completeness is shown apart from the fit score. Students can compare postings, track them from Saved to Interview, test changes in a What if simulation, and open each employer's own application page. Postings refresh every morning, and a board that is briefly down keeps its last verified postings. FitCheck is an independent concept by DaCameraGirl Studios and is not affiliated with or endorsed by Handshake.
