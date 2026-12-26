const { test } = require("node:test");
const assert = require("node:assert/strict");
process.env.CATALOGUE_PATH = require("node:path").join(__dirname, "fixtures/catalogue.json");
process.env.AUTH_REQUIRED = "false";
process.env.DATABASE_URL = "";
const D = require("../src/domain");
const { generate } = require("../src/application");

test('Gemini generation rejects a stale draft without blocking a concurrent save', async t => {
  const { randomUUID, createHash } = require('node:crypto');
  const fs = require('node:fs/promises');
  const path = require('node:path');
  const store = require('../src/store');
  const { app } = require('../src/application');
  const session = randomUUID(), uid = 'dev:' + session;
  const file = path.resolve('.local-data', createHash('sha256').update(uid).digest('hex') + '.json');
  const previousKey = process.env.GEMINI_API_KEY, previousModel = process.env.GEMINI_MODEL;
  process.env.GEMINI_API_KEY = 'fixture';
  process.env.GEMINI_MODEL = 'fixture';
  t.after(async () => {
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = previousKey;
    if (previousModel === undefined) delete process.env.GEMINI_MODEL; else process.env.GEMINI_MODEL = previousModel;
    await fs.rm(file, { force: true });
  });
  await store.init();
  const initial = await store.update(uid, 0, async s => {
    s.profile.careerId = 'software';
    s.profile.courses = ['DEMO101'];
    s.activities = { DEMO202: 'Pending' };
    s.analysis = D.coverage(s);
    s.plan = D.localPlan(s);
  });
  let started, finish;
  const waiting = new Promise(resolve => { started = resolve; });
  const blocked = new Promise(resolve => { finish = resolve; });
  const realFetch = global.fetch;
  t.mock.method(global, 'fetch', async (url, options) => {
    if (!String(url).startsWith('https://generativelanguage.googleapis.com/')) return realFetch(url, options);
    started();
    await blocked;
    return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({
      activities: [{ id: 'DEMO202', order: 1, explanation: 'Addresses REST APIs.' }],
    }) }] } }] });
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => new Promise(resolve => { finish(); server.close(resolve); server.closeAllConnections(); }));
  const response = realFetch(`http://127.0.0.1:${server.address().port}/api/plan`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-dev-session': session },
    body: JSON.stringify({ revision: initial.revision, mode: 'gemini' }),
  });
  await waiting;
  const changed = await Promise.race([
    store.update(uid, initial.revision, async s => { s.weeklyGoal = { target: 3 }; }),
    new Promise((_, reject) => { const timer = setTimeout(() => reject(Error('Concurrent save blocked')), 2000); timer.unref(); }),
  ]);
  finish();
  assert.equal((await response).status, 409);
  const saved = await store.read(uid);
  assert.equal(saved.revision, changed.revision);
  assert.deepEqual(saved.weeklyGoal, { target: 3 });
  assert.deepEqual(saved.plan, initial.plan);
});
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
  s.activities = { DEMO202: "Pending" };
  s.plan = D.localPlan(s);
  const prior = structuredClone(s.plan);
  s.planGeneration = { provider: 'gemini', model: 'previous-model', generatedAt: '2026-12-01T00:00:00.000Z' };
  const priorGeneration = structuredClone(s.planGeneration);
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
  assert.deepEqual(s.planGeneration, priorGeneration);
  assert.match(s.planStatus, /activity that is not eligible/);
  assert.match(s.planStatus, /Previous plan retained/);
  assert.equal(s.analysis.score, 25);
  stub.mock.mockImplementation(async () => new Response(null, { status: 429 }));
  await generate(s, "gemini");
  assert.match(s.planStatus, /rate limit or quota/);
  assert.match(s.planStatus, /Previous plan retained/);
  assert.deepEqual(s.plan, prior);
  assert.deepEqual(s.planGeneration, priorGeneration);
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
  assert.equal(s.planGeneration.provider, 'gemini');
  assert.equal(s.planGeneration.model, 'test-fixture-model');
  assert.ok(Number.isFinite(Date.parse(s.planGeneration.generatedAt)));
  // A saved choice that Gemini leaves out is appended, not a reason to fail.
  s.activities = { DEMO202: "Pending", "EXT-SQL": "Pending" };
  await generate(s, "gemini");
  assert.match(s.planStatus, /validated/);
  assert.deepEqual(s.plan.map(row => [row.id, row.order]), [["DEMO202", 1], ["EXT-SQL", 2]]);
  await generate(s, 'local');
  assert.equal(s.planGeneration, undefined);
});
