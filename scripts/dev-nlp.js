const path = require('node:path');
require('dotenv').config({path:path.resolve(__dirname,'../.env')});
const {ensureNlp} = require('./nlp-startup.cjs');
const controller = new AbortController();
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>controller.abort());
ensureNlp({signal:controller.signal}).then(({child})=>{
  if(child)child.once('exit',(code,signal)=>{
    if(!controller.signal.aborted){console.error(`NLP stopped (${signal || code}). Check its logs, then restart npm run dev:nlp.`);process.exitCode=code||1;}
  });
}).catch(error=>{if(!controller.signal.aborted){console.error(error.message);process.exitCode=1;}});
