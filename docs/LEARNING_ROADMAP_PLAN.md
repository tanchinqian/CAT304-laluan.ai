# Recommendations and learning roadmap: implementation order

Prepared 8 December 2026 for laluan.ai. This defines the implementation sequence. Current implemented/verified work and outstanding data gates are tracked in [LEARNING_IMPLEMENTATION.md](LEARNING_IMPLEMENTATION.md). It extends the established 18 use cases and the existing collaboration plan. Delivery remains 1 January 2027, with Firebase, PostgreSQL and Gemini required for the demo.

## Agreed result

A student records their academic history and career goal, receives university-first suggestions based on documented skills and eligibility, chooses activities, checks the schedule and workload, follows a saved roadmap and tracks completion. External learning fills documented gaps or provides alternatives when suitable university courses cannot be taken. An optional knowledge check helps the student review understanding.

Three facts stay separate: an activity is relevant to a skill; a student is eligible and has time to take it; a student reports completing it. A quiz result is a fourth record, not a university pass, credit award or proof of professional competence.

The seven requested areas are covered explicitly:

| Request | Main stages |
| --- | --- |
| 1. Semester eligibility | 1, 3, 5, 6 |
| 2. Prerequisites and required grades | 1, 3, 4, 5 |
| 3. Earned/planned credits and requirements | 1–5, 10 |
| 4. Course hours and student scheduling | 1–3, 6, 10 |
| 5. Curated external courses and NLP | 7–9 |
| 6. Gemini roadmap and completion controls | 10–11 |
| 7. Short understanding quizzes | 12 |

## Starting point checked in the repository

- 47 unique computing courses across three USM 2026/27 programmes; every course has credits. General university requirements and individual free-module choices are not fully imported.
- All 47 prerequisites are marked Not transcribed; all offering lists are empty. No dedicated workload/hour fields exist.
- Handbooks contain suggested study sequences, prerequisite diagrams, credit rules and a general 40-hour SLT-per-unit definition. Actual weekly semester/group timetables are separate.
- Three external resource entries are development fixtures, not a reviewed course catalogue. Current sourced-career NLP mapping processes university courses only; external IDs therefore have no mapping in that path.
- Recommendations currently rank skill-gap coverage and expose unmet prerequisites/conflicts. They do not yet establish registration eligibility.
- Gemini produces validated activity IDs/order/explanations; a local preview exists. Activity statuses, completion dates, reversal and career-specific progress already exist. There is no quiz workflow.
- Expanded career-profile provenance remains a separate review concern. A related catalogue profile supplies a comparison vocabulary; similarity is not evidence of occupational equivalence.

Do not rerun the current handbook importer over reviewed work without preservation: it replaces course records, resets mapping metadata and writes empty prerequisites/offerings.

## Working agreement

Work through the numbered stages in order. Each stage ends with a demonstrated result, relevant checks and a PROGRESS.md handoff. Start the next stage after its prerequisite checks pass. Do not bundle a later feature into the current task.

The current requester owns this planning task. A = integration/API, B = interface, C = data/NLP and D = verification are proposed human roles from COLLABORATION.md, not accepted assignments. One named human claims each implementation stage in PROGRESS.md. Supporting reviewers do not create a second implementation owner.

Use `codex/<stage>` branches and a separate working directory for concurrent work. This plan does not switch the existing Hz worktree. Coordinate shared catalogue, API/domain, App.tsx/styles and root-doc edits. No commit, push, remote issue or deployment without a request. No new agent framework is needed.

## 1. Build the handbook evidence inventory

**Owner proposal:** C. **Branch:** `codex/handbook-rules-audit`. **Dependency:** none. **Status:** evidence inventory prepared on 8 December 2026 in the existing Hz worktree for the current requester; second-human review and university clarification remain outstanding before enforcement. See [the audit](../data/usm/2026-27/audit/README.md).

Read the three original PDFs and produce a reviewable data inventory before changing runtime behaviour:

- For each programme/course: canonical code, credits, explicit prerequisites, minimum grades, sequential/concurrent relationships and suggested year/semester.
- For programme rules: requirement categories, required/elective choices, credit-load conditions and exceptions that are actually documented.
- Record source file, PDF page, printed page where available, the supporting text/diagram, and review status for each rule.
- Keep unknown, not applicable and confirmed no prerequisite as distinct states. Diagram placement alone must not create a prerequisite edge.
- Record ambiguities: duplicated/mismatched codes, SLT appendix references and unclear offering footnotes. Do not silently repair them.

