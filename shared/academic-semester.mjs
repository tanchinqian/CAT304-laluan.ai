export function planningSemester(timetableSemester, currentSemester) {
  if (currentSemester !== '1' && currentSemester !== '2') return timetableSemester;
  return timetableSemester.replace(/^(\d{4}\/\d{2})-[12]$/, `$1-${currentSemester}`);
}
