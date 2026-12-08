# Learning planning implementation tracker

Owner: current requester; sequential work in Hz, 8 December 2026.
Extends [the staged plan](LEARNING_ROADMAP_PLAN.md). No dependency, schema or
catalogue-ID replacement. Existing UI/audit changes and local attachments preserved.

Status vocabulary: pending = not completed; in progress = implemented mechanism
with outstanding data/review gate; verified = implemented and checked as described.
A verified mechanism does not approve missing institutional data.

| Stage / requirement | Status | Evidence / remaining input |
| --- | --- | --- |
| 1. Handbook inventory | in progress | 47 courses / 90 bindings audited; second-human rule review pending |
| 2. Shared contracts | verified | Additive workspace fields/endpoints documented in CONTRACTS.md |
| 3. Safe academic seeding | in progress | Workload/advisory evidence overlay loaded; independent validated rules overlay intentionally empty pending approved data |
| 4. Academic results and credits | verified | Pass/fail/ongoing/unknown, grades, semesters, credit categories, reversal, save/reload and isolation tests |
| 5. Eligibility evaluator | verified | Three states; prerequisite grades, explicit concurrency, future results, scope, group clashes and load limits tested with fixtures; actual USM rules remain unverified |
| 6. Offerings and scheduling | in progress | Existing timetable retained; study capacity/overlaps/weekly allocations checked; authorised current-semester offering data pending |
| 7. Free external catalogue | verified | Five source-checked Microsoft Learn/OpenLearn/Cisco entries; stable new IDs, archived fixtures, unknown durations retained |
| 8. External NLP | verified | Versioned outcome matching/cache, evidence display, invalidation and completion reversal tested; real pipeline returned four external options |
| 9. University-first recommendations | verified | University before external; free external first; eligibility reasons and evidence visible; blocked new selections rejected |
| 10. Gemini roadmap | verified | Real validated generation, draft/schedule-checked states and deterministic weekly study blocks tested; no enrolment claim |
| 11. Completion and persistence | verified | Existing statuses retained; milestone checkboxes, external credit exclusion and reversal verified |
| 12. Optional knowledge checks | verified | Three source-linked questions approved by requester; completed-only access, version checks, bounded history, answer withheld until submission |
| 13. Acceptance | in progress | Real Firebase/PostgreSQL/NLP/Gemini API journey passed; desktop/phone browser uses fixtures; final institutional-data acceptance remains pending |

## What was checked

- `npm.cmd test`: 33 passed, 0 failed, 1 skipped. The legacy HTTP test requires
  `API_TEST_URL` and a legacy fixture API. New local HTTP tests cover persistence,
  result/quiz validation, stale revision, failure preservation and identity isolation.
- `npm.cmd run build:web`: TypeScript and production build passed.
- `.\.venv\Scripts\python.exe -m unittest discover -s services/nlp -p test_catalogue.py`:
  4 passed. Embedding ranking in these unit tests is mocked.
- `node scripts/verify-handbook-audit.cjs`: passed; on-disk catalogue unchanged.
- `node scripts/verify-learning-planning.cjs`: desktop 1365px / phone 390px passed;
  result save/reload, credits, schedule-checked roadmap, availability, overlap
  rejection and practice attempts. Own API/file students, mock NLP, no live auth.
- `node scripts/verify-related-profiles.cjs`: both widths passed existing recovery,
  keyboard, analysis, reload and unavailable/retry flows with fixture providers.
- `node scripts/verify-learning-live.cjs --live`: real Firebase password sign-in /
  token verification, PostgreSQL write/read, spaCy/Sentence Transformer mapping,
  Gemini-generated validated plan, external completion/reversal. Disposable Firebase
  account and PostgreSQL row cleaned up. This is API-level, not a live browser
  Firebase UI check. Maximum eight generation attempts per invocation.
- `npm.cmd audit --json`: zero reported vulnerabilities on 8 December 2026.
  No dependency versions changed. This registry result is not a security guarantee.

The real profile test used Intelligent Computing, Software developer and completed
CCA101/CCA102/CCA103/CCA201. It returned 13% recorded coverage, university options
CCA202/CKC112/CKC212/CKC213 and external MS-RELATIONAL-CONCEPTS/CISCO-PYTHON-1/
MS-GIT-INTRO/MS-PYTHON-DATA. These are textual matches, not proof of competence.
OpenLearn's entry remains available for other skill vocabularies; no match is forced.

## Assumptions and limits

- Reported pass/grade/semester data is not transcript verification. Legacy course
  selections continue supporting recorded-learning analysis without awarding credits.
- Missing grades, prerequisites, load-policy precedence and actual offerings do not
  become approved facts. The reviewed-rules overlay rejects candidate/cyclic data.
- Student timetable/preparation confirmations are declarations, not institutional
  confirmation. Course SLT is total workload (credits × 40), not class/contact time.
- Draft recommendations remain browsable without complete scheduling. Only adequate
  supplied information yields schedule-checked allocations; Gemini cannot clear
  eligibility reasons. Missing data keeps university plans draft.
- These are relative planning weeks, not automatic USM semester/calendar enrolment.
- External prerequisites are displayed; confirmation is needed where applicable.
  Free content does not promise free certification, lab accounts or cloud usage.
- Three one-question practice checks are formative only, not broad skill assessments.
- Further university courses require actual source outcomes/credits; none were invented.

## Remaining actions

1. Second human reviews the handbook candidates and resolves the documented code,
   training and load-policy contradictions before populating reviewed-rules.json.
2. Supply an authorised current-semester offering/group timetable source. Until then,
   university suggestions correctly remain unverified for registration.
3. Rehearse the combined browser journey with those institutional inputs before final
   demo acceptance. Current live provider/API verification already passed.

Restart `npm.cmd run dev` to load the updated API; keep the existing PostgreSQL
container and NLP service running. No commit, push or deployment was requested.

UI placement update: Academic Profile retains PinkKaito’s programme/year and year-grouped course selection with the existing career direction. Additional academic result/credit entry sits beside the completed-course controls on desktop (stacked on small screens) in Academic Profile; Learning Plan focuses on roadmap and scheduling. Data contracts are unchanged.

Follow-up: [cross-page consistency audit](CONSISTENCY_AUDIT.md) records shared counts/workload, completion refresh, result reconciliation, programme history, draft preservation and verification. It supersedes earlier descriptions of automatic plan regeneration after completion.
