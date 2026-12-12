const { test } = require("node:test");
const assert = require("node:assert/strict");
delete process.env.CATALOGUE_PATH;
process.env.AUTH_REQUIRED = "false";
process.env.DATABASE_URL = "";
process.env.GEMINI_API_KEY = "";
const D = require("../src/domain");

test("USM programmes have distinct requirements and share canonical course IDs", () => {
  assert.equal(D.catalog.courses.filter(c=>!c.synthetic).length, 47);
  const [se, ic, ci] = D.catalog.programmes;
  assert.deepEqual([se, ic, ci].map((p) => p.requirements.length), [34, 28, 28]);
  assert.equal(se.requirements.filter((r) => r.category === "core").length, 22);
  assert.equal(se.requirements.filter((r) => r.category === "field-elective").length, 12);
  assert.equal(se.electivesToChoose, 6);
  for (const p of [ic, ci]) {
    assert.equal(p.requirements.filter((r) => r.category === "core").length, 22);
    assert.equal(p.requirements.filter((r) => r.category === "specialisation").length, 6);
  }
  assert.equal(D.catalog.courses.filter((c) => c.id === "CCA101").length, 1);
  assert.equal(D.itemById("CCA101").programmeIds.length, 3);
  const p = {programme: ic.id, year: "3", careerId: "software", courses: ["CCA101", "CIC331"]};
  assert.deepEqual(D.validateProfile(p), p);
  assert.throws(() => D.validateProfile({...p, programme: ci.id}), /programme/);
  assert.throws(() => D.validateProfile({...p, programme: "made-up"}), /programme/);
  assert.equal(D.courseAllowed("CKS121", se.id), true);
  assert.equal(D.courseAllowed("CKS121", ic.id), false);
  assert.equal(D.courseAllowed("CNS341", ci.id), true);
  assert.equal(D.courseAllowed("CNS341", ic.id), false);
});

test("handbook CLOs keep provenance and do not fabricate accepted mappings or timetables", async () => {
  const variants = require("../../../data/usm/2026-27/source-variants.json");
  assert.equal(variants.length, 89);
  for (const c of D.catalog.courses.filter(c=>!c.synthetic)) {
    assert.ok(c.description.length > 30 && c.outcomes.length >= 3, c.id);
    assert.ok(c.sources.length && c.sources.every((s) => s.pdfPages.length && s.printedPages.every(Number.isInteger)));
    for (const id of c.skills) {
      assert.ok(c.skillEvidence[id].outcomeIndices.every(i => typeof c.outcomes[i] === "string"));
    }
    assert.deepEqual(c.offerings, []);
    assert.equal(c.prerequisiteStatus, "Not transcribed");
    assert.ok(!c.outcomes.some((o) => /APPENDIX|===|Level \d|At the end of the course/.test(o)), c.id);
    assert.ok(c.sources.some((source) => variants.some((v) => v.id === c.id && v.sourceFile === source.sourceFile &&
      JSON.stringify(v.outcomes) === JSON.stringify(c.outcomes))), c.id);
  }
  const s = D.initial();
  s.profile = {programme: "US6481002", year: "1", careerId: "software", courses: ["CCA101"]};
  assert.equal(D.mappingsPending(s), false);
  assert.equal(D.coverage(s), null);
  const originalFetch = global.fetch;
  let payload;
  global.fetch = async (_url, options) => {
    if (options?.body) payload = JSON.parse(options.body);
    return {ok: true, json: async () => ({matches: [], embeddingAvailable: false})};
  };
  try {
    await require("../src/application").refresh(s, "test");
    assert.ok(Array.isArray(payload.outcomes));
    assert.equal(s.analysis.score, 0);
    assert.equal(s.analysisStatus, "Current NLP matches");
    assert.equal(s.snapshots.length, 1);
  } finally { global.fetch = originalFetch; }
});

test("a catalogue change retains the previous records without reusing sample scores", () => {
  const old = D.initial();
  delete old.catalogueEdition;
  old.profile = {programme: "Computing", year: "2", careerId: "software", courses: ["DEMO101"]};
  old.analysis = {score: 25};
  old.plan = [{id: "DEMO202"}];
  old.planGeneration = {provider:"gemini",model:"old-model"};
  const migrated = D.reconcileCatalogue(old);
  assert.equal(migrated.catalogueChanged, true);
  assert.equal(migrated.previousCatalogue.profile.courses[0], "DEMO101");
  assert.equal(migrated.previousCatalogue.analysis.score, 25);
  assert.equal(old.profile.courses[0], "DEMO101");
  assert.deepEqual(migrated.profile.courses, []);
  assert.equal(migrated.analysis, null);
  assert.deepEqual(migrated.plan, []);
  assert.equal(migrated.planGeneration, undefined);
  assert.equal(old.planGeneration.model, "old-model");
  assert.equal(D.reconcileCatalogue(migrated), migrated);
  assert.deepEqual(D.conflicts(undefined, migrated), []);
});

