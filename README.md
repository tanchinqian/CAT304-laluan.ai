# Laluan.ai

USM career-skill planning workspace: academic profile, skill evidence, recommendations, learning plan, completion tracker, progress and timetable checks.

React/TypeScript/Vite · Express · Python/FastAPI/spaCy/Sentence Transformers · PostgreSQL · Firebase Authentication · optional Gemini generation.

## Start

Install Node.js 24.12+ (the Firebase dependency requires this version). From the root:

```powershell
npm ci
Copy-Item .env.example .env
npm run dev
```

Copy the environment example only on first setup. Open http://localhost:5173. Local development needs no keys and persists data in ignored .local-data files. Firebase and PostgreSQL are required for shared deployment. The separate NLP service supplies candidate evidence; accepted catalogue mappings determine coverage.

New teammate? Follow [the Windows team setup guide](docs/team-setup.md) for the complete installation checklist, shared Firebase settings, private credentials, local PostgreSQL, NLP and Gemini setup, startup and troubleshooting. See [integration details](docs/setup.md) for catalogue preparation and hosting, and [use-case plan](plan.md) for the 18 flows and validation results.

The student interface supports custom career titles with a confirmed assessment profile, a unified plan/activity tracker, weekly activity targets, recommendation filters and weekly/list timetable views. [Interface changes and use-case mapping](docs/interface-plan.md) describe these additions; the original use cases remain the baseline.

The default catalogue contains 47 courses and CLOs from the three USM 2026/27 handbooks, filtered by programme. [Source notes and review tasks](data/usm/2026-27/README.md) describe handbook inconsistencies and remaining work. Course-to-skill mappings are pending review; career profiles and external-resource mappings remain illustrative. Readiness stays unavailable for unreviewed course mappings. The score measures recorded coverage, not proficiency.

```powershell
npm test
npm run build:web
```

apps/web contains the frontend; services/api owns validation and storage; services/nlp provides matching; database contains the schema. Local secrets, saved generated plans, references and benchmarks are excluded from Git.
