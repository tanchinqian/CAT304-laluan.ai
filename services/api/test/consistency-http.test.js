const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID,createHash}=require('node:crypto'),fs=require('node:fs/promises'),path=require('node:path');
Object.assign(process.env,{AUTH_REQUIRED:'false',DATABASE_URL:'',GEMINI_API_KEY:'fixture'});delete process.env.CATALOGUE_PATH;
const {app}=require('../src/application'),D=require('../src/domain'),store=require('../src/store'),{inputVersion}=require('../src/nlp-mappings');
test('completion and result changes reuse saved mappings, preserve the roadmap and remove deselected items across views',async t=>{
 let server;const id=randomUUID(),uid='dev:'+id;const realFetch=global.fetch;let providerCalls=0;
 t.mock.method(global,'fetch',(url,options)=>{if(!String(url).startsWith('http://127.0.0.1:')){providerCalls++;throw Error('Providers must not be called for completion');}return realFetch(url,options);});
 try{
  await store.init();const role=D.catalog.careers.find(r=>r.id==='software');
  await store.update(uid,0,async s=>{s.profile={programme:'US6481003',year:'2',careerId:'software',courses:['CCA101']};s.activities={'MS-RELATIONAL-CONCEPTS':'Pending'};s.plan=[{id:'MS-RELATIONAL-CONCEPTS',order:1,explanation:'Saved roadmap'}];s.planCareerId='software';s.planGeneration={provider:'gemini',model:'saved-model',generatedAt:'2026-12-01T00:00:00.000Z'};s.nlpMappings={careerId:'software',version:'fixture',inputVersion:inputVersion(role),courses:{CCA202:[{skillId:'database-management',method:'phrase',score:1,evidence:'fixture database outcome'}],CCA101:[{skillId:'programming',method:'phrase',score:1,evidence:'fixture'}],'MS-RELATIONAL-CONCEPTS':[{skillId:'database-management',method:'phrase',score:1,evidence:'Define normalization.'}]}};s.analysis=D.coverage(s);});
  server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port;let s;
  async function req(route,body,method='PATCH',status=200){const r=await realFetch(base+route,{method:body?method:'GET',headers:{'Content-Type':'application/json','x-dev-session':id},body:body?JSON.stringify({...body,revision:s.revision}):undefined});const value=await r.json();assert.equal(r.status,status,value.error);if(status===200)s=value;return value;}
  await req('/api/workspace');const provenance=structuredClone(s.planGeneration);const plan=structuredClone(s.plan),score=s.analysis.score;
  await req('/api/activity',{id:'MS-RELATIONAL-CONCEPTS',status:'In Progress'});assert.equal(s.analysis.score,score);assert.ok(!s.recommendations.some(row=>row.id==='MS-RELATIONAL-CONCEPTS'));assert.ok(s.planningOptions.some(row=>row.id==='MS-RELATIONAL-CONCEPTS'));
  await req('/api/workspace');assert.ok(s.planningOptions.some(row=>row.id==='MS-RELATIONAL-CONCEPTS'));assert.equal(s.analysis.score,score);
  await req('/api/activity',{id:'MS-RELATIONAL-CONCEPTS',status:'Completed'});assert.ok(s.analysis.score>score);assert.equal(s.activitySummary.remaining,0);assert.equal(s.plan[0].id,plan[0].id);assert.equal(s.roadmap.milestones[0].status,'Completed');
  await req('/api/activity',{id:'MS-RELATIONAL-CONCEPTS',status:'Pending'});assert.equal(s.analysis.score,score);assert.equal(s.activitySummary.remaining,1);
  await req('/api/academic-records',{records:[{courseId:'CCA101',result:'passed',grade:'B'}]},'PUT');assert.equal(s.creditLedger.earned,3);
  await req('/api/profile',{profile:{...s.profile,courses:[]}},'PUT',400);assert.equal(providerCalls,0);
  const before=s.revision;await req('/api/academic-records',{records:s.academicRecords,selection:{courses:['fake']}},'PUT',400);assert.equal(s.revision,before);
  const records=[...s.academicRecords,{courseId:'CCA102',result:'unknown',grade:null,semester:null}];
  await req('/api/academic-records',{records,selection:{courses:['CCA101','CCA102'],courseYears:{CCA102:'1'}}},'PUT');assert.ok(s.profile.courses.includes('CCA102'));assert.equal(s.profile.courseYears.CCA102,'1');
  await req('/api/academic-records',{records,selection:{courses:['CCA101'],courseYears:{}}},'PUT');assert.ok(!s.profile.courses.includes('CCA102'));assert.ok(s.academicRecords.some(r=>r.courseId==='CCA102'));assert.equal(s.creditLedger.earned,3);

  const originalPlan=structuredClone(s.plan);
  for(const result of ['in-progress','failed','passed','failed','unknown']){
    await req('/api/academic-records',{records:[...records,{courseId:'CCA202',result,grade:result==='passed'?'B':result==='failed'?'F':null}]},'PUT');
    const expected=['failed','unknown'].includes(result);
    assert.equal(s.recommendations.some(row=>row.id==='CCA202'),expected,result);
    if(result==='failed')assert.equal(s.recommendations.find(row=>row.id==='CCA202').retake,true);
    assert.deepEqual(s.plan,originalPlan);
    await req('/api/workspace');assert.equal(s.recommendations.some(row=>row.id==='CCA202'),expected);
  }
  assert.equal(providerCalls,0);assert.deepEqual(s.planGeneration,provenance);

  await req('/api/activities',{ids:[]},'PUT');assert.equal(s.plan.length,0);assert.equal(s.activitySummary.total,0);assert.equal(s.roadmap.status,'empty');assert.equal(s.planGeneration,undefined);assert.equal((await store.read(uid)).planGeneration,undefined);
  await req('/api/planning',{planning:{weeks:4,otherCredits:0,blocks:[],estimates:{},timetableConfirmed:true}},'PUT');
  await req('/api/timetable',{semester:s.semester,timetable:[{course:'CCA202',group:'A',day:'Monday',start:'09:00',end:'10:00'}]},'PUT');assert.equal(s.planning.timetableConfirmed,false);
  await store.update(uid,s.revision,async draft=>{draft.plan=[{id:'MS-RELATIONAL-CONCEPTS',order:1,explanation:'Saved plan'}];draft.planGeneration=provenance;});
  await req('/api/workspace');assert.deepEqual(s.planGeneration,provenance);
  const beforeReset=await store.read(uid);
  const stale=await realFetch(base+'/api/profile/reset',{method:'POST',headers:{'Content-Type':'application/json','x-dev-session':id},body:JSON.stringify({revision:s.revision-1})});assert.equal(stale.status,409);assert.deepEqual(await store.read(uid),beforeReset);
  await req('/api/profile/reset',{},'POST');assert.equal(s.profile.programme,'');assert.equal(s.profile.year,'1');assert.equal(s.profile.careerId,'');assert.deepEqual(s.profile.courses,[]);assert.deepEqual(s.academicRecords,[]);assert.deepEqual(s.academicRecordHistory,{});assert.equal(s.analysis,null);assert.deepEqual(s.plan,[]);assert.deepEqual(s.snapshots,[]);assert.equal(s.planGeneration,undefined);assert.equal((await store.read(uid)).planGeneration,undefined);
  assert.deepEqual(s.activities,beforeReset.activities);assert.deepEqual(s.timetable,beforeReset.timetable);assert.deepEqual(s.planning,beforeReset.planning);assert.equal(s.nlpMappings,undefined);assert.equal(s.relatedProfiles,undefined);
  await req('/api/workspace');assert.equal(s.profile.programme,'');assert.equal(s.planGeneration,undefined);assert.equal(providerCalls,0);
  // Legacy empty plans are cleaned in responses without a read-time storage write.
  await store.update(uid,s.revision,async draft=>{draft.planGeneration=provenance;});
  const legacy=await store.read(uid);
  await req('/api/workspace');assert.equal(s.planGeneration,undefined);assert.deepEqual(await store.read(uid),legacy);
  await req('/api/planning',{planning:s.planning},'PUT');assert.equal((await store.read(uid)).planGeneration,undefined);
  // Changed source mappings hide the obsolete plan and its provenance together.
  await store.update(uid,s.revision,async draft=>{draft.profile=beforeReset.profile;draft.plan=beforeReset.plan;draft.planGeneration=provenance;delete draft.nlpMappings;});
  await req('/api/workspace');assert.deepEqual(s.plan,[]);assert.equal(s.planGeneration,undefined);assert.match(s.analysisStatus,/Run Analysis/);
  assert.deepEqual((await store.read(uid)).planGeneration,provenance);assert.equal(providerCalls,0);


 }finally{if(server)await new Promise(r=>server.close(r));await fs.rm(path.resolve('.local-data',createHash('sha256').update(uid).digest('hex')+'.json'),{force:true});}
});
