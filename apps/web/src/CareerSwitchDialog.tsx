import { useState } from "react";
import ConfirmDialog from "./ConfirmDialog";

export type CareerSwitch = {
  from: string;
  to: string;
  // False when the new goal has no skill profile, so it cannot be scored.
  scored: boolean;
  completed: number;
  score: number | null;
  unstarted: number;
  inProgress: string[];
  returning: number;
  keepsTimetable: boolean;
  run: (keepInProgress: boolean) => void;
};

const courses = (count: number) => `${count} ${count === 1 ? "course" : "courses"}`;

export default function CareerSwitchDialog({ change, onClose }: { change: CareerSwitch; onClose: () => void }) {
  const [keep, setKeep] = useState(true);
  const saved = [
    change.score === null ? "" : `your ${change.from} score (${change.score}%) and its progress chart`,
    change.unstarted ? `${courses(change.unstarted)} you have not started` : "",
  ].filter(Boolean).join(", and ");
  return (
    <ConfirmDialog
      title={`Switch from ${change.from} to ${change.to}?`}
      message="Nothing you have completed will be lost."
      confirmLabel="Switch career"
      onCancel={onClose}
      onConfirm={() => { onClose(); change.run(keep); }}
    >
      <dl className="career-switch">
        <div><dt>Stays with you</dt><dd>{change.completed ? `${courses(change.completed)} completed, your` : "Your"} results{change.keepsTimetable ? " and your timetable" : ""}.</dd></div>
        {saved && <div><dt>Saved to History</dt><dd>{saved[0].toUpperCase() + saved.slice(1)}.{change.score !== null && change.scored && ` ${change.to} ${change.returning ? "has" : "will get"} its own score.`}</dd></div>}
        <div><dt>{change.returning ? "Comes back" : "Starts fresh"}</dt>
          <dd>{change.returning ? `${courses(change.returning)} saved from last time. Run Skill-Gap Analysis to update your score.` : `Skill gaps, recommendations and learning plan${change.scored ? ` for ${change.to}` : ""}.`}</dd></div>
      </dl>
      {change.inProgress.length > 0 && (
        <fieldset className="career-switch-progress">
          <legend>{courses(change.inProgress.length)} in progress</legend>
          <p className="muted">{change.inProgress.join(", ")}</p>
          <label><input type="radio" name="in-progress" checked={keep} onChange={() => setKeep(true)} /> Keep in my plan</label>
          <label><input type="radio" name="in-progress" checked={!keep} onChange={() => setKeep(false)} /> Save to History</label>
        </fieldset>
      )}
    </ConfirmDialog>
  );
}
