// Saves one student's workspace across the SQL tables in database/init.sql and
// builds it back. The rest of the API keeps working with the workspace object.

// Order matters: a table is listed after the tables it refers to.
// `key` is the primary key and `order` is how rows are read back.
const studentTables = {
  academic_record: { key: ["user_id", "course_id"], order: 'course_id COLLATE "C"',
    columns: ["user_id", "course_id", "result", "grade", "semester", "completed", "completion_year"] },
  student_activity: { key: ["user_id", "activity_id"], order: 'activity_id COLLATE "C"',
    columns: ["user_id", "activity_id", "status", "completed_at"] },
  learning_plan_item: { key: ["user_id", "seq_order"], order: "seq_order",
    columns: ["user_id", "seq_order", "explanation", "activity_id"] },
  analysis: { key: ["user_id"], order: "user_id",
    columns: ["user_id", "score", "required_count", "covered_skills", "missing_skills",
      "evidence_sources", "mapping_version", "analysis_date", "career_id"] },
  nlp_mapping: { key: ["user_id"], order: "user_id",
    columns: ["user_id", "version", "input_version", "configuration", "course_matches", "comparisons", "career_id"] },
  progress_snapshot: { key: ["snapshot_id"], order: "snapshot_id",
    columns: ["user_id", "snapshot_date", "score", "covered_count", "reason", "career_id"] },
  timetable_session: { key: ["session_id"], order: "session_id",
    columns: ["user_id", "semester", "course", "class_group", "day", "start_time", "end_time"] },
  planning: { key: ["user_id"], order: "user_id",
    columns: ["user_id", "weeks", "other_credits", "time_blocks", "estimates", "timetable_confirmed", "ready_external"] },
  learning_history: { key: ["user_id", "activity_id"], order: 'completed_at, activity_id COLLATE "C"',
    columns: ["user_id", "activity_id", "name", "kind", "completed_at", "removed_at"] },
  career_history: { key: ["user_id", "career_id"], order: "ended_at, career_id",
    columns: ["user_id", "career_id", "ended_at", "activities", "plan", "plan_generation"] },
};
const studentColumns = ["user_id", "year_of_study", "current_semester", "timetable_semester", "career_title",
  "analysis_status", "plan_status", "plan_needs_update", "catalogue_edition", "revision", "updated_at",
  "extra_details", "programme_id", "career_id", "comparison_career_id", "profile_version"];
// Workspace fields that have their own column or table. Any other field is kept in extra_details.
const storedFields = new Set(["catalogueEdition", "revision", "updatedAt", "profile", "semester", "analysisStatus",
  "planStatus", "planNeedsUpdate", "academicRecords", "activities", "activityCompletedAt", "plan", "analysis",
  "nlpMappings", "snapshots", "timetable", "planning", "learningHistory", "careerHistory", "retrievedCareer"]);

const orNull = value => value === undefined || value === "" ? null : value;
const omitNull = row => Object.fromEntries(Object.entries(row).filter(([, value]) => value !== null && value !== undefined));
const json = value => JSON.parse(JSON.stringify(value));
const time = value => value === null || value === undefined ? null : new Date(value).toISOString();

