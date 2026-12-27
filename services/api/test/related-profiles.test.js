const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises"), path = require("node:path");
const {randomUUID, createHash} = require("node:crypto");
process.env.CATALOGUE_PATH = path.join(__dirname,"fixtures/catalogue.json");
process.env.AUTH_REQUIRED = "false"; process.env.DATABASE_URL = "";
process.env.GEMINI_API_KEY = ""; process.env.NLP_API_URL = "http://related-fixture.invalid";
const D = require("../src/domain"), related = require("../src/related-profiles");

test("related discovery rejects unsupported IDs, duplicates, low scores and unavailable embeddings", async t => {
  let response = {available:true, profiles:[{id:"software",score:0.7}],threshold:0.35,model:"fixture"};
  t.mock.method(global,"fetch", async (_url, options) => {
    const body = JSON.parse(options.body);
    assert.equal(body.query,"AI security engineer");
    assert.ok(body.profiles.every(profile => D.catalog.careers.some(role => role.id === profile.id)));
    return Response.json(response);
  });
  assert.equal((await related.suggest("AI security engineer",D.catalog,"http://fixture")).status,"ready");
  for (const invalid of [
    {...response,available:false}, {...response,profiles:[{id:"invented",score:0.9}]},
    {...response,profiles:[{id:"software",score:0.2}]},
    {...response,profiles:[{id:"software",score:0.8},{id:"software",score:0.7}]},
    {...response,threshold:0.1}, {...response,profiles:[{id:"software",score:1.1}]},
  ]) {
    response = invalid;
    assert.equal((await related.suggest("AI security engineer",D.catalog,"http://fixture")).status,"unavailable");
  }
  response = {available:true,profiles:[],threshold:0.35};
  assert.equal((await related.suggest("AI security engineer",D.catalog,"http://fixture")).status,"empty");
  assert.equal((await related.suggest("Software developer",D.catalog,"http://fixture")).status,"empty");
});

test("HTTP related-profile selection preserves the goal, isolates users and scores only the chosen profile", async t => {
  const {app} = require("../src/application"), store = require("../src/store");
  const realFetch = global.fetch, sessions = [randomUUID(),randomUUID()];
  let available = true, server;
  t.mock.method(require("../src/career-retrieval"),"retrieveCustomCareer",async()=>({ok:false,reason:"no_source_found",candidates:[]}));
  t.mock.method(global,"fetch", (url,options) => {
    if (String(url).endsWith("/related-profiles")) return Promise.resolve(Response.json({available,threshold:0.35,model:"fixture",
      profiles:available ? [{id:"software",score:0.75}] : []}));
    if (String(url).endsWith("/match")) return Promise.resolve(Response.json({matches:[],embeddingAvailable:false}));
    return realFetch(url,options);
  });
  try {
    await store.init(); server=app.listen(0,"127.0.0.1"); await new Promise(resolve=>server.once("listening",resolve));
    const base="http://127.0.0.1:"+server.address().port;
    let state;
    async function request(route,body,status=200,session=sessions[0],method="POST") {
      const response=await realFetch(base+route,{method:body?method:"GET",headers:{"Content-Type":"application/json","x-dev-session":session},body:body?JSON.stringify(body):undefined});
      assert.equal(response.status,status);const data=await response.json(); if(status===200 && session===sessions[0])state=data;return data;
    }
    await request("/api/workspace");
    const profile={programme:"Computing",year:"2",careerId:"",careerTitle:"AI security engineer",courses:["DEMO101"]};
    await request("/api/career/retrieve",{revision:state.revision,careerTitle:profile.careerTitle});
    assert.equal(state.careerRetrievalOutcome,"no_source_found");assert.equal(state.relatedProfiles.status,"ready");
    assert.equal(state.profile.careerTitle,undefined,"discovery does not overwrite the saved goal");
    let revision=state.revision;
    await request("/api/career/comparison",{revision:revision-1,profile,careerId:"software"},409);
    await request("/api/career/comparison",{revision,profile,careerId:"data"},400);
    await request("/api/career/comparison",{revision,profile:{...profile,careerTitle:"Different goal"},careerId:"software"},400);
    await request("/api/career/comparison",{revision,profile,careerId:"software"});
    assert.equal(state.profile.careerTitle,profile.careerTitle);assert.equal(state.profile.careerId,"");
    assert.equal(state.profile.comparisonCareerId,"software");assert.equal(state.analysis,null);
    await request("/api/analyze",{revision:state.revision});
    assert.equal(state.analysis.careerId,"software");assert.equal(state.analysis.score,25);
    assert.ok(state.recommendations.some(item=>item.id==="DEMO201"));
    assert.ok(state.recommendations.filter(item=>item.kind==="course").every(item=>item.id.startsWith("DEMO2")));
    await request("/api/plan",{revision:state.revision,mode:"local"});
    assert.deepEqual(state.plan, []);
    assert.deepEqual(state.activitySummary.ids, []);
    await request("/api/activities", {revision:state.revision, ids:["DEMO201"]},200,sessions[0],"PUT");
    await request("/api/workspace");
    assert.equal(state.activities.DEMO201, "In Progress");
    assert.equal(state.academicRecords.find(row => row.courseId === "DEMO201").result, "in-progress");
    assert.equal(state.analysis.score, 25);
    await request("/api/plan",{revision:state.revision,mode:"local"});
    assert.equal(state.planCareerId,"software");
    assert.deepEqual(state.plan.map(row => row.id), ["DEMO201"]);
    const savedPlan = state.plan.map(row => row.id);
    await request("/api/analyze", {revision:state.revision, regeneratePlan:false});
    assert.deepEqual(state.plan.map(row => row.id), savedPlan);
    assert.equal(state.planNeedsUpdate, true);
    await request("/api/plan", {revision:state.revision, mode:"local"});
    assert.equal(state.planNeedsUpdate, false);
    assert.equal(state.profile.careerTitle,profile.careerTitle);
    await request("/api/workspace");assert.equal(state.profile.comparisonCareerId,"software");
    const other=await request("/api/workspace",undefined,200,sessions[1]);
    assert.equal(other.profile.comparisonCareerId,undefined);assert.equal(other.relatedProfiles,undefined);
    await request("/api/academic-records", {revision:state.revision, analyze:false,
      records:[{courseId:"DEMO201",result:"passed",grade:"A"}]},200,sessions[0],"PUT");
    assert.equal(state.activities.DEMO201, "Completed");
    assert.equal(state.profile.comparisonCareerId,"software");
    assert.equal(state.analysis,null);
    await request("/api/analyze",{revision:state.revision});
    assert.equal(state.analysis.score,75);
    available=false;
    await request("/api/career/related",{revision:state.revision,careerTitle:profile.careerTitle});
    assert.equal(state.relatedProfiles.status,"unavailable");assert.equal(state.analysis.score,75);
    await request("/api/profile",{revision:state.revision,profile:{...profile,courses:state.profile.courses,careerTitle:"Another unseen career",comparisonCareerId:"data"}},200,sessions[0],"PUT");
    assert.equal(state.profile.comparisonCareerId,undefined,"new goal clears comparison and rejects a client-forged one");
    assert.equal(state.analysis,null);assert.equal(state.relatedProfiles.status,"unavailable");
  } finally {
    if(server)await new Promise(resolve=>server.close(resolve));
    for(const id of sessions)await fs.rm(path.resolve(__dirname,"../../../.local-data",createHash("sha256").update("dev:"+id).digest("hex")+".json"),{force:true});
  }
});
