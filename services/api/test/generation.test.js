const { test } = require("node:test");
const assert = require("node:assert/strict");
process.env.CATALOGUE_PATH = require("node:path").join(__dirname, "fixtures/catalogue.json");
process.env.AUTH_REQUIRED = "false";
process.env.DATABASE_URL = "";
const D = require("../src/domain");
const { generate } = require("../src/application");
test("Gemini rejects invalid IDs and preserves a previous plan, then accepts validated output", async (t) => {
  const oldKey = process.env.GEMINI_API_KEY,
    oldModel = process.env.GEMINI_MODEL;
  process.env.GEMINI_API_KEY = "test-fixture-key";
  process.env.GEMINI_MODEL = "test-fixture-model";
  t.after(() => {
    if (oldKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = oldKey;
    if (oldModel === undefined) delete process.env.GEMINI_MODEL;
    else process.env.GEMINI_MODEL = oldModel;
  });
  const s = D.initial();
  s.profile.careerId = "software";
  s.profile.courses = ["DEMO101"];
  s.analysis = D.coverage(s);
  s.plan = D.localPlan(s);
  s.planGeneration = {provider:"gemini",model:"previous-model",generatedAt:"2026-12-01T00:00:00.000Z",inputFingerprint:"previous"};
  const provenance = structuredClone(s.planGeneration);
  const prior = structuredClone(s.plan);
  let attempts = 0;
  const stub = t.mock.method(global, "fetch", async () => {
    attempts++;
    return Response.json({
      candidates: [
        {
          content: {
            parts: [
              {
                text: JSON.stringify({
                  activities: [
                    {
                      id: "INVENTED",
                      order: 1,
                      explanation: "Not in catalogue",
                    },
                  ],
                }),
              },
            ],
          },
        },
      ],
    });
  });
  await generate(s, "gemini");
  assert.equal(attempts, 2);
  assert.deepEqual(s.plan, prior);
  assert.deepEqual(s.planGeneration, provenance);
  assert.match(s.planStatus, /Awaiting refresh/);
  assert.equal(s.analysis.score, 25);
  stub.mock.mockImplementation(async () =>
    Response.json({
      candidates: [
        {
          content: {
            parts: [
              {
                text: JSON.stringify({
                  activities: [
                    {
                      id: "DEMO202",
                      order: 1,
                      explanation: "Addresses REST APIs.",
                    },
                  ],
                }),
              },
            ],
          },
        },
      ],
    }),
  );
  await generate(s, "gemini");
  assert.equal(s.plan[0].id, "DEMO202");
  assert.match(s.planStatus, /validated/);
  assert.equal(s.planGeneration.model, "test-fixture-model");
  assert.notEqual(s.planGeneration.generatedAt, provenance.generatedAt);
});


test("Gemini prerequisite and service failures retain the saved plan without changing coverage", async (t) => {
  const oldKey = process.env.GEMINI_API_KEY, oldModel = process.env.GEMINI_MODEL;
  process.env.GEMINI_API_KEY = "test-key";
  process.env.GEMINI_MODEL = "test-model";
  t.after(() => {
    if (oldKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = oldKey;
    if (oldModel === undefined) delete process.env.GEMINI_MODEL; else process.env.GEMINI_MODEL = oldModel;
  });
  const response = activities => Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ activities }) }] } }] });
  const s = D.initial(); s.profile.careerId = "software"; s.analysis = D.coverage(s);
  s.plan = D.localPlan(s);
  const prior = structuredClone(s.plan), score = s.analysis.score;
  let attempts = 0;
  const stub = t.mock.method(global, "fetch", async () => {
    attempts++;
    return response([{ id: "DEMO202", order: 1, explanation: "Missing prerequisite DEMO101" }]);
  });
  await generate(s, "gemini");
  assert.equal(attempts, 2); assert.deepEqual(s.plan, prior); assert.equal(s.analysis.score, score);
  assert.match(s.planStatus, /Awaiting refresh/);
  for (const failure of [async () => { throw new DOMException("Timed out", "TimeoutError"); }, async () => new Response("Unavailable", { status: 503 })]) {
    attempts = 0; stub.mock.mockImplementation(async () => { attempts++; return failure(); });
    await generate(s, "gemini");
    assert.equal(attempts, 2); assert.deepEqual(s.plan, prior); assert.equal(s.analysis.score, score);
    assert.match(s.planStatus, /Previous plan retained/);
  }
  let calls = 0;
  stub.mock.mockImplementation(async () => {
    calls++;
    return response([{ id: calls === 1 ? "INVENTED" : "EXT-SQL", order: 1, explanation: "Addresses SQL gaps" }]);
  });
  await generate(s, "gemini");
  assert.equal(calls, 2); assert.equal(s.plan[0].id, "EXT-SQL"); assert.match(s.planStatus, /validated/);
});

