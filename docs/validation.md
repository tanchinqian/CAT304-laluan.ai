# Independent validation report

## Authentication timeout recovery, 3 December 2026

The client now waits for Firebase session restoration before rendering authentication controls. A signed-in user whose workspace fails to load receives a retry screen. API 401 responses sign out the Firebase session. Identity and load-sequence guards prevent delayed loads or mutations from restoring another session's workspace.

The frontend build passed. A disposable live Firebase account verified a simulated network timeout, successful workspace retry, simulated API session rejection with a delayed catalogue response, fresh sign-in and explicit sign-out. The account and isolated PostgreSQL test schema were deleted. This check exercised client recovery from injected failures, rather than waiting for a real token expiry.

## Student workflow validation, 30 November 2026

| Use cases | What passed | Test data and services |
| --- | --- | --- |
| S001–S004 | Registered a disposable Firebase account in the browser, saved a Software Engineering profile with CCA101, reloaded, signed out and signed back in. Verified the saved course in the PostgreSQL row for that Firebase UID. The API rejected an unauthenticated workspace request. All three programme selectors and cross-programme validation passed separate tests. | Live Firebase, PostgreSQL 16, default USM catalogue and local NLP service. Deleted disposable accounts and isolated database schemas after testing. |
| N001–N004 | Submitted each full programme to the model (113, 94 and 97 outcomes). Verified both phrase and embedding matches on a separate input. Confirmed that a real USM course with a pending mapping returns suggestions and leaves readiness unavailable. Verified matched evidence, missing skills and distinct-skill scoring using known mappings. | Actual handbook outcomes and local Sentence Transformer. Scoring checks used labelled test mappings. |
| L001–L005 | Filtered recommendations, checked prerequisites and resource details, saved selections and generated a local plan. A live Gemini call returned a five-activity plan that passed the API's eligibility and ordering checks. A separate simulated invalid response preserved the prior plan. | Isolated sample career and activities for generation. No real student record was sent to Gemini. |
| D001–D005 | Completion raised the test student's coverage from 25% to 75%. Changing the target role recalculated coverage to 50% and retained separate progress histories. Weekly goals, timetable creation, edits, cancellation, deletion, adjacent sessions and group-specific clashes passed. A stale save was rejected and the browser recovered the saved profile. | Browser, Express and PostgreSQL with sample skill mappings and class sessions. |

All 12 Node tests, two Python regression tests, the production frontend build and four browser scripts passed. Desktop and mobile checks covered all six workspace pages. The configured local API started with Firebase authentication, connected to PostgreSQL and reached the NLP service with the model loaded offline.

The previous NLP limit returned HTTP 422 for a valid 113-outcome profile. The service now accepts up to 200 outcomes per request. The local setup also uses the same IPv4 loopback address as the documented Python server.

**Evaluation boundary.** The default USM catalogue still needs reviewed course-to-skill mappings and semester-specific class sessions. Numerical readiness, course recommendations and timetable clashes were verified with test records. Evaluating the accuracy of those results for real students requires the reviewed data.

## Earlier validation

Date: 25 November 2026 (Asia/Singapore).

## Result

The independent agent completed a browser acceptance pass using headless Microsoft Edge through Playwright against frontend http://127.0.0.1:5174, API port4001 and NLP port8001. The pass succeeded with no uncaught browser page errors. This validates the local demonstration workflow; it does not validate live Firebase, PostgreSQL or Gemini accounts.

Reproducible test: `scripts/validate-browser.cjs`. Its default URL is http://localhost:5173 for normal project startup. Set BROWSER_TEST_URL to another runtime URL when needed. Browser launch and navigation are bounded to15 seconds. Install the project's development dependencies and Microsoft Edge before running it.

## Browser flows exercised

