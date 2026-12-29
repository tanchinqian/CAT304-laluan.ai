const fs = require("node:fs");
const path = require("node:path");
const { findCatalogueCareer } = require("../../../shared/career-titles.mjs");
const { planningSemester } = require("../../../shared/academic-semester.mjs");
const catalog = JSON.parse(
  fs.readFileSync(
    process.env.CATALOGUE_PATH || path.join(__dirname, "catalogue.json"),
    "utf8",
  ),
);
const P = require('./learning-planning');
const { rankRecommendations, limitExternal } = require('./recommendation-ranking');
const { electiveOrigins, selectableElective, allowedHistory } = require('../../../shared/course-selection.mjs');
const { slotsOverlap } = require('../../../shared/timetable.mjs');
// Keep fixtures addressable for saved history; never reinterpret their completion.
if (!process.env.CATALOGUE_PATH) {
  require('./academic-rules').applyReviewedRules(catalog, require('../../../data/usm/2026-27/reviewed-rules.json'));
  catalog.resources.forEach(r => { r.archived = true; });
  catalog.resources.push(...require('../../../data/external/catalogue.json'));
  const inventory = require('../../../data/usm/2026-27/audit/course-inventory.json');
  const prereqCandidates = require('../../../data/usm/2026-27/audit/prerequisite-candidates.json');
  for (const course of catalog.courses) {
    course.planningEvidence = inventory.filter(r => r.courseId === course.id).map(r => ({programmeId:r.programmeId,totalSLTHours:r.derivedTotalSLTHours,source:r.workloadSource,suggestedSemesters:r.studyPlanEntries.map(e=>({year:e.suggestedYear,semester:e.suggestedSemester,source:e.source})),prerequisiteStatus:r.prerequisiteStatus,enforceable:false}));
    course.prerequisiteCandidates = prereqCandidates.filter(r => r.successorId === course.id).map(r => ({programmeId:r.programmeId,predecessorId:r.predecessorId,gradeAsPrinted:r.gradeAsPrinted,relationshipAsPrinted:r.relationshipAsPrinted,source:r.source,reviewStatus:r.reviewStatus,enforceable:false}));
  }
  const assumptions = require('../../../data/usm/2026-27/planning-assumptions.json');
  catalog.planningAssumptions = assumptions;
  for (const placement of assumptions.placements) {
    const course = catalog.courses.find(c => c.id === placement.courseId);
    const evidence = course?.planningEvidence.find(e => e.programmeId === placement.programmeId);
    check(evidence, 'Planning assumption must reference a programme course.');
    if (!evidence.suggestedSemesters.length) evidence.suggestedSemesters.push({
      year: placement.year, semester: placement.semester,
      source: 'Project planning assumption: ' + placement.basis, assumed: true,
    });
  }
  for (const course of catalog.courses) {
    const preparation = assumptions.suggestedPreparation[course.id];
    if (preparation) {
      check(preparation.every(id => catalog.courses.some(c => c.id === id)), 'Unknown suggested preparation.');
      course.planningPreparation = preparation;
    }
    // Share advisory placements for SE field electives with the originating
    // specialisation. This does not establish a live offering.
    for (const evidence of course.planningEvidence) {
      const programme = catalog.programmes.find(p => p.id === evidence.programmeId);
      const requirement = programme?.requirements.find(r => r.courseId === course.id);
      if (requirement?.category !== 'field-elective' || evidence.suggestedSemesters.length) continue;
      const origin = course.planningEvidence.find(e => e.programmeId !== evidence.programmeId && e.suggestedSemesters.length);
      if (origin) evidence.suggestedSemesters = origin.suggestedSemesters.map(term => ({
        ...term, assumed: true, source: 'Cross-programme planning assumption based on ' + term.source,
      }));
    }
  }
  require('./synthetic-catalogue').addSyntheticCourses(catalog);
}
const items = [
  ...catalog.courses.map((x) => ({ ...x, kind: "course" })),
  ...catalog.resources.map((x) => ({ ...x, kind: "external" })),
];
const itemsById = new Map(items.map(item => [item.id, item]));
const itemById = (id) => itemsById.get(id);
const unique = (xs) => [...new Set(xs)];
const careerIdFor = profile => profile.careerId || profile.comparisonCareerId || "";
const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
function check(ok, message) {
  if (!ok) {
    const e = new Error(message);
    e.status = 400;
    throw e;
  }
}
// Fail at startup rather than compute coverage from invalid catalogue identifiers.
const ids = items.map((x) => x.id);
check(
  unique(ids).length === ids.length,
  "Catalogue activity IDs must be unique.",
);
for (const x of [...items, ...catalog.careers])
  check(
    x.skills.every((s) => catalog.skills.some((k) => k.id === s)),
    "Unknown catalogue skill.",
  );
