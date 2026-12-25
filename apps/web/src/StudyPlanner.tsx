import { useEffect, useState, type ReactNode } from "react";

export type PlanCourse = {
  id: string;
  // The value stored as a timetable session's course name.
  key: string;
  name: string;
  external: boolean;
  credits?: number;
  durationHours?: number | null;
  hoursThisWeek: number;
};

// USM counts 40 hours of total learning for each credit.
const HOURS_PER_CREDIT = 40;
const round = (hours: number) => Math.round(hours * 10) / 10;

export default function StudyPlanner({
  courses, selectedKey, onSelect, weeks, estimates, onSaveEstimate, busy, creditWarning, dirty, onSave, schedule,
}: {
  courses: PlanCourse[];
  selectedKey: string;
  onSelect: (key: string) => void;
  weeks: number;
  estimates: Record<string, number>;
  onSaveEstimate: (id: string, hours: number | null) => void;
  busy: boolean;
  creditWarning: string | null;
  dirty: boolean;
  onSave: () => void;
  schedule: ReactNode;
}) {
  const selected = courses.find(course => course.key === selectedKey);
  const planned = courses.reduce((sum, course) => sum + course.hoursThisWeek, 0);
  const savedEstimate = selected ? estimates[selected.id] : undefined;
  const [estimate, setEstimate] = useState("");
  useEffect(() => setEstimate(savedEstimate == null ? "" : String(savedEstimate)), [selected?.id, savedEstimate]);
  const value = estimate === "" ? null : Number(estimate);
  const validEstimate = value === null || (value > 0 && value <= 2000);

  function guidance(course: PlanCourse) {
    if (!course.external && course.credits) {
      const total = course.credits * HOURS_PER_CREDIT;
      return `${course.credits} credits is about ${total} hours in the semester, or ${Math.round(total / weeks)} hours a week including class.`;
    }
    const total = course.durationHours ?? estimates[course.id];
    if (!total) return "Add the total hours to see how long this will take.";
    if (!course.hoursThisWeek) return `About ${total} hours in total.`;
    const count = Math.ceil(total / course.hoursThisWeek);
    return `About ${total} hours in total: ${count} ${count === 1 ? "week" : "weeks"} at this pace.`;
  }

  return (
    <section className="panel study-planner session-host" aria-labelledby="study-planner-heading">
      <div className="study-planner-head">
        <div>
          <h2 id="study-planner-heading">Plan your study week</h2>
          <p className="muted">Pick a course, then drag across free time. This is the same week as your semester timetable.</p>
        </div>
        <div className="timetable-save-actions">
          <strong className="study-planner-total">{round(planned)} hours a week for these courses</strong>
          {dirty && <span className="save-state unsaved" role="status">Unsaved timetable changes</span>}
          <button type="button" className="button button-primary" disabled={busy} onClick={onSave}>Save timetable</button>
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
                    <small>{course.external ? "External course" : `USM course · ${course.id}`}</small>
                  </span>
                  <em>{round(course.hoursThisWeek)} h</em>
                </button>
              </li>
            ))}
          </ul>
          {selected && (
            <div className="study-planner-guide">
              <p>{guidance(selected)}</p>
              {selected.external && selected.durationHours == null && (
                <form onSubmit={event => { event.preventDefault(); if (validEstimate) onSaveEstimate(selected.id, value); }}>
                  <label>
                    How many hours will this course take? (optional)
                    <input type="number" min="0.1" max="2000" step="0.1" value={estimate}
                      onChange={event => setEstimate(event.target.value)} />
                  </label>
                  <button type="submit" className="button button-secondary"
                    disabled={busy || !validEstimate || value === (savedEstimate ?? null)}>Save hours</button>
                </form>
              )}
            </div>
          )}
        </div>
        {schedule}
      </div>
    </section>
  );
}
