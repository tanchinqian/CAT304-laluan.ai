const { test } = require('node:test');
const assert = require('node:assert/strict');
const D = require('../src/domain');
const P = require('../src/learning-planning');

test('preparation identifies missing, ongoing, failed and grade-limited results', () => {
  const s = D.initial();
  s.profile.programme = 'P';
  const catalog = { courses: [{ id: 'A', name: 'First' }, { id: 'B', name: 'Second' }],
    programmes: [{ id: 'P', requirements: [{ courseId: 'B', category: 'core' }] }] };
  const item = { kind: 'course', academicRules: { P: { reviewStatus: 'approved',
    prerequisites: [{ courseId: 'A', relation: 'before', minimumGrade: 'B' }] } },
    planningPreparation: ['B'] };
  s.academicRecords = [{ courseId: 'A', result: 'passed', grade: 'C' },
    { courseId: 'B', result: 'in-progress' }];
  assert.deepEqual(P.preparationSteps(item, s, catalog).map(r => r.status),
    ['Higher grade required', 'In progress']);
  s.academicRecords[0] = { courseId: 'A', result: 'failed', grade: 'F' };
  assert.equal(P.preparationSteps(item, s, catalog)[0].status, 'Retake required');
  s.academicRecords[0] = { courseId: 'A', result: 'passed', grade: 'B' };
  assert.deepEqual(P.preparationSteps(item, s, catalog).map(r => r.id), ['B']);
});

test('an elective requires a passed core result and never requires the former elective', () => {
  const s = D.initial();
  s.profile = { programme: 'US6481003', year: '4', careerId: 'software', courses: [] };
  s.analysis = { careerId: 'software', missing: ['testing'] };
  s.nlpMappings = { careerId: 'software', courses: { CIC432: [{ skillId: 'testing' }] } };
  const target = () => D.recommendations(s).find(r => r.id === 'CIC432');
  for (const [result, grade] of [['unknown', 'D+'], ['in-progress', null], ['failed', 'F'], ['passed', 'C']]) {
    s.academicRecords = [{ courseId: 'CKC113', result, grade }, { courseId: 'CIC331', result: 'failed', grade: 'F' }];
    assert.deepEqual(target().preparation.map(step => step.id), result === 'passed' ? [] : ['CKC113']);
    assert.equal(target().eligibility.status, result === 'passed' ? 'unverified' : 'ineligible');
    assert.equal(D.recommendations(s).some(row => row.id === 'CIC331'), false);
  }
  s.profile.programme = 'US6481002';
  s.academicRecords = [];
  assert.equal(target().eligibility.status, 'unverified');
});
