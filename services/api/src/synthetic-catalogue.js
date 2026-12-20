const definitions = require('../../../data/synthetic/courses.json');

// Demo courses are searchable alongside USM courses, but never enter official
// programme requirements. Their outcomes are matched by the normal NLP flow.
function addSyntheticCourses(catalog) {
  const ids = new Set([...catalog.courses, ...catalog.resources].map(row => row.id));
  const names = new Set(catalog.courses.map(row => row.name.toLowerCase()));
  const programmeIds = catalog.programmes.map(row => row.id);
  for (const row of definitions) {
    const name = `${row.title} (Synthetic demo course)`;
    if (ids.has(row.id) || names.has(name.toLowerCase())) throw Error('Duplicate synthetic course.');
    ids.add(row.id);
    names.add(name.toLowerCase());
    catalog.courses.push({
      id: row.id, name, synthetic: true, credits: row.demoCredits,
      description: 'Fictional demo course. Credits, outcomes and prerequisites are project assumptions, not USM offerings.',
      outcomes: row.outcomes, programmeIds, skills: [], prerequisites: row.prerequisites,
      prerequisiteStatus: 'Synthetic demo assumptions', offerings: [], mappingStatus: 'NLP computed',
      source: 'Project-authored synthetic demo; data/synthetic/courses.json', version: 'synthetic-v1',
      planningEvidence: programmeIds.map(programmeId => ({ programmeId, enforceable: false,
        source: 'Synthetic demo assumption', suggestedSemesters: [{ year: row.demoYear, semester: row.demoSemester || 1, source: 'Demo plan' }] })),
    });
  }
  return catalog;
}

module.exports = { addSyntheticCourses };
