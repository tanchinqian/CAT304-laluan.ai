const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs/promises"),path=require("node:path");
const {randomUUID,createHash}=require("node:crypto");
process.env.AUTH_REQUIRED="false";process.env.DATABASE_URL="";process.env.GEMINI_API_KEY="fixture-key";process.env.GEMINI_MODEL="fixture-model";
delete process.env.CATALOGUE_PATH;
const CR=require("../src/career-retrieval"),{createCareerProfileCache,getCareerProfileCache}=require("../src/career-profile-cache");
const {sourceFetch}=require("./fixtures/career-source.cjs");
const {app}=require("../src/application"),store=require("../src/store");

test("HTTP source profiles are shared, require review, honour rejection and preserve state on failures",async t=>{
  const root=path.resolve(__dirname,"../../../tmp");await fs.mkdir(root,{recursive:true});
  const dir=await fs.mkdtemp(path.join(root,"source-http-test-")),cache=createCareerProfileCache(null,dir);
  const realRetrieve=CR.retrieveCustomCareer,realFetch=global.fetch;
  const good=sourceFetch();let mode="good",review="pending",server;
  t.mock.method(CR,"retrieveCustomCareer",(title,skills,options)=> mode==="failure"
    ? Promise.resolve({ok:false,reason:"source_unavailable",error:"Official fixture source is unavailable"})
    : realRetrieve(title,skills,{...options,cache,fetchFn:(mode==="empty"?sourceFetch({empty:true}):good).fetchFn}));
  t.mock.method(getCareerProfileCache(),"readVersion",async version=>{
    const profile=await cache.readVersion(version);return profile?{...profile,reviewStatus:review}:null;
  });
  t.mock.method(global,"fetch",(url,options)=>String(url).endsWith("/related-profiles")
    ? Promise.resolve(Response.json({available:false,profiles:[]})) : String(url).endsWith("/match")
    ? Promise.resolve(Response.json({matches:[],embeddingAvailable:false})) : realFetch(url,options));
  const sessions=[randomUUID(),randomUUID()];
  try{
    await store.init();server=app.listen(0,"127.0.0.1");await new Promise(r=>server.once("listening",r));
    const base="http://127.0.0.1:"+server.address().port;
    async function req(session,route,body,status=200){const response=await realFetch(base+route,{method:body?"POST":"GET",headers:{"Content-Type":"application/json","x-dev-session":session},body:body?JSON.stringify(body):undefined});assert.equal(response.status,status);return response.json();}
    let a=await req(sessions[0],"/api/workspace"),b=await req(sessions[1],"/api/workspace");
    a=await req(sessions[0],"/api/career/retrieve",{revision:a.revision,careerTitle:"Fixture Programmer"});
    assert.equal(a.retrievedCareer.reviewStatus,"pending");assert.equal(a.analysis,null);assert.equal(a.candidates,null);
    b=await req(sessions[1],"/api/career/retrieve",{revision:b.revision,careerTitle:" FIXTURE PROGRAMMER "});
    assert.equal(good.calls.model,1);assert.equal(b.careerRetrievalCached,true);assert.equal(b.retrievedCareer.version,a.retrievedCareer.version);
    await req(sessions[0],"/api/analyze",{revision:a.revision},400);
    const before=await req(sessions[0],"/api/workspace");
    mode="failure";await req(sessions[0],"/api/career/retrieve",{revision:a.revision,careerTitle:"Other"},503);
    assert.deepEqual((await req(sessions[0],"/api/workspace")).profile,before.profile);
    assert.equal((await req(sessions[0],"/api/workspace")).revision,before.revision);
    mode="empty";
    a=await req(sessions[0],"/api/career/retrieve",{revision:a.revision,careerTitle:"Missing Official Role"});
    assert.equal(a.careerRetrievalOutcome,"no_source_found");assert.deepEqual(a.profile,before.profile);
    mode="good";review="approved";
    a=await req(sessions[0],"/api/workspace");assert.equal(a.retrievedCareer.reviewStatus,"approved");
    a=await req(sessions[0],"/api/analyze",{revision:a.revision});assert.equal(a.analysis,null,"custom aggregate scoring is still unavailable");
    review="rejected";
    await req(sessions[0],"/api/analyze",{revision:a.revision},400);
    a=await req(sessions[0],"/api/workspace");assert.equal(a.retrievedCareer.reviewStatus,"rejected");assert.equal(a.candidates,null);
    assert.equal((await req(randomUUID(),"/api/workspace")).retrievedCareer,undefined);
  }finally{
    if(server)await new Promise(r=>server.close(r));
    for(const id of sessions)await fs.rm(path.resolve(__dirname,"../../../.local-data",createHash("sha256").update("dev:"+id).digest("hex")+".json"),{force:true});
    assert.ok(dir.startsWith(root+path.sep));await fs.rm(dir,{recursive:true,force:true});
  }
});
