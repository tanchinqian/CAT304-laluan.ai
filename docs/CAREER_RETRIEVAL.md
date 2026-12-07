# Career retrieval and repeatable profiles

Owner: integration/API, with data review by the assigned human catalogue owner. Updated 6 December 2026.

## Approved-source index

Live backend access results for additional candidates are recorded in [CAREER_SOURCE_ACCESS.md](CAREER_SOURCE_ACCESS.md), with a reproducible Node probe. Reachable candidates remain separate from approved production adapters.

The machine-readable authority is `services/api/src/career-source-index.json`. It currently contains **one approved source: KESUMA eMASCO**. The index records its exact origin, public search/session paths, occupation path, supported technical evidence section, selection rule and human-review requirement. `career-source-index.js` checks approval and adapter support before requests or cached retrieval. The adapter also checks each URL against the indexed paths; redirects remain blocked. A source listing is not permission for unrestricted web search.

The flow is: normalised title → existing catalogue or shared cache → indexed official search → exact occupation or user confirmation → fetched technical statements → Gemini extraction → quotation validation → immutable shared version → human review. A catalogue hit still follows the existing catalogue path and does not acquire verified provenance merely by appearing in this index.

The entire index is fingerprinted into retrieval configuration and request/occupation cache keys. Changing the policy prevents reuse through old retrieval keys; historical versions and saved student records remain intact. Restart the API after changing the index. Existing saved versions are not automatically retracted by an index edit: use the review CLI to reject a published version when its evidence is no longer acceptable.

To propose another source, record its official URLs, Malaysian relevance, occupation coverage, actual skill evidence available, access/reuse conditions, selection method and adapter checks. Obtain the integration/data owners' agreement before marking it approved. Implement and test its bounded search, document parsing and evidence validation before enabling it in the resolver. Adding a JSON entry alone cannot enable an unsupported adapter. No secondary provider or local LLM is enabled by this change. When the approved source has no supported match, retain the no-source/confirmation outcome; do not fill gaps from model memory or job adverts.

## Implementation status

**Related-profile discovery:** unknown goals can request up to three semantically related supported catalogue profiles. The student inspects the actual catalogue skills/reference and explicitly selects a comparison; their typed goal remains unchanged. The comparison supplies the existing coverage/recommendation pipeline through `comparisonCareerId`. Suggestions are not proof of occupational equivalence or new provenance approval. Low similarity or unavailable embeddings produces an empty/unavailable state, never an automatic replacement. Only catalogue comparisons support aggregate scoring here; scoring an approved custom extracted profile remains separate work. API/NLP shapes and limits are in CONTRACTS.md.

To use it, restart the main API and Python NLP service, enter a custom title on Academic Profile and select **Find official career profile**. An unsuccessful exact-source search loads related catalogue profiles; saving an unsupported goal also loads suggestions. Open a result, inspect its skills, and select **Use [profile]**. Continue with Save & analyse or Run Analysis. Remove the comparison to stop using it; editing the career goal clears it on save. The selected comparison is shown separately on result pages. There is one initial search button; an unavailable related-profile result has a contextual retry.

Failed source searches preserve earlier saved records, but the interface does not display retained legacy/unverified profile evidence or evidence from a previous successful query beneath a new no-source/confirmation result. A successful current retrieval must be source-checked before its evidence panel appears. This display rule does not delete stored data or change the existing human-approval gate.

Reproducible checks from the root:

```powershell
node scripts/verify-related-profiles.cjs
.\.venv\Scripts\python.exe -u scripts/verify-related-nlp.py
```

The browser script starts its own fixture API and Vite on port 15205, uses disposable local student sessions, mocks source/NLP responses and cleans up its sessions and servers. It must not target a real workspace. It checks desktop/mobile keyboard preview, no-source recovery, selection, goal preservation, reload, analysis, removal, retry and empty results. The Python script uses FastAPI's in-process HTTP client and the installed Sentence Transformer model with downloads disabled. It checks the actual AI security / backend rankings, unrelated titles, request validation and unavailable embeddings. It does not call Gemini or Firebase. On restricted Windows environments, the ASGI client needs local event-loop/network access; a sandbox restriction is not an NLP model failure.

**Implemented:** shared title matching; direct public eMASCO search; exact occupation selection or explicit confirmation; bounded source fetching; isolated technical-section parsing; exact quotation checks; source/content hashes; shared PostgreSQL profile versions and cache pointers; pending/approved/rejected review; immutable stored payloads; review/invalidation CLI; source evidence and search outcomes in the UI.

