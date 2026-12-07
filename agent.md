# laluan.ai project guide

Module baseline updated 3 December 2026. For current agent workflow and collaboration rules, start with [AGENTS.md](AGENTS.md); current setup, contracts and status are in README.md, docs/CONTRACTS.md and PROGRESS.md.

## Project and end goal

laluan.ai is a web application that helps USM students relate completed learning to a target computing career, identify gaps in documented skill coverage and choose relevant university courses, electives or external learning activities.

The end goal is a usable student journey from academic profile to evidence-backed skill analysis, relevant recommendations, a saved learning plan and progress tracking. A student should understand why a skill matched, why a course is recommended and whether its known timetable conflicts with existing classes.

The minimum release must work for the supported careers and programmes. Unsupported careers and missing data must produce an explicit unavailable state. Broader occupational coverage and controlled retrieval are expansion work.

## Technology and ownership

| Area | Technology | Location |
| --- | --- | --- |
| Student interface | React, TypeScript, Vite | apps/web |
| Main API, authentication checks, application rules and persistence | Node.js and Express | services/api |
| NLP matching | Python, FastAPI, spaCy, Sentence Transformers | services/nlp |
| Student storage | PostgreSQL, locally run through Docker Compose | database and docker-compose.yml |
| Identity | Firebase Authentication and server-side Admin SDK verification | Frontend Firebase setup and API middleware |
| Optional plan generation | Gemini API | API plan generation |

The main API coordinates a separate Python NLP service. PostgreSQL currently stores each student's workspace in the JSONB state column of student_state, keyed by identity. analysis_history is defined in SQL but the current application does not write analysis results to that table. The catalogue is a server-side JSON file, rather than normalised PostgreSQL catalogue tables.

## Modules and minimum use-case coverage

The original 18 use cases remain the functional baseline. Interface improvements extend those scenarios.

### 1. Student authentication and academic profile

| Case | Minimum behaviour |
| --- | --- |
| S001 | Register, sign in and sign out through Firebase. Verify ID tokens on protected API requests and isolate student records. |
| S002 | Load, edit, validate and persist programme and year of study. Preserve saved data after reload. |
| S003 | Search and select completed courses through a bounded dropdown. Deduplicate IDs and reject courses outside the selected programme. |
| S004 | Select a preloaded target career or type a custom title in one field. Automatically associate an exact recognised title with its stored career profile. |

The single career field uses a styled, keyboard-accessible suggestion list. Saving a custom title does not establish an occupational skill profile for it.

### 2. NLP skill-gap analysis

| Case | Minimum behaviour |
| --- | --- |
| N001 | Run the actual NLP pipeline on documented CLOs and the selected career's skill vocabulary. Preserve supporting course sentences and identify the matching method. |
| N002 | Display matched skills from the computed NLP results, with course-level evidence, method and score. |
| N003 | Display required skills with no qualifying match in the student's recorded learning. Use the same skill set as the score and recommendations. |
| N004 | Calculate distinct covered skills divided by distinct required skills, multiplied by 100. Handle zero coverage, missing profiles and service failures explicitly. |

For the sourced careers, the implemented flow is:

1. Load the selected career's sourced technical skill names and aliases.
2. Match each catalogue course's CLOs through the local NLP service.
3. Use spaCy sentence segmentation and token phrase matching for explicit terms.
4. Use Sentence Transformer cosine similarity for semantic comparisons. The default threshold is 0.55 and is configurable.
5. Store course-level matches and comparison details in the workspace.
6. Combine the student's completed-course matches to calculate coverage.
7. Use the remaining required skills and the same computed course mappings to rank recommendations.

Manual course mappings were removed from the active USM catalogue. They must not be silently substituted for NLP output. Legacy test fixtures still exercise stored-mapping behaviour.

The course matching breakdown includes every required skill, including below-threshold results. Phrase coverage is the percentage of that course's CLOs containing a skill or configured alias, counting each CLO once. Semantic similarity is a separate measure. Phrase coverage is not the semantic acceptance threshold.

