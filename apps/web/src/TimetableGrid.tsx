import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { normalizeCourseName, slotsOverlap } from "../../../shared/timetable.mjs";

type Session = { day: string; start: string; end: string; course: string };
/** Screen position of the clicked class or time, used to open the editor beside it. */
export type AnchorRect = { left: number; right: number; top: number; bottom: number };
type Range = { day: string; anchor: number; end: number };
const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const START_HOUR = 8;
const DEFAULT_END_HOUR = 19;
const MAX_END_HOUR = 24;
const endHourOptions = [
  { value: 19, label: "19:00 (7 PM)" },
  { value: 20, label: "20:00 (8 PM)" },
  { value: 21, label: "21:00 (9 PM)" },
  { value: 22, label: "22:00 (10 PM)" },
  { value: 23, label: "23:00 (11 PM)" },
  { value: 24, label: "23:50 (12 AM)" },
];
const toMinutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
const time = (hour: number, minute = "00") => `${String(hour).padStart(2, "0")}:${minute}`;
const bounds = (range: Range) => ({
  day: range.day,
  start: time(Math.min(range.anchor, range.end)),
  end: time(Math.max(range.anchor, range.end), "50"),
});

export default function TimetableGrid({ sessions, courseColors, onSelect, onEdit, toolbarTarget, resetVersion = 0, disabled = false, preserveSelection = false }: {
  sessions: Session[];
  courseColors?: Record<string, string>;
  toolbarTarget: HTMLElement | null;
  resetVersion?: number;
  disabled?: boolean;
  preserveSelection?: boolean;
  onSelect: (range: {day: string; start: string; end: string}, anchor?: AnchorRect) => void;
  onEdit: (index: number, anchor?: AnchorRect) => void;
}) {
  const [selection, setSelection] = useState<Range | null>(null);
  const [error, setError] = useState("");
  const [swapped, setSwapped] = useState(() => localStorage.getItem("laluan-timetable-axes") === "time");
  const [endHour, setEndHour] = useState<number>(() => {
    const saved = Number(localStorage.getItem("laluan-timetable-end-hour"));
    return Number.isInteger(saved) && saved >= DEFAULT_END_HOUR && saved <= MAX_END_HOUR
      ? saved
      : DEFAULT_END_HOUR;
  });
  const minRequiredEndHour = sessions.reduce((max, s) => {
    if (!days.includes(s.day)) return max;
    const endMins = toMinutes(s.end);
    if (!Number.isFinite(endMins)) return max;
    return Math.max(max, Math.min(MAX_END_HOUR, Math.ceil(endMins / 60)));
  }, DEFAULT_END_HOUR);
  const effectiveEndHour = Math.max(endHour, minRequiredEndHour);
  const slotCount = effectiveEndHour - START_HOUR;
  const maxMinutes = effectiveEndHour * 60;
  const totalMinutes = slotCount * 60;
  const hours = Array.from({ length: slotCount }, (_, i) => i + START_HOUR);
  const drag = useRef<Range | null>(null);
  const committed = useRef<Range | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const anchorFor = (range: Range) => {
    const cellRect = (hour: number) => grid.current
      ?.querySelector<HTMLElement>(`[data-day="${range.day}"][data-hour="${hour}"]`)?.getBoundingClientRect();
    const first = cellRect(Math.min(range.anchor, range.end));
    const last = cellRect(Math.max(range.anchor, range.end));
    return first && last && { left: first.left, top: first.top, right: last.right, bottom: last.bottom };
  };
  const current = useRef({ sessions, onSelect, disabled, preserveSelection });
  current.current = { sessions, onSelect, disabled, preserveSelection };
  const overlaps = (range: Range, entries = sessions) => {
    const span = bounds(range);
    return entries.some(s => slotsOverlap(s, span));
  };
  useEffect(() => {
    const cancel = () => { drag.current = null; setSelection(committed.current); };
    const clear = () => {
      drag.current = null;
      committed.current = null;
      setSelection(null);
    };
    const outsideCell = (event: PointerEvent) => {
      if (current.current.preserveSelection || current.current.disabled) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("[data-timetable-reset-trigger], .confirmation-dialog")) return;
      const cell = target?.closest(".planning-cell");
      if (!cell || !grid.current?.contains(cell)) clear();
    };
    const finish = () => {
      const range = drag.current;
      cancel();
      if (!range || current.current.disabled) return;
      if (overlaps(range, current.current.sessions)) {
        setError("This selection overlaps an existing session. Choose a free time.");
      } else {
        setError("");
        committed.current = range;
        setSelection(range);
        current.current.onSelect(bounds(range), anchorFor(range));
      }
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !current.current.preserveSelection && !current.current.disabled) clear();
    };
    const onBlur = () => {
      if (current.current.preserveSelection || current.current.disabled) return;
      clear();
    };
    window.addEventListener("pointerdown", outsideCell, true);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", key);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointerdown", outsideCell, true);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", key);
      window.removeEventListener("blur", onBlur);
    };
  }, []);
  useEffect(() => {
    if (!resetVersion) return;
    drag.current = null;
    committed.current = null;
    setSelection(null);
    setError("");
  }, [resetVersion]);
  return (
    <>
      {toolbarTarget && createPortal(
        <div className="timetable-grid-controls">
          <label className="inline-label">
            Show until
            <select
              aria-label="Timetable end hour"
              value={effectiveEndHour}
              onChange={(event) => {
                const next = Number(event.target.value);
                setEndHour(next);
                localStorage.setItem("laluan-timetable-end-hour", String(next));
              }}
            >
              {endHourOptions.map((option) => (
                <option
                  key={option.value}
                  value={option.value}
                  disabled={option.value < minRequiredEndHour}
                >
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="button button-quiet" aria-pressed={swapped}
            onClick={() => {
              drag.current = null;
              setSwapped(!swapped);
              localStorage.setItem("laluan-timetable-axes", swapped ? "days" : "time");
            }}>Swap axes</button>
        </div>, toolbarTarget
      )}
      {error && <p className="inline-warning" role="alert">{error}</p>}
      <div className="planning-scroll">
        <div ref={grid} className={`planning-grid${swapped ? " axes-swapped" : ""}`}
          style={{ "--slot-count": slotCount } as CSSProperties}
          aria-label="Weekly time planner"
          aria-disabled={disabled || undefined}
          onPointerMove={event => {
            const rect = grid.current?.getBoundingClientRect();
            if (disabled || !drag.current || !rect) return;
            // Screen pixels per layout pixel; above 1 when the app is zoomed.
            const scale = rect.width / grid.current!.offsetWidth || 1;
            const x = (event.clientX - rect.left) / scale;
            const y = (event.clientY - rect.top) / scale;
            const width = rect.width / scale;
            const dayIndex = swapped
              ? Math.floor((y - 42) / 65)
              : Math.floor((x - 66) / ((width - 66) / days.length));
            const hour = swapped
              ? Math.floor((x - 100) / ((width - 100) / slotCount)) + START_HOUR
              : Math.floor((y - 42) / 65) + START_HOUR;
            if (days[dayIndex] !== drag.current.day || hour < START_HOUR || hour >= effectiveEndHour) return;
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
                const span = bounds(range);
                const occupied = sessions.findIndex(s => slotsOverlap(s, span));
                const highlighted = selection?.day === day && hour >= Math.min(selection.anchor, selection.end) && hour <= Math.max(selection.anchor, selection.end);
                return (
                  <button key={day} type="button" data-day={day} data-hour={hour}
                    disabled={disabled}
                    style={{gridColumn: swapped ? hour - 6 : days.indexOf(day) + 2, gridRow: swapped ? days.indexOf(day) + 2 : hour - 6}}
                    className={`planning-cell${highlighted ? drag.current && overlaps(selection!) ? " invalid" : " selected" : ""}`}
                    aria-label={`${day} ${time(hour)}–${time(hour, "50")}${occupied >= 0 ? ` · Edit ${sessions[occupied].course}` : " · Available"}`}
                    onPointerDown={event => {
                      if (disabled || event.button !== 0 || occupied >= 0) return;
                      event.preventDefault();
                      drag.current = range;
                      setSelection(range);
                      setError("");
                    }}
                    onClick={event => {
                      if (disabled) return;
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
              if (day < 0 || toMinutes(session.end) <= START_HOUR * 60 || toMinutes(session.start) >= maxMinutes) return null;
              const start = Math.max(START_HOUR * 60, toMinutes(session.start));
              const rawEnd = toMinutes(session.end);
              const end = Math.min(maxMinutes, rawEnd % 60 === 50 ? rawEnd + 10 : rawEnd);
              const colorKey = normalizeCourseName(session.course);
              const color = courseColors?.[colorKey] || "purple";
              return <button type="button" className="planning-event" data-color={color} key={index}
                disabled={disabled}
                aria-label={`Edit session ${index + 1}`}
                style={swapped
                  ? {left: `${(start - START_HOUR * 60) / totalMinutes * 100}%`, width: `${(end - start) / totalMinutes * 100}%`, top: day * 65, height: 65}
                  : {left: `${day * 100 / days.length}%`, width: `${100 / days.length}%`, top: (start - START_HOUR * 60) / 60 * 65, height: Math.max(25, (end - start) / 60 * 65)}}
                onClick={event => onEdit(index, event.currentTarget.getBoundingClientRect())}>
                <strong>{session.course}</strong><span>{session.start}–{session.end}</span>
              </button>;
            })}
          </div>
        </div>
      </div>
    </>
  );
}
