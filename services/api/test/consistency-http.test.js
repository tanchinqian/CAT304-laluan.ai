const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID,createHash}=require('node:crypto'),fs=require('node:fs/promises'),path=require('node:path');
Object.assign(process.env,{AUTH_REQUIRED:'false',DATABASE_URL:'',GEMINI_API_KEY:'fixture'});delete process.env.CATALOGUE_PATH;
const {app}=require('../src/application'),D=require('../src/domain'),store=require('../src/store'),{inputVersion}=require('../src/nlp-mappings');
test('completion and result changes reuse saved mappings, preserve the roadmap and remove deselected items across views',async t=>{
 let server;const id=randomUUID(),uid='dev:'+id;const realFetch=global.fetch;let providerCalls=0;
 t.mock.method(global,'fetch',(url,options)=>{if(!String(url).startsWith('http://127.0.0.1:')){providerCalls++;throw Error('Providers must not be called for completion');}return realFetch(url,options);});
 try{
  await store.init();const role=D.catalog.careers.find(r=>r.id==='software');
  await store.update(uid,0,async s=>{s.profile={programme:'US6481003',year:'2',careerId:'software',courses:['CCA101']};s.activities={'MS-RELATIONAL-CONCEPTS':'Pending'};s.plan=[{id:'MS-RELATIONAL-CONCEPTS',order:1,explanation:'Saved roadmap'}];s.planCareerId='software';s.nlpMappings={careerId:'software',version:'fixture',inputVersion:inputVersion(role),courses:{CCA101:[{skillId:'programming',method:'phrase',score:1,evidence:'fixture'}],'MS-RELATIONAL-CONCEPTS':[{skillId:'database-management',method:'phrase',score:1,evidence:'Define normalization.'}]}};s.analysis=D.coverage(s);});
  server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port;let s;
  async function req(route,body,method='PATCH',status=200){const r=await realFetch(base+route,{method:body?method:'GET',headers:{'Content-Type':'application/json','x-dev-session':id},body:body?JSON.stringify({...body,revision:s.revision}):undefined});const value=await r.json();assert.equal(r.status,status,value.error);if(status===200)s=value;return value;}
  const existing = await store.read(uid);
  await store.update(uid, existing.revision, async draft => {
    draft.activities['retired-fixture'] = 'Pending';
  });
  await req('/api/workspace');
  await req('/api/activities', { ids: ['MS-RELATIONAL-CONCEPTS', 'new-invalid-id'] }, 'PUT', 400);
  await req('/api/activities', { ids: ['MS-RELATIONAL-CONCEPTS', 'retired-fixture'] }, 'PUT');
  assert.deepEqual(s.activities, { 'MS-RELATIONAL-CONCEPTS': 'Pending' });
  assert.equal(s.planNeedsUpdate, true);
  const plan=structuredClone(s.plan),score=s.analysis.score;
  await req('/api/activity',{id:'MS-RELATIONAL-CONCEPTS',status:'In Progress'});
  assert.ok(!s.recommendations.some(row => row.id === 'MS-RELATIONAL-CONCEPTS'));
  assert.ok(s.ongoingPlanOptions.some(row => row.id === 'MS-RELATIONAL-CONCEPTS' && row.addressed.includes('database-management')));
  await req('/api/plan', { mode: 'local', savedRecommendationsOnly: true }, 'POST');
  assert.equal(s.activities['MS-RELATIONAL-CONCEPTS'], 'In Progress');
  assert.equal(s.plan[0].id, 'MS-RELATIONAL-CONCEPTS');
  await req('/api/activity',{id:'MS-RELATIONAL-CONCEPTS',status:'Completed'});assert.ok(s.analysis.score>score);assert.equal(s.activitySummary.remaining,0);assert.equal(s.plan[0].id,plan[0].id);assert.equal(s.roadmap.milestones[0].status,'Completed');assert.ok(!s.recommendations.some(row => row.id === 'MS-RELATIONAL-CONCEPTS'));
  await req('/api/activity',{id:'MS-RELATIONAL-CONCEPTS',status:'Pending'});assert.equal(s.analysis.score,score);assert.equal(s.activitySummary.remaining,1);
  await store.update(uid, s.revision, async draft => {
    draft.activities.CCA102 = 'Pending';
    draft.activities.CCA103 = 'In Progress';
    draft.activities.CCA201 = 'Completed';
    draft.academicRecords = [{ courseId: 'CCA202', result: 'failed', grade: 'F' }];
  });
  await req('/api/workspace');
  assert.ok(s.recommendations.some(row => row.id === 'MS-RELATIONAL-CONCEPTS'));
  assert.ok(!s.recommendations.some(row => ['CCA103', 'CCA201', 'CCA202'].includes(row.id)));
  await req('/api/plan', { mode: 'local', savedRecommendationsOnly: true }, 'POST');
  assert.ok(s.activitySummary.ids.includes('CCA202'));
  assert.equal(s.roadmap.milestones.find(row => row.id === 'CCA202').status, 'Pending');
  assert.equal(s.roadmap.milestones.find(row => row.id === 'CCA103').status, 'In Progress');
  assert.deepEqual(s.plan.map(row => row.id), ['MS-RELATIONAL-CONCEPTS']);
  assert.deepEqual(s.activities, {
    'MS-RELATIONAL-CONCEPTS': 'Pending', CCA103: 'In Progress', CCA201: 'Completed',
  });
  await req('/api/activities', { ids: ['MS-RELATIONAL-CONCEPTS'] }, 'PUT');
  await req('/api/academic-records',{records:[{courseId:'CCA101',result:'passed',grade:'B'}]},'PUT');assert.equal(s.creditLedger.earned,3);
  await req('/api/profile',{profile:{...s.profile,courses:[]}},'PUT',400);assert.equal(providerCalls,0);
  const before=s.revision;await req('/api/academic-records',{records:s.academicRecords,selection:{courses:['fake']}},'PUT',400);assert.equal(s.revision,before);
  const records=[...s.academicRecords,{courseId:'CCA102',result:'unknown',grade:null,semester:null}];
  await req('/api/academic-records',{records,selection:{courses:['CCA101','CCA102'],courseYears:{CCA102:'2'}}},'PUT');assert.ok(s.profile.courses.includes('CCA102'));assert.equal(s.profile.courseYears.CCA102,'2');
  await req('/api/academic-records',{records,selection:{courses:['CCA101'],courseYears:{}}},'PUT');assert.ok(!s.profile.courses.includes('CCA102'));assert.ok(s.academicRecords.some(r=>r.courseId==='CCA102'));assert.equal(s.creditLedger.earned,3);

  await req('/api/activities',{ids:[]},'PUT');assert.equal(s.plan.length,0);assert.equal(s.activitySummary.total,0);assert.equal(s.roadmap.status,'empty');
  await req('/api/planning',{planning:{weeks:4,otherCredits:0,blocks:[],estimates:{},timetableConfirmed:true}},'PUT');
  await req('/api/timetable',{semester:s.semester,timetable:[{course:'CCA202',group:'A',day:'Monday',start:'09:00',end:'10:00'}]},'PUT');assert.equal(s.planning.timetableConfirmed,false);
  await store.update(uid, s.revision, async draft => {
    draft.planGeneration = { provider: 'gemini', model: 'legacy-fixture', generatedAt: '2026-12-01T00:00:00.000Z' };
  });
  await req('/api/workspace');
  const beforeReset=await store.read(uid);
  const stale=await realFetch(base+'/api/profile/reset',{method:'POST',headers:{'Content-Type':'application/json','x-dev-session':id},body:JSON.stringify({revision:s.revision-1})});assert.equal(stale.status,409);assert.deepEqual((await store.read(uid)).profile,beforeReset.profile);
  await req('/api/profile/reset', {}, 'POST');
  const reset = await store.read(uid);
  const { updatedAt, revision, ...workspace } = reset;
  const { revision: initialRevision, ...initialWorkspace } = require('../src/domain').initial();
  assert.deepEqual(workspace, initialWorkspace);
  assert.equal(revision, beforeReset.revision + 1);
  assert.ok(updatedAt);
  assert.equal(s.activitySummary.total, 0);
  await req('/api/workspace');assert.equal(s.profile.programme,'');assert.equal(providerCalls,0);

 }finally{if(server)await new Promise(r=>server.close(r));await fs.rm(path.resolve('.local-data',createHash('sha256').update(uid).digest('hex')+'.json'),{force:true});}
});
