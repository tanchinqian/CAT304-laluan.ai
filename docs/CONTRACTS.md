# Shared contracts

Checked against the current code on 6 December 2026. These document existing behaviour, not proposed endpoints. Implementations: `services/api/src/{application,domain,store,nlp-mappings}.js`, `services/nlp/main.py`, `apps/web/src/App.tsx`. Propose changes to the integration owner before editing shared contracts.

## Related-profile discovery extension (6 December 2026)

Unsupported target titles can request `POST /api/career/related` with `{revision,careerTitle}`. This mutation changes only `relatedProfiles:{query,status,profiles:[{id,score}],model?,threshold?}`; it never selects a profile or changes the career goal. Status is `ready|empty|unavailable`. Profiles come from the existing supported catalogue, not generated occupations. Their source metadata is not newly verified by semantic ranking. Saving an unsupported goal and a completed official-source search returning no match/confirmation also populate this discovery state. An unavailable NLP service produces an explicit unavailable result rather than a guessed fallback.

`POST /api/career/comparison` accepts `{revision,profile,careerId}`. The ordinary academic profile validator checks the draft programme/courses/title. A nonempty careerId must appear in the saved ready suggestion list for that same normalised goal and still exist in the catalogue; other IDs, mismatched queries and stale revisions are rejected. An empty careerId removes the comparison. Selection persists `profile.comparisonCareerId`, preserves `profile.careerTitle`, leaves the exact-match `profile.careerId` empty and clears obsolete analysis/plan/mappings. The student runs analysis afterwards. Ordinary profile saves preserve a server-selected comparison only while the custom goal is unchanged; a changed goal or exact catalogue selection clears it. Client-supplied comparisonCareerId alone cannot select a profile.

`careerIdFor(profile)` returns exact careerId, otherwise the explicit comparisonCareerId. Coverage, course mappings, recommendations, plan generation and progress filtering use this effective profile ID. Scores remain skill coverage for that profile, not verification of the unseen career. The UI shows Related profiles as inspectable choices, the unchanged goal and selected comparison context. Existing records without comparisonCareerId retain their behaviour. Official-source confirmation also retains the student's input title while displaying the retrieved canonical occupation separately.

The internal NLP service accepts `POST /related-profiles` with `{query,profiles:[{id,text}]}` (query 3–120 characters, 1–100 bounded profiles). Sentence Transformer cosine similarity ranks the catalogue title/skill text; at most three rows at or above 0.35 are returned with model/threshold metadata. This initial retrieval threshold is not an occupational-equivalence or confidence percentage. Missing embeddings return `available:false` and no suggestions. The API rejects malformed, duplicated, unknown or below-threshold results. This endpoint is separate from CLO `/match` and does not modify its thresholds or scores. It requires the updated Python service to be restarted.

### Existing source retrieval

`POST /api/career/retrieve` accepts `{revision,careerTitle,sourceCode?}`. Authentication and revision rules follow ordinary mutations. An unconfirmed known catalogue title resolves without source/model calls; static catalogue provenance remains a separate review task. Other titles use the public eMASCO search and fetch their actual technical statements. A related detailed occupation requires explicit `sourceCode` confirmation from the returned candidate list; codes are never treated as URLs.

Successful profiles are shared by database in `career_profile_versions` and `career_profile_cache`, separately from student_state. SQL is in database/career-profiles.sql and is applied on startup. Profile payloads are immutable; review metadata can change through the operator CLI. Request keys include title/policy/model/taxonomy and the approved-source index fingerprint (`configuration.sourcePolicyHash`); occupation keys also include source content hash. Only approved, implemented technical-evidence sources in `services/api/src/career-source-index.json` may serve retrieval. Currently this is eMASCO alone. PostgreSQL locks serialise extraction producers. Development file caching is single-process only.

