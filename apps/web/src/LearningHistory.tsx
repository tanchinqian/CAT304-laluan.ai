import { useState } from "react";
import { BackgroundSketch } from "./BackgroundSketches";

export type CompletedRow = {
  id: string;
  name: string;
  /** Heading the course is listed under, such as "Year 2" or "External courses". */
  group: string;
  code?: string;
  date?: string;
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

export default function LearningHistory({ courses, careers, careerName, analysed, busy, onAnalyse, onSwitch }: {
  courses: CompletedRow[];
  careers: CareerRow[];
  careerName: string;
  analysed: boolean;
  busy: boolean;
  onAnalyse: () => void;
  onSwitch: (careerId: string) => void;
}) {
  const [view, setView] = useState<"courses" | "careers">("courses");
  const [group, setGroup] = useState("");
  const [matchedOnly, setMatchedOnly] = useState(false);
  const groups = [...new Set(courses.map(row => row.group))];
  // A saved change can empty the chosen group; show everything again then.
  const activeGroup = groups.includes(group) ? group : "";
  const matched = courses.filter(row => row.skills.length);
  const onlyMatched = matchedOnly && matched.length > 0;
  const shown = (onlyMatched ? matched : courses).filter(row => !activeGroup || row.group === activeGroup);
  return (
    <section className="panel learning-history sketch-host" aria-labelledby="learning-history-heading">
      <BackgroundSketch variant="graduation" placement="bottom-right" className="bg-sketch--soft" />
      <div className="learning-history-head">
        <h2 id="learning-history-heading">History</h2>
        <div className="segmented" role="group" aria-label="History view">
          <button type="button" aria-pressed={view === "courses"} onClick={() => setView("courses")}>Completed courses ({courses.length})</button>
          <button type="button" aria-pressed={view === "careers"} onClick={() => setView("careers")}>Career goals ({careers.length})</button>
        </div>
      </div>
      {view === "courses" ? (
        !courses.length ? <p className="muted">Courses you complete will be listed here, even if you change career.</p> : <>
          <div className="history-filters">
            {groups.length > 1 && (
              <div role="group" aria-label="Filter completed courses">
                {["", ...groups].map(name => (
                  <button type="button" key={name} aria-pressed={activeGroup === name} onClick={() => setGroup(name)}>
                    {name || "All"} <span>{name ? courses.filter(row => row.group === name).length : courses.length}</span>
                  </button>
                ))}
              </div>
            )}
            {!analysed ? (
              <p>
                See which courses count towards {careerName}.{" "}
                <button type="button" className="button button-quiet" onClick={onAnalyse}>Open Skill-Gap Analysis</button>
              </p>
            ) : matched.length ? (
              <button type="button" className="history-match-filter" aria-pressed={onlyMatched} onClick={() => setMatchedOnly(!onlyMatched)}>
                Counts towards {careerName} <span>{matched.length}</span>
              </button>
            ) : <p>No completed course matches a {careerName} skill yet.</p>}
          </div>
          <div className="history-groups" role="region" aria-label="Completed courses" tabIndex={0}>
            {!shown.length && <p className="muted">No course in {activeGroup} counts towards {careerName}.</p>}
            {groups.filter(name => shown.some(row => row.group === name)).map(name => (
              <section className="history-group" key={name} aria-label={name}>
                <h3>{name}</h3>
                <ul>
                  {shown.filter(row => row.group === name).map(row => (
                    <li key={row.id} className={row.skills.length ? "is-matched" : undefined}>
                      <strong>{row.name}</strong>
                      {(row.code || row.date) && <small>{[row.code, row.date].filter(Boolean).join(" · ")}</small>}
                      {row.removed && <small>No longer in your courses</small>}
                      {row.skills.length > 0 && (
                        <span className="history-skills">{row.skills.map(name => <span key={name}>{name}</span>)}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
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
