# Hackathon scope and ownership

Confirmed: **four human teammates**, deadline **1 January 2027** (year inferred from December 2026). Placeholder owners are **A (integration/API)**, **B (student interface)**, **C (data/NLP)** and **D (verification/live services)**. Replace labels with names in PROGRESS.md before claiming work. Agents act for those humans. Use existing coding agents and ordinary Git; no extra orchestration service is needed.

## Core journey and demo boundary

A student selects a supported career and programme, records completed courses, receives NLP-derived skill evidence and course recommendations, saves a learning activity and records completion. The saved result survives reload.

Three essential demo behaviours:

1. Save a programme-valid profile and analyse actual handbook CLOs against a sourced career vocabulary.
2. Show matched/missing skills with evidence and recommend unfinished, programme-valid courses addressing the gaps.
3. Save an activity, track completion and persist the coverage/progress update. Pending selections do not count as completed learning.

All existing modules remain in the product baseline. **Firebase sign-in, PostgreSQL persistence and live Gemini plan generation are required acceptance gates.** The three demo behaviours must work through those services. Timetable editing remains a supporting flow to preserve and verify. Local-file/development-identity/preview checks help isolate problems but do not complete acceptance.

Outside the minimum demo: autonomous unknown-career search, live job scraping, university enrolment/eLearn integration, certificate/proficiency verification, new normalised catalogue tables, a new planned/taking course lifecycle, new authentication providers and unverified external-course mappings. External learning needs documented outcomes and source-backed mappings before it can be demonstrated reliably. Never fabricate data to force a match.

## Integrate one complete slice first

**T01 is the integration gate.** Follow the README example: Firebase sign-in → profile → Express → real NLP → PostgreSQL → displayed evidence/recommendations → select activity → Gemini plan → complete → reload → sign out. Local files can isolate setup initially, but the final pass must use all required services. Use authorised disposable accounts and bounded Gemini calls.

Acceptance: shared IDs agree; the documented input produces sourced evidence and a relevant recommendation; completed courses are excluded; Pending does not raise coverage; completion is reversible; reload retains results. Service failures preserve saved work. The score need not reach 100%.

After the gate, A can strengthen API checks, B can work on interface-only tasks, C can review data/NLP, and D can automate the sourced journey. T03 source review and T07 service preparation can start alongside T01. Runtime catalogue edits wait for A's coordination because they invalidate NLP results. Merge small tasks one at a time, then rerun relevant checks on the combined branch.

## Tasks

### T01 — Establish the complete demo baseline

- **Owner A**, branch `codex/demo-baseline`. First integration task, roughly 1–2 hours after installation.
- Behaviour/checks: run the complete slice above on teammates' machines. Record service health, input/result, completion/reversal, reload and PostgreSQL results. Classify setup failures separately from product bugs. Fix only confirmed blockers in a subsequent implementation change.
- Dependencies/files: installed Node/Python/model; PostgreSQL for its second pass. Likely `docs/team-setup.md`, `PROGRESS.md`; only if a blocker is reproduced, `scripts/dev.js`, `services/api/src/server.js` or the failing component.
- Overlap: B's walkthrough uses the same UI; D's runner will automate this path. A owns shared setup edits and coordinates live checks with D.

### T02 — Clarify the existing completion and feedback flow

- **Owner B**, branch `codex/completion-feedback`. First implementation task for B after T01. Before the gate, inspect the flow and list concrete issues without editing shared code.
- Behaviour/checks: selecting a recommendation leads clearly to its tracker. Exercise Pending → In Progress → Completed → reverse → reload, saved feedback, keyboard access and narrow layout. Selection alone does not raise coverage; supported evidence contributes only once. Run the web build and relevant API tests.
- Dependencies/files: T01 and existing contracts. Likely `apps/web/src/App.tsx`, `styles.css`, `Icon.tsx`. Preserve current statuses and self-reported completion semantics.
- Overlap: T05 uses these frontend files. B works sequentially; API/state changes require A's agreement first.

### T03 — Review the demo's source records

- **Owner C**, branch `codex/source-review`. First task for C, safe alongside T01.
- Behaviour/checks: review both supported career records, the four completed demo courses and CCA202/CKC314 against available sources. Distinguish translations from source text. Record inaccessible evidence; consult the user before substituting sources. Run existing USM/Python catalogue tests if records change.
- Dependencies/files: handbooks and official source access. Likely `docs/career-data.md`, `data/usm/2026-27/README.md`; runtime `catalogue.json` edits only after coordination.
- Overlap: A's NLP cache/tests depend on IDs and text. Keep IDs stable and queue runtime edits until T01 passes. Produce a review list rather than unsupported new skills.

### T04 — Guard API failure and concurrency behaviour

- **Owner A**, branch `codex/api-regressions`, after T01.
- Behaviour/checks: invalid/stale requests and unavailable NLP preserve saved state. Check 400/401/409/503, previous revision after failed mutation, deduplication and consistent mapping versions for coverage/recommendations. Use existing tests first; add only missing regressions for reproduced failures. Run `npm.cmd test`, reporting optional HTTP coverage separately.
- Dependencies/files: T01 and CONTRACTS, coordinate T03's source changes. Likely `services/api/test/*`; fixes only as needed in `application.js`, `store.js`, `domain.js`, `nlp-mappings.js`.
- Overlap: D owns the separate journey runner in T06. Agree test responsibility; response/state changes need B's review.

