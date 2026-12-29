# Shared contracts

## Synthetic demo courses

The default catalogue includes ten labelled `synthetic: true` courses. They have project-authored outcomes, demo credits and prerequisite links. They do not enter official programme requirements. `creditLedger.demoEarned` and `demoPlanned` report their credits separately. Saved demo activities may contribute to NLP-based skill coverage. See [the demo catalogue guide](../data/synthetic/README.md).

Workspace responses may include `planGeneration: {provider: "gemini", model: string, generatedAt: ISO-8601 timestamp}` for a validated Gemini plan. Local previews and cleared plans have no generation metadata. A failed generation retains the previous plan and its metadata. Saved eligible activities that Gemini leaves out are appended after its rows with a locally written explanation, then the whole plan is validated.

## Saved plan skill coverage

Workspace responses include `unaddressedPlanSkills: string[] | null`. The list contains current missing skill IDs that no saved plan activity addresses through accepted mappings. Ongoing activities count as planned coverage, while known ineligible activities do not. `null` means there is no current matching analysis or saved plan to evaluate. An empty list means all current gaps have planned coverage. This derived field does not change readiness, credits or saved data.

Checked against the current code on 6 December 2026. These document existing behaviour, not proposed endpoints. Implementations: `services/api/src/{application,domain,store,nlp-mappings}.js`, `services/nlp/main.py`, `apps/web/src/App.tsx`. Propose changes to the integration owner before editing shared contracts.

## Related-profile discovery extension (6 December 2026)

Unsupported target titles can request `POST /api/career/related` with `{revision,careerTitle}`. This mutation changes only `relatedProfiles:{query,status,profiles:[{id,score}],model?,threshold?}`; it never selects a profile or changes the career goal. Status is `ready|empty|unavailable`. Profiles come from the existing supported catalogue, not generated occupations. Their source metadata is not newly verified by semantic ranking. Saving an unsupported goal and a completed official-source search returning no match/confirmation also populate this discovery state. An unavailable NLP service produces an explicit unavailable result rather than a guessed fallback.

`POST /api/career/comparison` accepts `{revision,profile,careerId}`. The ordinary academic profile validator checks the draft programme/courses/title. A nonempty careerId must appear in the saved ready suggestion list for that same normalised goal and still exist in the catalogue; other IDs, mismatched queries and stale revisions are rejected. An empty careerId removes the comparison. Selection persists `profile.comparisonCareerId`, preserves `profile.careerTitle`, leaves the exact-match `profile.careerId` empty and clears obsolete analysis/plan/mappings. The student runs analysis afterwards. Ordinary profile saves preserve a server-selected comparison only while the custom goal is unchanged; a changed goal or exact catalogue selection clears it. Client-supplied comparisonCareerId alone cannot select a profile.

`careerIdFor(profile)` returns exact careerId, otherwise the explicit comparisonCareerId. Coverage, course mappings, recommendations, plan generation and progress filtering use this effective profile ID. Scores remain skill coverage for that profile, not verification of the unseen career. The UI shows Related profiles as inspectable choices, the unchanged goal and selected comparison context. Existing records without comparisonCareerId retain their behaviour. Official-source confirmation also retains the student's input title while displaying the retrieved canonical occupation separately.

The internal NLP service accepts `POST /related-profiles` with `{query,profiles:[{id,text}]}` (query 3–120 characters, 1–100 bounded profiles). Sentence Transformer cosine similarity ranks the catalogue title/skill text; at most three rows at or above 0.35 are returned with model/threshold metadata. This initial retrieval threshold is not an occupational-equivalence or confidence percentage. Missing embeddings return `available:false` and no suggestions. The API rejects malformed, duplicated, unknown or below-threshold results. This endpoint is separate from CLO `/match` and does not modify its thresholds or scores. It requires the updated Python service to be restarted.

### Existing source retrieval

`POST /api/career/retrieve` accepts `{revision,careerTitle,sourceCode?}`. Authentication and revision rules follow ordinary mutations. An unconfirmed known catalogue title resolves without source/model calls; static catalogue provenance remains a separate review task. Other titles use the public eMASCO search and fetch their actual technical statements. A related detailed occupation requires explicit `sourceCode` confirmation from the returned candidate list; codes are never treated as URLs.

