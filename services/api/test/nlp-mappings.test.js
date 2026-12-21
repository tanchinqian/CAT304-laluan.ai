const { test } = require("node:test");
const assert = require("node:assert/strict");
delete process.env.CATALOGUE_PATH;
const D = require("../src/domain");
const { mappings } = require("../src/nlp-mappings");

test("a reviewed false match is excluded from saved mappings and recommendations", () => {
  const state = D.initial();
  state.profile = { programme: 'US6481003', year: '2', careerId: 'software', courses: [] };
  state.analysis = { careerId: 'software', missing: ['systems-design', 'embedded-systems'] };
  const id = 'ARM-EMBEDDED-MICROBIT';
  state.nlpMappings = { courses: { [id]: [{ skillId: 'systems-design' }, { skillId: 'embedded-systems' }] } };
  const row = D.recommendations(state).find(option => option.id === id);
  assert.deepEqual(row.addressed, ['embedded-systems']);
  assert.deepEqual(row.matches.map(match => match.skillId), ['embedded-systems']);
});

test("NLP evidence drives coverage and recommendations, with shared cache and version invalidation", async t => {
  let calls = 0;
  let version = 1;
  let invalid = false;
  const role = D.catalog.careers.find(r => r.id === "software");
  t.mock.method(global, "fetch", async (url, options) => {
    if (url.endsWith("/health")) return Response.json({pipelineVersion: version});
    calls++;
    const payload = JSON.parse(options.body);
    const course = [...D.catalog.courses,...D.catalog.resources].find(c => c.outcomes?.[0] === payload.outcomes[0]);
    const names = {
      CCA101: D.catalog.skills.find(s => s.id === "programming").name,
      "MS-RELATIONAL-CONCEPTS": D.catalog.skills.find(s => s.id === "database-management").name,
      CCA202: D.catalog.skills.find(s => s.id === "database-management").name,
    };
    return Response.json({matches: names[course.id] ? [{
      name: names[course.id], score: 1, method: "phrase",
      evidence: invalid ? "Invented evidence" : payload.outcomes[0],
    }] : []});
  });
  const s = D.initial();
  s.profile = {programme: "US6481003", year: "2", careerId: role.id, courses: ["CCA101", "CCA103"]};
  assert.equal(D.coverage(s), null);
  s.nlpMappings = await mappings(role, "http://fixture");
  s.analysis = D.coverage(s);
  assert.deepEqual(s.analysis.covered, ["programming"]);
  assert.equal(s.analysis.score, 13);
  assert.equal(s.analysis.sources.programming[0].matches[0].method, "phrase");
  assert.deepEqual(D.recommendations(s).map(c => c.id), ["MS-RELATIONAL-CONCEPTS"]);
  s.activities['MS-RELATIONAL-CONCEPTS'] = 'Completed';
  assert.ok(D.coverage(s).covered.includes('database-management'));
  s.activities['MS-RELATIONAL-CONCEPTS'] = 'Pending';
  assert.ok(!D.coverage(s).covered.includes('database-management'));
  const second = await mappings(role, "http://fixture");
  assert.equal(calls, D.catalog.courses.length + D.catalog.resources.filter(r => !r.archived && r.reviewStatus === 'source-checked').length);
  second.courses.CCA101.length = 0;
  assert.equal(s.nlpMappings.courses.CCA101.length, 1);
  version++;
  invalid = true;
  await assert.rejects(mappings(role, "http://fixture"), /unsupported evidence/);
  invalid = false;
  const updated = await mappings(role, "http://fixture");
  assert.notEqual(updated.version, s.nlpMappings.version);
});
