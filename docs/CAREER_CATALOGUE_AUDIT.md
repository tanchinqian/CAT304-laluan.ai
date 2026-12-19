# Static career catalogue source audit

Owner: current requester / `codex/learning-planning` / 8 December 2026 (Asia/Singapore). Review only: `services/api/src/catalogue.json` was **not** changed. Proposed actions below need agreement from the integration owner (A) and data owner (C) before anyone implements them.

## Scope and method

- Audited all **30 careers** (195 career→skill links) and the provenance of all **31 skill records** in the active catalogue (`edition: USM-2026-27`, introduced by commit `852f5bd`).
- Source: the official KESUMA eMASCO portal (`https://emasco.mohr.gov.my/masco/<code>`). Requests were bounded, sequential, anonymous and read-only. I crawled the whole ICT sub-major group 25 (minor groups 251–254) and unit groups 2151–2153: **84 detailed occupations**, each with its *Kemahiran → Khusus* (technical) statements. No credentials, models, databases or student data were involved.
- Each catalogue career was matched to the closest detailed occupation using its title or a listed *Tajuk Alternatif* (alternative title). Each skill was then judged against that occupation's technical statements:
  - **S**: the statement names the skill.
  - **P**: a related statement is narrower or broader, or the specific tool or language is not named.
  - **N**: no statement in the mapped occupation supports the skill.
- English readings of Malay statements are the auditor's paraphrases. Statement numbers follow the order on the portal page as fetched on 8 December 2026.
- Portal caveat: its own banner says content is still based on MASCO 2020 and that updated content is expected by the end of Q4 2026. **Re-run this audit after that update and before the 1 January demo.**

## Headline findings

1. **No career record has statement-level provenance.** Every career's `source` is just a framework label plus a code. Every skill's `source` is a free-text label such as "KESUMA eMASCO / Malaysian ICT job market". There are no URLs, retrieval dates, statement indices or translation notes. "Malaysian ICT job market", "TalentCorp MyCOL", "MDEC Malaysia Digital" and "National Semiconductor Strategy" are not traceable documents. The previous 2 December baseline did have URL, statement and translation provenance for `software` and `systems-developer`; commit `852f5bd` replaced it.
2. **Code citations are mostly imprecise or wrong.** Only `software` (2512-01) cites a correct detailed occupation.
   - `systems-developer` cites **2512-04**, which is now *Jurutera Perisian Terbenam* (embedded software engineer). On the current portal, "Pembangun Sistem" is an alternative title of 2512-01.
   - `cybersecurity`, `security-analyst`, `cloud-security-engineer` and `digital-forensics` cite **2529**, which the portal reports as *Tidak Dijumpai* (not found). Security occupations are now under **2531**.
   - `game-graphics-developer` cites 2513 (web and multimedia); the game programming occupations are 2541-04 and 2541-05.
   - `data-engineer` cites 2521 (database professionals); "Jurutera Data" is an alternative title of 2524-04.
   - The other 21 careers cite unit groups (4 digits) or "a / b" pairs instead of one detailed occupation.
3. **How well each career maps:**
   - Exact detailed occupation: **15**.
   - Alternative title of an occupation: **8**.
   - Only a weak or nearest occupation: **3** (`cybersecurity`, `cloud-security-engineer`, `cloud-engineer`).
   - **No eMASCO occupation at all: 4** (`nlp-engineer`, `ai-app-developer`, `mlops-engineer`, `devops-engineer`).
     - "Jurutera DevOps" is listed as an alternative title of 2514-01, but 2514-01's technical statements cover only Oracle database administration. The portal record is internally inconsistent, so it is not a usable DevOps profile.
