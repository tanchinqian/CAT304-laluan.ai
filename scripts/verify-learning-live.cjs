// Explicit --live only: disposable Firebase account/PostgreSQL row, real NLP and bounded Gemini calls.
if(!process.argv.includes('--live')) throw Error('Use --live to authorise real-service verification.');
require('dotenv').config({ quiet: true });
const assert=require('node:assert/strict'),{ randomUUID }=require('node:crypto');
const { app }=require('../services/api/src/application'),store=require('../services/api/src/store');
const D=require('../services/api/src/domain');
(async () => {
let server,user; const report={ firebase: false,postgresql: false,nlp: false,gemini: false }; try {
    assert.equal(process.env.AUTH_REQUIRED,'true','Live check requires Firebase enforcement.'); assert.ok(store.pool,'Live check requires PostgreSQL.'); assert.ok(process.env.GEMINI_API_KEY&&process.env.GEMINI_MODEL,'Gemini must be configured.');
    await store.init(); const auth=require('firebase-admin/auth').getAuth(); const password='Laluan!'+randomUUID(); user=await auth.createUser({ email: 'laluan-test-'+randomUUID()+'@example.com',password,emailVerified: true });
    const signed=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(process.env.VITE_FIREBASE_API_KEY),{ method: 'POST',headers: { 'Content-Type': 'application/json' },body: JSON.stringify({ email: user.email,password,returnSecureToken: true }),signal: AbortSignal.timeout(20000) }); assert.ok(signed.ok,'Firebase sign-in failed'); const { idToken }=await signed.json(); report.firebase=true;
    server=app.listen(0,'127.0.0.1'); await new Promise(r => server.once('listening',r)); const base='http://127.0.0.1:'+server.address().port; let s;
    async function req(route,body,method='PUT') { const response=await fetch(base+route,{ method: body? method:'GET',headers: { 'Content-Type': 'application/json',Authorization: 'Bearer '+idToken },body: body? JSON.stringify({ ...body,revision: s.revision }):undefined,signal: AbortSignal.timeout(180000) }); const value=await response.json(); assert.equal(response.status,200,value.error||route); s=value; return value; }
    await req('/api/workspace'); await req('/api/profile',{ profile: { programme: 'US6481003',year: '2',careerId: '',careerTitle: '',courses: ['CCA101','CCA102','CCA103','CCA201'] } });
    await req('/api/academic-records',{ records: [{ courseId: 'CCA101',result: 'passed',grade: 'B',semester: '2025/26-1' }] }); assert.equal(s.creditLedger.earned,3);
    await req('/api/profile',{ profile: { ...s.profile,careerId: 'software',careerTitle: 'Software developer' } }); assert.ok(s.analysis,'Real NLP returned no analysis.'); report.nlp=true;
    console.log('Real NLP:',JSON.stringify({ score: s.analysis.score,university: s.recommendations.filter(x => x.kind==='course').map(x => x.id),external: s.recommendations.filter(x => x.kind==='external').map(x => x.id) }));
    const external=s.recommendations.find(x => x.kind==='external'); assert.ok(external,'No external source matched through the real pipeline.');
    await req('/api/activities',{ ids: [external.id] }); const score=s.analysis.score;
    await req('/api/planning',{ planning: { weeks: 14,otherCredits: 0,timetableConfirmed: true,blocks: [{ day: 'Sunday',start: '09:00',end: '12:00' }],estimates: { [external.id]: external.durationHours||3 },readyExternal: [external.id] } });
    await req('/api/plan',{ mode: 'gemini' },'POST'); assert.match(s.planStatus,/^Gemini plan/,'Live Gemini did not produce a validated plan.'); report.gemini=true; assert.ok(s.plan.some(x => x.id===external.id));
    await req('/api/activity',{ id: external.id,status: 'Completed' },'PATCH'); assert.ok(s.analysis.score>=score); assert.equal(s.creditLedger.earned,3);
    await req('/api/workspace'); assert.equal(s.activities[external.id],'Completed'); assert.equal(s.creditLedger.earned,3); const row=await store.pool.query('SELECT status FROM student_activity WHERE user_id=$1 AND activity_id=$2',[user.uid,external.id]); assert.equal(row.rows[0].status,'Completed'); report.postgresql=true;
    await req('/api/activity',{ id: external.id,status: 'Pending' },'PATCH'); assert.equal(s.analysis.score,score); console.log('PASS live:',JSON.stringify(report));
  } finally { if(server) await new Promise(r => server.close(r)); if(user) { await store.pool.query('DELETE FROM student WHERE user_id=$1',[user.uid]); await require('firebase-admin/auth').getAuth().deleteUser(user.uid); console.log('Cleaned up disposable Firebase account and PostgreSQL workspace.'); } await store.pool?.end(); }
})().catch(e => { console.error(e.message); process.exitCode=1; });
