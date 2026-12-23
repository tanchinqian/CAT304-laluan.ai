// Offline audit. Requires the local NLP Python environment and model weights.
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const D = require('../services/api/src/domain');
const P = require('../services/api/src/learning-planning');
const { selectableElective } = require('../services/api/src/course-selection');
const root = path.resolve(__dirname, '..');
const python = process.env.AUDIT_PYTHON || path.join(root, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
const model = process.env.AUDIT_MODEL || path.join(root, 'nlp_benchmark/models/all-MiniLM-L6-v2');
const items = D.items.filter(i => !i.archived && i.outcomes?.length && (i.kind === 'course' || i.reviewStatus === 'source-checked'));
const input = { skills: D.catalog.skills, items: items.map(({ id, outcomes }) => ({ id, outcomes })) };
const run = spawnSync(python, [path.join(__dirname, 'audit-catalogue-matches.py'), model], {
  input: JSON.stringify(input), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
});
if (run.error || run.status !== 0) throw Error(run.error?.message || run.stderr || 'NLP audit failed');
const { matches, threshold, nearest } = JSON.parse(run.stdout);
for (const item of items) matches[item.id] = D.acceptedMatches(item, matches[item.id]);
const real = items.filter(i => !i.synthetic);
const byId = new Map(D.items.map(i => [i.id, i]));
const period = (year, semester) => (year - 1) * 2 + semester;
function placements(item, programme) {
  const evidence = item.planningEvidence || [];
  const own = evidence.find(e => e.programmeId === programme);
  return (own?.suggestedSemesters?.length ? [own] : evidence)
    .flatMap(e => e.suggestedSemesters || []).filter(t => t.year && t.semester)
    .map(t => period(Number(t.year), Number(t.semester)));
}
function makeState(programme, role, term, failed, priorElectives = false) {
  const state = D.initial();
  const year = Math.ceil(term / 2), semester = term % 2 ? 1 : 2;
  state.profile = { programme: programme.id, year: String(year), currentSemester: String(semester), careerId: role.id, courses: [] };
  state.semester = `2026/27-${semester}`;
  state.academicRecords = [];
  for (const req of programme.requirements.filter(r => r.category === 'core' ||
    (priorElectives && ['field-elective', 'specialisation'].includes(r.category)))) {
    const terms = placements(byId.get(req.courseId), programme.id);
    if (!terms.length) continue;
    const first = Math.min(...terms);
    if (first < term) {
      const result = req.courseId === failed ? 'failed' : 'passed';
      state.academicRecords.push({ courseId: req.courseId, result, grade: result === 'passed' ? 'B' : 'F' });
      if (result === 'passed') state.profile.courses.push(req.courseId);
    } else if (first === term) state.academicRecords.push({ courseId: req.courseId, result: 'in-progress', grade: null });
  }
  state.nlpMappings = { careerId: role.id, version: 'offline-audit', courses: Object.fromEntries(
    Object.entries(matches).map(([id, rows]) => [id, rows.filter(m => role.skills.includes(m.skillId))])) };
  state.analysis = D.coverage(state);
  return state;
}
function evaluate(state, programme, term) {
  if (!state.analysis) throw Error('Coverage unavailable for ' + state.profile.careerId);
  const recs = D.recommendations(state).filter(r => !r.synthetic);
  const eligible = recs.filter(r => r.eligibility.status !== 'ineligible');
  const local = eligible.filter(r => r.kind === 'external' || placements(r, programme.id).includes(term));
  const future = eligible.filter(r => r.kind === 'external' || placements(r, programme.id).some(t => t >= term));
  const counts = (rows, skill, kind) => rows.filter(r => (!kind || r.kind === kind) && r.addressed.includes(skill));
  const skills = state.analysis.missing.map(skill => ({ skill,
    electives: counts(local, skill, 'course'), external: counts(local, skill, 'external'),
    surfaced: counts(recs, skill),
  }));
  return { recs, eligible, local, future, skills };
}
const rows = [], skillRows = [];
for (const programme of D.catalog.programmes) for (let term = 1; term <= 8; term++) for (const role of D.catalog.careers) {
  const state = makeState(programme, role, term);
  const { recs, eligible, local, future, skills } = evaluate(state, programme, term);
  const optionsFor = (options, skill) => options.filter(r => r.addressed.includes(skill));
  const uncoveredAny = skills.filter(s => !optionsFor(eligible, s.skill).length).map(s => s.skill);
  const uncoveredFuture = skills.filter(s => !optionsFor(future, s.skill).length).map(s => s.skill);
  const singleFuture = skills.filter(s => optionsFor(future, s.skill).length === 1).map(s => s.skill);
  const uncovered = skills.filter(s => !s.electives.length && !s.external.length).map(s => s.skill);
  const single = skills.filter(s => s.electives.length + s.external.length === 1).map(s => s.skill);
  const noElective = skills.filter(s => !s.electives.length).map(s => s.skill);
  const noExternal = skills.filter(s => !s.external.length).map(s => s.skill);
  const prior = state.academicRecords.filter(r => r.result === 'passed').map(r => r.courseId);
  const withPriorElectives = evaluate(makeState(programme, role, term, null, true), programme, term);
  const depleted = withPriorElectives.skills.filter(s => !s.electives.length && !s.external.length).map(s => s.skill);
  let worstFailedUncovered = 0, worstFailedCourse = '', failedCases = 0;
  for (const failed of prior) {
    const variant = makeState(programme, role, term, failed);
    const result = evaluate(variant, programme, term);
    const n = result.skills.filter(s => !s.electives.length && !s.external.length).length;
    failedCases++;
    if (n > worstFailedUncovered) { worstFailedUncovered = n; worstFailedCourse = failed; }
  }
  rows.push({ programme: programme.name, year: Math.ceil(term / 2), semester: term % 2 ? 1 : 2,
    career: role.name, baselineCovered: state.analysis.covered.length, gaps: skills.length,
    surfacedElectives: recs.filter(r => r.kind === 'course').length,
    surfacedExternal: recs.filter(r => r.kind === 'external').length,
    notBlockedElectives: eligible.filter(r => r.kind === 'course').length,
    suggestedTermElectives: local.filter(r => r.kind === 'course').length,
    external: local.filter(r => r.kind === 'external').length,
    uncovered: uncovered.join('|'), singleOption: single.join('|'), noElective: noElective.join('|'), noExternal: noExternal.join('|'),
    uncoveredAny: uncoveredAny.join('|'), uncoveredFuture: uncoveredFuture.join('|'), singleFuture: singleFuture.join('|'),
    priorElectivesUncoveredCurrent: depleted.join('|'),
    failedCases, worstFailedUncovered, worstFailedCourse,
  });
  for (const s of skills) skillRows.push({ programme: programme.name, year: Math.ceil(term / 2), semester: term % 2 ? 1 : 2,
    career: role.name, skill: s.skill, electives: s.electives.map(r => r.id).join('|'),
    external: s.external.map(r => r.id).join('|'),
    phraseOptions: [...s.electives, ...s.external].filter(r => r.matches.some(m => m.skillId === s.skill && m.method === 'phrase')).length,
    surfacedOptions: s.surfaced.map(r => r.id).join('|'),
    futureOptions: optionsFor(future, s.skill).map(r => r.id).join('|'),
  });
}
const csv = data => { const keys = Object.keys(data[0]); const quote = x => '"' + String(x ?? '').replaceAll('"', '""') + '"';
  return [keys.join(','), ...data.map(row => keys.map(k => quote(row[k])).join(','))].join('\n') + '\n'; };
const out = path.join(root, 'docs', 'audits');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'catalogue-coverage.csv'), csv(rows));
fs.writeFileSync(path.join(out, 'catalogue-skill-options.csv'), csv(skillRows));
const supply = D.catalog.skills.map(skill => {
  const matching = real.filter(i => (matches[i.id] || []).some(m => m.skillId === skill.id));
  const electives = matching.filter(i => i.kind === 'course' && D.catalog.programmes.some(p => selectableElective(D.catalog, i.id, p.id)));
  const external = matching.filter(i => i.kind === 'external');
  const phrase = i => matches[i.id].some(m => m.skillId === skill.id && m.method === 'phrase');
  return { skill: skill.id, careerProfiles: D.catalog.careers.filter(r => r.skills.includes(skill.id)).length,
    electiveIds: electives.map(i => i.id).join('|'), externalIds: external.map(i => i.id).join('|'),
    phraseElectiveIds: electives.filter(phrase).map(i => i.id).join('|'), phraseExternalIds: external.filter(phrase).map(i => i.id).join('|'),
    currentTermUncoveredCases: rows.filter(r => r.uncovered.split('|').includes(skill.id)).length,
    futureUncoveredCases: rows.filter(r => r.uncoveredFuture.split('|').includes(skill.id)).length,
  };
});
fs.writeFileSync(path.join(out, 'catalogue-skill-supply.csv'), csv(supply));
const review = [];
for (const s of supply) for (const kind of ['elective', 'external']) {
  if (s[kind + 'Ids']) continue;
  const candidates = real.filter(i => kind === 'external' ? i.kind === 'external' :
    i.kind === 'course' && D.catalog.programmes.some(p => selectableElective(D.catalog, i.id, p.id)))
    .map(i => ({ id: i.id, ...nearest[i.id]?.[s.skill] })).filter(i => Number.isFinite(i.score))
    .sort((a, b) => b.score - a.score).slice(0, 3);
  for (const c of candidates) review.push({ skill: s.skill, missingCategory: kind,
    candidate: c.id, similarity: c.score, evidence: c.evidence });
}
fs.writeFileSync(path.join(out, 'catalogue-near-matches.csv'), csv(review));
const stats = subset => ({ cases: subset.length, uncovered: subset.filter(r => r.uncovered).length,
  single: subset.filter(r => r.singleOption).length, noElective: subset.filter(r => r.noElective).length,
  noExternal: subset.filter(r => r.noExternal).length, failedUncovered: subset.filter(r => r.worstFailedUncovered).length });
