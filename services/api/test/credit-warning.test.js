const test = require('node:test');
const assert = require('node:assert/strict');
const { catalog } = require('../src/domain');
const { credits, eligibility } = require('../src/learning-planning');

for (const [programme, cross, own] of [
  ['US6481003', 'CNS341', 'CIC331'],
  ['US6481004', 'CIC331', 'CNS341'],
]) {
  const course = catalog.courses.find(c => c.id === cross);
  const warns = state => eligibility(course, state, catalog).reasons
    .some(reason => reason.includes('27-credit threshold'));
  const student = otherCredits => ({
    profile: { programme, courses: [], currentSemester: 5 },
    academicRecords: [], activities: {}, planning: { otherCredits },
  });

  test(programme + ': count current registrations once across profile and plan', () => {
    const state = student(24);
    state.semester = '2026/27-1';
    state.profile.currentSemester = '2';
    state.academicRecords = [
      { courseId: cross, result: 'in-progress', semester: '2026/27-2' },
      { courseId: own, result: 'in-progress', semester: '2026/27-1' },
    ];
    assert.equal(credits(state, catalog).totalPlanned, 27);
    assert.equal(warns(state), false);
    state.activities[cross] = 'Pending';
    assert.equal(credits(state, catalog).totalPlanned, 27);
    state.academicRecords[1].semester = null;
    const ledger = credits(state, catalog);
    assert.equal(ledger.inProgress, 6);
    assert.equal(ledger.totalPlanned, 30);
    assert.equal(warns(state), true);
  });

  test(programme + ': cross-programme warning survives saving and reloading', () => {
    const state = student(27);
    assert.equal(warns(state), true);
    state.activities[cross] = 'Pending';
    state.plan = [{ id: cross }];
    const saved = JSON.parse(JSON.stringify(state));
    assert.equal(credits(saved, catalog).totalPlanned, 30);
    assert.equal(warns(saved), true);
    saved.planning.otherCredits = 24;
    assert.equal(credits(saved, catalog).totalPlanned, 27);
    assert.equal(warns(saved), false);
    saved.activities[own] = 'Pending';
    assert.equal(credits(saved, catalog).totalPlanned, 30);
    assert.equal(warns(saved), true);
  });

  test(programme + ': unknown load and completed electives', () => {
    const state = student(null);
    state.activities[cross] = 'Pending';
    assert.equal(credits(state, catalog).totalPlanned, null);
    assert.equal(warns(state), false);
    state.planning.otherCredits = 27;
    state.activities[cross] = 'Completed';
    assert.equal(credits(state, catalog).totalPlanned, 27);
    assert.equal(warns(state), false);
    state.activities[cross] = 'Pending';
    state.academicRecords = [{ courseId: cross, result: 'passed' }];
    const totals = credits(state, catalog);
    assert.equal(totals.totalPlanned, 27);
    assert.equal(totals.earned, 0);
  });
}