test("a valid generated plan is not reported saved when persistence fails; reload keeps the previous plan", async (t) => {
  const store = require("../src/store");
  const { app } = require("../src/application");
  const saved = D.initial(); saved.profile.careerId = "software"; saved.profile.courses = ["DEMO101"];
  saved.analysis = D.coverage(saved); saved.plan = D.localPlan(saved);
  const original = structuredClone(saved);
  t.mock.method(store, "read", async () => structuredClone(saved));
  t.mock.method(store, "update", async (_uid, _revision, change) => {
    const draft = structuredClone(saved); await change(draft);
    assert.match(draft.planStatus, /validated/);
    throw new Error("Simulated database write failure");
  });
  const oldKey = process.env.GEMINI_API_KEY, oldModel = process.env.GEMINI_MODEL;
  process.env.GEMINI_API_KEY = "test-key"; process.env.GEMINI_MODEL = "test-model";
  t.after(() => {
    if (oldKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = oldKey;
    if (oldModel === undefined) delete process.env.GEMINI_MODEL; else process.env.GEMINI_MODEL = oldModel;
  });
  const realFetch = global.fetch;
  t.mock.method(global, "fetch", async (url, options) => String(url).startsWith("https://generativelanguage.googleapis.com/")
    ? Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ activities: [{ id: "EXT-SQL", order: 1, explanation: "SQL learning" }] }) }] } }] })
    : realFetch(url, options));
  const server = await new Promise(resolve => { const listener = app.listen(0, "127.0.0.1", () => resolve(listener)); });
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  const base = `http://127.0.0.1:${server.address().port}`;
  const result = await fetch(base + "/api/plan", { method: "POST", headers: { "Content-Type": "application/json", "x-dev-session": "11111111-1111-4111-8111-111111111111" }, body: JSON.stringify({ revision: 0, mode: "gemini" }) });
  assert.equal(result.status, 500); assert.match((await result.json()).error, /saved records were preserved/);
  const reload = await fetch(base + "/api/workspace", { headers: { "x-dev-session": "11111111-1111-4111-8111-111111111111" } });
  assert.equal(reload.status, 200); const workspace = await reload.json();
  assert.deepEqual(workspace.plan.map(x => x.id), original.plan.map(x => x.id));
  assert.equal(workspace.analysis.score, original.analysis.score); assert.deepEqual(saved, original);
});

test("generation outside persistence rejects a stale result after concurrent changes", async t => {
  const store = require("../src/store"), { app } = require("../src/application");
  let saved = D.initial(); saved.profile.careerId = "software"; saved.profile.courses = ["DEMO101"];
  saved.analysis = D.coverage(saved); saved.plan = D.localPlan(saved);
  const previous = structuredClone(saved.plan);
  t.mock.method(store, "read", async () => structuredClone(saved));
  t.mock.method(store, "update", async (_uid, revision, fn) => {
    if (saved.revision !== revision) throw Object.assign(Error("Concurrent change"), { status: 409 });
    const draft = structuredClone(saved); await fn(draft); saved = draft; return draft;
  });
  const key = process.env.GEMINI_API_KEY, model = process.env.GEMINI_MODEL;
  process.env.GEMINI_API_KEY = "fixture"; process.env.GEMINI_MODEL = "fixture";
  t.after(() => { if (key === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = key; if (model === undefined) delete process.env.GEMINI_MODEL; else process.env.GEMINI_MODEL = model; });
  let notify, finish;
  const started = new Promise(resolve => { notify = resolve; });
  const blocked = new Promise(resolve => { finish = resolve; });
  const real = global.fetch;
  t.mock.method(global, "fetch", async (url, options) => {
    if (!String(url).startsWith("https://generativelanguage.googleapis.com/")) return real(url, options);
    notify(); await blocked;
    return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ activities: [{ id: "EXT-SQL", order: 1, explanation: "SQL learning" }] }) }] } }] });
  });
  const server = await new Promise(resolve => { const listener = app.listen(0, "127.0.0.1", () => resolve(listener)); });
  t.after(() => new Promise(resolve => { finish(); server.close(resolve); server.closeAllConnections(); }));
  const responseTask = fetch(`http://127.0.0.1:${server.address().port}/api/plan`, { method: "POST", headers: { "Content-Type": "application/json", "x-dev-session": "22222222-2222-4222-8222-222222222222" }, body: JSON.stringify({ revision: 0, mode: "gemini" }) });
  await started;
  saved.revision = 1; saved.profile.careerTitle = "Concurrent updated title";
  finish();
  assert.equal((await responseTask).status, 409);
  assert.equal(saved.profile.careerTitle, "Concurrent updated title"); assert.deepEqual(saved.plan, previous);
});


test("empty generation and deterministic preview discard previous Gemini provenance", async t => {
  t.mock.method(global, "fetch", async () => { throw Error("No provider expected"); });
  for (const scenario of ["no gaps", "no resources", "preview"]) {
    const s = D.initial(); s.profile.careerId = "software";
    s.analysis = D.coverage(s); s.plan = [{id:"EXT-SQL",order:1,explanation:"Previous"}];
    s.planGeneration = {provider:"gemini",model:"old-model"};
    if (scenario === "no gaps") s.analysis.missing = [];
    if (scenario === "no resources") s.analysis.missing = ["unavailable-fixture-skill"];
    await generate(s, scenario === "preview" ? "local" : "gemini");
    assert.equal(s.planGeneration, undefined, scenario);
    if (scenario !== "preview") assert.deepEqual(s.plan, [], scenario);
    else assert.ok(s.plan.length);
  }
});


test("analysis invalidation discards previous plan provenance without regeneration", async () => {
  const s = D.initial();
  s.plan = [{id:"EXT-SQL",order:1,explanation:"Previous"}];
  s.planGeneration = {provider:"gemini",model:"old-model"};
  await require("../src/application").refresh(s,"Career cleared",{regeneratePlan:false,reuseMappings:true});
  assert.deepEqual(s.plan,[]); assert.equal(s.planGeneration,undefined);
});