**Deliverable:** a source matrix and reviewed candidate rule data under `data/usm/2026-27`, plus an unresolved-items list. Inspect the PDF diagrams visually, not solely through extracted text. Relevant starting points: Software Engineering PDF pages 26, 30 and 102; prerequisite appendices in Intelligent Computing PDF page 100 and Computing Infrastructure PDF page 99. Confirm each programme's own rules.

**Done when:** all 47 courses are accounted for, explicit rules have page evidence, unresolved rules remain marked unknown, and no runtime records/student data have been rewritten. A second human reviews the extracted prerequisite/grade relationships before enforcement.

**Likely files/overlap:** original ignored PDFs, data README/new evidence files, importer inspection. C coordinates later runtime catalogue changes with A. Do not add timetable collection or external courses in this stage.

## 2. Agree the minimal shared data contracts

**Owner proposal:** A. **Branch:** `codex/learning-planning-contracts`. **Dependency:** 1.

Update CONTRACTS.md with concrete proposed shapes and backwards-compatible defaults for:

- Academic records: course ID, reported result/pass state, grade when known, completion semester and provenance. Keep completed selections intact; legacy completion without a confirmed result must not silently become an official pass.
- Course rules: prerequisite type and grade condition, programme applicability, suggested semester, offering records, credit value and review/provenance status.
- Credits: earned credits in the imported scope, planned semester credits, other registered credits where relevant, applicable load rule and unknown totals.
- Workload: credits, derived total SLT, known contact sessions and separately identified independent-study estimates. External provider duration must not become university credit.
- Eligibility results: eligible, ineligible or unverified, with structured reasons. A student-facing manual schedule and a verified institutional offering need different provenance.
- Scheduling/roadmap: academic semester, fixed class sessions, flexible study blocks, draft versus schedule-checked plan, stable activity IDs and versions.
- Completion and optional quiz attempts as separate records, retaining the existing Pending/In Progress/Completed statuses.

**Done when:** the integration owner agrees the shapes, existing workspace migration behaviour is specified, unknown values cannot imply eligibility, and later API/UI tasks can use the same states. Only add tables if JSONB workspace/catalogue extensions cannot meet the concrete storage need.

**Likely files/overlap:** CONTRACTS.md, PROGRESS.md, planned examples. A coordinates with B/C before any implementation. No live schema/API mutation yet.

## 3. Seed reviewed university rules and workload safely

**Owner proposal:** C. **Branch:** `codex/seed-usm-course-rules`. **Dependencies:** 1–2.

Import the reviewed rules and programme requirements without replacing course IDs or losing reviewed skill evidence. Extend the importer or apply a versioned evidence overlay so a later import cannot erase the new fields.

- Preserve authoritative text and diagram references; unresolved fields remain unverified.
- Seed credits already present and derive total SLT as credits × 40 using the supplied handbook definition. For example, three credits represent 120 total learning hours, not 120 classroom hours.
- Keep recommended study semester separate from a confirmed current offering. The ambiguous footnote must not create a both-semesters rule.
- Add further real university courses only when their outcomes, credits, programme applicability and sources are available. Preserve explicit exclusions; do not invent courses to increase coverage.

**Done when:** repeat imports preserve reviewed fields, rule references resolve to known IDs, invalid/cyclic prerequisite data is detected, all workload derivations are reproducible, and unrelated catalogue/student records are preserved. Include regression checks for the documented grade-sensitive prerequisite and at least one unresolved rule.

**Likely files/overlap:** importer, data files/README, catalogue.json, `services/api/test/usm.test.js`. Shared catalogue edits require A's coordination; course/rule changes must invalidate affected plans without silently deleting saved choices.

## 4. Record passed courses and show credit fulfilment

**Owner proposal:** A. **Branch:** `codex/academic-records-and-credits`. **Dependencies:** 2–3.

Extend the existing Academic Profile with the minimum information needed for eligibility: reported result/pass status, required grade information and current academic status for load-rule checks. Keep input focused; do not require transcript uploads or university credentials.

- Derive earned credits once per recognised passed course; exclude failed, planned and in-progress courses.
- Preserve legacy selections and request confirmation of missing results only where a rule needs it.
- Display recorded category fulfilment and planned semester load. Label the imported scope; avoid claiming a full graduation audit.
- Include other registered university credits or mark the load total incomplete, rather than assuming the imported computing courses are the student's entire load.

