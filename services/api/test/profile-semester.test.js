const { test } = require('node:test');
const assert = require('node:assert/strict');
const D = require('../src/domain');
const P = require('../src/learning-planning');
const { planningSemester, semesterAfterProfile } = require('../../../shared/academic-semester.mjs');

test('profile semester is optional, validated and preserved for older clients', () => {
  const profile = { programme: 'US6481003', year: '2', careerId: '', courses: [] };
  assert.equal(D.validateProfile({ ...profile, currentSemester: '2' }).currentSemester, '2');
  assert.equal(D.validateProfile(profile, { ...profile, currentSemester: '2' }).currentSemester, '2');
  assert.equal(D.validateProfile(profile).currentSemester, undefined);
  assert.throws(() => D.validateProfile({ ...profile, currentSemester: '3' }), /Semester/);
});

test('recommendation checks use the saved profile term and leave the timetable in its own term', () => {
  const semester = '2026/27-1';
  const second = '2026/27-2';
  const classTime = { day: 'Monday', start: '09:00', end: '10:00' };
  const session = { ...classTime, semester, course: 'CORE', group: 'L1' };
  const state = {
    ...D.initial(),
    semester,
    profile: { programme: 'P', courses: [] },
    timetable: [session],
    planning: { otherCredits: 0, weeks: 1, blocks: [{ ...classTime, start: '10:00', end: '11:00' }], timetableConfirmed: true },
  };
  const item = {
    id: 'E', kind: 'course', credits: 3,
    academicRules: { P: { reviewStatus: 'approved', semesters: [semester, second], prerequisites: [] } },
    offerings: [semester, second].map(term => ({
      semester: term, group: term === semester ? 'First' : 'Second',
      verificationStatus: 'verified', sessions: [classTime],
    })),
  };
  const fixture = {
    courses: [item],
    programmes: [{
      id: 'P', requirements: [{ courseId: 'E', credits: 3 }],
      loadPolicy: { reviewStatus: 'approved', maximumCredits: 27 },
    }],
  };
  assert.equal(planningSemester(state.semester), semester);
  assert.equal(planningSemester('Legacy timetable', '2'), 'Legacy timetable');
  assert.equal(P.eligibility(item, state, fixture).status, 'ineligible');

  state.profile.currentSemester = '2';
  state.activities = { E: 'Pending' };
  assert.equal(planningSemester(state.semester, state.profile.currentSemester), second);
  assert.deepEqual(D.conflicts(item, state, second), [
    { group: 'Second', status: 'Timetable not checked', overlaps: [] },
  ]);
  assert.equal(D.conflicts(item, state)[0].status, 'Timetable conflict');
  const eligibility = P.eligibility(item, state, fixture);
  assert.equal(eligibility.status, 'unverified');
  assert.match(eligibility.reasons.join(' '), /saved timetable is for 2026\/27-1/);
  assert.ok(P.roadmap(state, [item], fixture).reasons.includes('Save and confirm the timetable for 2026/27-2.'));
  assert.equal(state.semester, semester);
  assert.deepEqual(state.timetable, [session]);
});

test('moving between study years moves the academic year by one', () => {
  const at = (year, currentSemester) => ({ year, currentSemester });
  assert.equal(semesterAfterProfile('2026/27-1', at('2', '1'), at('2', '2')), '2026/27-2');
  assert.equal(semesterAfterProfile('2026/27-2', at('2', '2'), at('3', '1')), '2027/28-1');
  assert.equal(semesterAfterProfile('2026/27-1', at('2', '2'), at('3', '1')), '2027/28-1');
  assert.equal(semesterAfterProfile('2027/28-1', at('3', '1'), at('2', '2')), '2026/27-2');
  // Setting up or correcting a profile does not move the academic year.
  assert.equal(semesterAfterProfile('2026/27-1', at('1'), at('3', '2')), '2026/27-2');
  assert.equal(semesterAfterProfile('2026/27-1', at('1', '1'), at('3', '1')), '2026/27-1');
  assert.equal(semesterAfterProfile('Legacy timetable', at('2', '2'), at('3', '1')), 'Legacy timetable');
});
