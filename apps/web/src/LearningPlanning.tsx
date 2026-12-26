import { academicGrades, resultForGrade } from '../../../shared/academic-grades.mjs';

export type AcademicResult = {
  courseId: string;
  result: string;
  grade: string | null;
  semester: string | null;
};

export type TimetableSlot = {
  course: string;
  group?: string;
  day: string;
  start: string;
  end: string;
  semester?: string;
};

export const GRADES_DESC = academicGrades;

export function encodeGradeStatus(record?: Pick<AcademicResult, 'result' | 'grade'> | null): string {
  if (!record) return 'unknown';
  if (record.result === 'in-progress') return 'in-progress';
  if (record.grade && (GRADES_DESC as readonly string[]).includes(record.grade)) return `grade:${record.grade}`;
  if (record.result === 'failed') return 'grade:F';
  return 'unknown';
}

export function decodeGradeStatus(value: string): { result: string; grade: string | null } {
  if (value === 'unknown') return { result: 'unknown', grade: null };
  if (value === 'in-progress') return { result: 'in-progress', grade: null };
  if (value === 'passed') return { result: 'passed', grade: null };
  if (value.startsWith('grade:')) {
    const grade = value.slice(6);
    return { result: resultForGrade(grade), grade };
  }
  return { result: 'unknown', grade: null };
}

type GradeSelectProps = {
  courseId: string;
  record?: AcademicResult;
  invalid?: boolean;
  onChange: (courseId: string, result: ReturnType<typeof decodeGradeStatus>) => void;
};

export function GradeSelect({ courseId, record, invalid, onChange }: GradeSelectProps) {
  return (
    <select
      aria-label={`Grade or status for ${courseId}`}
      aria-invalid={invalid || undefined}
      value={encodeGradeStatus(record)}
      onChange={e => onChange(courseId, decodeGradeStatus(e.target.value))}
    >
      <option value="unknown" disabled hidden>Not recorded</option>
      <option value="in-progress">In progress</option>
      {GRADES_DESC.map(grade => (
        <option key={grade} value={`grade:${grade}`}>
          {grade === 'F' ? 'F (Failed)' : grade}
        </option>
      ))}
    </select>
  );
}

export function RetakeBadge({ category }: { category?: string }) {
  const label = category === 'core' ? 'Core' : category === 'specialisation' ? 'Specialisation' : null;
  return <span className="retake-badge">{label ? `${label} · Retake required` : 'Retake'}</span>;
}

export function durationHours(start: string, end: string): number {
  if (!/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end) || end <= start) return 0;
  const s = Number(start.slice(0, 2)) * 60 + Number(start.slice(3));
  const e = Number(end.slice(0, 2)) * 60 + Number(end.slice(3));
  return Math.max(0, (e - s) / 60);
}

type Planning = {
  timetableConfirmed?: boolean;
  weeks: number;
  otherCredits: number | null;
  blocks: { day: string; start: string; end: string }[];
  estimates: Record<string, number>;
  readyExternal?: string[];
};

export type PlanningState = {
  academicRecords?: AcademicResult[];
  planning?: Planning;
  creditLedger?: {
    inProgress?: number;
    creditWarningThreshold?: number | null;
    earned: number;
    planned: number;
    demoEarned?: number;
    demoPlanned?: number;
    totalPlanned: number | null;
    unconfirmed: number;
    categories: Record<string, { earned: number }>;
  };
  roadmap?: {
    allocations?: { activityId: string; week: number; day: string; start: string; end: string }[];
    status: string;
    reasons: string[];
    hours: number;
    capacity: number;
    milestones: { id: string; order: number; hours: number | null; status: string; workloadBasis: string }[];
  };
};
