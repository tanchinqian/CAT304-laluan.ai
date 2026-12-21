# Catalogue coverage audit

Local NLP model, threshold 0.55. 47 real university courses and 65 active source-checked external resources. Synthetic courses and archived resources excluded.

Each baseline assumes earlier core courses passed, current core courses in progress, and no electives or external resources completed. Each of 30 career profiles is tested for 3 programmes and 8 study periods. Single failed-core variants are also tested. A separate stress case assumes all earlier programme electives were passed, an intentionally broad upper bound on prior electives. These are simulated histories, not every possible student history.

The audit uses the runtime recommender and its eligibility status, then restricts university options to the suggested study period. External resources are available in any period for this simulation. Unverified university options are included when not explicitly blocked. Suggested placements and planning assumptions do not establish actual offerings, approved prerequisites or registration eligibility. Cross-programme electives follow the app's planning assumption.

A case is counted when at least one remaining skill has the condition. Single option means exactly one course/resource. No elective and no external are counted independently, even if the other category covers the skill. Failed-core column counts baseline cases where at least one single-failure variant has an uncovered skill.

| Programme | Period | Cases | Uncovered | Single option | No elective | No external | Failed-core uncovered |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Software Engineering | Y1S1 | 30 | 0 | 10 | 30 | 0 | 0 |
| Software Engineering | Y1S2 | 30 | 0 | 10 | 30 | 0 | 0 |
| Software Engineering | Y2S1 | 30 | 0 | 10 | 30 | 0 | 0 |
| Software Engineering | Y2S2 | 30 | 0 | 10 | 30 | 0 | 0 |
| Software Engineering | Y3S1 | 30 | 0 | 10 | 30 | 0 | 0 |
| Software Engineering | Y3S2 | 30 | 0 | 10 | 29 | 0 | 0 |
| Software Engineering | Y4S1 | 30 | 0 | 7 | 29 | 0 | 0 |
| Software Engineering | Y4S2 | 30 | 0 | 10 | 30 | 0 | 0 |
| Intelligent Computing | Y1S1 | 30 | 0 | 10 | 30 | 0 | 0 |
| Intelligent Computing | Y1S2 | 30 | 0 | 10 | 30 | 0 | 0 |
| Intelligent Computing | Y2S1 | 30 | 0 | 10 | 30 | 0 | 0 |
| Intelligent Computing | Y2S2 | 30 | 0 | 10 | 30 | 0 | 0 |
| Intelligent Computing | Y3S1 | 30 | 0 | 10 | 30 | 0 | 0 |
| Intelligent Computing | Y3S2 | 30 | 0 | 9 | 30 | 0 | 0 |
| Intelligent Computing | Y4S1 | 30 | 0 | 6 | 30 | 0 | 0 |
| Intelligent Computing | Y4S2 | 30 | 0 | 9 | 30 | 0 | 0 |
| Computing Infrastructure | Y1S1 | 30 | 0 | 10 | 30 | 0 | 0 |
| Computing Infrastructure | Y1S2 | 30 | 0 | 10 | 30 | 0 | 0 |
| Computing Infrastructure | Y2S1 | 30 | 0 | 10 | 30 | 0 | 0 |
| Computing Infrastructure | Y2S2 | 30 | 0 | 10 | 30 | 0 | 0 |
| Computing Infrastructure | Y3S1 | 30 | 0 | 10 | 30 | 0 | 0 |
| Computing Infrastructure | Y3S2 | 30 | 0 | 9 | 30 | 0 | 0 |
| Computing Infrastructure | Y4S1 | 30 | 0 | 6 | 30 | 0 | 0 |
| Computing Infrastructure | Y4S2 | 30 | 0 | 9 | 30 | 0 | 0 |

Across 720 baseline cases, 0 have a gap with no non-blocked option anywhere in the runtime list. 0 have a gap with no option in the current or a later suggested period. 181 have a gap with exactly one such option. The any-period count can include past placements.

With all earlier programme electives assumed passed, 0 cases still have at least one gap uncovered in the current suggested period.

## Highest recurring future gaps

| Skill ID | Cases lacking a current/future option |
| --- | ---: |


Detailed results are in [case results](catalogue-coverage.csv), [skill options](catalogue-skill-options.csv), [catalogue supply by skill](catalogue-skill-supply.csv) and [near matches for review](catalogue-near-matches.csv). The surfaced columns include the runtime's wider list before the suggested-period restriction. Near matches are diagnostic only and are not recommendations. Phrase and embedding matches measure textual similarity, and require evidence review.

Reproduce with `node scripts/audit-catalogue-coverage.cjs`. Set `AUDIT_PYTHON` and `AUDIT_MODEL` to override the local Python and model paths. The audit requires local model weights and does not contact external services.
