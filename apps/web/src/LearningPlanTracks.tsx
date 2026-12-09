import { useEffect, useRef, useState, type ReactNode } from "react";
import LearningTreeDiagram, { type TreeSelection } from "./LearningTreeDiagram";

type StudyItem = { id: string; name: string; provider?: string; skills: string[]; completed?: boolean };
type Props = {
  university: { item: StudyItem; category: string }[];
  external: StudyItem[];
  missingSkills: string[];
  skillName: (id: string) => string;
  renderActivity: (id: string) => ReactNode;
  completeExternal: (id: string) => void;
};

export default function LearningPlanTracks({
  university, external, missingSkills, skillName, renderActivity, completeExternal,
}: Props) {
  const [search, setSearch] = useState("");
  const [showTree, setShowTree] = useState(true);
  const [selection, setSelection] = useState<TreeSelection | null>(null);
  const courseDetails = useRef<HTMLDivElement>(null);
  const focusCourseDetails = useRef(false);
  const query = search.trim().toLowerCase();
  const visible = external.filter(item =>
    [item.name, item.provider, ...item.skills.map(skillName)].some(value =>
      value?.toLowerCase().includes(query),
    ),
  );
  const categories = new Map<string, StudyItem[]>();
  for (const { item, category } of university) {
    const group = categories.get(category) || [];
    group.push(item);
    categories.set(category, group);
  }
  const branches = new Map<string, StudyItem[]>();
  for (const item of visible) {
    for (const id of item.skills.length ? new Set(item.skills) : [""]) {
      const group = branches.get(id) || [];
      group.push(item);
      branches.set(id, group);
    }
  }
  const priority = (id: string) => missingSkills.includes(id) ? 0 : id ? 1 : 2;
  const sortedBranches = [...branches].sort(([a], [b]) =>
    priority(a) - priority(b) || skillName(a).localeCompare(skillName(b)),
  );
  const diagram = sortedBranches.map(([id, courses]) => ({
    id, courses, label: id ? skillName(id) : "Awaiting skill mapping",
  }));
  const selectedCourse = selection?.kind === "course"
    ? visible.find(item => item.id === selection.id) : undefined;
  const selectedSkill = selection?.kind === "skill"
    ? diagram.find(branch => branch.id === selection.id) : undefined;
  const overview = selection?.kind === "root" ? visible : selectedSkill?.courses;
  useEffect(() => {
    if (focusCourseDetails.current) {
      courseDetails.current?.focus();
      focusCourseDetails.current = false;
    }
  }, [selectedCourse?.id]);

  const singleTrack = !university.length || !external.length;

  return (
    <div className={`learning-plan-tracks ${singleTrack ? "is-single-track" : ""}`}>
      <section className="learning-plan-track" aria-label="USM courses and electives">
        <h3>USM courses and electives</h3>
        {!university.length && <p className="muted">No USM courses in this view.</p>}
        {[...categories].map(([category, items]) => (
          <section className="learning-plan-course-group" key={category}>
            <h4>{category}</h4>
            {items.map(item => renderActivity(item.id))}
          </section>
        ))}
      </section>
      <section className="learning-plan-track" aria-label="External learning">
        <div className="learning-plan-track-heading">
          <h3>External learning</h3>
          <div className="segmented" role="group" aria-label="External learning view">
            <button type="button" aria-pressed={!showTree} onClick={() => setShowTree(false)}>List</button>
            <button type="button" aria-pressed={showTree} onClick={() => setShowTree(true)}>Skill tree</button>
          </div>
        </div>
        {!!external.length && (
          <label className="external-learning-search">
            Search external learning
            <input type="search" value={search} onChange={event => setSearch(event.target.value)} />
          </label>
        )}
        {!visible.length && <p className="muted">{external.length ? "No resources match your search." : "No external resources in this view."}</p>}
        {showTree && !!diagram.length && (
          <>
            <LearningTreeDiagram branches={diagram} selection={selection}
              onSelect={setSelection} onComplete={completeExternal} />
            {overview && (
              <section className="learning-tree-overview" aria-label="Selected branch">
                <h4>{selectedSkill?.label ?? "All external courses"}</h4>
                <ul>
                  {overview.map(item => (
                    <li key={item.id}>
                      <button type="button" className="button button-quiet"
                        onClick={() => {
                          focusCourseDetails.current = true;
                          setSelection({ kind: "course", id: item.id });
                        }}>
                        {item.name}{item.completed && " · Completed"}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {selectedCourse && (
              <div className="learning-tree-detail" tabIndex={-1} ref={courseDetails}>
                {renderActivity(selectedCourse.id)}
              </div>
            )}
          </>
        )}
        {!showTree && visible.map(item => renderActivity(item.id))}
      </section>
    </div>
  );
}
