const path = require("node:path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env"), quiet: true });
const store = require("../services/api/src/store");

(async () => {
  if (!store.pool) throw Error("Configure PostgreSQL DATABASE_URL for shared profile review.");
  await store.init();
  const args = process.argv.slice(2), action = args[0], version = args[1];
  if (action === "--list") {
    const rows = await store.pool.query("SELECT version,profile->>'canonicalTitle' AS title,review_status,created_at FROM career_profile_versions ORDER BY created_at DESC LIMIT 50");
    console.log(JSON.stringify(rows.rows, null, 2)); return;
  }
  if (!/^[a-f0-9]{64}$/.test(version || "")) throw Error("Supply an exact 64-character profile version. Use --list first.");
  const row = (await store.pool.query("SELECT * FROM career_profile_versions WHERE version=$1", [version])).rows[0];
  if (!row) throw Error("Profile version not found.");
  if (action === "--show") { console.log(JSON.stringify(row, null, 2)); return; }
  const reviewer = args[args.indexOf("--reviewer") + 1];
  if (!args.includes("--reviewer") || !reviewer?.trim() || reviewer.length > 100)
    throw Error("Supply --reviewer with the human reviewer's name or agreed identifier.");
  if (action === "--approve" || action === "--reject") {
    if (row.profile.verificationStatus !== "source-checked") throw Error("The profile has not passed source checks.");
    await store.pool.query("UPDATE career_profile_versions SET review_status=$2,reviewed_by=$3,reviewed_at=NOW() WHERE version=$1",
      [version, action === "--approve" ? "approved" : "rejected", reviewer.trim()]);
    console.log(`${version}: ${action === "--approve" ? "approved" : "rejected"}. Immutable source/skill payload retained.`);
  } else if (action === "--invalidate") {
    const result = await store.pool.query("DELETE FROM career_profile_cache WHERE profile_version=$1", [version]);
    console.log(`Removed ${result.rowCount} cache pointers. Historical profile version retained; a later request can fetch current source content.`);
  } else throw Error("Use --list, --show VERSION, --approve VERSION --reviewer NAME, --reject VERSION --reviewer NAME or --invalidate VERSION --reviewer NAME.");
})().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => store.pool?.end());
