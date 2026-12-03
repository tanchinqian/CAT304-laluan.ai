const {test}=require('node:test');const assert=require('node:assert/strict');
const llm=require('../src/llm');
test('local-first validation, fallback, provider errors and cooldown',async t=>{
 const env={...process.env};t.after(()=>{for(const k of Object.keys(process.env))if(!(k in env))delete process.env[k];Object.assign(process.env,env);});
 Object.assign(process.env,{LOCAL_FIRST_PLANNING_ENABLED:'true',LLM_PROVIDER:'auto',GEMINI_API_KEY:'fixture',GEMINI_MODEL:'fixture',OLLAMA_FAILURE_LIMIT:'2',OLLAMA_COOLDOWN_MS:'1'});
 const valid=[{id:'TEST',order:1,explanation:'Skill coverage'}];const validate=x=>{assert.deepEqual(x,valid);return x;};let urls=[];
 const stub=t.mock.method(global,'fetch',async url=>{urls.push(String(url));return Response.json({done:true,done_reason:'stop',message:{content:JSON.stringify({activities:valid})}});});
 assert.equal((await llm.run({},validate)).provider,'ollama');assert.equal(urls.length,1);
 for(const failure of ['timeout','invalid','truncated','missing-model']){
  urls=[];stub.mock.mockImplementation(async url=>{urls.push(String(url));if(String(url).includes('/api/chat')){if(failure==='timeout')throw new DOMException('Timeout','TimeoutError');if(failure==='missing-model')return new Response('',{status:404});return Response.json({done:failure!=='truncated',message:{content:failure==='invalid'?'{}':JSON.stringify({activities:valid})}});}return Response.json({candidates:[{content:{parts:[{text:JSON.stringify({activities:valid})}]}}]});});
  const result=await llm.run({},validate);assert.equal(result.provider,'gemini');assert.equal(result.fallbackUsed,true);assert.equal(urls.filter(x=>x.includes('googleapis')).length,1);
 }
 stub.mock.mockImplementation(async()=>{throw Error('Offline');});await assert.rejects(llm.run({},validate));
 let calls=0;stub.mock.mockImplementation(async()=>{calls++;return new Response('',{status:401});});await assert.rejects(llm.run({},validate,'gemini'));assert.equal(calls,1);
});
