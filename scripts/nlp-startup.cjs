const net = require('node:net');
const path = require('node:path');
const {existsSync} = require('node:fs');
const {spawn} = require('node:child_process');
const {setTimeout: delay} = require('node:timers/promises');
const root = path.resolve(__dirname, '..');
function endpoint(env) {
  const url = new URL(env.NLP_API_URL || 'http://127.0.0.1:8000');
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) throw Error('NLP_API_URL must be an HTTP(S) endpoint without credentials, query or fragment.');
  return url;
}
function occupied(url) {
  return new Promise(resolve => {
    const socket = net.connect({host:url.hostname.replace(/^\[|\]$/g,''),port:Number(url.port || (url.protocol==='https:'?443:80))});
    const done=value=>{socket.destroy();resolve(value);};
    socket.setTimeout(1000,()=>done(true));
    socket.once('connect',()=>done(true));
    socket.once('error',error=>done(error.code!=='ECONNREFUSED'));
  });
}
async function identify(url, env, signal) {
  const base=url.href.replace(/\/$/,'');
  const get=async route=>{
    const response=await fetch(base+route,{signal:AbortSignal.any([signal,AbortSignal.timeout(1500)]),redirect:'error'});
    if(!response.ok)throw Error('NLP identification request failed.');
    return response.json();
  };
  const health=await get('/health');
  const spec=await get('/openapi.json');
  if(health.status!=='ok' || health.phraseMatcher!=='spacy' || health.pipelineVersion!==2 ||
    spec.info?.title!=='Laluan NLP Service' || spec.info?.version!=='0.1.0' ||
    !spec.paths?.['/health']?.get || !spec.paths?.['/match']?.post || !spec.paths?.['/related-profiles']?.post ||
    health.model!==(env.SENTENCE_TRANSFORMER_MODEL || 'sentence-transformers/all-MiniLM-L6-v2') ||
    health.threshold!==Number(env.SIMILARITY_THRESHOLD || .55) ||
    health.embeddingAvailable!==((env.ENABLE_EMBEDDINGS || 'true').toLowerCase()==='true')) {
    throw Object.assign(Error('NLP identity, model, matching configuration or embedding readiness does not match this project.'), {code:'NLP_INCOMPATIBLE'});
  }
}
async function ensureNlp({env=process.env,signal=new AbortController().signal,spawnFn=spawn,exists=existsSync,startupTimeout=180000,log=console.log}={}) {
  const url=endpoint(env);
  signal.throwIfAborted();
  if(await occupied(url)) {
    try { await identify(url,env,signal); }
    catch(error) {
      signal.throwIfAborted();
      throw Error(`NLP address ${url.origin} is occupied but could not be verified as compatible and ready. Check its /health and model settings; stop that service yourself or correct NLP_API_URL, then retry. No process was stopped. ${error.message}`);
    }
    log(`Reusing compatible NLP at ${url.origin}; this launcher will leave it running.`);
    return {child:null,reused:true};
  }
  signal.throwIfAborted();
  if(url.protocol!=='http:' || !['127.0.0.1','localhost','[::1]'].includes(url.hostname) || url.pathname!=='/') throw Error(`NLP at ${url.origin} is unavailable. Start the configured service or correct NLP_API_URL; remote services are not launched locally.`);
  const python=path.join(root,'.venv',process.platform==='win32'?'Scripts/python.exe':'bin/python');
  if(!exists(python))throw Error('NLP cannot start: create .venv and install services/nlp/requirements.txt. See docs/setup.md.');
  let child, failure, stopped=false;
  const stop=()=>{if(!stopped){stopped=true;child?.kill();}};
  try {
    child=spawnFn(python,['-m','uvicorn','main:app','--app-dir','services/nlp','--host',url.hostname==='localhost'?'127.0.0.1':url.hostname.replace(/^\[|\]$/g,''),'--port',url.port||'80'],{cwd:root,stdio:'inherit',env});
    child.once('error',()=>{failure=Error('NLP could not start. Check the project Python environment and installed dependencies.');});
    child.once('exit',(code,exitSignal)=>{failure=Error(`NLP exited (${exitSignal || code}) before readiness. Check Python dependencies, model-loading logs and the configured port. No automatic model reload was attempted.`);});
    signal.addEventListener('abort',stop,{once:true});
    log(`Starting NLP at ${url.origin}; waiting for model readiness…`);
    const deadline=Date.now()+startupTimeout;
    while(Date.now()<deadline) {
      signal.throwIfAborted();
      if(failure)throw failure;
      try {await identify(url,env,signal);signal.throwIfAborted();if(failure)throw failure;log(`NLP ready at ${url.origin}.`);return {child,reused:false};}
      catch(error) {if(failure)throw failure;signal.throwIfAborted();if(error.code==='NLP_INCOMPATIBLE')throw error;}
      await delay(250,undefined,{signal});
    }
    throw Error('NLP did not become compatible and ready within three minutes. Check model download/access, ENABLE_EMBEDDINGS and Python logs, then retry.');
  } catch(error) {stop();signal.removeEventListener('abort',stop);throw error;}
}
module.exports={ensureNlp};
