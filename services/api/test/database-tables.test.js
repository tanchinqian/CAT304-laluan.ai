// The mapping tests always run. The PostgreSQL tests need a disposable server:
// TEST_DATABASE_URL=postgresql://user:password@localhost:5432/disposable npm test
// They work inside their own temporary schema and remove it afterwards.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { Pool } = require("pg");
const adminUrl = process.env.TEST_DATABASE_URL;
const schema = "laluan_test_" + randomUUID().replaceAll("-", "");
process.env.DATABASE_URL = adminUrl || "";
process.env.PGOPTIONS = `-c search_path=${schema}`;
const D = require("../src/domain");
const { toRows, fromRows } = require("../src/workspace-tables");

const day = n => new Date(Date.UTC(2026, 11, n, 8, 30, 15, 123)).toISOString();
// A workspace that uses every saved field.
function fullWorkspace() {
  return {
    ...D.initial(), revision: 7, updatedAt: day(20),
    profile: { programme: "US6481002", year: "3", currentSemester: "1", careerId: "software", careerTitle: "Software developer",
      courses: ["CCA101", "CCA102", "CKC111"], courseYears: { CCA101: "1" } },
    semester: "2026/27-1", analysisStatus: "Current NLP matches", planStatus: "Gemini plan", planNeedsUpdate: true,
    academicRecords: [
      { courseId: "CCA101", result: "passed", grade: "A-", semester: "2025/26-1", provenance: "student-reported" },
      { courseId: "CCA201", result: "in-progress", grade: null, semester: null, provenance: "student-reported" },
      { courseId: "CKS121", result: "failed", grade: "F", semester: "2025/26-2", provenance: "student-reported" }],
    activities: { CCA201: "In Progress", "EXT-SQL": "Completed", "OL-COMPUTATIONAL-THINKING": "Pending" },
    activityCompletedAt: { "EXT-SQL": day(2) },
    plan: [{ id: "OL-COMPUTATIONAL-THINKING", order: 1, explanation: "First; it's a \"base\"." }, { id: "CCA201", order: 3, explanation: "Next." }],
    analysis: { careerId: "software", covered: ["sql"], missing: ["python", "api"], required: 3, score: 33,
      sources: { sql: [{ id: "EXT-SQL", name: "SQL", kind: "external", evidence: ["Use {braces}, commas"], matches: [{ skillId: "sql", similarity: 0.81 }] }] },
      mappingVersion: "v1", date: day(3) },
    nlpMappings: { careerId: "software", version: "v1", inputVersion: "i1", configuration: { threshold: 0.55 },
      courses: { "EXT-SQL": [{ skillId: "sql", similarity: 0.81 }] }, comparisons: { "EXT-SQL": [{ skill: "SQL", semanticSimilarity: null }] } },
    snapshots: [{ date: day(1), careerId: "software", score: 0, covered: 0, reason: "Analysis requested" },
      { date: day(3), careerId: "software", score: 33, covered: 1, reason: "Activity completion updated" }],
    timetable: [{ course: "CCA201", group: "", day: "Monday", start: "09:00", end: "11:00", semester: "2026/27-1" },
      { course: "SQL practice", group: "Self-study", day: "Friday", start: "22:30", end: "23:59", semester: "2026/27-1" }],
    planning: { weeks: 14, otherCredits: 2.5, blocks: [{ day: "Sunday", start: "09:00", end: "12:00" }], estimates: { "EXT-SQL": 3.5 },
      timetableConfirmed: true, readyExternal: ["EXT-SQL"], provenance: "student-reported" },
    learningHistory: [{ id: "EXT-SQL", name: "SQL", kind: "external", completedAt: day(2) },
      { id: "CKC112", name: "Object-Oriented Programming", kind: "course", completedAt: day(4), removedAt: day(5) }],
    careerHistory: [{ careerId: "data", endedAt: day(1), activities: [{ id: "EXT-SQL", name: "SQL", status: "Pending" }],
      plan: [{ id: "EXT-SQL", order: 1, explanation: "Old." }], planGeneration: { model: "m" } }],
    candidates: { matches: [], embeddingAvailable: true, note: "n" }, planCareerId: "software", planGeneration: { model: "m", at: day(3) },
    relatedProfiles: { status: "ready", query: "x", profiles: [] }, careerSourceCandidates: [], careerRetrievalStatus: "ok",
    careerRetrievalOutcome: "matched_catalogue", careerRetrievalQuery: "Software", careerRetrievalCached: true, catalogueChanged: false,
    weeklyGoal: { target: 3, weekStart: "2026-12-28" }, quizAttempts: [{ activityId: "EXT-SQL", answer: 1, correct: true }],
    academicRecordHistory: { US6481003: [] }, planFailureHint: "Retry", previousCatalogue: { plan: [] },
    retrievedCareer: { canonicalTitle: "Older profile without a version", skills: [] },
  };
}
const saved = state => JSON.parse(JSON.stringify(state));