| Cases                     | Observed result                                                                                                                                                                   |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S002/S003/S004/N004/D001  | Saved programme, year2, software role and DEMO101; dashboard showed25% coverage. Reload retained programme and selected course.                                                   |
| N001/N002/N003            | Opened Python View Evidence and saw the exact course-outcome sentence. Missing-skills section was visible. Run Analysis showed phrase matching and semantic similarity available. |
| L001/L002/L003            | Completed DEMO101 was excluded from recommendations. External SQL resource details expanded and showed the PostgreSQL provider URL.                                               |
| L005                      | Selected Web services and external SQL resource, saved and verified the score remained25%.                                                                                        |
| D003/D005                 | Marked EXT-SQL Completed. Dashboard updated to75% coverage. Selection alone had not increased coverage.                                                                           |
| L004 local path           | Generated the explicitly labelled local preview. The selected eligible Web services activity appeared as the first plan activity. This is not a live Gemini result.               |
| D004                      | Added CAT304 Monday10:00-11:00 for2026/27-1. Web services retained its named overlap warning. Warnings appeared in timetable, overview and plan/tracker views. Score remained75%. |
| D004 editing/unknown data | Edited the saved session to09:00-10:00 and observed No conflict detected for adjacent intervals. Removed/saved the session and observed Timetable not checked.                    |
| D002/D005                 | Switched to the data-analyst sample role; coverage changed to50% and the chart heading/history represented that career.                                                           |

A desktop1365x900 screenshot and mobile390x844 screenshot were captured and visually inspected together. On mobile, Academic Profile and My Semester Timetable were reachable and document width did not exceed viewport width. Screenshots are ignored local artifacts at `tmp/validation/desktop.png` and `tmp/validation/mobile.png`.

This was a bounded check of the shipped fixture flows. It does not imply a full accessibility audit, physical-device testing, all browsers, all error scenarios or every combination of inputs. Provider URLs were checked in the UI; no external enrolment or certification was attempted.

## Other checks independently executed

- `npm test` at the time of review passed4 tests with0 failures and1 skipped HTTP test. It covered accepted-skill uniqueness/completion status, timetable boundaries and validation, recommendation/plan prerequisite rules, and mocked Gemini validation with old-plan preservation.
- `npm run build:web` passed TypeScript checking and the Vite production build (39 modules transformed).
- The primary implementation agent separately ran the opt-in HTTP integration workflow and live local NLP model checks. See its command evidence for those checks; they are separate from the UI pass.

## Finding corrected during validation

Source review found that local plan generation originally ignored saved selections and Gemini validation did not require selected eligible activities. This was reported to the primary agent. The implementation was corrected to include selected eligible activities and their eligible prerequisites, reject Gemini omission of required selections, and mark old plans as awaiting regeneration when selections change. The final browser pass observed selected Web services in the local plan preview. The primary agent added a regression test for the rule.

The primary agent also corrected timetable warning visibility on the overview and tracker before the final pass. The browser pass verified those displays.

## Browser tooling fallback

The initial CUA in-app browser attempt at localhost:5173 returned ERR_CONNECTION_TIMED_OUT. Native Firefox selection then hung and was aborted. A later CUA retry returned Browser is not available: iab. Playwright/installed Edge was then used successfully for testing this local application. These tool failures were not classified as application defects.

## Setup gates not validated live

- Firebase registration/sign-in, revocation and isolation between real accounts.
- PostgreSQL persistence, row locking and transactions against a running database.
- Live Gemini model access, quota and structured generation. A local preview and mocked test do not validate API credentials.
- Real USM/DOSM catalogue accuracy, accepted skill mappings, actual CLO evidence and semester timetable data. Current records are illustrative.

No .env secrets, service-account credentials or raw Gemini responses were read or included in this report.

## PostgreSQL follow-up — 26 November 2026

