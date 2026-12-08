const fs = require("node:fs/promises");
const path = require("node:path");
const { hash } = require("./career-sources");

function createCareerProfileCache(pool, directory = path.resolve(__dirname, "../../../.local-data/career-profiles")) {
  let ready;
  const queues = new Map(), bindings = new Map();
  const init = () => ready ||= (async () => {
    if (pool) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query("SELECT pg_advisory_xact_lock(hashtext('laluan-career-profile-schema'))");
        await client.query(await fs.readFile(path.resolve(__dirname, "../../../database/career-profiles.sql"), "utf8"));
        await client.query("COMMIT");
      } catch (error) { await client.query("ROLLBACK"); throw error; }
      finally { client.release(); }
    }
    else await fs.mkdir(directory, { recursive: true });
  })().catch(error => { ready = undefined; throw error; });
  const file = (kind, id) => path.join(directory, `${kind}-${hash(id)}.json`);
  async function readFile(kind, id) {
    try { return JSON.parse(await fs.readFile(file(kind, id), "utf8")); }
    catch (error) { if (error.code === "ENOENT") return null; throw error; }
  }
  async function writeFile(kind, id, value) {
    const target = file(kind, id), temp = target + ".tmp";
    await fs.writeFile(temp, JSON.stringify(value)); await fs.rename(temp, target);
  }
  function profile(row, allowRejected = false) {
    if (!row) return null;
    if (!allowRejected && row.review_status === "rejected") throw Object.assign(new Error("This occupation profile was rejected during review."), { reason: "review_rejected" });
    return { ...structuredClone(row.profile), reviewStatus: row.review_status,
      reviewedBy: row.reviewed_by || null, reviewedAt: row.reviewed_at || null };
  }
  async function read(key, client = pool) {
    await init();
    if (client) return profile((await client.query(
      "SELECT v.* FROM career_profile_cache c JOIN career_profile_versions v ON v.version=c.profile_version WHERE c.cache_key=$1", [key],
    )).rows[0]);
    const version = await readFile("key", key);
    return version ? profile(await readFile("version", version)) : null;
  }
  async function bind(key, version) {
    await init();
    if (pool) await pool.query("INSERT INTO career_profile_cache(cache_key,profile_version) VALUES($1,$2) ON CONFLICT DO NOTHING", [key, version]);
    else {
      const previous = bindings.get(key) || Promise.resolve();
      const task = previous.catch(() => {}).then(async () => {
        if (!await readFile("key", key)) await writeFile("key", key, version);
      });
      bindings.set(key, task);
      try { await task; } finally { if (bindings.get(key) === task) bindings.delete(key); }
    }
    return read(key);
  }
  async function readVersion(version) {
    await init();
    if (pool) return profile((await pool.query("SELECT * FROM career_profile_versions WHERE version=$1", [version])).rows[0], true);
    return profile(await readFile("version", version), true);
  }
  async function remember(key, producer) {
    await init();
    const previous = queues.get(key) || Promise.resolve();
    const task = previous.catch(() => {}).then(async () => {
      const client = pool ? await pool.connect() : null;
      try {
        if (client) {
          await client.query("BEGIN");
          await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", ["career-profile:" + key]);
        }
        const existing = await read(key, client);
        if (existing) { if (client) await client.query("COMMIT"); return { profile: existing, cached: true }; }
        const generated = await producer();
        if (!generated?.version || generated.verificationStatus !== "source-checked") throw Error("Only source-checked profiles can be cached.");
        if (client) {
          await client.query("INSERT INTO career_profile_versions(version,profile) VALUES($1,$2) ON CONFLICT DO NOTHING", [generated.version, generated]);
          await client.query("INSERT INTO career_profile_cache(cache_key,profile_version) VALUES($1,$2)", [key, generated.version]);
          const result = await read(key, client);
          await client.query("COMMIT");
          return { profile: result, cached: false };
        }
        if (!await readFile("version", generated.version)) await writeFile("version", generated.version, { profile: generated, review_status: "pending" });
        await bind(key, generated.version);
        return { profile: await read(key), cached: false };
      } catch (error) { if (client) await client.query("ROLLBACK"); throw error; }
      finally { client?.release(); }
    });
    queues.set(key, task);
    try { return await task; } finally { if (queues.get(key) === task) queues.delete(key); }
  }
  return { init, read, readVersion, bind, remember };
}

let shared;
function getCareerProfileCache() {
  return shared ||= createCareerProfileCache(require("./store").pool);
}
module.exports = { createCareerProfileCache, getCareerProfileCache };