const table = D.catalog.programmes.flatMap(p => Array.from({ length: 8 }, (_, i) => {
  const subset = rows.filter(r => r.programme === p.name && r.year === Math.floor(i / 2) + 1 && r.semester === i % 2 + 1);
  const s = stats(subset); return `| ${p.name} | Y${Math.floor(i / 2) + 1}S${i % 2 + 1} | ${s.cases} | ${s.uncovered} | ${s.single} | ${s.noElective} | ${s.noExternal} | ${s.failedUncovered} |`;
}));
const report = `# Catalogue coverage audit\n\nLocal NLP model, threshold ${threshold}. ${real.filter(i => i.kind === 'course').length} real university courses and ${real.filter(i => i.kind === 'external').length} active source-checked external resources. Synthetic courses and archived resources excluded.\n\n` +
`Each baseline assumes earlier core courses passed, current core courses in progress, and no electives or external resources completed. Each of 30 career profiles is tested for 3 programmes and 8 study periods. Single failed-core variants are also tested. A separate stress case assumes all earlier programme electives were passed, an intentionally broad upper bound on prior electives. These are simulated histories, not every possible student history.\n\n` +
`The audit uses the runtime recommender and its eligibility status, then restricts university options to the suggested study period. External resources are available in any period for this simulation. Unverified university options are included when not explicitly blocked. Suggested placements and planning assumptions do not establish actual offerings, approved prerequisites or registration eligibility. Cross-programme electives follow the app's planning assumption.\n\n` +
`A case is counted when at least one remaining skill has the condition. Single option means exactly one course/resource. No elective and no external are counted independently, even if the other category covers the skill. Failed-core column counts baseline cases where at least one single-failure variant has an uncovered skill.\n\n` +
`| Programme | Period | Cases | Uncovered | Single option | No elective | No external | Failed-core uncovered |\n| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |\n${table.join('\n')}\n\n` +
`Across 720 baseline cases, ${rows.filter(r => r.uncoveredAny).length} have a gap with no non-blocked option anywhere in the runtime list. ${rows.filter(r => r.uncoveredFuture).length} have a gap with no option in the current or a later suggested period. ${rows.filter(r => r.singleFuture).length} have a gap with exactly one such option. The any-period count can include past placements.\n\n` +
`With all earlier programme electives assumed passed, ${rows.filter(r => r.priorElectivesUncoveredCurrent).length} cases still have at least one gap uncovered in the current suggested period.\n\n` +
`## Highest recurring future gaps\n\n| Skill ID | Cases lacking a current/future option |\n| --- | ---: |\n${[...supply].sort((a,b) => b.futureUncoveredCases-a.futureUncoveredCases).filter(s => s.futureUncoveredCases).slice(0, 12).map(s => `| ${s.skill} | ${s.futureUncoveredCases} |`).join('\n')}\n\n` +
`Detailed results are in [case results](catalogue-coverage.csv), [skill options](catalogue-skill-options.csv), [catalogue supply by skill](catalogue-skill-supply.csv) and [near matches for review](catalogue-near-matches.csv). The surfaced columns include the runtime's wider list before the suggested-period restriction. Near matches are diagnostic only and are not recommendations. Phrase and embedding matches measure textual similarity, and require evidence review.\n\n` +
`Reproduce with \u0060node scripts/audit-catalogue-coverage.cjs\u0060. Set \u0060AUDIT_PYTHON\u0060 and \u0060AUDIT_MODEL\u0060 to override the local Python and model paths. The audit requires local model weights and does not contact external services.\n`;
fs.writeFileSync(path.join(out, 'catalogue-coverage.md'), report);
console.log(JSON.stringify(stats(rows)));
