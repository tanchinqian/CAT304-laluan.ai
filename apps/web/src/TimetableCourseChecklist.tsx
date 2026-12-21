type Course = { id: string; name: string; yearSuggested?: boolean };
type Session = { course: string; group: string; day: string; start: string; end: string; semester?: string };
const normalize = (text: string) => text.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
const signature = (rows: Session[]) => rows.map(row => JSON.stringify([row.day, row.start, row.end, normalize(row.group)])).sort().join('|');

export default function TimetableCourseChecklist({ courses, unspecified = [], sessions, saved, semester, semesterTerm, year, programme }: {
  year: string; programme: string; courses: Course[]; unspecified?: Course[]; sessions: Session[]; saved: Session[]; semester: string; semesterTerm?: "1" | "2" | null; onAdd?: (id: string) => void;
}) {
  const rows = courses.map(course => {
    const matches = (session: Session) => [normalize(course.id), normalize(course.name)].includes(normalize(session.course));
    const draft = sessions.filter(matches);
    const stored = saved.filter(session => session.semester === semester && matches(session));
    return { course, count: draft.length, dirty: signature(draft) !== signature(stored) };
  });
  const scheduled = rows.filter(row => row.count > 0).length;
  const allScheduled = rows.length > 0 && scheduled === rows.length;
  const termCode = semesterTerm ? `Y${year}S${semesterTerm}` : `Year ${year}`;
  return <section className="panel" aria-labelledby="course-times-heading">
    <details
      key={allScheduled ? "all-scheduled" : "needs-schedule"}
      className="course-times-disclosure"
      open={!allScheduled && rows.length > 0}
    >
      <summary className="course-times-summary">
        <div>
          <h2 id="course-times-heading">
            Current year of study checklist{semesterTerm ? ` · ${termCode}` : ""}
          </h2>
          <span className="muted">Automatically checks off as you add each {termCode} course to your weekly timetable below</span>
        </div>
        <span className={`badge ${allScheduled ? 'badge-success' : ''}`} role="status">
          {rows.length ? `${scheduled} / ${rows.length} scheduled` : `No ${termCode} courses`}
        </span>
      </summary>
      <div className="course-times-body">
        <p className="panel-note">
          Year {year} · {semesterTerm ? `Semester ${semesterTerm} · ` : ""}{programme || "Select your programme"}
        </p>
        {!rows.length ? (
          <p className="muted">No incomplete courses are listed for Year {year}{semesterTerm ? ` Semester ${semesterTerm}` : ""} in your saved programme.</p>
        ) : (
          <ul className="course-checklist-grid">
            {rows.map(({ course, count, dirty }) => (
              <li key={course.id} className={count > 0 ? 'is-scheduled' : ''}>
                <span className="checklist-mark" aria-hidden="true">
                  {count > 0 ? (
                    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                    </svg>
                  ) : null}
                </span>
                <div className="checklist-copy">
                  <strong><span className="course-code">{course.id}</span> · {course.name}</strong>
                  <span>
                    {count > 0
                      ? `${count} ${count === 1 ? 'session' : 'sessions'} in timetable${dirty ? ' · Unsaved' : ' · Saved'}`
                      : 'Not yet added to timetable'}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
        {unspecified.length > 0 && (
          <details className="course-times-disclosure">
            <summary>Semester unspecified · {unspecified.length} programme courses</summary>
            <p className="muted">These courses have no confirmed study-plan placement for this programme. Add a class manually if you are taking one.</p>
            <ul>
              {unspecified.map(course => <li key={course.id}>{course.id} · {course.name}</li>)}
            </ul>
          </details>
        )}
      </div>
    </details>
  </section>;
}