Workspace fields: `careerRetrievalOutcome` is `matched_catalogue|source_checked|needs_confirmation|no_source_found`; `careerRetrievalQuery`, human-readable `careerRetrievalStatus`, `careerSourceCandidates:[{code,title,url}]` and `careerRetrievalCached` support feedback. The picker retains unsaved title text for no-source/confirmation outcomes. These outcomes save feedback while preserving existing profile/analysis/plan; validation/provider/storage failures preserve the saved revision and return 400/503, with 409 for stale requests. Retrieval runs outside the student transaction; final save rechecks revision.

`retrievedCareer` contains `source:emasco`, `verificationStatus:source-checked`, `reviewStatus`, version, canonicalTitle, occupationId, `skills:[{id,name,aliases,matchedCatalogue,extractedNames,evidence:[{statementIndex,quote}]}]`, matchedSkillIds, source documents and configuration (policy, normalisation, taxonomy/model versions). Each source includes provider, canonical URL, occupation code/title, technical section, exact statements, retrievedAt and contentHash. This is source-provenance checking; human review is still required for interpretation and coverage scope.

Only source-checked, human-approved custom versions can feed NLP suggestions. Pending/rejected/legacy unverified profiles are blocked. Reads and refreshes load current review status from shared storage. Custom aggregate analysis remains null; scoring/recommendations/plans require separate implementation. The interface retains one Target career picker with **Find official career profile**, source evidence and explicit related-role confirmation. Review/refresh commands are documented in [CAREER_RETRIEVAL.md](CAREER_RETRIEVAL.md); no public approval endpoint exists.

Title comparison and suggestions share `shared/career-titles.mjs` (normalisation version 1) between the UI and API: NFKC, case/whitespace/dash normalisation, preserved technical symbols and explicit spelling aliases. Full normalised matches alone resolve an ID; substring matches only filter suggestions. Ambiguous aliases resolve to no unique profile. A supplied known title is saved as canonical catalogue ID/name, overriding a conflicting valid client ID; an unknown, ambiguous or blank supplied title clears a stale ID. Omitted careerTitle retains the existing validated-ID path. Existing records are not rewritten on read. New custom titles invalidate previous custom suggestions; cosmetic spelling changes do not invalidate the retrieved profile. See [the retrieval specification](CAREER_RETRIEVAL.md) for current versus planned source verification and profile versioning.

## Service and identity boundaries

Browser → Express REST JSON → PostgreSQL or local files. Express → Python NLP HTTP JSON. Browser → Firebase sign-in; Express verifies the resulting ID token. Only Express calls Gemini. Default ports/origins and setup belong in README.md.

- `GET /api/config` is public: `{authRequired, storage, geminiConfigured}`. Storage labels identify configuration, not a live database probe.
- `GET /api/health` is public: `{api:true, storage, nlp:boolean}`. NLP means its health HTTP request succeeded, not that embeddings loaded. Inspect NLP health separately.
- Other `/api/*` routes require `Authorization: Bearer <Firebase ID token>` when `AUTH_REQUIRED=true`. API derives ownership from verified UID and checks revocation.
- In development mode use `x-dev-session` with a 36-character hexadecimal/hyphen ID generated by the browser. Stored identity is `dev:<session>`. This is not authentication. Never accept a client UID as account ownership.
- JSON request limit is 200 KB. CORS origins come from comma-separated `WEB_ORIGIN`.

## REST requests

All mutations include **`revision`**, copied from the latest returned workspace. They return the full updated workspace with derived recommendations, enriched plan items and activity checks. Successful responses currently use HTTP 200. The server increments revision once per committed mutation. Refresh after 409 rather than blindly retrying stale changes.

| Method/path | Body in addition to revision |
| --- | --- |
| `GET /api/catalogue` | None; runtime catalogue JSON |
| `GET /api/workspace` | None; current workspace |
| `PUT /api/profile` | `profile:{programme,year,careerId,careerTitle?,courses:string[]}` |
| `POST /api/analyze` | No other fields |
| `PUT /api/activities` | `ids:string[]`; replaces saved selection, max 100, deduplicated; retains existing selected statuses |
| `PATCH /api/activity` | `id`, `status` from the enum below |
| `PUT /api/goal` | `goal:{target,weekStart}` |
| `PUT /api/timetable` | `semester`, `timetable:[{course,group,day,start,end}]`; replaces saved sessions |
| `POST /api/plan` | `mode:"local"` or `"gemini"` |

