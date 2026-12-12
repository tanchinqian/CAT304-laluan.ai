import { academicGrades, gradeChoice, recordForGradeChoice } from '../../../shared/academic-grades.mjs';
import { useEffect, useRef, useState, type ReactNode } from 'react';
type Result={ courseId: string; result: string; grade: string|null; semester: string|null ;};
type Planning={ timetableConfirmed?: boolean; weeks: number; otherCredits: number|null; blocks: { day: string; start: string; end: string ;}[]; estimates: Record<string,number>; readyExternal?: string[] ;};
export type PlanningState={ academicRecords?: Result[]; planning?: Planning; creditLedger?: { earned: number; planned: number; demoEarned?: number; demoPlanned?: number; totalPlanned: number|null; unconfirmed: number; categories: Record<string,{ earned: number ;}> ;}; roadmap?: { allocations?: { activityId: string; week: number; day: string; start: string; end: string ;}[]; status: string; reasons: string[]; hours: number; capacity: number; milestones: { id: string; order: number; hours: number|null; status: string; workloadBasis: string ;}[] ;}; quizAvailable?: string[]; quizAttempts?: { activityId: string; version?: string; answer?: number; correct: boolean; explanation: string; date: string ;}[] ;};
type Course={ id: string; name: string; credits?: number; durationHours?:number|null; prerequisiteText?: string; url?: string ;};
type Props={ children?: (practice: (id: string) => ReactNode) => ReactNode; section: 'records'|'plan'; data: PlanningState; courses: Course[]; completed: string[]; activities: Record<string,string>; busy: boolean; save: (path: string,method: string,body: object) => Promise<unknown>; read: (path: string) => Promise<unknown>;onDirtyChange?:(section:string,dirty:boolean)=>void ;};
export default function LearningPlanning({ section,data,courses,completed,activities,busy,save,read,onDirtyChange,children }: Props) {
  const [records,setRecords]=useState<Result[]>(() => data.academicRecords||[]);
  const [planning,setPlanning]=useState<Planning>(() => data.planning||{ weeks: 14,otherCredits: null,blocks: [],estimates: {},readyExternal: [] });
  const [quiz,setQuiz]=useState<{ version: string; activityId: string; question: string; options: string[]; source?: string ;}|null>(null);
  const [answer,setAnswer]=useState<number>(-1),[error,setError]=useState('');
  const [submitted,setSubmitted]=useState(false),[openingQuiz,setOpeningQuiz]=useState(false);
  const resultRef=useRef<HTMLDivElement>(null),questionRef=useRef<HTMLFieldSetElement>(null);
  const practiceButtons=useRef<Record<string,HTMLButtonElement|null>>({});
  const openingPractice=useRef<string|null>(null);
  const quizSession=useRef(0),focusAfterClose=useRef<string|null>(null);
  const quizResult=submitted && quiz ? [...(data.quizAttempts||[])].reverse().find(attempt=>attempt.activityId===quiz.activityId && attempt.version===quiz.version && attempt.answer===answer) : undefined;
  const material=quiz?.source || courses.find(course=>course.id===quiz?.activityId)?.url;
  const reviewUrl=material?.startsWith('https://') ? material : undefined;
  useEffect(()=>{if(quizResult)resultRef.current?.focus();},[quizResult?.date]);
  useEffect(()=>{if(quiz && !submitted)questionRef.current?.focus();},[quiz,submitted]);
  useEffect(()=>{
    if(!busy && !openingQuiz && focusAfterClose.current){
      practiceButtons.current[focusAfterClose.current]?.focus();focusAfterClose.current=null;
    }
  },[busy,openingQuiz,quiz]);
  const recordsVersion=JSON.stringify(data.academicRecords||[]),planningVersion=JSON.stringify(data.planning||null);
  useEffect(()=>setRecords(data.academicRecords||[]),[recordsVersion]);
  useEffect(()=>setPlanning(data.planning||{weeks:14,otherCredits:null,blocks:[],estimates:{},readyExternal:[]}),[planningVersion]);
  const pendingIds=[...new Set([...(data.roadmap?.milestones.map(m=>m.id)||[]),...Object.keys(activities)])].filter(id=>activities[id]!=='Completed'&&!completed.includes(id));
  const loads=pendingIds.map(id=>{const item=courses.find(c=>c.id===id);const estimate=planning.estimates[id];const hours=estimate??(item?.credits?item.credits*40:item?.durationHours??null);return {id,item,hours,basis:estimate!=null?'student estimate':item?.credits?'total SLT (credits × 40)':item?.durationHours!=null?'provider duration':'duration unknown'};});
  const capacity=planning.blocks.reduce((total,b)=>total+(Number(b.end.slice(0,2))*60+Number(b.end.slice(3))-Number(b.start.slice(0,2))*60-Number(b.start.slice(3)))/60,0)*planning.weeks;
  const draftChanged=JSON.stringify(planning)!==JSON.stringify(data.planning||{weeks:14,otherCredits:null,blocks:[],estimates:{},readyExternal:[]});
  const ledger=data.creditLedger;
  const options=[...new Set(completed)];
  const unconfirmed=options.filter(id=>!records.some(r=>r.courseId===id&&r.result!=='unknown')).length;
  const recordsChanged=JSON.stringify(records)!==recordsVersion;
  const localDirty=section==='records'?recordsChanged:draftChanged;
  useEffect(()=>{onDirtyChange?.(section,localDirty);return()=>onDirtyChange?.(section,false);},[section,localDirty,onDirtyChange]);
  const change=(id: string,patch: Partial<Result>) => setRecords(previous => { const old=previous.find(r => r.courseId===id)||{ courseId: id,result: 'unknown',grade: null,semester: null }; return [...previous.filter(r => r.courseId!==id),{ ...old,...patch }]; });
  function renderResult(id:string){
const record=records.find(r => r.courseId===id); return <fieldset key={id}><legend>{id} · {courses.find(c => c.id===id)?.name}</legend>
            <label>Grade for {id}<select aria-label={`Grade for ${id}`} value={gradeChoice(record)} onChange={e => change(id,recordForGradeChoice(e.target.value))}>
              <option value="unknown">Unknown</option>
              <option value="in-progress">In progress</option>
              {gradeChoice(record)==='saved' && <option value="saved">{record?.grade || 'Grade not recorded'} — saved as {record?.result}</option>}
              {academicGrades.map(grade => <option key={grade} value={grade}>{grade}</option>)}
            </select>
            {record?.grade && record.result==='unknown' && <small>Passing status needs confirmation; no passed credits are added.</small>}
            </label>
            <label>Completion semester for {id}<input placeholder="2026/27-1" value={record?.semester||''} onChange={e => change(id,{ semester: e.target.value||null })} /></label>
          </fieldset>;
  }
  async function openQuiz(id: string) {
    const session=++quizSession.current;
    try {
      openingPractice.current=id;setOpeningQuiz(true);setError('');setAnswer(-1);setSubmitted(false);setQuiz(null);
      const next=await read('/api/quiz/'+encodeURIComponent(id)) as typeof quiz;
      if(session===quizSession.current)setQuiz(next);
    } catch(e) { if(session===quizSession.current)setError((e as Error).message); }
    finally { if(session===quizSession.current)setOpeningQuiz(false); }
  }
  async function checkAnswer() {
    if(!quiz || busy || submitted || answer<0)return;
    const session=quizSession.current;
    try {
      setError('');
      const saved=await save('/api/quiz','POST',{id:quiz.activityId,version:quiz.version,answer});
      if(saved && session===quizSession.current)setSubmitted(true);
    } catch(e) { if(session===quizSession.current)setError((e as Error).message); }
  }
  function closeQuiz() {
    const id=quiz?.activityId;quizSession.current++;
    setQuiz(null);setSubmitted(false);setAnswer(-1);setError('');setOpeningQuiz(false);
    if(id){focusAfterClose.current=id;if(!practiceButtons.current[id]?.disabled){practiceButtons.current[id]?.focus();focusAfterClose.current=null;}}
  }
  function renderPractice(id: string) {
    if (activities[id] !== 'Completed' || !(data.quizAvailable?.includes(id) || data.quizAttempts?.some(attempt=>attempt.activityId===id))) return null;
        const last=[...(data.quizAttempts||[])].reverse().find(attempt=>attempt.activityId===id);
        const name=courses.find(course=>course.id===id)?.name||id;
        return <><div className="knowledge-check" key={id}>
          <div className="practice-course"><strong>{name}</strong><small>{id} · Optional practice</small></div>
          {last&&<span className={`practice-outcome ${last.correct?'is-correct':'is-incorrect'}`}>Latest practice: {last.correct?'Correct':'Review recommended'}</span>}
          {data.quizAvailable?.includes(id)? <button ref={button=>{practiceButtons.current[id]=button;}} className="button button-secondary" disabled={busy||openingQuiz} aria-label={`Quick practice for ${name}`} onClick={() => void openQuiz(id)}>Quick practice</button>:<p>No reviewed practice questions yet.</p>}
        </div>
      {openingQuiz&&openingPractice.current===id&&<p role="status">Opening practice…</p>}
      {quiz?.activityId===id&&<fieldset ref={questionRef} tabIndex={-1} className={`practice-question ${quizResult ? quizResult.correct?'is-correct':'is-incorrect':''}`}>
        <legend>Quick practice · {courses.find(course=>course.id===quiz.activityId)?.name||quiz.activityId}</legend>
        <div className="practice-question-heading">
          <p>{quiz.question}</p>
          <button className="button button-secondary" onClick={closeQuiz}>{quizResult?'Done':'Close'}</button>
        </div>
        <div className="practice-options">{quiz.options.map((option,i) => <label className={`practice-option ${quizResult && answer===i ? quizResult.correct?'is-correct':'is-incorrect':''}`} key={option}><input type="radio" name="practice-answer" checked={answer===i} disabled={busy||submitted} onChange={() => setAnswer(i)} /><span>{option}</span></label>)}</div>
        {quizResult ? <div ref={resultRef} tabIndex={-1} role="status" className={`practice-feedback ${quizResult.correct?'is-correct':'is-incorrect'}`}>
          <h3>{quizResult.correct?'Nice work!':'Let’s review this'}</h3>
          <p><strong>You chose:</strong> {quiz.options[answer]}</p>
          <div className="practice-explanation"><h4>Why?</h4><p>{quizResult.explanation}</p></div>
        </div> : <button className="button button-primary" disabled={busy||answer<0||submitted} onClick={() => void checkAnswer()}>Check answer</button>}
        {quizResult&&<div className="practice-actions">
          {quizResult&&!quizResult.correct&&<button className="button button-primary" disabled={busy||openingQuiz} onClick={()=>void openQuiz(quiz.activityId)}>Try again</button>}
          {quizResult&&reviewUrl&&<a className="button button-secondary" href={reviewUrl} target="_blank" rel="noreferrer" aria-label="Review learning material (opens in a new tab)">Review learning material</a>}
        </div>}
      </fieldset>}

    </>;
  }
  return <><section className="panel learning-planning">
    <div className="panel-heading"><h2>{section==='records'? 'Academic results & credits':'Roadmap & study capacity'}</h2><span className="badge">{section==='records'? 'Self-reported':data.roadmap?.status||'draft'}</span></div>
      {!!(ledger?.demoEarned||ledger?.demoPlanned)&&<p className="panel-note">Synthetic demo credits: {ledger?.demoEarned||0} passed · {ledger?.demoPlanned||0} planned. Excluded from official programme totals.</p>}
    {section==='records'? <>
      <dl className="planning-totals"><div><dt>Saved passed credits</dt><dd>{ledger?.earned||0}</dd></div><div><dt>Saved planned credits</dt><dd>{ledger?.planned||0}</dd></div><div><dt>Unconfirmed results</dt><dd>{unconfirmed}</dd></div></dl>
      <p className="panel-note">Imported programme courses only. These totals are not a graduation audit. Credit totals use saved results and learning choices. Course rows and unconfirmed counts follow your current selection.</p>
      {!!ledger&&<p>{Object.entries(ledger.categories).map(([category,value]) => `${category}: ${value.earned} credits`).join(' · ')}</p>}
      <details><summary>Record passed, failed or ongoing courses</summary>
        {!options.length&&<p>Select completed courses in Academic Profile to enter their grades.</p>}
        <div className="academic-results" aria-label="Results for selected courses">{options.map(renderResult)}</div>
        <button type="button" className="button button-primary" disabled={busy||!options.length} onClick={() => void save('/api/academic-records','PUT',{ records })}>Save academic results</button>
      </details>
    </>:<>
      <dl className="planning-totals"><div><dt>Learning workload</dt><dd>{loads.reduce((sum,row)=>sum+(row.hours||0),0).toFixed(1)} h{loads.some(row=>row.hours==null)?' + unknown':''}</dd></div><div><dt>Study capacity</dt><dd>{Math.max(0,capacity).toFixed(1)} h</dd></div><div><dt>Total planned credits</dt><dd>{ledger?.totalPlanned??'Incomplete'}</dd></div></dl>
      <details><summary>Set study availability and workload</summary>
        <div className="planning-fields"><label>Planning weeks<input type="number" min="1" max="52" value={planning.weeks} onChange={e => setPlanning({ ...planning,weeks: Number(e.target.value) })} /></label><label>Other registered credits<input type="number" min="0" max="100" placeholder="Unknown" value={planning.otherCredits??''} onChange={e => setPlanning({ ...planning,otherCredits: e.target.value===''? null:Number(e.target.value) })} /></label></div>
        <label className="check-row"><input type="checkbox" checked={planning.timetableConfirmed||false} onChange={e => setPlanning({ ...planning,timetableConfirmed: e.target.checked })} />My saved timetable includes all current commitments.</label><p>Enter available study time outside your saved classes. University workload uses total SLT, not contact hours.</p>
        {planning.blocks.map((b,i) => <div className="planning-fields" key={i}><label>Day {i+1}<select value={b.day} onChange={e => setPlanning({ ...planning,blocks: planning.blocks.map((x,j) => j===i? { ...x,day: e.target.value }:x) })}>{['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].map(d => <option key={d}>{d}</option>)}</select></label>{(['start','end'] as const).map(field => <label key={field}>{field} {i+1}<input type="time" value={b[field]} onChange={e => setPlanning({ ...planning,blocks: planning.blocks.map((x,j) => j===i? { ...x,[field]: e.target.value }:x) })} /></label>)}<button type="button" className="button button-quiet" onClick={() => setPlanning({ ...planning,blocks: planning.blocks.filter((_,j) => i!==j) })}>Remove block {i+1}</button></div>)}
        <button type="button" className="button button-secondary" onClick={() => setPlanning({ ...planning,blocks: [...planning.blocks,{ day: 'Monday',start: '19:00',end: '20:00' }] })}>Add study block</button>
        {draftChanged&&<p role="status" className="panel-note">Unsaved availability — totals preview your edits. Save to update the roadmap checks.</p>}
        <div className="workload-estimates">{loads.map(({id,item,hours,basis})=><div key={id} className="planning-fields"><label>Estimated total hours for {id}<input aria-label={`Estimated total hours for ${id}`} type="number" min="0.1" max="2000" step="0.1" placeholder={hours==null?'Enter estimated learning hours':String(hours)} value={planning.estimates[id]??''} onChange={e=>{const estimates={...planning.estimates};if(e.target.value)estimates[id]=Number(e.target.value);else delete estimates[id];setPlanning({...planning,estimates});}}/><small>{hours==null?'Duration not published':`${hours} h · ${basis}`}. Your estimate overrides this value.</small></label>{item?.prerequisiteText&&<label className="check-row"><input type="checkbox" checked={planning.readyExternal?.includes(id)||false} onChange={e=>setPlanning({...planning,readyExternal:e.target.checked?[...(planning.readyExternal||[]),id]:(planning.readyExternal||[]).filter(x=>x!==id)})}/>I meet the prerequisites: {item.prerequisiteText}</label>}</div>)}</div>
        <button type="button" className="button button-primary" disabled={busy} onClick={() => void save('/api/planning','PUT',{ planning })}>Save study availability</button>
      </details>
      {!!data.roadmap?.reasons.length&&<details><summary>What needs checking ({data.roadmap.reasons.length})</summary><ul>{data.roadmap.reasons.map(r => <li key={r}>{r}</li>)}</ul></details>}
      {draftChanged&&<p className="panel-note">Roadmap checks use saved availability.</p>}

      {!!data.roadmap?.allocations?.length&&<details><summary>Scheduled study blocks</summary><ul>{data.roadmap.allocations.map((block,i) => <li key={i}>Week {block.week} · {block.day} {block.start}–{block.end} · {block.activityId}</li>)}</ul></details>}
      {!children&&Object.keys(activities).map(id=><div key={id}>{renderPractice(id)}</div>)}
      {error&&<p role="alert">{error}</p>}
    </>}
  </section>{section==='plan'&&children?.(renderPractice)}</>;
}
