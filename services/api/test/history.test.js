const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID, createHash } = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
process.env.CATALOGUE_PATH = path.join(__dirname, "fixtures/catalogue.json");
Object.assign(process.env, { AUTH_REQUIRED: "false", DATABASE_URL: "" });
const D = require("../src/domain");
const H = require("../src/history");
const store = require("../src/store");
const { app } = require("../src/application");

test("switching career saves unfinished choices and restores them on return", () => {
  const s = D.initial();
  s.profile = { ...s.profile, careerId: "software", courses: ["DEMO101"] };
  s.activities = { DEMO202: "Pending", DEMO201: "In Progress", "EXT-SQL": "Completed" };
  s.plan = [{ id: "DEMO202", order: 1, explanation: "Saved" }];
  s.planCareerId = "software";
  s.profile.careerId = "data";
  H.switchCareer(s, "software");
  assert.deepEqual(s.activities, { DEMO201: "In Progress", "EXT-SQL": "Completed" });
  assert.deepEqual(s.plan, []);
  assert.deepEqual(s.profile.courses, ["DEMO101"]);
  assert.deepEqual(s.careerHistory.map(row => [row.careerId, row.activities.map(a => a.id)]), [["software", ["DEMO202"]]]);

  s.profile.careerId = "software";
  H.switchCareer(s, "data", { keepInProgress: false });
  assert.equal(s.activities.DEMO202, "Pending");
  assert.equal(s.activities["EXT-SQL"], "Completed");
  assert.equal(s.activities.DEMO201, undefined);
  assert.deepEqual(s.plan.map(row => row.id), ["DEMO202"]);
  assert.equal(s.planNeedsUpdate, true);
  assert.deepEqual(s.careerHistory.map(row => [row.careerId, row.activities]), [
    ["data", [{ id: "DEMO201", name: D.itemById("DEMO201").name, status: "In Progress" }]],
  ]);
});

test("registered courses stay when in-progress choices are set aside", () => {
  const s = D.initial();
  s.profile.careerId = "software";
  s.activities = { DEMO201: "In Progress", DEMO202: "In Progress" };
  s.academicRecords = [{ courseId: "DEMO201", result: "in-progress" }];
  s.profile.careerId = "data";
  H.switchCareer(s, "software", { keepInProgress: false });
  assert.deepEqual(s.activities, { DEMO201: "In Progress" });
});

test("completed learning survives removal, but reversing a completion clears it", async t => {
  const session = randomUUID(), uid = "dev:" + session;
  const file = path.resolve(".local-data", createHash("sha256").update(uid).digest("hex") + ".json");
  await store.init();
  // A workspace saved before history existed.
  await store.update(uid, 0, async s => {
    s.profile = { ...s.profile, careerId: "software", courses: ["DEMO101"] };
    s.activities = { DEMO202: "Pending", "EXT-SQL": "Completed" };
    s.activityCompletedAt = { "EXT-SQL": "2026-11-20T00:00:00.000Z" };
  });
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  t.after(async () => {
    await new Promise(resolve => { server.close(resolve); server.closeAllConnections(); });
    await fs.rm(file, { force: true });
  });
  let s = await store.read(uid);
  async function send(method, route, body) {
    const response = await fetch(`http://127.0.0.1:${server.address().port}${route}`, {
      method, headers: { "Content-Type": "application/json", "x-dev-session": session },
      body: JSON.stringify({ ...body, revision: s.revision }),
    });
    const value = await response.json();
    assert.equal(response.status, 200, value.error);
    s = value;
  }
  await send("PUT", "/api/activities", { ids: ["DEMO202"] });
  assert.equal(s.activities["EXT-SQL"], undefined);
  assert.equal(s.learningHistory[0].id, "EXT-SQL");
  assert.equal(s.learningHistory[0].completedAt, "2026-11-20T00:00:00.000Z");
  assert.ok(s.learningHistory[0].removedAt);

  // Planning it again keeps the earlier record; completing it again makes it current.
  await store.update(uid, s.revision, async draft => { draft.activities["EXT-SQL"] = "Pending"; });
  s = await store.read(uid);
  await send("PUT", "/api/goal", { goal: { target: 2, weekStart: "2026-12-21" } });
  assert.ok(s.learningHistory[0].removedAt);
  await send("PATCH", "/api/activity", { id: "EXT-SQL", status: "Completed" });
  assert.equal(s.learningHistory[0].removedAt, undefined);
  await send("PATCH", "/api/activity", { id: "EXT-SQL", status: "Pending" });
  assert.equal(s.learningHistory, undefined);

  await send("PATCH", "/api/activity", { id: "DEMO202", status: "In Progress" });
  await send("PUT", "/api/profile", { profile: { ...s.profile, careerId: "data" }, keepInProgress: false });
  // Saving DEMO202 registered it, so switching goals keeps the course active.
  assert.deepEqual(s.activities, { DEMO202: "In Progress" });
  assert.equal(s.careerHistory[0].careerId, "software");
  await send("PUT", "/api/profile", { profile: { ...s.profile, careerId: "software" } });
  assert.equal(s.activities.DEMO202, "In Progress");
  // A new result keeps the plan and marks it out of date.
  await store.update(uid, s.revision, async draft => {
    draft.plan = [{ id: "DEMO202", order: 1, explanation: "Saved" }];
    draft.planCareerId = "software";
    draft.timetable = [{ course: "DEMO101", group: "A", day: "Monday", start: "09:00", end: "10:00" }];
  });
  s = await store.read(uid);
  const completed = D.catalog.courses.find(c => !s.profile.courses.includes(c.id) && c.id !== "DEMO202").id;
  await send("PUT", "/api/academic-records", { analyze: false,
    records: [{ courseId: completed, result: "passed", grade: "A", semester: null }] });
  assert.deepEqual(s.plan.map(row => row.id), ["DEMO202"]);
  assert.equal(s.planNeedsUpdate, true);
  // Saving the same semester keeps the timetable; a new semester starts empty.
  await send("PUT", "/api/profile", { profile: { ...s.profile, currentSemester: "1" } });
  assert.equal(s.timetable.length, 1);
  const first = s.semester;
  await send("PUT", "/api/profile", { profile: { ...s.profile, year: "2", currentSemester: "2" } });
  assert.equal(s.semester, first.replace(/1$/, "2"));
  assert.deepEqual(s.timetable, []);
  // A timetable saved under another term before this rule survives ordinary saves.
  await store.update(uid, s.revision, async draft => {
    draft.semester = first;
    draft.timetable = [{ course: "DEMO101", group: "A", day: "Monday", start: "09:00", end: "10:00", semester: first }];
  });
  s = await store.read(uid);
  await send("PUT", "/api/profile", { profile: s.profile });
  assert.equal(s.semester, first);
  assert.equal(s.timetable.length, 1);
  await send("POST", "/api/profile/reset", {});
  assert.equal(s.careerHistory, undefined);
  assert.equal(s.learningHistory, undefined);
});
