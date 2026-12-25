import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "./Icon";
import LearningTreeDiagram, { type TreeSelection } from "./LearningTreeDiagram";

type StudyItem = { id: string; name: string; provider?: string; skills: string[]; completed?: boolean };
type Props = {
  university: { item: StudyItem; category: string }[];
  external: StudyItem[];
  missingSkills: string[];
  analysed: boolean;
  skillName: (id: string) => string;
  renderActivity: (id: string) => ReactNode;
  completeExternal: (id: string) => void;
  completedColumn: ReactNode;
};

export default function LearningPlanTracks({
  university, external, missingSkills, analysed, skillName, renderActivity, completeExternal, completedColumn,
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
    id, courses, label: id ? skillName(id) : analysed ? "Other skills" : "Skills shown after analysis",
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

  const categoryOrder = [
    "Core courses",
    "Specialisation courses",
    "Field electives",
    "Other USM courses",
  ];
  const orderedCategories = [...categories].sort(
    ([a], [b]) =>
      (categoryOrder.indexOf(a) === -1 ? 99 : categoryOrder.indexOf(a)) -
      (categoryOrder.indexOf(b) === -1 ? 99 : categoryOrder.indexOf(b)),
  );

  return (
    <div className={`learning-plan-tracks${university.length ? "" : " no-usm"}`}>
      <section className="learning-plan-track track-card track-card--usm" aria-label="USM courses and electives">
        <div className="learning-plan-track-heading">
          <div className="track-heading-copy">
            <h3>USM courses and electives</h3>
          </div>
          <span className="badge">{university.length} {university.length === 1 ? "course" : "courses"}</span>
        </div>
        {!university.length && <div className="muted track-empty-note"><Icon name="profile" />No active USM courses.</div>}
        {!!university.length && (
          <div className="track-scroll" role="region" aria-label="USM course list" tabIndex={0}>
            {orderedCategories.map(([category, items]) => (
              <section
                className="learning-plan-course-group"
                data-category={category.toLowerCase().replace(/\s+/g, "-")}
                key={category}
              >
                <div className="track-group-heading">
                  <h4>{category}</h4>
                  <span className="badge">{items.length}</span>
                </div>
                <div className="track-activity-list">
                  {items.map(item => renderActivity(item.id))}
                </div>
              </section>
            ))}
          </div>
        )}
      </section>
      <section className="learning-plan-track track-card track-card--external" aria-label="External learning">
        <div className="learning-plan-track-heading">
          <div className="track-heading-copy">
            <h3>External learning</h3>
          </div>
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
        {!visible.length && <div className="muted track-empty-note"><Icon name={external.length ? "search" : "recommendations"} />{external.length ? "No resources match your search." : "No active external courses."}</div>}
        {showTree && !!diagram.length && (
          <div className="track-tree">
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
          </div>
        )}
        {!showTree && !!visible.length && (
          <div className="track-activity-list track-scroll" role="region" aria-label="External course list" tabIndex={0}>
            {visible.map(item => renderActivity(item.id))}
          </div>
        )}
      </section>
      {completedColumn}
    </div>
  );
}
