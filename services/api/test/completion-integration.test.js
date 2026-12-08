const {test}=require('node:test'),assert=require('node:assert/strict');
process.env.CATALOGUE_PATH=require('node:path').join(__dirname,'fixtures/catalogue.json');
const D=require('../src/domain');
test('one completed-learning set deduplicates selections and tracker completions and excludes failed/ongoing results',()=>{
 const s=D.initial();s.profile.careerId='software';s.profile.courses=['DEMO101','DEMO101'];s.activities={DEMO101:'Completed','EXT-SQL':'Completed'};
 assert.deepEqual(D.completedLearning(s),['DEMO101','EXT-SQL']);const once=D.coverage(s).score;s.profile.courses=['DEMO101'];assert.equal(D.coverage(s).score,once);
 s.academicRecords=[{courseId:'DEMO101',result:'failed'}];assert.deepEqual(D.completedLearning(s),['EXT-SQL']);assert.ok(D.recommendations({...s,analysis:D.coverage(s)}).some(x=>x.id==='DEMO101'));
});
test('course years are metadata, retained for older clients, validated and never award credits',()=>{
 const p={programme:'Computing',year:'2',careerId:'software',courses:['DEMO101'],courseYears:{DEMO101:'1'}};
 assert.deepEqual(D.validateProfile(p).courseYears,{DEMO101:'1'});
 const legacy={...p};delete legacy.courseYears;assert.deepEqual(D.validateProfile(legacy,p).courseYears,p.courseYears);
 assert.throws(()=>D.validateProfile({...p,courseYears:{DEMO101:'3'}}));assert.throws(()=>D.validateProfile({...p,courses:[]}));
});