**Still separate work:** aggregate readiness/recommendations for custom profiles, a browser admin/review interface, expanded static-catalogue provenance review, and alternative source frameworks. Approved custom profiles currently support NLP suggestions only. Source checks alone never auto-approve the model's interpretation. This Markdown documents the workflow; the backend enforces it in code.

Runtime files: `career-sources.js`, `career-retrieval.js`, `career-profile-cache.js`, `application.js`, `database/career-profiles.sql` and `scripts/review-career-profile.cjs`. No new runtime dependency was added. Extraction policy is version 2; title normalisation is version 1.

## Required result

The same canonical occupation and profile version must return the same required skill IDs for every student. Achieve this through validated, immutable stored records, not repeated generation. A new source/model/policy revision can create a new version, but must not silently overwrite the version used for a previous result.

Gemini output is not guaranteed deterministic. Search results can also change. Use fixed prompt/model/schema versions and supported generation settings to reduce variation, but never treat those settings as a reproducibility guarantee. A valid JSON response proves shape, not source accuracy.

## 1. Normalise the requested title

Apply `normalizeCareerTitle` on both frontend and backend:

1. Require a string and enforce the API's 120-character title limit after display-text normalisation.
2. Use Unicode NFKC normalisation and lowercase for the comparison key.
3. Replace dash punctuation and underscores with spaces; collapse whitespace.
4. Normalise spacing around `/`. Preserve technical symbols such as `+`, `#` and `.` and preserve Unicode letters/numbers.
5. Compare the complete key to catalogue IDs, names and reviewed aliases. Substring matching is for suggestions only, never automatic profile selection.

Examples: `FULL STACK DEVELOPER`, `Full–stack developer` and `Full_stack developer` resolve to the existing full-stack profile. Explicit spelling variants support `frontend`/`front end`, `backend`/`back end` and `fullstack`/`full stack` for their existing IDs. These are spelling decisions, not new occupational skill claims.

Do not drop seniority, guess abbreviations, merge different occupations, translate an unknown title automatically or equate C++ with C#. For example, Software Engineer is not an approved synonym for Software Developer in this implementation. Malay/English occupation aliases need a recorded authoritative title mapping before addition; none is invented by this task.

An alias that matches more than one profile returns no unique match, independent of catalogue order. Show candidates for confirmation in the future ambiguity flow. Do not silently select the first record. Version changes to the normalisation rules and review aliases for collisions across the full catalogue.

On profile save, supplied known titles resolve to canonical ID/name. Supplied unknown/blank/ambiguous titles clear a stale selected ID. Preserve the cleaned custom title for the student's input. Legacy requests omitting careerTitle retain the validated-ID path. Existing stored workspaces are not rewritten merely by deploying this change.

## 2. Resolve an existing profile before calling Gemini

Look up the canonical occupation ID and its requested published profile version. A catalogue match avoids career-generation calls, but does not automatically prove the catalogue's evidence is verified. The expanded Hz catalogue still needs provenance review.

Reuse a stored source-checked profile version and load its current review status. A pending draft is reusable without another model call, but cannot be analysed until approved. Do not merge similarly worded custom requests into one occupation solely from their text. Use reviewed aliases and authoritative occupation identifiers.

## 3. Search approved sources on a genuine miss

