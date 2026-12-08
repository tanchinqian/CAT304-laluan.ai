# Career data and mapping scope

## Current Hz source-retrieval update (5 December 2026)

The expanded static catalogue contains 30 career entries whose full provenance still needs review. The historical two-profile baseline below must not be read as verifying all 30 entries. Custom retrieval now searches the official eMASCO endpoint, requires an exact detailed occupation or explicit user confirmation, fetches the occupation's own technical section and validates every supporting quotation. Gemini interprets only those fetched statements; there is no ungrounded fallback.

Source-checked profiles are cached by version in PostgreSQL and remain pending human review. Approved versions can feed NLP suggestions; custom aggregate coverage/recommendations remain separate. The live Computer Programmer lookup resolved to portal code 2514-02 and produced a source-checked draft; that portal identifier must not be silently replaced by an older MASCO edition's code. See [implementation and review procedure](CAREER_RETRIEVAL.md) and PROGRESS.md for actual verification.

The current sourced baseline uses KESUMA eMASCO occupational profiles. These standardised Malaysian occupational descriptions were selected over vacancy-specific skill lists to reduce employer-to-employer variation. TalentCorp MyNSR is a useful secondary taxonomy, but its retrieved Software Developers page did not expose the complete skill list and dates its advertisement data to December 2021. HRD Corp and NOSS provide detailed, level-specific frameworks that require a separate alignment step.

## Sources

- Software developer, Pembangun Perisian, eMASCO 2512-01. Source https://emasco.mohr.gov.my/masco/2512-01
- Systems developer, Pembangun Sistem, eMASCO 2512-04. Source https://emasco.mohr.gov.my/masco/2512-04

Retrieved 2 December 2026 through indexed official page text. Direct requests failed. These are portal entries, whose detailed codes can differ from older MASCO PDF editions. The application records the portal URL and code together.

## Interpretation

The Software Developer vocabulary represents the seven specific technical skill statements on the source page. Composite statements are split into ten concepts for matching. English labels are project paraphrases of the Malay source. The Systems Developer profile uses five overlapping technical concepts supported by its specific skills and testing tasks. Its full profile contains additional competencies.

The denominator therefore describes the selected technical vocabulary. It is not a comprehensive occupational assessment or a proficiency measure. Translations, scope and mappings need independent academic review before evaluation with students.

Course-to-skill matches now come from the NLP service. The previous project-authored course mappings have been removed from the active catalogue. Each match stores the exact supporting sentence, method and score. Automated semantic matches still require evaluation against independently labelled examples.

## Application behaviour

Run Analysis compares saved CLOs with the selected profile through the local NLP service. Coverage and recommendations use the same per-course NLP results. Results are cached across users within the API process using the career, skill definitions, CLO text and NLP configuration. They are also saved in the student workspace. Model configuration or input changes trigger recomputation. API restart clears the shared memory cache. A failed NLP run rejects the update and preserves the previous saved state. Recommendations exclude completed courses and respect programme membership. Timetable sessions and prerequisites remain untranscribed, so recommendations do not guarantee enrolment eligibility.

Data analyst retains its existing identifier and saved titles but has no active required skills until a Malaysian profile is sourced. Custom career titles can be saved. Controlled retrieval for unfamiliar careers has not been implemented.

External-resource records retain their original illustrative mappings. They do not supply evidence for the newly sourced technical vocabulary.

## Validation

The real-model browser workflow passed with CCA101, CCA201, CCA102 and CCA103 for Intelligent Computing and Software Developer. It verified NLP-derived matched skills, two covered concepts, recommendations for CCA202 and CKC314, saved reload and exclusion of completed courses. Both sourced careers produce programme-valid recommendations across all three programmes.

These functional checks establish that the workflow runs. They do not establish precision, recall or educational validity against independently labelled data.
