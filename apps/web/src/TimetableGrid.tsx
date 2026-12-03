import { useEffect, useRef, useState } from "react";

type Session = { day: string; start: string; end: string; course: string };
type Range = { day: string; anchor: number; end: number };
const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const hours = Array.from({ length: 11 }, (_, i) => i + 8);
const time = (hour: number, minute = "00") => `${String(hour).padStart(2, "0")}:${minute}`;
const bounds = (range: Range) => ({
  day: range.day,
  start: time(Math.min(range.anchor, range.end)),
  end: time(Math.max(range.anchor, range.end), "50"),
});

export default function TimetableGrid({ sessions, onSelect, onEdit }: {
  sessions: Session[];
  onSelect: (range: {day: string; start: string; end: string}, anchor?: {x: number; y: number}) => void;
  onEdit: (index: number, anchor?: {x: number; y: number}) => void;
}) {
  const [selection, setSelection] = useState<Range | null>(null);
  const [error, setError] = useState("");
  const [swapped, setSwapped] = useState(() => localStorage.getItem("laluan-timetable-axes") === "time");
  const drag = useRef<Range | null>(null);
  const committed = useRef<Range | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const anchorFor = (range: Range) => {
    const cell = grid.current?.querySelector<HTMLElement>(`[data-day="${range.day}"][data-hour="${Math.min(range.anchor, range.end)}"]`);
    const rect = cell?.getBoundingClientRect();
    return rect ? {x: rect.right, y: rect.top} : undefined;
  };
  const current = useRef({ sessions, onSelect });
  current.current = { sessions, onSelect };
  const overlaps = (range: Range, entries = sessions) => {
    const span = bounds(range);
    return entries.some(s => s.day === span.day && s.start < span.end && span.start < s.end);
  };
  useEffect(() => {
    const cancel = () => { drag.current = null; setSelection(committed.current); };
    const finish = () => {
      const range = drag.current;
      cancel();
      if (!range) return;
      if (overlaps(range, current.current.sessions)) {
        setError("This selection overlaps an existing session. Choose a free time.");
      } else {
        setError("");
        committed.current = range;
        setSelection(range);
        current.current.onSelect(bounds(range), anchorFor(range));
      }
    };
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") cancel(); };
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", key);
    window.addEventListener("blur", cancel);
    return () => {
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", key);
      window.removeEventListener("blur", cancel);
    };
  }, []);
  return (
    <>
      <div className="planning-toolbar">
        <p className="panel-note">Drag {swapped ? "across" : "down"} one day to select a time range, or select a cell with Enter. Select a booked cell to edit it.</p>
        <button type="button" className="button button-quiet" aria-pressed={swapped}
          onClick={() => {
            drag.current = null;
            setSwapped(!swapped);
            localStorage.setItem("laluan-timetable-axes", swapped ? "days" : "time");
          }}>Swap axes</button>
      </div>
      {error && <p className="inline-warning" role="alert">{error}</p>}
      <div className="planning-scroll">
        <div ref={grid} className={`planning-grid${swapped ? " axes-swapped" : ""}`} aria-label="Weekly time planner"
          onPointerMove={event => {
            const rect = grid.current?.getBoundingClientRect();
            if (!drag.current || !rect) return;
            const dayIndex = swapped
              ? Math.floor((event.clientY - rect.top - 42) / 65)
              : Math.floor((event.clientX - rect.left - 66) / ((rect.width - 66) / 5));
            const hour = swapped
              ? Math.floor((event.clientX - rect.left - 100) / ((rect.width - 100) / 11)) + 8
              : Math.floor((event.clientY - rect.top - 42) / 65) + 8;
            if (days[dayIndex] !== drag.current.day || hour < 8 || hour > 18) return;
            const next = { ...drag.current, end: hour };
            drag.current = next;
            setSelection(next);
          }}>
          <div className="planning-heading" style={{gridColumn: 1, gridRow: 1}}>{swapped ? "Day" : "Time"}</div>
          {days.map((day, index) => <div className="planning-heading" key={day}
            style={{gridColumn: swapped ? 1 : index + 2, gridRow: swapped ? index + 2 : 1}}>{day}</div>)}
          {hours.map(hour => (
            <div className="planning-row" key={hour}>
              <div className="planning-time"
                style={{gridColumn: swapped ? hour - 6 : 1, gridRow: swapped ? 1 : hour - 6}}>
                {time(hour)}<span>{time(hour, "50")}</span>
              </div>
              {days.map(day => {
                const range = { day, anchor: hour, end: hour };
                const occupied = sessions.findIndex(s => s.day === day && s.start < time(hour, "50") && time(hour) < s.end);
                const highlighted = selection?.day === day && hour >= Math.min(selection.anchor, selection.end) && hour <= Math.max(selection.anchor, selection.end);
                return (
                  <button key={day} type="button" data-day={day} data-hour={hour}
                    style={{gridColumn: swapped ? hour - 6 : days.indexOf(day) + 2, gridRow: swapped ? days.indexOf(day) + 2 : hour - 6}}
                    className={`planning-cell${highlighted ? drag.current && overlaps(selection!) ? " invalid" : " selected" : ""}`}
                    aria-label={`${day} ${time(hour)}–${time(hour, "50")}${occupied >= 0 ? ` · Edit ${sessions[occupied].course}` : " · Available"}`}
                    onPointerDown={event => {
                      if (event.button !== 0 || occupied >= 0) return;
                      event.preventDefault();
                      drag.current = range;
                      setSelection(range);
                      setError("");
                    }}
                    onClick={event => {
                      if (occupied >= 0) onEdit(occupied, anchorFor(range));
                      else if (event.detail === 0) {
                        committed.current = range;
                        setSelection(range);
                        current.current.onSelect(bounds(range), anchorFor(range));
                      }
                    }}>
                  </button>
                );
              })}
            </div>
          ))}
          <div className="planning-events">
            {sessions.map((session, index) => {
              const day = days.indexOf(session.day);
              const minutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
              if (day < 0 || minutes(session.end) <= 480 || minutes(session.start) >= 1130) return null;
              const start = Math.max(480, minutes(session.start));
              const end = Math.min(1130, minutes(session.end));
              return <button type="button" className="planning-event" key={index}
                aria-label={`Edit session ${index + 1}`}
                style={swapped
                  ? {left: `${(start - 480) / 660 * 100}%`, width: `${(end - start) / 660 * 100}%`, top: day * 65, height: 65}
                  : {left: `${day * 20}%`, width: "20%", top: (start - 480) / 60 * 65, height: Math.max(25, (end - start) / 60 * 65)}}
                onClick={event => {
                  const rect = event.currentTarget.getBoundingClientRect();
                  onEdit(index, {x: rect.right, y: rect.top});
                }}>
                <strong>{session.course}</strong><span>{session.start}–{session.end}</span>
              </button>;
            })}
          </div>
        </div>
      </div>
    </>
  );
}