function toRows(uid, state, savedProfileVersion = null) {
  const { profile } = state, user_id = uid;
  const extra = Object.fromEntries(Object.entries(state).filter(([key, value]) => !storedFields.has(key) && value !== undefined));
  // An official career profile is stored once and referred to by version. Older ones have no saved version.
  if (state.retrievedCareer && !savedProfileVersion) extra.retrievedCareer = state.retrievedCareer;
  const records = new Map((state.academicRecords || []).map(row => [row.courseId, row]));
  const completed = new Set(profile.courses);
  return json({
    student: {
      user_id, year_of_study: Number(profile.year), current_semester: orNull(profile.currentSemester),
      timetable_semester: state.semester, career_title: profile.careerTitle ?? null,
      analysis_status: orNull(state.analysisStatus), plan_status: orNull(state.planStatus),
      plan_needs_update: state.planNeedsUpdate === true, catalogue_edition: orNull(state.catalogueEdition),
      revision: state.revision, updated_at: time(state.updatedAt), extra_details: extra,
      programme_id: orNull(profile.programme), career_id: orNull(profile.careerId),
      comparison_career_id: orNull(profile.comparisonCareerId), profile_version: savedProfileVersion,
    },
    academic_record: [...new Set([...completed, ...records.keys()])].sort().map(course_id => {
      const row = records.get(course_id);
      return { user_id, course_id, result: row?.result ?? null, grade: row?.grade ?? null, semester: row?.semester ?? null,
        completed: completed.has(course_id), completion_year: profile.courseYears?.[course_id] ? Number(profile.courseYears[course_id]) : null };
    }),
    student_activity: Object.entries(state.activities).sort(([a], [b]) => a < b ? -1 : 1).map(([activity_id, status]) => ({
      user_id, activity_id, status, completed_at: time(state.activityCompletedAt?.[activity_id]) })),
    learning_plan_item: state.plan.map((row, index) => ({
      user_id, seq_order: row.order ?? index + 1, explanation: row.explanation ?? null, activity_id: row.id })),
    analysis: state.analysis ? [{
      user_id, score: state.analysis.score, required_count: state.analysis.required,
      covered_skills: state.analysis.covered, missing_skills: state.analysis.missing,
      evidence_sources: state.analysis.sources, mapping_version: state.analysis.mappingVersion ?? null,
      analysis_date: time(state.analysis.date), career_id: state.analysis.careerId }] : [],
    nlp_mapping: state.nlpMappings ? [{
      user_id, version: state.nlpMappings.version ?? null, input_version: state.nlpMappings.inputVersion ?? null,
      configuration: state.nlpMappings.configuration ?? null, course_matches: state.nlpMappings.courses ?? null,
      comparisons: state.nlpMappings.comparisons ?? null, career_id: state.nlpMappings.careerId }] : [],
    progress_snapshot: state.snapshots.map(row => ({
      user_id, snapshot_date: time(row.date), score: row.score, covered_count: row.covered ?? null,
      reason: row.reason ?? null, career_id: row.careerId })),
    timetable_session: state.timetable.map(row => ({
      user_id, semester: row.semester ?? null, course: row.course, class_group: row.group ?? null,
      day: row.day, start_time: row.start, end_time: row.end })),
    planning: state.planning ? [{
      user_id, weeks: state.planning.weeks, other_credits: state.planning.otherCredits ?? null,
      time_blocks: state.planning.blocks, estimates: state.planning.estimates,
      timetable_confirmed: state.planning.timetableConfirmed === true,
      ready_external: state.planning.readyExternal || [] }] : [],
    learning_history: (state.learningHistory || []).map(row => ({
      user_id, activity_id: row.id, name: row.name, kind: row.kind,
      completed_at: time(row.completedAt), removed_at: time(row.removedAt) })),
    career_history: (state.careerHistory || []).map(row => ({
      user_id, career_id: row.careerId, ended_at: time(row.endedAt), activities: row.activities,
      plan: row.plan, plan_generation: row.planGeneration ?? null })),
  });
}

