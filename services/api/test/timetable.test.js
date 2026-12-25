const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID, createHash } = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");

Object.assign(process.env, { AUTH_REQUIRED: "false", DATABASE_URL: "" });
delete process.env.CATALOGUE_PATH;

const D = require("../src/domain");
const { validateTimetable, conflicts } = D;
const { normalizeCourseName, slotsOverlap } = require("../../../shared/timetable.mjs");
const { app } = require("../src/application");
const store = require("../src/store");
const { inputVersion } = require("../src/nlp-mappings");

test("timetable keys match equivalent names without changing saved spelling", () => {
  assert.equal(normalizeCourseName("  ＣＣＡ２０１ "), "cca201");
  assert.equal(normalizeCourseName(" Operating\t  Systems "), "operating systems");
  const row = { course: "Operating Systems", group: "A", day: "Monday", start: "09:00", end: "11:00" };
  assert.equal(validateTimetable([row], "2026/27-1")[0].course, row.course);
});

test("class and study slots overlap symmetrically and ignore incomplete days", () => {
  const slot = { day: "Monday", start: "09:00", end: "11:00" };
  const next = { ...slot, start: "11:00", end: "12:00" };
  assert.equal(slotsOverlap(slot, next), false);
  assert.equal(slotsOverlap(next, slot), false);
  assert.equal(slotsOverlap(slot, { ...next, start: "10:59" }), true);
  assert.equal(slotsOverlap({ ...next, start: "10:59" }, slot), true);
  assert.equal(slotsOverlap({ ...slot, day: "" }, { ...slot, day: "" }), false);
});

test("timetable checks overlaps within each semester, allowing boundaries and different days", () => {
  const row = { course: "CCA101", group: "A", day: "Monday", start: "08:00", end: "08:50" };
  for (const other of [
    row,
    { ...row, start: "08:30", end: "09:00" },
    { ...row, start: "07:00", end: "10:00" },
  ]) assert.throws(() => validateTimetable([row, other], "2026/27-1"), /overlap/);
  assert.equal(validateTimetable([row, { ...row, start: "08:50", end: "09:50" }], "2026/27-1").length, 2);
  assert.equal(validateTimetable([row, { ...row, day: "Tuesday" }], "2026/27-1").length, 2);
  const nextSemester = validateTimetable([
    { ...row, semester: "2026/27-1" },
    { ...row, course: "CCA201", semester: "2026/27-2" },
  ], "2026/27-1");
  assert.deepEqual(nextSemester.map(session => session.semester), ["2026/27-1", "2026/27-2"]);
  assert.throws(() => validateTimetable([
    { ...row, semester: "2026/27-2" },
    { ...row, course: "CCA201", semester: "2026/27-2" },
  ], "2026/27-1"), /overlap/);
});

test("validateTimetable accepts an empty array and empty timetable is never clash-free", () => {
  assert.deepEqual(validateTimetable([], "2026/27-2"), []);
  assert.throws(() => validateTimetable([], ""), /semester/i);
  const sampleCourse = {
    id: "CCA202",
    kind: "course",
    offerings: [
      {
        semester: "2026/27-1",
        group: "L1",
        sessions: [{ day: "Monday", start: "09:00", end: "10:00" }],
      },
    ],
  };
  const checked = conflicts(sampleCourse, { semester: "2026/27-1", timetable: [] }, "2026/27-1");
  assert.deepEqual(checked, [
    { group: "L1", status: "Timetable not checked", overlaps: [] },
  ]);
});

