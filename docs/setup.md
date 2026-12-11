# Setup and integration guide

For a first-time teammate installation, start with [the Windows team setup guide](team-setup.md). It covers the shared CAT304 project and the settings each developer must supply locally.

## Local development without credentials

Use the Node version in `.node-version` (24.23.0 LTS at this review; dependency minimum 24.12). From the root run `npm ci`, copy `.env.example` to `.env` only if no environment file already exists, then run `npm run dev`. Open http://localhost:5173. The API uses port 4000 and binds to loopback. `npm run dev` starts NLP, API and web together; wait for NLP model loading before running Analysis. Individual commands are `npm run dev:web`, `npm run dev:api` and `npm run dev:nlp`. See PROGRESS.md for current checks and docs/SECURITY.md for dependency findings and pending security releases.

With `AUTH_REQUIRED=false` and blank `DATABASE_URL`, the browser creates a development session and the API persists its data in ignored `.local-data/` files. Clearing browser storage starts another workspace. This is a single-computer development mode, not account authentication or a public deployment.

## NLP and local model (no API key)

Install Python 3.12+ and run from the project root:

```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r services/nlp/requirements.txt
npm.cmd run dev
```

The first start downloads sentence-transformers/all-MiniLM-L6-v2. Network access is needed for installation/download. To reuse an existing model, set SENTENCE_TRANSFORMER_MODEL in .env to its absolute folder path. Do not commit weights. ENABLE_EMBEDDINGS=false runs phrase matching only. http://127.0.0.1:8000/health reports whether embeddings loaded. For sourced careers, validated NLP course matches determine coverage and recommendations. An unavailable NLP service rejects a fresh sourced-career refresh and preserves prior saved state. Legacy fixtures still exercise stored catalogue mappings. See [current contracts](CONTRACTS.md).

## PostgreSQL (database credential required)

1. Install Docker Desktop or a native PostgreSQL server.
2. Choose POSTGRES_PASSWORD in .env and set DATABASE_URL to the matching connection URL, for example postgresql://laluan:YOUR_PASSWORD@localhost:5432/laluan. URL-encode special password characters.
3. With Docker run `docker compose up -d db`. With native PostgreSQL create the user/database and apply database/init.sql.
4. Restart the API. It creates student_state if missing without deleting existing tables. Check /api/config for PostgreSQL storage.
5. State is keyed by verified Firebase UID in shared mode. Transactions, row locks and revision checks protect updates. Keep database access behind the API.

Local files are not automatically migrated to PostgreSQL. Back up data before changing modes and re-enter development records after switching storage.

## Firebase Authentication (S001, project configuration required)

1. Create/select a Firebase project and add a Web app in Project settings.
2. Enable Email/Password in Authentication > Sign-in method. Add localhost to authorised domains for development and the deployed frontend hostname for hosting.
3. Copy the web app values into VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID and VITE_FIREBASE_APP_ID in .env. These identify the web project; they are not server credentials.
4. In Project settings > Service accounts, create a development Admin SDK service-account file. Store it outside this repository. Set GOOGLE_APPLICATION_CREDENTIALS to its absolute path and FIREBASE_PROJECT_ID to the same project ID.
5. Set AUTH_REQUIRED=true and configure PostgreSQL. Restart frontend and API.
6. Register and sign in through the app. The browser sends its ID token; the API verifies it and derives record ownership from the UID. No client-supplied UID is accepted.
7. Check that two accounts see separate records and missing/invalid tokens receive 401. Local development checks do not substitute for this credential-dependent check.

Never put an Admin SDK private key into a VITE variable. For shared hosting use HTTPS, server-managed credentials and an explicit WEB_ORIGIN. NODE_ENV=production refuses to start without Firebase enforcement and PostgreSQL. Set API_HOST only if the hosting environment requires a non-loopback bind. A production frontend is built with `npm run build:web`; serve apps/web/dist with your static host and route API requests to the backend.

