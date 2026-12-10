// Letters listed in the supplied USM 2026/27 handbook (IC PDF p33).
export const academicGrades = ['A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'D-', 'F'];
// Conservative conversion for new grade choices. Low-grade passing rules need
// course-specific verification; grade points alone do not establish earned credit.
export function resultForGrade(grade) {
  if (academicGrades.slice(0, 7).includes(grade)) return 'passed';
  return grade === 'F' ? 'failed' : 'unknown';
}
export function gradeChoice(record) {
  if (!record) return 'unknown';
  if (record.grade) return record.result === resultForGrade(record.grade) ? record.grade : 'saved';
  return ['passed', 'failed'].includes(record.result) ? 'saved' : record.result;
}
export function recordForGradeChoice(choice) {
  if (academicGrades.includes(choice)) return {grade: choice, result: resultForGrade(choice)};
  if (['unknown', 'in-progress'].includes(choice)) return {grade: null, result: choice};
  throw new Error('Choose a supported grade.');
}