function fromRows({ student, retrievedCareer, ...rows }) {
  const records = rows.academic_record;
  const years = records.filter(row => row.completed && row.completion_year !== null)
    .map(row => [row.course_id, String(row.completion_year)]);
  const results = records.filter(row => row.result !== null);
  const [analysis] = rows.analysis, [mapping] = rows.nlp_mapping, [planning] = rows.planning;
  return {
    catalogueEdition: student.catalogue_edition,
    revision: student.revision,
    ...omitNull({ updatedAt: student.updated_at }),
    profile: {
      programme: student.programme_id || "", year: String(student.year_of_study), careerId: student.career_id || "",
      courses: records.filter(row => row.completed).map(row => row.course_id),
      ...omitNull({ currentSemester: student.current_semester, careerTitle: student.career_title,
        comparisonCareerId: student.comparison_career_id }),
      ...(years.length ? { courseYears: Object.fromEntries(years) } : {}),
    },
    semester: student.timetable_semester,
    analysisStatus: student.analysis_status || "",
    planStatus: student.plan_status || "",
    ...(student.plan_needs_update ? { planNeedsUpdate: true } : {}),
    ...(results.length ? { academicRecords: results.map(row => ({ courseId: row.course_id, result: row.result,
      grade: row.grade, semester: row.semester, provenance: "student-reported" })) } : {}),
    activities: Object.fromEntries(rows.student_activity.map(row => [row.activity_id, row.status])),
    activityCompletedAt: Object.fromEntries(rows.student_activity.filter(row => row.completed_at)
      .map(row => [row.activity_id, row.completed_at])),
    plan: rows.learning_plan_item.map(row => ({ id: row.activity_id, order: row.seq_order,
      ...omitNull({ explanation: row.explanation }) })),
    analysis: analysis ? { careerId: analysis.career_id, covered: analysis.covered_skills, missing: analysis.missing_skills,
      required: analysis.required_count, score: analysis.score, sources: analysis.evidence_sources,
      ...omitNull({ mappingVersion: analysis.mapping_version }), date: analysis.analysis_date } : null,
    ...(mapping ? { nlpMappings: { careerId: mapping.career_id, ...omitNull({ version: mapping.version,
      inputVersion: mapping.input_version, configuration: mapping.configuration, courses: mapping.course_matches,
      comparisons: mapping.comparisons }) } } : {}),
    snapshots: rows.progress_snapshot.map(row => ({ date: row.snapshot_date, careerId: row.career_id, score: row.score,
      ...omitNull({ covered: row.covered_count, reason: row.reason }) })),
    timetable: rows.timetable_session.map(row => ({ course: row.course, ...omitNull({ group: row.class_group }),
      day: row.day, start: row.start_time, end: row.end_time, ...omitNull({ semester: row.semester }) })),
    ...(planning ? { planning: { weeks: planning.weeks, otherCredits: planning.other_credits, blocks: planning.time_blocks,
      estimates: planning.estimates, timetableConfirmed: planning.timetable_confirmed,
      readyExternal: planning.ready_external, provenance: "student-reported" } } : {}),
    ...(rows.learning_history.length ? { learningHistory: rows.learning_history.map(row => ({ id: row.activity_id,
      name: row.name, kind: row.kind, ...omitNull({ completedAt: row.completed_at, removedAt: row.removed_at }) })) } : {}),
    ...(rows.career_history.length ? { careerHistory: rows.career_history.map(row => ({ careerId: row.career_id,
      endedAt: row.ended_at, activities: row.activities, plan: row.plan,
      ...omitNull({ planGeneration: row.plan_generation }) })) } : {}),
    ...student.extra_details,
    ...(retrievedCareer ? { retrievedCareer } : {}),
    candidates: student.extra_details.candidates ?? null,
  };
}

// Convert database types to the plain values used in the workspace.
const numbers = new Set(["other_credits"]), times = new Set(["start_time", "end_time"]);
function plain(row) {
  return row && Object.fromEntries(Object.entries(row).map(([key, value]) => [key,
    value instanceof Date ? value.toISOString()
      : value === null ? null
        : numbers.has(key) ? Number(value) : times.has(key) ? value.slice(0, 5) : value]));
}

// Returns null for a student with nothing saved. `lock` holds the student row until the transaction ends.
async function load(client, uid, { lock = false } = {}) {
  const student = plain((await client.query(
    `SELECT * FROM student WHERE user_id = $1${lock ? " FOR UPDATE" : ""}`, [uid])).rows[0]);
  if (!student) return null;
  const rows = { student };
  for (const [table, { order }] of Object.entries(studentTables))
    rows[table] = (await client.query(`SELECT * FROM ${table} WHERE user_id = $1 ORDER BY ${order}`, [uid])).rows.map(plain);
  if (student.profile_version) {
    const saved = (await client.query("SELECT * FROM career_profile_versions WHERE version = $1", [student.profile_version])).rows[0];
    rows.retrievedCareer = { ...saved.profile, reviewStatus: saved.review_status,
      reviewedBy: saved.reviewed_by, reviewedAt: time(saved.reviewed_at) };
  }
  return rows;
}

