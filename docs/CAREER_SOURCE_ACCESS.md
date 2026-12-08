# Backend career-source access checks

Checked 6 December 2026, using Node **24.23.0** from this workspace. Human owner: current requester, integration/API; branch: `Hz`.

These are live public HTTP checks from Node, not search-engine snippets or browser-only checks. No Firebase identity, PostgreSQL writes, Gemini call, paid subscription, production adapter activation or student data was involved. Source access does not establish permission to copy, redistribute or publish the data.

## Actual results

| Source | Backend search | Detail/evidence | Decision |
| --- | --- | --- | --- |
| eMASCO, existing control | Existing public search adapter resolved `Computer Programmer` to `2514-02`; nonsense title produced `no_source_found`. | Retrieved seven technical statements through the existing parser. | Existing adapter passes the sampled live path. |
| MyNSR | Public WordPress occupation endpoint returned HTTP 200 JSON for `software`; nonsense and `AI security engineer` both returned `[]`. Its own public search script identifies this endpoint and the search parameters. | `Software And Application Developers and Analysts Not Elsewhere Classified` returned 15 specific-skill cards. Its public detail page contained the same sampled evidence. `Software Developers` returned zero rendered specific-skill cards in both JSON and public HTML. | Technically usable for selected records. A title hit alone is insufficient; incomplete records must remain unavailable for skill analysis. No substitution between these two occupation groups. |
| MySPIKE / NOSS | Anonymous search with `NossinfoSearch[nossname]=Pembangunan Aplikasi` returned standard `IT-010-3:2016`. Nonsense and `AI security engineer` returned zero parsed result rows on a valid search-table page. | Followed the search result to its CPC (seven units), then to `IT-010-3:2016-C05`, APPLICATION BUG FIXING. The public description included learning outcomes, including debugging application code. | Technically usable for public competency charts and descriptions. Needs reviewed title/standard/level mapping; standards are not automatically job profiles. Full subscription documents were not accessed. |
| HRD Corp IndSF | Node GET to its digital-technology page returned HTTP 403 with a browser-verification page. | No career search or role-to-skills retrieval was established. | Not suitable for direct server search from this environment today. Do not bypass the challenge. An authorised document import could be assessed separately. |
| MyMAHIR | Automated source probing deliberately not run. | Published terms restrict automated search/access/extraction and aggregation. | Permission-dependent, not a failed network test or a passing source. |
| Financial-sector FSF | Automated source probing deliberately not run. | Published terms explicitly restrict bots/scripts and extraction. | Permission-dependent. No automated document extraction tested. |

The MyNSR and MySPIKE results do **not** solve the exact AI Security Engineer miss. Neither source returned a candidate for that query. None of the five candidate sources is enabled in the production resolver by this check; the approved runtime index still contains eMASCO only.

## Reproduce

From the repository root, with outbound HTTPS available:

```powershell
node scripts/check-career-source-access.cjs --self-test
node scripts/check-career-source-access.cjs
```

The first command is offline. It checks result-card/table parsing, rejection of untrusted competency links, response-size enforcement and rejection of non-200 documents. The second performs live bounded requests and prints a JSON report. It never loads `.env` or calls a model. Requests use 12-second timeouts, a 1 MB response cap and no redirects; the existing eMASCO adapter retains its own bounded public-session handling. Failed probe assertions set exit code 1; blocked and intentionally untested sources are reported explicitly rather than converted into success.

This is a smoke check, not a production MyNSR/MySPIKE adapter. It inspects at most five MyNSR search hits and the sampled MySPIKE standard, without bulk crawling or calculating net new occupation coverage. The native search does not provide a reviewed equivalence between English career titles and Malay NOSS standard names. HTTP behaviour, page layouts and source content can change; rerun before implementation.

## Follow-up boundary

Prioritise MyNSR and public MySPIKE records for adapter design after their use conditions and coverage are reviewed. Keep an explicit source ID, source-native occupation/standard ID, level, edition, canonical URL, exact evidence and review state. Preserve the existing exact-selection or confirmation requirement; do not merge skills from related groups to manufacture a match. No schema, API contract or dependency change is authorised by this validation task.

## References inspected

- [MyNSR occupation search page](https://mynsr.talentcorp.com.my/occupation/) and its linked public `_custom_script.js` establish the anonymous search interface.
- [MyNSR sampled evidence record](https://mynsr.talentcorp.com.my/occupation/software-and-application-developers-and-analysts-not-elsewhere-classified/) and [Software Developers record](https://mynsr.talentcorp.com.my/occupation/software-developers/) were independently fetched by Node.
- [MySPIKE application-development competency chart](https://www.myspike.my/index.php?r=umum-noss%2Findex-cp&id=1432) and [bug-fixing competency description](https://www.myspike.my/index.php?r=umum-noss%2Fview&id=12396) were followed from the public search result.
- [HRD Corp digital technology page](https://hrdcorp.gov.my/indsf/digital-technology) returned the 403 response in this environment.
- [MyMAHIR terms](https://www.mymahir.my/assets/document/NOTICE_PRIVACY_POLICY_TERMS_OF_USE_AND_RETURN_POLICY_GROUP.pdf), section 3.3, describe automation and aggregation restrictions.
- [AICB FSF terms](https://www.aicb.org.my/future-skills-framework/resources), section 4, describe automated access and extraction restrictions.