Reference: https://firebase.google.com/docs/auth/admin/verify-id-tokens

## Gemini (L004/D005, API key and available model required)

1. Create/select a project in Google AI Studio and create a Gemini API key. Enable billing/quota if required for your project.
2. Set GEMINI_API_KEY only in the server .env or secret manager. Never paste it into chat or commit it.
3. Set GEMINI_MODEL to a model identifier available to your project with structured JSON output support. A stale model name can return 404; the app does not assume a particular model is available.
4. Restart the API. Save a profile with missing skills and choose **Generate learning plan**.
5. The API sends eligible catalogue IDs, skills, prerequisites and selections, not personal identity details. It validates generated IDs, uniqueness, skill relevance and prerequisite order, with one bounded retry. Keys and raw provider responses are never logged.
6. Failure preserves the previous valid plan, marks it as awaiting refresh and keeps newly calculated coverage. A retained plan from a previous role is labelled accordingly.

**Preview without AI** is the separately labelled rule-based path and does not test Gemini. Saved generated plans live only in the ignored local store or database.

Reference: https://ai.google.dev/gemini-api/docs/structured-output

## Prepare the course and career catalogue

Custom career sourcing now uses official eMASCO search and exact source quotations, with shared PostgreSQL profile caching and human review. API startup applies `database/career-profiles.sql` to an existing database without resetting its volume. Keep DATABASE_URL configured for shared caching. See [retrieval/review commands](CAREER_RETRIEVAL.md#review-and-refresh-commands). No new API key is needed beyond the existing Gemini key/model. Separate local Docker databases retain separate caches.

services/api/src/catalogue.json contains 47 computing courses and CLOs from the three supplied USM 2026/27 handbooks. Programme selection filters completed-course choices. See [source notes](../data/usm/2026-27/README.md) and [career-data scope](career-data.md). Two sourced eMASCO career vocabularies support NLP-derived coverage and recommendations; external-resource mappings remain illustrative. Semester schedules are not supplied. An absolute CATALOGUE_PATH can load an alternative catalogue. There is no admin import UI.

1. Obtain the USM handbook edition and separate course outlines if required for actual CLOs. Do not invent outcomes from descriptions.
2. Record code, title, description, outcome sentences, source and edition. Review course-to-skill evidence against selected occupational profiles and record its source/version.
3. Use stable unique course/resource/skill/career IDs. Career skills reference vocabulary IDs. For sourced careers, course skill evidence is computed through NLP rather than inserted as manual skills arrays. Legacy fixtures still use stored mappings. Prerequisites contain activity IDs. Coordinate contract/data changes before editing the runtime catalogue.
4. Maintain semester-specific offerings, class groups and all weekly lecture/tutorial/lab sessions, using day/start/end in HH:MM. A handbook without session times cannot provide timetable validation. Missing data produces Timetable not checked.
5. Add provider links and reviewed skill mappings to curated external resources. Completion is self-reported; the app does not verify certificates.
6. Restart the API after catalogue edits. Coordinate edition changes when replacing identifiers. An edition change preserves previous learning/analysis separately and requires profile review. For the active sourced-career catalogue, course text and NLP configuration participate in mapping version/cache invalidation. Do not relabel automated evidence as independently reviewed.

## Checks and collaboration

The single career picker saves `profile.careerTitle` and resolves recognised titles to `profile.careerId`. A title without a supported profile can be saved, but it does not create occupational requirements or a readiness score. Weekly targets, completion timestamps and update times use existing per-user JSON state; no database migration or extra key is required. Only recorded dated completions count towards a weekly target. Earlier completions are not assigned invented dates. See [collaboration tasks](COLLABORATION.md) and [current verification](../PROGRESS.md).

Run `npm test` and `npm run build:web`. Keep .env, service-account files, .local-data, model caches, reference/, nlp_benchmark/ and tmp/ out of Git. plan.md records scenario coverage and actual checks. Sample scores and clashes must not be reported as real USM or industry findings.

With a separate development-mode API (`AUTH_REQUIRED=false`, `DATABASE_URL=`), set `CATALOGUE_PATH` to the absolute path of `services/api/test/fixtures/catalogue.json` for the original fixture HTTP/browser workflow tests. Run the separate frontend and NLP service, then `npm run test:browser`. It requires Microsoft Edge by default. On other platforms run `npx playwright install chromium` and set `BROWSER_CHANNEL=chromium`. Set `BROWSER_TEST_URL` if the frontend uses a different address. Screenshots are saved under ignored `tmp/validation`. Set `API_TEST_URL` to that development API address before `npm test` to include the HTTP integration test; otherwise it is skipped. `node scripts/validate-programmes.cjs` checks the new programme UI using isolated mock responses. These tests do not automate real Firebase sign-in and must not be pointed at a shared production environment.

## Local-first AI planning

Learning-plan generation uses Gemini only. Set `GEMINI_API_KEY` and `GEMINI_MODEL` in your private root `.env`, then restart the API. No local LLM service or model download is required.

## Start NLP on macOS

Skill analysis requires a separate Python NLP process in addition to the web/API services. In the project root:

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r services/nlp/requirements.txt
npm run dev
```

Keep that terminal open. `npm run dev` starts all three services; do not also start a second NLP process on port 8000. For API/web started separately, use `npm run dev:nlp` in another terminal. The launcher waits for NLP readiness before starting API/web, reuses only a compatible ready NLP service and does not retry failed model loads automatically. Ctrl+C stops owned development services and leaves reused NLP running. This is local development supervision, not a login/background service. First startup downloads the configured Sentence Transformer model and may take longer. Check `http://127.0.0.1:8000/health`: `embeddingAvailable:true` confirms semantic matching loaded. API `/api/health` must also report `nlp:true`. If the model fails to load, the service reports phrase-only availability; Gemini cannot substitute for semantic matching.

On the current Mac, the environment was created from `/opt/anaconda3/bin/python` with `--system-site-packages` to reuse its existing PyTorch installation. The launcher always uses the project `.venv` rather than whichever Python is active in the shell.

After restoring the service, reload the saved workspace if requested and run analysis again. The failed request preserves the saved profile and results.

## NLP startup and port conflicts

Use `npm run dev` for the combined workflow. Do not also run Uvicorn separately.
The launcher reads root `.env` and honours exported environment overrides,
including `NLP_API_URL`, model, embedding mode and similarity threshold.

- Free local address: use the project `.venv`, start NLP once, and wait up to three
  minutes for its model and configured matching mode. API/web start only afterward.
- Existing compatible service: verify `/health` and `/openapi.json` (project title,
  version/endpoints, pipeline version, model, threshold and embedding readiness),
  then reuse it. No new model process starts; Ctrl+C leaves that service running.
- Occupied or unresponsive/incompatible address: stop with a clear conflict message.
  Inspect the listener yourself. Stop only a service you recognise, or correct
  `NLP_API_URL` and restart. No unknown process is killed. A still-loading existing
  NLP process may need more time before the launcher can verify it; wait for its
  readiness and retry the command rather than starting another copy.
- Missing `.venv` or dependencies: follow the Python installation steps above.
  An existing compatible service can be reused without a local Python environment.
- Model/embedding failure or owned-service crash: inspect the Python logs and model
  access/settings, fix the cause, then rerun. No automatic full-model restart loop.
  Phrase-only mode is ready only when `ENABLE_EMBEDDINGS=false` is explicitly set.
- Remote/unavailable NLP: start that endpoint separately or correct the URL; the
  launcher never creates a local replacement for an unavailable remote service.

For separate terminals use `npm run dev:nlp`, `npm run dev:api`, `npm run dev:web`.
The standalone NLP command exits with success after verified reuse; it does not
stop that listener. Ctrl+C cleans up an NLP process only if this invocation owns it.
These are development commands, not background/login services.
