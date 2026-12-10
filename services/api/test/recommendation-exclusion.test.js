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
