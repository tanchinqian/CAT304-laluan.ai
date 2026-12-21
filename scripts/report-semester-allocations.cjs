// Render the existing handbook inventory without inferring missing placements.
const fs = require('node:fs');
const inventory = require('../data/usm/2026-27/audit/course-inventory.json');
const programmes = require('../services/api/src/domain').catalog.programmes;
const { catalog, itemById } = require('../services/api/src/domain');
const lines = [
  '# Suggested semester allocations',
  '',
  'Based on the 2026/27 handbook inventory. Placements are advisory study-plan entries,',
  'not confirmed class offerings. Unspecified entries require source confirmation.',
  'Project planning assumptions are identified in the source column.',
  '',
];
for (const programme of programmes) {
  lines.push(`## ${programme.name}`, '', '| Course | Suggested placement | Source |', '| --- | --- | --- |');
  for (const row of inventory.filter(r => r.programmeId === programme.id)) {
    const placements = itemById(row.courseId).planningEvidence.find(e => e.programmeId === programme.id).suggestedSemesters;
    const terms = placements.map(p => "Year " + p.year + " · Semester " + p.semester).join("; ") || "Unspecified";
    const sources = placements.map(p => p.source).join("; ") || row.requirementsSource;
    lines.push("| " + row.courseId + " · " + row.courseName + " | " + terms + " | " + sources + " |");
  }
  lines.push('');
}
fs.writeFileSync('docs/SEMESTER_ALLOCATIONS.md', lines.join('\n'));
