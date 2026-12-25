// The semester a saved profile points at. Moving one step across a year boundary
// (Year 2 Semester 2 to Year 3 Semester 1, or back) also moves the academic year.
export function semesterAfterProfile(timetableSemester, before, after) {
  const step = profile => Number(profile.year) * 2 + Number(profile.currentSemester);
  const target = planningSemester(timetableSemester, after.currentSemester);
  const moved = step(after) - step(before);
  if (Math.abs(moved) !== 1 || before.year === after.year) return target;
  return target.replace(/^(\d{4})\/\d{2}-/, (_match, year) => {
    const start = Number(year) + moved;
    return `${start}/${String((start + 1) % 100).padStart(2, '0')}-`;
  });
}

export function planningSemester(timetableSemester, currentSemester) {
  if (currentSemester !== '1' && currentSemester !== '2') return timetableSemester;
  return timetableSemester.replace(/^(\d{4}\/\d{2})-[12]$/, `$1-${currentSemester}`);
}
