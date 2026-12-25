# External learning sources

Reviewed 8–9 December 2026. The current requester approved Microsoft Learn, Cisco
Skills for All/Networking Academy and OpenLearn, prioritising free learning.
On 9 December the requester also approved IBM SkillsBuild, Kaggle and freeCodeCamp.
`catalogue.json` contains fifteen source-checked entries. No inferred skill
assignments are seeded: the existing NLP pipeline processes their actual outcome
text. URLs, source version, provider, cost and nullable duration are retained.

- Microsoft Learn: [Git](https://learn.microsoft.com/en-us/training/modules/intro-to-git/),
  [relational data](https://learn.microsoft.com/en-us/training/modules/explore-relational-data-offerings/),
  [Python data analysis](https://learn.microsoft.com/en-us/training/modules/explore-analyze-data-with-python/).
  Objectives and prerequisites transcribed from each landing page; durations were
  not present in the reviewed page responses and remain unknown. Training cost:
  [official FAQ](https://learn.microsoft.com/en-us/training/support/faq).
- [OpenLearn cybersecurity](https://www.open.edu/openlearn/digital-computing/introduction-cyber-security-stay-safe-online/content-section-overview):
  five published outcomes, free, 24 hours, introductory. No university credit.
- [Cisco Python Essentials 1](https://www.cisco.com/site/us/en/learn/training-certifications/training/netacad/index.html):
  free, beginner, 30 hours. One bounded provider description is used as evidence;
  it does not establish detailed topic coverage. NetAcad's detailed course page
  requires JavaScript; the Cisco landing page supplies the description and hours.

No full course content is mirrored; this is a curated index with short outcome
excerpts and outbound links. Check provider prerequisites and any lab/account costs
before starting. Free content is not a promise of free certification or cloud usage.
Old EXT-* fixtures remain addressable for saved history but are archived from new
runtime recommendations. No historical completion is transferred to a new ID.

`quizzes.json`: three locally authored, source-linked practice questions, approved
by the current requester in chat on 8 December 2026. Not copied provider exams.
One question per supported activity is an initial formative check, not a competency
assessment. Provider version/ID remains attached to each attempt. New questions
must be reviewed before `reviewStatus` is changed to approved.

### Adding practice questions

Gemini can draft questions; a person decides which ones students see. Set
`GEMINI_API_KEY` and `GEMINI_MODEL` in `.env`, then run from the repository root:

```powershell
node scripts/quiz-drafts.cjs draft
node scripts/quiz-drafts.cjs review --reviewer "Your name"
```

`draft` covers ten demo courses. Add course IDs to choose others, for example
`draft KAGGLE-PANDAS`. Gemini receives only the course record in `catalogue.json`,
not the provider's lessons, so check each answer against the linked source. Drafts
wait in the ignored `.local-data` folder. Approving one adds it to `quizzes.json`
with the reviewer, date and `draftedBy` model; restart the app to show it. Reject a
question and run `draft` again for a new one. Courses without an approved question
show no practice button.

## Expansion checked 9 December 2026

Six additional Microsoft Learn modules use new IDs; the five existing entries and
all saved-history IDs remain unchanged. Each source below exposed its objectives,
level and prerequisites during review. New outcome text is a bounded project
paraphrase labelled with `evidenceKind`, not a verbatim syllabus or provider exam.
Duration remains unknown because rendered pages did not expose numeric times.
Free refers to training content per the FAQ above, not certification or cloud usage.

- `MS-WEB-INTRO`: [Get started with web development using Visual Studio Code](https://learn.microsoft.com/en-us/training/modules/get-started-with-web-development/).
- `MS-TSQL-INTRO`: [Introduction to Transact-SQL](https://learn.microsoft.com/en-us/training/modules/introduction-to-transact-sql/).
- `MS-GITHUB-INTRO`: [Introduction to GitHub](https://learn.microsoft.com/en-us/training/modules/introduction-to-github/).
- `MS-DEVOPS-INTRO`: [Introduction to DevOps](https://learn.microsoft.com/en-us/training/modules/introduction-to-devops/).
- `MS-CLOUD-INTRO`: [Describe cloud computing](https://learn.microsoft.com/en-us/training/modules/describe-cloud-compute/).
- `MS-AI-CONCEPTS`: [Introduction to AI concepts](https://learn.microsoft.com/en-us/training/modules/get-started-ai-fundamentals/).

The NLP pipeline processes these outcomes and invalidates old input versions
automatically. Inclusion does not guarantee a match to every career; recommendations
still require missing-skill evidence. No quizzes are added or marked approved.
Restart the API and run Analysis again to refresh an existing workspace.

## Additional providers checked 9 December 2026

Four new course IDs expand the catalogue from eleven to fifteen entries. Existing
entries and completions retain their identifiers. Outcome text is a bounded project
paraphrase of the evidence below, labelled in each record; no provider exams or
full lessons are copied. No quizzes or hand-assigned skill mappings were added.

- `IBM-UX-FUNDAMENTALS`: [IBM design catalogue](https://skillsbuild.org/learning-catalog?topic=design)
  lists User Experience Design Fundamentals with research, wireframes, prototypes,
  usability testing and feedback. [IBM-issued credential criteria](https://www.credly.com/org/ibm/badge/user-experience-design-fundamentals)
  confirm intermediate level, free access, registration and case-study/teamwork
  scope. The enrolment link intentionally opens the provider catalogue: search for
  the exact course title there. The indexed provider description supplies evidence;
  the direct page renders only its shell without JavaScript. Duration is a range
  (10–40 hours), so the existing single-number duration field remains null.
- `CISCO-NETWORKING-BASICS`: [official Cisco course guide, printed slide 75](https://www.netacad.com/authoring-resources/courses/ff9e491c-49be-4734-803e-a79e6e83dab1/850c6c9b-b788-4915-b7d1-ac915f584548/en-US/assets/IPD%20-%20Shaping%20Future%20Tech%20Careers%20Empowering%20Educators%20with%20Cisco%20Certification-Aligned%20Pathways_en-US_1755107650203.pdf#page=75)
  supplies networking objectives, 22 hours and no prerequisites. The
  [Cisco overview](https://www.cisco.com/site/us/en/learn/training-certifications/training/netacad/index.html)
  confirms beginner level, free self-paced access and the enrolment link. The
  NetAcad enrolment page requires JavaScript. Use self-paced access; academy-led
  classes and certification exams can have separate terms.
- `KAGGLE-PANDAS`: [indexed provider course page](https://www.kaggle.com/learn/pandas?trk=public_post-text)
  lists six lessons, Python preparation, an estimated four hours and no cost.
  Outcomes are limited to those lesson topics. The direct landing page returned
  no readable body; no signed-in course or exercise completion was tested.
- `FCC-RESPONSIVE-WEB-V9`: [provider course overview](https://www.freecodecamp.org/learn%2Fresponsive-web-design-v9)
  supplies HTML/CSS, layout, accessibility and practical-project scope through its
  indexed text. [Provider FAQ](https://www.freecodecamp.org/news/about//) confirms
  free access. Duration, detailed prerequisites and a provider level label were
  not verified and are not invented. The normal enrolment URL uses /learn/.

Learning content is free; no university credit, accreditation equivalence or
proficiency claim is implied. Actual career relevance still depends on the NLP
matches. Restart the API and rerun Analysis to refresh existing recommendations.

## Additional coverage

The catalogue includes source-checked Microsoft Learn, Google for Developers
and OpenLearn resources covering testing, APIs, CI/CD, cloud infrastructure,
data engineering, machine learning, statistics and software design. OpenLearn
entries include [computer systems](https://www.open.edu/openlearn/digital-computing/an-introduction-computers-and-computer-systems),
[digital forensics](https://www.open.edu/openlearn/science-maths-technology/digital-forensics),
[software development approaches](https://www.open.edu/openlearn/science-maths-technology/approaches-software-development)
and [enterprise software development](https://www.open.edu/openlearn/digital-computing/software-development-enterprise-systems/content-section-0).
Microsoft's [platform architecture module](https://learn.microsoft.com/en-us/training/modules/design-secure-scalable-platform-architectures/)
is also indexed. Each record links to its source and retains its stable ID.
Training access does not imply free cloud services, subscriptions or certification.

Further sources include [MIT algorithms](https://www.ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/),
[MIT computer graphics](https://ocw.mit.edu/courses/6-837-computer-graphics-fall-2012/),
[.NET MAUI](https://learn.microsoft.com/en-us/training/paths/build-apps-with-dotnet-maui/),
[solution architecture](https://learn.microsoft.com/en-us/training/paths/become-solution-architect/)
and [vector storage](https://learn.microsoft.com/en-us/training/modules/implement-vector-storage-azure-managed-redis/).
MIT entries link to open course
materials and do not provide MIT course credit. Provider prerequisites remain
informational for external learning.

## Additional design and embedded learning

The active catalogue contains 65 resources. Sources include
[web application architecture](https://www.open.edu/openlearn/science-maths-technology/an-introduction-web-applications-architecture/content-section-0),
[systems engineering](https://www.open.edu/openlearn/science-maths-technology/systems-engineering-challenging-complexity/content-section-0),
and Arm's [micro:bit](https://www.edx.org/learn/embedded-systems/arm-education-embedded-systems-essentials-with-arm-getting-started) and
[hardware](https://www.edx.org/learn/embedded-systems/arm-education-embedded-systems-essentials-with-arm-get-practical-with-hardware) courses.
Arm audit access can vary. Hardware and certificates may cost extra.
Microsoft Learn additions cover deployment architecture, SQL, database design
and user experience. Provider pages describe the learning objectives.

Additional alternatives include [MIT computer system engineering](https://www.ocw.mit.edu/courses/6-033-computer-system-engineering-spring-2018/),
[Penn State statistics notes](https://online.stat.psu.edu/stat200/),
[MSTest](https://learn.microsoft.com/en-us/dotnet/core/testing/unit-testing-csharp-with-mstest),
[Power BI reporting](https://learn.microsoft.com/en-us/training/paths/visualize-data-power-bi/),
[Agile Essentials](https://agilealliance.org/agile-essentials/),
[Android Basics with Compose](https://developer.android.com/courses/android-basics-compose/course)
and [Microsoft cybersecurity fundamentals](https://learn.microsoft.com/en-us/training/modules/transition-prepare-fundamentals-level-security-compliance-identity/).
The micro:bit course retains its embedded-systems match. The reviewed false
match to software systems analysis and design is excluded from coverage.