**Done when:** pass/fail/unknown and grade-threshold examples produce correct credits, duplicate records do not double-count, an edited result reverses its effect, and save/reload/revision conflicts/identity isolation pass in a disposable workspace. No quiz can alter this credit ledger.

**Likely files/overlap:** domain/application/store compatibility, App.tsx, relevant tests. A owns the API change; coordinate B's form work and shared App.tsx edits.

## 5. Implement deterministic university eligibility

**Owner proposal:** A. **Branch:** `codex/course-eligibility`. **Dependencies:** 3–4.

Create one reusable eligibility evaluator for programme membership, reviewed academic rules, passed prerequisites/grades, explicitly allowed concurrency and credit-load limits. Keep source-missing cases unverified with specific reasons.

- Evaluate prerequisites at the semester in which the course will be taken. Putting another course earlier in a roadmap does not make a prerequisite satisfied before registration.
- Keep core-course obligations and elective choices identifiable; do not present a compulsory course as an optional elective.
- Candidate relevance and registration eligibility remain separate. A relevant blocked course can be visible with its reason but cannot enter a confirmed current-semester plan as eligible.

**Done when:** known eligible/ineligible/unverified cases are distinguishable, missing grades/rules do not pass silently, recognised concurrency works, and selection/plan APIs enforce the same rule as the UI. No Gemini output may override eligibility.

**Likely files/overlap:** domain.js, application.js, eligibility tests and recommendation UI. A coordinates B's reason labels. Real current offerings enter at stage 6.

## 6. Add semester offerings, availability and schedule checks

**Owner proposal:** B. **Branch:** `codex/semester-planning-inputs`. **Dependencies:** 2–5; A reviews shared API changes.

Keep the existing timetable grid, axis swap and overlap validation. Add the scheduling inputs required by the agreed contract:

- Obtain current semester/group offerings from an authorised official timetable/export. The handbook's suggested semester is not a current schedule.
- Keep user-entered sessions as reported data; do not label them institutionally verified.
- Record existing class/other commitments and available study blocks. Flexible external study uses capacity from those blocks; a free block is not itself an activity.
- Evaluate whole class groups, including their lecture/tutorial/lab sessions. One clashing group does not invalidate all groups.
- Permit browsing without a complete timetable. Require sufficient scheduling and workload information before marking the selected roadmap schedule-checked. Preserve a draft when data is incomplete.

**Done when:** adjacent sessions pass, overlaps fail, multiple groups are evaluated correctly, unverified offerings cannot appear clash-free, insufficient study capacity is explained, and timetable changes mark an affected saved plan as needing revalidation. Keyboard/mobile/grid regression checks still pass.

**Likely files/overlap:** TimetableGrid.tsx, App.tsx/styles, timetable API/domain checks, offering data. Coordinate A/C before editing shared files.

## 7. Curate a small external-learning catalogue

**Owner proposal:** C. **Branch:** `codex/external-learning-catalogue`. **Dependencies:** 2–3; inspect actual gaps from the current pipeline first.

Start with a small useful set covering observed gaps, not a large unreviewed collection. Review proposed official learning providers and their access/use conditions before importing their content. No unrestricted scraping or invented paid-course metadata.

Each accepted entry needs stable ID, real title/provider/URL, published outcomes or bounded syllabus evidence, prerequisites, review date/version and source references. Record duration/cost/level only where supported; otherwise use unknown. Identify tutorial/module/course accurately, and do not imply a certificate exists.

Replace the three current fixture entries carefully: preserve old saved activity IDs/history or provide an explicit alias/archive migration. A different real course must not silently inherit a fixture's completion or skills.

**Done when:** each accepted record can be traced to accessible provider evidence, a reviewer approves the outcome statements, dead/unusable records are excluded, and a gap-to-candidate matrix explains why the initial set is useful. Provider approval is not assumed to be resolved by earlier career-source research.

**Likely files/overlap:** new external source data/README, catalogue resources and importer if needed. A coordinates catalogue IDs/migration; B's roadmap uses these IDs later.

## 8. Extend evidence-based NLP matching to external learning

**Owner proposal:** C. **Branch:** `codex/external-outcome-mappings`. **Dependencies:** 7; A reviews shared mapping/coverage contracts.