Successful profiles are shared by database in `career_profile_versions` and `career_profile_cache`, separately from student data; `student.profile_version` refers to them. SQL is in database/career-profiles.sql and is applied on startup. Profile payloads are immutable; review metadata can change through the operator CLI. Request keys include title/policy/model/taxonomy and the approved-source index fingerprint (`configuration.sourcePolicyHash`); occupation keys also include source content hash. Only approved, implemented technical-evidence sources in `services/api/src/career-source-index.json` may serve retrieval. Currently this is eMASCO alone. PostgreSQL locks serialise extraction producers. Development file caching is single-process only.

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
| `POST /api/analyze` | Optional `regeneratePlan:false` refreshes recommendations and keeps the existing plan for a separate refresh |
| `PUT /api/activities` | `ids:string[]`; replaces saved selection, max 100, deduplicated; retains existing selected statuses |
| `PATCH /api/activity` | `id`, `status` from the enum below |
| `PUT /api/goal` | `goal:{target,weekStart}` |
| `PUT /api/timetable` | `semester`, `timetable:[{course,group,day,start,end}]`; replaces saved sessions. A workspace holds one timetable, so every row is stored with the top-level semester. Sessions also hold self-study time added from the Learning Plan study planner (`group` defaults to `Self-study`; `course` is a course ID, or the name of an external activity) |
| `POST /api/plan` | `mode:"local"` or `"gemini"`. Optional `savedRecommendationsOnly:true` limits generation to saved eligible recommendations and removes stale pending activities after a successful refresh. Completed and ongoing learning are retained. |

Profile rules: programme is an existing programme ID, year is a string `"1"`–`"4"`, completed courses are unique catalogue IDs belonging to that programme. Completion-year tags must also be between Year 1 and the selected year of study. Career ID is a catalogue ID or `""`. Optional career title is trimmed, at most 120 characters. The single frontend picker resolves recognised titles to IDs; an unknown title does not acquire skills merely by being saved. Saving changed career, course or programme data invalidates current skill coverage. Use POST /api/analyze to recalculate it.

## Workspace and catalogue

PostgreSQL stores each workspace in the tables of `database/init.sql`, which follow the report ERD. `student` holds one row per identity; results, activities, the plan, analysis, snapshots, timetable, planning and histories have their own tables and are deleted with the student. `services/api/src/workspace-tables.js` splits the workspace into rows and rebuilds it, so the API shapes below are unchanged. A save locks the `student` row, checks `revision`, writes only the rows that differ, and rolls back completely on failure. Development files still hold one JSON object per workspace.

A new workspace field without a column is kept in `student.extra_details`; give it a column when it becomes lasting student data. JSON columns remain for nested values that are read as a whole: `analysis.evidence_sources`, the `nlp_mapping` matches and comparisons, `planning.time_blocks` and `estimates`, and the `career_history` lists.

The catalogue JSON files remain the source. The API copies them into the catalogue tables (`programme`, `course`, `career`, `skill` and their links) on every start, which lets student rows use foreign keys. It never deletes an activity or career, so saved history stays valid.

On the first start after the change, the API copies each `student_state` record into the tables and checks the copy; a difference stops the start and changes nothing. `student_state` is left as a backup and is no longer read afterwards.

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
| `careerHistory` | Optional `[{careerId,endedAt,activities:[{id,name,status}],plan,planGeneration?}]`, one row per career left. Changing the effective career (`PUT /api/profile`, `/api/career/comparison`, `/api/career/retrieve`) moves unfinished activities and the plan here; returning restores them and removes the row. Completed learning, registered courses, timetable and `snapshots` are not moved. Optional request field `keepInProgress:false` also moves in-progress activities (default keeps them) |
| `learningHistory` | Optional `[{id,name,kind,completedAt?,removedAt?}]`, a server-kept copy of completed activities. `removedAt` marks one later removed or retired; it no longer counts towards coverage. Reversing a completion deletes its row. Profile reset clears both histories |
| `plan` | Ordered `{id,order,explanation}` records; response enriches with `item` and `conflicts` |
| `semester`, `timetable`, `weeklyGoal` | Scheduling data and optional goal |
| `analysisStatus`, `planStatus` | Human-readable messages; not stable enums to use as protocol discriminators |

Catalogue collections: `programmes`, `courses`, `resources`, `careers`, `skills`, with edition metadata. IDs link the records. Programme `requirements` reference `courseId`; careers reference skill IDs. Courses supply `outcomes:string[]`, description, prerequisites and offerings. Skills supply names, aliases and provenance where sourced. Resources are external activities. Inspect actual source records before changing their shape or IDs.

