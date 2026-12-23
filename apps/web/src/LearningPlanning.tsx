import assumptions from '../../../data/usm/2026-27/planning-assumptions.json';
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
    const referenceHours = item?.credits ? item.credits * 40 : item?.durationHours ?? null;
    return {
      id,
      name: item?.name ?? id,
      hours: planning.estimates[id] ?? referenceHours,
      referenceHours,
      source: item?.credits ? 'course workload' : 'provider duration',
    };
  });
  const withPublishedHours = loads.filter(row => row.referenceHours != null);
  const withoutPublishedHours = loads.filter(row => row.referenceHours == null);
  const hoursToEstimate = loads.filter(row => row.hours == null).length;
  const knownWorkload = loads.reduce((sum, row) => sum + (row.hours ?? 0), 0);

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
  const plannedCredits = ledger ? ledger.planned + (planning.otherCredits ?? 0) : null;
  const limit = ledger?.creditWarningThreshold ?? assumptions.creditWarningThreshold;
  const excess = limit && plannedCredits != null ? plannedCredits - limit : 0;

  function estimateRows(rows: typeof loads) {
    return rows.map(row => (
      <label key={row.id} className="workload-row">
        <span className="workload-course">
          <strong>{row.name}</strong>
          <small>{row.referenceHours == null ? 'No published duration' : `${row.referenceHours} h · ${row.source}`}</small>
        </span>
        <span className="workload-input">
          <input
            aria-label={`Estimated total hours for ${row.name}`}
            type="number"
            min="0.1"
            max="2000"
            step="0.1"
            placeholder={row.referenceHours == null ? 'Estimate' : String(row.referenceHours)}
            value={planning.estimates[row.id] ?? ''}
            onChange={(e) => {
              const estimates = { ...planning.estimates };
              if (e.target.value) estimates[row.id] = Number(e.target.value);
              else delete estimates[row.id];
              setPlanning({ ...planning, estimates });
            }}
          />
          <span aria-hidden="true">h</span>
        </span>
      </label>
    ));
  }

  useEffect(() => {
    onDirtyChange?.(section, draftChanged);
    return () => onDirtyChange?.(section, false);
  }, [section, draftChanged, onDirtyChange]);

  return (
    <section className="panel learning-planning" aria-labelledby="study-capacity-title">
      <div className="panel-heading">
        <h2 id="study-capacity-title">Roadmap &amp; study capacity</h2>
        <span className="badge">{data.roadmap?.status || 'draft'}</span>
      </div>
      <>
          <dl className="planning-totals planning-totals-4">
            <div>
              <dt>Weekly study hours</dt>
              <dd>{weeklyHours.toFixed(1)} h / wk</dd>
            </div>
            <div>
              <dt>Available over {planning.weeks} weeks</dt>
              <dd>{Math.max(0, capacity).toFixed(1)} h</dd>
            </div>
            <div>
              <dt>Known workload</dt>
              <dd>{loads.length && loads.length === hoursToEstimate ? 'Pending estimates' : `${knownWorkload.toFixed(1)} h`}</dd>
              {hoursToEstimate > 0 && <small>{hoursToEstimate} {hoursToEstimate === 1 ? 'activity needs' : 'activities need'} an estimate</small>}
            </div>
            <div>
              <dt>Total planned credits</dt>
              <dd>
                {planning.otherCredits == null ? (plannedCredits ? `At least ${plannedCredits}` : 'Not set') : plannedCredits}
                {ledger && <small>{ledger.inProgress ?? 0} in progress · {ledger.planned - (ledger.inProgress ?? 0)} additional planned · {planning.otherCredits ?? 'Unknown'} other</small>}
                <span role="status">
                  {excess > 0 && (
                    <small className="credit-warning">
                      Your planned workload exceeds Laluan.ai’s suggested semester limit of {limit} credits by {excess} {excess === 1 ? 'credit' : 'credits'}.
                    </small>
                  )}
                </span>
              </dd>
            </div>
          </dl>
          <div className="study-capacity-layout">
            <section className="study-capacity-card" aria-labelledby="study-availability-heading">
              <div className="study-capacity-heading">
                <h3 id="study-availability-heading">Study availability</h3>
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => setPlanning({
                    ...planning,
                    blocks: [...planning.blocks, { day: 'Monday', start: '19:00', end: '20:00' }],
                  })}
                >
                  Add study block
                </button>
              </div>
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
              <span>My timetable includes all current commitments <small>({activeClasses.length}{' '}
              {activeClasses.length === 1 ? 'class' : 'classes'} saved)</small></span>
            </label>
            {!planning.blocks.length && <p className="study-capacity-empty">Add a weekly study block to work out how much time you have.</p>}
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
                        aria-label={`Remove study block ${i + 1}`}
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
            </section>
            <section className="study-capacity-card" aria-labelledby="study-workload-heading">
              <div className="study-capacity-heading">
                <h3 id="study-workload-heading">Course hours</h3>
              </div>
              {withoutPublishedHours.length > 0 && (
                <div className="workload-list">{estimateRows(withoutPublishedHours)}</div>
              )}
              {withPublishedHours.length > 0 && (
                <details className="workload-defaults">
                  <summary>Adjust default hours ({withPublishedHours.length})</summary>
                  <div className="workload-list">{estimateRows(withPublishedHours)}</div>
                </details>
              )}
              {!loads.length && <p className="study-capacity-empty">Course hours will appear here when you add activities to your plan.</p>}
            </section>
          </div>
          <div className="study-capacity-footer">
              <span role="status" className="muted">{draftChanged ? 'Unsaved changes' : ''}</span>
              <button
                type="button"
                className="button button-primary"
                disabled={busy || hasBlockConflicts}
                onClick={() => void save('/api/planning', 'PUT', { planning })}
              >
                Save study settings
              </button>
          </div>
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
