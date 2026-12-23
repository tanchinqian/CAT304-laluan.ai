const { test }=require('node:test'),assert=require('node:assert/strict');
const P=require('../src/learning-planning');
const catalog={ courses: [{ id: 'A' },{ id: 'B' }],programmes: [{ id: 'P',requirements: [{ courseId: 'A',credits: 3,category: 'core' },{ courseId: 'B',credits: 4,category: 'elective' }],loadPolicy: { reviewStatus: 'approved',maximumCredits: 20 } }] };
const base=() => ({ profile: { programme: 'P',courses: ['A'] },academicRecords: [],semester: '2026/27-1',timetable: [],activities: { B: 'Pending' },plan: [] });
test('academic records validate provenance, duplicate IDs, grades and programme scope; credits require reported pass',() => {
  const s=base(); assert.equal(P.credits(s,catalog).earned,0); assert.equal(P.credits(s,catalog).unconfirmed,1);
  s.academicRecords=P.validateRecords([{ courseId: 'A',result: 'passed',grade: 'C',semester: '2025/26-2' }],catalog,'P');
  assert.equal(P.credits(s,catalog).earned,3); assert.equal(P.credits(s,catalog).planned,4);
  s.academicRecords[0].result='failed'; assert.equal(P.credits(s,catalog).earned,0);
  assert.throws(() => P.validateRecords([{ courseId: 'A',result: 'passed',grade: 'F' }],catalog,'P'));
  assert.throws(() => P.validateRecords([{ courseId: 'A',result: 'unknown' },{ courseId: 'A',result: 'unknown' }],catalog,'P'));
  assert.throws(() => P.validateRecords([{ courseId: 'fake',result: 'passed' }],catalog,'P'));
});
test('eligibility distinguishes unknown evidence, prerequisite grades, confirmed offering and group clashes',() => {
  const s=base(),item={ id: 'B',kind: 'course',offerings: [] }; assert.equal(P.eligibility(item,s,catalog).status,'unverified');
  item.academicRules={ P: { reviewStatus: 'approved',prerequisites: [{ courseId: 'A',minimumGrade: 'C' }] } };
  item.offerings=[{ semester: s.semester,verificationStatus: 'verified',sessions: [{ day: 'Monday',start: '09:00',end: '10:00' }] }];
  s.academicRecords=[{ courseId: 'A',result: 'passed',grade: 'D' }]; s.planning={ otherCredits: 0 };
  assert.equal(P.eligibility(item,s,catalog).status,'ineligible'); s.academicRecords[0].grade='C'; assert.equal(P.eligibility(item,s,catalog).status,'eligible');
  s.timetable=[{ semester: s.semester,day: 'Monday',start: '09:30',end: '10:30' }]; assert.equal(P.eligibility(item,s,catalog).status,'ineligible');
  item.offerings.push({ semester: s.semester,verificationStatus: 'verified',sessions: [{ day: 'Tuesday',start: '09:00',end: '10:00' }] }); assert.equal(P.eligibility(item,s,catalog).status,'eligible');
  s.planning.otherCredits=null; assert.equal(P.eligibility(item,s,catalog).status,'unverified');
});
test('study capacity rejects overlaps, preserves adjacency and recalculates draft after inputs change',() => {
  assert.throws(() => P.validatePlanning({ weeks: 1,otherCredits: 0,estimates: {},blocks: [{ day: 'Monday',start: '09:00',end: '10:00' },{ day: 'Monday',start: '09:30',end: '11:00' }] }));
  const s=base(),item={ id: 'X',kind: 'external',reviewStatus: 'source-checked',prerequisiteText: 'None listed.',durationHours: 2 }; s.activities={ X: 'Pending' }; s.plan=[{ id: 'X',order: 1 }];
  s.planning=P.validatePlanning({ weeks: 2,otherCredits: 0,timetableConfirmed: true,estimates: {},blocks: [{ day: 'Monday',start: '09:00',end: '10:00' }] });
  let result=P.roadmap(s,[item],catalog); assert.equal(result.status,'schedule-checked'); assert.equal(result.capacity,2); assert.deepEqual(result.allocations.map(a => [a.week,a.day,a.start,a.end]),[[1,'Monday','09:00','10:00'],[2,'Monday','09:00','10:00']]);
  s.planning.weeks=1; const changed=P.roadmap(s,[item],catalog); assert.equal(changed.status,'draft'); assert.notEqual(changed.fingerprint,result.fingerprint);
  s.planning.weeks=2; s.timetable=[{ semester: s.semester,day: 'Monday',start: '09:30',end: '10:30' }]; assert.equal(P.roadmap(s,[item],catalog).status,'draft');
});
test('external resources do not require student prerequisite confirmation or award university credits',() => {
  const s=base(),item={ id: 'X',kind: 'external',reviewStatus: 'source-checked',prerequisiteText: 'Some Python' };
  assert.equal(P.eligibility(item,s,catalog).status,'eligible');
  assert.equal(P.eligibility({ ...item,reviewStatus: 'unreviewed' },s,catalog).status,'unverified');
  s.activities.X='Completed'; assert.equal(P.credits(s,catalog).earned,0);
});
const { applyReviewedRules }=require('../src/academic-rules');
test('reviewed overlay rejects candidate rules, foreign IDs and cycles; explicit concurrency remains distinct',() => {
  const make=() => structuredClone(catalog),rule=(id,relation='before') => ({ reviewStatus: 'approved',reviewedBy: 'fixture reviewer',source: { file: 'fixture.pdf',pdfPage: 1 },prerequisites: [{ courseId: id,relation }] });
  assert.throws(() => applyReviewedRules(make(),{ version: 1,courses: { P: { B: { ...rule('A'),reviewStatus: 'candidate' } } } }));
  assert.throws(() => applyReviewedRules(make(),{ version: 1,courses: { P: { B: rule('fake') } } }));
  assert.throws(() => applyReviewedRules(make(),{ version: 1,courses: { P: { A: rule('B'),B: rule('A') } } }));
  const c=applyReviewedRules(make(),{ version: 1,courses: { P: { B: rule('A','concurrent') } } });
  const s=base(); s.activities.A='Pending'; s.planning={ otherCredits: 0 }; const b={ ...c.courses.find(x => x.id==='B'),kind: 'course',credits: 4,offerings: [{ semester: s.semester,verificationStatus: 'verified',sessions: [{ day: 'Monday',start: '09:00',end: '10:00' }] }] };
  assert.equal(P.eligibility(b,s,c).status,'eligible');
  b.academicRules.P.prerequisites[0].minimumGrade='C'; assert.equal(P.eligibility(b,s,c).status,'unverified');
});
