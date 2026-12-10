// Application selection policy based on handbook study-plan placements.
// This does not assert that USM prohibits advisor-approved study-plan changes.
export function handbookYears(course, programme) {
  return [...new Set((course?.planningEvidence || [])
    .filter(row => row.programmeId === programme)
    .flatMap(row => row.suggestedSemesters.map(entry => entry.year))
    .filter(year => Number.isInteger(year) && year >= 1 && year <= 4))].sort();
}
export function completionYearIssue(course, programme, currentYear, completionYear) {
  // Legacy fixture catalogues have no handbook placement metadata.
  if (!course || course.planningEvidence === undefined) return null;
  const years = handbookYears(course, programme);
  if (!years.length) return 'Handbook year unavailable or unresolved; cannot select this course.';
  const basis = course.synthetic ? 'demo plan' : 'handbook';
  const label = years.map(year => `Year ${year}`).join(' / ');
  if (years.every(year => year > Number(currentYear))) return `${label} in the ${basis}; unavailable in your current year of study.`;
  if (completionYear && !years.includes(Number(completionYear))) return `Select ${label} as the completion year for this course.`;
  return null;
}
