const {test}=require('node:test');
const assert=require('node:assert/strict');
const {academicGrades,resultForGrade,gradeChoice,recordForGradeChoice}=require('../../../shared/academic-grades.mjs');
const P=require('../src/learning-planning');
test('single grade choices derive results without inventing low-grade passing rules',()=>{
 for(const grade of ['A','A-','B+','B','B-','C+','C'])assert.deepEqual(recordForGradeChoice(grade),{grade,result:'passed'});
 assert.deepEqual(recordForGradeChoice('F'),{grade:'F',result:'failed'});
 for(const grade of ['C-','D+','D','D-'])assert.equal(resultForGrade(grade),'unknown');
 assert.deepEqual(recordForGradeChoice('in-progress'),{grade:null,result:'in-progress'});
 assert.deepEqual(recordForGradeChoice('unknown'),{grade:null,result:'unknown'});
 assert.throws(()=>recordForGradeChoice('saved'));
 assert.throws(()=>recordForGradeChoice('made-up'));
 assert.ok(academicGrades.includes('D-'));
});
test('legacy records retain their saved meaning until a new choice is made',()=>{
 assert.equal(gradeChoice(), 'unknown');
 for(const record of [{grade:null,result:'passed'},{grade:null,result:'failed'},{grade:'D',result:'passed'},{grade:'B',result:'failed'},{grade:'C',result:'unknown'}])assert.equal(gradeChoice(record),'saved');
 assert.equal(gradeChoice({grade:'B',result:'passed'}),'B');
 assert.equal(gradeChoice({grade:null,result:'in-progress'}),'in-progress');
});
test('D-minus saves without granting unconfirmed earned credits',()=>{
 const catalog={courses:[{id:'A'}],programmes:[{id:'P',requirements:[{courseId:'A',credits:3,category:'core'}]}]};
 const records=P.validateRecords([{courseId:'A',...recordForGradeChoice('D-')}],catalog,'P');
 assert.equal(records[0].grade,'D-');
 assert.equal(P.credits({profile:{programme:'P',courses:['A']},academicRecords:records,activities:{},plan:[]},catalog).earned,0);
});
