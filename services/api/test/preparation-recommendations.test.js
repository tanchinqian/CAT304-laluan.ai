const { test } = require('node:test');
const assert = require('node:assert/strict');
const D = require('../src/domain');
const P = require('../src/learning-planning');

test('CIC333 requires both passes by the profile term, even with a later timetable', () => {
  const s = D.initial();
  s.semester = '2026/27-2';
  s.profile = { programme: 'US6481004', year: '3', currentSemester: '1', careerId: 'software', courses: ['CKC113', 'CKC213'] };
  s.analysis = { careerId: 'software', missing: ['testing'] };
  s.nlpMappings = { careerId: 'software', courses: { CIC333: [{ skillId: 'testing' }] } };
  s.academicRecords = [
    { courseId: 'CKC113', result: 'passed', grade: 'B', semester: '2025/26-2' },
    { courseId: 'CKC213', result: 'passed', grade: 'B', semester: '2026/27-2' },
  ];
  const target = () => D.recommendations(s).find(r => r.id === 'CIC333');
  for (const date of ['2026/27-2', '2027/28-2']) {
    s.academicRecords[1].semester = date;
    const course = target();
    assert.equal(course.eligibility.status, 'ineligible');
    assert.deepEqual(course.preparation.map(step => step.id), ['CKC213']);
    assert.ok(course.preparation[0].status.includes(date));
    assert.ok(course.eligibility.reasons.some(reason => reason.includes('after the planned semester 2026/27-1')));
    assert.throws(() => D.validatePlan([{ id: 'CIC333', order: 1, explanation: 'Test' }], s), /ineligible/);
  }
  s.academicRecords[1].semester = '2026/27-2';
  s.profile.currentSemester = '2';
  assert.equal(target().eligibility.status, 'unverified');
  assert.deepEqual(target().preparation, []);
});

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
  s.profile = { programme: 'US6481004', year: '4', careerId: 'software', courses: [] };
  s.analysis = { careerId: 'software', missing: ['testing'] };
  s.nlpMappings = { careerId: 'software', courses: { CIC432: [{ skillId: 'testing' }] } };
  const target = () => D.recommendations(s).find(r => r.id === 'CIC432');
  for (const [result, grade] of [['unknown', 'D+'], ['in-progress', null], ['failed', 'F'], ['passed', 'C']]) {
    s.academicRecords = [{ courseId: 'CKC113', result, grade }, { courseId: 'CIC331', result: 'failed', grade: 'F' }];
    assert.deepEqual(target().preparation.map(step => step.id), result === 'passed' ? [] : ['CKC113']);
    assert.equal(target().eligibility.status, result === 'passed' ? 'unverified' : 'ineligible');
    assert.equal(D.recommendations(s).some(row => row.id === 'CIC331'), false);
  }
  s.profile.programme = 'US6481003';
  assert.equal(target(), undefined);
  s.profile.programme = 'US6481002';
  s.academicRecords = [];
  assert.equal(target().eligibility.status, 'unverified');
});
