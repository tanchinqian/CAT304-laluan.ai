const {test}=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const {EventEmitter}=require('node:events');
const {ensureNlp}=require('../../../scripts/nlp-startup.cjs');
const health={status:'ok',phraseMatcher:'spacy',pipelineVersion:2,model:'sentence-transformers/all-MiniLM-L6-v2',threshold:.55,embeddingAvailable:false};
const spec={info:{title:'Laluan NLP Service',version:'0.1.0'},paths:{'/health':{get:{}},'/match':{post:{}},'/related-profiles':{post:{}}}};
const fixture=(overrides={})=>http.createServer((req,res)=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(req.url==='/health'?{...health,...overrides}:spec));});
const listen=server=>new Promise(resolve=>server.listen(0,'127.0.0.1',()=>resolve(server.address().port)));
const close=server=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});
const options=port=>({env:{NLP_API_URL:`http://127.0.0.1:${port}`,ENABLE_EMBEDDINGS:'false'},log:()=>{}});
async function vacant(){const server=fixture();const port=await listen(server);await close(server);return port;}
test('reuses a verified compatible endpoint without Python, and abort leaves it running',async()=>{
 const server=fixture(),port=await listen(server),controller=new AbortController();
 try{const result=await ensureNlp({...options(port),signal:controller.signal,exists:()=>false,spawnFn:()=>assert.fail('must not spawn')});assert.equal(result.reused,true);assert.equal(result.child,null);controller.abort();assert.equal((await fetch(`http://127.0.0.1:${port}/health`)).status,200);}finally{await close(server);}
});
test('occupied unrelated, mismatched model and unavailable embeddings fail before spawn and leave listeners alive',async()=>{
 for(const overrides of [{phraseMatcher:'other'},{model:'wrong-model'},{embeddingAvailable:true}]){
 const server=fixture(overrides),port=await listen(server);
 try{await assert.rejects(ensureNlp({...options(port),spawnFn:()=>assert.fail('must not spawn')}),/occupied.*No process was stopped/);assert.equal((await fetch(`http://127.0.0.1:${port}/health`)).status,200);}finally{await close(server);}
 }
 const server=http.createServer((_req,res)=>res.end('unrelated listener')),port=await listen(server);
 try{await assert.rejects(ensureNlp({...options(port),spawnFn:()=>assert.fail('must not spawn')}),/occupied/);assert.equal((await fetch(`http://127.0.0.1:${port}`)).status,200);}finally{await close(server);}
});
test('missing venv fails once before spawning',async()=>{
 const port=await vacant();await assert.rejects(ensureNlp({...options(port),exists:()=>false,spawnFn:()=>assert.fail('must not spawn')}),/create .venv/);
});
test('clean startup waits for owned readiness and abort stops only the owned child',async()=>{
 const port=await vacant(),server=fixture(),controller=new AbortController(),child=new EventEmitter();let kills=0,spawns=0;
 child.kill=()=>{kills++;server.close();server.closeAllConnections();};
 try{const result=await ensureNlp({...options(port),exists:()=>true,signal:controller.signal,spawnFn:(_python,args)=>{spawns++;assert.equal(args.at(-1),String(port));server.listen(port,'127.0.0.1');return child;}});assert.equal(result.reused,false);assert.equal(result.child,child);assert.equal(spawns,1);controller.abort();assert.equal(kills,1);}finally{if(server.listening)await close(server);}
});
test('early exit, spawn errors and timeout never cause repeated model starts',async()=>{
 for(const failure of ['exit','error','timeout']){
 const port=await vacant(),child=new EventEmitter();let spawns=0,kills=0;child.kill=()=>{kills++;};
 await assert.rejects(ensureNlp({...options(port),exists:()=>true,startupTimeout:40,spawnFn:()=>{spawns++;if(failure!=='timeout')setImmediate(()=>child.emit(failure,failure==='exit'?1:new Error('missing Python')));return child;}}),/NLP/);
 assert.equal(spawns,1);assert.equal(kills,1);
 }
});
test('cancelling model startup cleans up the owned child',async()=>{
 const port=await vacant(),controller=new AbortController(),child=new EventEmitter();let kills=0;child.kill=()=>{kills++;};
 await assert.rejects(ensureNlp({...options(port),exists:()=>true,signal:controller.signal,spawnFn:()=>{setImmediate(()=>controller.abort());return child;}}),/abort/i);assert.equal(kills,1);
});


test('combined launcher waits for NLP, survives reuse, and stops its own API/web on Ctrl+C',async()=>{
 const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
 for(const outcome of ['reuse','failure']){
  const processMock=new EventEmitter();Object.assign(processMock,{execPath:process.execPath});
  const children=[];
  const context={__dirname:path.resolve(__dirname,'../../../scripts'),AbortController,console:{error(){}},process:processMock,
   require(name){if(name==='dotenv')return {config(){}};if(name==='./nlp-startup.cjs')return {ensureNlp:async()=>{if(outcome==='failure')throw Error('NLP conflict');return {child:null,reused:true};}};
    if(name==='node:child_process')return {spawn(_command,args){const child=new EventEmitter();child.args=args;child.kill=()=>{child.killed=true;};children.push(child);return child;}};return require(name);}};
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../../../scripts/dev.js'),'utf8'),context);
  assert.equal(children.length,0);await new Promise(resolve=>setImmediate(resolve));
  if(outcome==='reuse'){assert.equal(children.length,2);processMock.emit('SIGINT');assert.ok(children.every(child=>child.killed));assert.equal(processMock.exitCode,0);}
  else{assert.equal(children.length,0);assert.equal(processMock.exitCode,1);}
 }
});


test('owned service with incompatible readiness fails promptly and is stopped without retries',async()=>{
 const port=await vacant(),server=fixture({embeddingAvailable:true}),child=new EventEmitter();let kills=0;
 child.kill=()=>{kills++;server.close();server.closeAllConnections();};
 try{await assert.rejects(ensureNlp({...options(port),exists:()=>true,spawnFn:()=>{server.listen(port,'127.0.0.1');return child;}}),/embedding readiness/);assert.equal(kills,1);}finally{if(server.listening)await close(server);}
});
