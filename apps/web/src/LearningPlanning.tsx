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
  section?: 'plan';
  data: PlanningState;
  courses: Course[];
  completed: string[];
  activities: Record<string, string>;
  timetable?: TimetableSlot[];
  semester?: string;
  busy: boolean;
  save: (path: string, method: string, body: object) => Promise<unknown>;
  onDirtyChange?: (section: string, dirty: boolean) => void;
};

export default function LearningPlanning({
  section = 'plan',
  data,
  courses,
  completed,
  activities,
  timetable = [],
  semester,
  busy,
  save,
  onDirtyChange,
}: Props) {
  const [planning, setPlanning] = useState<Planning>(
    () => data.planning || { weeks: 14, otherCredits: null, blocks: [], estimates: {}, readyExternal: [] },
  );
  const planningVersion = JSON.stringify(data.planning || null);

  useEffect(
    () => setPlanning(data.planning || { weeks: 14, otherCredits: null, blocks: [], estimates: {}, readyExternal: [] }),
    [planningVersion],
  );

  const pendingIds = [
    ...new Set([...(data.roadmap?.milestones.map((m) => m.id) || []), ...Object.keys(activities)]),
  ].filter((id) => activities[id] !== 'Completed' && !completed.includes(id));

  const loads = pendingIds.map((id) => {
    const item = courses.find((c) => c.id === id);
    const estimate = planning.estimates[id];
    const hours = estimate ?? (item?.credits ? item.credits * 40 : item?.durationHours ?? null);
    return {
      id,
      item,
      hours,
      basis:
        estimate != null
          ? 'student estimate'
          : item?.credits
            ? 'total SLT (credits × 40)'
            : item?.durationHours != null
              ? 'provider duration'
              : 'duration unknown',
    };
  });

  const weeklyHours = planning.blocks.reduce((total, b) => total + durationHours(b.start, b.end), 0);
  const capacity = weeklyHours * planning.weeks;
  const activeClasses = timetable.filter((t) => !semester || !t.semester || t.semester === semester);
  const blockClashes = planning.blocks.map((b, i) => {
    const classHits = activeClasses.filter((t) => slotsOverlap(b, t));
    const blockHits = planning.blocks.filter((other, j) => j !== i && slotsOverlap(b, other));
    return { classHits, blockHits, invalidTime: !b.start || !b.end || b.end <= b.start };
  });
  const hasBlockConflicts = blockClashes.some(
    (c) => c.classHits.length > 0 || c.blockHits.length > 0 || c.invalidTime,
  );

  const draftChanged =
    JSON.stringify(planning) !==
    JSON.stringify(data.planning || { weeks: 14, otherCredits: null, blocks: [], estimates: {}, readyExternal: [] });
  const ledger = data.creditLedger;

  useEffect(() => {
    onDirtyChange?.(section, draftChanged);
    return () => onDirtyChange?.(section, false);
  }, [section, draftChanged, onDirtyChange]);

  return (
    <section className="panel learning-planning">
      <div className="panel-heading">
        <h2>Roadmap &amp; study capacity</h2>
        <span className="badge">{data.roadmap?.status || 'draft'}</span>
      </div>
      <>
          <dl className="planning-totals planning-totals-4">
            <div>
              <dt>Weekly study hours</dt>
              <dd>{weeklyHours.toFixed(1)} h / wk</dd>
            </div>
            <div>
              <dt>Study capacity ({planning.weeks} wks)</dt>
              <dd>{Math.max(0, capacity).toFixed(1)} h</dd>
            </div>
            <div>
              <dt>Learning workload</dt>
              <dd>
                {loads.reduce((sum, row) => sum + (row.hours || 0), 0).toFixed(1)} h
                {loads.some((row) => row.hours == null) ? ' + unknown' : ''}
              </dd>
            </div>
            <div>
              <dt>Total planned credits</dt>
              <dd>{ledger?.totalPlanned ?? 'Incomplete'}</dd>
            </div>
          </dl>
          <details open={draftChanged || hasBlockConflicts || !planning.blocks.length}>
            <summary>
              Set study availability and workload ({weeklyHours.toFixed(1)} h / wk across {planning.blocks.length}{' '}
              {planning.blocks.length === 1 ? 'block' : 'blocks'})
            </summary>
            <div className="planning-fields">
              <label>
                Planning weeks
                <input
                  type="number"
                  min="1"
                  max="52"
                  value={planning.weeks}
                  onChange={(e) => setPlanning({ ...planning, weeks: Number(e.target.value) })}
                />
              </label>
              <label>
                Other registered credits
                <input
                  type="number"
                  min="0"
                  max="100"
                  placeholder="Unknown"
                  value={planning.otherCredits ?? ''}
                  onChange={(e) =>
                    setPlanning({ ...planning, otherCredits: e.target.value === '' ? null : Number(e.target.value) })
                  }
                />
              </label>
            </div>
            <label className="check-row">
              <input
                type="checkbox"
                checked={planning.timetableConfirmed || false}
                onChange={(e) => setPlanning({ ...planning, timetableConfirmed: e.target.checked })}
              />
              My saved timetable includes all current commitments ({activeClasses.length}{' '}
              {activeClasses.length === 1 ? 'class' : 'classes'} synced).
            </label>
            <p className="panel-note">
              Enter available study time outside your saved classes. Study blocks are checked live against your shared
              semester timetable to prevent clashes with university classes and external courses.
            </p>
            {planning.blocks.map((b, i) => {
              const hrs = durationHours(b.start, b.end);
              const clash = blockClashes[i];
              return (
                <div className={`study-block-row${clash.classHits.length || clash.blockHits.length || clash.invalidTime ? ' has-clash' : ''}`} key={i}>
                  <div className="planning-fields">
                    <label>
                      Day {i + 1}
                      <select
                        value={b.day}
                        onChange={(e) =>
                          setPlanning({
                            ...planning,
                            blocks: planning.blocks.map((x, j) => (j === i ? { ...x, day: e.target.value } : x)),
                          })
                        }
                      >
                        {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((d) => (
                          <option key={d}>{d}</option>
                        ))}
                      </select>
                    </label>
                    {(['start', 'end'] as const).map((field) => (
                      <label key={field}>
                        {field === 'start' ? `Start ${i + 1}` : `End ${i + 1}`}
                        <input
                          type="time"
                          aria-invalid={clash.invalidTime || clash.classHits.length > 0 || clash.blockHits.length > 0}
                          value={b[field]}
                          onChange={(e) =>
                            setPlanning({
                              ...planning,
                              blocks: planning.blocks.map((x, j) => (j === i ? { ...x, [field]: e.target.value } : x)),
                            })
                          }
                        />
                      </label>
                    ))}
                    <div className="study-block-meta">
                      <span className="code-chip">{hrs.toFixed(1)} h / wk</span>
                      <button
                        type="button"
                        className="button button-quiet"
                        onClick={() =>
                          setPlanning({ ...planning, blocks: planning.blocks.filter((_, j) => i !== j) })
                        }
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  {clash.invalidTime && (
                    <p className="field-error" role="alert">
                      End time must be later than start time.
                    </p>
                  )}
                  {clash.classHits.length > 0 && (
                    <p className="field-error" role="alert">
                      Clashes with saved timetable:{' '}
                      {clash.classHits.map((t) => `${t.course} (${t.start}–${t.end})`).join(', ')}.
                    </p>
                  )}
                  {clash.blockHits.length > 0 && (
                    <p className="field-error" role="alert">
                      Overlaps another study block on {b.day}.
                    </p>
                  )}
                </div>
              );
            })}
            <div className="actions">
              <button
                type="button"
                className="button button-secondary"
                onClick={() =>
                  setPlanning({
                    ...planning,
                    blocks: [...planning.blocks, { day: 'Monday', start: '19:00', end: '20:00' }],
                  })
                }
              >
                Add study block
              </button>
              <button
                type="button"
                className="button button-primary"
                disabled={busy || hasBlockConflicts}
                onClick={() => void save('/api/planning', 'PUT', { planning })}
              >
                Save study availability
              </button>
            </div>
            {draftChanged && (
              <p role="status" className="panel-note">
                Unsaved availability — totals preview your edits ({weeklyHours.toFixed(1)} h / wk × {planning.weeks} wks
                = {capacity.toFixed(1)} h). Save to update the roadmap checks.
              </p>
            )}
            {loads.map(({ id, item, hours, basis }) => (
              <div key={id} className="planning-fields">
                <label>
                  Estimated total hours for {id}
                  <input
                    aria-label={`Estimated total hours for ${id}`}
                    type="number"
                    min="0.1"
                    max="2000"
                    step="0.1"
                    placeholder={hours == null ? 'Enter estimated learning hours' : String(hours)}
                    value={planning.estimates[id] ?? ''}
                    onChange={(e) => {
                      const estimates = { ...planning.estimates };
                      if (e.target.value) estimates[id] = Number(e.target.value);
                      else delete estimates[id];
                      setPlanning({ ...planning, estimates });
                    }}
                  />
                  <small>
                    {hours == null ? 'Duration not published' : `${hours} h · ${basis}`}. Your estimate overrides this
                    value.
                  </small>
                </label>
                {item?.prerequisiteText && (
                  <label className="check-row">
                    <input
                      type="checkbox"
                      checked={planning.readyExternal?.includes(id) || false}
                      onChange={(e) =>
                        setPlanning({
                          ...planning,
                          readyExternal: e.target.checked
                            ? [...(planning.readyExternal || []), id]
                            : (planning.readyExternal || []).filter((x) => x !== id),
                        })
                      }
                    />
                    I meet the prerequisites: {item.prerequisiteText}
                  </label>
                )}
              </div>
            ))}
          </details>
          {!!data.roadmap?.allocations?.length && (
            <details>
              <summary>Scheduled study blocks</summary>
              <ul>
                {data.roadmap.allocations.map((block, i) => (
                  <li key={i}>
                    Week {block.week} · {block.day} {block.start}–{block.end} · {block.activityId}
                  </li>
                ))}
              </ul>
            </details>
          )}
      </>
    </section>
  );
}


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
      if (retry) setRetryHeight(questionRef.current?.getBoundingClientRect().height);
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
      {openingQuiz&&!quiz&&<p role="status">Opening practice… <button className="button button-secondary" onClick={closeQuiz}>Cancel</button></p>}
      {quiz&&<fieldset ref={questionRef} tabIndex={-1} style={{ minHeight: retryHeight }} className={`practice-question ${quizResult ? quizResult.correct?'is-correct':'is-incorrect':''}`}>
        <legend>Quick practice · {courses.find(course=>course.id===quiz.activityId)?.name||quiz.activityId}</legend>
        <p>{quiz.question}</p>
        <div className="practice-options">{quiz.options.map((option,i) => <label className={`practice-option ${quizResult && answer===i ? quizResult.correct?'is-correct':'is-incorrect':''}`} key={option}><input type="radio" name="practice-answer" checked={answer===i} disabled={busy||submitted} onChange={() => setAnswer(i)} /><span>{option}</span></label>)}</div>
        {quizResult ? <div ref={resultRef} tabIndex={-1} role="status" className={`practice-feedback ${quizResult.correct?'is-correct':'is-incorrect'}`}>
          <h3>{quizResult.correct?'Nice work!':'Let’s review this'}</h3>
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

          {error && <p role="alert">{error}</p>}
    </section>
  );
}
