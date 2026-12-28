const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");
const { Pool } = require("pg");
const { initial } = require("./domain");
const { load, save, fromRows } = require("./workspace-tables");
const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL })
  : null;
const dir = path.resolve(__dirname, "../../../.local-data");
const queues = new Map();
async function init() {
  if (!pool) await fs.mkdir(dir, { recursive: true });
  // The student table refers to saved career profiles, so their tables come first.
  await require("./career-profile-cache").getCareerProfileCache().init();
  if (pool) await require("./database-setup").setUp(pool);
}
function file(uid) {
  return path.join(
    dir,
    crypto.createHash("sha256").update(uid).digest("hex") + ".json",
  );
}
async function read(uid) {
  if (pool) {
    const client = await pool.connect();
    try {
      // One snapshot for all tables, so a save in progress is never half seen.
      await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
      const rows = await load(client, uid);
      await client.query("COMMIT");
      return rows ? fromRows(rows) : initial();
    } catch (e) {
      await client.query("ROLLBACK").catch(() => {});
      throw e;
    } finally {
      client.release();
    }
  }
  try {
    return JSON.parse(await fs.readFile(file(uid), "utf8"));
  } catch (e) {
    if (e.code === "ENOENT") return initial();
    throw e;
  }
}
async function update(uid, revision, fn) {
  const previous = queues.get(uid) || Promise.resolve();
  const task = previous
    .catch(() => {})
    .then(async () => {
      const client = pool ? await pool.connect() : null;
      try {
        let state, rows;
        if (client) {
          await client.query("BEGIN");
          const first = initial();
          const added = await client.query(
            "INSERT INTO student(user_id,year_of_study,timetable_semester) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
            [uid, first.profile.year, first.semester],
          );
          rows = await load(client, uid, { lock: true });
          state = added.rowCount ? first : fromRows(rows);
        } else state = await read(uid);
        if (state.revision !== revision) {
          const e = new Error(
            "Saved data changed. Reload your workspace before saving again.",
          );
          e.status = 409;
          throw e;
        }
        await fn(state);
        state.revision++;
        if (client) {
          await save(client, uid, state, rows);
          await client.query("COMMIT");
        } else {
          const temp = file(uid) + ".tmp";
          await fs.writeFile(temp, JSON.stringify(state));
          // Windows readers and antivirus can briefly lock the destination.
          for (let attempt = 0; ; attempt++) {
            try {
              await fs.rename(temp, file(uid));
              break;
            } catch (error) {
              if (process.platform !== "win32" ||
                  !["EPERM", "EACCES", "EBUSY"].includes(error.code) || attempt >= 8) throw error;
              await delay(20 * (attempt + 1));
            }
          }
        }
        return state;
      } catch (e) {
        if (client) await client.query("ROLLBACK").catch(() => {});
        throw e;
      } finally {
        client?.release();
      }
    });
  queues.set(uid, task);
  try {
    return await task;
  } finally {
    if (queues.get(uid) === task) queues.delete(uid);
  }
}
module.exports = { init, read, update, pool };
