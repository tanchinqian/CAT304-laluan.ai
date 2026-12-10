type Course = { id: string; name: string; yearSuggested?: boolean };
type Session = { course: string; group: string; day: string; start: string; end: string; semester?: string };
const normalize = (text: string) => text.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
const signature = (rows: Session[]) => rows.map(row => JSON.stringify([row.day, row.start, row.end, normalize(row.group)])).sort().join('|');

export default function TimetableCourseChecklist({ courses, sessions, saved, semester, year, programme }: {
  year: string; programme: string; courses: Course[]; sessions: Session[]; saved: Session[]; semester: string; onAdd?: (id: string) => void;
}) {
  const rows = courses.map(course => {
    const matches = (session: Session) => [normalize(course.id), normalize(course.name)].includes(normalize(session.course));
    const draft = sessions.filter(matches);
    const stored = saved.filter(session => session.semester === semester && matches(session));
    return { course, count: draft.length, dirty: signature(draft) !== signature(stored) };
  });
  const scheduled = rows.filter(row => row.count > 0).length;
  const allScheduled = rows.length > 0 && scheduled === rows.length;
  return <section className="panel" aria-labelledby="course-times-heading">
    <details
      key={allScheduled ? "all-scheduled" : "needs-schedule"}
      className="course-times-disclosure"
      open={!allScheduled && rows.length > 0}
    >
      <summary className="course-times-summary">
        <div>
          <h2 id="course-times-heading">Year {year} core courses checklist</h2>
          <span className="muted">Automatically checks off as you add each core course to your weekly timetable below</span>
        </div>
        <span className={`badge ${allScheduled ? 'badge-success' : ''}`} role="status">
          {rows.length ? `${scheduled} / ${rows.length} scheduled` : 'No core courses'}
        </span>
      </summary>
      <div className="course-times-body">
        <p className="panel-note">
          Year {year} · {programme || "Select your programme"}. Shows core courses from the USM handbook study plan for your current year that have not been marked completed yet. Add their lectures, tutorials, or labs directly on the timetable grid below.
        </p>
        {!rows.length ? (
          <p className="muted">All Year {year} core courses are already completed, or select your programme and year in Academic details above.</p>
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
      </div>
    </details>
  </section>;
}