Recommendations are derived records with `kind:"course"|"external"`, `skills`, `addressed`, `rank`, `unmet` prerequisite IDs and `conflicts`. `rank` is the fraction of current missing skills addressed (0–1). Completed activities/courses are excluded; university courses must belong to the programme. External options are limited to two per missing skill (saved choices always stay and count towards it). A non-empty `unmet` list and conflict flags need to remain visible; being recommended does not guarantee enrolment eligibility.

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

Additive workspace fields: `academicRecords:[{courseId,result,grade,semester,provenance}]`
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
The web app no longer offers these checks; the routes and saved attempts remain.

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
deletes its recorded grade implicitly; other records remain in a separate results
disclosure. The main result list and unconfirmed count follow draft course selection;
passed/planned credit totals are labelled saved until the mutation succeeds.

`POST /api/profile/reset` accepts revision only and uses the normal identity,
transaction and stale-revision rules. After confirmation it restores the initial workspace, clearing academic records, career choices, analysis, plans, timetable, activities, study availability, goals and practice history. The account identity stays signed in and the revision advances. Cancellation or a failed or stale reset preserves saved data.
# Academic profile semester

`profile.currentSemester` is an optional string, `"1"` or `"2"`. Profile saves
preserve an existing value when an older client omits it. The timetable checklist follows the programme, year and semester selected
in Academic Profile, including unsaved selections and graded courses.
Saving a changed semester also moves the top-level timetable `semester` to it
(`semesterAfterProfile` in `shared/academic-semester.mjs`). One step across a study
year, such as Year 2 Semester 2 to Year 3 Semester 1, moves the academic year by one;
larger changes are treated as corrections and keep the year. A changed semester empties
`timetable` and clears `planning.timetableConfirmed`; the web client warns first. A
timetable saved under another term before this rule stays until the student changes
semester or saves it. Timetable saves can change only the academic year in the web
client; the profile sets the term. Existing profiles without the field retain their timetable-based
default until the student selects and saves a semester.

Recommendations and roadmap checks use the selected profile semester within
the timetable's academic session (for example, `2026/27-2` for a Semester 2
profile with a timetable saved as `2026/27-1`). A legacy timetable label
without a standard academic session is used as saved. A timetable saved for a
different term does not satisfy the roadmap's timetable confirmation.

The returned `recommendations`, and new choices sent to `PUT /api/activities`,
include a USM course only when a suggested term matches the profile's current
year and semester. Terms come from the student's programme, then from the
programme that offers the elective. Without a listed term, the year in the course
code is used. External resources are not limited by term. Courses already saved
from another term stay in the plan. Suggested terms are planning evidence, not
confirmed USM offerings.

## Elective planning assumptions

New recommendations include field electives, specialisations and external
resources. Own core and specialisation courses with a unique study term
appear automatically in coursework and the corresponding timetable checklist.
Both categories are excluded from Add course and new recommendations.
The profile form requires grades for courses in earlier semesters. Electives from other programmes may be
considered under the cross-programme planning assumption and can be recorded
in academic history. This does not establish USM registration approval.

`planningEvidence[].suggestedSemesters` may include `assumed: true` and a
source explaining the project estimate. `planningPreparation` lists assumed
core courses for planning eligibility. Only core courses in the student's
programme apply. A recorded pass is required for each applicable core course.
Reviewed academic rules remain
separate. The 27-credit threshold is advisory when the total is known.
Actual offerings, class times and approved minimum grades remain unverified.

Fictional courses retain stable IDs and `synthetic: true` in the catalogue.
Their display titles omit the demo suffix. The UI includes them by default
subject to selection and eligibility rules. Their credits remain separate.

Recommendation rows may include `preparation` entries with course ID, name,
status, basis and an optional minimum grade. These derive from reviewed
prerequisites or explicitly advisory planning assumptions. `supports` names
the recommended courses for which an elective provides preparation. Such
electives may be selected without a direct skill match. Compulsory courses
remain in the academic profile workflow. Blocked courses cannot be selected;
failed approved prerequisites continue to hide dependent recommendations.
External provider preparation remains informational.

Recommendation ordering keeps university courses first, followed by free
external resources and other external resources. Within each tier, eligibility
is considered before additional distinct missing skills, overall coverage,
provider variety and stable ID. Blocked rows do not consume coverage for
ranking. Ordering does not change eligibility, saved selections or readiness.
An external resource with `cost: audit` may have paid hardware or certificates;
the interface asks students to check provider pricing.
