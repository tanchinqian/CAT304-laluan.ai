import { useState } from 'react';
type Result={ courseId: string; result: string; grade: string|null; semester: string|null ;};
type Planning={ timetableConfirmed?: boolean; weeks: number; otherCredits: number|null; blocks: { day: string; start: string; end: string ;}[]; estimates: Record<string,number>; readyExternal?: string[] ;};
export type PlanningState={ academicRecords?: Result[]; planning?: Planning; creditLedger?: { earned: number; planned: number; totalPlanned: number|null; unconfirmed: number; categories: Record<string,{ earned: number ;}> ;}; roadmap?: { allocations?: { activityId: string; week: number; day: string; start: string; end: string ;}[]; status: string; reasons: string[]; hours: number; capacity: number; milestones: { id: string; order: number; hours: number|null; status: string; workloadBasis: string ;}[] ;}; quizAvailable?: string[]; quizAttempts?: { activityId: string; correct: boolean; explanation: string; date: string ;}[] ;};
type Course={ id: string; name: string; credits?: number; prerequisiteText?: string ;};
type Props={ section: 'records'|'plan'; data: PlanningState; courses: Course[]; completed: string[]; activities: Record<string,string>; busy: boolean; save: (path: string,method: string,body: object) => Promise<unknown>; read: (path: string) => Promise<unknown> ;};
export default function LearningPlanning({ section,data,courses,completed,activities,busy,save,read }: Props) {
  const [records,setRecords]=useState<Result[]>(() => data.academicRecords||[]);
  const [planning,setPlanning]=useState<Planning>(() => data.planning||{ weeks: 14,otherCredits: null,blocks: [],estimates: {},readyExternal: [] });
  const [quiz,setQuiz]=useState<{ version: string; activityId: string; question: string; options: string[] ;}|null>(null);
  const [answer,setAnswer]=useState<number>(-1),[error,setError]=useState('');
  const ledger=data.creditLedger;
  const options=[...new Set([...completed,...records.map(r => r.courseId),...Object.keys(activities).filter(id => courses.some(c => c.id===id&&c.credits))])];
  const change=(id: string,patch: Partial<Result>) => setRecords(previous => { const old=previous.find(r => r.courseId===id)||{ courseId: id,result: 'unknown',grade: null,semester: null }; return [...previous.filter(r => r.courseId!==id),{ ...old,...patch }]; });
  async function openQuiz(id: string) { try { setError(''); setAnswer(-1); setQuiz(await read('/api/quiz/'+encodeURIComponent(id)) as typeof quiz); } catch(e) { setError((e as Error).message); } }
  return <section className="panel learning-planning">
    <div className="panel-heading"><h2>{section==='records'? 'Academic results & credits':'Roadmap & study capacity'}</h2><span className="badge">{section==='records'? 'Self-reported':data.roadmap?.status||'draft'}</span></div>
    {section==='records'? <>
      <dl className="planning-totals"><div><dt>Passed credits</dt><dd>{ledger?.earned||0}</dd></div><div><dt>Planned credits</dt><dd>{ledger?.planned||0}</dd></div><div><dt>Unconfirmed results</dt><dd>{ledger?.unconfirmed||0}</dd></div></dl>
      <p className="panel-note">Imported programme courses only. These totals are not a graduation audit. A completion checkbox does not award credits.</p>
      {!!ledger&&<p>{Object.entries(ledger.categories).map(([category,value]) => `${category}: ${value.earned} credits`).join(' · ')}</p>}
      <details><summary>Record passed, failed or ongoing courses</summary>
        {!options.length&&<p>Save your academic profile or select learning activities first.</p>}
        <div className="academic-results">{options.map(id => {
const record=records.find(r => r.courseId===id); return <fieldset key={id}><legend>{id} · {courses.find(c => c.id===id)?.name}</legend>
            <label>Result for {id}<select aria-label={`Result for ${id}`} value={record?.result||'unknown'} onChange={e => change(id,{ result: e.target.value })}>{['unknown','passed','failed','in-progress'].map(x => <option key={x}>{x}</option>)}</select></label>
            <label>Grade for {id}<select aria-label={`Grade for ${id}`} value={record?.grade||''} onChange={e => change(id,{ grade: e.target.value||null })}><option value="">Unknown</option>{['A','A-','B+','B','B-','C+','C','C-','D+','D','F'].map(x => <option key={x}>{x}</option>)}</select></label>
            <label>Completion semester for {id}<input placeholder="2026/27-1" value={record?.semester||''} onChange={e => change(id,{ semester: e.target.value||null })} /></label>
          </fieldset>;
})}</div>
        <button type="button" className="button button-primary" disabled={busy||!options.length} onClick={() => void save('/api/academic-records','PUT',{ records })}>Save academic results</button>
      </details>
    </>:<>
      <dl className="planning-totals"><div><dt>Learning workload</dt><dd>{data.roadmap?.hours.toFixed(1)||0} h</dd></div><div><dt>Study capacity</dt><dd>{data.roadmap?.capacity.toFixed(1)||0} h</dd></div><div><dt>Total planned credits</dt><dd>{ledger?.totalPlanned??'Incomplete'}</dd></div></dl>
      <details><summary>Set study availability and workload</summary>
        <div className="planning-fields"><label>Planning weeks<input type="number" min="1" max="52" value={planning.weeks} onChange={e => setPlanning({ ...planning,weeks: Number(e.target.value) })} /></label><label>Other registered credits<input type="number" min="0" max="100" placeholder="Unknown" value={planning.otherCredits??''} onChange={e => setPlanning({ ...planning,otherCredits: e.target.value===''? null:Number(e.target.value) })} /></label></div>
        <label className="check-row"><input type="checkbox" checked={planning.timetableConfirmed||false} onChange={e => setPlanning({ ...planning,timetableConfirmed: e.target.checked })} />My saved timetable includes all current commitments.</label><p>Enter available study time outside your saved classes. University workload uses total SLT, not contact hours.</p>
        {planning.blocks.map((b,i) => <div className="planning-fields" key={i}><label>Day {i+1}<select value={b.day} onChange={e => setPlanning({ ...planning,blocks: planning.blocks.map((x,j) => j===i? { ...x,day: e.target.value }:x) })}>{['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].map(d => <option key={d}>{d}</option>)}</select></label>{(['start','end'] as const).map(field => <label key={field}>{field} {i+1}<input type="time" value={b[field]} onChange={e => setPlanning({ ...planning,blocks: planning.blocks.map((x,j) => j===i? { ...x,[field]: e.target.value }:x) })} /></label>)}<button type="button" className="button button-quiet" onClick={() => setPlanning({ ...planning,blocks: planning.blocks.filter((_,j) => i!==j) })}>Remove block {i+1}</button></div>)}
        <button type="button" className="button button-secondary" onClick={() => setPlanning({ ...planning,blocks: [...planning.blocks,{ day: 'Monday',start: '19:00',end: '20:00' }] })}>Add study block</button>
        {Object.keys(activities).filter(id => activities[id]!=='Completed').map(id => <div key={id} className="planning-fields"><label>Estimated total hours for {id}<input type="number" min="0.1" max="2000" step="0.1" placeholder="Provider duration unknown" value={planning.estimates[id]??''} onChange={e => { const estimates={ ...planning.estimates }; if(e.target.value) estimates[id]=Number(e.target.value); else delete estimates[id]; setPlanning({ ...planning,estimates }); }} /></label>{courses.find(c => c.id===id)?.prerequisiteText&&<label className="check-row"><input type="checkbox" checked={planning.readyExternal?.includes(id)||false} onChange={e => setPlanning({ ...planning,readyExternal: e.target.checked? [...(planning.readyExternal||[]),id]:(planning.readyExternal||[]).filter(x => x!==id) })} />I meet the prerequisites: {courses.find(c => c.id===id)?.prerequisiteText}</label>}</div>)}
        <button type="button" className="button button-primary" disabled={busy} onClick={() => void save('/api/planning','PUT',{ planning })}>Save study availability</button>
      </details>
      {!!data.roadmap?.reasons.length&&<details><summary>What needs checking ({data.roadmap.reasons.length})</summary><ul>{data.roadmap.reasons.map(r => <li key={r}>{r}</li>)}</ul></details>}
      <ol className="roadmap-milestones">{data.roadmap?.milestones.map(m => <li key={m.id}><div><strong>{m.order}. {courses.find(c => c.id===m.id)?.name||m.id}</strong><p>{m.hours==null? 'Hours needed':`${m.hours} h`} · {m.workloadBasis}</p></div><label className="check-row"><input type="checkbox" disabled={busy||!activities[m.id]} checked={activities[m.id]==='Completed'} onChange={e => void save('/api/activity','PATCH',{ id: m.id,status: e.target.checked? 'Completed':'Pending' })} />Completed</label></li>)}</ol>
      {!!data.roadmap?.allocations?.length&&<details><summary>Scheduled study blocks</summary><ul>{data.roadmap.allocations.map((block,i) => <li key={i}>Week {block.week} · {block.day} {block.start}–{block.end} · {block.activityId}</li>)}</ul></details>}
      {Object.keys(activities).filter(id => activities[id]==='Completed').map(id => <div className="knowledge-check" key={id}><strong>{courses.find(c => c.id===id)?.name||id}</strong>{data.quizAvailable?.includes(id)? <button className="button button-secondary" disabled={busy} onClick={() => void openQuiz(id)}>Practice check for {id}</button>:<p>No reviewed practice questions yet.</p>}{data.quizAttempts?.filter(a => a.activityId===id).slice(-1).map(a => <p key={a.date} role="status">{a.correct? 'Correct.':'Review the material.'} {a.explanation}</p>)}</div>)}
      {quiz&&<fieldset><legend>Optional practice · {quiz.activityId}</legend><p>{quiz.question}</p>{quiz.options.map((option,i) => <label className="check-row" key={option}><input type="radio" name="practice-answer" checked={answer===i} onChange={() => setAnswer(i)} />{option}</label>)}<button className="button button-primary" disabled={busy||answer<0} onClick={() => void save('/api/quiz','POST',{ id: quiz.activityId,version:quiz.version,answer }).then(saved => { if(saved) setQuiz(null); })}>Check answer</button></fieldset>}
      {error&&<p role="alert">{error}</p>}
    </>}
  </section>;
}
