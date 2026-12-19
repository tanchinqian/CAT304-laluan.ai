const {test}=require('node:test'),assert=require('node:assert/strict');
process.env.CATALOGUE_PATH=require('node:path').join(__dirname,'fixtures/catalogue.json');
const D=require('../src/domain');
const base=()=>{const s=D.initial();s.profile.careerId='software';s.profile.courses=['DEMO101'];s.activities={'EXT-SQL':'Completed'};return s;};
const ids=s=>D.recommendations({...s,analysis:D.coverage(s)}).map(x=>x.id);
test('passed and in-progress results hide a course from recommendations but failed results keep it eligible to retake',()=>{
 const s=base();
 s.academicRecords=[{courseId:'DEMO101',result:'failed'}];assert.ok(ids(s).includes('DEMO101'),'failed course stays eligible');
 s.academicRecords=[{courseId:'DEMO101',result:'in-progress'}];assert.ok(!ids(s).includes('DEMO101'),'in-progress course is hidden');
 s.academicRecords=[{courseId:'DEMO101',result:'passed',grade:'B'}];assert.ok(!ids(s).includes('DEMO101'),'passed course is hidden');
});
test('a passed result outside the completed-course selection is still hidden from recommendations',()=>{
 const s=base();s.profile.courses=[];
 s.academicRecords=[{courseId:'DEMO101',result:'passed',grade:'A'}];assert.ok(!ids(s).includes('DEMO101'));
 s.academicRecords=[{courseId:'DEMO101',result:'unknown'}];assert.ok(ids(s).includes('DEMO101'),'unknown result does not hide an unselected course');
});

test('a failed compulsory prerequisite stays in the plan and hides its dependent course', () => {
  const P = require('../src/learning-planning');
  const s = base();
  s.profile.programme = 'test-programme';
  s.profile.courses = [];
  s.activities = { DEMO201: 'Pending' };
  s.academicRecords = [{ courseId: 'DEMO101', result: 'failed' }];
  const programmes = D.catalog.programmes;
  const dependent = D.itemById('DEMO201');
  const catalogueCourse = D.catalog.courses.find(course => course.id === dependent.id);
  const rules = dependent.academicRules;
  try {
    D.catalog.programmes = [{ id: s.profile.programme, requirements: [
      { courseId: 'DEMO101', category: 'core' },
      { courseId: 'DEMO201', category: 'field-elective' },
    ] }];
    catalogueCourse.academicRules = dependent.academicRules = { [s.profile.programme]: {
      reviewStatus: 'approved', prerequisites: [{ courseId: 'DEMO101', relation: 'before' }],
    } };
    assert.deepEqual(P.activityIds(s, D.catalog), ['DEMO101']);
    assert.ok(!ids(s).includes('DEMO101'));
    assert.ok(!ids(s).includes('DEMO201'));
    assert.match(P.eligibility(dependent, s, D.catalog).reasons.join(' '), /Retake and pass DEMO101/);
    s.academicRecords[0].result = 'passed';
    assert.deepEqual(P.activityIds(s, D.catalog), ['DEMO201']);
  } finally {
    D.catalog.programmes = programmes;
    catalogueCourse.academicRules = dependent.academicRules = rules;
  }
});
