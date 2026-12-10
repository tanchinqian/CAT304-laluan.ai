# USM 2026/27 course catalogue

The default catalogue at `services/api/src/catalogue.json` now contains the computing courses and CLOs extracted from the three supplied SA2627 handbooks. It replaces the five demonstration university courses. The original PDFs are copied to ignored `reference/handbooks/`; they are not published with the code.

| Programme | Programme ID | Core | Specialisation / field electives | Total listed |
|---|---|---:|---|---:|
| Software Engineering | US6481002 | 22 | Choose 6 of 12 field electives | 34 |
| Intelligent Computing | US6481003 | 22 | 6 specialisation courses | 28 |
| Computing Infrastructure | US6481004 | 22 | 6 specialisation courses | 28 |

There are **47 unique course codes**, shared between programmes through their requirement lists. All three programmes also specify a minimum of 10 free-module credits outside computing. University language, general education, co-curricular and individual free-module selections are outside this computing-course import; this is not a full graduation audit.

## Sources and page numbers

| Handbook | Requirement table (PDF / printed) | Course descriptions and CLOs (PDF / printed) |
|---|---|---|
| US6481002 SA2627 | 60 / 54 | 83–95 / 77–89 |
| US6481003 SA2627 | 61 / 54 | 84–93 / 77–86 |
| US6481004 SA2627 | 60 / 53 | 83–93 / 76–86 |

The printed numbers differ from the PDF viewer's page numbers. The import follows section 7.2 through its end, so the Software Engineering outcomes beyond printed page 86 are included. Each course records its source file and both page numbering systems. Programme records contain SHA-256 checksums for identifying the supplied PDFs.

`source-variants.json` preserves all **89 source descriptions**, including different wording for shared codes. The Intelligent Computing description section omits CKC112 despite listing it as a core course. The shared CKC112 entry uses the Computing Infrastructure handbook's complete three-outcome version; its provenance identifies that handbook. Other shared courses use the first source unless a later source has more separately listed CLOs. Wording is retained with whitespace normalised; source typos are not rewritten.

## Source issues requiring confirmation

1. **CKS324:** the Software Engineering core table and course list call it *Software System Engineering*, but the description heading says *Parallel and Cloud Computing*. The app uses the core-table name; the original heading remains in the source variants. Its software-system CLOs are retained, without accepting skill mappings.
2. **CKC325 / CKS325:** the Intelligent Computing core table uses CKC325 for Project Management, whereas its course list and description use CKS325. The app provisionally uses CKS325 and preserves CKC325 in `requirements[].listedCode`. Confirm with the school before using this as an official registration catalogue.
3. **CKC211:** its description discusses machine learning in both Computer Science handbooks, while its heading and CLOs concern software engineering. The original description is preserved for review. NLP receives the stated CLOs, not this description.
4. **CKC112:** the Intelligent Computing handbook has no description entry. The Software Engineering handbook also joins two CLOs under one bullet; the Computing Infrastructure version separates all three. No missing CLO was invented.
5. **Study-plan inconsistencies:** some ideal-semester tables differ from the core/section 7 lists (including CKC121 versus CKS121 and Project Management). Programme membership follows the section 4 core/specialisation table, with the explicit Project Management reconciliation above. The ideal semester plan was not turned into prerequisites or class meeting times.

## What still needs review

The [Stage 1 rule audit](audit/README.md), prepared 8 December 2026, inventories all 47 courses across 90 programme-course entries and documents prerequisite/grade, credit/load, workload and ideal-plan evidence. Its [unresolved items](audit/UNRESOLVED.md) include source code conflicts and incomplete diagrams. These are candidate records, not runtime seeds; the existing prerequisites/offerings below remain untranscribed/unverified until reviewed implementation stages.

- `skills: []` and `mappingStatus: "Pending review"` are deliberate. Review each CLO against the chosen occupational skill definitions and record accepted mappings before setting the status to `Reviewed`. Completing an unmapped course does not establish zero skill coverage: the app leaves readiness unavailable and still requests NLP suggestions.
- Career profiles and external-resource mappings remain illustrative. These need reviewed occupational sources before meaningful readiness evaluation or recommendations.
- Prerequisites are **not transcribed**. Empty arrays must not be interpreted as official confirmation of no prerequisites. Inspect the sequence diagrams and registration rules separately, including non-course conditions such as credit/CGPA requirements.
- `offerings: []` means no verified semester timetable. An ideal year/semester is not a weekly lecture, tutorial or lab schedule. Timetable checks remain “not checked” until real sessions are entered.
- These are the 2026/27 codes. Earlier codes such as CAT304 have not been equated with these courses.

## Rebuild the extraction

Use Python with `pypdf` installed, and a directory containing the three original PDFs:

```powershell
python -m pip install pypdf
python scripts/import-usm-handbooks.py --source-dir 'C:\path\to\handbooks'
npm test
npm run build:web
```

The importer replaces the generated course records and resets their accepted mappings to pending review. Do not rerun it over manually reviewed mappings without preserving that review work. It retains the existing skill, career and external-resource sections. Restart the API to load catalogue changes.

When an existing workspace first loads this edition, previous profile, activity, analysis, plan and snapshot records are retained in `previousCatalogue`. They are excluded from the new score. The student selects the new programme and completed courses before saving. This prevents demonstration scores from appearing as USM course results.

## Reviewed academic rules overlay

`reviewed-rules.json` is intentionally empty. Workload and advisory study-sequence
metadata is loaded from the audit without enforcing candidate prerequisites.
Approved rules live in this separate overlay, so the existing CLO importer cannot
erase them. Do not copy candidates here until a human resolves and reviews them.

Shape: version 1; `courses` maps programme ID → course ID → rule. Each rule needs
`reviewStatus: approved`, `reviewedBy`, `source: {file,pdfPage}` and
`prerequisites: [{courseId,relation: before|concurrent,minimumGrade?}]`. All listed
prerequisites are required; do not flatten ambiguous alternative groups into this
shape. Optional `semesters` contains explicit allowed semester IDs, not study-year
advice. Concurrent enrolment can satisfy only a reviewed concurrent rule without a
prior-grade condition. Future recorded passes cannot satisfy an earlier semester.

`programmes` maps programme ID → approved load policy with reviewer/source and
`maximumCredits`. The current conflicting load rules do not support populating it.
Offerings remain course records with semester, group and actual session arrays;
only an authorised verified offering may have `verificationStatus: verified`.
Never label student-entered sessions institutionally verified. The startup validator
rejects unknown/out-of-programme IDs, unreviewed rules and prerequisite cycles.

## Completed-course input policy (10 December 2026)

The requester explicitly chose strict year selection in Academic Profile. The
completion picker and API now use programme-specific audited ideal-plan placements
as an application constraint. Year 2 students can record Year 1 courses completed
in Year 1; they cannot assign those courses to Year 2. Future-year courses cannot
be newly recorded before reaching that year. Missing placements and unresolved
code conflicts remain unavailable for new selections rather than guessing a year.
Unchanged saved records remain readable/removable for review. This does not turn
the advisory plan into a verified institutional registration rule: the source
paragraph permits Academic Advisor adjustments, and the rules overlay is unchanged.