test("PUT /api/timetable resets sessions while preserving unrelated student data, isolation and revision checks", async () => {
  let server;
  const idA = randomUUID(), uidA = "dev:" + idA;
  const idB = randomUUID(), uidB = "dev:" + idB;
  const fileFor = (uid) =>
    path.resolve(".local-data", createHash("sha256").update(uid).digest("hex") + ".json");
  try {
    await store.init();
    const initialSessionsA = [
      { course: "CCA202", group: "L1", day: "Monday", start: "09:00", end: "10:50", semester: "2026/27-2" },
      { course: "CKC211", group: "T1", day: "Wednesday", start: "14:00", end: "15:50", semester: "2026/27-2" },
    ];
    const initialSessionsB = [
      { course: "CCA101", group: "L2", day: "Tuesday", start: "10:00", end: "11:50", semester: "2026/27-1" },
    ];
    const role = D.catalog.careers.find((r) => r.id === "software");
    await store.update(uidA, 0, async (s) => {
      s.profile = {
        programme: "US6481003",
        year: "2",
        currentSemester: "2",
        careerId: "software",
        courses: ["CCA101", "CCA102"],
      };
      s.academicRecords = [
        { courseId: "CCA101", result: "passed", grade: "A", semester: "2025/26-1", provenance: "student-reported" },
      ];
      s.nlpMappings = {
        careerId: "software",
        version: "timetable-reset-fixture",
        inputVersion: inputVersion(role),
        courses: {
          CCA101: [{ skillId: "programming", method: "phrase", score: 1, evidence: "fixture" }],
          "MS-GIT-INTRO": [{ skillId: "version-control", method: "phrase", score: 1, evidence: "fixture" }],
        },
      };
      s.analysis = D.coverage(s);
      s.activities = { "MS-GIT-INTRO": "In Progress" };
      s.plan = [{ id: "MS-GIT-INTRO", order: 1, explanation: "Keep saved plan" }];
      s.planCareerId = "software";
      s.weeklyGoal = { target: 3, weekStart: "2026-12-21" };
      s.semester = "2026/27-2";
      s.timetable = initialSessionsA;
      s.planning = {
        weeks: 6,
        otherCredits: 3,
        blocks: [{ day: "Friday", start: "10:00", end: "12:00" }],
        estimates: { "MS-GIT-INTRO": 4 },
        timetableConfirmed: true,
        readyExternal: [],
        provenance: "student-reported",
      };
    });
    await store.update(uidB, 0, async (s) => {
      s.semester = "2026/27-1";
      s.timetable = initialSessionsB;
    });

    server = app.listen(0, "127.0.0.1");
    await new Promise((r) => server.once("listening", r));
    const base = "http://127.0.0.1:" + server.address().port;
    const call = async (session, route, method = "GET", body) => {
      const res = await fetch(base + route, {
        method,
        headers: { "Content-Type": "application/json", "x-dev-session": session },
        body: body ? JSON.stringify(body) : undefined,
      });
      return { status: res.status, data: await res.json() };
    };

    const beforeA = (await call(idA, "/api/workspace")).data;
    assert.equal(beforeA.timetable.length, 2);
    assert.equal(beforeA.planning.timetableConfirmed, true);

    // Stale revision must be rejected with 409 and preserve saved timetable.
    const stale = await call(idA, "/api/timetable", "PUT", {
      semester: beforeA.semester,
      timetable: [],
      revision: beforeA.revision - 1,
    });
    assert.equal(stale.status, 409);
    assert.equal((await store.read(uidA)).timetable.length, 2);

    // Reset timetable with current revision.
    const reset = await call(idA, "/api/timetable", "PUT", {
      semester: beforeA.semester,
      timetable: [],
      revision: beforeA.revision,
    });
    assert.equal(reset.status, 200, reset.data.error);
    assert.deepEqual(reset.data.timetable, []);
    assert.equal(reset.data.semester, "2026/27-2");
    assert.equal(reset.data.planning.timetableConfirmed, false);
    assert.equal(reset.data.roadmap.status, "draft");
    assert.ok(
      reset.data.roadmap.reasons.some((r) => /Confirm your saved timetable/i.test(r)),
      "Roadmap should require timetable confirmation after reset",
    );

    // Unrelated student data is preserved.
    assert.deepEqual(reset.data.profile, beforeA.profile);
    assert.deepEqual(reset.data.academicRecords, beforeA.academicRecords);
    assert.deepEqual(reset.data.analysis, beforeA.analysis);
    assert.deepEqual(reset.data.activities, beforeA.activities);
    assert.deepEqual(reset.data.plan.map((p) => p.id), ["MS-GIT-INTRO"]);
    assert.deepEqual(reset.data.weeklyGoal, beforeA.weeklyGoal);
    assert.deepEqual(reset.data.planning.blocks, beforeA.planning.blocks);
    assert.deepEqual(reset.data.planning.estimates, beforeA.planning.estimates);

    // Persists across reload.
    const reloadedA = (await call(idA, "/api/workspace")).data;
    assert.deepEqual(reloadedA.timetable, []);
    assert.equal(reloadedA.semester, "2026/27-2");
    assert.equal(reloadedA.planning.timetableConfirmed, false);

    // Another student's workspace is unaffected.
    const reloadedB = (await call(idB, "/api/workspace")).data;
    assert.deepEqual(reloadedB.timetable, initialSessionsB);

    // Resetting an already-empty timetable succeeds cleanly.
    const emptyAgain = await call(idA, "/api/timetable", "PUT", {
      semester: reloadedA.semester,
      timetable: [],
      revision: reloadedA.revision,
    });
    assert.equal(emptyAgain.status, 200);
    assert.deepEqual(emptyAgain.data.timetable, []);

    // Adding and saving a new class after reset works.
    const added = await call(idA, "/api/timetable", "PUT", {
      semester: emptyAgain.data.semester,
      timetable: [{ course: "CCA203", group: "L1", day: "Thursday", start: "10:00", end: "11:50" }],
      revision: emptyAgain.data.revision,
    });
    assert.equal(added.status, 200, added.data.error);
    assert.equal(added.data.timetable.length, 1);
    assert.equal(added.data.timetable[0].course, "CCA203");
  } finally {
    if (server) await new Promise((r) => server.close(r));
    await fs.rm(fileFor(uidA), { force: true });
    await fs.rm(fileFor(uidB), { force: true });
  }
});
