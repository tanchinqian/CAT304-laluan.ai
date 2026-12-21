const { test } = require('node:test');
const assert = require('node:assert/strict');
const D = require('../src/domain');
const P = require('../src/learning-planning');

test('placements retain their provenance and synthetic IDs remain stable', () => {
  for (const programme of D.catalog.programmes) {
    for (const requirement of programme.requirements) {
      const course = D.itemById(requirement.courseId);
      const evidence = course.planningEvidence.find(e => e.programmeId === programme.id);
      assert.ok(evidence.suggestedSemesters.length, programme.id + ':' + course.id);
      assert.ok(evidence.suggestedSemesters.every(s => s.source && [1, 2].includes(s.semester)));
    }
  }
  const demo = D.itemById('SYN-WEB201');
  assert.equal(demo.name, 'Web Application Architecture');
  assert.equal(demo.synthetic, true);
  assert.ok(D.catalog.courses.filter(course => course.synthetic).every(course => !course.prerequisites.length));
});

test('cross-major electives are candidates while core courses are excluded', () => {
  const s = D.initial();
  s.profile = { programme: 'US6481004', year: '3', careerId: 'software', courses: ['CCA202', 'CKC213'] };
  s.academicRecords = s.profile.courses.map(courseId => ({ courseId, result: 'passed', grade: 'B' }));
  s.nlpMappings = { courses: {
    CIC331: [{ skillId: 'python' }],
    CCA101: [{ skillId: 'python' }],
  } };
  s.analysis = { careerId: 'software', missing: ['python'] };
  const rows = D.recommendations(s);
  assert.ok(rows.some(r => r.id === 'CIC331' && r.crossProgramme));
  assert.ok(!rows.some(r => r.id === 'CCA101'));
  assert.equal(P.eligibility(D.itemById('CIC331'), s, D.catalog).status, 'unverified');
  s.academicRecords = [];
  assert.equal(P.eligibility(D.itemById('CIC331'), s, D.catalog).status, 'ineligible');
});
