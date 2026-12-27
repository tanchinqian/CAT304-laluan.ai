import { useEffect, useRef } from "react";
import { Icon } from "./Icon";

export type CompletedUsmEntry = {
  id: string;
  name: string;
  description: string;
  credits?: number;
  synthetic?: boolean;
  grade: string | null;
  year: string;
  category?: string;
  skills: string[];
  outcomes: string[];
  source: string;
};

export type CompletedExternalEntry = {
  id: string;
  name: string;
  description: string;
  provider: string;
  durationHours?: number | null;
  completedAt?: string;
  url?: string;
  skills: string[];
  source: string;
};

type Props = {
  activeTab: "usm" | "external";
  onTabChange: (tab: "usm" | "external") => void;
  usmCourses: CompletedUsmEntry[];
  externalCourses: CompletedExternalEntry[];
  skillName: (id: string) => string;
  formatDate: (iso: string) => string;
  onOpenAcademicProfile: () => void;
  onOpenLearningPlan: () => void;
  onClose: () => void;
};

export default function CompletedCoursesModal({
  activeTab,
  onTabChange,
  usmCourses,
  externalCourses,
  skillName,
  formatDate,
  onOpenAcademicProfile,
  onOpenLearningPlan,
  onClose,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    const opener = document.activeElement as HTMLElement | null;
    if (dialog && !dialog.open) dialog.showModal();
    closeButtonRef.current?.focus();
    return () => {
      if (dialog?.open) dialog.close();
      if (opener?.isConnected && opener.getClientRects().length) {
        opener.focus({ preventScroll: true });
      }
    };
  }, []);

  const officialCredits = usmCourses
    .filter((c) => !c.synthetic)
    .reduce((sum, c) => sum + (c.credits || 0), 0);
  const demoCredits = usmCourses
    .filter((c) => c.synthetic)
    .reduce((sum, c) => sum + (c.credits || 0), 0);

  return (
    <dialog
      ref={dialogRef}
      className="completed-modal panel"
      aria-labelledby="completed-modal-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const focusable = Array.from(
          dialogRef.current?.querySelectorAll<HTMLElement>(
            'button:not(:disabled), a[href], summary, [tabindex="0"]',
          ) ?? [],
        ).filter((el) => el.getClientRects().length > 0);
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }}
    >
      <div className="completed-modal-header">
        <div>
          <h2 id="completed-modal-title">
            {activeTab === "usm" ? "Completed USM courses" : "Completed external courses"}
          </h2>
          <p className="completed-modal-subtitle">
            {activeTab === "usm"
              ? usmCourses.length
                ? `${usmCourses.length} ${usmCourses.length === 1 ? "course" : "courses"} recorded · ${officialCredits} USM credits${demoCredits ? ` · ${demoCredits} demo credits` : ""}`
                : "No completed USM courses recorded yet"
              : externalCourses.length
                ? `${externalCourses.length} ${externalCourses.length === 1 ? "external course" : "external courses"} completed · self-reported`
                : "No completed external courses recorded yet"}
          </p>
        </div>
        <button
          ref={closeButtonRef}
          type="button"
          className="icon-button"
          aria-label="Close completed courses dialog"
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      </div>

      <div className="underline-tabs completed-modal-tabs" role="tablist" aria-label="Completed learning category">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "usm"}
          className={`underline-tab${activeTab === "usm" ? " active" : ""}`}
          onClick={() => onTabChange("usm")}
        >
          USM courses <span className="underline-tab-count">{usmCourses.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "external"}
          className={`underline-tab${activeTab === "external" ? " active" : ""}`}
          onClick={() => onTabChange("external")}
        >
          External courses <span className="underline-tab-count">{externalCourses.length}</span>
        </button>
      </div>

      <div className="completed-modal-body" role="tabpanel">
        {activeTab === "usm" ? (
          usmCourses.length ? (
            <ul className="completed-course-list">
              {usmCourses.map((course) => (
                <li className="completed-course-card" key={course.id}>
                  <div className="completed-course-head">
                    <div className="completed-course-title">
                      <span className="code-chip">{course.id}</span>
                      <strong>{course.name}</strong>
                    </div>
                    <div className="completed-course-pills">
                      <span className="coursework-pill is-passed">
                        {course.grade || "Passed"}
                      </span>
                      {course.year && (
                        <span className="coursework-pill coursework-year-pill">
                          Year {course.year}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="completed-course-meta">
                    {course.credits != null && (
                      <span>
                        {course.credits} {course.synthetic ? "demo credits" : "credits"}
                      </span>
                    )}
                    {course.category && (
                      <span>{course.category.replace("field-elective", "Field elective")}</span>
                    )}
                  </div>
                  {!!course.skills.length && (
                    <div className="skill-tags">
                      {course.skills.map((id) => (
                        <span key={id}>{skillName(id)}</span>
                      ))}
                    </div>
                  )}
                  <details className="resource-details completed-course-details">
                    <summary>Course details &amp; outcomes</summary>
                    <div className="detail-body">
                      {course.description && <p>{course.description}</p>}
                      {!!course.outcomes.length && (
                        <>
                          <p className="muted">Course learning outcomes</p>
                          {course.outcomes.map((outcome, index) => (
                            <blockquote key={index}>{outcome}</blockquote>
                          ))}
                        </>
                      )}
                      {course.source && <p className="source">Source: {course.source}</p>}
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          ) : (
            <div className="empty-state state-card state-card--empty">
              <span className="state-icon-badge" aria-hidden="true">
                <Icon name="profile" />
              </span>
              <h3>No completed USM courses yet</h3>
              <p>
                Record your passed USM courses and grades in Academic Profile to track earned credits and skill coverage.
              </p>
              <button
                type="button"
                className="button button-secondary"
                onClick={() => {
                  onClose();
                  onOpenAcademicProfile();
                }}
              >
                Open Academic Profile <Icon name="arrow" />
              </button>
            </div>
          )
        ) : externalCourses.length ? (
          <ul className="completed-course-list">
            {externalCourses.map((resource) => (
              <li className="completed-course-card" key={resource.id}>
                <div className="completed-course-head">
                  <div className="completed-course-title">
                    <strong>{resource.name}</strong>
                  </div>
                  <span className="coursework-pill is-passed">Completed</span>
                </div>
                <div className="completed-course-meta">
                  <span>{resource.provider}</span>
                  {resource.durationHours != null && <span>{resource.durationHours.toFixed(2)} h</span>}
                  {resource.completedAt && (
                    <span>Completed {formatDate(resource.completedAt)}</span>
                  )}
                </div>
                {!!resource.skills.length && (
                  <div className="skill-tags">
                    {resource.skills.map((id) => (
                      <span key={id}>{skillName(id)}</span>
                    ))}
                  </div>
                )}
                <details className="resource-details completed-course-details">
                  <summary>Resource details</summary>
                  <div className="detail-body">
                    {resource.description && <p>{resource.description}</p>}
                    {resource.url && (
                      <p>
                        <a href={resource.url} target="_blank" rel="noreferrer">
                          Open {resource.provider} resource <Icon name="arrow" />
                        </a>
                      </p>
                    )}
                    {resource.source && <p className="source">Source: {resource.source}</p>}
                  </div>
                </details>
              </li>
            ))}
          </ul>
        ) : (
          <div className="empty-state state-card state-card--empty">
            <span className="state-icon-badge" aria-hidden="true">
              <Icon name="plan" />
            </span>
            <h3>No completed external courses yet</h3>
            <p>
              Complete external modules in your Learning Plan to track self-reported progress alongside USM courses.
            </p>
            <button
              type="button"
              className="button button-secondary"
              onClick={() => {
                onClose();
                onOpenLearningPlan();
              }}
            >
              Open Learning Plan <Icon name="arrow" />
            </button>
          </div>
        )}
      </div>

      <div className="completed-modal-footer">
        <button
          type="button"
          className="button button-quiet"
          onClick={() => {
            onClose();
            if (activeTab === "usm") onOpenAcademicProfile();
            else onOpenLearningPlan();
          }}
        >
          {activeTab === "usm" ? "Manage in Academic Profile" : "Open Learning Plan"}{" "}
          <Icon name="arrow" />
        </button>
      </div>
    </dialog>
  );
}