test("a workspace split into table rows is rebuilt without losing a field", () => {
  for (const state of [fullWorkspace(), D.initial()])
    assert.deepEqual(fromRows(toRows("a", state)), saved(state));
});

test("student data in PostgreSQL tables", { skip: !adminUrl && "Set TEST_DATABASE_URL to a disposable PostgreSQL server." }, async t => {
  const admin = new Pool({ connectionString: adminUrl, options: "-c search_path=public" });
  await admin.query(`CREATE SCHEMA "${schema}"`);
  const store = require("../src/store"), { pool } = store;
  const count = async (table, uid) => Number((await pool.query(`SELECT count(*) FROM ${table} WHERE user_id = $1`, [uid])).rows[0].count);
  const fill = async (uid, state = fullWorkspace()) => {
    await store.update(uid, 0, s => { for (const key of Object.keys(s)) delete s[key]; Object.assign(s, state, { revision: 0 }); });
  };
  t.after(async () => { await pool.end(); await admin.query(`DROP SCHEMA "${schema}" CASCADE`); await admin.end(); });

  // Workspaces saved by the earlier version, before the new tables exist.
  await pool.query("CREATE TABLE student_state (uid TEXT PRIMARY KEY, state JSONB NOT NULL)");
  const retired = { ...D.initial(), revision: 4, profile: { ...D.initial().profile, programme: "US6481002" }, activities: { "OLD-1": "Completed" },
    activityCompletedAt: { "OLD-1": day(1) }, learningHistory: [{ id: "OLD-1", name: "Retired lesson", kind: "external", completedAt: day(1) }],
    snapshots: [{ date: day(1), careerId: "old-career", score: 10, covered: 1, reason: "r" }] };
  const earlier = { ...D.initial(), catalogueEdition: "SAMPLE", profile: { programme: "Computing", year: "2", careerId: "", courses: ["DEMO101"] } };
  for (const [uid, state] of Object.entries({ full: fullWorkspace(), retired, earlier }))
    await pool.query("INSERT INTO student_state VALUES ($1, $2)", [uid, state]);

  await t.test("copies old workspaces once and keeps the originals", async () => {
    await Promise.all([store.init(), require("../src/database-setup").setUp(pool)]);
    assert.deepEqual(await store.read("full"), saved(fullWorkspace()));
    assert.deepEqual(await store.read("retired"), saved(retired));
    const old = await store.read("earlier");
    assert.equal(old.catalogueChanged, true);
    assert.deepEqual(old.previousCatalogue.profile.courses, ["DEMO101"]);
    assert.equal((await pool.query("SELECT count(*) FROM student_state")).rows[0].count, "3");
    await store.update("full", 7, s => { s.profile.year = "4"; });
    await store.init();
    assert.equal((await store.read("full")).profile.year, "4", "a restart must not bring old data back");
    assert.equal((await pool.query("SELECT name FROM learning_activity WHERE activity_id = 'OLD-1'")).rows[0].name, "Retired lesson");
  });

  await t.test("fills the catalogue tables from the JSON files", async () => {
    const total = async table => Number((await pool.query(`SELECT count(*) FROM ${table}`)).rows[0].count);
    assert.equal(await total("programme_requirement"), D.catalog.programmes.flatMap(p => p.requirements).length);
    assert.equal(await total("external_resource"), D.catalog.resources.length);
    assert.equal(await total("course_outcome"), D.catalog.courses.flatMap(c => c.outcomes).length);
    const { rows } = await pool.query("SELECT s.name FROM career_skill c JOIN skill s USING (skill_id) WHERE career_id = 'software'");
    assert.equal(rows.length, D.catalog.careers.find(c => c.id === "software").skills.length);
  });

  await t.test("saves every field, and a new student starts empty", async () => {
    assert.deepEqual(await store.read("new"), D.initial());
    assert.equal(await count("student", "new"), 0);
    await fill("a");
    assert.deepEqual(await store.read("a"), saved({ ...fullWorkspace(), revision: 1 }));
    assert.equal(await count("timetable_session", "a"), 2);
    assert.equal(await count("academic_record", "a"), 5);
  });

  await t.test("changes only the rows that differ", async () => {
    const ids = async () => (await pool.query("SELECT snapshot_id, score FROM progress_snapshot WHERE user_id = 'a' ORDER BY snapshot_id")).rows;
    const before = await ids();
    const next = structuredClone(await store.read("a"));
    await store.update("a", 1, s => {
      s.snapshots.push({ date: day(6), careerId: "software", score: 66, covered: 2, reason: "r" });
      s.timetable.reverse(); s.plan = [{ id: "CCA201", order: 1, explanation: "Changed." }];
      delete s.activities["EXT-SQL"]; delete s.activityCompletedAt["EXT-SQL"]; s.analysis = null; delete s.planning;
    });
    const after = await ids();
    assert.deepEqual(after.slice(0, 2), before);
    assert.equal(after[2].score, 66);
    const read = await store.read("a");
    assert.deepEqual(read.timetable, next.timetable.reverse());
    assert.deepEqual(read.plan, [{ id: "CCA201", order: 1, explanation: "Changed." }]);
    assert.equal(read.analysis, null);
    assert.equal(read.planning, undefined);
    assert.equal(read.activities["EXT-SQL"], undefined);
  });

  await t.test("refuses an old revision and one of two saves at the same time", async () => {
    const before = await store.read("a");
    await assert.rejects(store.update("a", 1, s => { s.activities = {}; }), { status: 409 });
    assert.deepEqual(await store.read("a"), before);
    // A second API process shares the database but not the in-memory queue.
    const file = require.resolve("../src/store"), first = require.cache[file];
    delete require.cache[file];
    const other = require("../src/store");
    require.cache[file] = first;
    t.after(() => other.pool.end());
    const results = await Promise.allSettled([store, other].map((api, i) =>
      api.update("a", before.revision, async s => { await new Promise(r => setTimeout(r, 40)); s.profile.careerTitle = "Save " + i; })));
    assert.deepEqual(results.map(r => r.status).sort(), ["fulfilled", "rejected"]);
    assert.equal(results.find(r => r.status === "rejected").reason.status, 409);
    assert.equal((await store.read("a")).revision, before.revision + 1);
  });

  await t.test("keeps the saved data when a change fails part of the way", async () => {
    const before = await store.read("a");
    await assert.rejects(store.update("a", before.revision, s => { s.activities = {}; throw Error("provider failed"); }), /provider failed/);
    // Rejected by a table rule after other tables were already written.
    await assert.rejects(store.update("a", before.revision, s => {
      s.activities = {}; s.timetable = [{ course: "X", group: "", day: "Monday", start: "12:00", end: "09:00" }];
    }), /check constraint/);
    assert.deepEqual(await store.read("a"), before);
    await assert.rejects(store.update("never", 0, () => { throw Error("failed"); }), /failed/);
    assert.equal(await count("student", "never"), 0);
  });

  await t.test("keeps students apart and deletes a student as a whole", async () => {
    await fill("b");
    const b = await store.read("b"), a = await store.read("a");
    await store.update("a", a.revision, s => { for (const key of Object.keys(s)) delete s[key]; Object.assign(s, D.initial(), { revision: a.revision }); });
    assert.deepEqual(await store.read("b"), b);
    assert.deepEqual(await store.read("a"), saved({ ...D.initial(), revision: a.revision + 1 }));
    assert.equal(await count("progress_snapshot", "a"), 0);
    await pool.query("DELETE FROM student WHERE user_id = 'b'");
    assert.equal(await count("learning_history", "b"), 0);
  });

  await t.test("links a sourced career profile instead of copying it", async () => {
    const profile = { version: "p1", canonicalTitle: "Tester", skills: [], sources: [] };
    await pool.query("INSERT INTO career_profile_versions(version, profile) VALUES ('p1', $1)", [profile]);
    await store.update("c", 0, s => { s.retrievedCareer = { ...profile, reviewStatus: "pending" }; });
    await pool.query("UPDATE career_profile_versions SET review_status = 'approved' WHERE version = 'p1'");
    assert.equal((await store.read("c")).retrievedCareer.reviewStatus, "approved");
    const { rows: [row] } = await pool.query("SELECT profile_version, extra_details FROM student WHERE user_id = 'c'");
    assert.equal(row.profile_version, "p1");
    assert.equal(row.extra_details.retrievedCareer, undefined);
  });
});
