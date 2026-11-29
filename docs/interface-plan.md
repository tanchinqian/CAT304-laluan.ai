# Student workspace improvements

The 18 use cases in `plan.md` remain the acceptance baseline. This work extends their presentation and inputs; it does not replace the detailed scenarios or change accepted-evidence scoring.

| Cases | Additions and preserved behaviour |
|---|---|
| S001 | Bottom-left account block, separate sign-out control; existing Firebase registration, token verification and user isolation. |
| S002, S003 | Bordered profile sections, searchable course dropdown, removable selections, unsaved-edit feedback; existing programme validation and persistence. |
| S004 | Editable career title plus a separately confirmed assessment profile. Unknown titles can be saved without fabricated occupational requirements. Existing supported-role selection remains available. |
| N001–N004 | Compact input summary, skill/evidence panels, clear pending states. Phrase/embedding candidates still require review, and unique accepted skills still determine coverage. |
| L001–L003 | Search and type/skill/timetable filters; supporting skills, prerequisites, provider links and known/unknown schedules remain available. |
| L004, L005 | Existing Gemini/local generators and selected-activity persistence; plan rows incorporate status controls without changing generation validation. |
| D001, D002 | Active learning, summary counts, labelled dated chart, recent changes, and separate unknown timetable state. Historical role-specific snapshots are retained. |
| D003, D005 | One plan/activity view, saved completion timestamps and direct resource links. Completion still recalculates accepted coverage and refreshes the plan; provider failures retain the previous valid plan. |
| D004 | Weekly/list timetable views and an add/edit form. Draft edits support cancel; saved sessions still receive the same interval/group conflict checks. |

An optional weekly activity target is an additional feature. It counts only dated completions recorded during the displayed week. It does not change readiness, manufacture past completion dates or verify proficiency.

## Interface direction

Keep lowercase laluan.ai, the USM purple/gold palette and the left sidebar. Give each information group a bordered surface, compact aligned rows and consistent SVG icons. Use a restrained notification animation and short state transitions, with reduced-motion support. Success messages use timed corner notifications; failures remain dismissible with recovery controls, and invalid fields retain local explanations.

Reference principles: [Apple design principles](https://developer.apple.com/design/human-interface-guidelines/design-principles), [motion](https://developer.apple.com/design/human-interface-guidelines/motion), and [accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility). Apply clarity, hierarchy, familiar controls and accessible feedback to this web app.

## Validation

Verify legacy profiles and supported careers, custom/unmatched goals, pending and accepted mappings, both plan paths, completion changes, weekly targets, timetable draft cancellation, notifications and keyboard navigation. Check populated/empty/error states on desktop and mobile. No use-case descriptions in the Google document are edited by this work.

Implemented on 29 November 2026. The automated regression suite passed all 12 tests when the separate fixture API was supplied through `API_TEST_URL`. The browser workflow exercised the existing profile/analysis/evidence/recommendation/local-plan/completion/timetable flows and the additions above using isolated test workspaces. Gemini output validation remains covered by mocked provider tests. Live Firebase, PostgreSQL and Gemini were not retested in this interface pass. See [validation evidence](validation.md).