test("HTTP saves the selected programme, rejects another programme's courses and preserves old records", async () => {
  const store = require("../src/store");
  const {app} = require("../src/application");
  const {randomUUID, createHash} = require("node:crypto");
  const fs = require("node:fs/promises");
  const path = require("node:path");
  const session = randomUUID(), uid = "dev:" + session;
  const originalFetch = global.fetch;
  let server;
  try {
    await store.init();
    await store.update(uid, 0, async (s) => {
      delete s.catalogueEdition;
      s.profile.courses = ["DEMO101"];
      s.analysis = {score: 25};
    });
    server = await new Promise((resolve) => {
      const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
    });
    const base = `http://127.0.0.1:${server.address().port}`;
    global.fetch = (url, options) => (String(url).endsWith("/match") || String(url).endsWith("/health"))
      ? Promise.resolve({ok: true, json: async () => ({matches: [], embeddingAvailable: false})})
      : originalFetch(url, options);
    async function req(route, body, method = body ? "PUT" : "GET") {
      const response = await fetch(base + route, {method,
        headers: {"x-dev-session": session, "Content-Type": "application/json"},
        body: body ? JSON.stringify(body) : undefined});
      return {status: response.status, data: await response.json()};
    }
    const old = (await req("/api/workspace")).data;
    assert.equal(old.catalogueChanged, true);
    assert.equal(old.analysis, null);
    assert.equal((await req("/api/analyze", {revision: old.revision}, "POST")).status, 400);
    const profile = {programme: "US6481004", year: "3", careerId: "software", courses: ["CCA101", "CNS341"]};
    const saved = await req("/api/profile", {revision: old.revision, profile});
    assert.equal(saved.status, 200);
    assert.equal(saved.data.catalogueChanged, false);
    assert.equal(saved.data.analysis.score, 0);
    assert.deepEqual(saved.data.previousCatalogue.profile.courses, ["DEMO101"]);
    assert.deepEqual((await req("/api/workspace")).data.profile, profile);
    assert.equal((await req("/api/profile", {revision: saved.data.revision,
      profile: {...profile, courses: ["CKS121"]}})).status, 400);
    assert.deepEqual((await req("/api/workspace")).data.profile, profile);
    const retake={...profile,year:'4',courses:['CCA101','CKS325'],courseYears:{CCA101:'4',CKS325:'4'}};
    const retaken=await req('/api/profile',{revision:saved.data.revision,profile:retake});
    assert.equal(retaken.status,200);assert.deepEqual((await req('/api/workspace')).data.profile,retake);
    const future=await req('/api/profile',{revision:retaken.data.revision,profile:{...retake,year:'3'}});
    assert.equal(future.status,400);assert.deepEqual((await req('/api/workspace')).data.profile,retake);
    const selected=await req('/api/academic-records',{revision:retaken.data.revision,records:[],selection:{courses:retake.courses,courseYears:{CCA101:'3',CKS325:'4'}}});
    assert.equal(selected.status,200);assert.deepEqual((await req('/api/workspace')).data.profile.courseYears,{CCA101:'3',CKS325:'4'});
  } finally {
    global.fetch = originalFetch;
    if (server) await new Promise((resolve) => server.close(resolve));
    // Only this test's randomly named workspace is removed.
    const filename = createHash("sha256").update(uid).digest("hex") + ".json";
    await fs.rm(path.resolve(__dirname, "../../../.local-data", filename), {force: true});
  }
});


test("actual completion years allow retakes and unknown placements while rejecting future dates", () => {
  const { completionYearIssue, courseYearGuidance } = require('../../../shared/course-years.mjs');
  const base = { programme: 'US6481003', year: '4', careerId: 'software', courses: ['CCA101'], courseYears: { CCA101: '4' } };
  assert.deepEqual(D.validateProfile(base), base);
  for (const id of ['CCA101','CIC331','CKS325']) {
    const profile={...base,courses:[id],courseYears:{[id]:'4'}};
    assert.deepEqual(D.validateProfile(profile),profile);
  }
  assert.deepEqual(D.validateProfile({...base,year:'1',courses:['CCA201'],courseYears:{CCA201:'1'}}).courseYears,{CCA201:'1'});
  for (const year of ['0','5','bad',2,'']) assert.throws(()=>D.validateProfile({...base,courseYears:{CCA101:year}}),/year/i);
  assert.throws(()=>D.validateProfile({...base,year:'2',courseYears:{CCA101:'3'}}),/years of study/);
  const old={...base,courseYears:{CCA101:'1'}};
  assert.deepEqual(D.validateProfile(old,old),old);
  assert.deepEqual(D.validateProfile(base,old),base);
  assert.deepEqual(D.validateProfile({...base,courses:[],courseYears:{}},old).courses,[]);
  assert.deepEqual(D.validateProfile({...base,courseYears:undefined},old).courseYears,old.courseYears);
  assert.equal(completionYearIssue(D.itemById('CCA101'),'US6481003','4','4'),null);
  assert.match(courseYearGuidance(D.itemById('CCA101'),'US6481003'),/suggests Year 1/);
  assert.equal(courseYearGuidance(D.itemById('CKS325'),'US6481003'),'Suggested study year not confirmed.');
});
