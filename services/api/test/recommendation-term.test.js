const { test } = require('node:test');
const assert = require('node:assert/strict');
delete process.env.CATALOGUE_PATH;
const D = require('../src/domain');

const SE = 'US6481002', IC = 'US6481003', CI = 'US6481004';
const intelligent = { '3-1': ['CIC331'], '3-2': ['CIC332', 'CIC333', 'CIC334'], '4-1': ['CIC431', 'CIC432'] };
const infrastructure = { '3-1': ['CNS341'], '3-2': ['CNS342', 'CNS343', 'CNS344'], '4-1': ['CNS441', 'CNS442'] };
const expected = {
  [SE]: Object.fromEntries(Object.keys(intelligent).map(t => [t, [...intelligent[t], ...infrastructure[t]]])),
  [IC]: infrastructure,
  [CI]: intelligent,
};
const order = term => Number(term[0]) * 2 + Number(term[2]);

// Every course matches the missing skill, so only the other rules decide.
function student(programme, year, currentSemester) {
  const s = D.initial();
  const now = order(`${year}-${currentSemester}`);
  const requirements = D.catalog.programmes.find(p => p.id === programme).requirements;
  s.profile = { programme, year, currentSemester, careerId: 'software', courses: [] };
  s.analysis = { careerId: 'software', missing: ['testing'] };
  s.nlpMappings = { careerId: 'software', courses: Object.fromEntries(
    D.catalog.courses.map(c => [c.id, [{ skillId: 'testing' }]])) };
  s.academicRecords = requirements.filter(r => r.category === 'core').flatMap(r => {
    const terms = D.itemById(r.courseId).planningEvidence.find(e => e.programmeId === programme).suggestedSemesters;
    return terms.length && terms.every(t => order(`${t.year}-${t.semester}`) < now)
      ? [{ courseId: r.courseId, result: 'passed', grade: 'B', semester: null }] : [];
  });
  return s;
}
const usm = (s, options = { currentTermOnly: true }) => D.recommendations(s, options)
  .filter(x => x.kind === 'course' && !x.synthetic);

test('each programme gets exactly the USM electives of its current year and semester', () => {
  for (const programme of [SE, IC, CI]) for (const year of ['1', '2', '3', '4']) for (const semester of ['1', '2']) {
    const rows = usm(student(programme, year, semester));
    const label = `${programme} Year ${year} Semester ${semester}`;
    assert.deepEqual(rows.map(x => x.id).sort(), expected[programme][`${year}-${semester}`] || [], label);
    assert.ok(rows.every(x => x.eligibility.status !== 'ineligible'), label + ' can select them');
  }
});

test('passed, ongoing and other-term electives are not recommended again', () => {
  for (const result of ['passed', 'in-progress']) {
    const s = student(SE, '4', '1');
    s.academicRecords.push({ courseId: 'CIC432', result, grade: result === 'passed' ? 'B' : null, semester: null });
    assert.deepEqual(usm(s).map(x => x.id).sort(), ['CIC431', 'CNS441', 'CNS442']);
  }
  const s = student(SE, '3', '1');
  s.academicRecords = [];
  assert.equal(usm(s).find(x => x.id === 'CIC331').eligibility.status, 'ineligible');
  assert.equal(usm(s, {}).length, 12, 'saved courses from other terms can still be planned');
});

test('older profiles use the timetable semester, and a missing year gives no USM course', () => {
  const s = student(SE, '3', '1');
  delete s.profile.currentSemester;
  s.semester = '2026/27-2';
  assert.deepEqual(usm(s).map(x => x.id).sort(), expected[SE]['3-2']);
  s.semester = 'Legacy timetable';
  assert.equal(usm(s).length, 8, 'an unreadable semester falls back to the year');
  s.profile.year = '';
  assert.deepEqual(usm(s), []);
});
