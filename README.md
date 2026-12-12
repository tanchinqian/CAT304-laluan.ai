# laluan.ai

Help USM computing students choose courses relevant to a target career. Students save completed courses, analyse their CLOs against a sourced career vocabulary, inspect skill evidence, select recommendations and track completion.

The catalogue has 47 courses from the three USM 2026/27 programmes. This Hz integration expands it to 30 careers and 31 skill concepts; the added occupational profiles still need traceable source verification. Unknown titles can search official eMASCO profiles. Source statements are fetched and quotations checked before the result is cached in PostgreSQL. Related occupations require confirmation and extracted profiles require human review. Approved custom profiles currently support NLP suggestions only, without aggregate readiness or recommendations. See [retrieval and review steps](docs/CAREER_RETRIEVAL.md). Coverage measures recorded learning exposure, not proficiency. See [current integration status](PROGRESS.md) and [earlier source baseline](docs/career-data.md).

The normal course picker also offers **Include synthetic demo courses**, off by default. These ten labelled SYN-* examples use separate demo-credit totals and do not alter official programme requirements. See [demo-course behaviour](data/synthetic/README.md).

## Stack and folders

| Location | Responsibility |
| --- | --- |
| `apps/web` | React, TypeScript and Vite student interface |
| `services/api` | Node.js / Express API, validation, orchestration and storage |
| `services/nlp` | Python / FastAPI, spaCy phrase matching and Sentence Transformer similarity |
| `services/api/src/catalogue.json`, `data/usm` | Runtime catalogue and handbook provenance |
| `database`, `docker-compose.yml` | PostgreSQL 16 schema and local database container |

Firebase Authentication provides identity. Gemini generates validated plans. Both are required for the **1 January 2027** demo. The runtime also supports development identity and a local preview for isolated checks. Gemini is the sole LLM provider. PostgreSQL stores student workspaces as JSONB; development can use local files instead.

## First setup (Windows PowerShell)

Use Node.js **24.23.0 LTS** (`.node-version`; dependency minimum 24.12), Python **3.12 or 3.13**, Git and Docker Desktop for the required PostgreSQL demo. Recheck Node security updates before delivery. Run from the repository root:

```powershell
npm.cmd ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r services/nlp/requirements.txt
```

Choose a local mode in your private `.env`:

| Mode | Required setup |
| --- | --- |
| Development journey | `AUTH_REQUIRED=false`, blank `DATABASE_URL`. Saves in ignored `.local-data`. No Firebase or Gemini credentials needed. |
| Local PostgreSQL | Set `DATABASE_URL` to the matching Compose database URL, then start the database below. |
| Firebase sign-in | Set `AUTH_REQUIRED=true`, the four `VITE_FIREBASE_*` values, `FIREBASE_PROJECT_ID` and an authorised local `GOOGLE_APPLICATION_CREDENTIALS` JSON path. Use PostgreSQL for the shared deployment configuration. |
| Gemini generation | Set server-only `GEMINI_API_KEY` and an available `GEMINI_MODEL`. Otherwise use the local preview. |

The final demo must pass with Firebase sign-in, PostgreSQL and live Gemini generation. Development mode and a preview are useful for debugging, but do not satisfy that acceptance gate.

The checked-in Firebase web fields are blank. Obtain the team's web configuration from the coordinator. Keep Admin SDK JSON and API keys outside Git. Never overwrite an existing `.env` with the template. Each teammate has their own environment, model download and local database.

Follow [the full teammate setup guide](docs/team-setup.md) for installation, credentials and troubleshooting. [Integration setup](docs/setup.md) covers hosting. Production startup requires Firebase enforcement and PostgreSQL.

## Run

If using PostgreSQL, open Docker Desktop and wait for a healthy database:

```powershell
docker compose up -d db
docker compose ps db
```

Start web, API and NLP together in one terminal:

```powershell
npm.cmd run dev
```

Open **http://localhost:5173** after the launcher reports NLP ready. `dev` starts or
reuses NLP (8000), then starts Express (4000) and Vite (5173). PostgreSQL (5432)
still needs Docker. Do not start Uvicorn separately for this combined workflow.
A reused NLP service must match the project's health/OpenAPI identity, pipeline,
model, similarity threshold and embedding mode. Unknown/incompatible port owners
are left running and reported with recovery instructions; model loads are not
retried automatically. Ctrl+C stops only services owned by this run.