Process published external outcomes through the same evidence principles as university CLOs. Fix the current limitation where sourced-career mappings contain university course IDs only and external resources therefore receive no mapped skills.

- Carry activity kind and source version through matching, evidence display and coverage aggregation.
- Require quoted evidence from the actual supplied outcome/syllabus. Preserve unmatched and ambiguous results; do not fall back to fixture skill arrays.
- Cache by career vocabulary, outcome/source version and NLP configuration. Reuse identical mappings across students without sharing student records.
- Audit whether weak matches reflect a real skill gap or broad CLO wording before adding more external activities.

**Done when:** a reviewed external entry with actual supporting text can appear as a relevant candidate, an unrelated entry cannot, changed outcomes invalidate its mapping, and only completed supported activities contribute once. Reversing completion removes that contribution. Tests distinguish real-model checks from fixture responses.

**Likely files/overlap:** nlp-mappings.js, domain/application, NLP tests/service where needed, resource data and evidence UI. A/C agree how to retain compatibility with saved university-only mappings.

## 9. Apply university-first recommendation ranking

**Owner proposal:** A. **Branch:** `codex/university-first-recommendations`. **Dependencies:** 5–6, 8.

Recommend eligible, relevant university options first. Explain skills addressed, prerequisites, credits and current schedule status. Show external alternatives for uncovered gaps or relevant university options that are unavailable/blocked, and allow the student to expand external alternatives deliberately.

- Keep unverified university candidates visible in a separate needs-checking state, rather than claiming they are eligible or silently hiding uncertainty.
- Explain why an external alternative appears. A blocked university course does not establish automatic equivalence with an external one.
- Keep external courses out of university credit fulfilment. Exclude completed activities and avoid duplicate learning recommendations where their supported skill coverage is redundant.

**Done when:** representative students see the intended ordering; ineligible and unknown courses cannot be silently promoted; external-only gaps remain visible; and saving a selection alone changes neither credit fulfilment nor skill coverage.

**Likely files/overlap:** recommendation evaluator/API, App.tsx/styles and tests. A coordinates B's grouping and evidence labels.

## 10. Generate and display a validated learning roadmap

**Owner proposal:** B. **Branch:** `codex/learning-roadmap`. **Dependencies:** 6, 9; A reviews plan-generation/API changes.

Use the student's selected activities, semester, reviewed constraints and available study capacity to build a draft. Gemini proposes order and explanations from supplied records; deterministic backend validation checks IDs, eligibility, prerequisites, workload, clashes and inclusion of valid saved selections.

- University milestones use semester timing and actual fixed class sessions; external activities use flexible study blocks and supported duration estimates.
- Show activity title/link, addressed skills, prerequisites, known hours, proposed timing and status. Unknown duration/schedule prevents a schedule-checked claim, not browsing.
- Let students inspect/edit timing before confirming. Preserve their saved choices and valid plan when generation fails. Do not silently regenerate or rearrange a saved roadmap after every checkbox change; expose when regeneration is needed.
- Timetable/academic changes revalidate the plan. Retain invalidated items with reasons rather than silently deleting them.

**Done when:** one university elective plus one external activity form a coherent roadmap; invalid Gemini IDs/order/time proposals are rejected; missing schedule data produces a labelled draft; edits persist; and provider/network failures preserve the previous valid plan. Empty plans remain a valid explained state.

**Likely files/overlap:** App.tsx/new roadmap component/styles, generate/validatePlan/domain, contracts and tests. Existing local preview remains clearly distinct from Gemini generation.

## 11. Connect roadmap completion, credits and progress

**Owner proposal:** B. **Branch:** `codex/roadmap-completion`. **Dependencies:** 4, 8, 10; A reviews completion API changes.

Build on existing Pending/In Progress/Completed tracking and completion dates. Add a clear checkbox/confirmation and undo, plus the academic pass/grade details needed for a university course.

- External self-reported completion updates documented coverage only through supported mappings.
- University earned credits/prerequisite fulfilment depend on the reported passing result and grade conditions. Marking an activity attended/finished must not manufacture a passing grade.
- Recalculate relevant coverage/credit/progress summaries once and preserve the remaining roadmap. Removing/reversing completion reverses its effects and can invalidate dependent activities.

**Done when:** selection, starting, completion, reversal and reload behave correctly for both activity types; overlapping skill contributions count once; credits remain separate from coverage; and failures/stale revisions preserve the prior state. Keyboard/mobile controls work.

