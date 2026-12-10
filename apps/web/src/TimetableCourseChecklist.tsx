type Course = {id:string;name:string;yearSuggested?:boolean};
type Session = {course:string;group:string;day:string;start:string;end:string;semester?:string};
const normalize = (text:string) => text.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
const signature = (rows:Session[]) => rows.map(row=>JSON.stringify([row.day,row.start,row.end,normalize(row.group)])).sort().join('|');

export default function TimetableCourseChecklist({courses,sessions,saved,semester,year,programme,onAdd}: {
  year:string;programme:string;courses:Course[];sessions:Session[];saved:Session[];semester:string;onAdd:(id:string)=>void;
}) {
  const rows=courses.map(course=>{
    const matches=(session:Session)=>[normalize(course.id),normalize(course.name)].includes(normalize(session.course));
    const draft=sessions.filter(matches);
    const stored=saved.filter(session=>session.semester===semester&&matches(session));
    return {course,count:draft.length,dirty:signature(draft)!==signature(stored)};
  });
  const missing=rows.filter(row=>!row.count).length;
  return <section className="panel" aria-labelledby="course-times-heading">
    <div className="panel-heading"><h2 id="course-times-heading">Course times</h2><span className="badge" role="status">{missing} {missing===1?'course needs':'courses need'} times</span></div>
    <p className="panel-note">Year {year} · {programme || "Select your programme"}. Includes courses listed for your year in the handbook study plan, across both semesters, plus extra selected courses. Confirm which run this semester and add every lecture, tutorial and lab.</p>
    {!rows.length?<p>No year-specific handbook courses or active choices found. Save your programme and year in Academic Profile, or select additional courses in Recommendations.</p>:<ul className="course-time-list">{rows.map(({course,count,dirty})=><li key={course.id}>
      <div><strong>{course.id} · {course.name}</strong><p>{course.yearSuggested?`Handbook Year ${year} · `:"Additional selected course · "}{!count?'Time not entered':`${count} ${count===1?'session':'sessions'} entered`}{dirty?' · Changes not saved':count?' · Saved':''}</p></div>
      <button type="button" className="button button-secondary" aria-label={`${count?'Add another session':'Add times'} for ${course.id}`} onClick={()=>onAdd(course.id)}>{count?'Add another session':'Add times'}</button>
    </li>)}</ul>}
  </section>;
}