// PostgreSQL reads the JSON records and converts every value to its column type.
function insert(client, table, columns, rows, conflict = "") {
  if (!rows.length) return;
  return client.query(`INSERT INTO ${table} (${columns.join(", ")})
    SELECT ${columns.join(", ")} FROM jsonb_populate_recordset(NULL::${table}, $1) ${conflict}`, [JSON.stringify(rows)]);
}
const upsert = (client, table, columns, rows, key) => insert(client, table, columns, rows,
  `ON CONFLICT (${key.join(", ")}) DO UPDATE SET ${columns.filter(c => !key.includes(c)).map(c => `${c} = EXCLUDED.${c}`).join(", ")}`);

// Saved work may use a programme, activity or career that has since left the catalogue. Keep it
// addressable under its own ID instead of losing the student's record.
async function keepRetiredReferences(client, state, rows) {
  const unique = values => [...new Set(values.filter(Boolean))];
  const names = new Map((state.learningHistory || []).map(row => [row.id, row]));
  const courses = unique(rows.academic_record.map(row => row.course_id));
  const activities = unique([...courses, ...["student_activity", "learning_plan_item", "learning_history"]
    .flatMap(table => rows[table].map(row => row.activity_id))]);
  const careers = unique([rows.student.career_id, rows.student.comparison_career_id,
    ...["analysis", "nlp_mapping", "progress_snapshot", "career_history"].flatMap(table => rows[table].map(row => row.career_id))]);
  await insert(client, "programme", ["programme_id", "name"], unique([rows.student.programme_id])
    .map(programme_id => ({ programme_id, name: programme_id })), "ON CONFLICT DO NOTHING");
  await insert(client, "learning_activity", ["activity_id", "name", "type", "source"], activities.map(activity_id => ({ activity_id,
    name: names.get(activity_id)?.name || activity_id, source: "No longer in the catalogue",
    type: courses.includes(activity_id) || names.get(activity_id)?.kind === "course" ? "C" : "E" })), "ON CONFLICT DO NOTHING");
  await insert(client, "course", ["course_id"], courses.map(course_id => ({ course_id })), "ON CONFLICT DO NOTHING");
  await insert(client, "career", ["career_id", "name"], careers.map(career_id => ({ career_id, name: career_id })), "ON CONFLICT DO NOTHING");
}

// Writes the differences only, so unchanged rows and their keys stay as they are.
// The caller holds the transaction and the student row lock.
async function save(client, uid, state, before = null) {
  const version = state.retrievedCareer?.version;
  const known = version && (await client.query("SELECT 1 FROM career_profile_versions WHERE version = $1", [version])).rowCount;
  const rows = toRows(uid, state, known ? version : null);
  await keepRetiredReferences(client, state, rows);
  await upsert(client, "student", studentColumns, [rows.student], ["user_id"]);
  for (const [table, { columns, key }] of Object.entries(studentTables)) {
    const same = (a, b) => b && columns.every(c => JSON.stringify(a[c]) === JSON.stringify(b[c]));
    const next = rows[table], removed = [];
    let kept = 0;
    for (const row of before?.[table] || []) {
      if (same(row, next[kept])) kept++;
      else removed.push(row);
    }
    if (removed.length) await client.query(`DELETE FROM ${table} t USING jsonb_populate_recordset(NULL::${table}, $1) r
      WHERE ${key.map(c => `t.${c} = r.${c}`).join(" AND ")}`, [JSON.stringify(removed)]);
    await insert(client, table, columns, next.slice(kept));
  }
}

module.exports = { studentTables, toRows, fromRows, load, save, insert, upsert };
