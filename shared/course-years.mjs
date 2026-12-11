// Handbook and synthetic placements are advisory, not actual completion dates.
export function handbookYears(course, programme) {
  return [...new Set((course?.planningEvidence || [])
    .filter(row => row.programmeId === programme)
    .flatMap(row => row.suggestedSemesters.map(entry => entry.year))
    .filter(year => Number.isInteger(year) && year >= 1 && year <= 4))].sort();
}
export function courseYearGuidance(course, programme) {
  const years = handbookYears(course, programme);
  const basis = course?.synthetic ? 'Demo plan' : 'Handbook';
  return years.length ? `${basis} suggests ${years.map(year => `Year ${year}`).join(' / ')}; record your actual completion year.` : 'Suggested study year not confirmed.';
}
export function completionYearIssue(_course, _programme, currentYear, completionYear) {
  if (typeof currentYear !== 'string' || !/^[1-4]$/.test(currentYear)) return 'Choose a valid current year of study.';
  // Undated legacy selections remain supported; placements are guidance only.
  if (completionYear === undefined || completionYear === '') return null;
  if (typeof completionYear !== 'string' || !/^[1-4]$/.test(completionYear) || Number(completionYear) > Number(currentYear)) return 'A course completion year must be within your years of study.';
  return null;
}