Profile rules: programme is an existing programme ID, year is a string `"1"`–`"4"`, completed courses are unique catalogue IDs belonging to that programme. Completion-year tags must also be between Year 1 and the selected year of study. Career ID is a catalogue ID or `""`. Optional career title is trimmed, at most 120 characters. The single frontend picker resolves recognised titles to IDs; an unknown title does not acquire skills merely by being saved. Changed career/course/programme data triggers refresh during profile save.

## Workspace and catalogue

Persisted `student_state(uid TEXT PRIMARY KEY, state JSONB)` holds one workspace per identity. PostgreSQL mutations use transactions and row locks; development files use queued updates and replacement writes. `analysis_history` exists in the SQL schema but is not written by the current app. Runtime catalogue records are in JSON, not normalised database tables.

Important workspace fields:

| Field | Shape/meaning |
| --- | --- |
| `revision`, `catalogueEdition` | Concurrency counter and catalogue compatibility marker |
| `profile` | Validated profile above; `courses` means completed courses |
| `activities` | Record of activity ID → `"Pending"`, `"In Progress"`, `"Completed"` |
| `activityCompletedAt` | Activity ID → UTC ISO timestamp, added on completion and removed on reversal |
| `analysis` | `null` or `{careerId,covered:string[],missing:string[],required:number,score:number,sources,mappingVersion?,date}` |
| `nlpMappings` | `{careerId,version,configuration,courses,comparisons}` indexed by course ID |
| `snapshots` | Up to 200 `{date,careerId,score,covered:number,reason}` entries |
| `plan` | Ordered `{id,order,explanation}` records; response enriches with `item` and `conflicts` |
| `semester`, `timetable`, `weeklyGoal` | Scheduling data and optional goal |
| `analysisStatus`, `planStatus` | Human-readable messages; not stable enums to use as protocol discriminators |

Catalogue collections: `programmes`, `courses`, `resources`, `careers`, `skills`, with edition metadata. IDs link the records. Programme `requirements` reference `courseId`; careers reference skill IDs. Courses supply `outcomes:string[]`, description, prerequisites and offerings. Skills supply names, aliases and provenance where sourced. Resources are external activities. Inspect actual source records before changing their shape or IDs.

Recommendations are derived records with `kind:"course"|"external"`, `skills`, `addressed`, `rank`, `unmet` prerequisite IDs and `conflicts`. `rank` is the fraction of current missing skills addressed (0–1). Completed activities/courses are excluded; university courses must belong to the programme. A non-empty `unmet` list and conflict flags need to remain visible; being recommended does not guarantee enrolment eligibility.

## NLP request, evidence and units

`GET /health` on Python returns `{status,phraseMatcher,embeddingAvailable,model,threshold,pipelineVersion}`. The current pipeline version is 2. `POST /match` accepts:

```json
{
  "outcomes": ["Apply programming concepts."],
  "skills": ["Programming"],
  "aliases": {"Programming": ["programming concepts"]}
}
```

Bounds: 1–200 outcome strings, 1–100 skill strings. Aliases are keyed by skill name. Current semantic input uses CLO sentences and skill names, not course descriptions or full occupational paragraphs.

Response contains `matches:[{name,score,method,evidence}]`, `missing:string[]`, `readinessScore`, `embeddingAvailable` and normally `comparisons`. Each comparison includes `name`, `matched`, `method`, `phraseCloCount`, `cloCount`, `phraseCoverage`, `threshold`, `semanticSimilarity`, `closestEvidence`. Empty/whitespace-only skill lists can return the reduced response without comparisons; consumers must handle absence.

