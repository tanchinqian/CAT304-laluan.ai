// Integration check uses an isolated PostgreSQL schema and synthetic evidence only.
const assert = require("node:assert/strict"), { randomUUID } = require("node:crypto");
const path = require("node:path"), { Pool } = require("pg");
const { execFileSync } = require("node:child_process");
require("dotenv").config({path:path.resolve(__dirname,"../.env"),quiet:true});
const { createCareerProfileCache } = require("../services/api/src/career-profile-cache");
const { hash } = require("../services/api/src/career-sources");

(async()=>{
  assert.ok(process.env.DATABASE_URL,"Start PostgreSQL and configure DATABASE_URL.");
  const schema="career_cache_test_"+randomUUID().replaceAll("-","");
  assert.match(schema,/^career_cache_test_[a-f0-9]{32}$/);
  const admin=new Pool({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:3000});
  let pool;
  try {
    await admin.query(`CREATE SCHEMA "${schema}"`);
    pool=new Pool({connectionString:process.env.DATABASE_URL,options:`-c search_path=${schema}`,max:5});
    const one=createCareerProfileCache(pool), two=createCareerProfileCache(pool);
    await Promise.all([one.init(),two.init()]);
    let calls=0;
    const payload={version:hash("synthetic-source-profile"),verificationStatus:"source-checked",
      canonicalTitle:"Synthetic fixture occupation",skills:[{id:"fixture-only",name:"Fixture only"}],sources:[]};
    const producer=async()=>{calls++;await new Promise(r=>setTimeout(r,40));return payload;};
    const [a,b]=await Promise.all([one.remember("occupation:test",producer),two.remember("occupation:test",producer)]);
    assert.equal(calls,1);assert.deepEqual(a.profile.skills,b.profile.skills);
    assert.equal((await pool.query("SELECT count(*) FROM career_profile_versions")).rows[0].count,"1");
    await one.bind("request:one",payload.version);await two.bind("request:two",payload.version);
    assert.deepEqual((await createCareerProfileCache(pool).read("request:one")).skills,payload.skills);
    const before=(await pool.query("SELECT profile FROM career_profile_versions WHERE version=$1",[payload.version])).rows[0].profile;
    await assert.rejects(pool.query("UPDATE career_profile_versions SET profile=jsonb_set(profile,'{canonicalTitle}','\"changed\"') WHERE version=$1",[payload.version]),/immutable/);
    const testUrl=new URL(process.env.DATABASE_URL);testUrl.searchParams.set("options",`-c search_path=${schema}`);
    const cli=(action)=>execFileSync(process.execPath,[path.join(__dirname,"review-career-profile.cjs"),action,payload.version,"--reviewer","fixture-reviewer"],{
      env:{...process.env,DATABASE_URL:testUrl.toString()},stdio:"pipe",timeout:15000,
    });
    cli("--approve");
    assert.equal((await two.read("request:two")).reviewStatus,"approved");
    assert.deepEqual((await two.readVersion(payload.version)).skills,payload.skills);
    cli("--reject");
    await assert.rejects(one.read("request:one"),{reason:"review_rejected"});
    assert.equal((await two.readVersion(payload.version)).reviewStatus,"rejected");
    assert.deepEqual((await pool.query("SELECT profile FROM career_profile_versions WHERE version=$1",[payload.version])).rows[0].profile,before);
    await assert.rejects(one.remember("failed:request",async()=>{throw Error("fixture provider failure");}),/provider failure/);
    assert.equal(await two.read("failed:request"),null);
    cli("--invalidate");assert.equal(await two.read("request:one"),null);
    console.log("PASS PostgreSQL shared cache: one producer across independent instances, durable reload, alias pointers, review changes, rejection, immutable payload and failed-write rollback.");
  } finally {
    await pool?.end();
    // Only the exact random schema created by this check is removed.
    await admin.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    await admin.end();
  }
})().catch(error=>{console.error(error.message);process.exitCode=1;});
