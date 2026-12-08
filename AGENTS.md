# Agent instructions

This is laluan.ai, an existing USM course and career-skill planning app. Extend the established 18-use-case baseline; preserve useful work and saved student data.

Delivery: **four human teammates**, **1 January 2027** deadline. Firebase Authentication, PostgreSQL and Gemini are required for the current demo. Local LLM migration is planned research until an agreed implementation task changes that scope. Use the Node version in `.node-version` and review current security advisories before delivery.

## Read first

- [README.md](README.md): stack, supported setup, commands and demo.
- [PROGRESS.md](PROGRESS.md): current work, claims and verification.
- [docs/COLLABORATION.md](docs/COLLABORATION.md): scope, human owners, task boundaries and integration order.
- [docs/CONTRACTS.md](docs/CONTRACTS.md): interfaces and state semantics. Inspect the corresponding implementation before editing.
- [agent.md](agent.md): detailed modules, minimum coverage and constraints.
- Data work: [docs/career-data.md](docs/career-data.md) and [data/usm/2026-27/README.md](data/usm/2026-27/README.md). Installation: [docs/team-setup.md](docs/team-setup.md).
- Career titles/retrieval: [docs/CAREER_RETRIEVAL.md](docs/CAREER_RETRIEVAL.md) covers implemented normalisation, eMASCO source checks, shared profile caching and required human review; custom aggregate scoring remains separate.
- Recommendations/roadmap work: [docs/LEARNING_ROADMAP_PLAN.md](docs/LEARNING_ROADMAP_PLAN.md) is the sequential plan for the seven requested extensions. Its future stages are not implemented contracts.

`plan.md`, `docs/interface-plan.md` and older validation entries contain historical designs. Confirm their claims against current code and contracts.

## Collaboration rules

- One human owner per task, recorded in PROGRESS.md before editing. An agent acts for that human. Inspect `git status`, active worktrees and other owners' task notes. Ask the teammate about overlap when Git cannot establish it.
- Concurrent work uses a separate branch and working directory per person. Use ordinary Git worktrees and `codex/<task>` names as described in the collaboration plan. Do not switch branches under someone else's agent.
- Stay within the assigned task and its completion checks. Preserve unrelated changes, including local attachments. No product work during a documentation-only task.
- Flag proposed shared-contract, schema, catalogue-ID, dependency or lockfile changes to the affected owners before implementing them. Record the proposal and compatibility effects in PROGRESS.md; agree the change with the integration owner first.
- Coordinate `App.tsx`, `styles.css`, `catalogue.json`, `domain.js`, `application.js`, `package*.json`, root docs and `database/init.sql`. Avoid simultaneous edits to these files. Add no agent framework or orchestration service without a demonstrated need.
- Never commit `.env`, Admin SDK JSON, API keys, model weights or student records. Use traceable sources; do not invent skills, courses, schedules or successful matches. Unknown careers stay unavailable for analysis until sourced.
- Preserve revision checks, identity isolation and failed-update rollback. NLP scores indicate textual coverage, not verified competence. Missing schedules cannot imply clash-free availability.
- Retain lowercase laluan.ai branding, accessible controls and the existing navigation. Do not replace use cases for cosmetic changes.
- Commit, push, create remote issues or deploy only when requested. Do not merge another owner's branch without agreement.

## Required workflow for implementation tasks

Before making changes:
- Inspect relevant code and project documentation.
- Check for overlapping work.
- Flag necessary shared-contract changes before implementing them.

Before marking the task complete:
- Run relevant checks.
- Report what passed, failed, or could not run.
- Update PROGRESS.md with completed work, remaining issues,
  and verification results.
- Provide a concise handoff describing changes and any
  effects on teammates.

## Verification and handoff

Use the existing runtime and relevant checks from the repository root:

```powershell
npm.cmd test
npm.cmd run build:web
.\.venv\Scripts\python.exe -m unittest discover -s services/nlp -p test_catalogue.py
```

For frontend changes, also exercise the affected browser flow, keyboard use and narrow layout. For storage/auth changes, verify persistence, identity isolation, stale revision handling and failure preservation in a disposable environment. Fixture browser scripts require their documented fixture API. Never run them against a teammate's real workspace. Report skipped checks and whether NLP, Firebase, PostgreSQL and Gemini were real, mocked or unavailable.

Handoff format: **task / human owner / branch / files changed / behaviour / checks with actual results / remaining issues / effects on teammates**. Resolve documentation conflicts during integration without discarding another owner's results.