### T05 — Verify timetable interaction on both axes

- **Owner B**, branch `codex/timetable-accessibility`, after T02.
- Behaviour/checks: all 55 cells work in each orientation. Check upward/downward drag, keyboard selection, persistent highlight, continuous blocks, edit/delete, adjacent intervals, rejected overlaps, save/reload and list access to out-of-grid sessions. Check a narrow viewport. Unknown offering data stays unchecked. Run build and relevant timetable tests.
- Dependencies/files: T01, no new timetable contract. Likely `TimetableGrid.tsx`, `App.tsx`, `styles.css`, existing browser validation scripts.
- Overlap: B serialises shared frontend edits. Tell A before changing interval semantics.

### T06 — Make the sourced journey check reproducible

- **Owner D**, branch `codex/sourced-journey-check`, after T01, T03 and T07. Can run alongside A/B work once IDs and response contracts are stable.
- Behaviour/checks: provide one lightweight real-catalogue check using existing Playwright. Verify real NLP evidence, recommendations, completion/reversal and reload with unique disposable state. Clean up only records/processes it creates; return non-zero on failure and report unavailable services. No real Firebase accounts or paid calls by default.
- Dependencies/files: working local NLP/model. Likely a focused `scripts/verify-sourced-journey.cjs`, documentation and optionally one npm script agreed with A. This proposed filename/command does not exist yet. The current committed full-browser runner expects legacy fixture IDs.
- Overlap: agree root `package.json`/lockfile edits with A and selectors with B. Do not duplicate T04's API edge-case tests or add dependencies.

### T07 — Verify required live services and account boundaries

- **Owner D**, branch `codex/live-service-verification`. First task for D, starts alongside T01/T03.
- Behaviour/checks: verify authorised Firebase registration/sign-in, reload/sign-out, invalid token rejection and two-account data isolation in PostgreSQL. Verify a bounded live Gemini plan with valid IDs/order and recorded model ID; test provider failure preservation using mocks. Clean up only authorised test accounts/records. Do not treat `geminiConfigured` or HTTP health as successful generation.
- Dependencies/files: coordinator-supplied private configuration, running database, Gemini quota/model access. Likely `docs/team-setup.md`, `docs/validation.md`, test scripts and PROGRESS.md. Record actual results without tokens, email addresses or provider response dumps.
- Overlap: coordinate test runs with A to avoid duplicate accounts/calls; agree doc edits and any API fixes. No independent auth/schema redesign.

### T08 — Evaluate a local LLM migration without replacing Gemini yet

- **Owner C**, branch `codex/local-llm-evaluation`, after T03; only after required demo blockers are covered.
- Behaviour/checks: propose a local model/runtime against actual demo-machine RAM/CPU/GPU, model licence, structured-output validity, latency and offline operation. Use the existing eligible-activity input/output contract and plan validation. Compare a small fixed set of plans; document limitations and keep Gemini working.
- Dependencies/files: available hardware, model/licence choice and agreed evaluation scope. Likely a focused evaluation note under `docs/`; model weights stay out of Git. No runtime dependency or endpoint changes until a separate reviewed implementation task.
- Overlap: provider changes affect A's generation code and D's checks. Flag contracts/dependencies before implementation. Migration is planned, not required to replace Gemini by January 1 unless the team explicitly changes the acceptance gate.

## Delivery checkpoints

- **6–10 December:** T01/T03/T07 establish real services, sourced inputs and the complete journey.
- **11–20 December:** T02/T04/T05/T06 address verified issues and reproducible checks; T08 research only if core work is on track.
- **21–27 December:** combined four-person verification with Firebase, PostgreSQL, NLP and Gemini; resolve blockers and rerun dependency advisories, including the announced Node security release.
- **28–31 December:** freeze feature scope, fix regressions and rehearse on the final demo machine.
- **1 January 2027:** delivery. Submission time is not supplied; confirm it rather than assume midnight.

## Branches, working directories and shared files

The integration owner keeps `main` reviewable. Each human uses a separate branch and working directory. Example from the agreed integration base:

```powershell
git fetch origin
git worktree add ../laluan-b-completion -b codex/completion-feedback origin/main
```

If these collaboration docs have not yet been committed/shared, A supplies a reviewed local commit first; use its commit ID instead of `origin/main`. Separate computers' independent clones already provide separate working directories. Install dependencies and create private environment settings per worktree. Never copy another teammate's credential path blindly.

Do not run multiple copies on the same ports. Stop unused copies or agree separate frontend/API/NLP ports with matching `WEB_ORIGIN`, `VITE_API_URL` and `NLP_API_URL`. A second database needs deliberate Compose project/port/volume isolation. Never run mutable tests against real accounts.

Coordinate `App.tsx`, `styles.css`, `catalogue.json`, `domain.js`, `application.js`, `database/init.sql`, `package.json`, `package-lock.json` and root docs. Announce claims in the team's existing chat and PROGRESS.md. Integration owner merges reviewed task branches with ordinary Git, resolves shared-file conflicts with owners and records combined verification. No remote issues are implied.

Use AGENTS.md's handoff format. Each owner edits their own progress entry; A reconciles document conflicts without discarding results.

## Unresolved decisions

Remaining: real names, final demo machine, submission time on January 1, Gemini quota/model access and the local LLM's hardware/model/licence choice. Team size, date and current Firebase/Gemini requirements are confirmed. Preserve existing features and keep the local migration behind a separate decision.