- `method` is `phrase` or `embedding` for accepted matches; an unmatched comparison can have `method:null`.
- Phrase score is 1.0 for explicit token phrase/alias occurrence. It is not a probability. `phraseCoverage` is 0–100% of course CLOs containing the term, counting each CLO at most once.
- Raw cosine similarity is −1 to 1, nullable when embeddings are unavailable. The default acceptance threshold is **0.55**, configurable. Display percentage conversion does not make it a confidence/proficiency measure. Phrase acceptance is independent of semantic threshold.
- API validates match names, score 0–1, method and evidence occurring in actual course text before storing accepted mappings.
- Main-API readiness is `round(100 × distinct covered required skills / distinct required skills)`. Its aggregate is authoritative for the UI, not the NLP service's single-request `readinessScore`. No valid denominator/mapping means unavailable (`analysis:null`), not a made-up zero. Valid zero coverage is distinct from unavailable analysis.
- Only completed learning contributes. Reversing completion removes that contribution; duplicate skill evidence counts once. External illustrative records currently provide no mappings for sourced careers.
- Shared API cache is in memory (max 16 entries), keyed by career, skill definitions, CLO text and NLP health configuration. Workspace mappings are persisted separately. API restart clears the shared cache; input/config changes create a new version.

## Scheduling, dates and plan states

Times are local wall-clock **24-hour `HH:mm`**, without timezone conversion. Weekdays use full English names Monday–Sunday. Sessions require `start < end`; maximum 100. Same-day overlap uses `a.start < b.end && b.start < a.end`, so adjacent sessions are allowed. Semester is a 1–30 character identifier using letters/digits/underscore/slash/hyphen, e.g. `2026/27-1`.

The grid displays Monday–Friday, 08:00–18:50, in 55 selectable 50-minute cells. The API accepts valid times on all seven days; preserve out-of-grid sessions in List view. Axis orientation is a local UI preference, not a changed stored session format.

Offering checks return per-group `{group,status,overlaps:string[]}` with status `"Timetable not checked"`, `"Timetable conflict"` or `"No conflict detected"`. Missing offerings/sessions cannot mean available. One clashing group cannot invalidate all groups.

`weekStart` is a real Monday date in `YYYY-MM-DD`; weekly target is an integer 1–20 activities. Analysis/completion/update timestamps are UTC ISO strings. Plan `order` starts at 1, length 1–30 when validating generated plans; IDs must be unique and eligible, prerequisites ordered and saved eligible selections included. An empty plan is legitimate when no plan is available/needed. Gemini failure may return HTTP 200 with preserved prior plan and an updated status, so inspect the workspace result. Local preview makes no Gemini call.

## Errors and unavailable states

Express errors use `{ "error": "Human-readable message" }`:

| Status | Meaning/action |
| --- | --- |
| 400 | Invalid inputs or unsupported analysis request; correct the fields |
| 401 | Missing/expired/revoked identity or invalid development session; reauthenticate as appropriate |
| 409 | Workspace revision changed; reload before resubmission |
| 503 | Sourced NLP refresh failed; preserve last saved state and retry when service recovers |
| 500 | Unexpected failure; generic preserved-records message |

Python request validation uses FastAPI's 422 `detail` format, not Express's error envelope. Network failures have no HTTP status. Do not expose secrets/raw provider replies in errors.

UI must distinguish initial/unavailable analysis, valid zero matches, no relevant recommendations, unknown career, missing offering data, processing, save success and recoverable failure. These are semantic states, not a new enum currently supplied by the API. Catalogue edition reconciliation preserves previous data under `previousCatalogue` and requires profile review; it must not reinterpret old results as current evidence.

## Learning-planning extension (8 December 2026)

Additive JSONB workspace fields: `academicRecords:[{courseId,result,grade,semester,provenance}]`
with result `passed|failed|in-progress|unknown`, nullable grade/semester and server-set
`student-reported` provenance. Legacy completed selections remain intact, without
awarding credits. Explicit failed/in-progress results remove completed selection;
passed records add it. Activity completion remains separate from reported passes.
`planning:{weeks,otherCredits,blocks:[{day,start,end}],estimates:{activityId:hours}}`
uses local wall-clock times, 1–52 weeks, nullable other credits and positive hours.
Blocks cannot overlap each other or saved class sessions. Estimates are student
estimates, not provider durations. University total SLT is credits × 40, not contact
hours. No approved credit-load policy is inferred from contradictory handbook text.