Repeated comparisons share an in-memory API cache keyed by career, skill definitions, course text and NLP configuration. Results are also persisted in student state. Restarting the API clears the shared cache. Input or configuration changes invalidate the cache key. The current cache does not replace a durable, shared catalogue mapping store.

### 3. Learning recommendations and planning

| Case | Minimum behaviour |
| --- | --- |
| L001 | Recommend relevant USM courses and electives for remaining skills. Respect programme membership and exclude completed courses. Rank by gap coverage and show known prerequisite or timetable information. |
| L002 | Recommend external activities only when documented skill mappings support their relevance. |
| L003 | Show course/resource details, source information, addressed skills and available prerequisite information. |
| L004 | Generate a learning plan through Gemini when configured. Validate activity IDs, prerequisite order, duplicate entries and relevance before saving. Offer a clearly identified local preview. |
| L005 | Save selected activities without immediately increasing readiness. Retain selections across reloads. |

A View recommendations button connects analysis results to the recommendation screen. Selecting a resource, generating a plan or changing a weekly goal must not count as completing a skill.

### 4. Dashboard, progress and timetable

| Case | Minimum behaviour |
| --- | --- |
| D001 | Show the saved career, coverage result, course counts, active learning and relevant schedule feedback. |
| D002 | Retain dated, career-specific progress snapshots and display them coherently. |
| D003 | Track Pending, In Progress and Completed activities. Record completion dates and support reversing completion. |
| D004 | Create, edit, remove and save semester sessions. Reject overlapping student sessions. Check recommended course offerings against the saved schedule when offering data exists. |
| D005 | Recalculate affected analysis, recommendations and progress when completed learning or the career changes. Preserve valid saved state when an operation fails. |

The weekly planner has Monday–Friday cells from 08:00–08:50 through 18:00–18:50. Students can drag a range within one day or select a cell with the keyboard. Highlights persist until another range is chosen. A compact editor appears beside the selection on desktop and as a bottom popup on mobile. Multi-hour sessions appear as continuous blocks.

Swap axes changes whether days or times run across the top and remembers the preference locally. List view and manual time entry remain available. Existing weekend or out-of-grid sessions remain stored and can be managed through List view.

Overlaps must be rejected by both the client and API. Adjacent intervals are allowed. Editing a session must exclude that same record from its overlap check. A course with unknown offering data must remain timetable unchecked.

## Data boundaries and present coverage

- The default catalogue contains 47 courses with CLOs from the USM 2026/27 handbooks for Software Engineering, Intelligent Computing and Computing Infrastructure.
- Current sourced occupational coverage consists of Software Developer and Systems Developer from KESUMA eMASCO. Source details and interpretation limits are recorded in docs/career-data.md.
- English skill labels are project paraphrases of the Malay source. Composite requirements are split into concepts. The selected technical vocabulary determines the denominator.
- Data Analyst retains its identifier but has no active verified skill set. It cannot currently supply a valid analysis denominator.
- Unknown career titles can be saved. Custom retrieval now searches eMASCO, validates fetched technical statements, caches immutable profiles and requires explicit confirmation for related occupations plus human review before NLP suggestions. Custom aggregate readiness/recommendations remain unimplemented. See docs/CAREER_RETRIEVAL.md for the implemented review/cache workflow.
- Course descriptions are stored, but the current matching request sends CLOs. Do not claim description matching without implementing and testing it.
- External-resource records remain illustrative and currently do not supply mappings for the new sourced technical vocabulary.
- Semester offering sessions and handbook prerequisites remain untranscribed. Their absence does not establish availability or prerequisite satisfaction.

## Constraints and limits

### Evidence and reliability

