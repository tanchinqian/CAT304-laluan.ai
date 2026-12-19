const {test}=require('node:test');
const assert=require('node:assert/strict');
process.env.CATALOGUE_PATH=require('node:path').join(__dirname,'fixtures/catalogue.json');
const D=require('../src/domain');
const base=()=>{const s=D.initial();s.profile={programme:'Computing',year:'3',careerId:'software',courses:[]};s.analysis=D.coverage(s);return s;};
const includes=(s,id)=>D.recommendations(s).some(row=>row.id===id);
test('browse excludes every completed source and ongoing learning without conflating unknown grades with completion',()=>{
 for(const setup of [s=>s.profile.courses.push('DEMO101'),s=>s.activities.DEMO101='Completed',s=>s.academicRecords=[{courseId:'DEMO101',result:'passed',grade:'B'}]]){
  const s=base();setup(s);assert.ok(D.completedLearning(s).includes('DEMO101'));assert.equal(includes(s,'DEMO101'),false);
 }
 for(const setup of [s=>s.activities.DEMO101='In Progress',s=>s.academicRecords=[{courseId:'DEMO101',result:'in-progress',grade:null}]]){
  const s=base();setup(s);assert.equal(includes(s,'DEMO101'),false);assert.ok(!D.completedLearning(s).includes('DEMO101'));
 }
 const unknown=base();unknown.academicRecords=[{courseId:'DEMO101',result:'unknown',grade:'D-'}];assert.ok(includes(unknown,'DEMO101'));assert.ok(!D.completedLearning(unknown).includes('DEMO101'));
 unknown.profile.courses.push('DEMO101');assert.equal(includes(unknown,'DEMO101'),true);
 unknown.academicRecords[0].grade=null;assert.equal(includes(unknown,'DEMO101'),false);
});
test('failed academic results override stale completion and supply a retake label',()=>{
 const s=base();s.profile.courses=['DEMO101'];s.activities.DEMO101='Completed';s.academicRecords=[{courseId:'DEMO101',result:'failed',grade:'F'}];
 assert.ok(!D.completedLearning(s).includes('DEMO101'));assert.equal(D.recommendations(s).find(x=>x.id==='DEMO101').retake,true);
 s.academicRecords[0]={courseId:'DEMO101',result:'in-progress',grade:null};assert.equal(includes(s,'DEMO101'),false);
});
test('ongoing learning stays available to planning and generation validation',()=>{
 const s=base();s.activities.DEMO101='In Progress';
 assert.equal(includes(s,'DEMO101'),false);
 assert.ok(D.recommendations(s,{includeInProgress:true}).some(row=>row.id==='DEMO101'));
 const plan=D.localPlan(s);assert.ok(plan.some(row=>row.id==='DEMO101'));
 assert.deepEqual(D.validatePlan(plan,s),plan);
 assert.equal(s.activities.DEMO101,'In Progress');
 s.activities.DEMO101='Pending';assert.ok(includes(s,'DEMO101'));
});
