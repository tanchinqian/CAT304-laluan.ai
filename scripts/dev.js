const {spawn} = require('node:child_process');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
require('dotenv').config({path:path.join(root,'.env')});
const {ensureNlp} = require('./nlp-startup.cjs');
const controller = new AbortController();
const processes = [];
let stopping = false;
function stop(code=0) {
  if(stopping)return;
  stopping=true;controller.abort();
  for(const child of processes)if(!child.killed)child.kill();
  process.exitCode=code;
}
function watch(child,name) {
  processes.push(child);
  child.once('exit',(code,signal)=>{
    if(!stopping){console.error(`${name} stopped (${signal || code}). Shutting down owned development services.`);stop(code||1);}
  });
  child.once('error',()=>{if(!stopping){console.error(`${name} could not start. Check the logs and dependencies.`);stop(1);}});
}
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>stop());
(async()=>{
  const {child}=await ensureNlp({signal:controller.signal});
  if(stopping)return;
  if(child)watch(child,'NLP');
  watch(spawn(process.execPath,['services/api/src/server.js'],{cwd:root,stdio:'inherit'}),'API');
  watch(spawn(process.execPath,['node_modules/vite/bin/vite.js','--config','apps/web/vite.config.ts','apps/web','--strictPort'],{cwd:root,stdio:'inherit'}),'Web server');
})().catch(error=>{if(!stopping){console.error(error.message);stop(1);}});