- Use traceable Malaysian occupational sources. Preserve provider, source location, occupation code, retrieval date and translation/normalisation decisions.
- Consult the user before substituting an alternative source when the selected source cannot support the requested data.
- Do not invent skills, source statements, courses, offerings, prerequisites or matches to produce a non-empty demonstration.
- Accept that a legitimate analysis may contain no qualifying matches or no suitable recommendations.
- NLP similarity and phrase occurrence indicate textual evidence of learning exposure. They do not establish mastery, employability or probability of success.
- The matching threshold and vocabulary still require evaluation against independently labelled course–skill examples. Functional browser tests do not establish educational accuracy.
- Completion of external activities is self-reported. The application has no certificate or proficiency verification service.
- Timetable checks depend on available semester/group data. Recommendations do not perform enrolment or guarantee eligibility.
- The catalogue and workflow are scoped to USM. Generalisation to other institutions requires separate data and integration work.
- There is no implemented live job-posting feed or autonomous occupational search agent.

### Security and persistence

- Keep .env, private service-account files, Gemini keys and saved raw provider responses out of Git, command output, reports and screenshots.
- Use verified Firebase identity and PostgreSQL for shared deployment. Local development sessions and file storage are development conveniences.
- Preserve identity isolation, transaction boundaries and revision-conflict handling. Failed NLP or provider requests must not overwrite valid saved results with fabricated replacements.
- Production startup requires authentication and database configuration. Keep private credentials on the backend.
- Do not move, rewrite or delete proposal documents or unrelated files as part of an implementation change.

### Interface expectations

- Use the lowercase laluan.ai brand, established purple/gold styling and left-side navigation.
- Provide clear matched/missing skill evidence and useful status feedback. Avoid duplicate result panels and unexplained confidence percentages.
- Use bounded selectors and scroll regions for long course lists and comparison details.
- Preserve keyboard access, visible focus, mobile usability and reduced-motion behaviour.
- Timetable selection, popups, continuous blocks and overlap protection must work in both axis orientations.

## Startup and verification

From the project root, start Docker Desktop and the database before the API:

```powershell
docker compose up -d db
npm run dev
```

Start NLP in a separate terminal:

```powershell
.\.venv\Scripts\python.exe -m uvicorn main:app --app-dir services/nlp --host 127.0.0.1 --port 8000
```

npm run dev starts the frontend and Express API. It does not start Docker or Python. The local model must be available and configured for semantic matching. A stopped NLP service prevents a fresh sourced-career analysis.

Run the relevant checks after changes:

```powershell
npm test
npm run build:web
.\.venv\Scripts\python.exe -m unittest discover -s services/nlp -p test_catalogue.py
```

Use the browser validation scripts with the catalogue and API mode they expect. Some use fixture responses. The optional HTTP test requires API_TEST_URL. Do not run fixture mutations against real student workspaces.

Minimum acceptance requires a real saved-profile → NLP → matched/missing skills → relevant recommendation journey, persisted reload, completed-course exclusions, programme filtering and failure recovery. Timetable work additionally requires all 55 cells, both axes, drag and keyboard selection, editing, contiguous blocks and overlap rejection to be checked. Debug failed checks before reporting completion and state any remaining skipped or unverified integrations.

## Guide maintenance

Keep this module guide aligned with implementation. Older entries in plan.md and validation notes describe earlier mapping-based behaviour. Verify current code, docs/CONTRACTS.md and PROGRESS.md before repeating those claims. Keep setup commands in README.md authoritative when guides differ.

Complete requested work within scope, preserve the use-case baseline and report decisions and limitations clearly. Commit or push only when the user requests it.

## Local-first planning update (4 December 2026)

Learning-plan generation now supports a feature-flagged Ollama-first provider with Gemini fallback. Read docs/local-ai-setup.md before changing provider policy. Legacy local mode is a deterministic preview; auto mode uses the configured AI policy. Generation runs outside persistence transactions, and revision conflicts discard stale drafts. Provider metadata is optional workspace state. Dynamic occupational retrieval/extraction remains deferred; custom titles do not create sourced skill profiles.