Primary occupational source: **KESUMA eMASCO**, at `https://emasco.mohr.gov.my/masco/…`. An example is [Software Developer, 2512-01](https://emasco.mohr.gov.my/masco/2512-01). Direct fetching of that page succeeded during the 5 December source check; availability can change.

The implemented discovery uses the official site's anonymous session/CSRF flow and public `POST /api/autocomplete`, with at most five detailed occupation candidates. It searches the entered title directly, including English titles supported by the source. It does not use Gemini to invent search URLs or perform broad web search. Use an explicit source allowlist. TalentCorp/MyNSR, NOSS or another framework requires a deliberate source/scope decision before being used as a fallback; do not silently replace eMASCO with vacancy-specific or unrelated datasets. A broad reference to MASCO/MyCOL/MDEC in an LLM response is not evidence for an individual skill.

Bound search attempts, returned documents, fetch sizes, timeouts and provider calls in code. Record queries and source selection reasons without secrets or personal data. Treat titles, web pages and search snippets as untrusted data rather than instructions.

The API requires an exact normalised match to an official detailed occupation label; group codes are excluded. Search may propose candidate occupations. A nearby broader occupation must be shown for confirmation; it must not inherit the student's requested title as if the source described that exact role. An unsupported occupation is a valid outcome.

## 4. Retrieve and identify source documents

Fetch the actual source content before extracting skills. Enforce HTTPS, exact allowed hosts, safe ports and the same restrictions on redirects. Reject blocked/unavailable pages, login/challenge pages, navigation-only pages, unsupported formats and redirects to unapproved hosts. Do not bypass access controls.

Record document ID, canonical URL, provider, occupation code/title, relevant section, retrieval timestamp and a content hash. Distinguish the profile's own sections from navigation, suggested occupations and unrelated page text. Preserve a bounded source snapshot or relevant passages for later comparison in the eventual evidence store.

The implemented parser requires the active detailed occupation code and the page's own `Kemahiran / Khusus` section. Navigation, basic-skill and additional-information text are excluded. A changed/unrecognised page structure fails closed. URLs are restricted to the official HTTPS host, its home/session page, the search endpoint and detailed occupation pages. Redirects are rejected. Each source response is capped at 2 MB with a 12-second timeout. Never substitute a search snippet or model memory for unavailable source content.

## 5. Extract only supported requirements

Give Gemini the fetched occupation content and a fixed extraction policy. Require structured output containing each proposed technical skill, its document reference, section and exact supporting passage. Preserve the original-language passage when translating a display label. Record translation and concept-splitting decisions separately.

Do not demand a minimum number of skills that forces invention. Exclude qualifications, years of experience and soft skills when building the technical-skill denominator. Do not create unsupported aliases merely to increase CLO match rates. A description of duties does not automatically establish a specific technology requirement.

## 6. Validate independently in backend code

Before publication, require:

- Valid schema, bounded lengths and references to documents actually fetched by this run.
- Approved source URL and occupation identity; reject a materially different job profile.
- Every supporting passage present in the relevant retrieved section after whitespace normalisation. Reject fabricated quotations and references to navigation text.
- A review of whether the passage supports the proposed skill or translation. An exact quotation existing on a page is necessary but not sufficient for semantic correctness.
- Canonical skill IDs and deduplication from the reviewed taxonomy. Preserve genuinely different skills, even if an LLM supplies the same alias.
- No missing evidence for any skill included in the denominator. Do not silently publish a partial subset as a complete occupation profile; label its scope and require review.

An LLM saying “verified” is not this validation. Publication requires the agreed human evidence review until a separately evaluated acceptance policy is approved. Keep the original verified record intact if a new attempt fails.

## 7. Store a reviewed, versioned profile

Implemented storage: `career_profile_versions(version, profile JSONB, review_status, reviewed_by, reviewed_at, created_at)` and `career_profile_cache(cache_key, profile_version, created_at)`. The JSON profile includes the following evidence/configuration groups:

| Field group | Required information |
| --- | --- |
| Identity | Stable occupationId, canonicalTitle, occupation code and declared technical scope; spelling variants use normalisation/cache pointers |
| Version | Immutable profile version, source content hashes, extraction/normalisation/taxonomy versions and actual model identifier |
| Skills | Stable IDs/names, matching aliases, extracted names, statement indices and exact supporting quotations; human review covers the translation/alignment |
| Review | pending/approved/rejected status, supplied reviewer identifier and reviewedAt timestamp; approved is the publication gate |
| Sources | Provider, canonical URL, source occupation title/code, section and retrieval timestamp |

Use a globally shared PostgreSQL record for published profiles, separate from private student workspaces. The SQL is in `database/career-profiles.sql`. API startup applies it idempotently, including an immutable-payload trigger; a fresh Compose database also runs the mounted script. Existing student_state data is retained. Student workspaces store a reference/version snapshot; the shared tables are the cache authority. All students using the same database reuse profiles. Separate teammates' local Docker databases have separate caches, even when they share Firebase.

Hash consistently ordered source/skill content and explicit policy versions to identify versions. Retrieval timestamps alone do not produce a different content version. Request keys include the normalised title, explicitly confirmed source code, policy/normalisation versions, configured model and taxonomy hash. Occupation keys also include its code and source-content hash. The profile version includes verified skills and actual model version when available. PostgreSQL transaction advisory locks and unique keys allow one extraction producer per occupation key across API instances. Schema initialisation is also locked. Request pointers use first-writer-wins semantics. Failed retrieval creates no cache pointer or version. The student revision is checked again after retrieval; a stale result cannot overwrite newer workspace edits. A cache hit does not repeat source/model calls. Without DATABASE_URL, development uses ignored `.local-data/career-profiles` files with in-process queues and atomic replacements. That fallback is single-process development only; PostgreSQL is required for reliable multi-instance shared caching.

## 8. Run learning analysis against the published version

Only after publication, feed that exact profile's skill vocabulary into the existing course NLP pipeline. Save the profile version and course-mapping version with the result. The same profile version, CLO text and NLP configuration should reuse matching results.

Required-skill coverage remains distinct covered skills divided by required skills. Source verification establishes occupational evidence; it does not establish a student's proficiency. Custom aggregate scoring and recommendations still need a separate implementation task. Workspace reads and analysis refreshes reload review metadata, so an operator rejection cannot continue using an old approved workspace snapshot. Legacy unverified Gemini profiles remain blocked.

## 9. Refresh deliberately

Refresh when sources/policies change or an authorised reviewer requests it. Bump the policy version when the extraction/verification policy changes. Operators can invalidate current cache pointers for a specific version; historical payloads remain immutable. The next request fetches current source data and extracts again. Identical evidence/configuration/output can reuse the existing immutable version; invalidation does not turn a rejected version into an approved one. There is no student force-refresh endpoint or automatic TTL that silently changes a denominator.

### Review and refresh commands

Restart the API after pulling this implementation. Keep DATABASE_URL and Gemini settings in your private environment. API startup creates the new tables without resetting PostgreSQL or deleting student records. Review commands require an authorised database connection; they are not student-facing HTTP endpoints.

```powershell
node scripts/review-career-profile.cjs --list
node scripts/review-career-profile.cjs --show VERSION
node scripts/review-career-profile.cjs --approve VERSION --reviewer "Reviewer identifier"
node scripts/review-career-profile.cjs --reject VERSION --reviewer "Reviewer identifier"
node scripts/review-career-profile.cjs --invalidate VERSION --reviewer "Reviewer identifier"
```

Replace VERSION with the exact hash from `--list`. Before approving, open the official URL and compare its occupation code/title, every original-language quotation, proposed English interpretation, canonical-skill alignment and declared scope. The script records the supplied reviewer identifier and review time; database access is the authorisation boundary, not identity proof from that identifier. Never approve merely because the source checker passed. Review updates metadata only; PostgreSQL rejects attempts to overwrite versioned profile payloads.

Students click **Find official career profile**. Related occupations require **Use [occupation]** confirmation. An unsupported title shows **No verified occupation source found**. Successful extraction shows the source link and evidence, with **Awaiting human review** until approval. Click the lookup button again or reload to load current review status. Approved custom profiles can produce NLP suggestions; aggregate readiness/plans remain unavailable until that separate feature is implemented.

## 10. Failure and acceptance checks

POST `/api/career/retrieve` returns the ordinary workspace response. `careerRetrievalOutcome` is `matched_catalogue`, `source_checked`, `needs_confirmation` or `no_source_found`. It also carries source candidates/status/cache feedback where appropriate. No-source/confirmation feedback preserves the existing profile/analysis/plan. Provider, storage, source-format or quotation-validation failures use 503 and preserve the saved workspace revision. Invalid inputs use 400; stale revisions use 409.

`retrievedCareer` carries `verificationStatus: source-checked`, `reviewStatus: pending|approved|rejected`, version, occupation ID, source statements/hashes, skills/evidence, configuration and retrieval timestamp. Review status is checked against shared storage on reload/analysis. Approval does not establish student proficiency or prove an exhaustive occupational competency set.

```powershell
npm.cmd test
npm.cmd run build:web
node scripts/verify-career-cache.cjs
```

The last command requires the configured PostgreSQL connection and creates/removes only an isolated random test schema. It checks concurrent schema initialisation and producers, cross-instance cache reads, review CLI approval/rejection/invalidation, immutable payload enforcement and rollback. It makes no paid calls. Default npm tests use synthetic source/model fixtures; the optional legacy HTTP test still needs its dedicated fixture API and API_TEST_URL.

Tests cover unapproved hosts/redirects/oversize responses, wrong occupation pages, source-section isolation, fabricated quotations, related-role confirmation, source failures, taxonomy-key invalidation, repeated cache reads, per-user isolation and review gating. Real source/Gemini validation is recorded separately in PROGRESS.md; do not present synthetic HTTP fixtures as authoritative data. Fresh-site layout/model changes need revalidation. A normal cache hit intentionally uses its saved source snapshot rather than claiming a live recheck.

## Provider references

[Google's generation configuration documentation](https://googleapis.github.io/js-genai/release_docs/interfaces/types.GenerationConfig.html) describes repeatability as best effort. [Search grounding](https://ai.google.dev/gemini-api/docs/google-search) and [URL context](https://ai.google.dev/gemini-api/docs/url-context) describe source-access capabilities. Check the actual configured model/API's supported tools before integration; a prompt mentioning search does not enable a search tool.
