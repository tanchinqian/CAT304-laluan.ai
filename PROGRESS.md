# Project progress

## Relational tables that match the ERD (needs team agreement before merging)

Tan Chin Qian / `claude/wizardly-darwin-fe28lc`. **Shared schema change.** Student
data moves from the single JSONB column `student_state.state` into the 25 tables of
the report ERD. No API shape, dependency, catalogue ID or frontend file changes.

- `database/init.sql`: the tables, keys and checks. `docker-compose.yml`: career
  profile tables are created first because `student` refers to them.
- `services/api/src/workspace-tables.js`: splits a workspace into rows and rebuilds it.
- `services/api/src/database-setup.js`: at start, creates tables, copies the JSON
  catalogue into them, and moves older `student_state` records once.
- `services/api/src/store.js`: same `read`/`update` interface, revision check, row
  lock and rollback, now over the tables.
- `scripts/verify-learning-live.cjs`: reads and cleans up through the new tables.

Compatibility: old records are copied and checked; `student_state` stays as a backup.
An older branch on the same database still reads `student_state`, so work saved on one
version does not appear on the other. File storage without `DATABASE_URL` is unchanged.
`analysis_history` was never used and is no longer created; existing copies are not dropped.

Checks: `npm test` 84 passed, 2 skipped; `npm run build:web` passed; the new
PostgreSQL tests in `database-tables.test.js` passed on a disposable PostgreSQL 16
(copying old data, every field, stale and simultaneous saves, rollback, separate
students). The 12 existing suites that use storage were also run against PostgreSQL;
one fixture needed a complete analysis because the table rejects a partial one.
`verify-current-planning.cjs` passed 20/20 at `1365px` on PostgreSQL and 20/20 at
`390px` on file storage. NLP was mocked; Firebase and Gemini were not used, and
`verify-learning-live.cjs` and Docker Compose were not run. Node 22.24.0 was used,
not the pinned version.

Remaining: teammates test with a copy of their own data, then agree before merging.
`docs/COLLABORATION.md` lists catalogue tables as outside the minimum demo, so that
scope line needs the integration owner's decision. CI
does not run the PostgreSQL tests because it has no `TEST_DATABASE_URL`.

Effect on teammates: read or change student data through `store.js`, not `student_state`.
A new lasting workspace field needs a column in `init.sql` and a line in
`workspace-tables.js`; until then it is kept in `student.extra_details`.

## Current-semester USM recommendations

Tan Chin Qian / `claude/wizardly-darwin-fe28lc`, after merging `main`. Extends
Elson's current-year filter in `services/api/src/domain.js`: new USM
recommendations must match the profile's current year **and semester**.
`currentYearOnly` is renamed `currentTermOnly`. Electives borrowed from another
programme use that programme's suggested term, not only the course code. In
`App.tsx`, unsaved ticks that a new semester no longer offers are dropped, because
they blocked saving, and an empty **USM courses** view names the year and semester.
Saved plan entries, external resources, scores and the schema are unchanged.

Checks: `npm test` 83 passed, 1 skipped; `npm run build:web` passed;
`scripts/verify-current-planning.cjs` 20/20 at `1365px` and `390px` (40/40, mocked
NLP, file storage). An offline run with the real spaCy and MiniLM matches covered
3 programmes, 8 semesters, 30 careers and varied course results (21,660 cases) with
no wrong, missing or repeated USM course. Firebase, PostgreSQL and Gemini were not
used. Node 22.24.0 was used, not the pinned version.

Remaining: no electives are suggested in Years 1 and 2 or Year 4 Semester 2, so
only external resources appear there. USM electives match 17 of 30 careers for
Software Engineering, 9 for Intelligent Computing and 6 for Computing
Infrastructure; general software careers have none. CNS344 Routing and Switching
matches no skill (best score 0.44 against the 0.55 threshold).

Effect on teammates: Elson's module now also filters by semester.

## Career Readiness Score label

Tan Chin Qian / `claude/wizardly-darwin-fe28lc`. UI-only change in
`apps/web/src/App.tsx` and `apps/web/src/styles.css`: the score percentage on
Overview & progress and in the Skill-Gap Analysis **Coverage summary** is now
labelled **Career Readiness Score**, matching the report. The calculation, saved
data, API and the "not tested ability" note are unchanged. Report screenshots of
these two panels were taken before the label was added.

Checks: `npm test` 80 passed, 1 skipped; `npm run build:web` passed;
`scripts/verify-current-planning.cjs` 18/18 at `1365px` and `390px` (36/36, mocked
NLP, file storage). The label was also viewed at both widths, with and without a
score. NLP tests were not rerun. Firebase, PostgreSQL and Gemini were not used.
Node 22.24.0 was used, not the pinned version.

## Saved course CI check

Elson / elson2. Browser checks verify both in-progress statuses and use a
Year 2 timetable fixture while checking Year 4 is hidden. All 38 Chromium
checks passed locally (1365 and 390 px, disposable API, stub NLP, no live services).

## Current-year recommendations and academic status

Elson / elson2. New USM recommendations use programme year, falling back to
course code. Saving selections registers ungraded courses in progress without
changing coverage. Existing plan entries remain accessible. No schema change.
API tests: 80 passed, 1 skipped, including reload, grade and career switching.
Disposable fixtures only; no live Firebase, PostgreSQL, NLP or Gemini check.

## Course result shortcut and saved coursework

Elson / elson2. App.tsx shows saved ungraded course selections as in progress
and focuses their grade selector from Learning Plan. Existing records win;
no separate result or readiness change on selection. App and CompletedCoursesModal
format external hours to two decimals. Build passed. verify-current-planning.cjs
result shortcut passed at 1365 and 390 with seeded selections and keyboard input.
Disposable API, stub NLP, no Firebase, PostgreSQL or Gemini. Live save not tested.

## Skill-Gap Analysis threshold label fix

Tan Chin Qian / `claude/wizardly-darwin-fe28lc`. UI-only fix in
`apps/web/src/App.tsx`: when a skill was matched by phrase, the evidence panel
showed **Meets threshold** even if the semantic similarity was below the
threshold (for example 51.9% against 55%). The label now compares the semantic
score with the threshold for phrase matches. Skill coverage, scores, matching
rules and the API are unchanged.

Checks: `npm test` 80 passed, 1 skipped; `npm run build:web` passed; NLP catalogue
tests 4 passed; `scripts/verify-current-planning.cjs` 18/18 at `1365px` and `390px`
(36/36, mocked NLP). Checked at `1365px` with the real spaCy and MiniLM service and
file storage: CKC112 shows 51.9% and **Below threshold**. The real-NLP check at
`390px` did not finish. Firebase, PostgreSQL and Gemini were not used. Node
22.24.0 was used, not the pinned version.

## Recommendations External courses filter, panel sketches, CLO styling, and evidence layout fix

Person D (Hz) / `codex/hz-pr19-updates` merged into `claude/compact-coursework`.
Frontend-only UI updates across `apps/web/src/App.tsx`, `apps/web/src/LearningHistory.tsx`,
`apps/web/src/StudyPlanner.tsx`, `apps/web/src/TimetableCourseChecklist.tsx`, and
`apps/web/src/styles.css` (no API, schema, catalogue, or backend logic changes):

- Added an **External courses** category tab with live count (`x.kind === "external"`)
  to Recommendations between **USM courses** and **Selected**.
- Added background sketches from `BackgroundSketches.tsx` across remaining workspace
  panels (distinct header sketch per tab, Overview Next step & History, Academic Profile
  Degree & goal, Completed coursework, and Current year checklist, Skill-Gap Analysis
  cards & Course evidence, Recommendations empty states, Coverage preview & list panel,
  and Learning Plan StudyPlanner). Updated `.sketch-host` and added `.sketch-host--clip` /
  `.bg-sketch-clip` using `isolation: isolate` and `z-index: -1` so dropdowns and
  timetable popovers never clip or get trapped under sibling cards.
- Standardised **Course learning outcomes** in Learning Plan → USM courses and electives
  to use `.outcome-list` and `CLO N` tags matching Skill-Gap Analysis and Recommendations,
  and removed a duplicate `.course-outcomes` CSS block.
- Fixed Skill-Gap Analysis **View evidence** layout stretching by switching
  `.skill-board-list` to `align-items: start` + `grid-auto-flow: dense`, spanning open
  evidence cards full width with a 2-column `.skill-evidence-list` grid on desktop, and
  aligning `.analysis-rail` to `start` while skill evidence is open.

Checks: `npm test` 80 passed, 1 skipped; `npm run build:web` passed; NLP catalogue tests
4 passed; `BROWSER_CHANNEL=chrome node scripts/verify-current-planning.cjs` 18/18 passed
at `1365px` and `390px` (36/36 total, 0 overflow; mocked NLP). Live Firebase, PostgreSQL,
and Gemini were not used.

## Coursework grade badge cleanup

Current requester (Lau) / `claude/compact-coursework`. UI-only update in
`apps/web/src/App.tsx` and `apps/web/src/styles.css`: removed the `"Unconfirmed"`
and `"Unconfirmed result"` text badges for grades `C-`, `D+`, `D`, and `D-` while
retaining the light yellow grade pill styling (`--warning-bg` / `--warning-border`
/ `--warning-ink`), ensured only grade `F` displays a red `"Retake required"`
badge (compulsory courses keep `Core · Retake required` / `Specialisation ·
Retake required`, elective `F` displays `Retake required`), and preserved
`"In progress"` and `"Not recorded"` statuses. Credit calculations, prerequisite
eligibility, recommendation logic, and backend grading rules are unchanged.
Extended `scripts/verify-current-planning.cjs` (`checkChecklistTerms`) to assert
`C-`, `D+`, `D`, and `D-` show no `"Unconfirmed"` or `"Retake required"` badges
in both edit and read-only views.

