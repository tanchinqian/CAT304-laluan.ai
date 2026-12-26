import { useRef } from "react";
import { Icon } from "./Icon";

export type CompletedActivity = {
  id: string;
  name: string;
  /** Course code for USM courses, provider name for external ones. */
  detail: string;
  date?: string;
  skills: string[];
  external: boolean;
  /** Saved in the plan, so it can be taken out again. */
  removable: boolean;
  url?: string;
};

/** Completed column beside External learning. Unticking a course moves it back there. */
export default function CompletedActivities({ rows, total, careerName, busy, onUndo, onRemove, onReviewResult }: {
  rows: CompletedActivity[];
  total: number;
  careerName: string;
  busy: boolean;
  onUndo: (id: string) => Promise<unknown>;
  onRemove: (row: CompletedActivity) => void;
  onReviewResult: () => void;
}) {
  const section = useRef<HTMLElement>(null);
  return (
    <section ref={section} tabIndex={-1} className="learning-plan-track track-card track-card--completed" aria-label="Completed activities">
      <div className="learning-plan-track-heading">
        <div className="track-heading-copy">
          <h3>Completed</h3>
        </div>
        <span className="badge">{rows.length} of {total}</span>
      </div>
      <div className="coverage-track" aria-hidden="true">
        <span style={{ transform: `scaleX(${total ? rows.length / total : 0})` }} />
      </div>
      {!rows.length ? (
        <div className="muted track-empty-note"><Icon name="check" />Courses you complete appear here.</div>
      ) : (
        <ul className="completed-list track-scroll" tabIndex={0} aria-label="Completed list">
          {rows.map(row => (
            <li key={row.id}>
              {row.external ? (
                <label className="check-row">
                  <input type="checkbox" checked disabled={busy} title="Untick if you have not finished this"
                    onChange={() => void onUndo(row.id).then(saved => { if (saved) section.current?.focus({ preventScroll: true }); })} />
                  <strong>{row.name}</strong>
                </label>
              ) : <strong>{row.name}</strong>}
              <small>{[row.detail, row.date && `Completed ${row.date}`].filter(Boolean).join(" · ")}</small>
              {row.skills.length > 0 && (
                <span className="history-skills" role="group" aria-label={`Skills counted towards ${careerName}`}>
                  {row.skills.map(name => <span key={name}>{name}</span>)}
                </span>
              )}
              <div className="completed-actions">
                {row.external && row.url && <a className="button button-quiet" href={row.url} target="_blank" rel="noreferrer" aria-label={`Open ${row.name} (opens in a new tab)`}>Open course</a>}
                {!row.external && <button type="button" className="button button-quiet" aria-label={`Change result for ${row.name}`} onClick={onReviewResult}>Change result</button>}
                {row.removable && <button type="button" className="button button-quiet remove-activity" disabled={busy} aria-label={`Remove ${row.name} from plan`} onClick={() => onRemove(row)}>Remove</button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