`PUT /api/academic-records` accepts `{revision,records}`; `PUT /api/planning` accepts
`{revision,planning}`. Existing identity/revision/rollback rules apply. Derived
`creditLedger` counts each reported passed programme course once, with category
breakdown, planned credits and incomplete total when other credits are unknown.
`eligibility:{status:eligible|ineligible|unverified,reasons}` is returned per
recommendation. Unknown rules and offerings never imply eligible. Draft selections
can retain unverified candidates; ineligible new selections are rejected. Gemini
can order draft candidates but cannot remove eligibility reasons or confirm them.

`roadmap` is derived on every read: status `empty|draft|schedule-checked`, reasons,
workload hours, capacity, milestones and fingerprint. Changes to academic records,
semester/schedule, availability, selections, source versions or plan immediately
recompute it. Draft is useful for exploring; schedule-checked is not enrolment.
External learning has no university credits. Existing fixture resource IDs remain
archived for history and are excluded from new runtime recommendations.

External mappings share `nlpMappings.courses` for backwards compatibility; activity
IDs are unique across types. Source version/outcomes participate in the cache key.
Only source-checked resources with published outcomes enter NLP; no fixture skills
are substituted. Free resources precede paid/unknown-cost external resources.

Optional knowledge checks use versioned, source-linked questions. `GET /api/quiz/:id`
returns a question without its answer; `POST /api/quiz` accepts revision, id and
answer index, only after completion. Bounded attempts store source/question version,
answer, correctness and timestamp independently of credit or coverage. No pass or
professional competence is awarded. Questions without reviewed content stay unavailable.

Additional planning fields: `timetableConfirmed` is a student declaration that
saved commitments are complete; it is never an institutional verification. A
schedule-checked roadmap exposes deterministic `allocations` with activityId,
week (1-based relative to the planning period), day and local HH:mm start/end.
Only available blocks are allocated, splitting an activity across blocks as needed.
Unknown duration/rules leave the plan draft. University candidate workload/advisory
metadata is read from the immutable audit; reviewed prerequisites/load policies
use the separate validated `reviewed-rules.json` overlay. The overlay is currently
empty pending source clarification. Human-approved practice questions are enabled;
API answers/explanations are withheld until submission, with feedback persisted.

## Completion-year integration (8 December 2026)

`profile.courseYears` maps selected course IDs to a year of study (strings 1–6,
not greater than profile.year). It is optional metadata, not a pass, grade or
academic semester. Older profile clients retain existing tags for kept courses;
removing a selected course clears its tag. Result changes that remove a completed
course also remove its completion-year tag. Passed result records do not invent a
year. Coverage evidence may include `completionYear` without changing the score.

One server `completedLearning` set combines profile selections and completed
tracked activities, deduplicates their IDs and excludes explicitly failed/ongoing
academic results. Analysis, pending-mapping checks, recommendations and plan
completion checks share it. Credits still require reported passes; completion-year
metadata and tracker checkboxes alone award no credits. The interface keeps one
course picker; academic-result controls add grade/result/semester details rather
than introducing a second completed-course picker.

## Cross-page consistency (8 December 2026)

`activitySummary:{ids,total,completed,remaining}` uses the union of saved choices and
current-career plan IDs. Roadmap milestones/workload and planned credits use the same
set; passed/historically completed courses are excluded from planned credits, and
only supported university requirements contribute. Completed milestones remain in
history with zero remaining workload. An all-completed roadmap has status completed
and needs no new study capacity. University workload defaults to credits × 40 SLT;
external duration defaults to the published duration or unknown. Student estimates
override these explicitly. Local edits preview totals; saved checks remain labelled.

