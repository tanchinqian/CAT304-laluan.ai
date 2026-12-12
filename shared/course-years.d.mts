export type HandbookCourse = {synthetic?: boolean;planningEvidence?: {programmeId: string; suggestedSemesters: {year: number}[]}[]};
export function handbookYears(course: HandbookCourse | undefined, programme: string): number[];
export function completionYearIssue(course: HandbookCourse | undefined, programme: string, currentYear: string, completionYear?: string): string | null;

export function courseYearGuidance(course: HandbookCourse | undefined, programme: string): string;
