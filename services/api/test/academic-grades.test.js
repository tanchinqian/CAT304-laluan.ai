const { test } = require("node:test");
const assert = require("node:assert/strict");
const P = require("../src/learning-planning");
const { academicGrades, resultForGrade } = require("../../../shared/academic-grades.mjs");

test("new low grades grant no credit or prerequisite clearance, while saved outcomes persist", () => {
  const catalog = {
    courses: [{ id: "A" }, { id: "B" }],
    programmes: [{ id: "P", requirements: [{ courseId: "A", credits: 3 }, { courseId: "B", credits: 3 }] }],
  };
  const dependent = {
    id: "B", kind: "course",
    academicRules: { P: { reviewStatus: "approved", prerequisites: [{ courseId: "A", relation: "before" }] } },
  };
  const state = { profile: { programme: "P", courses: ["A"] }, activities: { A: "Completed" }, plan: [] };
  for (const grade of academicGrades) {
    const result = ["C-", "D+", "D", "D-"].includes(grade) ? "unknown" : grade === "F" ? "failed" : "passed";
    assert.equal(resultForGrade(grade), result);
    state.academicRecords = P.validateRecords([{ courseId: "A", result: grade === "F" ? "failed" : "passed", grade }], catalog, "P");
    assert.equal(state.academicRecords[0].result, result);
    assert.equal(P.credits(state, catalog).earned, result === "passed" ? 3 : 0);
    assert.equal(P.eligibility(dependent, state, catalog).status === "ineligible", result !== "passed");
    if (result === "unknown") assert.equal(P.activityStatus(state, "A"), "Pending");
  }
  const legacy = [{ courseId: "A", result: "passed", grade: "D" }];
  state.academicRecords = P.validateRecords([{ ...legacy[0], semester: "2026/27-1" }], catalog, "P", legacy);
  assert.equal(P.credits(state, catalog).earned, 3);
  assert.equal(state.academicRecords[0].result, "passed");
});