`planNeedsUpdate` marks changed choices requiring reordered generation. Removing a
saved choice removes its plan row. Adding tracking for an existing plan row does not
require changing its order. Completion/result mutations retain the existing plan and
use persisted mappings when their input version is valid; they do not call NLP or
Gemini in that case. If mappings are stale, the learning change saves and analysis
is marked unavailable until Run Analysis, rather than making completion depend on
provider availability. Explicit Run Analysis and plan generation retain their provider
checks. Pending↔In Progress needs no coverage refresh.

Profile changes cannot silently contradict a recorded passed/failed/ongoing result;
400 explains which academic result needs updating. Saving results synchronises
existing course tracker statuses and completion timestamps. Responses also expose
completedCourseIds for overview counts. Switching programmes retains nonshared
academic results in academicRecordHistory keyed by programme and restores records
when returning; it does not convert a completed checkbox into a passed grade.

timetableCourses provides conflict checks for recommended, saved/planned and
handbook-year courses, including selected courses no longer addressing a gap.
Timetable/semester edits clear planning.timetableConfirmed until explicitly checked
again. Unknown institutional offerings remain unknown. New response fields are
additive; no SQL/dependency changes. Result/availability drafts survive unrelated
saves and leaving their page asks before discarding unsaved work.

Academic-result selection sync: `PUT /api/academic-records` optionally accepts
`selection:{courses,courseYears?}`. It validates the course selection against the
saved programme/year, applies it and results in the same revision-protected
transaction, and retains server-owned career/comparison fields. It cannot alter
programme, year or career. A failed validation rolls back both. Older callers that
omit selection retain the existing contract. Removing a selected course never
deletes its recorded grade implicitly. Records outside the current selection are
preserved in saved history without rendering extra result fields. The main result list and unconfirmed count follow draft course selection;
passed/planned credit totals are labelled saved until the mutation succeeds.

`POST /api/profile/reset` accepts revision only and uses the normal identity,
transaction and stale-revision rules. After UI confirmation it resets programme,
year (1), completed-course/year tags, academic results/programme result history,
career/source/comparison choices, analysis/snapshots and generated plan. It keeps
identity, timetable, semester, study availability, saved activities, completion dates
and quiz history. Existing saved learning may still appear as personal draft learning;
this is not an account/workspace deletion. The UI resets unsaved result drafts only
on a successful response; cancellation or a failed/stale reset preserves saved data.

### Gemini-only generation (9 December 2026)

Gemini is the sole LLM provider. `/api/plan` mode `gemini` generates with Gemini; `auto` remains a compatibility alias, and `local` remains the deterministic development preview. Config capability `providerPolicy` is `gemini`; `generationConfigured` requires both Gemini key and model. Local readiness and local-first flags are retired. Previously saved provider metadata and plans remain readable without migration. Generation validation, bounded retries, revision checks and previous-plan preservation remain in place.

### Actual completed-course years (revised 12 December 2026)

The current requester-approved policy supersedes the 10 December strict lock.
Completion dates describe when the student actually completed a course, including
later retakes or advisor-adjusted sequencing. Year 1–4 dates are allowed up to the
current study year; a future completion date is rejected by UI and API. Programme
membership and recognised-course validation are unchanged.

Handbook ideal-plan and synthetic demo years are labelled guidance only. Missing
or ambiguous placements do not block recording completion. No year is inferred
from course-code digits. Existing dates are retained, not rewritten; lowering the
current study year below a saved completion date requires correcting the inputs
before saving. Undated legacy selections remain supported. Profile and academic-
record selection saves use the same date validation. This does not prove course
registration/prerequisite eligibility or verify the student's reported completion.

### Grade-only academic input (10 December 2026)

Academic results use one Grade selector plus completion semester. The payload and
stored shape remain `{courseId,result,grade,semester}`; no migration is required.
For new UI grade choices, A through C set `passed`, F sets `failed`, and C−, D+,
D and D− set `unknown` (no earned credits) pending reviewed course-specific passing
requirements. Unknown and In progress are explicit ungraded choices in that same
selector. These conservative application conversions are not a graduation audit.
The handbook’s grade-point table (IC PDF 33 / printed 26) supports the letter
vocabulary, including D−; it does not prove one passing threshold for all courses.

