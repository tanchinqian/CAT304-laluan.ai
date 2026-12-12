const { test } = require('node:test');
const assert = require('node:assert/strict');
const llm = require('../src/llm');

test('Gemini-only generation ignores legacy local settings and bounds retries', async t => {
  const env = { ...process.env };
  t.after(() => {
    for (const key of Object.keys(process.env)) if (!(key in env)) delete process.env[key];
    Object.assign(process.env, env);
  });
  Object.assign(process.env, { LOCAL_FIRST_PLANNING_ENABLED: 'true', LLM_PROVIDER: 'ollama', GEMINI_API_KEY: 'fixture', GEMINI_MODEL: 'fixture' });
  const valid = [{ id: 'TEST', order: 1, explanation: 'Skill coverage' }];
  const validate = x => { assert.deepEqual(x, valid); return x; };
  const urls = [];
  const stub = t.mock.method(global, 'fetch', async url => {
    urls.push(String(url));
    return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ activities: valid }) }] } }] });
  });
  for (const mode of ['auto', 'gemini']) {
    const result = await llm.run({}, validate, mode);
    assert.equal(result.provider, 'gemini');
    assert.equal(result.fallbackUsed, false);
  }
  assert.equal(urls.length, 2);
  assert.ok(urls.every(url => url.startsWith('https://generativelanguage.googleapis.com/')));
  assert.equal(llm.capability().providerPolicy, 'gemini');
  await assert.rejects(llm.run({}, validate, 'ollama'));
  let calls = 0;
  stub.mock.mockImplementation(async () => { calls++; return new Response('', { status: 401 }); });
  await assert.rejects(llm.run({}, validate));
  assert.equal(calls, 1);
  calls = 0;
  stub.mock.mockImplementation(async () => { calls++; throw Error('Offline'); });
  await assert.rejects(llm.run({}, validate));
  assert.equal(calls, 2);
  delete process.env.GEMINI_MODEL;
  assert.equal(llm.capability().generationConfigured, false);
});


test('Gemini prompt uses the assessment career while preserving custom career inputs', () => {
  const profile={careerId:'',careerTitle:'Custom career goal',comparisonCareerId:'software',courses:[]};
  const state={profile,activities:{},analysis:{careerId:'software',missing:['sql']}};
  const before=structuredClone(state),fingerprint=llm.fingerprint(state);
  assert.equal(llm.prompt(state,[]).career,'software'); assert.deepEqual(state,before);
  state.profile.comparisonCareerId='data';
  assert.equal(llm.prompt(state,[]).career,'data'); assert.notEqual(llm.fingerprint(state),fingerprint);
  delete state.profile.comparisonCareerId; assert.equal(llm.prompt(state,[]).career,'');
  state.profile.careerId='software';state.profile.comparisonCareerId='data';
  assert.equal(llm.prompt(state,[]).career,'software');
});
