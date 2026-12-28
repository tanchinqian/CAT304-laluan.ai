// Prepares PostgreSQL when the API starts: creates the tables, copies the catalogue
// into them, and copies workspaces saved by earlier versions from student_state.
const fs = require("node:fs/promises");
const path = require("node:path");
const { isDeepStrictEqual } = require("node:util");
const D = require("./domain");
const { load, save, toRows, fromRows, insert, upsert } = require("./workspace-tables");

// The JSON catalogue stays the source. These tables are refreshed from it on every start.
async function fillCatalogue(client, catalogue) {
  // A small test catalogue may leave some parts out.
  const { programmes = [], courses, resources, careers, skills } = catalogue;
  const activities = [...courses, ...resources];
  await upsert(client, "programme",
    ["programme_id", "name", "academic_year", "electives_to_choose", "free_module_min_credits", "source_file"],
    programmes.map(p => ({ programme_id: p.id, name: p.name, academic_year: p.academicYear, electives_to_choose: p.electivesToChoose,
      free_module_min_credits: p.freeModuleMinimumCredits, source_file: p.sourceFile })), ["programme_id"]);
  await upsert(client, "career", ["career_id", "name"], careers.map(c => ({ career_id: c.id, name: c.name })), ["career_id"]);
  await upsert(client, "skill", ["skill_id", "name"], skills.map(s => ({ skill_id: s.id, name: s.name })), ["skill_id"]);
  await upsert(client, "learning_activity", ["activity_id", "name", "description", "type", "source"], [
    ...courses.map(c => ({ activity_id: c.id, name: c.name, description: c.description, type: "C", source: c.source })),
    ...resources.map(r => ({ activity_id: r.id, name: r.name, description: r.description, type: "E", source: r.source })),
  ], ["activity_id"]);
  await upsert(client, "course", ["course_id", "credits", "mapping_status", "prerequisite_status"],
    courses.map(c => ({ course_id: c.id, credits: c.credits, mapping_status: c.mappingStatus, prerequisite_status: c.prerequisiteStatus })), ["course_id"]);
  await upsert(client, "external_resource", ["resource_id", "provider", "url", "level", "duration_hours", "cost"],
    resources.map(r => ({ resource_id: r.id, provider: r.provider, url: r.url, level: r.level, duration_hours: r.durationHours, cost: r.cost })), ["resource_id"]);
  // Links have no saved student data pointing at them, so replace them.
  await client.query("DELETE FROM programme_requirement; DELETE FROM career_skill; DELETE FROM activity_skill; DELETE FROM activity_prerequisite; DELETE FROM skill_alias; DELETE FROM course_outcome");
  await insert(client, "programme_requirement", ["programme_id", "course_id", "listed_code", "listed_name", "credits", "category"],
    programmes.flatMap(p => p.requirements.map(r => ({ programme_id: p.id, course_id: r.courseId, listed_code: r.listedCode,
      listed_name: r.listedName, credits: r.credits, category: r.category }))));
  await insert(client, "career_skill", ["career_id", "skill_id"],
    careers.flatMap(c => [...new Set(c.skills)].map(skill_id => ({ career_id: c.id, skill_id }))));
  await insert(client, "activity_skill", ["activity_id", "skill_id"],
    activities.flatMap(a => [...new Set(a.skills || [])].map(skill_id => ({ activity_id: a.id, skill_id }))));
  await insert(client, "activity_prerequisite", ["activity_id", "prerequisite_id"],
    activities.flatMap(a => [...new Set(a.prerequisites || [])].map(prerequisite_id => ({ activity_id: a.id, prerequisite_id }))));
  await insert(client, "skill_alias", ["alias_id", "alias", "skill_id"],
    skills.flatMap(s => (s.aliases || []).map((alias, i) => ({ alias_id: `${s.id}-${i + 1}`, alias, skill_id: s.id }))));
  await insert(client, "course_outcome", ["outcome_id", "outcome_text", "course_id"],
    courses.flatMap(c => (c.outcomes || []).map((outcome_text, i) => ({ outcome_id: `${c.id}-${i + 1}`, outcome_text, course_id: c.id }))));
}

// Copies each old workspace once and checks the copy. student_state itself is left as a backup.
async function moveOldWorkspaces(client) {
  if (!(await client.query("SELECT to_regclass('student_state') AS found")).rows[0].found) return 0;
  const { rows } = await client.query("SELECT uid, state FROM student_state WHERE uid NOT IN (SELECT user_id FROM student)");
  for (const { uid, state: saved } of rows) {
    const state = D.reconcileCatalogue(saved);
    await save(client, uid, state);
    const copy = await load(client, uid);
    const wanted = toRows(uid, state, copy.student.profile_version), found = toRows(uid, fromRows(copy), copy.student.profile_version);
    if (!isDeepStrictEqual(sorted(found), sorted(wanted)))
      throw new Error("A workspace in student_state could not be copied completely. Nothing was changed.");
  }
  return rows.length;
}
const sorted = tables => Object.fromEntries(Object.entries(tables).map(([name, rows]) =>
  [name, Array.isArray(rows) ? [...rows].sort((a, b) => JSON.stringify(a) < JSON.stringify(b) ? -1 : 1) : rows]));

async function setUp(pool, catalogue = D.catalog) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Several API processes may start together.
    await client.query("SELECT pg_advisory_xact_lock(hashtext('laluan-schema'))");
    await client.query(await fs.readFile(path.resolve(__dirname, "../../../database/init.sql"), "utf8"));
    await fillCatalogue(client, catalogue);
    const moved = await moveOldWorkspaces(client);
    await client.query("COMMIT");
    if (moved) console.log(`Moved ${moved} saved workspace(s) into the SQL tables. student_state is kept as a backup.`);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
module.exports = { setUp, fillCatalogue };