4. **Skill-link verdicts: 108 S / 47 P / 40 N out of 195.** About **45%** of required-skill links, and so of the readiness denominators, are not directly stated in the mapped official occupation.
5. **Five skill concepts appear in no relevant eMASCO ICT technical statement:**
   - `nlp` and `ai-llm`, along with `deep-learning`: no ICT statement at all.
   - `mobile-development`: only game-design occupations mention mobile.
   - `algorithms-data-structures`: only ML algorithms (2524-05 #10).

   Careers that depend on them (`nlp-engineer`, `ai-app-developer`, `mobile-developer`) cannot be called sourced.
6. **Regression from the earlier sourced baseline.**
   - `software` no longer includes five concepts its own source states: CI/DevOps/Agile #2, frameworks #3, systems design #5 and cloud #7.
   - It now requires four concepts the source does not state directly: Python, SQL, REST APIs, and algorithms and data structures.
   - So the README demo path (Intelligent Computing → Software developer) currently scores against a vocabulary that is less faithful to 2512-01 than the 2 December version.
7. **Data analyst is now sourceable.** The earlier baseline left it without skills because no profile was available. The portal now has 2524-01 *Penganalisis Data* with seven technical statements.
8. **Retrieval-adapter gap (side finding).** Fifteen newer-layout portal pages fail `parseOccupation` in `services/api/src/career-sources.js`. The parser expects a `Maklumat Tambahan` section end marker that these pages lack. They include 2524-05 *Jurutera Pembelajaran Mesin/Kecerdasan Buatan (AI)*, 2512-05 *Arkitek Sistem Teknologi Maklumat* and 2531-09 *Perunding Keselamatan*. Live "Find official career profile" lookups for these occupations will fail as "could not be identified". This audit used a lenient extractor (`<!-- Khusus side -->` up to `Kursus Yang Berkaitan`); the application code was not changed.
9. **Aliases are project-authored.** Skill aliases such as `pandas`, `NumPy`, `RTOS`, `C programming` and `firmware` drive phrase matching against CLOs but have no recorded source. They need the same review as skill names, because they directly change coverage.

## Per-career results

Verdict counts are S/P/N. "#n" refers to technical statement *n* of the mapped occupation.

| Career ID | Cited code | Mapped occupation | S/P/N | Skill verdicts |
| --- | --- | --- | --- | --- |
| software | 2512-01 | 2512-01 | 4/2/2 | python: P #1 generic language; Python only an alternative job title; sql: P #6 database management; SQL not named; database-management: S #6; api: N (alternative title only); programming: S #1; algorithms-data-structures: N; version-control: S #2; testing: S #4 |
| systems-developer | 2512-04 | 2512-01 | 6/0/1 | systems-design: S #5; programming: S #1; database-management: S #6; api: N; testing: S #4; version-control: S #2; agile: S #2 |
| systems-analyst | 2511 | 2511-01 | 4/0/2 | systems-design: S #1; requirements-engineering: S #2, #3; database-management: S #9; sql: S #9; agile: N (#5 names SDLC, not Agile); analysis: N (no data-analysis statement) |
| web-developer | 2513 | 2513-01 | 5/2/0 | programming: P #3 back-end development; no language statement; web-development: S #3, #5; frameworks: S #5; api: S #9; database-management: S #4; version-control: S #1; testing: P #7 debugging/troubleshooting only |
| frontend-developer | 2513 | 2513-01 | 5/1/0 | web-development: S #5; frameworks: S #5; ui-ux: S #6; api: S #9; version-control: S #1; testing: P #7 |
| backend-developer | 2512 | 2512-01 | 6/1/1 | programming: S #1; api: N (alternative title only); frameworks: S #3; sql: P #6; database-management: S #6; cloud-computing: S #7; testing: S #4; version-control: S #2 |
| fullstack-developer | 2512 / 2513 | 2513-01 | 6/3/0 | programming: P #3; web-development: S #3, #5; frameworks: S #5; api: S #9; sql: P #4 query development; SQL not named; database-management: S #4; version-control: S #1; cloud-computing: S #2, #8; testing: P #7 |
| mobile-developer | 2512 | 2512-02 | 4/0/3 | mobile-development: N (statements cover Java/Spring, not mobile); programming: S #3; ui-ux: N; api: S #2; database-management: S #7; version-control: S #1 source control; testing: N |
| qa-tester | 2519 | 2519-01 | 2/0/4 | testing: S #4, #5, #7; programming: S #10 programming or scripting; version-control: N; continuous-integration: N; agile: N; systems-design: N |
| ui-ux-designer | 2513 | 2513-03 | 3/2/0 | ui-ux: S #1, #2, #8; web-development: S #7, #9; requirements-engineering: P #2 user research; agile: S #4; testing: P #2 usability testing, not software QA |
| game-graphics-developer | 2513 | 2541-04, 2541-05 | 4/0/2 | computer-graphics: S 2541-05 #6, #7; programming: S 2541-04 #1; 2541-05 #4; algorithms-data-structures: N; systems-design: N; version-control: S 2541-04 #7; testing: S 2541-04 #5 |
| data | 2524 | 2524-01 | 5/1/1 | python: S #1; sql: S #2; database-management: P #2 querying relational databases; analysis: S #5; statistics: S #1, #7; data-visualisation: S #3; ml: N |
| data-scientist | 2524 | 2524-03 | 6/0/1 | python: S #6; sql: S #6; statistics: S #8; analysis: S #8; ml: S #9; deep-learning: N; data-visualisation: S #7 |
| data-engineer | 2521 | 2524-04 | 4/1/2 | python: P #1 language not named; sql: S #3; data-engineering: S #2; database-management: S #3; cloud-computing: S #8; continuous-integration: N; version-control: N |
| database-admin | 2521 | 2521-02 | 2/2/1 | database-management: S #3, #5; sql: S #6; operating-systems: N (#8 shell scripting only); cybersecurity: P #9 database security; cloud-computing: P #2 cloud databases |
| ml-engineer | 2524 | 2524-05 | 4/1/3 | python: S #4; ml: S #2, #10; deep-learning: N (alternative title only); statistics: P #8 data mining; algorithms-data-structures: N (#10 is ML algorithms); data-engineering: S #3; cloud-computing: S #5; version-control: N |
| nlp-engineer | 2524 | none (nearest 2524-05) | 3/1/3 | python: S 2524-05 #4; nlp: N (no ICT statement); deep-learning: N (no ICT statement); ml: S 2524-05 #2; ai-llm: N (no ICT statement); statistics: P 2524-05 #8; api: S 2524-05 #6 |
| ai-app-developer | 2512 / 2524 | none | 0/7/1 | python: P; ai-llm: N (no ICT statement); api: P; frameworks: P; ml: P; cloud-computing: P; version-control: P; testing: P |
| mlops-engineer | 2522 / 2524 | none (nearest 2524-05) | 4/0/3 | python: S 2524-05 #4; ml: S 2524-05 #2; cloud-computing: S 2524-05 #5; continuous-integration: N; data-engineering: S 2524-05 #3; operating-systems: N; version-control: N |
| bi-analyst | 2524 / 2511 | 2511-05 | 5/1/0 | sql: S #5; data-visualisation: S #6; analysis: S #1; statistics: S #1 statistical tools; database-management: S #8; requirements-engineering: P #2 process mapping/documentation |
| cybersecurity | 2529 | 2531-02 | 1/3/1 | cybersecurity: S #1-#7; networking: P #1 firewalls only; systems-design: P #5 security architecture; programming: N; testing: P #2 penetration testing, not software QA |
| security-analyst | 2529 | 2531-04 | 3/2/1 | cybersecurity: S #7; networking: S #6; operating-systems: S #6; digital-forensics: P #4 malware analysis/intrusion detection; python: P #2 scripting, language not named; testing: N |
| cloud-security-engineer | 2529 / 2522 | 2531-09 (weak) | 1/2/3 | cybersecurity: S #1-#10; cloud-computing: P #6; continuous-integration: N; networking: P #6; operating-systems: N; programming: N |
| digital-forensics | 2529 | 2531-03 | 4/1/0 | digital-forensics: S #1, #4; cybersecurity: S #5; operating-systems: S #6; networking: S #7; python: P #2 scripting, language not named |
| network-engineer | 2523 | 2523-01 | 3/1/1 | networking: S #1, #6, #9; cybersecurity: S #5; operating-systems: N; cloud-computing: S #4, #7; systems-design: P #9 network solution design |
| systems-admin | 2522 | 2522-02 | 4/1/1 | operating-systems: S #3; networking: S #6; cloud-computing: S #2; cybersecurity: P #1 access control; database-management: S #5; python: N |
| cloud-engineer | 2522 | 2514-06 (weak) | 4/1/1 | cloud-computing: S #6; operating-systems: S #2; networking: S #3; continuous-integration: N; programming: P #1 scripting; cybersecurity: S #7 |
| cloud-architect | 2522 / 2511 | 2522-06 | 3/3/0 | cloud-computing: S #5, #8; systems-design: S #8; networking: P #3; cybersecurity: S #7; database-management: P #3; api: P #4 microservices |
| devops-engineer | 2522 / 2512 | none usable | 0/7/0 | continuous-integration: P; cloud-computing: P; operating-systems: P; version-control: P; networking: P; programming: P; testing: P |
| embedded-systems-engineer | 2512 / 2152 | 2512-04 (+2152-07) | 3/1/2 | embedded-systems: S 2512-04 #2, #6, #9; programming: S #3 C/C++; operating-systems: P #6 RTOS only; networking: N (#1 is hardware buses, not networks); systems-design: N; testing: S #4 |

Notes by career (mapping basis and statements left out of the catalogue):

- `software`: exact. Source also states CI/DevOps/Agile (#2), frameworks (#3), systems design (#5), cloud (#7); all were in the 2 Dec baseline but were removed.
- `systems-developer`: alternative title of 2512-01. Cited 2512-04 is now Jurutera Perisian Terbenam (embedded software engineer).
- `systems-analyst`: exact. Source also states programming (#6), cloud (#7), testing (#2).
- `web-developer`: exact. Source also states CI/CD (#8), cloud deployment (#2), UI design (#6).
- `frontend-developer`: alternative title of 2513-01. Same occupation as web and full-stack developer; the narrower selection is project-authored.
- `backend-developer`: alternative title of 2512-01.
- `fullstack-developer`: alternative title of 2513-01.
- `mobile-developer`: alternative title of 2512-02. The defining skill is not stated; no eMASCO ICT statement mentions mobile development.
- `qa-tester`: exact. Source also states API testing (#8) and SQL (#12).
- `ui-ux-designer`: exact.
- `game-graphics-developer`: exact (cited 2513 is web/multimedia).
- `data`: exact. The 2 Dec baseline had no profile for this career; one now exists on the portal.
- `data-scientist`: exact. Source also states cloud (#4), ETL (#5), NoSQL (#10).
- `data-engineer`: alternative title of 2524-04 (cited 2521 is database professionals).
- `database-admin`: exact.
- `ml-engineer`: exact (portal page uses a newer layout).
- `nlp-engineer`: no eMASCO occupation. Not an eMASCO occupation; the defining skills appear in no ICT statement.
- `ai-app-developer`: no eMASCO occupation. Composite of 2512-01 and 2524-05; Generative AI appears in no ICT statement.
- `mlops-engineer`: no eMASCO occupation. MLOps tasks partly fall within 2524-05 #2, #5, #6; there is no separate occupation.
- `bi-analyst`: exact. Cited '2524 / 2511' should be 2511-05.
- `cybersecurity`: nearest (cited 2529 does not exist on the portal).
- `security-analyst`: alternative titles of 2531-04 (SOC analyst, penetration tester).
- `cloud-security-engineer`: no exact occupation; 'Perunding Keselamatan Awan' is an alternative title of 2531-09. DevSecOps appears nowhere in the portal ICT records.
- `digital-forensics`: exact.
- `network-engineer`: alternative title of 2523-01. Source also states programming for automation (#3).
- `systems-admin`: exact.
- `cloud-engineer`: no exact occupation; 'Pakar Infrastruktur Cloud' is an alternative title of 2514-06.
- `cloud-architect`: exact. Source also states DevOps (#1) and containers (#4).
- `devops-engineer`: 'Jurutera DevOps' is an alternative title of 2514-01, but 2514-01's statements cover only Oracle database administration. Portal record inconsistent; do not treat it as a DevOps profile.
- `embedded-systems-engineer`: exact.

## Proposed actions (not implemented; agree with A and C first)

These change runtime IDs or vocabulary, invalidate cached NLP mappings and change scores, so they need the catalogue-change process in AGENTS.md.

1. **Add provenance to every career.** Record `url`, `occupationCode` (detailed `NNNN-NN`), `retrieved`, `scope` and a translation note, as the 2 December baseline did. Record `statement` indices for each skill. Replace untraceable labels ("job market", MyCOL, MDEC, NSS) with real documents or remove them.
2. **Fix code citations** for the 29 records other than `software`. Use the mapped occupations in the table above.
3. **Decide what to do with the 4 unsourced careers and 3 weak ones.** Either mark them unavailable for analysis, as the old `data` profile was ("Awaiting verified Malaysian occupational profile"), or record a different traceable source after the user approves it. [CAREER_SOURCE_ACCESS.md](CAREER_SOURCE_ACCESS.md) lists MyNSR and MySPIKE as technically usable candidates. AGENTS.md requires unknown careers to stay unavailable until sourced.
4. **Restrict each career's required skills to S links**, or S plus explicitly reviewed P links. Add the stated concepts that are missing, especially restoring `software` to its 2512-01 statements. Treat the `software` change as a priority because it is the demo path; rehearse the README example again afterwards.
5. **Give `data` its 2524-01 profile.**
6. **Fix the eMASCO adapter** so it accepts the newer page layout (`services/api/src/career-sources.js`, owner A). This needs a parser change plus a regression fixture, and does not touch the catalogue.
7. **Have a human Malay–English reviewer** confirm the paraphrases and the P verdicts before student evaluation.

## Limits

- This is source-provenance checking for the technical section only. It is not an occupational or educational validity assessment.
- Basic skills (*Kemahiran Asas*), tasks and NOSS links were not used for verdicts.
- P/N judgements involve interpretation and need a second reviewer.
- Portal content and codes may change with the pending update. The fetched snapshot was not committed.
- Accessing the data does not establish permission to redistribute it. This report cites statement numbers and short paraphrases rather than reproducing whole profiles.

## Reproduce

The crawl, the lenient extractor and the verdict table were run from session scratch scripts, which are not tracked. The tracked equivalent for a single occupation is the existing adapter (`discoverOccupation` / `parseOccupation` in `services/api/src/career-sources.js`), which works for older-layout pages; for newer-layout pages see finding 8. Committing a small `scripts/audit-career-catalogue.cjs` would make the audit repeatable after the portal update. That is part of proposed action 6 / T03 follow-up.
