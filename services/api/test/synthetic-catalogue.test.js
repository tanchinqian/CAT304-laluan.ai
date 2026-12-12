const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');const os=require('node:os');const path=require('node:path');
const {execFileSync}=require('node:child_process');
delete process.env.CATALOGUE_PATH;
const D=require('../src/domain');
const {buildDemoCatalogue,programmeId}=require('../../../scripts/build-synthetic-catalogue.cjs');
test('ten distinct synthetic courses extend a clone without changing official courses or programmes',()=>{
 const before=JSON.stringify(D.catalog), demo=buildDemoCatalogue(D.catalog);
 assert.equal(JSON.stringify(D.catalog),before);
 assert.equal(demo.courses.length,D.catalog.courses.length);
 assert.deepEqual(demo.courses.filter(row=>!row.synthetic),D.catalog.courses.filter(row=>!row.synthetic));
 assert.deepEqual(demo.resources,D.catalog.resources);
 assert.deepEqual(demo.programmes.slice(0,D.catalog.programmes.length),D.catalog.programmes);
 const additions=demo.courses.filter(row=>row.synthetic);
 assert.equal(additions.length,10);assert.equal(new Set(additions.map(row=>row.id)).size,10);
 assert.equal(new Set(additions.map(row=>row.name.toLowerCase())).size,10);
 assert.ok(additions.every(row=>!D.catalog.courses.filter(original=>!original.synthetic).some(original=>original.name.toLowerCase()===row.name.toLowerCase())));
 for(const row of additions){
  assert.match(row.name,/Synthetic demo course/);assert.deepEqual(row.skills,[]);assert.deepEqual(row.offerings,[]);
  assert.deepEqual(row.programmeIds,[programmeId]);assert.equal(row.credits,3);assert.ok(row.outcomes.length>=3);
  assert.equal(row.planningEvidence[0].enforceable,false);assert.match(row.source,/not a USM handbook/);
 }
 assert.throws(()=>buildDemoCatalogue(demo),/conflicts/);
});
test('loaded demo validates years, prerequisites, NLP evidence and completion filtering',()=>{
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'laluan-synthetic-'));
 const target=path.join(directory,'catalogue.json');fs.writeFileSync(target,JSON.stringify(buildDemoCatalogue(D.catalog)));
 try{
 const code=`
 const assert=require('node:assert/strict'), D=require('./services/api/src/domain');
 const s=D.initial();s.profile={programme:'${programmeId}',year:'2',careerId:'software',courses:[],courseYears:{}};
 assert.ok(D.courseAllowed('SYN-WEB201',s.profile.programme));assert.equal(D.courseAllowed('SYN-WEB201','US6481003'),false);
 D.validateProfile({...s.profile,year:'1',courses:['SYN-WEB201'],courseYears:{'SYN-WEB201':'1'}});
 D.validateProfile({...s.profile,courses:['SYN-WEB201'],courseYears:{'SYN-WEB201':'2'}});
 D.validateProfile({...s.profile,year:'3',courses:['SYN-WEB201'],courseYears:{'SYN-WEB201':'3'}});
 assert.throws(()=>D.validateProfile({...s.profile,courses:['SYN-WEB201'],courseYears:{'SYN-WEB201':'3'}}),/years of study/);
 const match={skillId:'programming',method:'phrase',score:1,evidence:D.itemById('SYN-WEB201').outcomes[0]};
 s.nlpMappings={careerId:'software',version:'synthetic-fixture',courses:{'SYN-WEB201':[match],'SYN-API301':[match]}};
 s.analysis=D.coverage(s);assert.ok(D.recommendations(s).some(row=>row.id==='SYN-WEB201'));
 s.activities['SYN-WEB201']='Completed';assert.ok(D.completedLearning(s).includes('SYN-WEB201'));assert.ok(!D.recommendations(s).some(row=>row.id==='SYN-WEB201'));assert.ok(D.coverage(s).covered.includes('programming'));
 s.activities['SYN-WEB201']='Pending';assert.ok(D.recommendations(s).some(row=>row.id==='SYN-WEB201'));
 const plan=D.localPlan(s);assert.ok(plan.some(row=>row.id==='SYN-WEB201'));D.validatePlan(plan,s);
 console.log('Demo runtime checks passed');`;
 const output=execFileSync(process.execPath,['-e',code],{cwd:path.resolve(__dirname,'../../..'),env:{...process.env,CATALOGUE_PATH:target},encoding:'utf8'});
 assert.match(output,/checks passed/);
 }finally{fs.rmSync(directory,{recursive:true,force:true});}
});


test('mixed courses remain outside official requirements and credit totals',()=>{
 const P=require('../src/learning-planning');
 assert.equal(D.catalog.courses.filter(c=>c.synthetic).length,10);
 assert.equal(D.catalog.syntheticAvailable,true);
 assert.ok(D.catalog.programmes.every(p=>p.requirements.every(row=>!row.courseId.startsWith('SYN-'))));
 const s=D.initial();s.profile={programme:'US6481003',year:'3',careerId:'software',courses:['CCA101','SYN-WEB201'],courseYears:{CCA101:'1','SYN-WEB201':'3'}};
 assert.deepEqual(D.validateProfile(s.profile),s.profile);
 s.academicRecords=P.validateRecords([{courseId:'CCA101',result:'passed',grade:'B'},{courseId:'SYN-WEB201',result:'passed',grade:'B'}],D.catalog,s.profile.programme);
 s.activities={'SYN-API301':'Pending'};const ledger=P.credits(s,D.catalog);
 assert.equal(ledger.earned,3);assert.equal(ledger.planned,0);assert.equal(ledger.demoEarned,3);assert.equal(ledger.demoPlanned,3);
 assert.notEqual(P.eligibility(D.itemById('SYN-API301'),s,D.catalog).status,'ineligible');
 const original=structuredClone(s.academicRecords);const next={...s.profile,programme:'US6481002'};P.switchProgramme(s,next,D.catalog);assert.ok(s.academicRecords.some(r=>r.courseId==='SYN-WEB201'));assert.deepEqual(s.academicRecordHistory.US6481003,original);
});
