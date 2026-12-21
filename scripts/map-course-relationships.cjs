// Generate a read-only view of the catalogue and its evidence.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const D = require('../services/api/src/domain');
const lines = [
  '# Course relationship map', '',
  'Programme edges describe catalogue membership. Placement is advisory.',
  'Dashed prerequisite edges are unapproved handbook candidates and must not enforce eligibility.',
  'Suggested preparation and assumed placements are project planning estimates.',
  'Synthetic edges are fictional demo assumptions. External resources carry no USM credits.',
  'CLOs are stored on each course; skill mappings depend on the selected career and NLP results.',
  '',
];
const label = value => String(value).replace(/["\n\r]/g, ' ').replace(/[\[\]]/g, '');
const id = value => 'n' + String(value).replace(/[^a-zA-Z0-9_]/g, '_');
for (const programme of D.catalog.programmes) {
  for (const row of programme.requirements) {
    const course = D.itemById(row.courseId);
    assert.ok(course && !course.synthetic, 'Missing official course: ' + row.courseId);
    const evidence = course.planningEvidence?.find(e => e.programmeId === programme.id);
    assert.ok(evidence, 'Missing inventory row: ' + programme.id + ':' + row.courseId);
    for (const term of evidence.suggestedSemesters) {
      assert.ok(term.year >= 1 && term.year <= 4 && [1, 2].includes(term.semester) && term.source);
    }
  }
}
function visit(course, path = new Set()) {
  assert.ok(!path.has(course.id), 'Prerequisite cycle: ' + course.id);
  for (const prerequisite of course.prerequisites || []) {
    const parent = D.itemById(prerequisite);
    assert.ok(parent, 'Missing prerequisite: ' + prerequisite);
    visit(parent, new Set([...path, course.id]));
  }
}
for (const course of D.catalog.courses.filter(c => c.synthetic)) visit(course);
function diagram(rows) { lines.push('```mermaid', ...rows, '```', ''); }
for (const programme of D.catalog.programmes) {
  lines.push('## ' + programme.name, '');
  const graph = ['flowchart LR', '  programme["' + label(programme.name) + '"]'];
  const categories = new Set(programme.requirements.map(r => r.category));
  for (const category of categories) {
    graph.push('  programme --> ' + id(category) + '["' + label(category) + '"]');
  }
  for (const row of programme.requirements) {
    const course = D.itemById(row.courseId);
    const evidence = course.planningEvidence?.find(e => e.programmeId === programme.id);
    const placement = evidence?.suggestedSemesters.map(s => 'Y' + s.year + 'S' + s.semester + (s.assumed ? ' (assumed)' : '')).join(', ') || 'Unspecified';
    graph.push('  ' + id(row.category) + ' --> ' + id(course.id) + '["' +
      label(course.id + ' · ' + course.name + ' · ' + row.credits + ' credits · ' + placement + ' · ' + course.outcomes.length + ' CLOs') + '"]');
  }
  for (const course of D.catalog.courses.filter(c => !c.synthetic)) {
    for (const edge of course.prerequisiteCandidates || []) {
      if (edge.programmeId !== programme.id) continue;
      graph.push('  ' + id(edge.predecessorId) + ' -. candidate' +
        (edge.gradeAsPrinted ? ' ' + label(edge.gradeAsPrinted) : '') + ' .-> ' + id(course.id));
    }
  }
  diagram(graph);
}
lines.push('## Cross-programme planning assumption', '',
  'Field electives and specialisations may be considered across programmes for planning.',
  'This assumption does not confirm USM registration permission or semester availability.', '');
const cross = ['flowchart LR'];
for (const programme of D.catalog.programmes) {
  cross.push('  ' + id(programme.id) + '["' + label(programme.name) + '"]');
}
for (const from of D.catalog.programmes) {
  for (const to of D.catalog.programmes.filter(p => p.id !== from.id)) {
    const electives = to.requirements.filter(r => ['field-elective', 'specialisation'].includes(r.category)
      && !from.requirements.some(q => q.courseId === r.courseId && q.category === 'core'));
    if (electives.length) cross.push('  ' + id(from.id) + ' -. ' + electives.length +
      ' candidate courses .-> ' + id(to.id));
  }
}
diagram(cross);
lines.push('## Suggested preparation', '', 'These links are planning suggestions and carry no enforced minimum grade.', '');
const prep = ['flowchart LR'];
for (const course of D.catalog.courses.filter(c => c.planningPreparation?.length)) {
  prep.push('  ' + id(course.id) + '["' + label(course.id + ' · ' + course.name) + '"]');
  for (const prior of course.planningPreparation) {
    prep.push('  ' + id(prior) + '["' + label(prior + ' · ' + D.itemById(prior).name) + '"]');
    prep.push('  ' + id(prior) + ' -. suggested .-> ' + id(course.id));
  }
}
diagram(prep);
lines.push('## Synthetic demo courses', '');
const demo = ['flowchart LR', '  demo["Synthetic demo courses"]'];
for (const course of D.catalog.courses.filter(c => c.synthetic)) {
  demo.push('  demo --> ' + id(course.id) + '["' + label(course.id + ' · ' + course.name) + '"]');
  for (const prerequisite of course.prerequisites) demo.push('  ' + id(prerequisite) + ' --> ' + id(course.id));
}
diagram(demo);
lines.push('## External learning', '');
const external = ['flowchart LR', '  external["External learning"]'];
for (const course of D.catalog.resources.filter(c => !c.archived)) {
  const provider = id(course.provider);
  external.push('  external --> ' + provider + '["' + label(course.provider) + '"]');
  external.push('  ' + provider + ' --> ' + id(course.id) + '["' + label(course.name) + '"]');
}
diagram(external);
fs.writeFileSync('docs/COURSE_RELATIONSHIPS.md', lines.join('\n'));
