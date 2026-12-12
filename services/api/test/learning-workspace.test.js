const { test }=require('node:test'),assert=require('node:assert/strict');
const { randomUUID,createHash }=require('node:crypto'),fs=require('node:fs/promises'),path=require('node:path');
process.env.AUTH_REQUIRED='false'; process.env.DATABASE_URL=''; process.env.GEMINI_API_KEY=''; delete process.env.CATALOGUE_PATH;
const {recordForGradeChoice}=require('../../../shared/academic-grades.mjs');
const D=require('../src/domain'),{ app }=require('../src/application'),store=require('../src/store');
test('learning workspace saves results/capacity, preserves failed revisions, isolates students and records optional quiz without awarding credits',async t => {
  const realFetch=global.fetch;
  t.mock.method(global,'fetch',(url,options) => String(url).endsWith('/health')? Promise.resolve(Response.json({ pipelineVersion: 'learning-fixture' })):String(url).endsWith('/match')? Promise.resolve(Response.json({ matches: [],comparisons: [] })):realFetch(url,options));
  const sessions=[randomUUID(),randomUUID()]; let server;
  try {
    await store.init(); server=app.listen(0,'127.0.0.1'); await new Promise(r => server.once('listening',r)); const base='http://127.0.0.1:'+server.address().port;
    let s; async function req(route,body,method='PUT',status=200,session=sessions[0]) { const r=await realFetch(base+route,{ method: body? method:'GET',headers: { 'Content-Type': 'application/json','x-dev-session': session },body: body? JSON.stringify(body):undefined }); const value=await r.json(); assert.equal(r.status,status,JSON.stringify(value)); if(status===200&&session===sessions[0]&&value.revision!==undefined) s=value; return value; }
    await req('/api/workspace'); await req('/api/profile',{ revision: s.revision,profile: { programme: 'US6481003',year: '2',careerId: '',careerTitle: '',courses: ['CCA101'] } });
    assert.equal(s.creditLedger.earned,0);
    await req('/api/academic-records',{ revision: s.revision,records: [{ courseId: 'CCA101',result: 'passed',grade: 'C',semester: '2025/26-2' }] }); assert.equal(s.creditLedger.earned,3);
    const prior=structuredClone(s); await req('/api/academic-records',{ revision: s.revision-1,records: [] },'PUT',409); await req('/api/academic-records',{ revision: s.revision,records: [{ courseId: 'CCA101',result: 'passed',grade: 'F' }] },'PUT',400);
    await req('/api/workspace'); assert.deepEqual(s.academicRecords,prior.academicRecords); assert.equal(s.revision,prior.revision);
    await req('/api/planning',{ revision: s.revision,planning: { weeks: 4,otherCredits: 0,estimates: { 'MS-GIT-INTRO': 2 },blocks: [{ day: 'Monday',start: '19:00',end: '20:00' }],readyExternal: ['MS-GIT-INTRO'],timetableConfirmed: true } }); assert.equal(s.planning.weeks,4);
    const other=await req('/api/workspace',null,'GET',200,sessions[1]); assert.equal(other.academicRecords,undefined); assert.equal(other.planning,undefined);
    await req('/api/quiz/MS-GIT-INTRO',null,'GET',400);
    await store.update('dev:'+sessions[0],s.revision,async value => { value.activities['MS-GIT-INTRO']='Completed'; value.activityCompletedAt['MS-GIT-INTRO']=new Date().toISOString(); }); await req('/api/workspace');
    const quiz=await req('/api/quiz/MS-GIT-INTRO'); assert.equal(quiz.answer,undefined); assert.equal(quiz.explanation,undefined);
    const earned=s.creditLedger.earned; await req('/api/quiz',{ revision: s.revision,id: 'MS-GIT-INTRO',version:quiz.version,answer: 0 },'POST'); assert.equal(s.quizAttempts.at(-1).correct,true); assert.equal(s.creditLedger.earned,earned);
    await req('/api/workspace'); assert.equal(s.quizAttempts.at(-1).correct,true);
    await req('/api/academic-records',{ revision: s.revision,records: [{ courseId: 'CCA101',result: 'failed',grade: 'F' }] }); assert.equal(s.creditLedger.earned,0); assert.ok(!s.profile.courses.includes('CCA101'));
    for (const choice of ['B','in-progress','D-','F']) {
      await req('/api/academic-records',{ revision: s.revision,records: [{ courseId: 'CCA101',...recordForGradeChoice(choice),semester:'2026/27-1' }] });
      assert.equal(s.creditLedger.earned,choice==='B'?3:0);
      const saved=structuredClone(s.academicRecords);
      await req('/api/workspace'); assert.deepEqual(s.academicRecords,saved);
      assert.equal(s.academicRecords[0].grade,choice==='in-progress'?null:choice);
    }

    await req('/api/academic-records',{revision:s.revision,records:[{courseId:'CCA101',result:'failed',grade:'F'},{courseId:'SYN-WEB201',result:'passed',grade:'B'}]});
    assert.equal(s.creditLedger.earned,0);assert.equal(s.creditLedger.demoEarned,3);assert.ok(s.profile.courses.includes('SYN-WEB201'));
    await req('/api/workspace');assert.equal(s.creditLedger.demoEarned,3);assert.ok(s.academicRecords.some(row=>row.courseId==='SYN-WEB201'&&row.grade==='B'));
  } finally { if(server) await new Promise(r => server.close(r)); for(const id of sessions) await fs.rm(path.resolve('.local-data',createHash('sha256').update('dev:'+id).digest('hex')+'.json'),{ force: true }); }
});
