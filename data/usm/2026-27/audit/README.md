# Stage 1: handbook evidence inventory

Prepared 8 December 2026. Owner: current requester, existing Hz worktree. Scope: the three supplied USM 2026/27 handbooks and the existing 47-course catalogue. **These are review candidates; no runtime rule or student record has been changed.**

## Files

| File | Purpose |
| --- | --- |
| `evidence.json` | Source document hashes and page/section references, with compact extracts. |
| `course-inventory.csv` | Readable course/programme matrix: credits, derived total SLT, observed ideal semesters and missing-rule statuses. |
| `course-inventory.json` | The same 90 programme-course rows with source references and observed prerequisite candidates. All 47 unique imported course IDs are represented. |
| `programme-rule-candidates.json` | Graduation/load/workload statements, approval exceptions, industrial-training conditions and university-course semester patterns. |
| `prerequisite-candidates.json` | 21 visible diagram arrows: seven per handbook. Infrastructure labels are preserved with their printed W suffix; no alias is applied. |
| `study-plan-observations.json` | Code-bearing rows from the ideal study plans, retaining their printed wording and programme membership checks. These are not current offerings. |
| `UNRESOLVED.md` | Source contradictions, missing information and explicit questions for the academic/data reviewer. |

## Source matrix

Numbers below are PDF page numbers; `evidence.json` also records printed page labels when extracted reliably. A null printed page is not filled by guessing a constant offset.

| Programme | Requirement list | Ideal plan | General load | Credits/SLT unit definition | School registration | Industrial training | SLT paragraph | Prerequisite image |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| US6481002 Software Engineering | 60 | 61–63 | 26 | 30 | 63 | 64–66 | 69 | 102 |
| US6481003 Intelligent Computing | 61 | 62–64 | 27 | 31 | 64 | 65–67 | 70 | 100 |
| US6481004 Computing Infrastructure | 60 | 61–63 | 26 | 30 | 63 | 64–66 | 69 | 99 |

Fresh text was extracted from all three PDFs. Each source SHA-256 was checked against the imported programme's recorded hash. The three prerequisite images and the first ideal-plan table page for each programme were rendered and inspected visually. The Software Engineering unit-definition page was also inspected visually. Some image-only diagrams do not expose searchable labels; the diagram candidates are explicit manual transcriptions in the audit script, not fabricated OCR output.

## What the inventory establishes

- 34 Software Engineering requirement/option rows, 28 Intelligent Computing rows and 28 Computing Infrastructure rows account for 47 unique courses. The same shared course can appear once per programme; this is not 90 distinct courses or additive earned credit.
- The catalogue's core total is 77 credits per programme. Software Engineering lists 12 field-elective options and requires choosing six; each Computer Science programme lists six specialisation courses. A selectable pool is not a requirement to complete every option.
- Each handbook's ideal plan prints a 120-credit graduation total. This inventory does not complete a graduation audit: university/general/free-module details and individual recognised credits need their own records.
- The supplied unit definition supports **derived total SLT = credits × 40**. It does not establish an individual course's lecture/lab split, weekly meeting times, or weekly independent-study budget. Industrial training has a separately stated 24-week duration; no weekly-hours conversion was invented.
- Each handbook prints Active/P1/P2 load rows of 9–20, 9–12 and 9–10 units respectively. The separate school rule about final-year applications above 25 units creates a rule-precedence question. Neither table is automatically enforced.
- Each handbook states industrial-training admission conditions involving CGPA, accumulated credits, active status, named courses and English proficiency. The Software Engineering list includes courses absent from its imported requirement list; that applicability is unresolved.
- The explicit CCA101 → CKC112 coloured arrow states a C-grade condition in the Software Engineering and Intelligent Computing diagrams. Its grade is recorded literally; a minimum-grade comparison and joint logic for multiple incoming arrows need review before implementation.
- A course without an incoming observed arrow has `not-established`, not “no prerequisites.” The diagram heading alone does not establish a co-requisite relationship. Unconnected arrowheads and column order do not create edges.
- Actual current-semester computing offerings and class/group meeting times remain unprovided. A few university-course semester patterns are explicitly printed in the school registration section; those are stored separately from ideal-plan observations and are not live offering confirmations.

## Review procedure

1. A second human opens the original source pages, checks arrow endpoints/legend, grade wording, academic-rule scope and code conflicts, and records their name/date/decision in the future review process.
2. Resolve or retain each item in UNRESOLVED.md. Do not strip W suffixes, equate CKC121/CKS121 or turn missing data into an allowed/no-prerequisite state.
3. Stage 2 can define contracts for these candidate/unknown states. Stage 3 may seed only appropriately reviewed rules; this folder is never loaded by the current API.
4. Preserve existing course IDs, source variants and student history. Course additions and credit audits need their own source records.

All generated candidate rows have review status and `enforceable:false`. This audit is ready for human review, not an official university validation or permission to enable registration rules.

## Reproduce and check

Use a Python interpreter with `pypdf` available, the same optional extraction package required by the existing importer:

```powershell
python scripts/audit-usm-handbooks.py
node scripts/verify-handbook-audit.cjs
```

The original PDFs must be in ignored `reference/handbooks` with their recorded filenames. This audit was run with the bundled document-runtime Python, because the app's ordinary Python environments do not currently contain pypdf; no app dependency was installed or changed.

The builder writes only this audit directory, verifies source hashes and the unchanged runtime catalogue, checks candidate references/cycles and rebuilds the JSON/CSV files. It never invokes `import-usm-handbooks.py`. The offline verifier checks the written artifacts and current source/runtime hashes; it needs only Node and does not call NLP, Firebase, PostgreSQL or Gemini.