Verified on Node `22.12.0` (pinned `24.23.0` not installed on this host):
- `npm.cmd run build:web`: **passed** (`tsc --noEmit && vite build`, 0 errors).
- `npm.cmd test`: **79 passed, 1 skipped, 1 failed** (including
  `academic-grades.test.js` passing; 1 optional HTTP skip; `plan-preview.test.js`
  requires Node 24's default type-stripping).
- `BROWSER_CHANNEL=chrome node scripts/verify-current-planning.cjs`: **36/36
  passed** across `1365px` and `390px` (0 page errors, 0 horizontal overflow)
  using mocked NLP and disposable `.local-data` files without live Firebase,
  PostgreSQL, or Gemini.
- `git diff --check`: **passed**.

## Timetable holds only the current semester

Tan Chin Qian / `claude/compact-coursework`. A workspace keeps one timetable. Saving a
new semester in Academic Profile warns first, then starts it empty. Reset timetable
clears everything, as in PR 18. This replaces the per-semester behaviour in the entry
below. The Semester box is now a menu that changes only the academic year; the profile
sets the term. `PUT /api/timetable` stores every row under the top-level semester
(see `docs/CONTRACTS.md`). Classes left from another semester by earlier versions of
this branch are not shown, and the next timetable save removes them.

Checks: `npm test` 80 passed, 1 skipped; web build passed; catalogue tests 4 passed;
`verify-current-planning.cjs` 18/18 at 2000px, 1365px and 390px (mocked NLP).
Firebase, PostgreSQL and Gemini were not used.

## PR 18 merged into the redesign branch

Tan Chin Qian / `claude/compact-coursework`. Brings in the eight later commits of
`codex/macos-selection-ci` (up to `250ecfa`). Nine files conflicted. The redesigned
pages and semester-aware checks were kept; PR 18's shared timetable and course rules,
grade menu, lookups, identity reset, save lock and Reset timetable were applied to them.

- **Different from PR 18:** Reset timetable clears only the semester on screen,
  because this branch keeps classes for several semesters. PR 18 clears all of them.
- The same lock covers the Learning Plan study planner while a reset is saving.
- Effect on teammates: `services/api/src/course-selection.js` is now
  `shared/course-selection.mjs`; use `shared/timetable.mjs` for overlap checks.

Checks: `npm test` 80 passed, 1 skipped; web build passed; catalogue tests 4 passed;
`verify-current-planning.cjs` 18/18 at 2000px, 1365px and 390px (mocked NLP). Its
reset check was adapted to the redesigned pages. Page images before and after the
merge match, except the added Reset button on Academic Profile. Firebase, PostgreSQL
and Gemini were not used.

## Learning Plan: equal columns in Learning activities

Tan Chin Qian / `claude/compact-coursework`. USM courses, External learning and
Completed now have the same width, height and header layout on wide screens (from
1600px). Long lists and selected course details scroll inside their own card, and
empty messages fill their card. Laptops keep two columns that end level; phones
stack. Styles and markup only; no API or storage change. Checks: `npm test` 76
passed, 1 skipped; web build passed; catalogue tests 4 passed;
`verify-current-planning.cjs` 16/16 at 2000px, 1365px and 390px (mocked NLP), now
comparing the columns. Firebase, PostgreSQL and Gemini were not used.

## Learning Plan: status badge removed from course cards

Tan Chin Qian / `claude/compact-coursework`. Cards under Learning activities no
longer show the Pending / In Progress badge, which repeated the status menu. The
menu was removed in f5e47b7 and is restored here because D003 needs In Progress. No
API or storage change. Checks: `npm test` 76 passed, 1 skipped; web build passed;
catalogue tests 4 passed; `verify-current-planning.cjs` 16/16 at 2000px, 1365px and
390px (mocked NLP). Firebase, PostgreSQL and Gemini were not used.

## Learning Plan: Completed column, and the class editor opens beside the class

Tan Chin Qian / `claude/compact-coursework`. The bottom "Completed activities"
section with quick practice is gone. Learning activities now has a Completed column
beside External learning: progress, completion date and the career skills each
course adds. Untick a course to undo completion; Open course, Remove (asks first)
and, for USM courses, Change result are also there. It replaces the Show filter.
Clicking a class in either timetable opens the editor beside it, within the screen.
Effects on teammates: the quiz API, `quizzes.json` and saved attempts are unchanged,
but no page uses them now. `scripts/quiz-drafts.cjs` (entry below) and its tests were
removed because nothing would show the questions; they remain in commit a714757.
Checks: `npm test` 76 passed, 1 skipped; web build passed; catalogue tests 4 passed;
`verify-current-planning.cjs` 16/16 at 2000px, 1365px and 390px (mocked NLP),
covering untick, failed save, complete again, remove and editor placement.
Firebase, PostgreSQL and Gemini were not used. Remaining: agree with the team
whether to retire the unused quiz API.

## Gemini drafts practice questions, a person approves them

Tan Chin Qian / `claude/compact-coursework`. New `scripts/quiz-drafts.cjs`: `draft`
asks Gemini for one question per external course (ten demo courses by default) and
`review` lets a named person approve or reject each one. Only approved questions
reach `quizzes.json`. The "No reviewed practice questions yet." text is hidden for
courses without a question. The existing rule that unreviewed questions stay
unavailable is unchanged; records gain an optional `draftedBy` field. No API,
schema or dependency change. Steps are in `data/external/README.md`.
Checks: `npm test` 82 passed (6 new), 1 skipped; web build passed; catalogue tests 4
passed; `verify-current-planning.cjs` 15/15 at 1365px and 390px (mocked NLP). Both
commands were run in a separate copy with a stand-in for Gemini. Live Gemini,
Firebase and PostgreSQL were not used.
Remaining: run `draft` with a real key, review the questions, commit `quizzes.json`.

## Recommendations: Reset selection clears every choice

Tan Chin Qian / `claude/compact-coursework`. Reset selection used to undo only
unsaved ticks. It now clears saved and unsaved choices, offers Undo, and changes
nothing in the Learning Plan until Save selected activities. Completed and
in-progress activities are kept. Only `App.tsx` and one browser script changed; no
API, contract or storage changes. Checks: `npm test` 76 passed, 1 skipped; web
build passed; `verify-current-planning.cjs` 15/15 at 1365px and 390px, now covering
reset, undo and in-progress activities (mocked NLP). Firebase, PostgreSQL and
Gemini were not used.

## Overview history: course cards with filters

Tan Chin Qian / `claude/compact-coursework`. The completed-course table in History
is now cards grouped by year, with external courses in their own group. Students
can filter by group and, after an analysis, by courses that count towards the
current career; those cards are green and name the matched skills. Before an
analysis one link replaces the message repeated on every row. Changed
`LearningHistory.tsx`, `App.tsx`, `styles.css` and one browser script; no API,
contract or storage changes. Checks: `npm test` 76 passed, 1 skipped; web build
passed; catalogue tests 4 passed; `verify-current-planning.cjs` 15/15 at 1365px
and 390px, now covering the filters (mocked NLP). Also viewed with the real NLP
service. Firebase, PostgreSQL and Gemini were not used.

## Skill-Gap Analysis: tabs first, one course evidence panel

Tan Chin Qian / `claude/compact-coursework`. The All / Missing / Covered tabs now
sit directly under the page header, as on Recommendations. "Review saved course
outcomes" and "Course matching details" are one collapsed "Course evidence" panel
below the skill list, with one course picker and two views (Learning outcomes,
Skill matching). Career name, completed-course count, last update and Edit profile
moved from the old top strip into Coverage summary. Only `App.tsx`, `styles.css`
and two browser scripts changed; no API, contract or storage changes.
Checks: `npm test` 76 passed, 1 skipped; web build passed; catalogue tests 4
passed; `verify-current-planning.cjs` 15/15 at 1365px and at 390px (mocked NLP,
disposable files). The tab was also run with the real NLP service, including
keyboard use. Firebase, PostgreSQL and Gemini were not used.
`validate-outcomes.cjs` had its selectors updated but was not run.

## Learning Plan semester context and refresh errors

Current requester / `claude/compact-coursework`. Fix the Learning Plan
schedule view to follow the profile's active semester while preserving each
saved session's semester, and give safe, actionable plan-generation failure
reasons. Compatibility proposal: `PUT /api/timetable` already receives and
stores optional per-session semester values, but validation currently replaces
them with the top-level semester. Preserve supplied row semesters, use the
top-level value for legacy rows, and permit overlapping times across different
semesters. Existing payloads stay valid. This lets the planner show/save its
profile term without retagging existing classes. The current requester owns
integration. Verify semester filtering, schedule saves and error messages with
disposable tests. Implemented session filtering and term-preserving saves;
same-time sessions in different semesters are allowed. Gemini refresh failures
now report specific safe causes (configuration, quota/access, model, timeout,
network, malformed output or known validation issue) and explicitly retain the
previous plan. Checks: `npm.cmd test` passed (72 passed, 1 skipped); `npm.cmd
run build:web` passed; NLP catalogue unit tests passed (4). The browser fixture
could not launch because Playwright Chromium was absent; installing it was
blocked by unavailable DNS/network access to `cdn.playwright.dev`. Browser
verification remains outstanding. Firebase, PostgreSQL and Gemini were not
connected; API/browser use local fixtures and mocked NLP.

## Academic Profile two-column layout restored

Tan Chin Qian / `claude/compact-coursework` (from `codex/macos-selection-ci`
at `02d77cc`). Restore the earlier layout: Degree & goal on the left, completed
coursework on the right, semesters stacked. Only `App.tsx` and `styles.css`
changed; no API or storage changes. Node 22.24.0 (project pins 24.23.0):
69 tests passed, one skipped; web build and browser planning checks at 1365px
and 390px passed with mocked NLP and disposable files. Live Firebase,
PostgreSQL and Gemini were not used.

The Unconfirmed results box now appears only when its count is above zero.
The saved course outcomes panel now lists the current analysis's automatic
career-skill matches in place of the always-empty stored mappings. Its Prerequisites box is hidden
for courses whose prerequisites are not transcribed. The Recommendations Timetable
filter now appears only when at least one recommended course has class times to
compare; the current catalogue has none. The same rule now hides "Timetable not
checked" notes, the Recommendation checks panel and the Overview check list.
Clashes between the student's own classes and study blocks are still shown.

Recommendations now keep at most two external options per missing skill, chosen
by free access, NLP match score, number of missing skills covered and provider
variety. Saved choices stay and count towards the two; university courses are not
limited. A response-shape change for teammates: `recommendations` lists fewer
external items.

Large monitors scale the whole app: 1.15 from 1800x850 and 1.35 from 2400x1200.
An earlier attempt stretched the last card instead and was removed because pages
looked empty. Timetable drag selection, the session editor position and the quiz
retry height account for the scale. Checked at 1365, 1920 and 2560px wide.
All scrollbars share one slim inset style without arrow buttons; Firefox keeps the
standard properties.
The Recommendations filter bar (search, Skill gap, Timetable) was removed; tabs and
the coverage skill pills do the filtering. `scripts/validate-browser.cjs` still
expects the old search box.
Learning Plan course lists now scroll inside their cards; two explanatory notes and
the two track source badges were removed.

The "Roadmap & study capacity" panel is replaced by "Plan your study week", which
shares the semester timetable's grid, editor and saved sessions (no schema change).
The grid now has Saturday and Sunday. Saved `planning.blocks`, weeks and other
credits are kept but no longer editable or shown, so the server roadmap allocation
is unused by the UI. `scripts/verify-learning-planning.cjs` still drives the old panel.

The planner's total-hours input was removed and its course list follows the week's
height. Gemini is now told only about eligible saved choices, and failed plan
attempts log a reason. Saved choices that Gemini omits
are now appended to its plan (seen live by the user as repeated "omitted a selected
eligible activity" failures). The fix is tested with a mocked response only.

The Learning Plan status panel (status badge, model and date, activity counts,
"Preview without AI") is removed. An out-of-date warning and "Add learning" remain.
`verify-learning-planning.cjs` and `validate-browser.cjs` still look for the old panel.

Overview & progress was redesigned (Tan Chin Qian, for the dashboard module owned by
Chong Han Zheng): "Getting started" and the four counts stay, followed by score and
chart, one Next step and a History card with completed courses and career goals.
Switching career now asks first, stores the old plan and restores it on return.
New optional workspace fields `careerHistory` and `learningHistory` are described in
CONTRACTS.md; older workspaces need no migration. The weekly goal, Continue learning
and timetable cards were removed from this page (`/api/goal` still works). Timetable
checks stay hidden by team decision, so the report's D001, D004 and TC-D004 need
updating. NLP is mocked in browser checks; PostgreSQL, Firebase and Gemini not run.

## Audit of all five tabs

Tan Chin Qian / `claude/compact-coursework`. Walked the running app (real NLP, local
files) as a student who stops halfway and changes things. Fixed: ticks from the old
career blocking the next save; a new grade deleting the saved plan (now kept and marked
out of date, as CONTRACTS.md states); finding a career discarding other profile edits;
unsaved ticks labelled "Added to plan"; coursework stuck on Year 1 outside Edit; counts,
semester labels, next steps and buttons that disagreed between tabs; "Reload saved
workspace" offered for messages that did not need it.

**Contract change agreed by Tan Chin Qian:** saving a new study semester now moves the
timetable to it, and Year 2 Semester 2 to Year 3 Semester 1 starts the next academic year.
Classes keep the semester they were saved for; CONTRACTS.md is updated. No migration.
Affects anyone reading the top-level `semester`. PostgreSQL, Firebase and Gemini not run.

## Reset timetable

Current requester (Lau) / `codex/macos-selection-ci`. Completed: added a
secondary destructive "Reset timetable" button beside "Save timetable" in the
Semester timetable section (`apps/web/src/App.tsx`,
`apps/web/src/ConfirmDialog.tsx`, `apps/web/src/TimetableGrid.tsx`,
`apps/web/src/TimetableCoursePicker.tsx`, `apps/web/src/styles.css`), reusing
the existing `PUT /api/timetable` endpoint with `{ semester: state.semester,
timetable: [] }` and existing revision/auth/persistence checks. Clicking Reset
opens the accessible confirmation dialog ("Reset timetable?", default focus on
Cancel, Escape closes without changes, destructive red confirm button). Button
is disabled when both saved and draft timetables are empty or while a mutation
is in flight. While a timetable reset is pending, timetable editing controls
(Add class, Edit/Remove class, Session editor inputs/buttons/course picker,
grid selection/editing, Semester input, Save timetable, and repeated Reset
triggers) are disabled and guarded so concurrent edits cannot be overwritten,
while unrelated app functionality remains unblocked. Mutation locking uses an
identity-epoch-scoped request token (`activeAction` with `epoch` and `token`);
both Firebase `onAuthStateChanged` and dev-session `storage` identity changes
call the same `resetIdentityState()` helper to invalidate the mutation lock,
dismiss pending confirmation dialogs, clear `timetableResetting`, close and
reset the session editor, clear pending class inputs/colour/drafts, and reset
grid selection/drag state before loading the next workspace. `TimetableGrid`
preserves the active grid selection across opening the reset dialog, Escape,
Cancel, and failed resets, clearing selection/drag/error state only after a
successful reset response. Added unit/HTTP regression tests in
`services/api/test/timetable.test.js` and browser regression coverage
(`checkTimetableReset`, including cross-account pending-editor isolation) in
`scripts/verify-current-planning.cjs`, which now explicitly disables
`VITE_FIREBASE_*` in its process env and Vite `define` overrides so the
disposable fixture stays independent of a developer's local `.env`. No new API
endpoints, database schema changes, shared-contract changes, `.env` edits, or
dependencies.

Verified after resolving merge conflicts on `c3c2c57` using Node `22.12.0`
(only Node `22.12.0` is installed in this machine's PATH; pinned
`.node-version` `24.23.0` was not available on this host):
- `npm.cmd run build:web`: **passed** (`tsc --noEmit && vite build`, 0 errors).
- `npm.cmd test`: **72 passed, 1 skipped, 1 failed** (all 5 combined tests in
  `services/api/test/timetable.test.js` passed; 1 optional HTTP integration
  test skipped with `API_TEST_URL` unset; `services/api/test/plan-preview.test.js`
  failed only because Node 22.12.0 does not enable TypeScript type-stripping by
  default, and passed 1/1 separately with `node --experimental-strip-types
  --test services/api/test/plan-preview.test.js`).
- `.\.venv\Scripts\python.exe -m unittest discover -s services/nlp -p test_catalogue.py`:
  **4 passed, 0 failed**.
- `BROWSER_CHANNEL=chrome node scripts/verify-current-planning.cjs`: **30/30
  passed** across `1365px` and `390px` with the developer `.env` present
  untouched (including `timetable colours, conflicts and saved classes`,
  `timetable reset confirmation, locking and identity safety` with
  cross-account pending-editor isolation, all existing planning/timetable
  checks, zero page errors, and zero horizontal overflow) using mocked NLP and
  disposable `.local-data` files. No live Firebase, Firebase Emulator,
  PostgreSQL, or Gemini services were exercised.
- `git diff --check` & `git diff --cached --check`: **passed**.

Remaining limitations / teammate effects: real Firebase `onAuthStateChanged`
was not exercised live (both auth paths share `resetIdentityState()`, tested
via the disposable dev-session fixture); re-run `npm.cmd test` on Node
`24.23.0` and verify against live Firebase, PostgreSQL, NLP, and Gemini during
final demo integration; coordinate `App.tsx`, `TimetableGrid.tsx`,
`ConfirmDialog.tsx`, `styles.css`, and `scripts/verify-current-planning.cjs`
when merging.

## PR 18 integration of timetable and course refactors

Lau / `codex/pr18-integrate`. Integrated a270f14 with 02d77cc.
Kept Elson's recommendation detail panel with the shared RetakeBadge,
the deduplicated timetable colours, activity list and footer, and one
skill tree detail rule at Elson's position. No changes to stored student data.
Node 24.23.0 passed 71 tests (one HTTP skip), web build passed, and four
Python catalogue tests passed. Initial Chrome navigation timed out during
startup. With a longer timeout and remote fonts disabled, all 14 flows
passed at both 1365 and 390 px. Verified Add to plan and Selected stay
in sync with the checkbox via keyboard and pointer at both widths.
Disposable file storage and mocked NLP, no live Firebase, PostgreSQL or Gemini. No API or data contract changes.

## Local integration of Elson's PR #18

Lau / `remove-redundant`. Integrated 7c03fe0 into c05457b locally. Retained
both histories and one external search rule with 6px gap and 14px/18px
margins. Removed a trailing blank line in CompletedCoursesModal.tsx.
Chrome verified computed spacing at 1365 and 390 px using a pending external
course after the completed-only fixture hid search. Completed course modal,
keyboard use, timetable edits, semester save and page layout checks passed
at both widths. Disposable file storage and mocked NLP, without live Firebase,
PostgreSQL or Gemini. Node 24.23.0 passed 71 tests with one HTTP integration
skip. Web build and four Python catalogue tests passed. No remote merge.

## Timetable utility cleanup

Lau / `remove-redundant`. The grid, checklist and editor use shared
timetable keys. Web and API callers use shared/timetable.mjs for overlap
checks and retain their own semester filters. Missing days do not match.
No storage, style or API changes. Added tests for equivalent names, adjacent
slots, clashes, colour persistence and class editing/deletion.

Chrome at 1365 and 390 px ran four isolated flows before and after 4457584
was refactored. All eight final snapshots matched, including the checklist
after waiting for profile save confirmation to avoid a premature read.
Both grid screenshots matched exactly. Conflict screenshots had 23 and 39
different pixels respectively. Keyboard checks passed. Used disposable files,
mocked NLP and no live Firebase, PostgreSQL or Gemini. Node 24.23.0 passed
71 tests with one HTTP integration skip. Web build and four Python catalogue
tests passed.

## Grade selection UI reuse

Lau / `remove-redundant`. App.tsx uses GradeSelect and RetakeBadge from
LearningPlanning.tsx. No grade rule, API, schema or stylesheet changes.
Extended verify-current-planning.cjs to re-grade failed core and specialisation
courses and wait for profile confirmation before reading elective results.

Compared with 3aac241 in Chrome at 1365 and 390 px. Five flows per width,
including keyboard actions, matched all ten final saved snapshots and both
grade control snapshots. Three screenshots matched exactly. The desktop
retake view differed by up to three channel levels in 18 pixels. First
post-change navigation timed out, then passed with a longer local timeout.
Both initial elective captures preceded the profile write. Both matched
after waiting for confirmation. Node 24.23.0 passed 69 tests with one HTTP
skip. Web build and four Python catalogue tests passed. Disposable file
storage and mocked NLP only. No live Firebase, PostgreSQL or Gemini.

## Semester and course lookups

Lau / `remove-redundant`. App.tsx now indexes catalogue items, study
terms, requirements and results and groups the selected year by term once.
The checklist uses the programme's terms. Coursework retains cross-programme
fallbacks. API item and recommendation lookups reuse maps. Elective membership
checks can stop at the first match. No schema or shared contract changes.

Against 0ca8c1a, 171 course/programme comparisons and 1,368 term checks
matched. Seven Chrome flows ran before and after at 1365 and 390 px, including
keyboard use, semester switching, all 24 programme terms, grades, retakes
and recommendations. All 14 saved snapshots matched byte for byte. Y3S1
screenshots had unchanged dimensions with three desktop and two narrow pixels
differing by at most two channel levels. Disposable files and mocked NLP,
no live Firebase, PostgreSQL or Gemini. Node 24.23.0 passed 69 tests with
one HTTP integration skip. Web build and four Python catalogue tests passed.

## Course classification cleanup

Lau / `remove-redundant`. Moved course selection into shared/course-selection.mjs
for the web app, API and catalogue audit. Use the new import path in future
scripts. Reused compulsory/retake IDs and kept current IDs as an array.
No API, catalogue or storage changes. Compared with 0bbc5cf across 171
programme/course pairs. All classification and history decisions matched.

Before and after, Chrome passed five flows at 1365 and 390 px covering 24
programme terms, keyboard use, retakes, elective and demo records, grade
validation and recommendation prerequisites. All ten saved profile, academic
record and activity snapshots matched byte for byte. Y3S1 screenshots had
identical dimensions with three desktop and two narrow pixels differing by
at most two channel levels. Disposable local storage and mocked NLP only,
without live Firebase, PostgreSQL or Gemini. Node 24.23.0 passed 69 tests
with one HTTP integration skip. Web build and four Python catalogue tests
passed. The offline model audit itself was not run.

## Duplicate stylesheet rules

Lau / `remove-redundant`. Removed 86 earlier copies in apps/web/src/styles.css
(79 exact matches and 7 with equivalent combinator spacing), keeping the
last cascade position. No matching duplicates remain in the scan. No API,
catalogue or component changes. Teammates should retain the later definitions.

Chrome full-page before/after screenshots matched for five workspace pages
at 390, 900 and 1365 px against 7da2abc. A first 900 px Academic Profile
capture differed slightly. After waiting for rendering, pixels and computed
styles matched on all five 900 px pages. Keyboard timetable and recommendation
checks passed at 390 and 1365 px. Used disposable file storage and mocked NLP,
without live Firebase, PostgreSQL or Gemini. Node 24.23.0 tests passed 69
with one HTTP integration skip, web build passed and four Python catalogue
tests passed. Other browsers and untested UI states remain unverified.

## Person D — Overview completed-course split & overall UI polish (Tasks 6 & 10)

Chong Han Zheng / `fix/overview-and-ui` (branched from `codex/macos-selection-ci`
`7da2abc`). Separated completed USM courses and completed external courses into
4 distinct rounded Overview stat cards (removing the rarely triggered
`Timetable conflicts` summary card while keeping Semester checks below) with a
clickable detail modal (`apps/web/src/CompletedCoursesModal.tsx`), and refined
the Overview tab into a unified Career readiness + Progress trend hero card
above a balanced 3-column action row (`Continue learning`, `This week`, and
`Semester checks`) with compact inline weekly-goal controls, and refined
Academic Profile into a full-width Degree & goal top bar (retaining full
`Year 1–4` and `Semester 1–2` pill buttons), 3 full-width credit stat blocks,
side-by-side Semester 1 / Semester 2 coursework columns, and a tighter
3-column current-year timetable checklist; and updated Skill-Gap Analysis into
a neutral side-by-side Covered vs Missing board with a slim context bar,
top-aligned Coverage summary + Next steps rail, a 2-column saved course outcome
sheet, and a Master-detail Course matching details inspector (sorted with
matched skills first by semantic similarity); and upgraded Recommendations into
a boxed Coverage preview card (with clickable gap filter pills) above a
Master-detail split (compact course selector list on the left + sticky live
Course Details pane on the right). Modal features
USM/External tabs, grades,
credits (demo kept separate), mapped skills, expandable CLOs/resource details,
single top-right `×` close button, focus trap, and Escape/focus restoration.
Applied `unslop` frontend-only UI polish (zero backend changes): removed
uppercase tracked coursework headers, exclamation marks (`Nice work!` →
`Correct answer`), trailing placeholder ellipses, and non-standard `650` font
weights; snapped coursework, planning, and modal spacing/radii onto the 4px
grid with nested radii; unified buttons (`.button-outline` → `.button-secondary`);
upgraded Login/Sign-up (brand header, subtitle, inline `role="alert"` auth
error banner, password hint) and responsive layouts (`<=1180px`, `<=760px`,
`<=600px`); and standardised loading, empty, and error states across all 5 tabs
and quick-practice feedback. Also blocked saving Academic Profile with a clear
error when timetable edits are still unsaved, and fixed the false `"Unsaved
timetable changes"` state after saving Academic Profile when PostgreSQL `jsonb`
reorders timetable object keys by comparing canonicalised session fields in
`timetableDirty` and `entryDirty` (`apps/web/src/App.tsx`).

Verified on Node `24.21.0`: `npm.cmd run build:web` passed (0 errors),
`npm.cmd test` passed (69 passed, 0 failed, 1 skipped), Python NLP
`test_catalogue.py` passed (4 passed, 0 failed), and the full Chrome suite
(`scripts/verify-current-planning.cjs`, `BROWSER_CHANNEL=chrome`) passed all
26/26 checks across `1365px` and `390px` (including `completed USM and external
courses modal`, keyboard navigation, and zero overflow) using mocked NLP and
disposable local files without live Firebase, PostgreSQL, or Gemini.

## Coursework grade highlights, live prerequisites, and re-grade fixes

Chong Han Zheng / `codex/macos-selection-ci` (on top of `d7e7eec`).
Highlight missing previous-semester grade dropdowns (`aria-invalid="true"`) and
rows with an inline alert and quick year-jump buttons on blocked profile save.
Update live prerequisite alerts (`missingPrereqs`, `laterPrereqs`,
`lowGradePrereqs`) to read `recordsDraft` so passing grades clear prerequisite
notices immediately. Fix `cleanedProfileFor` so removing and re-grading a
previously passed course saves without a false `"has a passed result"` error,
and update `updateCourseRecord` so re-adding a deleted passed course and
entering a passing grade keeps it visible. No API or storage changes.
Verified on Node `24.21.0`: `npm.cmd run build:web` passed, `npm.cmd test`
passed (63 passed, 1 skipped), four Python catalogue tests passed, and 10
focused Chrome checks (including all 24 programme/year/term checklist checks,
elective results, required grades/prerequisites/re-grade flows, and spacing)
passed at `1365px` and `390px` using mocked NLP and disposable local files
without live Firebase, PostgreSQL, or Gemini.

## Problem 2.1 — course classification and grade checks

Current requester (Lau) / `codex/macos-selection-ci`. As agreed with Tan,
own core and specialisation courses now populate coursework and the default
checklist. Other majors' options remain selectable and recommendable. The
profile form blocks missing grades in earlier terms, including selected
electives. Current results may stay in progress. No API or storage migration.
Node 24.23.0 passed 63 tests with one optional skip. Web build and four Python
catalogue tests passed. Chrome verified all 24 programme/year/term combinations
at 1365px and 390px, keyboard selection and previous-grade blocking. Browser
checks used disposable files and mocked NLP without live Firebase, PostgreSQL
or Gemini. All seven focused flows passed across both widths on combined
runs. Two narrow semester-switch click runs timed out before persistence.
Keyboard submission passed with HTTP 200. Narrow pointer reliability remains
unconfirmed. Problem 4 remains separate.

## Prerequisite result timing

Current requester / `codex/macos-selection-ci`. Problem 3 only. Check dated
passes against the planning semester in eligibility and preparation messages.
Retain earlier undated results and the existing workspace and API formats.

Future passes no longer satisfy core preparation or reviewed pass requirements.
The preparation list shows both dates. Same-term and undated passes retain
existing behavior. Timing checks require comparable YYYY/YY-term labels.
No migration is required. Node 24.23.0 passed 63 tests with one optional skip.
Web build, four Python catalogue tests and Chrome prerequisite checks at
1365px and 390px passed. The first narrow run timed out loading navigation
during a web rebuild. Both widths passed on retry. Browser tests used mocked
NLP and disposable files. Live Firebase, PostgreSQL and Gemini were not used.

## Add course and completion counts

Current requester / `codex/macos-selection-ci`. Problem 2 only. Keep current
core courses in Coursework and route new picker entries through academic results.
Preserve legacy completions and use existing grade, result and revision fields.

New elective and demo selections create an in-progress result for a matching
current placement or an unknown result otherwise. The prerequisite shortcut
also records an ungraded entry. Required cores and retakes use the Coursework
status controls. Historical completion-only records remain intact because their
original intent cannot be inferred. No API or storage migration is required.

Node 24.23.0: 62 API tests passed, one optional skip. Web build, four Python
catalogue tests and six focused Chrome checks passed at 1365px and 390px.
Keyboard selection, save/reload, current core defaults and the count increase
after a passing grade were checked with mocked NLP and disposable local files.
Live Firebase, PostgreSQL and Gemini were not exercised.

## Profile-driven timetable checklist

Current requester / `codex/macos-selection-ci`. Revised Problem 1.1 scope:
remove the separate checklist toggle and show the selected programme, year
and semester's USM study-plan courses, including graded courses. The earlier
storage proposal is withdrawn. UI, documentation and fixture checks only.

The checklist updates immediately from Academic Profile. Graded courses stay
visible and demo courses remain available in the class picker. The timetable
semester input and saved classes are independent of the checklist.
Node 24.23.0: 62 API tests passed, one optional test skipped. Web build,
four Python catalogue tests and six focused Chrome checks passed. Keyboard
checks at 1365px and 390px covered all eight Intelligent Computing terms,
profile changes and recommendation semester alignment. The browser used
mocked NLP and disposable local files. Live Firebase, PostgreSQL and Gemini
were not exercised. No backend changes or teammate migration required.

## Recommendation semester alignment

Current requester / `codex/macos-selection-ci`. Fix the recommendation term
first and pause for the requester's check before starting the other three fixes.
Scope includes recommendation and roadmap eligibility, timetable check labels,
and focused regression checks. The existing profile and timetable fields retain
their formats. Saved class sessions stay in their recorded term.

Recommendations and roadmap eligibility use the profile term within the saved
timetable's academic session. A different saved timetable term stays unchecked
for the roadmap. Profiles without a selected term and older timetable labels
retain their existing fallback.

Verified on Node 24.23.0 with 62 API tests passed and one optional test skipped,
the production web build and four Python catalogue tests. The recommendation
switch and timetable checklist regression passed at 1365px and 390px with
keyboard input in Chrome against the built web app. A preliminary browser run
needed the fixture's saved career title to preserve its seeded analysis on save.
Browser checks used mocked NLP and disposable local storage. Live Firebase,
PostgreSQL and Gemini were outside this check. Fixes 2–4 remain pending review
of the first fix.

## macOS saved-outcome selection check

Current requester / `codex/macos-selection-ci`. Own the browser-test adjustment
for native course selection across operating systems. No product or shared
contract changes are planned. Verify the selected course and keyboard focus
in a disposable workspace before replacing PR #14.

The test now checks focus and selects each course through Playwright, then
verifies the matching outcome panel. This avoids relying on native ArrowDown
behavior in macOS Chromium. Product behavior is unchanged. The web build,
61 Node tests (one skipped), four Python catalogue tests and all 20 desktop and
narrow Chrome fixture checks passed on Windows. macOS CI remains to verify
the platform-specific result. Browser fixtures use mocked NLP and disposable
local storage; live Firebase, PostgreSQL and Gemini were not exercised.

## Study capacity layout

Current requester / `codex/review-hz05-elson-semester`. Redesign the Learning
Plan capacity and workload controls in `LearningPlanning.tsx` and `styles.css`.
Existing planning payload, save behavior and conflict checks remain in use.

Split study availability and course-hour estimates into responsive sections.
Show missing estimates first by course name, with default hours in a separate
disclosure. The summary previews edits and counts remaining estimates. A single
action saves both sections. Desktop and mobile browser fixtures checked keyboard
access, live totals, invalid block times, saving and reloading both types of
estimate. The web build, 61 Node tests, four Python catalogue tests, all 20 Chrome
checks and whitespace validation passed. One optional Node test was skipped.
Browser tests used mocked NLP and disposable local storage. No live Firebase,
PostgreSQL or Gemini checks were needed for this layout change.

## Saved course outcomes

Current requester / `codex/review-hz05-elson-semester`. Show saved in-progress
academic records in the Skill-Gap Analysis course picker. Display-only change
in `App.tsx` with disposable browser checks. No shared contract changes.

The picker shows completed courses alongside saved in-progress coursework
and labels ongoing courses in the picker and outcome panel. The matching
details picker uses the same selection. Readiness calculation is unchanged.
The web build, 61 Node tests, four Python catalogue tests and 18 browser
checks passed. One optional Node test was skipped. A browser retry resolved an
intermittent Windows fixture-file rename failure after the test locator was
corrected. Browser tests used mocked NLP and disposable local storage.
No live Firebase, PostgreSQL or Gemini checks were needed for this display change.

## Core prerequisites and recommendation validation

Current requester / `codex/review-hz05-elson-semester`. Apply core-only
prerequisites to project elective planning, validate handbook evidence, and
review external options. Changes affect recommendation eligibility and course
catalogue contents on the integration branch. Existing catalogue IDs and saved
student records retain their meaning. Reviewed registration evidence remains
separate from project planning assumptions.

Removed elective-to-elective planning links, including the fictional catalogue
chains. An elective's suggested preparation applies only to core courses in the
student's programme and requires a recorded pass. The existing approved-rule
overlay remains available for verified registration rules. The three local
handbook hashes match the catalogue. The published USM timetable page and the
handbook evidence inventory were reviewed. Suggested placements remain advisory
and ambiguous minimum grades and offerings were left unverified.

Added seven source-linked learning resources, bringing the total to 65.
Excluded a reviewed false match between introductory micro:bit programming
and software systems analysis and design. The relationship graph and coverage
reports were regenerated. In the MiniLM audit of 720 baseline profiles there
were zero cases with an uncovered current/future gap. Cases with single-option
gaps fell from 639 to 181. 8,010 single failed-core variants and 720 prior-elective
variants also had zero uncovered current-period gaps in the simulation.

61 Node tests passed with one optional integration test skipped. Web build,
four Python catalogue tests, all 16 desktop/narrow Chrome fixture checks,
whitespace checks and the npm production advisory scan passed. The first
browser run timed out saving a required-core fixture. The rerun passed.
Browser NLP was mocked. The audit used local MiniLM. Firebase, PostgreSQL and
Gemini were not exercised live. A fresh analysis picks up the new catalogue.

## Recommendation diversity and coverage

Current requester / catalogue, recommendation ranking and validation /
`codex/review-hz05-elson-semester`. Expand traceable external options for
remaining skill gaps and improve ranking for complementary selections.
Preserve saved IDs and existing eligibility rules. USM offering verification
remains outstanding.

Added nine source-linked resources covering systems engineering, web architecture,
embedded hardware, deployment, SQL, database design and UX. The active external
catalogue now contains 58 resources. Ranking favors complementary skill coverage
within the existing university/free-resource priority tiers. Saved IDs and
eligibility are unchanged. Arm audit access and hardware costs require checking.

The local MiniLM audit covered 720 simulated baseline cases across 30 careers,
three programmes and eight study periods. Cases with a gap lacking any
current/future non-blocked option fell from 62 to 0. Cases with at least one
single-option gap fell from 673 to 639. These are textual matches with simulated
histories and unverified university placements, so actual registration and
coverage still need review. See `docs/audits/catalogue-coverage.md`.

Verification passed 60 Node tests with one skipped, the web build, four Python
catalogue tests and all 16 desktop/narrow Chrome fixture checks on retry. The
first browser run timed out saving a required-core fixture. Browser NLP was
mocked; the offline audit used local MiniLM. Live Firebase, PostgreSQL and Gemini
were not exercised. The npm advisory endpoint was unreachable, so the current
dependency advisory check remains outstanding. No dependency or storage changes.

## External coverage expansion and prerequisite guidance

Current requester / catalogue and recommendation flow / `codex/review-hz05-elson-semester`.
Added 34 source-checked external resources with new stable IDs, bringing the
active external catalogue to 49. Existing IDs and saved records remain unchanged.
Blocked university options show preparation steps. Eligible elective preparation
can be selected even without a direct skill match. Compulsory preparation stays
in the academic profile workflow. Suggested placements remain distinct from
verified offerings.

Checks before final catalogue expansion passed 57 API tests with one skipped,
the web build, four Python catalogue tests and desktop/narrow browser flows.
The browser run passed on retry after intermittent fixture save failures.
The new prerequisite-selection flow passed at 1365px and 390px, including
keyboard selection and saving the prerequisite.
Final checks passed 57 API tests (one skipped), web build, four Python tests
and whitespace validation. The local MiniLM audit covered 720 baseline cases.
62 still lack a current/future non-blocked option for at least one skill, and
673 have at least one skill with only one option. The audit includes unverified
placements and simulated histories. No live Firebase, PostgreSQL or Gemini
services were exercised.

## Catalogue coverage audit

Current requester / catalogue validation / `codex/review-hz05-elson-semester`.
Added an offline audit across 30 careers, three programmes and eight study
periods, using the local MiniLM model and production matching rules. Reports in
`docs/audits/` include baseline, single failed-core and prior-elective stress
cases, per-skill options, and near matches for review. No catalogue or runtime
rules changed. The audit found 705 of 720 baseline cases with at least one gap
without a non-blocked current/future suggested option. Offerings and approved
prerequisites remain unverified. These are simulated histories.

Audit completed with direct NLP sample comparisons; API tests 55 passed, 1
skipped, Python catalogue tests 4 passed, and whitespace check passed. Local
model used for audit; live Firebase, PostgreSQL and Gemini were not exercised.

## Learning resource visibility

Current requester / student interface / `codex/review-hz05-elson-semester`.
External activity details open by default. A primary resource link remains
visible above the details, including when they are collapsed.
Web build and whitespace checks passed. Desktop/mobile browser checks passed
on retry after an intermittent quiz save error in the fixture run.

## External course prerequisite confirmation

Current requester / student interface and API / `codex/review-hz05-elson-semester`.
Remove student prerequisite confirmation for external resources. Keep source
verification and USM prerequisite rules. Existing saved confirmation fields
remain accepted for compatibility.
API tests passed (55 passed, 1 skipped), web build and desktop/mobile fixture
browser checks passed. NLP was mocked in browser checks, with local disposable
storage. Live Firebase, PostgreSQL and Gemini were not exercised.

## Timetable cell selection

Current requester / student interface / `codex/review-hz05-elson-semester`.
Clicking outside the timetable cells or pressing Escape clears the highlight.
Saved classes and timetable data are unchanged.
Web build, whitespace check and desktop/mobile browser checks passed, including
click-outside deselection. Browser checks used mocked NLP and disposable storage.

## Timetable grid spacing

Removed the redundant toolbar divider above the weekly timetable grid.
Current requester / student interface / `codex/review-hz05-elson-semester`.
Web build and whitespace check passed. Desktop/mobile browser suite passed on
retry after one intermittent required-core persistence assertion timed out.

## Timetable save indicator

Current requester / student interface / `codex/review-hz05-elson-semester`.
Moved the unsaved indicator beside Save timetable. It remains visible only
while the timetable has unsaved changes.
Web build, whitespace check and disposable desktop/mobile browser checks passed.

## Timetable course suggestions

Current requester / student interface / `codex/review-hz05-elson-semester`.
Replaced the browser-native course suggestions with a themed, keyboard-accessible
combobox. Free-text entry and existing course eligibility rules remain available.
Web build and desktop/mobile disposable browser checks passed, including
keyboard selection and dismissal. Whitespace check passed. NLP was mocked,
with disposable local file storage. Live Firebase, PostgreSQL and Gemini
were not exercised. No API or storage changes.

## Required core results in the profile form

The form requires grades for earlier core courses through the selected study
period. Current-semester core courses default to In progress when no result
exists. Existing results are preserved. Validation is currently in the web
form; the existing API contract is unchanged.

## Coursework display filter

The year and semester selectors filter the displayed coursework and picker
to the exact selected year and semester. All semesters shows both terms
for that year. Filtering never changes results.

## Empty coursework panel

Removed the programme warning from the coursework panel and bordered its empty
state.

## Proposed mandatory coursework defaults

Owner A (integration/API) agreement needed before changing the profile
contract. Proposed optional `excludedMandatoryCourseIds: string[]` stores
student removals from suggested mandatory courses. Existing profiles default
to an empty exclusion list. The UI derives suggestions from programme and
year/semester allocations, and only recorded passing grades count as passed.
No existing course results or credits would be changed automatically.

## Coursework semester sections

Split each study-year group into semester sections. Recorded semester values
take precedence over unique suggested placements. Courses without a matching
semester remain under Semester unspecified.

## Course picker semester filter

Added an optional semester filter beside the course-year selector. Specific
semesters use the selected programme's suggested allocations. All semesters
retains courses without a known allocation.

## Coursework year display

Removed per-course completion-year dropdowns. Courses remain grouped by their
recorded year, which is set when adding them.

## Coursework heading

Removed the redundant recorded-course count from the heading.

## Coursework empty state spacing

Added 12px spacing between the empty coursework message and Add courses.
Web build and whitespace check passed.

## Default synthetic course visibility

Removed the synthetic course opt-in checkbox. Eligible synthetic courses now
appear by default in course selection, recommendations and timetable suggestions.
Synthetic metadata and separate credit accounting remain unchanged.

## Timetable grid controls

Placed Show until and Swap axes alongside the semester controls in Week view.
The toolbar wraps on narrow screens and List view omits grid-only controls.

## Timetable toolbar spacing

Aligned semester labels above their controls and adjusted spacing between
semester, view and grid settings. Controls wrap on narrow screens.

## Timetable checks layout

Moved the empty timetable hint into Recommendation checks, centred when no
recommendations are available. Removed the checklist semester explanation;
the semester controls retain their existing behaviour.

## Class editor dismissal

The timetable class editor closes on an outside pointer press without saving
the draft or stealing focus from the clicked control. Escape, Cancel and the
close button retain their existing behaviour. The browser checklist now
checks inside and outside clicks.

## Weekly schedule layout

Moved semester, checklist filter, view switch and Add class controls into the
Weekly schedule panel. Removed the duplicate session count. The timetable
semester and checklist filter retain their separate behaviour.

## Course relationship map

Generated `docs/COURSE_RELATIONSHIPS.md` from the existing catalogue with
`node scripts/map-course-relationships.cjs`. It shows programme membership,
advisory placements, candidate prerequisite edges, external providers,
synthetic prerequisites and the proposed cross-major planning assumption.
The generator checks programme references, placement sources and synthetic
prerequisite cycles. The requester approved logical planning assumptions for
missing placements and preparation. These are recorded in
`data/usm/2026-27/planning-assumptions.json`, separate from reviewed rules.
Cross-major electives and specialisations can be considered, while core
courses are excluded from new recommendations. Suggested preparation gates
planning eligibility and the 27-credit threshold provides a warning.
Synthetic titles were updated with stable IDs; synthetic provenance remains
in metadata and the existing opt-in control. No live class offerings or
official prerequisites were invented. Actual university approval remains unknown.

Verification: 55 API tests passed, 1 skipped; web build and map generation
passed. All 12 desktop/mobile browser fixture checks passed with mocked NLP
and disposable local storage. Live Firebase, PostgreSQL and Gemini were not
exercised. Restart the API to load the updated catalogue and rerun analysis
when needed.

## Profile semester and allocation visibility

Task / branch: profile semester and handbook placement visibility /
`codex/review-hz05-elson-semester`. The requester asked for a current semester
field and course allocations. Added optional validated `profile.currentSemester`
as the default checklist filter; saved timetable sessions remain unchanged.
Unplaced programme courses are shown separately for manual scheduling.
`docs/SEMESTER_ALLOCATIONS.md` lists the existing handbook placements and
unresolved entries by programme. Regenerate with
`node scripts/report-semester-allocations.cjs`.

The source does not establish every elective's semester. Code conflicts and
missing placements remain open in the handbook audit. No invented allocations
or live offering claims were added. Profile contract and API validation changed;
older clients retain the saved value. Desktop/mobile browser fixture checks and
web build passed. Live Firebase, PostgreSQL, Gemini and NLP were not exercised.

## Semester checklist filter fix

Task / human owner / branch: prevent semester checklist switching from migrating saved classes / Elson / `codex/fix-semester-switch`, based on `Hz05` at `16450c0` for PR #12.

Sem 1/Sem 2 now filters the checklist and class suggestions independently of the timetable semester. Switching the filter preserves sessions and does not mark the timetable dirty. An explicit edit to the Semester field resets the filter to that semester. The controls include an accessible label and explanatory copy. No backend, schema, dependency or completion-year changes. Files: apps/web/src/App.tsx, scripts/verify-current-planning.cjs, PROGRESS.md.

Verification: web build passed; API tests 52 passed, 1 existing skip; all 12 current-planning browser checks passed at 1365px and 390px, including keyboard filter selection in both directions, save payload, persisted sessions and reload preservation; git diff --check passed. Tests used installed Node 26.9.0 rather than pinned 24.23.0, mocked NLP and disposable local file storage. Live Firebase, PostgreSQL and Gemini were not exercised. The manual Semester field retains its existing whole-timetable editing behaviour. Completion-year finding remains outside this fix. Integration target: Hz05; coordinate App.tsx before merging.

## Browser coverage fixture reliability

Task / human owner / branch: repair planning browser verification / integration / `codex/subtitle-cleanup`. The coverage check now seeds both mappings in the real disposable workspace instead of presenting fabricated recommendations to the browser. It checks the activity-save HTTP response and persisted selection. No product contracts or student data changed.

Verification on Windows with local Chrome passed all ten planning browser checks at 1365px and 390px. API tests passed 52 with 1 skipped, web build passed, and 4 Python catalogue tests passed. Browser NLP responses were mocked and storage used disposable local files. Firebase, PostgreSQL and Gemini were unavailable in this check. Hosted Windows CI still needs to run on the pushed change.

## External catalogue contribution from Elson

## Additional external providers — 9 December 2026

Task / human owner / branch: add IBM SkillsBuild, Cisco networking, Kaggle and freeCodeCamp / Elson / `elson`. User authorised all four providers. Same single active worktree; preserve the prior six-module expansion and untracked research note. Add four new stable IDs using the existing external schema, with source-linked bounded outcome paraphrases and no manually assigned skills. No existing IDs, completion data, dependencies or contracts change. Verification: six targeted NLP-mapping/planning tests passed; runtime integrity check passed for all fifteen active entries, unique IDs, HTTPS sources/enrolment links and outcome text. Verified that the four additions change NLP input fingerprints. Whitespace check passed. Sources checked through official pages/indexed provider descriptions, Cisco official guide and IBM-issued credential criteria; JavaScript-only enrolment and unknown metadata limitations are recorded in data/external/README.md. Live NLP/Gemini/Firebase/PostgreSQL and browser enrolment were not exercised. Files changed: data/external/catalogue.json, data/external/README.md, PROGRESS.md. Restart API and rerun Analysis; initial matching includes four more records.


## External catalogue expansion — 9 December 2026

Task / human owner / branch: increase external learning options / Elson / `elson`. Claimed before data edits; no overlapping tracked changes. Add six source-checked Microsoft Learn modules to the existing five, using new stable IDs and existing record fields. Provider objectives are bounded project paraphrases, explicitly labelled; no hand-assigned skills or new quiz approvals. Existing IDs, saved completions, schema and dependencies remain unchanged. Existing NLP input hashing automatically invalidates mappings after additions; first analysis may take longer. Verification: six targeted NLP-mapping/planning tests passed, including cache invalidation, recommendation evidence, external prerequisites and credit exclusion. Runtime integrity check passed for all eleven IDs, source URLs, outcomes and active external records; existing Cisco source intentionally differs from its enrolment URL. Whitespace check passed. Provider landing pages and training-cost FAQ checked live. No live NLP inference, Gemini calls or browser flow in this data-only change; actual career matches remain dependent on NLP. Restart API and rerun Analysis.

Integration checks: 15 unique external course IDs; 42 API tests passed, 1 skipped.

Last updated **6 December 2026 (Asia/Singapore)**. Latest work adds shared career-title normalisation, official-source retrieval, PostgreSQL profile caching and human review. Earlier planning/security checks are retained below. No local LLM migration, commit or push was performed for these changes.

## Current state

- **Hz merge update:** main's two commits are integrated with conflict choices favouring Hz. Active catalogue now contains **30 careers and 31 canonical skill concepts**. Expanded profile claims are not source-verified by this merge. Hz's career UI and Gemini fallback are retained alongside main's NLP mapping, timetable, documentation and security updates. Earlier two-profile descriptions below refer to the previous main baseline.

- Confirmed planning update: **four teammates**, deadline **1 January 2027** (year inferred from the current December 2026 date). Firebase and Gemini are required for the present demo. A local LLM migration is planned, not implemented.
- Runtime/security maintenance complete: installed official **Node 24.23.0 LTS / npm 11.21.3**, pinned `.node-version`, patched transitive `websocket-driver` **0.8.0 → 0.8.3**, and upgraded project-environment pip **25.2 → 26.3**. No API/state/schema changes. See [security review](docs/SECURITY.md) for official sources and audit scope.

- Existing React/Express/Python app implements academic profiles, sourced NLP analysis, recommendations, plan/activity tracking, dashboard/progress and timetable editing. The 18-use-case baseline remains in `agent.md`.
- Default data: 47 USM 2026/27 courses, three programmes, two sourced eMASCO career vocabularies. Source scope and review limits are in `docs/career-data.md`.
- Added an agent entry point, current contracts, explicit demo boundary and local ownership/task plan. Corrected stale setup claims about mappings and Firebase web settings.
- Applied Google Stitch editorial UI refinement (`styles.css`, `App.tsx`, `index.html`, `public/favicon.svg` on branch `jh`): deep USM purple `#2C124D` sidebar with left gold accent bar on the active nav item, `Plus Jakarta Sans` typography with tabular numerals, neutral `#F7F6F9` canvas with hairline borders, unboxed page header, USM `favicon.svg`, fixed corrupted dash in evidence year headings, plus 3 structural screen redesigns from approved Stitch prototypes: (1) Academic Profile 2-column `Degree & goal` + `Completed coursework` timeline with clickable Year of study pills and course code chips; (2) Skill-Gap Analysis 2-column layout with underline `All / Missing / Covered` filter tabs, unified hairline-divided skill list, and right summary rail; (3) Recommendations unboxed filter bar, underline category tabs, unified list with `Added to plan` / `Closes:` chips, and bottom `Open Learning Plan →` bar. Verified with `npm.cmd test` (13 passed, 1 skipped, 0 failed) and `npm.cmd run build:web` (passed).
- Implemented Academic Profile coursework/results merge, prerequisite verification, embedded shared timetable, weekly study hours, and recommendation exclusion (`domain.js`, `recommendation-exclusion.test.js`, `LearningPlanning.tsx`, `App.tsx`, `styles.css` on branch `ui-redesign`): merged completed coursework and academic results into one panel with a single ordered Grade/Status selector (`In progress`, `A`–`D`, `F (Failed)`, with `Not recorded` as disabled placeholder), renamed `+ Add completed course` to `+ Add course` filtered strictly to the selected year's courses (`1xx`–`4xx`) plus any previous-year failed Core/Specialisation courses for retake, removed the separate `Other saved or planned course results` accordion so in-progress/planned courses appear in the student's current year, and added a red `Failed compulsory courses — Retake required` section for failed Core/Specialisation courses; wired `data/usm/2026-27/audit/prerequisite-candidates.json` into `domain.js` as `course.prerequisiteCandidates` (`enforceable: false`, pending human review) for inline missing/later-year/min-grade prerequisite alerts with one-click `+ Add <ID>`; embedded the shared Semester Timetable directly inside Academic Profile (synced with the sidebar tab), restricted the Day dropdown to Monday–Friday, renamed session controls to `Add class` / `Add a class` / `Edit class`, and added live duration (`h / wk`) and class/study-block overlap checks; added weekly study hours (`h / wk`) and live shared-timetable clash prevention in `LearningPlanning.tsx`, plus a `View in Academic Profile →` shortcut in Learning Plan save toasts; updated `recommendations()` to hide `passed` and `in-progress` courses while keeping `failed` courses eligible to retake (`Retake` / `Core · Retake required` / `Specialisation · Retake required` badges); fixed `Save & analyse` to persist both `/api/profile` and `/api/academic-records` cleanly without spurious unsaved-changes modals or failed-course save rejections, and removed dead `section === 'records'` code. Verified with `npm.cmd test` (41 passed, 1 skipped, 0 failed), `npm.cmd run build:web` (passed), `services/nlp/test_catalogue.py` (4 passed), and a 19-point disposable Playwright E2E check (desktop + `390×844` mobile, 0 console/page/API errors).
- End goal: a student can save completed learning, understand evidence-backed skill gaps, choose relevant courses and track saved completion. See README.md for the demo and docs/COLLABORATION.md for the three essential behaviours.

## Task ownership and next actions

Names are not supplied. A/B/C/D are proposed human owners for the confirmed four-person team, **not assignments accepted on their behalf**. Each person replaces their label and records branch/worktree before editing. Product implementation tasks remain unclaimed; current maintenance covers docs, runtime and security fixes only.

| Task | Proposed owner | Status / next action |
| --- | --- | --- |
| T01 complete demo baseline | A, integration/API | First: reproduce the full Firebase → NLP → PostgreSQL → Gemini journey on the final demo machine; coordinate with D. |
| T02 completion feedback UI | B, interface | First: inspect and record concrete completion/feedback issues; implement after T01 passes. |
| T03 source review | C, data/NLP | First: review demo source records and log evidence/access gaps; safe alongside T01. |
| T04 API regressions | A | After T01, inspect existing checks and add only missing failure regressions. |
| T05 timetable accessibility | B | After T02, verify both axes and keyboard/mobile interactions. |
| T06 sourced journey runner | D, verification/live services | After T01/T03/T07, make the actual-catalogue check reproducible in tracked code. |
| T07 required live-service verification | D | First: verify Firebase identity isolation, PostgreSQL persistence and bounded Gemini generation; prepare alongside T01. |
| T08 local LLM evaluation | C | After T03 and core blockers, assess hardware/licence/latency/structured output; keep Gemini working. No migration implemented yet. |

Expected behaviour, checks, dependencies, branches, overlaps and dated delivery checkpoints are in [docs/COLLABORATION.md](docs/COLLABORATION.md). Owners record actual names, branch/worktree and evidence here. Runtime/security changes were flagged above; no response/state/schema changes are proposed. Local LLM implementation requires a separate contract/dependency review.

## Known issues and limits

- Node is now **24.23.0 LTS**, Python remains 3.13.7. Restart existing development terminals/services so already-running processes use the upgraded Node. Teammates need to upgrade their own machines too.
- PostgreSQL **16.16** connection and workspace transactional save/read/stale-revision rejection passed, replacing the earlier ECONNREFUSED result. Full authenticated/Gemini journey remains a separate acceptance gate.
- Node has announced a high-severity security release for **9 December 2026**. Those future patches are not installed by today's upgrade. A/D must upgrade and recheck after release and before January 1 delivery. JavaScript/Python audit results do not cover undisclosed future fixes.
- Firebase and Gemini were not exercised live in this turn. Mocked Gemini validation tests passed. Development identity does not establish real sign-in readiness.
- The committed full-browser runner expects legacy fixture IDs. It cannot currently verify the default sourced catalogue unchanged. The real-catalogue browser check used an existing ignored local helper; it is not available in a fresh clone. T06 closes this reproducibility gap.
- Unknown titles can now search eMASCO and retrieve source-checked shared profiles, subject to human review. Custom aggregate scoring remains unavailable. The expanded static catalogue has 30 profiles and needs its own source/provenance audit; its presence alone must not be described as verification.
- External resources retain illustrative mappings and do not contribute to the current sourced-career vocabulary. No live external-course discovery is implemented.
- Real offering sessions and prerequisites are untranscribed. Unknown timetable checks must remain explicit. Timetable grid interaction was not rerun in this documentation turn.
- Vocabulary translations and NLP threshold require independent educational evaluation. Functional tests do not establish matching accuracy or student proficiency. A first run matches all catalogue courses serially; cold latency should be rehearsed.
- `.codex-attachments/` was already untracked at the start. Preserved without modification or inclusion in this setup. Private env, local student records and model files remain outside the deliverable.

## Last verification

Performed 5 December 2026. Node tests/build were repeated after the runtime and websocket-driver patch. Python audit/checks cover the installed environment, with pip patched. Existing product/browser checks from the preceding planning run are identified separately; they were not all repeated during runtime maintenance.

| Check | Actual result |
| --- | --- |
| `npm.cmd test` | **13 passed, 1 skipped, 0 failed** after upgrading to Node 24.23.0 and websocket-driver 0.8.3. |
| Optional HTTP integration test | **Skipped**, `API_TEST_URL` unset; its fixture API was not started. |
| `npm.cmd run build:web` | **Passed** under Node 24.23.0, TypeScript and production Vite build. |
| `.\.venv\Scripts\python.exe -m unittest discover -s services/nlp -p test_catalogue.py` | **3 passed**. These unit tests do not by themselves establish real-model accuracy. |
| Real-model browser journey | **Passed in preceding planning run**, not rerun after runtime maintenance: Edge, default catalogue, real CPU model and disposable file workspace. Verified evidence, recommendations and reload with ignored local helper `tmp/test-sourced-flow.cjs`. T06 will make this portable. |
| Real NLP/API completion extension | **Passed in preceding planning run**, not rerun after runtime maintenance: select CCA202/local plan, completion raises supported coverage, reload and reversal preserve intended results. |
| PostgreSQL connectivity and persistence | **Passed** on 16.16: configured connection, disposable workspace save/read, stale revision returns 409 without a revision change. Only the test-created UID was deleted afterward. This is not the full Firebase/Gemini browser journey. |
| `npm.cmd audit` | **0 known vulnerabilities** after one compatible transitive patch. Initial finding: one high-severity package, websocket-driver 0.8.0. |
| Python environment audit | **77 packages, 0 known vulnerabilities, 0 skipped** after pip upgrade. Initial findings were confined to pip. Isolated pip-audit tool; application requirements unchanged. |
| Python dependency consistency | `pip check`: **No broken requirements found**. |
| Node installation | **Verified 24.23.0 / npm 11.21.3**. Official checksum and valid OpenJS publisher signature checked. Initial silent install failed for administrator permissions; Windows-elevated retry exited 0. No reboot or forced application shutdown. |
| Live Firebase / paid Gemini | **Not run**. No new accounts or paid calls. |
| Documentation checks | Local links, code fences, exact requested AGENTS workflow and `git diff --check` checked after the planning updates. |

Browser/API checks used real NLP and disposable local records; records were removed afterward. Verification services started for this task are stopped afterward. The current `.env` was not rewritten. README setup/run commands were checked against package scripts and service code; fresh-machine installation remains T01 acceptance work.

## Handoff

### Verified source retrieval and shared career profiles (5 December 2026)

- Human owner: current requester; continuing in the existing Hz worktree and preserving earlier uncommitted normalisation/UI work. No other tracked edits appeared.
- Contract/schema change flagged before implementation: replace ungrounded custom generation with public eMASCO occupation search, fetched technical statements and exact-evidence checks. Add shared immutable profile versions plus cache pointers in PostgreSQL, with pending/approved/rejected human review metadata. Students cannot approve or force-refresh shared data. Existing student_state records remain intact.
- Related official occupations require explicit confirmation. Unsupported titles never fall back to invented requirements. Source-checked drafts may be cached but must remain labelled awaiting review; approval is a developer/admin CLI action. Custom aggregate scoring remains outside this source/cache task.
- Cache operations run before the student mutation transaction to avoid holding a workspace connection while waiting for a shared-cache lock. Provider/search calls are bounded; failed retrieval must preserve saved student state. No new runtime dependencies planned.
- Implemented official anonymous search (normal public CSRF/session flow), strict detailed-code/title resolution, bounded fetching and technical-section parsing, exact source quotations and hashes, extraction policy 2, shared PostgreSQL versions/cache pointers, concurrency locks, immutable payload trigger and CLI review/invalidation. UI shows evidence/links, pending review, missing sources and explicit related-role confirmation. Existing unverified profiles are blocked; review changes are checked on reload/analysis/refresh.
- No new dependencies or keys. API startup applies database/career-profiles.sql without resetting existing data. The fallback file cache is single-process development only. Shared caching covers students connected to the same database, not separate teammates' local Docker databases.
- Verification: **25 Node tests passed, 0 skipped** with the optional HTTP fixture API enabled; web build passed. Isolated PostgreSQL check passed concurrent initialisation/producers, durable reads, CLI approve/reject/invalidate, immutable payload enforcement and rollback. New HTTP tests cover cross-user cache reuse, review gating, rejection and preserved records/revisions on source failure.
- Edge browser checks passed at 1365px and 390px through the real API with synthetic source/model responses: source links/quotes, awaiting review, missing-source input preservation, explicit related-role confirmation, cross-user cache hits and no errors/overflow. The first browser attempt used an incorrect temporary CORS origin; correcting the harness resolved it without a product workaround.
- Live official source + configured Gemini + PostgreSQL passed for **Computer Programmer**, eMASCO portal **2514-02**. The final policy-2 version is `2a475d237ec4c0e148ef3105ec4b15c45b9834944be83f8b88ca4ecc5ebf75fb`, with four extracted concepts. A repeat normalised request succeeded with all network calls disabled. This is a pending draft, not human-approved evidence. A policy-1 draft was also created during development; neither live draft was automatically approved. Synthetic review/cache tests used a separate schema that was removed.
- Pending before use as approved evidence: a human reviews the live source, proposed interpretations and scope via the CLI. The 30 static profiles still need their own provenance audit. Custom aggregate scoring/recommendations and a browser review interface remain outside this task. Live Firebase sign-in and real-NLP workflow were not repeated; Python was unchanged. No commit/push requested.
- Final regression pass after the last query/status fixes: default npm suite **24 passed, 1 opt-in HTTP test skipped**; that opt-in test also passed in the earlier fully enabled **25/25** run. PostgreSQL/CLI checks, desktop/mobile browser checks, build and documentation checks all passed again. Temporary source UI/API servers were stopped. The existing local web/API launcher was restarted with current code and left running; config confirms Firebase required, PostgreSQL and Gemini configured, API health reports NLP reachable, and frontend returns HTTP 200. Docker and NLP processes were not restarted.

### Career title normalisation and retrieval specification (5 December 2026)

- Human owner: current requester; branch/worktree `Hz`, continuing the existing authorised UI correction. Preserve its uncommitted changes and local attachments.
- Scope: add the requested retrieval workflow Markdown; share deterministic title matching between picker and API; review only spelling variants, not occupational equivalence. No new dependencies, source datasets or schema migration.
- Contract change flagged before implementation: on profile save, a supplied title resolves to its unique catalogue ID/name. Unknown, blank or ambiguous supplied titles clear a stale career ID rather than analysing a different occupation. Older requests that omit careerTitle keep the validated ID path. Existing stored records are not rewritten automatically. This supersedes the legacy separate-assessment-field test behaviour.
- Implemented one dependency-free shared matcher plus spelling-only aliases. The picker, career retrieval lookup, profile validator and custom-profile invalidation use consistent title keys. Skill-name normalisation remains unchanged. Added docs/CAREER_RETRIEVAL.md and linked it from README/AGENTS/CONTRACTS.
- Verification: **20 Node tests passed, 1 optional HTTP test skipped; web build passed**. New tests cover Unicode/dash/case/spacing variants, reviewed compound spellings, technical distinctions, alias ambiguity, canonical saves and stale-ID clearing. Existing local HTTP save/reload/completion tests pass with the single-field contract. The legacy test initially expected a separate assessment field; its request and reload expectation were updated, rather than weakening the canonical-save behaviour.
- Edge checks passed at **1365px and 390px**, using mocked API transport with the real profile validator: alias filtering, keyboard selection, canonical save/reload, unknown-title ID clearing, custom AI button, and no errors or horizontal overflow. No paid Gemini/Firebase calls or live PostgreSQL/real NLP workflow were run for this task; Python was unchanged.
- Source search, passage verification, immutable shared profile storage and custom-career aggregate scoring are explicitly **planned, not implemented**. No skill provenance was newly verified and no broad occupational synonyms or translations were added. No dependency/schema changes, commit or push. Teammates changing titles should use shared/career-titles.mjs rather than adding a second normaliser.

### Restore single career field (5 December 2026)

- Human owner: current requester; existing `Hz` worktree. No concurrent tracked edits before this correction.
- Remove the assessment-profile dropdown accidentally restored during conflict resolution. Reuse the existing CareerPicker to select any of the 30 careers or type a custom title; retain the Gemini fallback button. No API, dependency or storage changes.
- Verification: web build passed. Edge checks passed at 1365px and 390px with mocked API: one Target career field, 30 suggestions, keyboard selection, saved `backend-developer` ID, custom-career AI button, no page errors or horizontal overflow. Two initial harness failures (counting unrelated select options and looking for collapsed mobile navigation as visible) were corrected; no product fix was needed for them. `git diff --check` passed. Backend/Python suites and live services were not rerun for this frontend-only correction.
- Handoff: changed App.tsx and the current contract description; backend/storage unchanged. No commit/push requested for this correction.

### Hz merge integration (5 December 2026)

- Human owner: current requester; branch/worktree: `Hz` in the existing workspace. This continues the explicitly requested merge; no concurrent tracked edits were present.
- User decision: prefer Hz's changes in the three conflicting files while retaining non-conflicting main updates. Resolve the career UI, analysis gate and catalogue conflict hunks in favour of Hz. Preserve main's non-conflicting NLP, timetable and security changes.
- Catalogue vocabulary/provenance differs from main's reviewed baseline. Expanded entries are not newly source-verified by this merge. Custom Gemini profiles remain suggestions-only; completing their analysis is follow-up work, not part of conflict resolution.
- Fixed two integration failures: removed obsolete weekly-calendar markup duplicated beside the imported TimetableGrid; updated the NLP mapping test fixture to Hz's canonical labels and eight-skill denominator (one covered skill rounds to 13%). No evidence validation was weakened.
- Verification: **18 Node tests passed, 1 optional HTTP test skipped; web build passed; 3 Python tests passed**. Edge smoke with mocked API confirmed 30 selectable careers, custom AI control and timetable screen with no page errors. No live Firebase/Gemini, real-model browser journey, keyboard/mobile sweep or database workflow was rerun for this merge.
- Custom career analysis remains incomplete: generated skills feed suggestions, but a custom profile still has no aggregate readiness/recommendations. Next implementation task must define validated profile evidence and integrate the coverage/recommendation pipeline without inventing source data.
- Local merge only. Do not push without a separate request. Other teammates should update their branches from the reviewed merge before editing these shared files.

Documentation owner: current requester via this agent. Team size is four, deadline January 1, 2027, and Firebase/Gemini are required. Start at AGENTS.md, claim one task and use a separate branch/directory. No API/state/schema changes. Security maintenance changes the websocket-driver lock entry and local tooling. Remaining decisions: names, demo machine, exact submission time, authorised model/quota access and future local LLM hardware/model/licence. See docs/SECURITY.md for findings, official sources and remaining audit limits.

### Approved-source index (6 December 2026)

- Human owner: current requester, integration/API; branch/worktree: existing `Hz`. Existing uncommitted source/cache and UI work is preserved; only this worktree is registered.
- Authorised scope: make an explicit source index govern existing eMASCO retrieval and cache policy. Preserve API request/response shapes, database schema, catalogue IDs and dependencies. Local LLM migration remains research. No new provider is approved by this task.
- Compatibility: include the source-index fingerprint in new cache keys, so changed source policy requires fresh retrieval/review while historical versions remain intact. Coordinate this shared retrieval-policy change here before implementation; existing saved student data is retained.
- Implemented: explicit `career-source-index.json`, approval/adapter guard, indexed search and evidence paths, and source-policy fingerprint in cached retrieval configuration. eMASCO is the only enabled provider. Unsupported, duplicate, disabled, title-only and unapproved source entries are rejected. No new dependencies, schema changes or external providers.
- Verification: 25 Node tests passed, 1 optional HTTP test skipped because its fixture API URL was not supplied; web build and source-index/adapter checks passed. Initial sandbox run had three localhost EACCES failures; the authorised rerun passed all three unchanged. Providers were mocked in retrieval tests; no new live Firebase, PostgreSQL or Gemini journey was exercised. Python check recorded below when complete.
- Handoff: task/source index; human owner/current requester; branch/Hz; files/source index JSON/helper, career-sources.js, career-retrieval.js, two source/retrieval tests, retrieval/contracts docs and PROGRESS.md. Existing saved versions are retained; reject a version through the review CLI to retract it. Teammates must coordinate source-policy edits and restart the API after an index change. Custom aggregate scoring remains separate. No commit or push.
- Python catalogue checks: 3 passed. Final whitespace validation passed. No frontend changes were made for this task; no browser walkthrough or fresh live-provider call was run.

### Backend source-access validation (6 December 2026)

- Human owner: current requester, integration/API; branch/worktree: existing Hz. No other registered worktree; preserve all earlier uncommitted work.
- Scope: bounded public source-access/search/evidence probes using the Node backend runtime. Validate eMASCO as a control, MyNSR, HRD Corp and MySPIKE; retain MyMAHIR/FSF automation restrictions identified in their published terms. Do not enable providers, alter contracts/schema/dependencies or write student data. Produce reproducible checks and record actual outcomes; website reachability alone is not a passing career search.
- Live Node 24.23.0 result: eMASCO control passed (Computer Programmer 2514-02, seven technical statements; nonsense no-source). MyNSR public occupation search and evidence fetch passed; software query returned one record with zero rendered specific-skill cards and another distinct record with 15. MySPIKE search → IT-010-3:2016 → seven CPC units → C05 public description/learning outcomes passed. Neither MyNSR nor MySPIKE returned AI security engineer. Unknown-title searches returned empty results.
- HRD Corp returned HTTP 403 browser-verification content; no bypass attempted. MyMAHIR and financial FSF automated probing was intentionally not run because of their published restrictions. These are not five usable automated sources. MyNSR/MySPIKE remain technical candidates, not newly approved production adapters; source access and role equivalence/reuse approval are separate.
- Verification: reproducible live probe exited 0 with per-source classifications; offline parser/link/size/status self-checks passed. Existing API suite: 25 passed, 1 optional fixture-API HTTP test skipped (API_TEST_URL absent). No app feature, dependency, schema or contract changes. Web build/browser/Python suites were not rerun because frontend/NLP code did not change. No live Firebase, PostgreSQL or Gemini calls were made.
- Handoff: task/backend source access; human owner/current requester; branch/Hz; files/scripts/check-career-source-access.cjs, docs/CAREER_SOURCE_ACCESS.md, docs/CAREER_RETRIEVAL.md and PROGRESS.md. Teammates can rerun the probe without credentials. Next step is scoped adapters after access/coverage review; approved runtime source list remains eMASCO only. No commit or push.

### Related-profile discovery (6 December 2026)

- Human owner: current requester, integration/API/UI; existing Hz worktree. Earlier uncommitted work is preserved; no other registered worktree.
- Agreed extension: unsupported goals can discover and inspect related supported catalogue profiles, then explicitly select a comparison profile without replacing the typed career goal. Preserve the single Target career picker and existing use cases.
- Shared-contract proposal authorised by this implementation request: optional profile.comparisonCareerId (separate from unresolved careerId), relatedProfiles search state, revision-checked discovery/selection endpoints, and a bounded NLP related-profile ranking endpoint. Existing scoring uses a shared effective-career helper. No schema migration, dependency, catalogue IDs or source approval changes. Existing 30 catalogue entries remain supported but are not newly provenance-verified by this task.
- Failure rules: no automatic selection, no made-up profiles/requirements, no low-confidence results forced into the list. NLP unavailability preserves saved comparisons and results. Changing the target goal clears the comparison. Profile selection itself does not claim equivalence or competence.
- Implemented: Sentence Transformer ranking of existing profile titles/skill text (up to three suggestions above 0.35), API validation of candidate IDs/scores/query, Related profiles disclosure list with actual skill/reference preview, explicit selection/removal, and separate saved comparisonCareerId. Effective-profile handling now covers NLP course mapping, skill coverage, recommendations, plans and progress. Typed goals survive selection and official-source confirmation; goal changes clear comparisons. Missing embeddings/low similarity has a recoverable unavailable/empty state, never a default role.
- Verification: 27 Node tests passed, 1 optional fixture-API HTTP test skipped (API_TEST_URL absent); 4 Python catalogue/ranking tests passed; web build passed. HTTP regression verifies selection validation, stale revisions, user isolation, reload, forged-field rejection, goal changes, comparison coverage, recommendations and local plans. Sources/NLP/Gemini are mocked or disabled in HTTP/browser fixtures; disposable local-file workspaces only.
- Real installed Sentence Transformer + FastAPI ASGI check passed: AI security engineer -> cybersecurity, ml-engineer, ai-app-developer; backend engineer -> backend-developer first; Pastry chef and nonsense title -> no suggestions. Invalid input returned 422; disabled embeddings returned available=false. The sandbox ASGI invocation stalled and was stopped by its exact script command; rerun with event-loop/network access passed. No weights downloaded or paid model called.
- Edge checks passed at 1365px and 390px: keyboard disclosure, exact goal preserved, source-miss recovery, explicit selection, reload, comparison-based analysis, removal, NLP unavailable/retry, empty results, no page errors/horizontal overflow. An initial ambiguous test locator was scoped to the expanded disclosure. Visual inspection used desktop/mobile screenshots; final CSS scopes prevent stretching the academic-details panel. Temporary fixture servers and sessions were cleaned.
- Handoff: task/related-profile discovery; human owner/current requester; branch/Hz; files/App.tsx, RelatedProfiles.tsx, styles.css, API application/domain/related-profiles modules and tests, NLP main/test_catalogue, scripts/verify-related-profiles.cjs and verify-related-nlp.py, retrieval/contracts docs, PROGRESS.md. No new dependency/schema/catalogue/source approval changes. Restart both API and Python service. Existing records remain compatible; related profiles are supported catalogue comparisons, not newly verified occupations. Custom extracted-profile aggregate scoring, production Firebase/PostgreSQL/Gemini walkthrough and a labelled relevance benchmark remain separate. No commit or push.

### Consolidate career search and hide stale evidence (6 December 2026)

- Human owner: current requester; existing Hz worktree. Preserve previous work and saved student data.
- Scope: remove redundant Find related profiles button; keep the official-search fallback and contextual retry. Fix stale source evidence being displayed solely because the latest query matches the draft title. Show evidence only for a source-checked profile from a successful current retrieval. No API/schema/dependency changes or deletion of retained legacy records.
- Completed: removed the duplicate initial related-profile button; official search still loads related suggestions on an exact-source miss. Contextual retry remains. Evidence panel now requires source-checked verification and a successful current source_checked outcome, preventing legacy/unverified records from appearing below a new failed search.
- Verification: web build passed; isolated Edge checks passed at 1365px and 390px, including seeded old AI Ops Engineer data hidden on initial load and after a failed search, its saved record retained through the API, one initial search button, related selection/retry and no errors/overflow. Providers mocked; disposable local-file workspaces cleaned. Backend/Python suites and live providers were not rerun for this frontend-only correction.
- Handoff: current requester / Hz / App.tsx, scripts/verify-related-profiles.cjs, docs/CAREER_RETRIEVAL.md, PROGRESS.md. No data deletion or API change; teammates keep using the official-search entry point. No commit or push.

### Combine no-source and related-profile feedback (8 December 2026)

- Human owner: current requester; existing Hz worktree, no overlapping tracked edits before this task.
- UI-only scope: show the no-verified-source message inside the Related profiles section for the same current query, state that related profiles were found only when results exist, and suppress the duplicate standalone notice. Preserve empty/unavailable states and official occupation confirmation. No API, schema, data or dependency changes.
- Completed: the Related profiles introduction now combines the exact-source miss with the available alternatives; the standalone no-source notice is suppressed only when the same query is represented in that section. Empty/unavailable results do not claim related profiles were found. Confirmation candidates remain unchanged.
- Verification: web build passed; Edge fixture checks passed at 1365px and 390px, including combined message/no duplication, truthful empty/unavailable text, selection and goal persistence. Mobile screenshot inspected. Providers mocked, fixture sessions/servers cleaned. Backend/Python/live providers were not rerun for this UI-only change.
- Handoff: current requester / Hz / App.tsx, RelatedProfiles.tsx, scripts/verify-related-profiles.cjs, PROGRESS.md. No effect on storage, scores or teammate API contracts. No commit or push requested.

### Saved-profile analysis guidance (8 December 2026)

- Human owner: current requester; existing Hz worktree. Preserve the uncommitted combined-feedback change.
- UI-only correction: derive unavailable-analysis guidance from the saved career, selected comparison, current source-review state and pending mappings, instead of displaying legacy persisted status text mentioning the removed assessment field. Provide the correct next action; do not fabricate an analysis or select a role automatically. No API/schema/dependency changes.
- Completed: analysis guidance is derived from current saved data rather than persisted legacy analysisStatus strings. A saved unsupported goal with suggestions prompts Choose a related profile; an effective catalogue/comparison profile without analysis prompts Ready to run analysis and provides a working Run Analysis action. Programme/catalogue-review, pending mappings and source-review limitations remain explicit. Overview, recommendations and learning-plan unavailable text uses the same guidance.
- Verification: web build passed; isolated Edge fixture passed at 1365px and 390px after seeding the exact obsolete assessment-profile message. Confirmed saved-profile acknowledgement, related-profile navigation, comparison persistence after reload, ready-to-analyse state and successful analysis from its action; existing selection/removal/retry/empty flows remain passing. Providers mocked, disposable local sessions cleaned. Backend/Python/live providers not rerun because only presentation logic changed.
- Handoff: current requester / Hz / App.tsx, scripts/verify-related-profiles.cjs, PROGRESS.md. No saved records rewritten; stale status text is ignored by the UI, and saving alone still does not invent a skill profile for an unsupported title. No commit or push.

### Identify contributing courses in skill evidence (8 December 2026)

- Human owner: current requester; existing Hz worktree. Preserve earlier uncommitted UI fixes.
- UI-only scope: label each course-backed skill evidence block with its existing course code and course name. Keep evidence text, NLP scores and external-activity labels unchanged. No source/mapping inference or API/schema/dependency changes.
- Completed: each course-backed evidence heading now reads Course: [course code] — [course name], using the existing analysis source ID/name. Multiple evidence sources retain separate headings; external activity names remain unchanged.
- Verification: web build passed; isolated Edge checks passed at 1365px and 390px, opening a matched skill by keyboard and confirming Course: CCA101 — Programming Fundamentals. NLP fixture returns a programming match with evidence from the actual course CLO. Sources/NLP mocked; fixture sessions cleaned. Backend/Python/live providers not rerun for this label-only change.
- Handoff: current requester / Hz / App.tsx, scripts/verify-related-profiles.cjs, PROGRESS.md. No scoring/storage changes, commit or push.

### Recommendations and learning-roadmap implementation order (8 December 2026)

- Human owner: current requester; existing Hz worktree. Documentation-only task; preserve the pending UI corrections and local attachments.
- Scope: write a sequential plan for handbook seeding, eligibility, credits, scheduling, curated external learning, NLP mappings, university-first recommendations, a validated Gemini roadmap, completion tracking and optional knowledge checks. All proposed contract/data changes remain planned, not implemented by this task. Existing collaboration owners remain placeholders until a human claims a stage.
- Completed: docs/LEARNING_ROADMAP_PLAN.md defines 13 sequential stages covering all seven requested areas, with dependencies, proposed single human owners, branch names, likely files/overlap, data requirements, acceptance checks and a final real-service gate. AGENTS.md points to the plan and explicitly identifies future work as planned.
- Next task: Stage 1, handbook evidence inventory across all three programmes. Original PDFs are already available; no implementation stage was started. Current-semester offerings, external-provider review and quiz-content review are inputs for later stages, not invented seed values.
- Verification: document check passed for 13 ordered stages and 13 completion gates; referenced verification scripts exist and AGENTS relative links resolve. Whitespace check passed. No product code changed in this planning task; runtime/browser/provider tests were not rerun. Earlier pending UI changes and attachments remain untouched. No commit or push.
- Handoff: planning / current requester / Hz / docs/LEARNING_ROADMAP_PLAN.md, AGENTS.md, PROGRESS.md / implementation order ready / documentation checks passed / later data/access decisions recorded / teammates claim a stage before editing shared files.

### Stage 1 — handbook evidence inventory (8 December 2026) — prepared for review

- Human owner: current requester; existing Hz worktree. No other registered worktree; preserve pending UI/planning work and local attachments.
- Scope: audit the three original 2026/27 handbooks and produce candidate evidence/rule inventories plus unresolved issues. No runtime catalogue, importer behaviour, student records, API/schema/dependencies or source approvals will change. Explicit diagrams require visual inspection; extracted relationships remain candidates pending a second human review before enforcement.
- Delivered data/usm/2026-27/audit/: 90 programme-course rows covering all 47 unique courses, 105 code-bearing ideal-plan observations, 21 visually observed arrow candidates (seven Infrastructure W-code edges blocked), 33 evidence references with source hashes/pages, programme credit/load/workload/training candidates and 14 unresolved issues. Human approval is not recorded; all candidate rule records remain non-enforceable.
- Source findings: Infrastructure diagram has W-suffixed/Intelligent Computing labels; SE training requirements reference CKC211/CKC212 outside its programme list; load tables and final-year >25-unit approval text need precedence clarification. Missing arrow connectors, copied code variants, SLT appendix pointers and the repeated Semester I footnote are explicitly unresolved. No no-prerequisite or current-offering claims were invented.
- Verification: fresh extraction of all three original PDFs with source SHA-256 checks; diagrams and first ideal-plan pages for each programme visually inspected, plus the SE unit-definition page. Bundled Python pypdf used without changing app dependencies; rotated-image text warnings handled by visual transcription. Audit builder and Node verifier passed: coverage/uniqueness, source references/hashes, candidate IDs, graph cycles, credit-derived total SLT, scope mismatches and unchanged runtime catalogue. An initial parser included registration-table rows under the last ideal semester; the page-section boundary was fixed and the audit rebuilt. Final observation count is 105.
- Handoff: Stage 1 evidence preparation / current requester / Hz / audit JSON+CSV+README+UNRESOLVED, scripts/audit-usm-handbooks.py, scripts/verify-handbook-audit.cjs, data README, plan status and PROGRESS.md / audit ready for human review / offline data checks passed / second-human transcription review and source contradictions outstanding / future Stage 2 contracts must preserve unknown and blocked states. No runtime/student changes, app/backend/browser/live-service tests, commit or push.

### Learning-planning implementation — 8 December 2026 — in progress
- Human owner: current requester, integration owner for this sequential task in Hz. Single worktree checked; pending unrelated UI and audit work preserved.
- Scope authorised: all seven learning-planning requirements; existing 13-stage plan is the implementation order. Shared extension proposal: additive JSONB academicRecords/planning/quizAttempts, derived credit/eligibility/roadmap states, source-versioned external resources and NLP mappings. No dependencies, database tables, catalogue IDs or legacy completion claims replaced. New planning endpoints use existing identity/revision transactions. Candidate handbook rules remain non-enforceable pending review; institutional offerings require actual evidence.
- Verification and requirement statuses tracked in docs/LEARNING_IMPLEMENTATION.md. Required live-service acceptance and unavailable source inputs must be reported separately from fixture checks.

### Learning planning implementation — 8 December 2026 — verified flows; institutional data gates outstanding

- Task / human owner / branch: all seven agreed planning areas / current requester / Hz. Existing pending UI, audit artifacts and attachments preserved. No package/lockfile or SQL schema change; no commit/push/deploy.
- Added learning-planning and academic-rule evaluators, additive JSONB academic results/planning/quiz routes, workload/advisory evidence and independent reviewed-rule overlay. Unknown prerequisites/semester offerings/load policies remain unverified; current overlay is empty pending human/source clarification. Credit counts require student-reported passes, not completion ticks. Deterministic weekly study allocations require sufficient nonoverlapping capacity and complete declared commitments.
- Added five free source-checked entries from requester-approved providers (Microsoft Learn, OpenLearn, Cisco), extended shared cached NLP matching to their published evidence and versioned persisted inputs, archived fixture IDs without remapping histories, and enabled university-first/free-external ordering. Requests to change shared contracts/schema were recorded before edits; requester authorised this sequential integration work.
- Added academic results/credit interface, eligibility/evidence labels, study availability/hours, roadmap milestones and reversible completion. Requester approved three specific source-backed optional practice questions; attempts are completed-only, versioned, bounded and isolated from credits/coverage. No universal understanding/proficiency claim.
- Checks: 33 Node tests passed / 0 failed / 1 legacy API_TEST_URL fixture check skipped; TypeScript/Vite build passed; 4 Python tests passed; handbook verifier passed. New browser checks at 1365/390px passed academic results, reload, credit display, schedule-checked milestones, study availability, rejected overlaps and persisted quiz feedback; related-profile browser regression passed both widths. Browser providers are fixtures. New real-service API runner passed Firebase sign-in/token verification, PostgreSQL persistence, real spaCy/Sentence Transformer outputs, validated Gemini generation, external completion/reversal, and cleaned up its disposable account/student row. npm audit reports 0 vulnerabilities. No live browser Firebase UI claim.
- Debugged: loopback EACCES required running HTTP checks with approved local-network access; old NLP test mock assumed only university IDs and was extended to source-checked resources. Browser wait and explicit accessible select names fixed. Parsing/UTF-8 and stale source/question version guards addressed; failed saves preserve stored data and quiz retry.
- Real input: Intelligent Computing / Software developer / CCA101,CCA102,CCA103,CCA201 returned 13% recorded coverage; four university options and four actual NLP-supported external recommendations. No match was manufactured for the fifth external entry.
- Remaining: second-human handbook rule review and contradictory-source resolution; actual authorised semester/group offering data; combined final browser rehearsal after those inputs. These prevent full institutional eligibility approval, not browsing/draft planning or external study. Stage-by-stage pending/in-progress/verified status and exact commands are in docs/LEARNING_IMPLEMENTATION.md.
- Effects on teammates: restart the main API (npm run dev); no NLP dependency/model/SQL migration required. New source outcomes invalidate old persisted mappings, so a student may need to rerun analysis. Preserve reviewed-rules.json during later imports; do not mark unresolved candidates approved. README/CONTRACTS/data README document the extensions.

### Hz integration — 8 December 2026 — in progress
- Owner: current requester / codex/learning-planning; single worktree, only local attachments untracked. User explicitly authorised merging Hz and resolving overlaps.
- Scope: preserve fixed career-direction/source/related-profile flow; incorporate Hz UI and course-year work; inspect duplicate completed-course/result logic. Shared-contract proposal: courseYears remains year-of-study metadata, academicRecords remains reported result/grade/semester; reconcile selection/results without duplicate skill/credit counting or silent pass awards. No dependency/schema/ID changes.
- Completed integration: fetched origin/Hz at 68c7161 and combined its styling/background sketches/course-year metadata with the learning-planning branch. Resolved App evidence conflict by keeping course code/name plus completion year; retained new planning styles while removing duplicate related-profile CSS declarations. No source catalogue/dependency/schema changes.
- Duplicate-logic findings/fixes: replaced the old course checkbox update with the same changeCourses helper used by remove/year controls; selecting sets the chosen year, deselecting removes stale tags. Replaced repeated completed-ID calculations with completedLearning for coverage, recommendations, mapping review and local/generated-plan prerequisite checks. Explicit failed/in-progress results are consistently excluded; duplicate profile/tracker IDs count once. courseYears is year-of-study metadata; academicRecords is result/grade/semester and remains the only credit-pass ledger. Result updates prune year tags only for removed selections.
- Career-direction preservation: kept the single picker, custom target text, official-source search, combined related-profile feedback, explicit comparison confirmation, source evidence and course-labelled skill evidence. Kept Hz's type=button fix for occupation confirmation. Repaired the incoming header regression so selected related profiles can run analysis; zero-skill catalogue roles cannot misleadingly run analysis. Custom aggregate scoring policy unchanged.
- Verification: 35 Node tests passed, 0 failed, 1 legacy API_TEST_URL check skipped; TypeScript/Vite build passed. Related-profile browser regression passed at 1365/390px with a new assertion/click on the header Run Analysis button; learning browser passed both widths with added completion-year select/deselect assertions, plus credits, reload, roadmap, overlap rejection and practice history. These tests use disposable file-backed identities and mock NLP; no live Firebase/PostgreSQL/Gemini calls were repeated for this merge. Existing real-service verification remains historical evidence, not a claim for this integration.
- Handoff: Hz integration / current requester / codex/learning-planning / App.tsx, styles.css, domain/application completion reconciliation, tests/scripts, CONTRACTS.md and PROGRESS.md plus Hz UI files / conflicts resolved, career flow preserved and completion logic shared / checks above / institutional rule/offerings gates unchanged / restart main API; no push requested.

### Preserve PinkKaito academic-profile layout — 8 December 2026 — in progress
- Owner: current requester / codex/learning-planning; single checkout, attachments untouched. Scope is interface placement only: retain PinkKaito programme/year/completed-in picker and year-grouped courses; preserve existing career-direction implementation. Move the additive academic result/credit panel to Learning Plan so it does not replace or duplicate PinkKaito's profile layout. No API, schema, result, source, credit or career contract changes.
- Completed: PinkKaito academic-details/year selector, Completed in picker and year-grouped course list remain; existing career-direction JSX is unchanged. Removed the extra results/credits panel from Academic Profile and retained it on Learning Plan, without deleting result data or changing credits/analysis logic.
- Verification: TypeScript/Vite build passed; learning browser passed at 1365/390px with assertions that the additional results panel is absent from Academic Profile, completion years still work, and result/credit persistence remains available on Learning Plan. Related-career regression uses disposable fixtures; live services not called for this UI-only change. No commit or push requested. README and implementation status updated for panel location.

### Timetable course-time checklist — 8 December 2026 — in progress
- Owner: current requester / codex/learning-planning. Existing unstaged profile-layout work preserved; no other checkout. Scope: show active selected/current-plan university courses without entered times, prefill Add times, distinguish local draft versus saved sessions. Exclude external learning and historical completed courses. One session does not certify a complete lecture/tutorial/lab schedule. UI-only, no API/schema/source changes.
- Completed: added Course times checklist above the weekly grid, scoped to active saved selections/current-plan university IDs, deduplicated by catalogue ID. Excludes historical completed courses and external resources. Add times pre-fills the code and requires actual start/end input. Exact normalized code/name matching avoids confusing similar course IDs; local draft versus saved current-semester sessions is explicit. One session is not presented as a complete institutional timetable.
- Verification: production build passed; isolated browser check at 1365/390px passed missing-course counts, exclusion of completed/external entries, keyboard Add times, prefilled course, lowercase code matching, unsaved/saved feedback, persistence on reload and missing state after removal, with no browser errors/horizontal overflow. Existing results/credit/roadmap/overlap/practice scenarios also passed in the same runner. API/NLP providers were mocked and file-backed disposable workspaces were cleaned. No live services or additional backend tests needed for derived UI-only state.
- Handoff: timetable course times / current requester / codex/learning-planning / App.tsx, TimetableCourseChecklist.tsx, styles.css, browser runner, README, PROGRESS.md / missing times and shortcuts available / checks above / does not infer complete session coverage or verified offerings / no storage contracts changed; no commit or push requested.

### Timetable requirements follow saved programme/year — 8 December 2026 — in progress
- Owner: current requester / codex/learning-planning. Extend course-time checklist to every course explicitly listed for the saved programme/current year in the handbook advisory study-plan metadata, plus additional active choices. Same-year courses remain listed even if recorded completed; historical courses outside that year remain excluded. No inference from course-code digits, other majors or unspecified electives. Advisory year listing is separate from verified semester offerings. UI-only use of existing planningEvidence; no API/schema change.
- Completed: course list now derives from saved profile programme/year using each course's same-programme planningEvidence suggestedSemesters.year. Every individually listed current-year course is included regardless of recommendation selection, plus active additional selected/current-plan courses. Shared-course metadata from other majors is not used; no year inferred from code digits, and unspecified electives are not fabricated. Same-year curriculum courses remain visible even if completed; historical completions outside the year and external resources are excluded. Panel labels saved year/programme, source/advisory basis and both-semester scope.
- Verification: TypeScript/Vite build passed; disposable fixture browser checks at 1365/390px passed all seven Intelligent Computing Year 2 handbook IDs without separate selection, missing-time counts, saved sessions, draft/removal handling and explicit exclusions. Saving Academic Profile as Year 3 changes the checklist to that programme's Year 3 IDs plus the additional selected course, excludes old Year 2-only courses and persists on reload. Existing result/credit/practice/overlap flows also passed; no browser errors or horizontal overflow. No backend code or storage changed, no live service calls, no commit/push requested. Authorised current-semester offerings remain an independent unresolved input.

### Academic results placement correction — 8 December 2026 — in progress
- Owner: current requester / codex/learning-planning. Latest request supersedes the earlier panel relocation: put result/grade/credit entry back under Academic Profile, below PinkKaito's completed-course controls. Career direction and timetable/year behaviour remain untouched; no API/state/credit changes. Preserve other pending edits and attachments.
- Completed/handoff: academic results/credits panel restored below completed courses in Academic Profile and removed from Learning Plan. PinkKaito year controls, career-direction JSX (comparison against HEAD passed), stored results and timetable-year logic unchanged. Build and desktop/phone fixture browser checks passed result/credit save/reload, panel presence/absence, timetable year changes, capacity, practice and overlap flows; no console errors/overflow. No backend changes/live-service tests, commit or push. README and implementation tracker corrected; earlier relocation entries retained as history.

### Side-by-side academic panels — 8 December 2026 — in progress
- Owner: current requester / codex/learning-planning. UI layout only: Completed courses left, Academic results & credits right, shared panel padding and grid gap; stack on narrow screens. Preserve existing unstaged timetable/profile work and attachments. No data/API/career/year behaviour changes.
- Completed/handoff: Completed courses and Academic results & credits share a two-column academic-records-grid on desktop, using the same existing panel padding and responsive grid gap. Course picker/list stack within the left panel to avoid cramped nested columns. Panels stack on narrow screens. Career direction, year controls, result data and timetable logic unchanged.
- Verification: production build passed; desktop 1365px and phone 390px fixture browser checks passed explicit panel count, equal padding, horizontal alignment/column gap on desktop and stacked alignment/row gap on phone. Visually inspected desktop capture. Existing selection/year, results/credit save/reload, roadmap, timetable-year requirements, add/save/remove times, overlap and practice flows passed with no browser errors/overflow. No backend/live-service checks needed for CSS/container-only changes. Documentation updated; no commit/push requested.

### Cross-page consistency audit — 8 December 2026 — in progress
- Owner: current requester / codex/learning-planning; preserve other unstaged UI/timetable work and attachments. Findings/status in docs/CONSISTENCY_AUDIT.md. Shared contract proposal recorded there: additive derived activity summary/workload and plan update flag, shared completion reconciliation and reuse valid mappings on completion; no schema/dependencies/IDs changed. User authorised fixing demonstrated inconsistencies across the journey.

- Completed cross-page fixes: one activitySummary/current plan set now drives toolbar counts, roadmap milestones, workload and planned credits; generated-only rows have a Start tracking action. Existing passed/completed courses no longer double-count planned credits. Known university SLT/provider duration populate hours/help, estimates explicitly override, and unsaved totals preview drafts separately from saved checks. Completed milestones remain visible; completed-only plans no longer demand availability.
- Completion/result updates reuse valid persisted input-versioned NLP mappings, update coverage locally and preserve plan order instead of triggering NLP/Gemini regeneration. Stale mappings permit the learning save with a Run Analysis message. Choice removal prunes plan rows; changed choices mark order needing refresh. Readiness labels are now Gemini roadmap / Local preview, separate from schedule-checked.
- Result/profile contradictions now return an actionable validation error rather than silently showing conflicting completion/credits; result changes reconcile existing tracker statuses. Programme switches archive/restore nonshared results rather than discarding grades. Overview uses derived completed course IDs. Timetable edits clear the complete-commitments declaration, and dashboard/timetable checks include saved/current-year courses beyond recommendations.
- Draft records/availability survive unrelated successful mutations; navigation asks before discarding unsaved form edits, and beforeunload includes them. Result saves cannot overwrite an unsaved academic profile draft. Career-direction controls and year-based course/time requirements preserved.
- Verification: 39 Node tests passed, 0 failed, 1 legacy API_TEST_URL check skipped; production TypeScript/Vite build passed. Desktop/phone learning browser passed shared counts, correct 120-hour defaults, selected-plus-generated workload, draft persistence across quiz save, rejected discard, result/credit reload, practice history and timetable year/add/save/remove/overlap flows without browser errors/overflow. Related-career browser passed both widths. Browser providers mocked/file-backed; separate real Firebase/PostgreSQL/NLP/Gemini API journey passed with disposable-account/student-row cleanup. Newly reproduced empty/completed planning crash fixed and regression added; false browser font-load timeout separated from product errors.
- Handoff: consistency audit / current requester / codex/learning-planning / application.js, learning-planning.js, App.tsx, LearningPlanning.tsx, new consistency tests, browser runner, CONTRACTS/status/audit docs / cross-page state linked and fixtures/live journey verified / remaining institutional data gates unchanged; no universal proficiency or registration claim / restart main API; no dependencies/schema change or commit/push requested. Details and statuses: docs/CONSISTENCY_AUDIT.md.
- Additional display cleanup: completed activities with neither an available practice check nor attempt history no longer get a separate empty "No reviewed practice questions" card; completion remains in the activity list. Reviewed checks and saved feedback remain visible.

### Synchronise academic selection/result columns — 8 December 2026 — in progress
- Owner: current requester / codex/learning-planning. Use live profile course selections for the primary results list, retain other stored/planned results in a separate disclosure, label saved credit totals and preview missing-result count. Preserve grades and career direction. Necessary contract extension: optional course selection/courseYears in the existing revision-protected academic-records mutation, saved atomically with results so the columns cannot overwrite each other or require contradictory save ordering. This extension cannot change career/programme/year; other academic-detail edits must save first. No SQL/dependency changes.
- Completed: primary result rows now use the same live course selection as the left panel; add/remove updates both immediately. Other saved/planned results remain in a separate disclosure without erasing grades. Unconfirmed count follows current selections/edited results, while passed/planned credits are explicitly labelled saved. Result save can atomically commit course selection/year tags with results; career/programme/year fields are not accepted by this extension, and contradictory passed removals fail with an actionable error.
- Layout: the desktop grid now stretches both panels to equal height with existing equal padding/gap; phone layout still stacks. Career direction, year controls and prior pending timetable changes preserved.
- Verification: build passed; 39 Node tests passed, 0 failed, 1 legacy API_TEST_URL test skipped. Added API assertions for atomic selection/year/result updates, invalid-ID rollback and preserving an unselected record. Desktop/phone browser checks passed immediate add/remove row synchronisation, equal desktop heights/padding/gap, mobile stacking, result save/reload, workload/timetable/quiz regressions with disposable fixture services. No live providers needed for this extension. No commit or push requested.

### Reset academic profile — 8 December 2026 — in progress
- Owner: current requester / codex/learning-planning. Add confirmed Reset profile action and revision-protected POST /api/profile/reset. Clear active academic details/results (including programme result archive), career/source/comparison selections, analysis/progress snapshots and generated plan; retain identity, timetable, saved activities/completion/quiz history and study availability. Explicit confirmation states the boundary. Additive endpoint only; no schema/dependencies, preserve all pending work.
- Completed: Reset profile button beside Save & analyse, with explicit confirmation describing cleared versus retained records. POST /api/profile/reset clears only the documented profile/results/career/derived fields; normal identity/revision transaction applies and there are no provider calls. Successful response clears local profile/year/result drafts. Cancellation and stale requests preserve data; timetable, saved learning/completion/practice and study availability retained.
- Verification: 39 Node tests passed, 0 failed, 1 legacy API_TEST_URL test skipped. Reset HTTP assertions cover stale revision rollback, empty profile/results/analysis/plan/snapshots, retained timetable/activities/planning and reload. Desktop/phone fixture browser checks cover cancel, confirm, default/empty fields and persistence, alongside prior selection, result, timetable and practice flows. Build passed. No live accounts reset, no commit/push requested; restart the main API for the new endpoint.

### Branded confirmation dialogs — 8 December 2026 — in progress
- Owner: current requester / codex/learning-planning. Replace browser confirm() for reset and unsaved-change navigation with the same styled accessible modal using existing panel/buttons/tokens. Preserve confirmation wording and scope, keyboard focus trapping, Escape cancel and focus restoration. No API/data change; existing timetable popover already uses app styling. Browser-owned beforeunload warnings cannot be custom styled and remain for closing/reloading unsaved work.
- Verified: reset and unsaved-change navigation now share a styled modal with existing panel, typography, neutral Cancel and gold action buttons. Initial focus goes to Cancel; Tab/Shift+Tab wrap between actions, Escape cancels, and focus returns to the trigger. No browser alert/confirm/prompt calls remain in web source; browser-owned reload/close warnings remain unchanged.
- Checks: web build and git diff --check passed (line-ending warnings only). Disposable fixture browser checks passed at 1365px and 390px: reset cancellation/confirmation/reload, focus trapping/restoration, unsaved navigation cancel/discard, plus existing academic/timetable/planning/practice flows. Visually inspected both dialog sizes. One run hit a temporary Windows fixture-file rename lock; a fresh complete run passed. Providers were fixture/mocked, with no live account reset.
- Handoff: branded dialogs / current requester / codex/learning-planning / ConfirmDialog.tsx, App.tsx, styles.css, verify-learning-planning.cjs, PROGRESS.md / no API, dependency or shared-data changes; preserve all earlier pending work. No commit or push requested.

### Saved workspace JSON error handling — 8 December 2026 — verified
- Owner: current requester / codex/learning-planning. Frontend now parses response text explicitly and reports the failing API route and HTTP status when the server returns non-JSON, replacing the opaque browser JSON parser message. No storage or API contract changes.
- Verification: web TypeScript/Vite production build passed. Local `/api/config` responded HTTP 200 JSON; unauthenticated diagnostic `/api/workspace` returned the expected JSON 401, without reading or changing saved student data. The screenshot's original response could not be reproduced against this running local API, so the precise source of that specific non-JSON response remains unconfirmed; the new message will expose its endpoint/status on retry.

### Reset endpoint 404 message — 8 December 2026 — verified
- The reset endpoint is present in the current API source at `services/api/src/application.js`. A 404 from the running app indicates the process serving port 4000 is an older server or the wrong API instance. Updated frontend feedback to identify the missing route and instruct a backend restart.
- Verification: web production build passed. Restart the API process (or stop and rerun `npm run dev` if using the combined launcher) to load the endpoint.

### Academic year limit — 8 December 2026 — verified
- Owner: current requester / codex/learning-planning. Limited the study-year selector, completion-year choices and API validation to Years 1–4. Updated CONTRACTS.md so the persisted profile rule matches the app. Handbook timetable filtering already reads the selected year and remains unchanged.
- Verification: TypeScript/Vite production build passed. API test suite was not run.

### Clarify retained course rows after profile reset — 8 December 2026 — verified
- Owner: current requester / codex/learning-planning. Other result rows also include course activities intentionally retained by Reset profile. Updated the note to distinguish those retained activities from the completed-course selection and explain why their result fields remain.
- Verification: TypeScript/Vite production build passed. No saved student data was inspected or changed.

### Select all available recommendations — 8 December 2026 — verified
- Owner: current requester / codex/learning-planning. Added a Recommendations-tab action to select all currently displayed eligible opportunities while preserving existing selections. Ineligible options remain unavailable. The existing save-to-update-learning-plan flow remains in effect.
- Verification: TypeScript/Vite production build passed.

### Static career catalogue source audit — 8 December 2026 — in progress
- Owner: current requester / codex/learning-planning (single checkout; preserve all pending unstaged work and attachments). Documentation/review task only: audit the 30 careers and 31 skills in `services/api/src/catalogue.json` against their cited official sources using bounded read-only public eMASCO requests. Output is a review list in `docs/CAREER_CATALOGUE_AUDIT.md`. No runtime catalogue, ID, schema, API or dependency changes; any proposed catalogue edits are recorded for the integration owner (A) and data owner (C) to agree first.

- Learning Plan skill tree, owner current requester, branch codex/learning-plan-skill-tree. Reuse existing catalogue mappings, activity status and course results.
  - Implemented catalogue-based USM course groups and per-outcome evidence beside a searchable external skill tree with a list view. External completion supports double-click, a visible button and undo. Completing a generated activity first tracks it with the existing API and uses the returned revision to save completion. The tree links skills to resources. The external catalogue has no course-to-course prerequisite IDs.
  - Verified: production web build and git diff --check passed. Browser fixture passed at 1365px and 390px for track layout, external search and view toggle, CLO skill evidence, completion/undo, generated activity tracking and recalculated coverage. Used mock NLP and disposable file-backed workspaces.
- Replace the external list-style tree with a connected diagram. Owner: current requester. Branch: codex/learning-plan-skill-tree. Keep the existing workspace and completion APIs.
  - Verified the connected root, skill and course nodes in the production build and with desktop and phone browser fixtures. Search recomputes the nodes and arrows, Enter opens course details, and double-click completion, undo and skill coverage updates passed. Inspected both layouts. No API or storage changes.
- Interactive diagram nodes. Owner: current requester. Branch: codex/learning-plan-skill-tree.
  - Root shows all visible resources, skill shows its resources, and course opens its details. Shared React node buttons and browser-rendered SVG connections handle the diagram. No API changes.
  - Verified web build, diff check and desktop/phone browser fixtures for root keyboard activation, skill selection, course details and completion/undo. Fixture data and mock NLP only.
- Owner current requester, codex/learning-plan-skill-tree. Explicit List/Skill tree view switch and circle-perimeter arrow connections in progress.
- Verified List and Skill tree pressed states, round-trip switching, and arrow endpoints against rendered circle boundaries at desktop and phone widths. Web build and browser fixtures passed, including existing completion and keyboard flows. Mock NLP and disposable storage used.

### Hz-first review and staged integration — 15 December 2026 — pending
- Human owner: current requester, via this agent. Branch: codex/hz-first-integration, created from fetched origin/main 3bfe597. Review Hz PR #8 at 527dd53 before integrating Elson PR #2 at a8a0d7d. Current checkout has no product changes. Existing Elson review PROGRESS edits preserved in stash named preserve Elson review progress before Hz-first integration; review documents and attachments retained.
- Order: inspect the Hz PR commit graph, separate original changes from inherited main/merge commits, review each unique change against its parent, and exercise affected UI and logic. Hz also modifies prerequisite rules, saving and failed-course recommendation filtering, so those are part of the review. Check career direction, completion/results, timetable, recommendations and learning tree before accepting the Hz baseline.
- Then inspect Elson new fixes 995bf73 and a8a0d7d against prior review findings, and stage necessary nonduplicate changes in dependency order. Preserve Hz UI while reconciling shared API/data contracts; do not blindly cherry-pick merge commits or reapply already integrated changes. Run relevant checks after each accepted slice and the complete journey on the combined result.
- Verification/status: Git fetch and branch/base checks completed; product tests not run for branch creation. Hz commit review, Elson fix verification and integration checks pending. No commit, push or remote merge requested/performed.

### Hz commit 1 — a9fa70c — 15 December 2026 — applied and checked
- Owner: current requester / codex/hz-first-integration. Applied only HanZheng commit a9fa70c (parent is main 3bfe597) as be7ff30, without conflicts. PR #8 also contains LAU/ui-redesign ancestry; this first step follows Hz author branch commits, not that separate side branch. Preserved local review notes and attachments.
- Changes: five-tab navigation; semester timetable embedded in Academic Profile, overview setup checklist and timetable shortcut, profile columns and denser matching/recommendation/learning cards, responsive track layout. Four frontend files; no backend/schema/dependency changes. Prior extra result section remains at this intermediate commit.
- Checks passed: web production build; 39 Node tests, 1 optional API_TEST_URL skip; disposable browser at 1365/1920/390px for five-tab navigation, embedded timetable add/save/reload and external List/Skill tree switching, no page errors or page-level horizontal overflow. Temporary harness needed updated navigation mounting/message selectors before passing. Mock NLP/file-backed disposable users; no live Firebase/PostgreSQL/Gemini. Screenshots under tmp/hz-first-*.png.
- Next: requester reviews this intermediate UI; next Hz author commit is 521edcf. No later Hz/LAU/Elson changes integrated or remote push performed.

### Hz commit 2 — 521edcf — 15 December 2026 — applied and checked
- Owner: current requester / codex/hz-first-integration. Applied 521edcf as ae11b34 without conflicts; local notes/attachments preserved. Five frontend files; backend/schema/dependencies unchanged. Much of App.tsx diff is formatting/reordering.
- Behavior: Overview prioritises readiness/continue-learning; academic details and career direction return to top columns with course/results sections full width; USM/external learning gain bordered track cards and ordered category groups. Timetable Course times becomes an automatic current-year checklist, hides profile-completed courses, removes per-course Add times buttons and drops extra selected courses outside the current handbook year. Timetable save remains separate. Sketch stroke and border styling strengthened.
- Review observation to preserve: the new core-courses label is broader than its code filter (all current-year handbook IDs, no core-category check), and extra selected/planned courses are no longer in the checklist. These are functional display changes, not merely CSS; user review pending. No fix made.
- Checks passed: TypeScript/Vite build; 39 Node tests, 1 API_TEST_URL skip; isolated browser 1365/1920/390px for embedded timetable add/save/reload, five-tab navigation and external List/Skill tree, no page errors/page-level overflow. File-backed disposable identities, mock NLP, no live Firebase/PostgreSQL/Gemini. No full eligibility/real-schedule claim.
- Next Hz author commit eae5520 remains unapplied. No push/remote merge.

### Hz commit 3 — eae5520
- Owner is current requester on codex/hz-first-integration. Applied as de70a82 without conflicts. App.tsx, TimetableGrid.tsx and styles.css add session deletion, course colors, filtered suggestions, anchored editor, full-cell slots and an evening range selector.
- Web build and disposable browser checks passed at 1365, 1920 and 390px for timetable add/save/reload and tree switching. Mock NLP and disposable file storage. Delete, colors and evening settings were inspected in code. Live services were not exercised.
- Current requester / codex/hz-first-integration, after de70a82. Separate academic profile saving from analysis. Update the profile API behavior, button and demo instructions. Changed analysis inputs will invalidate current results and require Run Analysis. Keep the existing related career discovery flow.
- Completed the Save profile change on codex/hz-first-integration for the current requester. The profile API saves edits and invalidates coverage when relevant inputs change. Run Analysis recalculates coverage. Updated README, contract and HTTP expectations.
- Verification passed: 39 Node tests, 1 optional HTTP skip, production web build, and keyboard Save profile in the disposable browser fixture at 1365, 1920 and 390px. Fixtures used mock NLP and local storage. Live providers were not exercised. Restart the API to load the updated save behavior.
- Current requester / codex/hz-first-integration. Remove the separate results section. Reset now clears all saved workspace data under the existing revision contract. Account identity stays active. Existing save-only edits are part of the current checkout.
- Removed the extra results disclosure. The main editor displays selected completed courses and keeps previously saved records in its save payload. Reset restores the initial workspace, retains the signed-in identity and advances the revision. The UI clears local timetable preferences and resets saved selections and drafts on success.
- Passed 39 Node tests with one optional HTTP skip, web build, and disposable browser confirmation/reset/reload at 1365, 1920 and 390px. Mock NLP and file-backed workspaces were used. Restart the API for the new reset behavior.
### Hz redesign merge — f3d1d28
- Current requester / codex/hz-first-integration. Applied as 493d34b relative to eae5520, the Hz parent. Brings in the redesigned workspace, combined coursework and grade display, timetable and study-block overlap feedback, and non-enforcing prerequisite evidence. Recommendations omit passed and ongoing courses.
- Resolved the frontend conflicts with the prior local edits. Save profile sends only the profile request. Save grades remains separate. Full workspace reset remains revision checked. Merely planned activities do not create grade rows.
- Checks passed: 41 Node tests, one optional HTTP skip, production build and disposable browser checks at 1365/1920/390px for Save profile, reset and reload. The original add-session selector no longer matched, so this run did not recheck adding sessions. Used mock NLP and file-backed student fixtures.
- Current requester / codex/hz-first-integration. Fix recommendation checks to use actual recommended USM courses. Semester sessions are entered by the student. No API contract change.
- Recommendation checks and Overview counts now use actual recommended USM courses. With none, the timetable displays an empty state without a conflict badge or save-to-check prompt. Web build and disposable browser checks passed at 1365, 1920 and 390px with saved activities and no recommendations. No live services used.
### Hz 76f56e4 integration
- Current requester / codex/hz-first-integration. Applied as 3109a55. Kept the unified academic save for profile and grade edits with no automatic analysis, full workspace reset, and recommendation-only timetable checks. The layout puts checks alongside the schedule and defaults Learning Plan to active work.
- Build and 41 Node tests passed with one optional skip. Disposable desktop and phone checks passed for Save profile, reset and recommendation empty state. Mock NLP and file storage were used. Unified grade editing was inspected in code and not separately exercised in the browser.
- Current requester / codex/hz-first-integration. Allow selection saves to discard retired saved IDs while rejecting newly submitted unknown IDs. Expose the existing plan refresh state after analysis and in Learning Plan.
- Saving recommendations now removes retired saved IDs with advance notice while rejecting newly submitted unknown IDs. Analysis success reports when the roadmap still needs a refresh and links to Learning Plan. The plan keeps a visible refresh notice until updated.
- Passed 41 Node tests with one optional skip, production build and disposable browser checks at 1365/1920/390px for saving with a retired ID and the stale plan banner. Browser used mocked NLP and file storage. Live providers and the post-analysis toast were not exercised.
- Current requester / codex/hz-first-integration. Add page-level refresh controls. Extend POST /api/analyze with optional regeneratePlan:false so Recommendation refresh recalculates skill gaps without rebuilding the saved plan.
- Added Refresh recommendations and Refresh learning plan in page headers. Recommendation refresh reruns analysis and flags a retained plan. Plan refresh uses Gemini when configured or the local preview otherwise. Build, 41 Node tests with one optional skip, and keyboard browser checks passed at 1365/1920/390px. Browser used mock NLP and local file storage. Live Gemini was not exercised. Restart the API to load the optional analysis flag.
- Current requester / codex/hz-first-integration. Remove the duplicated numbered roadmap list from the Learning Plan. The grouped activity view already provides tracking, status and completion actions.
- Removed the numbered roadmap list beneath What needs checking. Capacity, scheduled study blocks and practice stay in that panel. Activity cards and the skill tree handle tracking. Build and isolated browser checks at 1365/1920/390px passed. No API or stored records changed.
- Current requester / codex/hz-first-integration. Remove the What needs checking disclosure from Learning Plan. The plan still uses readiness checks for its status and study allocations.
- Removed the disclosure and its redundant draft note. Production build and disposable browser checks at 1365/1920/390px passed. Study availability still displays, with mock NLP and file-backed identities.
- Current requester / codex/hz-first-integration. Refresh learning plan will limit pending items to saved eligible recommendations and preserve completed or ongoing learning. Add optional savedRecommendationsOnly to POST /api/plan.
- Refresh and local preview now use saved eligible recommendations only. Successful refresh removes stale pending choices while retaining active and completed learning. Provider failures preserve the saved plan. Build, 41 Node tests with one optional skip, and disposable browser checks at 1365/1920/390px passed. Live Gemini was not exercised.

- 16 December 2026 — Owner A (integration), `codex/hz-first-integration`: integrate Hz retake rules. Recommendations and pending plan entries exclude courses with recorded failed prerequisites from approved rules. Compulsory retakes stay visible from academic records. No schema change.
- Retake verification: API tests 42 passed and 1 skipped. Web build passed. Approved USM prerequisite rules are currently empty, so dependent-course blocking was verified with a fixture. Browser and live-provider checks were not run.
- Owner A (integration), codex/hz-first-integration. Restore the opaque surface of the shared confirmation dialog.
- Reset dialog verification: web build passed. Browser and keyboard checks were not run.
- Owner A, codex/hz-first-integration. Add space between the career picker label and its focus outline.
- Career picker verification: web build passed. Browser checks were not run.
- Owner A, codex/hz-first-integration. Limit generated learning plans to saved activities and show an empty state until selections exist. Preserve required retakes and ongoing records.
- Saved-selection verification: 42 API tests passed, 1 skipped, and web build passed. An HTTP fixture verified an empty plan before saving and exactly the saved course afterward. Browser and live-provider checks were not run.
- Owner A, codex/hz-first-integration. Cherry-picked Elson CI commit 445b1aa as f5578b2. Workflow only. Local API tests passed (42 passed, 1 skipped) and web build passed. GitHub Actions has not run.
- Owner A, codex/hz-first-integration. Shorten the timetable save label and update browser selectors.
- Timetable label verification: web build passed. Browser checks were not run.
- Owner A, codex/hz-first-integration. Integrated Elson NLP launcher and setup notes. Port 8000 was occupied during testing; the launcher loaded the local model and started Uvicorn on 18080 with NLP_PORT.
- NLP health verification: HTTP 200 on test port 18081, with spaCy and embeddings available. Default port 8000 could not bind during the check.
- Owner A, codex/hz-first-integration. Integrate Elson optional practice feedback within the existing learning plan.

## Optional practice result cards — 11 December 2026

Task / human owner / branch: implement approved interactive feedback / Elson / `elson`. Builds on pending radio alignment changes in this worktree. User chose green/red borders and no emojis. Keep question/selection after a successful saved attempt, use server-returned correctness/explanation, add retry/review/done actions, improve practice launch labels and preserve attempt history. No new questions, scoring, API/storage changes or proficiency claims. Verification: API suite 55 passed, 1 skipped, 0 failed; TypeScript/production build and whitespace checks passed. Isolated Chromium with mocked API verified failed-save preservation, server-checked correct/incorrect feedback, green/red selected-answer borders, retained question/choice, disabled submitted radios, retry refetch/reset, provider review URL, Done focus restoration, keyboard access, mobile layout and saved history after reload. Desktop/mobile screenshots visually inspected; corrected a purple checked-border override found during inspection. No actual student writes or live Firebase/PostgreSQL/NLP/Gemini calls. Files: LearningPlanning.tsx, styles.css and this log; previous alignment fix preserved. Refresh web to review. No commit/push requested.


## Optional practice answer alignment — 11 December 2026

Task / human owner / branch: fix radio/answer alignment / Elson / `elson`. Clean baseline, single active worktree. Shared UI files LearningPlanning.tsx and styles.css: exclude radios from text-input sizing, use compact native radios with adjacent wrapped answer text and visible selection/focus. No quiz content, API, data or grading changes. Verification: TypeScript/production web build and diff whitespace checks passed. Isolated Chromium with mocked API verified fixed 18px radios and 12px answer spacing at 1600px/390px widths, no horizontal overflow, keyboard Space/arrow navigation, clickable answer labels and successful answer submission. Desktop and mobile screenshots visually inspected. No API/NLP/data changes, real student writes or Firebase/PostgreSQL/Gemini calls. Files: LearningPlanning.tsx, styles.css and this log. Refresh web to review; no commit/push requested.


## Improvement 3: synthetic demo courses — 10 December 2026

Task / human owner / branch: implement ten approved synthetic computing courses / Elson / `elson`. User approved names, demo years and three demo credits each. Clean tracked baseline; same active worktree. New SYN-* identifiers belong only to a separate synthetic programme in an opt-in generated catalogue; real handbook course records and default catalogue stay unchanged. Demo year/prerequisite assumptions labelled explicitly; no accepted skill mappings or verified offerings invented. UI recognises synthetic metadata for labels. Existing CATALOGUE_PATH loads the generated catalogue; no private environment or real student state changes. Verification: API suite 55 passed, 1 skipped, 0 failed; TypeScript/production build and whitespace checks passed. Synthetic tests verify ten unique labelled IDs, unchanged original records/programmes/resources, programme isolation, year validation, fixture-NLP-derived recommendations, prerequisite-valid local plans and reversible completion. Isolated Chromium with mocked API passed banner/programme/course labels, keyboard selection, year locks, grade save/reload, completed-course exclusion and 390px layout without overflow or page errors; mobile screenshot visually inspected. Real localhost NLP on all 30 synthetic outcome statements returned embeddings available and supported REST API, SQL and version-control matches (phrase/embedding); no accepted mappings seeded or educational-accuracy claim. Separate demo API 4015 and web 5185 started for user review; live catalogue response verified ten synthetic records using a disposable dev-session header. Builder output remains ignored; source catalogue hash/content unchanged. No real student writes, Firebase/PostgreSQL/Gemini calls or private-env changes. Files: data/synthetic/*, builder script, synthetic tests, App.tsx, shared course-year helper/types, CONTRACTS and this log. Demo instructions in data/synthetic/README.md. Node available is 26.9.0 rather than pinned 24.23.0. No commit/push; awaiting user review. No commit/push until user review.


## Improvement 2: previously taken learning — 10 December 2026

Task / human owner / branch: exclude completed/ongoing items from Learning Opportunities / Elson / `elson`. User approved this improvement and explicitly confirmed below-C grades stay unconfirmed. Same active worktree, clean tracked baseline. Shared change: completion considers passed academic records independently of checkbox/tracker sync; failed/ongoing records override stale completed flags. Browse recommendations exclude ongoing items, while generation/validation retains ongoing work in plans. Add `retake` metadata and visible retake label for failed courses; no data deletion, grade-rule changes, schema or dependency changes. Verification: API suite 53 passed, 1 skipped, 0 failed; TypeScript/production web build and whitespace checks passed. New unit tests cover each completion source, authoritative failed/ongoing overrides, unknown-grade semantics and ongoing-work preservation in plan generation/validation. Disposable HTTP regression covers ongoing→failed→passed→failed→unknown changes and reloads without provider calls or dropping the saved plan. Isolated Chromium with mocked API passed completed/ongoing exclusion, retake label, keyboard selection, reload/status changes and 390px layout with no horizontal overflow or page errors. No real student data or live Firebase/PostgreSQL/Gemini calls. Files: domain.js, application.js, App.tsx, taken-learning unit tests, consistency HTTP tests, CONTRACTS and this log. Restart API and refresh web to review. No commit/push; improvement 3 untouched. No work on synthetic-course improvement 3.


## Improvement 1: single grade selector — 10 December 2026

Task / human owner / branch: remove redundant Result control / Elson / `elson`. User approved this improvement only; no commit/push or work on improvements 2/3. Single Grade selector carries unknown/ongoing choices, preserves legacy records and derives result for changed grades. Shared grade vocabulary adds handbook D− (IC PDF page 33 / printed 26). Grade-only conversion uses A–C as passed, F as failed and C−/D+/D/D− as unconfirmed until course-specific passing requirements are reviewed; do not infer graduation eligibility from grade points. Preserve existing saved records, including reported passes/failures without grades or differing from this conservative conversion. Existing result/grade API shape remains compatible; no schema migration. Verification: API suite 50 passed, 1 skipped, 0 failed; TypeScript/production build and whitespace checks passed. New grade-choice tests cover high/low-grade conversion, invalid inputs, D− acceptance, no unconfirmed earned credits and legacy preservation. Real disposable HTTP tests verify B/F/ongoing/D− save and reload, credits and prior rollback/isolation checks. Isolated Chromium with mocked API passed absence of Result selector, legacy passed-without-grade semester edit, B/F/ongoing/D− save/reload, keyboard focus order and 390px layout without overflow or page errors; mobile screenshot visually inspected. No real student writes or Firebase/PostgreSQL/Gemini calls. Files: LearningPlanning.tsx, shared/academic-grades.*, learning-planning.js, academic-rules.js, grade and HTTP tests, CONTRACTS and this log. Teammates: restart API for D− support and refresh web. Improvement 1 ready for user review; not committed/pushed. Improvements 2/3 untouched.


## Strict completed-course year selection — 10 December 2026

Task / human owner / branch: constrain completed-course years / Elson / `elson`. User explicitly chose a strict application lock after reviewing handbook ideal-plan/advisor-adjustment limits. Sources: supplied PDFs under outputs/programme-books, study-plan tables at PDF 61–63 (SE/Infrastructure) and 62–64 (Intelligent Computing), existing audited programme-specific studyPlanEntries. Shared change: new selections/date edits require a known plan year no later than current study year; existing unchanged saved records are retained, not reinterpreted. Ambiguous/missing placements unavailable for new completion selections. No claim of an institutional ban on repeats/advisor adjustments. Prior NLP launcher changes preserved. Verification: API suite 47 passed, 1 skipped, 0 failed; four NLP catalogue tests passed; TypeScript/production web build and diff whitespace checks passed. Isolated Chromium with mocked API passed Year 1 future-course blocking, Year 2 matching picker options, disabled completion-date options, preserved Year 1 history, keyboard opening and 390px mobile layout with no horizontal overflow or page errors. Test fixtures previously using unsupported course years were corrected. Source PDF text read with bundled pypdf; no new prerequisite rules inferred. Files: shared/course-years.*, App.tsx, domain.js, two API test files, CONTRACTS and USM README plus this log. Teammates: restart API and refresh web; unknown placements (including code conflicts and unassigned SE electives) stay unavailable until sourced/reconciled. Existing NLP launcher edits are separate and retained. No commit/push or real student writes; Firebase/PostgreSQL/Gemini not exercised in these checks.


## Reliable local NLP startup — 10 December 2026

Task / human owner / branch: start NLP alongside local development and recover crashes / Elson / `elson`. Claimed before edits; no tracked overlapping work. Change scripts/dev.js and scripts/dev-nlp.js; document startup and shutdown. No API, data or dependency changes. No listener on port 8000 at diagnosis. Verification: Node syntax and whitespace checks passed; simulated child-process lifecycle verified three-service startup, shutdown propagation, three-retry limit and cancellation on shutdown. Real NLP started with localhost/network access outside the restricted sandbox; /health reports embeddingAvailable:true and a synthetic /match returned supported database evidence with semantic similarity 0.6005. No student workspace writes or Gemini calls. NLP currently running separately to restore the existing app; future full starts use npm run dev without a duplicate NLP process. All changes uncommitted; unrelated research note preserved. This is terminal-scoped supervision, not OS login startup or availability while asleep.
- Integration check: passed wrong answer, correct retry, feedback focus, Done focus restoration, source link and reload persistence at 1365px and 390px with disposable file-backed data. Web build passed.
- Owner A, codex/hz-first-integration. Move optional practice into Completed activities below the existing learning tracks.
- Completed activities verification: web build passed. Disposable Edge checks at 1365px and 390px confirmed the separate section excludes the pending course, opens practice, supports retry and focus restoration, and retains the result after reload. Fixture API and mocked NLP were used.
- Owner A, codex/hz-first-integration. Restrict Completed activities to saved Learning Plan completions.
- Verified at 1365px and 390px with disposable data: prior academic course and pending activity are absent, and the completed plan activity still supports quiz retry and persisted results. Web build passed.
- Owner A, codex/hz-first-integration. Preserve scroll position on quiz retry.
- Quiz retry scroll verification passed in Edge at 1365px and 390px using the disposable API fixture. Web build passed.
- Owner A, codex/hz-first-integration. Move recommendation reset beside Select all and remove the bottom selection bar.
- Recommendation controls: web build passed. Browser checks were not run.
- Integration checkpoint: 42 API tests passed, 1 skipped, and production web build passed. Preview commit 0e347ec remains pending review; e1a4ef7 is skipped.
- Owner A, codex/hz-first-integration. Integrate Elson selection preview as a read-only calculation from confirmed eligible recommendations.
- Selection preview verification: 43 API tests passed, 1 skipped; production web build passed. Disposable Edge checks at 1365px and 390px verified that unverified selections are excluded, toggling preserves saved state, and saving adds the chosen activity to the plan. Eligibility labels were supplied by the browser fixture.
- Owner A, codex/hz-first-integration. Show selection coverage as skill pills above the recommendations list.
- Coverage pills verified in disposable Edge fixtures at 1365px and 390px. Checked placement, addressed and unaddressed states, and save behavior. Web build passed.
- Owner A, codex/hz-first-integration. Update preview pills immediately for selectable recommendations, including those awaiting eligibility checks.
- Preview verified before save in Edge at 1365px and 390px. Unit test and web build passed. Explicitly ineligible recommendations are excluded.
- Owner A, codex/hz-first-integration. Integrate completed and ongoing recommendation exclusions while retaining tracked work and compulsory retakes.
- Recommendation exclusion verification: 46 API tests passed, 1 skipped; web build passed. HTTP fixture verified ongoing and completed external learning are absent from Recommendations, and plan refresh retains an ongoing activity and required retake. Coverage pill files were preserved.
- Owner A, codex/hz-first-integration. Clarify current study year and keep the timetable checklist scoped to the saved programme and year.
- Current year checklist verified with disposable Edge profiles at 1365px and 390px: saving Year 1 replaced Year 2 rows and kept completed CCA101 out. Web build passed.
- Owner A, codex/hz-first-integration. Integrate combined NLP startup from Elson with service reuse and port override.
- Combined startup verified using npm run dev on isolated ports: real spaCy and embeddings, healthy API reporting NLP ready, and Vite serving the app. Verified standalone NLP reuse and that stopping the combined launcher leaves it running. API fixtures used file storage with auth disabled. 46 API tests passed, 1 skipped.
- Owner A, codex/hz-first-integration. Adapt Elson grade policy while preserving saved results and the current dropdown.
- Grade policy verified: 47 API tests passed, 1 skipped. Edge desktop/mobile verified D-minus saves and reloads as unconfirmed with zero earned credits and C grants credits. Approved prerequisite fixture verified unconfirmed grades block clearance. Saved legacy D pass stayed passed in regression test.
- Owner A, codex/hz-first-integration. Adapt only Elson quiz dismissal from a8a0d7d.
- Quiz dismissal passed in Edge at 1365px and 390px: keyboard Close saved no attempt, restored Quick practice focus, and retry retained scroll position. Web build passed.
- Owner A, codex/hz-first-integration. Adapt the per-course history sync from 995bf73 while preserving grade policy, revision checks and full reset.
- Per-course history verification: 48 API tests passed, 1 skipped. Disposable HTTP test covered hidden grades and statuses, profile year save, stale revision rejection, invalid grade rollback and full reset. Web build passed.
- Owner A, codex/hz-first-integration. Adapt only the browser CI portion of a8a0d7d. Verify the focused scenarios against disposable workspaces before editing the workflow.
- Browser CI verification: Playwright Chromium on Windows passed all six scenarios at 1365px and 390px before enabling the workflow. The fixture uses file-backed test workspaces and mocked NLP. The macOS and Linux jobs have not run locally.
- Owner A, codex/hz-first-integration. Adapt the NLP readiness gate from 995bf73 without importing catalogue or academic changes.
- NLP readiness verification: real NLP fresh startup reported ready before API startup, a foreign listener produced a clear error and stayed running, and reused NLP stayed healthy after the app stopped. Tested on isolated Windows ports with file-backed API and auth disabled. 48 API tests passed, 1 skipped.
- Owner A, codex/hz-first-integration. Adapt the in-progress coverage preview from a8a0d7d without returning ongoing activities to Recommendations.
- In-progress coverage verified in Chromium at 1365px and 390px: after saving and starting Git, it disappears from new Recommendations while Version control stays green and readiness stays unchanged. 48 API tests passed, 1 skipped. Web build passed.

## Saved-plan skill coverage — integration in progress

Owner: local integration reviewer / `codex/hz-first-integration`. Adapt Elson `6e8494f` and `2bcef95` for the current Learning Plan. Proposed additive workspace field `unaddressedPlanSkills` is nullable and derived from the effective career and current NLP mappings. No stored data, dependencies or mutation contracts change. Preserve current selection pills and plan layout. Verification pending.

## Saved-plan skill coverage — verified

Owner / branch: local integration reviewer / `codex/hz-first-integration`. Adapted `6e8494f` with `2bcef95` using the effective career, current NLP mappings and the saved activity set. Added a derived nullable workspace field and a Learning Plan panel with missing-skill pills and a Recommendations link. Known ineligible activities do not contribute. No stored records, readiness scores, credits or dependencies change.

Checks: `npm.cmd test` passed 49, skipped 1 optional HTTP test; `npm.cmd run build:web` passed. `node scripts/verify-current-planning.cjs` passed six desktop/mobile fixture checks including the new saved-coverage display. The browser fixture used disposable local storage and mocked NLP, with Firebase, PostgreSQL and Gemini not exercised. Live provider and deployment checks remain outstanding. Coordinate the additive response field with API/UI owners.

## Learning activities coverage placement — in progress

Owner / branch: local integration reviewer / `codex/hz-first-integration`. Move the saved-plan gap pills into Learning activities. Preserve the existing coverage calculation and navigation. Verification pending.

Learning activities coverage placement verified. The saved-plan gap pills now sit inside Learning activities below its description, with a Recommendations link when gaps remain. The separate panel was removed. Web build and six desktop/mobile fixture checks passed. No API or stored data changes. Browser checks used mocked NLP and disposable local storage; live providers were not exercised.

## Revision-safe Gemini planning — in progress

Owner / branch: local integration reviewer / `codex/hz-first-integration`. Adapt `3ab6a92` and `a35eeb5` for Gemini-only planning. Proposed change keeps provider work outside the student-state transaction and rechecks the revision before saving. Preserve the in-progress Learning activities layout changes. No provider, schema or dependency changes. Verification pending.

Revision-safe Gemini planning verified. `/api/plan`, `/api/analyze` and career retrieval prepare drafts outside the student transaction and recheck the revision when saving. A concurrent save causes HTTP 409 and preserves the newer workspace and prior plan. Gemini remains the only AI provider. The existing Learning activities pill placement was preserved.

Checks: 50 Node tests passed, 1 optional HTTP test skipped, and the web build passed. The new concurrency test used a mocked Gemini response and disposable local storage. Live PostgreSQL, Firebase and Gemini were not exercised. No API response or dependency changes.

## Gemini plan provenance — in progress

Owner / branch: local integration reviewer / `codex/hz-first-integration`. Adapt `8660d86` and the provenance cleanup from `a8a0d7d`. Proposed additive optional `planGeneration` metadata contains provider, model and generation timestamp. Clear it with the associated plan, retain it on failed generation, and preserve current UI work. Verification pending.

Gemini plan provenance verified. Validated plans record and display the Gemini model and generation date. Local previews, reset and cleared plans remove the metadata. Failed generation retains the previous plan and metadata. Legacy workspaces without metadata remain supported.

Checks: 50 Node tests passed, 1 optional HTTP test skipped, web build passed, and six desktop/mobile fixture checks passed including attribution display. Gemini and NLP were mocked for checks. Live Firebase, PostgreSQL and Gemini were not exercised. The optional workspace field is documented in `docs/CONTRACTS.md`.

## Synthetic demo courses — in progress

Owner / branch: local integration reviewer / `codex/hz-first-integration`. Adapt `f96e6d0` and `995bf73` synthetic catalogue support. Label all ten examples, keep official requirements and credit totals unchanged, retain saved demo work when options are hidden, and preserve current strict completion-year policy. Verification pending.

Synthetic demo courses verified. Added ten labelled examples to the runtime catalogue with optional UI visibility, separate demo credit totals, prerequisite checks and NLP-derived matching. Saved demo work remains accessible with the toggle off. Official programme requirements and credit totals are unchanged. Strict completion-year behaviour was preserved. Restart the API and rerun Analysis to refresh the catalogue fingerprint.

Checks: 52 Node tests passed, 1 optional HTTP test skipped, 4 Python catalogue tests passed, web build passed, and eight desktop/mobile fixture checks passed. Browser checks used mocked NLP and disposable local storage. Live Gemini, Firebase and PostgreSQL were not exercised. The runtime adds the examples to NLP matching even when the UI toggle is off, so the first analysis may take longer. See data/synthetic/README.md.

## Demo toggle spacing

Local integration reviewer / codex/hz-first-integration. Added spacing below the Academic Profile demo toggle and kept the Recommendations toggle on its own row. Web build and 52 Node tests passed, 1 optional test skipped. Browser fixture could not start because listening on 127.0.0.1:5173 was denied. No data or contract changes.

## Final Elson P2 integration — in progress

Local integration reviewer / codex/hz-first-integration. Compare a8a0d7d with current code. Preserve existing coverage, provenance, CI and layout. Adapt practice request cancellation and focus handling where missing. No shared API or dependency changes proposed.

Final P2 integration verified. Existing assessment-profile, eligibility, ongoing coverage, provenance and CI changes were retained. Adapted practice cancellation to ignore late responses and restore focus, allowed closing during saves, and moved mobile notifications away from bottom controls. The browser fixture now reserves an available port and checks delayed/failed practice requests.

Checks: 52 Node tests passed, 1 optional test skipped, web build passed, and 8 Chrome fixture checks passed at 1365px and 390px. One earlier browser run timed out saving a selection; the full rerun passed. NLP was mocked and storage disposable. Live Firebase, PostgreSQL and Gemini were not exercised. No API or dependency changes.

## Page header copy cleanup

Removed the five repetitive page subtitles. Programme and semester labels, actions, and functional guidance remain. Web build and eight desktop/mobile Chrome fixture checks passed. No API changes.

Removed the requested explanatory notes and the equivalent synthetic-course note in Recommendations. Timetable, prerequisite and matching behavior remain unchanged. Updated the browser check to verify saved demo courses remain visible. Web build and all eight Chrome fixture checks passed.

Removed the additional requested explanatory notes from Academic Profile, timetable, study availability and Skill-Gap Analysis. Aligned the skill list and coverage summary card at desktop widths, with stacked cards on narrow screens. Added a browser alignment check. Web build passed; all eight Chrome fixture checks passed on rerun after one selection-save timeout.

## Page spacing audit

Reviewed all five pages at 1365px and 390px using disposable browser fixtures and screenshots. Standardized panel/header spacing, timetable spacing and study controls. Hid header sketches where they could sit behind actions. Added page overflow, panel bounds and header-button hit checks.

Verification passed: 52 Node tests, 1 optional skip, web build, 4 Python catalogue tests and 10 browser checks across desktop/mobile. Browser NLP was mocked; live Firebase, PostgreSQL and Gemini were not exercised. No API changes.