The UI represents existing records that differ from this conversion with a saved
choice and leaves their grade/result untouched unless the user chooses a new value.
This includes passed/failed records without grades. Editing only the semester
preserves the saved grade/result. API clients can still send supported legacy
result/grade pairs; the existing passed-with-F rejection remains. D− is accepted
and ordered below D for prerequisite comparison. Other identity, revision and
completion-sync behaviour is unchanged.

### Previously taken learning in recommendations (10 December 2026)

Completed learning includes profile selections, Completed tracker items and passed
academic records, even when legacy checkbox/tracker state has not synchronised.
Failed and in-progress academic records override stale completed flags through
the existing activity-status precedence. Unknown/unconfirmed grades alone do not
establish completion; a separate completed-course declaration still does.

Browse recommendations exclude completed and ongoing items, including ongoing
external learning. Failed courses remain subject to normal missing-skill, programme
and eligibility checks and carry additive `retake:true` metadata for a visible
retake label. A failed result does not guarantee enrolment eligibility. Grades below
C keep the user-approved unconfirmed treatment introduced in improvement 1.

Internal planning/generation calls include ongoing items so new-opportunity
filtering cannot drop active work from a regenerated plan. The default
recommendations response used by Learning Opportunities excludes them. Saved plans,
activity history and revision/persistence controls remain intact. Grade/status
mutations and workspace reads recompute recommendations from saved state.

### Mixed synthetic options (revised 12 December 2026)

Default runtime catalogue loading appends ten labelled SYN-* examples in memory.
The official JSON, real programme requirement lists and catalogue edition are not
rewritten. `syntheticAvailable:true` enables an off-by-default display preference
shared between Academic Profile and Recommendations. It is not an eligibility or
security boundary. Reload resets the preference to off; saved demo selections are
retained and remain visible for review. Saved synthetic learning can still
contribute to analysis/plans when its new-option display is hidden, with a visible
synthetic-data notice. Removing a saved selection uses the existing explicit flow.

Synthetic records have compatible programmeIds for browsing/selection, but do not
become official programme requirements. API validation accepts their grades and
completion dates in those programmes. The credit ledger separates `demoEarned`
and `demoPlanned` from official `earned`, `planned`, categories and totalPlanned.
Synthetic assumptions never establish official registration eligibility or consume
the official credit-load allowance. No offerings or manual skill mappings are
seeded. Existing NLP derives textual matches; a catalogue restart needs Analysis
to refresh cached input versions. No SQL or dependency changes.

The optional standalone demo builder remains available, with its own programme,
edition and catalogue-reconciliation behaviour. Original course/programme/resource
records are retained there; it uses the same ten labelled source definitions.

### Selected-course results only (12 December 2026)

Academic Profile renders grade/semester rows only for the current completed-course
selection. The former Other saved or planned course results section is removed.
Rows follow draft selection immediately; the save button is disabled when no
selected rows exist. Pending activities alone never create result fields.

The component retains the full saved academic-record array and submits it when
editing visible rows. Selection-aware API saves preserve unchanged hidden records
without reselecting those courses or changing their trackers. Explicit new/changed
records and selected records still perform normal completion synchronisation;
legacy requests without selection keep their previous semantics. Existing passed-
result removal safeguards, provenance validation, revision checks and atomic rollback
remain. Reset intentionally clears academic records, retains saved activities and
does not recreate hidden result fields from those activities. No schema migration.

### Practice dismissal (12 December 2026)

Quick practice exposes Close before submission and after failed saves, and Done
after successful feedback. Closing the inline fieldset submits no request and
does not remove attempt history. Focus returns to its launch button, waiting for
that button to become enabled if a save is already in flight. A previously
submitted request may finish and update saved history; its late response cannot
reopen or modify the dismissed question. Retrying still refetches the current
question/version and clears the local answer. No modal role or focus trap is used.

