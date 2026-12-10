# Cross-page consistency audit

Owner: current requester / codex/learning-planning / 8 December 2026.
Preserve pending layout/timetable work and career-direction controls. Existing stack;
no dependency or SQL migration. Shared extension proposal: derive one activity set,
summary and workload source for roadmap/counts/credits; explicit plan update state;
completion updates reuse valid mappings and retain plans instead of silently replacing
user choices. Preserve transactional revisions and old records on failure.

| Finding | Status |
| --- | --- |
| Plan total/remaining use different sets | verified |
| Selected courses missing from roadmap/workload | verified |
| University hours labelled provider duration unknown | verified |
| Local workload edits not reflected in capacity preview | verified |
| Planned credits can include an already passed course | verified |
| Completion unexpectedly regenerates plans and depends on NLP | verified |
| Removing selections leaves them in generated plan | verified |
| Generated-only milestones have disabled completion without an explanation | verified |
| Programme/result changes leave contradictory completion states | verified |
| Unrelated saves reset result/availability drafts | verified |
| Timetable changes retain a misleading completeness confirmation | verified |
| Dashboard/timetable checks omit selected courses no longer recommended | verified |

Verification: meaningful domain/API regressions, existing browser journeys at desktop
and phone widths, build. Live provider calls only if needed; fixture checks labelled.
Unknown handbook rules/offerings remain unknown, not fixed by invented data.


Additional findings fixed: all-completed plans demanded new capacity (now completed),
programme switches discarded nonshared grade records (now retained/restored), and
plan-ready labels could imply schedule approval (now Gemini roadmap / Local preview).

Checks: 39 Node tests passed, zero failed, one legacy API_TEST_URL test skipped;
TypeScript/Vite build passed. Browser checks at 1365/390px passed the full
profile/year/result/credit/plan/timetable/quiz journey, with extra checks for
matching summary counts, 120-hour university defaults, draft preservation during a
quiz save, discard confirmation, selected-course workload and correct draft state.
Related-profile keyboard/recovery tests passed both widths. Browser providers were
mocked with isolated file-backed workspaces. A separate real-service API journey
passed Firebase sign-in/token verification, PostgreSQL persistence, real NLP and
Gemini generation, completion and reversal. Disposable account and row cleaned up.

Debugged during this task: a new completed-only test exposed a missing-planning
edge case in allocations (fixed); exact input naming was corrected after the
workload help text changed the accessible label. Browser navigation waits now use
DOMContentLoaded so third-party font loading does not create false reload failures.

Assumptions/limits: reported passes remain self-reported; institutional prerequisite
and offering gaps remain unverified. Planned credits are planned learning, not
confirmed registration. Model-generated order is separate from schedule approval.
This records demonstrated fixes and verification, not a guarantee that every
possible production state is bug-free. No commit or push was requested.