For separate terminals, use `npm.cmd run dev:nlp`, `npm.cmd run dev:api` and
`npm.cmd run dev:web` instead. The standalone NLP command exits successfully if
it reuses an existing compatible endpoint. See [startup troubleshooting](docs/setup.md#nlp-startup-and-port-conflicts).

The NLP model downloads on first start unless `SENTENCE_TRANSFORMER_MODEL` points to an installed model folder. A CPU is sufficient. Wait for startup and check:

```powershell
Invoke-RestMethod http://127.0.0.1:4000/api/health
Invoke-RestMethod http://127.0.0.1:8000/health
```

Require `nlp: true` and `embeddingAvailable: true` for the semantic demo. Phrase-only operation is a reduced mode. Restart affected services after environment changes. Stop them with Ctrl+C. Stop the database with `docker compose stop db` to retain its volume.

## Demo journey

1. Open **Academic Profile**. Choose **Intelligent Computing**, year 2, **Software developer**, and completed courses **CCA101, CCA201, CCA102, CCA103**. Select **Save & analyse**. A cold run processes the catalogue and can take longer than repeat runs.
2. Open **Skill-Gap Analysis**, run analysis, and inspect matched/missing skills and course evidence. The earlier two-profile baseline covered Programming and Systems design and recommended CCA202 and CKC314. Hz changes the vocabulary and denominator; rehearse this real-model example again before promising the same output.
3. Follow **View recommendations**, save a relevant activity, generate a Gemini plan and change its status to **Completed**. Reload to check persistence. Selecting an activity alone must not increase coverage; completion adds only its supported skills. For isolated development checks a local preview is available. Timetable editing is available separately; unknown offering data must remain **Timetable not checked**.

## Checks and collaboration

```powershell
npm.cmd test
npm.cmd run build:web
.\.venv\Scripts\python.exe -m unittest discover -s services/nlp -p test_catalogue.py
```

The optional HTTP test is skipped without `API_TEST_URL`. `npm.cmd run test:browser` expects the legacy test catalogue and a dedicated development API, not the default USM demo. See [verification setup](docs/setup.md#checks-and-collaboration) before running fixture workflows.

Start agent work at [AGENTS.md](AGENTS.md). The [collaboration plan](docs/COLLABORATION.md) defines demo scope, four-person ownership, task order and worktrees. [CONTRACTS](docs/CONTRACTS.md) records shared interfaces. [Career retrieval](docs/CAREER_RETRIEVAL.md) specifies title matching, source verification and repeatable profile versions, with implementation status marked. [PROGRESS](PROGRESS.md) records current checks and open work. [Security review](docs/SECURITY.md) records dependency findings and official advisories. The detailed module/use-case baseline remains in [agent.md](agent.md).

## Learning planning

Academic Profile places **Completed courses** and **Academic results & credits** side by side on desktop, stacked on smaller screens. Record passed,
failed, ongoing or unknown results; credits are calculated from reported passes
only. Old completed-course selections are retained but do not silently become
verified passes. Reported credits cover imported courses, not all graduation rules.

Recommendations prioritise university options, then free external learning.
Expand eligibility and evidence to see unresolved prerequisites, semester/group
information and the outcome that matched. The [external index](data/external/README.md)
contains source-checked Microsoft Learn, OpenLearn and Cisco material; no provider
scraping API or extra key is needed. NLP must be running to map these outcomes.
Old illustrative resources remain archived for saved history.

In Learning Plan, set planning weeks, other registered credits and nonoverlapping
study availability. Confirm your timetable includes current commitments. Where a
provider duration is unknown, enter estimated hours. The roadmap remains a draft
when rules, offerings, workload or capacity are incomplete. A schedule-checked
external plan shows weekly study allocations; this does not confirm enrolment.
Completed activities retain reversible status controls. Three approved optional
practice checks are available after completing the corresponding Microsoft modules;
these never award credits or certify competence.

Additional checks (run from root):

```powershell
node scripts/verify-handbook-audit.cjs
node scripts/verify-learning-planning.cjs
```

The browser check owns its API/web ports and disposable file-backed users; NLP is mocked.
Install its default Chromium once with `npx playwright install chromium` (Linux CI
uses `--with-deps`). `BROWSER_CHANNEL` optionally selects another installed supported
browser. It covers 1365px, 1440px, 1920px and 390px, including grade save/reload,
ongoing-learning preview, one/12-course layouts, the interactive tree and practice.
CI is configured to run this check and `node scripts/verify-practice-dismissal.cjs`
after API tests and the web build on Ubuntu, macOS and Windows. Linux installs
Chromium system dependencies; macOS/Windows install the browser only. Neither
check uses live student accounts or Gemini.
`node scripts/verify-learning-live.cjs --live` instead creates and deletes a real
Firebase test account and PostgreSQL row, calls the running NLP service and makes
bounded Gemini calls using private local credentials. It requires explicit consent
for live account/model use. Restart the main API after pulling these changes.
See [implementation status](docs/LEARNING_IMPLEMENTATION.md) for remaining data gates.

My Semester Timetable includes **Course times** for every course individually
listed in your saved programme/year's handbook study plan, plus active additional
selections/current-plan university courses. Save Programme and Year of study in
Academic Profile to update this list. Same-year handbook courses remain listed;
prior-year completed courses and external learning are excluded. The year list
spans both semesters and is not a verified current-semester offering. Unspecified
elective choices are not invented. Add times pre-fills the course in the session
editor; missing, unsaved and saved session states update as you edit. A recorded
session does not certify that every lecture, tutorial and lab has been entered.
