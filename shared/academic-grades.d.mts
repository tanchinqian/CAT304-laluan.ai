export const academicGrades: string[];
export function resultForGrade(grade: string): string;
export function gradeChoice(record?: {grade: string|null; result: string}): string;
export function recordForGradeChoice(choice: string): {grade: string|null; result: string};
