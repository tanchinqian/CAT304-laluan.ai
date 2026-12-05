# Project progress

Last updated **5 December 2026 (Asia/Singapore)**. Four-person delivery planning, Node upgrade and dependency security maintenance are complete. No product features, local LLM migration, commit, push or deployment were implemented in this maintenance turn.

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
- Unknown career titles can be saved but have no retrieval/resolution pipeline. Data Analyst has no active verified vocabulary. Only the two sourced careers can support the present demo.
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

### Hz merge integration (5 December 2026)

- Human owner: current requester; branch/worktree: `Hz` in the existing workspace. This continues the explicitly requested merge; no concurrent tracked edits were present.
- User decision: prefer Hz's changes in the three conflicting files while retaining non-conflicting main updates. Resolve the career UI, analysis gate and catalogue conflict hunks in favour of Hz. Preserve main's non-conflicting NLP, timetable and security changes.
- Catalogue vocabulary/provenance differs from main's reviewed baseline. Expanded entries are not newly source-verified by this merge. Custom Gemini profiles remain suggestions-only; completing their analysis is follow-up work, not part of conflict resolution.
- Fixed two integration failures: removed obsolete weekly-calendar markup duplicated beside the imported TimetableGrid; updated the NLP mapping test fixture to Hz's canonical labels and eight-skill denominator (one covered skill rounds to 13%). No evidence validation was weakened.
- Verification: **18 Node tests passed, 1 optional HTTP test skipped; web build passed; 3 Python tests passed**. Edge smoke with mocked API confirmed 30 selectable careers, custom AI control and timetable screen with no page errors. No live Firebase/Gemini, real-model browser journey, keyboard/mobile sweep or database workflow was rerun for this merge.
- Custom career analysis remains incomplete: generated skills feed suggestions, but a custom profile still has no aggregate readiness/recommendations. Next implementation task must define validated profile evidence and integrate the coverage/recommendation pipeline without inventing source data.
- Local merge only. Do not push without a separate request. Other teammates should update their branches from the reviewed merge before editing these shared files.

Documentation owner: current requester via this agent. Team size is four, deadline January 1, 2027, and Firebase/Gemini are required. Start at AGENTS.md, claim one task and use a separate branch/directory. No API/state/schema changes. Security maintenance changes the websocket-driver lock entry and local tooling. Remaining decisions: names, demo machine, exact submission time, authorised model/quota access and future local LLM hardware/model/licence. See docs/SECURITY.md for findings, official sources and remaining audit limits.