**Likely files/overlap:** roadmap/tracker UI, completion and credit evaluators, snapshots and tests. No separate replacement completion module.

## 12. Add optional source-backed knowledge checks

**Owner proposal:** A. **Branch:** `codex/activity-knowledge-checks`. **Dependencies:** 7–8, 11; C reviews question content.

After reported completion, offer a short check of approximately three to five multiple-choice questions tied to the activity's documented outcomes. Keep it optional initially.

- Use reviewed question/answer sets or source-grounded Gemini drafts that pass review before serving. A well-formed model response is not enough to establish answer correctness.
- Store question-set/source versions, attempt date, submitted choices, score and feedback separately from activity completion and university records.
- Grade server-side against stored answers. Do not send answer keys to the browser before submission or let Gemini arbitrarily decide whether a student passed a university course.
- Explain incorrect answers, suggest review topics and permit retakes. Cache approved sets rather than repeatedly generating identical quizzes.

**Done when:** answers are reproducible against reviewed material, attempts are isolated per student and persist, retakes do not erase prior results, generation failure preserves completion, and quiz scores change neither university credits nor career coverage directly. No proficiency-verification claim appears.

**Likely files/overlap:** new bounded quiz module/records, API/storage compatibility, roadmap UI and tests. Agree this new shared contract and any necessary SQL before implementation; no automatic assessment framework dependency.

## 13. Verify the complete real-service journey

**Owner proposal:** D. **Branch:** `codex/learning-roadmap-validation`. **Dependency:** 1–12. Verify each stage's smaller checks earlier; this is the combined acceptance pass.

Run Firebase sign-in → save academic records → analyse → check eligibility → choose an elective/external alternative → enter schedule → generate through Gemini → confirm roadmap → complete/reverse → take an optional quiz → reload/sign out. Use an authorised disposable account/workspace and bounded paid calls.

Include explicit cases for unknown offerings/prerequisites, insufficient grade/credits/time, alternative class groups, no university match, no external match, NLP outage, invalid Gemini output, source changes, stale revision and another student's isolation. Report service setup failures separately from product bugs; debug reproduced product failures and rerun the affected checks.

**Done when:** core journey and failure preservation pass with real Firebase, PostgreSQL, NLP and Gemini; labels/keyboard/narrow layout are checked; test data is cleaned; and PROGRESS.md lists actual results and unresolved limitations. Synthetic fixtures or a local preview cannot satisfy the real-service gate.

**Likely files/overlap:** verification scripts, focused fixes, team setup/docs and PROGRESS.md. D coordinates any shared-file fix with its owner. Recheck current dependency/security advisories before delivery; local LLM migration stays outside this sequence.

## Checks and handoff at each stage

Use the smallest relevant checks from the existing project; add meaningful regressions for new behaviour, not tests that mirror a trivial implementation. Known commands from the root:

```powershell
npm.cmd test
npm.cmd run build:web
.\.venv\Scripts\python.exe -m unittest discover -s services/nlp -p test_catalogue.py
node scripts/verify-related-profiles.cjs
.\.venv\Scripts\python.exe -u scripts/verify-related-nlp.py
```

The browser script owns its fixture API/student sessions and mocks providers. The real-model script requires installed weights and tests the NLP service in process; it does not verify Firebase/PostgreSQL/Gemini. Report skipped checks and real/mocked/unavailable services explicitly. Add new verification commands here only after they exist and have run.

Each handoff records: task / human owner / branch / files / demonstrated behaviour / actual checks / remaining issues / effects on teammates. Update CONTRACTS.md when a proposed state/interface is implemented, rather than marking the entire future plan current.

## Inputs needed later

- Stage 1 can start now: all three handbooks are already present in ignored `reference/handbooks`.
- Stage 6 needs an authorised current-semester offering/timetable source. Do not request or store a student's university login credentials.
- Stage 7 needs provider/source review and real outcome statements before approving external entries.
- Stage 12 needs a reviewer for question correctness. Optional quizzes are the agreed starting assumption; mandatory quizzes would require a separate decision.
- Human names for A/B/C/D are still unspecified. Assign them when claiming stages; do not infer teammate consent.

Implementation was subsequently authorised across the requirements. See LEARNING_IMPLEMENTATION.md for actual verification. The remaining institutional-data gates are second-human review of academic rules and an authorised current-semester offering source; candidate rules remain non-enforceable.