for (const x of items)
  check(
    x.prerequisites.every((id) => ids.includes(id)),
    "Unknown prerequisite.",
  );
for (const p of catalog.programmes || []) {
  check(
    p.requirements.every((r) =>
      catalog.courses.some((c) => c.id === r.courseId),
    ),
    "Unknown programme course.",
  );
}
function courseAllowed(id, programme) {
  if (!catalog.programmes?.length) return true;
  return allowedHistory(catalog, id, programme);
}
function reconcileCatalogue(state) {
  if (!catalog.edition || state.catalogueEdition === catalog.edition)
    return state;
  // Preserve previous records; sample scores must not become USM course evidence.
  const next = structuredClone(state);
  next.previousCatalogue = {
    profile: next.profile,
    activities: next.activities,
    analysis: next.analysis,
    candidates: next.candidates,
    plan: next.plan,
    snapshots: next.snapshots,
    activityCompletedAt: next.activityCompletedAt,
  };
  next.profile = { ...next.profile, programme: "", courses: [] };
  delete next.profile.courseYears;
  next.activities = {};
  next.activityCompletedAt = {};
  next.analysis = null;
  next.candidates = null;
  next.plan = [];
  next.snapshots = [];
  next.analysisStatus =
    "Select your programme and completed courses on Academic Profile.";
  next.planStatus = "Not generated";
  next.catalogueEdition = catalog.edition;
  next.catalogueChanged = true;
  return next;
}
function initial() {
  return {
    catalogueEdition: catalog.edition,
    revision: 0,
    profile: { programme: "", year: "1", careerId: "", courses: [] },
    activities: {},
    activityCompletedAt: {},
    timetable: [],
    semester: "2026/27-1",
    analysis: null,
    candidates: null,
    snapshots: [],
    plan: [],
    planStatus: "Not generated",
    analysisStatus: "Not run",
  };
}
function mappingsPending(state) {
  const completed = completedLearning(state);
  return completed.some(
    (id) => itemById(id)?.mappingStatus === "Pending review",
  );
}
function completedLearning(state) {
  const passed = (state.academicRecords || []).filter(record => record.result === "passed").map(record => record.courseId);
  return unique([...state.profile.courses, ...Object.keys(state.activities), ...passed])
    .filter(id => P.activityStatus(state, id) === "Completed");
}
function completedCourses(state) {
  return completedLearning(state).filter(id => catalog.courses.some(course => course.id === id));
}
function coverage(state) {
  const role = catalog.careers.find((x) => x.id === careerIdFor(state.profile));
  if (role?.source && state.nlpMappings?.careerId !== role.id) return null;
  if (!role?.skills.length || mappingsPending(state)) return null;
  const required = unique(role.skills),
    sources = {};
  const completed = completedLearning(state);
  for (const id of completed) {
    const item = itemById(id);
    if (!item) continue;
    for (const skill of mappedSkills(item, state)) {
      if (!required.includes(skill)) continue;
      (sources[skill] ||= []).push({
        id,
        name: item.name,
        kind: item.kind,
        ...(state.profile.courseYears?.[id] ? { completionYear: state.profile.courseYears[id] } : {}),
        evidence: role.source
          ? state.nlpMappings.courses[id].filter(m => m.skillId === skill).map(m => m.evidence)
          : item.kind === "course"
          ? (item.skillEvidence?.[skill]?.outcomeIndices?.map((i) => item.outcomes[i]) || item.outcomes)
          : [item.source],
        source: item.source,
        matches: role.source ? state.nlpMappings.courses[id].filter(m => m.skillId === skill) : undefined,
      });
    }
  }
  const covered = required.filter((s) => sources[s]);
  return {
    careerId: role.id,
    covered,
    missing: required.filter((s) => !sources[s]),
    required: required.length,
    score: Math.round((covered.length / required.length) * 100),
    sources,
    mappingVersion: role.source ? state.nlpMappings.version : undefined,
    date: new Date().toISOString(),
  };
}
function acceptedMatches(item, matches = []) {
  return matches.filter(match => !Object.hasOwn(item.excludedSkillMatches || {}, match.skillId));
}
function mappedSkills(item, state) {
  const role = catalog.careers.find(r => r.id === careerIdFor(state.profile));
  if (!role?.source) return item.skills;
  return unique(acceptedMatches(item, state.nlpMappings?.courses[item.id]).map(m => m.skillId));
}
function conflicts(item, state, semester = state.semester) {
  if (!item || item.kind !== "course") return [];
  const offerings = (item.offerings || []).filter(
    (o) => o.semester === semester,
  );
  if (!offerings.length)
    return [
      { group: "Unknown", status: "Timetable not checked", overlaps: [] },
    ];
  const sessions = state.timetable.filter(t => (t.semester || state.semester) === semester);
  return offerings.map((o) => {
    if (!sessions.length || !o.sessions.length)
      return { group: o.group, status: "Timetable not checked", overlaps: [] };
    const overlaps = [];
    for (const s of o.sessions)
      for (const t of sessions)
        if (slotsOverlap(s, t))
          overlaps.push(
            `${s.day} ${s.start}–${s.end} overlaps ${t.course} (${t.group}) ${t.start}–${t.end}`,
          );
    return {
      group: o.group,
      status: overlaps.length ? "Timetable conflict" : "No conflict detected",
      overlaps,
    };
  });
}
// Suggested terms come from the student's programme, then from the programme that
// offers the elective. Without a listed term, only the course code's year is known.
function inCurrentTerm(item, state, semester) {
  const year = state.profile.year && String(state.profile.year);
  if (!year) return false;
  const evidence = item.planningEvidence || [];
  const own = evidence.find(e => e.programmeId === state.profile.programme)?.suggestedSemesters;
  const terms = own?.length ? own : evidence.flatMap(e => e.suggestedSemesters);
  const term = /-([12])$/.exec(semester)?.[1];
  if (terms.length) return terms.some(t => String(t.year) === year &&
    (!term || !t.semester || String(t.semester) === term));
  return item.id.match(/^[A-Z]+([1-4])\d{2}$/)?.[1] === year;
}
function recommendations(state, { includeInProgress = false, currentTermOnly = false } = {}) {
  const a = state.analysis;
  if (!a || a.careerId !== careerIdFor(state.profile)) return [];
  const completed = completedLearning(state);
  const semester = planningSemester(state.semester, state.profile.currentSemester);
  const retakes = new Set(P.compulsoryRetakeIds(state, catalog));
  const programme = catalog.programmes?.find(p => p.id === state.profile.programme);
  const requirements = new Map(programme?.requirements.map(r => [r.courseId, r]));
  const candidates = items
    .filter((x) => !x.archived && !completed.includes(x.id) && !retakes.has(x.id))
    .filter((x) => includeInProgress || P.activityStatus(state, x.id) !== "In Progress")
    .filter((x) => !currentTermOnly || x.kind !== "course" || inCurrentTerm(x, state, semester))
    .filter(
      (x) =>
        x.kind !== "course" || x.synthetic && x.programmeIds?.includes(state.profile.programme) ||
        selectableElective(catalog, x.id, state.profile.programme),
    )
    .map((x) => {
      const skills = mappedSkills(x, state);
      const addressed = skills.filter((s) => a.missing.includes(s));
      return {
        ...x,
        skills,
        addressed,
        retake: x.kind === "course" && state.academicRecords?.some(record => record.courseId === x.id && record.result === "failed") === true,
        rank: a.missing.length ? addressed.length / a.missing.length : 0,
        unmet: x.prerequisites.filter((id) => !completed.includes(id)),
        conflicts: conflicts(x, state, semester),
        eligibility: P.eligibility(x, state, catalog),
        preparation: P.preparationSteps(x, state, catalog),
        matches: acceptedMatches(x, state.nlpMappings?.courses[x.id]),
        recommendationReason: x.kind === 'course' ? 'University option addressing your missing skills.' : 'External alternative for missing skills; university options may have gaps or unverified eligibility. No university credit or equivalence.',
        category: requirements.get(x.id)?.category ||
          (electiveOrigins(catalog, x.id).length ? 'field-elective' : undefined),
        crossProgramme: x.kind === 'course' && !x.synthetic && !requirements.has(x.id),
      };
    });
  // Surface missing elective preparation even when it has no direct skill match.
  // Compulsory courses remain in the academic profile and timetable workflow.
  const targets = candidates.filter(x => x.addressed.length);
  const supporting = new Map();
  const visit = (target, visited = new Set()) => {
    if (visited.has(target.id)) return;
    visited.add(target.id);
    for (const step of target.preparation) {
      const option = candidates.find(x => x.id === step.id);
      if (!option || option.eligibility.status === 'ineligible') continue;
      const names = supporting.get(option.id) || new Set();
      names.add(target.name);
      supporting.set(option.id, names);
      visit(option, visited);
    }
  };
  targets.forEach(x => visit(x));
  return limitExternal(rankRecommendations(candidates
    .filter(x => (x.addressed.length || supporting.has(x.id)) && !P.failedPrerequisiteIds(x, state).length)
    .map(x => ({ ...x, supports: [...(supporting.get(x.id) || [])] }))), Object.keys(state.activities));
}
function validateProfile(p, previousProfile) {
  check(
    p && typeof p.programme === "string" && p.programme.trim().length <= 120,
    "Programme must be at most 120 characters.",
  );
  if (catalog.programmes?.length) {
    check(
      catalog.programmes.some((x) => x.id === p.programme),
      "Choose a programme from the list.",
    );
    check(
      Array.isArray(p.courses) &&
        p.courses.every((id) => courseAllowed(id, p.programme)),
      "Choose courses offered in your programme.",
    );
  }
  check(
    ["1", "2", "3", "4"].includes(p.year),
    "Choose a valid year.",
  );
  const currentSemester = p.currentSemester ?? previousProfile?.currentSemester;
  check(currentSemester === undefined || ["1", "2"].includes(currentSemester),
    "Choose Semester 1 or Semester 2.");
  check(
    p.careerId === "" || catalog.careers.some((x) => x.id === p.careerId),
    "Choose an available career.",
  );
  check(
    p.careerTitle === undefined ||
      (typeof p.careerTitle === "string" && p.careerTitle.normalize("NFKC").trim().replace(/\s+/g, " ").length <= 120),
    "Career title must be at most 120 characters.",
  );
  check(
    Array.isArray(p.courses) &&
      p.courses.length <= catalog.courses.length &&
      p.courses.every((id) => catalog.courses.some((x) => x.id === id)),
    "Choose courses from the catalogue.",
  );
  // Older clients send only course IDs. Retain known years for courses they keep.
  const courseYears = p.courseYears === undefined && previousProfile?.courseYears
    ? Object.fromEntries(Object.entries(previousProfile.courseYears).filter(([id]) => p.courses.includes(id)))
    : p.courseYears;
  if (courseYears !== undefined) {
    check(courseYears && typeof courseYears === "object" && !Array.isArray(courseYears),
      "Choose a completion year for each dated course.");
    for (const [id, year] of Object.entries(courseYears)) {
      check(p.courses.includes(id), "Completion years must belong to selected courses.");
      check(typeof year === "string" && /^[1-4]$/.test(year) && Number(year) <= Number(p.year),
        "A course completion year must be within your years of study.");
    }
  }
  const titleSupplied = p.careerTitle !== undefined;
  const career = titleSupplied ? findCatalogueCareer(p.careerTitle, catalog.careers) : null;
  return {
    ...(courseYears === undefined ? {} : { courseYears }),
    programme: p.programme.trim(),
    year: p.year,
    ...(currentSemester === undefined ? {} : { currentSemester }),
    careerId: titleSupplied ? career?.id || "" : p.careerId,
    courses: unique(p.courses),
    ...(titleSupplied ? { careerTitle: career?.name || p.careerTitle.normalize("NFKC").trim().replace(/\s+/g, " ") } : {}),
  };
}
function validateGoal(goal) {
  check(
    goal &&
      Number.isInteger(goal.target) &&
      goal.target >= 1 &&
      goal.target <= 20,
    "Choose a weekly target between 1 and 20 activities.",
  );
  check(
    typeof goal.weekStart === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(goal.weekStart),
    "Choose a valid week.",
  );
  const date = new Date(goal.weekStart + "T00:00:00Z");
  check(
    !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === goal.weekStart &&
      date.getUTCDay() === 1,
    "The week must start on a Monday.",
  );
  return { target: goal.target, weekStart: goal.weekStart };
}
function validateTimetable(rows, semester) {
  check(
    typeof semester === "string" && /^[\w/-]{1,30}$/.test(semester),
    "Enter a semester such as 2026/27-1.",
  );
  check(
    Array.isArray(rows) && rows.length <= 100,
    "Use at most 100 timetable sessions.",
  );
  const entries = rows.map((t) => {
    check(
      t &&
        typeof t.course === "string" &&
        t.course.trim().length > 0 &&
        t.course.length <= 100 &&
        typeof t.group === "string" &&
        t.group.length <= 30 &&
        days.includes(t.day) &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(t.start) &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(t.end) &&
        t.start < t.end,
      "Each session needs a course, valid day and end time later than start time.",
    );
    return {
      course: t.course.trim(),
      group: t.group.trim(),
      day: t.day,
      start: t.start,
      end: t.end,
      semester,
    };
  });
  for (let i = 0; i < entries.length; i++) {
    check(!entries.slice(0, i).some(previous => slotsOverlap(previous, entries[i])),
      "Timetable sessions must not overlap.");
  }
  return entries;
}
function validatePlan(plan, state, eligible = recommendations(state, { includeInProgress: true })) {
  check(
    Array.isArray(plan) && plan.length > 0 && plan.length <= 30,
    "The plan must contain 1–30 activities.",
  );
  const seen = new Set(completedLearning(state));
  const ordered = new Set();
  for (const [i, p] of plan.entries()) {
    check(
      p && typeof p.id === "string" && !ordered.has(p.id),
      "Plan has invalid or duplicate identifiers.",
    );
    const item = eligible.find((x) => x.id === p.id);
    check(
      item && (item.addressed.length > 0 || item.supports?.length > 0) && item.eligibility.status !== 'ineligible',
      "Plan contains an ineligible activity or unsupported skill mapping.",
    );
    check(
      item.prerequisites.every((id) => seen.has(id)),
      "Plan violates prerequisite order.",
    );
    check(
      p.order === i + 1 &&
        typeof p.explanation === "string" &&
        p.explanation.trim().length > 0 &&
        p.explanation.length <= 1200,
      "Plan order or explanation is invalid.",
    );
    seen.add(p.id);
    ordered.add(p.id);
  }
  const selected = Object.keys(state.activities).filter(
    (id) =>
      state.activities[id] !== "Completed" && eligible.some((x) => x.id === id),
  );
  check(
    selected.every((id) => ordered.has(id)),
    "The plan omitted a selected eligible activity. Review selections or regenerate.",
  );
  return plan.map((p) => ({
    id: p.id,
    order: p.order,
    explanation: p.explanation.trim(),
  }));
}
// Saved learning coverage is a projection, separate from completed-learning readiness.
function unaddressedPlanSkills(state) {
  const careerId = careerIdFor(state.profile);
  if (!state.analysis || state.analysis.careerId !== careerId) return null;
  const role = catalog.careers.find(r => r.id === careerId);
  if (!role || (role.source && (state.nlpMappings?.careerId !== careerId ||
      state.analysis.mappingVersion !== state.nlpMappings?.version))) return null;
  const ids = P.activityIds(state, catalog);
  if (!ids.length) return null;
  const planned = new Set(ids.flatMap(id => {
    const item = itemById(id);
    if (!item || (P.activityStatus(state, id) !== 'Completed' &&
        P.eligibility(item, state, catalog).status === 'ineligible')) return [];
    return mappedSkills(item, state);
  }));
  return unique(state.analysis.missing).filter(id => !planned.has(id));
}
function localPlan(state, eligible = recommendations(state, { includeInProgress: true }).filter(x => x.eligibility.status !== 'ineligible')) {
  const chosen = Object.keys(state.activities).filter(
    (id) =>
      state.activities[id] !== "Completed" && eligible.some((x) => x.id === id),
  );
  const wanted = new Set(chosen);
  function includePrerequisites(id, visiting = new Set()) {
    if (visiting.has(id)) return;
    visiting.add(id);
    for (const prerequisite of eligible.find((x) => x.id === id)
      ?.prerequisites || []) {
      if (eligible.some((x) => x.id === prerequisite)) {
        wanted.add(prerequisite);
        includePrerequisites(prerequisite, visiting);
      }
    }
  }
  chosen.forEach((id) => includePrerequisites(id));
  const left = eligible.filter((x) => !chosen.length || wanted.has(x.id)),
    done = new Set(
      completedLearning(state),
    ),
    plan = [];
  while (left.length) {
    const i = left.findIndex((x) =>
      x.prerequisites.every((id) => done.has(id)),
    );
    if (i < 0) break;
    const x = left.splice(i, 1)[0];
    plan.push({
      id: x.id,
      order: plan.length + 1,
      explanation: `Addresses ${x.addressed.map((s) => catalog.skills.find((k) => k.id === s).name).join(", ")}.`,
    });
    done.add(x.id);
  }
  return plan.length ? validatePlan(plan, state, eligible) : [];
}
module.exports = {
  unaddressedPlanSkills,
  catalog,
  completedCourses,
  completedLearning,
  items,
  itemById,
  courseAllowed,
  reconcileCatalogue,
  mappingsPending,
  initial,
  coverage,
  recommendations,
  acceptedMatches,
  conflicts,
  validateProfile,
  validateGoal,
  validateTimetable,
  validatePlan,
  localPlan,
  check,
  careerIdFor,
  days,
};
