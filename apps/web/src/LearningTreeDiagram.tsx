import { useEffect, useId, useRef } from "react";
import { Icon } from "./Icon";

export type TreeSelection = { kind: "root" | "skill" | "course"; id: string };
type CourseNode = { id: string; name: string; completed?: boolean };
type Branch = { id: string; label: string; courses: CourseNode[] };
type NodeProps = {
  node: TreeSelection;
  label: string;
  x: number;
  y: number;
  selected: boolean;
  completed?: boolean;
  onSelect: (node: TreeSelection) => void;
  onComplete?: () => void;
};

function TreeNode({ node, label, x, y, selected, completed, onSelect, onComplete }: NodeProps) {
  return (
    <button
      type="button"
      className={`learning-tree-node learning-tree-${node.kind}${completed ? " is-completed" : ""}`}
      style={{ left: x, top: y }}
      aria-pressed={selected}
      aria-label={completed ? `${label}, completed` : label}
      title={label}
      onClick={() => onSelect(node)}
      onDoubleClick={completed ? undefined : onComplete}
    >
      <span className="learning-tree-circle">
        <Icon name={completed ? "check" : node.kind === "skill" ? "analysis" : "plan"} />
      </span>
      <span className="learning-tree-label">{label}</span>
    </button>
  );
}

export default function LearningTreeDiagram({ branches, selection, onSelect, onComplete }: {
  branches: Branch[];
  selection: TreeSelection | null;
  onSelect: (node: TreeSelection) => void;
  onComplete: (id: string) => void;
}) {
  const arrowId = useId();
  const scroll = useRef<HTMLDivElement>(null);
  const columnWidth = 134;
  let columns = 0;
  const diagram = branches.filter(branch => branch.courses.length).map(branch => {
    const leaves = branch.courses.map(course => ({ course, x: (columns++ + 0.5) * columnWidth }));
    return { ...branch, leaves, x: (leaves[0].x + leaves[leaves.length - 1].x) / 2 };
  });
  const width = columns * columnWidth;
  useEffect(() => {
    const region = scroll.current;
    if (region) region.scrollLeft = (region.scrollWidth - region.clientWidth) / 2;
  }, [width]);

  function isSelected(kind: TreeSelection["kind"], id: string) {
    return selection?.kind === kind && selection.id === id;
  }
  // Circle centres are 24px below the node's top. Clip each edge to their 24px radius.
  function connection(fromX: number, fromTop: number, toX: number, toTop: number) {
    const deltaX = toX - fromX;
    const deltaY = toTop - fromTop;
    const distance = Math.hypot(deltaX, deltaY);
    const insetX = deltaX / distance * 24;
    const insetY = deltaY / distance * 24;
    return `M${fromX + insetX} ${fromTop + 24 + insetY} L${toX - insetX} ${toTop + 24 - insetY}`;
  }

  return (
    <div ref={scroll} className="learning-skill-scroll" role="region" aria-label="External skill diagram" tabIndex={0}>
      <div className="learning-skill-tree" style={{ width }}>
        <svg className="learning-skill-edges" viewBox={`0 0 ${width} 438`} aria-hidden="true">
          <defs>
            <marker id={arrowId} viewBox="0 0 8 8" refX="8" refY="4" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M0 0L8 4L0 8Z" fill="currentColor" />
            </marker>
          </defs>
          {diagram.map(branch => (
            <g key={branch.id} fill="none" stroke="currentColor" strokeWidth="1.5" markerEnd={`url(#${arrowId})`}>
              <path d={connection(width / 2, 16, branch.x, 134)} />
              {branch.leaves.map(({ course, x }) => (
                <path key={course.id} d={connection(branch.x, 134, x, 292)} />
              ))}
            </g>
          ))}
        </svg>
        <TreeNode node={{ kind: "root", id: "" }} label="External learning" x={width / 2} y={16}
          selected={isSelected("root", "")} onSelect={onSelect} />
        {diagram.map(branch => (
          <div key={branch.id}>
            <TreeNode node={{ kind: "skill", id: branch.id }} label={branch.label} x={branch.x} y={134}
              selected={isSelected("skill", branch.id)} onSelect={onSelect} />
            {branch.leaves.map(({ course, x }) => (
              <TreeNode key={course.id} node={{ kind: "course", id: course.id }} label={course.name}
                x={x} y={292} completed={course.completed} selected={isSelected("course", course.id)}
                onSelect={onSelect} onComplete={() => onComplete(course.id)} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
