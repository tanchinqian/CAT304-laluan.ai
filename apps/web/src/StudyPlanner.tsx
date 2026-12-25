import type { ReactNode } from "react";
import { BackgroundSketch } from "./BackgroundSketches";

export type PlanCourse = {
  id: string;
  // The value stored as a timetable session's course name.
  key: string;
  name: string;
  kind: string;
  external: boolean;
  hoursThisWeek: number;
};

const round = (hours: number) => Math.round(hours * 10) / 10;

export default function StudyPlanner({
  courses, selectedKey, onSelect, busy, creditWarning, dirty, onSave, schedule,
}: {
  courses: PlanCourse[];
  selectedKey: string;
  onSelect: (key: string) => void;
  busy: boolean;
  creditWarning: string | null;
  dirty: boolean;
  onSave: () => void;
  schedule: ReactNode;
}) {
  const planned = courses.reduce((sum, course) => sum + course.hoursThisWeek, 0);

  return (
    <section className="panel study-planner session-host sketch-host--clip" aria-labelledby="study-planner-heading">
      <div className="bg-sketch-clip" aria-hidden="true">
        <BackgroundSketch variant="deskclock" placement="bottom-left" className="bg-sketch--soft" />
      </div>
      <div className="study-planner-head">
        <div>
          <h2 id="study-planner-heading">Plan your study week</h2>
          <p className="muted">Pick a course, then drag across free time. It is saved in your semester timetable.</p>
        </div>
        <div className="timetable-save-actions">
          <strong className="study-planner-total">{round(planned)} hours a week for these courses</strong>
          {dirty && <span className="save-state unsaved" role="status">Unsaved timetable changes</span>}
          <button type="button" className="button button-primary" disabled={busy || !dirty} onClick={onSave}>Save timetable</button>
        </div>
      </div>
      {creditWarning && <p className="inline-warning" role="status">{creditWarning}</p>}
      <div className="study-planner-body">
        <div className="study-planner-courses">
          <h3>Courses to plan</h3>
          {!courses.length && <p className="muted">Courses you add to your learning plan appear here.</p>}
          <ul>
            {courses.map(course => (
              <li key={course.id}>
                <button type="button" className="study-planner-course" aria-pressed={course.key === selectedKey}
                  onClick={() => onSelect(course.key === selectedKey ? "" : course.key)}>
                  <span>
                    <strong>{course.name}</strong>
                    <small>{course.external ? course.kind : `${course.kind} · ${course.id}`}</small>
                  </span>
                  <em>{round(course.hoursThisWeek)} h</em>
                </button>
              </li>
            ))}
          </ul>
        </div>
        {schedule}
      </div>
    </section>
  );
}