Run `node scripts/verify-practice-dismissal.cjs` with an installed Playwright
Chromium browser (or BROWSER_CHANNEL for an installed supported browser). It owns
a temporary Vite port and uses mocked API data; it never calls the real student
API or writes student records. It covers desktop/mobile close paths, failed saves,
late responses, keyboard focus, retry and history reload. CI wiring and restoration
of the existing learning-planning runner remain separate P2 work.


### Discarded-plan generation details (12 December 2026)

`planGeneration` describes the current generated plan only. Profile reset,
comparison/source-profile invalidation, loss of valid analysis and catalogue
reconciliation clear it when discarding a plan. Successful mutations also remove
it when no plan rows remain (including deselecting the final saved activity).
Local previews and no-gap/no-resource outcomes continue to clear AI provenance.
Workspace responses omit stale provenance for legacy empty plans and plans hidden
because their NLP mappings are outdated; reads do not rewrite saved records.
Generation failures retaining a previous plan retain its generation details.
No endpoint or schema change; existing revision and rollback rules apply.


### Consistent assessment career in planning (12 December 2026)

Selection coverage previews, remaining generated-plan gaps and the Gemini prompt's
`career` use the effective assessment career: exact `profile.careerId`, otherwise
the selected `profile.comparisonCareerId`. The student's custom career title is
retained. Preview analysis and plan ownership must still match this assessment
career; outdated mapping checks remain in effect. No comparison means no
comparison-based preview. The generation fingerprint already includes the full
profile, so changing/removing a comparison changes the fingerprint without a new
format or migration. These previews indicate mapped skill coverage, not verified
competence or coverage for the original custom goal.


### Preview eligibility and the primary plan view (12 December 2026)

Workspace responses add `planningOptions`: the same current mapped/eligible-status
recommendation rows as generation uses, including ongoing work. `recommendations`
continues to exclude ongoing/completed learning for new-opportunity browsing.
The selection preview uses planningOptions (falling back to recommendations for
older APIs), excludes `eligibility.status === "ineligible"` from activity/skill
counts, and reports blocked/missing IDs without deleting selections. Available
blocked rows show their supplied eligibility reasons. Unverified rows remain
possible learning with existing prerequisite/schedule advisories; they are not
confirmed registration approval. Ongoing work remains previewable without
increasing readiness; completed work leaves the prospective preview.

The Learning Plan has one primary USM/external activity display with the existing
interactive tree/list/search. Activity cards retain milestone order/workload,
status controls and course outcomes; completed cards host their optional practice
and feedback. Capacity settings and study allocations remain in disclosures;
there is no second flat roadmap/completion list. Availability drafts, navigation
confirmation, persisted history and practice dismissal semantics remain intact.
Academic result panels stretch consistently, while selected-course columns adapt
to their panel width rather than monitor-wide breakpoints.

`node scripts/verify-learning-planning.cjs` owns temporary API/web ports and
file-backed disposable students, with NLP mocked and AI generation disabled.
It defaults to installed Playwright Chromium, supports optional BROWSER_CHANNEL,
and cleans up its own processes and student files. CI installs Chromium and runs
it plus the practice dismissal check; production services are not acceptance
claims from these fixture runs. GitHub CI execution requires a push/PR run.


### Practice recovery and CI platforms (12 December 2026)

Practice Close/Done is placed beside the question, above the answer controls, so
bottom error notifications do not cover the dismissal action on narrow/short
screens. The regression clicks Close while a failed-save notification remains
visible, verifies focus returns without recording an attempt, and retains the
keyboard/retry/history/in-flight-response checks. Viewports include 1365×900,
390×900, 390×640 and 320×640. No force clicks or prior toast dismissal are used
for the failed-save Close assertion.

CI uses an independent Ubuntu/macOS/Windows matrix (`fail-fast: false`), the pinned
Node version, API tests, the production web build and both owned browser runners.
Chromium system dependencies are installed on Linux; other platforms install
Chromium directly. The workflow configuration is locally checked; actual remote
OS results are available only after a pushed PR/workflow run.
