const { test } = require('node:test');
const assert = require('node:assert/strict');
delete process.env.CATALOGUE_PATH;
const D = require('../src/domain');

test('saved plan gaps use current NLP evidence and the confirmed comparison profile', () => {
  const s = D.initial();
  s.profile = { programme: 'US6481003', year: '2', careerId: '', comparisonCareerId: 'software', courses: [] };
  s.analysis = { careerId: 'software', mappingVersion: 'v1', missing: ['version-control', 'api'] };
  s.nlpMappings = { careerId: 'software', version: 'v1', courses: {
    'MS-GIT-INTRO': [{ skillId: 'version-control' }],
  } };
  assert.equal(D.unaddressedPlanSkills(s), null);
  s.activities['MS-GIT-INTRO'] = 'In Progress';
  const before = structuredClone(s);
  assert.deepEqual(D.unaddressedPlanSkills(s), ['api']);
  assert.deepEqual(s, before);
  s.nlpMappings.version = 'v2';
  assert.equal(D.unaddressedPlanSkills(s), null);
  s.nlpMappings.version = 'v1';
  s.profile.comparisonCareerId = 'data-analyst';
  assert.equal(D.unaddressedPlanSkills(s), null);
});
