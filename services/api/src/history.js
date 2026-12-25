// Career and completed-learning history kept inside the student's workspace.
const D = require("./domain");
const P = require("./learning-planning");

// Call after `s.profile` changes. Unfinished choices and the plan are stored
// with the career being left, and brought back when the student returns to it.
// Completed learning, registered courses and snapshots are never moved.
function switchCareer(s, previousId, { keepInProgress = true } = {}) {
  const nextId = D.careerIdFor(s.profile);
  if (nextId === previousId) return;
  const history = (s.careerHistory || []).filter(row => row.careerId !== previousId);
  if (previousId) {
    const registered = new Set((s.academicRecords || [])
      .filter(row => row.result === "in-progress").map(row => row.courseId));
    const saved = Object.entries(s.activities).flatMap(([id]) => {
      const status = P.activityStatus(s, id);
      if (status === "Completed" || registered.has(id) || (status === "In Progress" && keepInProgress)) return [];
      return [{ id, name: D.itemById(id)?.name || id, status }];
    });
    const plan = !s.planCareerId || s.planCareerId === previousId ? s.plan : [];
    if (saved.length || plan.length || s.snapshots.some(row => row.careerId === previousId))
      history.push({
        careerId: previousId,
        endedAt: new Date().toISOString(),
        activities: saved,
        plan,
        ...(plan.length && s.planGeneration ? { planGeneration: s.planGeneration } : {}),
      });
    for (const { id } of saved) delete s.activities[id];
  }
  s.plan = [];
  delete s.planGeneration;
  delete s.planCareerId;
  s.planNeedsUpdate = false;
  s.planStatus = "Not generated";
  const returning = nextId && history.find(row => row.careerId === nextId);
  if (returning) {
    for (const { id, status } of returning.activities)
      if (D.itemById(id) && !Object.hasOwn(s.activities, id)) s.activities[id] = status;
    s.plan = returning.plan.filter(row => Object.hasOwn(s.activities, row.id));
    if (s.plan.length) {
      s.planCareerId = nextId;
      if (returning.planGeneration) s.planGeneration = returning.planGeneration;
      s.planNeedsUpdate = true;
      s.planStatus = "Awaiting refresh";
    }
  }
  s.careerHistory = history.filter(row => row.careerId !== nextId);
}

// Keep a copy of each completed activity, so removing it from the plan or
// retiring it from the catalogue does not erase that it was learned.
// Reversing a completion removes the copy.
function syncLearning(s) {
  const rows = new Map((s.learningHistory || []).map(row => [row.id, row]));
  for (const id of Object.keys(s.activities)) {
    if (P.activityStatus(s, id) !== "Completed") {
      // A course removed after completion may be planned again; keep its record.
      if (!rows.get(id)?.removedAt) rows.delete(id);
      continue;
    }
    const item = D.itemById(id);
    const { removedAt, ...kept } = rows.get(id) || {};
    const completedAt = s.activityCompletedAt?.[id] || kept.completedAt;
    rows.set(id, {
      ...kept,
      id,
      name: item?.name || kept.name || id,
      kind: item?.kind || kept.kind || "external",
      ...(completedAt ? { completedAt } : {}),
    });
  }
  const completed = new Set(D.completedLearning(s));
  for (const [id, row] of rows) {
    if (completed.has(id)) delete row.removedAt;
    else row.removedAt ||= new Date().toISOString();
  }
  if (rows.size) s.learningHistory = [...rows.values()];
  else delete s.learningHistory;
}

module.exports = { switchCareer, syncLearning };
