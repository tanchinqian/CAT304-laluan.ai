const { test } = require('node:test');
const assert = require('node:assert/strict');
delete process.env.CATALOGUE_PATH;
const D = require('../src/domain');
const P = require('../src/learning-planning');

test('synthetic examples stay outside official requirements and credits', () => {
  const demos = D.catalog.courses.filter(c => c.synthetic);
  assert.equal(demos.length, 10);
  assert.equal(new Set(demos.map(c => c.id)).size, 10);
  assert.ok(demos.every(c => c.id.startsWith('SYN-') && c.skills.length === 0 && c.outcomes.length >= 3 && !c.offerings.length));
  const demoSemesters = new Set(demos.flatMap(c => c.planningEvidence.flatMap(e => e.suggestedSemesters.map(s => s.semester))));
  assert.deepEqual([...demoSemesters].sort(), [1, 2]);
  assert.ok(D.catalog.programmes.every(p => p.requirements.every(r => !r.courseId.startsWith('SYN-'))));
  const s = D.initial();
  s.profile = { programme: 'US6481003', year: '3', careerId: 'software', courses: ['CCA101', 'SYN-WEB201'] };
  assert.deepEqual(D.validateProfile(s.profile), s.profile);
  s.academicRecords = P.validateRecords([
    { courseId: 'CCA101', result: 'passed', grade: 'B' },
    { courseId: 'SYN-WEB201', result: 'passed', grade: 'B' },
  ], D.catalog, s.profile.programme);
  s.activities = { 'SYN-API301': 'Pending' };
  const ledger = P.credits(s, D.catalog);
  assert.equal(ledger.earned, 3);
  assert.equal(ledger.demoEarned, 3);
  assert.equal(ledger.planned, 0);
  assert.equal(ledger.demoPlanned, 3);
  assert.equal(P.eligibility(D.itemById('SYN-API301'), s, D.catalog).status, 'unverified');
  assert.equal(P.eligibility(D.itemById('SYN-ML401'), s, D.catalog).status, 'unverified');
  const next = { ...s.profile, programme: 'US6481002', courses: [] };
  P.switchProgramme(s, next, D.catalog);
  assert.ok(s.academicRecords.some(r => r.courseId === 'SYN-WEB201'));
});

test('synthetic recommendations require actual NLP evidence', () => {
  const s = D.initial();
  s.profile = { programme: 'US6481003', year: '2', careerId: 'software', courses: [] };
  s.analysis = { careerId: 'software', mappingVersion: 'fixture', missing: ['api'] };
  s.nlpMappings = { careerId: 'software', version: 'fixture', courses: {} };
  assert.ok(!D.recommendations(s).some(c => c.id === 'SYN-WEB201'));
  s.nlpMappings.courses['SYN-WEB201'] = [{ skillId: 'api', method: 'phrase', evidence: 'Implement REST APIs' }];
  assert.ok(D.recommendations(s).some(c => c.id === 'SYN-WEB201'));
});
