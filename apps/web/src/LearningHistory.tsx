import { useState } from "react";

export type CompletedRow = {
  id: string;
  name: string;
  detail: string;
  when: string;
  skills: string[];
  removed?: boolean;
};
export type CareerRow = {
  id: string;
  name: string;
  current: boolean;
  period: string;
  score: string;
  saved: { id: string; name: string; status: string }[];
};

const RECENT = 5;

export default function LearningHistory({ courses, careers, careerName, analysed, busy, onSwitch }: {
  courses: CompletedRow[];
  careers: CareerRow[];
  careerName: string;
  analysed: boolean;
  busy: boolean;
  onSwitch: (careerId: string) => void;
}) {
  const [view, setView] = useState<"courses" | "careers">("courses");
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? courses : courses.slice(0, RECENT);
  return (
    <section className="panel learning-history" aria-labelledby="learning-history-heading">
      <div className="learning-history-head">
        <h2 id="learning-history-heading">History</h2>
        <div className="segmented" role="group" aria-label="History view">
          <button type="button" aria-pressed={view === "courses"} onClick={() => setView("courses")}>Completed courses ({courses.length})</button>
          <button type="button" aria-pressed={view === "careers"} onClick={() => setView("careers")}>Career goals ({careers.length})</button>
        </div>
      </div>
      {view === "courses" ? (
        !courses.length ? <p className="muted">Courses you complete will be listed here, even if you change career.</p> : <>
          <table>
            <thead><tr><th scope="col">Course</th><th scope="col">Completed</th><th scope="col">Counts towards {careerName}?</th></tr></thead>
            <tbody>
              {shown.map(row => (
                <tr key={row.id}>
                  <td><strong>{row.name}</strong><small>{row.detail}</small></td>
                  <td>{row.when}</td>
                  <td>
                    {row.removed ? <span className="muted">No longer in your courses</span>
                      : !analysed ? <span className="muted">Run Skill-Gap Analysis to check</span>
                        : row.skills.length ? <span className="history-yes">Yes · {row.skills.join(", ")}</span>
                          : <span className="muted">No matching skills</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {courses.length > RECENT && (
            <button type="button" className="button button-quiet" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
              {showAll ? "Show fewer" : `Show all ${courses.length}`}
            </button>
          )}
        </>
      ) : !careers.length ? <p className="muted">Careers you analyse will be listed here.</p> : (
        <ul className="career-history">
          {careers.map(row => (
            <li key={row.id}>
              <div>
                <strong>{row.name}</strong>{row.current && <span className="badge badge-success">Current</span>}
                <small>{[row.period, row.score].filter(Boolean).join(" · ")}</small>
                {!row.current && row.saved.length > 0 && (
                  <details>
                    <summary>View saved plan ({row.saved.length})</summary>
                    <ul>{row.saved.map(course => <li key={course.id}>{course.name} <span className="muted">· {course.status}</span></li>)}</ul>
                  </details>
                )}
              </div>
              {!row.current && <button type="button" className="button button-secondary" disabled={busy}
                aria-label={`Switch back to ${row.name}`} onClick={() => onSwitch(row.id)}>Switch back</button>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