After Windows hypervisor startup was enabled and Windows restarted, Docker became available. The primary agent started the project's PostgreSQL 16 container, confirmed its healthy state and the `student_state`/`analysis_history` tables, and configured the ignored local `.env` without displaying credentials. A real save/reload and stale-revision rejection passed through the application's store; only the temporary setup-check record was removed afterward. This follow-up verifies local PostgreSQL storage, not shared cloud deployment or a new independent browser pass with multiple Firebase accounts. Earlier local-file data was preserved and was not automatically migrated.

## Gemini follow-up — 26 November 2026

Using the user's locally configured key, the primary agent listed models and exercised the application's actual generator with illustrative catalogue data in memory. `gemini-3.5-flash-lite` returned HTTP 200. The generated three-activity plan passed the application's ID, relevance and prerequisite-order checks and included both selected sample activities. The tested model identifier was saved in the ignored root `.env`; the API requires a restart to load the setting. The older listed `gemini-2.5-flash-lite` returned 404, demonstrating that listing alone did not establish working generation. No credentials, raw Gemini output or user records were included in logs or committed reports. This verifies one live generator request, not production quotas or a new authenticated browser acceptance pass.

## Sidebar layout follow-up — 26 November 2026

The section navigation now appears in a left sidebar on desktop, with a collapsible menu on narrow screens. Visible branding is lowercase `laluan.ai`; the marketing headline and subtitle were removed. The production build passed. `scripts/validate-layout.cjs` used isolated fixture responses to verify all six navigation views, the sidebar's position to the left of main content, removed hero copy, lowercase wordmark, mobile menu open/select/close behaviour, and no mobile horizontal overflow or uncaught page errors. Desktop 1365×900 and mobile 390×844 screenshots were inspected at `tmp/validation/sidebar-desktop.png` and `sidebar-mobile.png`. This layout check did not access real accounts or make Gemini calls. The full workflow browser script was updated to open the mobile menu before choosing a section.

## Interface copy cleanup — 26 November 2026

Removed the development-catalogue banner, storage/technology footer, workspace-mode label and always-visible NLP implementation status. Skill suggestions are available in a disclosure with their review requirement; source records and sample names remain identifiable. Plan controls use “Generate learning plan” and “Preview without AI”, with no explanatory developer paragraph. Operational errors, progress feedback and useful form instructions remain. The build and isolated desktop/mobile layout check passed; screenshots were inspected. This pass did not make new authenticated or Gemini requests.

## USM handbook import — 29 November 2026

Imported 47 distinct computing courses for the three 2026/27 programmes, with 89 source description variants, original CLO wording, source page references and PDF checksums. Software Engineering has 22 core courses and 12 field-elective choices (choose six); Intelligent Computing and Computing Infrastructure each have 22 core and six specialisation courses. The programme selector filters completed-course choices; the server rejects cross-programme selections. Original PDFs remain under ignored `reference/handbooks/`. [Source notes](../data/usm/2026-27/README.md) list handbook inconsistencies and coverage boundaries.

Nine tests passed; the original opt-in external HTTP workflow was skipped because `API_TEST_URL` was unset. New checks cover programme memberships, source provenance, pending mappings, preservation of old catalogue records and a real local HTTP save/reload/rejection flow using a random, temporary file-backed test workspace. NLP output was mocked and no real Gemini request was made. The browser test used mocked API responses to exercise all three lists, shared selections, programme-specific exclusions, search, saving/reloading and the unavailable-score state. Desktop 1365×900 and mobile 390×844 screenshots were visually inspected; no horizontal overflow or page errors were observed. The frontend production build passed.

Course-to-skill mappings remain pending review. CLOs can be submitted for NLP suggestions, but completing these unreviewed courses does not produce a numeric readiness score or a gap-based learning plan. Career profiles and external-resource mappings are still illustrative; prerequisite diagrams and actual weekly class sessions have not been transcribed. Real Firebase authentication, PostgreSQL persistence and Gemini generation were not retested in this import pass.

## Completed-course dropdown — 29 November 2026

