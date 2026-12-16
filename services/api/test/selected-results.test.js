const {test}=require('node:test'),assert=require('node:assert/strict');
const {randomUUID,createHash}=require('node:crypto'),fs=require('node:fs/promises'),path=require('node:path');
Object.assign(process.env,{AUTH_REQUIRED:'false',DATABASE_URL:'',GEMINI_API_KEY:''});delete process.env.CATALOGUE_PATH;
const {app}=require('../src/application'),store=require('../src/store');
test('selected-course saves retain hidden passed/failed history without reselecting it or changing trackers',async()=>{
 const session=randomUUID(),uid='dev:'+session;let server;
 try{
 await store.init();await store.update(uid,0,async s=>{
  s.profile={programme:'US6481003',year:'4',careerId:'',careerTitle:'',courses:['CCA101'],courseYears:{CCA101:'1'}};
  s.academicRecords=[{courseId:'CCA101',result:'unknown',grade:null,semester:null},{courseId:'CCA102',result:'passed',grade:'B',semester:'2025/26-2'},{courseId:'CCA201',result:'failed',grade:'F',semester:'2025/26-1'}].map(record=>({...record,provenance:'student-reported'}));
  s.activities={CCA102:'Pending',CCA203:'Pending',CKC314:'Pending'};
 });
 server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port;
 async function req(route,body,status=200,method='PUT'){
  const response=await fetch(base+route,{method:body?method:'GET',headers:{'Content-Type':'application/json','x-dev-session':session},body:body?JSON.stringify(body):undefined});const result=await response.json();assert.equal(response.status,status,result.error);return result;
 }
 let s=await req('/api/workspace'),hidden=structuredClone(s.academicRecords.slice(1)),trackers=structuredClone((await store.read(uid)).activities);
 const records=s.academicRecords.map(r=>r.courseId==='CCA101'?{...r,result:'passed',grade:'B'}:r);
 s=await req('/api/academic-records',{revision:s.revision,records,selection:{courses:['CCA101'],courseYears:{CCA101:'1'}}});
 assert.deepEqual(s.profile.courses,['CCA101']);
 for(const row of hidden)assert.deepEqual(s.academicRecords.find(r=>r.courseId===row.courseId),row);
 assert.deepEqual((await store.read(uid)).activities,trackers);
 s=await req('/api/workspace');assert.deepEqual(s.profile.courses,['CCA101']);
 s=await req('/api/academic-records',{revision:s.revision,records:s.academicRecords,analyze:false});
 assert.deepEqual(s.profile.courses,['CCA101']);
 assert.deepEqual((await store.read(uid)).activities,trackers);
 s=await req('/api/profile',{revision:s.revision,profile:{...s.profile,year:'3'}});
 assert.deepEqual(s.profile.courses,['CCA101']);
 const saved=await store.read(uid);
 await req('/api/academic-records',{revision:s.revision-1,records:[],selection:{courses:[]}},409);
 await req('/api/academic-records',{revision:s.revision,records:[{courseId:'CCA101',result:'passed',grade:'F'}],selection:{courses:['CCA101']}},400);
 assert.deepEqual(await store.read(uid),saved);
 const failed=records.map(r=>r.courseId==='CCA101'?{...r,result:'failed',grade:'F'}:r);
 s=await req('/api/academic-records',{revision:s.revision,records:failed,selection:{courses:[],courseYears:{}}});assert.deepEqual(s.profile.courses,[]);
 for(const row of hidden)assert.deepEqual(s.academicRecords.find(r=>r.courseId===row.courseId),row);
 s=await req('/api/workspace');assert.equal(s.academicRecords.length,3);assert.deepEqual(s.profile.courses,[]);
 s=await req('/api/profile/reset',{revision:s.revision},200,'POST');assert.deepEqual(s.academicRecords||[],[]);assert.deepEqual(s.profile.courses,[]);assert.deepEqual((await store.read(uid)).activities,{});
 }finally{if(server)await new Promise(r=>server.close(r));await fs.rm(path.resolve('.local-data',createHash('sha256').update(uid).digest('hex')+'.json'),{force:true});}
});
