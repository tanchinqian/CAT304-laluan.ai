import { academicGrades, resultForGrade } from '../../../shared/academic-grades.mjs';
import { useEffect, useRef, useState } from 'react';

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

export function durationHours(start: string, end: string): number {
  if (!/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end) || end <= start) return 0;
  const s = Number(start.slice(0, 2)) * 60 + Number(start.slice(3));
  const e = Number(end.slice(0, 2)) * 60 + Number(end.slice(3));
  return Math.max(0, (e - s) / 60);
}

export function slotsOverlap(
  a: { day: string; start: string; end: string },
  b: { day: string; start: string; end: string },
): boolean {
  return Boolean(a.day && b.day && a.day === b.day && a.start < b.end && b.start < a.end);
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
  quizAvailable?: string[];
  quizAttempts?: { activityId: string; version?: string; answer?: number; correct: boolean; explanation: string; date: string }[];
};

type Course = {
  id: string;
  name: string;
  credits?: number;
  durationHours?: number | null;
  prerequisiteText?: string;
  url?: string;
};

type Props = {
  data: PlanningState;
  courses: Course[];
  activities: Record<string, string>;
  busy: boolean;
  save: (path: string, method: string, body: object) => Promise<unknown>;
};

type CompletedActivitiesProps = Pick<Props, 'data' | 'courses' | 'activities' | 'busy' | 'save'> & {
  activityCompletedAt: Record<string, string>;
  read: (path: string) => Promise<unknown>;
};

