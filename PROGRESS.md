# Project progress

Last updated **6 December 2026 (Asia/Singapore)**. Latest work adds shared career-title normalisation, official-source retrieval, PostgreSQL profile caching and human review. Earlier planning/security checks are retained below. No local LLM migration, commit or push was performed for these changes.

## Current state

- **Hz merge update:** main's two commits are integrated with conflict choices favouring Hz. Active catalogue now contains **30 careers and 31 canonical skill concepts**. Expanded profile claims are not source-verified by this merge. Hz's career UI and Gemini fallback are retained alongside main's NLP mapping, timetable, documentation and security updates. Earlier two-profile descriptions below refer to the previous main baseline.

- Confirmed planning update: **four teammates**, deadline **1 January 2027** (year inferred from the current December 2026 date). Firebase and Gemini are required for the present demo. A local LLM migration is planned, not implemented.
- Runtime/security maintenance complete: installed official **Node 24.23.0 LTS / npm 11.21.3**, pinned `.node-version`, patched transitive `websocket-driver` **0.8.0 → 0.8.3**, and upgraded project-environment pip **25.2 → 26.3**. No API/state/schema changes. See [security review](docs/SECURITY.md) for official sources and audit scope.

- Existing React/Express/Python app implements academic profiles, sourced NLP analysis, recommendations, plan/activity tracking, dashboard/progress and timetable editing. The 18-use-case baseline remains in `agent.md`.
- Default data: 47 USM 2026/27 courses, three programmes, two sourced eMASCO career vocabularies. Source scope and review limits are in `docs/career-data.md`.
- Added an agent entry point, current contracts, explicit demo boundary and local ownership/task plan. Corrected stale setup claims about mappings and Firebase web settings.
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

## 7 December 2026 — merge resolution

Task: integrate main into elson. Human owner: Elson. Branch: elson. Resolving App.tsx and application.js conflicts, retaining profile comparison and LLM provider support alongside career title retrieval. Verification: build:web and git diff --check passed. API suite rerun with binding allowed: 34 passed, 1 skipped, 0 failed. Browser/live-service checks not run. No shared contract changes.