Replaced the expanded course checklist with a collapsed dropdown showing the selected count. Search and checkboxes sit inside a bounded scroll area; Done or Escape closes the dropdown and returns focus to its trigger. Search Enter does not submit the profile. Browser checks passed for keyboard opening/closing, multiple selections, empty search, programme filtering, saved selections after reload, and desktop/mobile width. Closed and open screenshots at 1365×900 and 390×844 were visually inspected. The frontend build passed; responses were mocked for this UI check.

## Student workspace redesign — 29 November 2026

The existing 18 use cases remain the baseline; [the interface plan](interface-plan.md) maps the additions to them. All six pages now use bordered information groups, consistent outline SVG icons, a bottom-left sidebar account area and corner notifications. The plan and completion tracker share one activity list. New interactions include typed career goals with explicit assessment profiles, weekly activity targets, recommendation filters and weekly/list timetable views with cancellable edits. Motion is limited to state feedback and notification entry; reduced-motion preferences disable it.

- All 12 automated tests passed with `API_TEST_URL` targeting a separate local fixture API. Checks include accepted-evidence coverage, prerequisite/plan validation, catalogue migration, stale revisions, profile ownership, custom/unmatched career titles, weekly goal validation/persistence and reversible dated completion. Weekly goals do not affect the readiness denominator or score.
- The full browser workflow passed against the isolated API at port 4009 and frontend at 5179, with an NLP fixture server at 8009. It exercised the original profile, evidence, recommendations, local preview, completion, role-specific progress and timetable conflict/edit/delete flows. Added checks cover custom goal reload, unavailable coverage for unmatched titles, explicit profile confirmation, weekly targets, filters/empty results, one status control per activity, edit cancellation, persistent rejected-save feedback and recovery.
- All three real USM programme lists, shared-course selection, course search, dropdown keyboard controls and pending-mapping states passed a separate mock-response browser check.
- Desktop 1365×900 and mobile 390×844 captures of all six pages were inspected. Mobile checks found no horizontal page overflow or uncaught browser errors. Reduced-motion notification behaviour was checked. A final layout pass enlarged mobile chart labels and fitted short calendar sessions into two lines.
- The TypeScript/production frontend build passed. Local screenshots remain in ignored `tmp/validation/` (`workspace-desktop-0` through `5`, and `workspace-mobile-0` through `5`).

This pass used private, randomly named test workspaces and sample catalogue mappings. No real student accounts, API keys, raw Gemini responses or user files were included in screenshots or reports. Existing Firebase registration/sign-in/sign-out calls and server token verification remain in place; live Firebase, PostgreSQL and Gemini integration were not re-exercised. Default USM course-to-skill mappings still require review before meaningful readiness scoring or generated recommendations.

## Compact course-outcome review and stronger borders — 29 November 2026

Replaced the stacked course disclosures under “Review saved course outcomes” with one course selector and a bounded, keyboard-scrollable review region. Learning outcomes appear first; the description remains available in a disclosure, alongside the original source and mapping/prerequisite metadata. Course changes create a fresh scroll region. This remains a read-only extension of N001 and does not alter saved selections or accepted evidence.

`scripts/validate-outcomes.cjs` passed with six real USM course records using mock API responses. It checked all six exact outcome lists, descriptions and source strings, one-course-at-a-time rendering, desktop/mobile height limits, keyboard scrolling, scroll reset, empty records, zero write requests and no mobile overflow/page errors. Primary panel and form-control border contrast measured at least 3:1 against their surfaces. The build passed, and desktop/mobile screenshots were inspected at `tmp/validation/outcomes-review-desktop.png` and `outcomes-review-mobile.png`. Border tokens, control outlines, secondary dividers and status borders were strengthened throughout the interface. No backend or data changes were made in this follow-up.

The user subsequently softened decorative panel/divider borders to `--line: #b79fbe`. The visual check permits this preference while still verifying visible panel boundaries and at least 3:1 contrast for form-control borders. The three border-colour tokens remain editable at the top of `apps/web/src/styles.css`.