export function CompletedActivities({ data, courses, activityCompletedAt, activities, busy, save, read }: CompletedActivitiesProps) {
  const [quiz, setQuiz] = useState<{ version: string; activityId: string; question: string; options: string[]; source?: string } | null>(null);
  const [answer, setAnswer] = useState<number>(-1);
  const [submitted,setSubmitted]=useState(false),[openingQuiz,setOpeningQuiz]=useState(false);
  const resultRef=useRef<HTMLDivElement>(null),questionRef=useRef<HTMLFieldSetElement>(null);
  const [retryHeight, setRetryHeight] = useState<number>();
  const practiceButtons=useRef<Record<string,HTMLButtonElement|null>>({});
  const practiceSession=useRef(0), openingId=useRef<string|null>(null), focusOnClose=useRef<string|null>(null);
  const quizResult=submitted && quiz ? [...(data.quizAttempts||[])].reverse().find(attempt=>attempt.activityId===quiz.activityId && attempt.version===quiz.version && attempt.answer===answer) : undefined;
  const material=quiz?.source || courses.find(course=>course.id===quiz?.activityId)?.url;
  const reviewUrl=material?.startsWith('https://') ? material : undefined;
  useEffect(()=>{if(quizResult)resultRef.current?.focus();},[quizResult?.date]);
  useEffect(()=>{if(quiz && !submitted)questionRef.current?.focus({ preventScroll: true });},[quiz,submitted]);
  useEffect(()=>{
    if(!busy && !openingQuiz && focusOnClose.current){
      practiceButtons.current[focusOnClose.current]?.focus({preventScroll:true});
      focusOnClose.current=null;
    }
  },[busy,openingQuiz,quiz]);
  const [error, setError] = useState('');
  async function openQuiz(id: string, retry = false) {
    const session=++practiceSession.current;
    openingId.current=id;
    try {
      setOpeningQuiz(true);
      setError('');
      if (!retry) {
        setRetryHeight(undefined);
        setQuiz(null);
      }
      const nextQuiz = await read('/api/quiz/' + encodeURIComponent(id)) as typeof quiz;
      if(session!==practiceSession.current)return;
      if (retry) setRetryHeight(questionRef.current?.offsetHeight);
      setAnswer(-1);
      setSubmitted(false);
      setQuiz(nextQuiz);
    } catch(e) { if(session===practiceSession.current)setError((e as Error).message); }
    finally { if(session===practiceSession.current)setOpeningQuiz(false); }
  }
  async function checkAnswer() {
    if(!quiz || busy || submitted || answer<0)return;
    const session=practiceSession.current;
    try {
      setError('');
      const saved=await save('/api/quiz','POST',{id:quiz.activityId,version:quiz.version,answer});
      if(saved && session===practiceSession.current)setSubmitted(true);
    } catch(e) { if(session===practiceSession.current)setError((e as Error).message); }
  }
  function closeQuiz() {
    const id = quiz?.activityId || openingId.current;
    practiceSession.current++;
    setOpeningQuiz(false);
    setQuiz(null);
    setSubmitted(false);
    setAnswer(-1);
    setRetryHeight(undefined);
    setError('');
    if(id){
      focusOnClose.current=id;
      if(!busy && !practiceButtons.current[id]?.disabled){
        practiceButtons.current[id]?.focus({preventScroll:true});
        focusOnClose.current=null;
      }
    }
  }
  const completedIds = Object.keys(activities).filter(
    id => activities[id] === 'Completed' && activityCompletedAt[id],
  );
  return (
    <section className="panel learning-planning" aria-labelledby="completed-activities-heading">
      <div className="panel-heading"><h2 id="completed-activities-heading">Completed activities</h2></div>
      {!completedIds.length && <p className="panel-note">Completed learning will appear here. Quick practice is available for activities with reviewed questions.</p>}
      {completedIds.map(id => {
        const last=[...(data.quizAttempts||[])].reverse().find(attempt=>attempt.activityId===id);
        const name=courses.find(course=>course.id===id)?.name||id;
        return <div className="knowledge-check" key={id}>
          <div className="practice-course"><strong>{name}</strong><small>{id} · Completed</small></div>
          {last&&<span className={`practice-outcome ${last.correct?'is-correct':'is-incorrect'}`}>Latest practice: {last.correct?'Correct':'Review recommended'}</span>}
          {activities[id] === 'Completed' && data.quizAvailable?.includes(id)? <button ref={button=>{practiceButtons.current[id]=button;}} className="button button-secondary" disabled={busy||openingQuiz} aria-label={`Quick practice for ${name}`} onClick={() => void openQuiz(id)}>Quick practice</button>:<p>No reviewed practice questions yet.</p>}
        </div>;
      })}
      {openingQuiz&&!quiz&&<div className="state-banner state-banner--loading" role="status"><span>Opening practice…</span> <button type="button" className="button button-secondary" onClick={closeQuiz}>Cancel</button></div>}
      {quiz&&<fieldset ref={questionRef} tabIndex={-1} style={{ minHeight: retryHeight }} className={`practice-question ${quizResult ? quizResult.correct?'is-correct':'is-incorrect':''}`}>
        <legend>Quick practice · {courses.find(course=>course.id===quiz.activityId)?.name||quiz.activityId}</legend>
        <p>{quiz.question}</p>
        <div className="practice-options">{quiz.options.map((option,i) => <label className={`practice-option ${quizResult && answer===i ? quizResult.correct?'is-correct':'is-incorrect':''}`} key={option}><input type="radio" name="practice-answer" checked={answer===i} disabled={busy||submitted} onChange={() => setAnswer(i)} /><span>{option}</span></label>)}</div>
        {quizResult ? <div ref={resultRef} tabIndex={-1} role="status" className={`practice-feedback ${quizResult.correct?'is-correct':'is-incorrect'}`}>
          <h3>{quizResult.correct?'Correct answer':'Review recommended'}</h3>
          <p><strong>You chose:</strong> {quiz.options[answer]}</p>
          <div className="practice-explanation"><h4>Why?</h4><p>{quizResult.explanation}</p></div>
        </div> : <button className="button button-primary" disabled={busy||answer<0||submitted} onClick={() => void checkAnswer()}>Check answer</button>}
        <div className="practice-actions">
          {quizResult&&!quizResult.correct&&<button className="button button-primary" disabled={busy||openingQuiz} onClick={()=>void openQuiz(quiz.activityId, true)}>Try again</button>}
          {quizResult&&reviewUrl&&<a className="button button-secondary" href={reviewUrl} target="_blank" rel="noreferrer" aria-label="Review learning material (opens in a new tab)">Review learning material</a>}
          <button type="button" className="button button-secondary" onClick={closeQuiz}>
            {quizResult ? "Done" : "Close"}
          </button>
        </div>
      </fieldset>}

          {error && <p className="state-banner state-banner--error" role="alert">{error}</p>}
    </section>
  );
}
