const root=require('node:path').resolve(__dirname,'..');

process.env.CATALOGUE_PATH=root+'/services/api/test/fixtures/catalogue.json';
process.env.LOCAL_FIRST_PLANNING_ENABLED='true';process.env.LLM_PROVIDER='auto';process.env.OLLAMA_URL='http://127.0.0.1:11434';process.env.OLLAMA_MODEL=process.argv[2]||'qwen3:4b';process.env.OLLAMA_THINK='false';process.env.GEMINI_FALLBACK_ENABLED='false';
const llm=require(root+'/services/api/src/llm'),D=require(root+'/services/api/src/domain');
(async()=>{
 const state=D.initial();state.profile.careerId='software';state.profile.courses=['DEMO101'];state.activities={'EXT-SQL':'Pending'};state.analysis=D.coverage(state);
 const input=llm.prompt(state,D.recommendations(state).map(({id,name,skills,prerequisites})=>({id,name,skills,prerequisites})));
 for(let run=1;run<=3;run++) {
 const local=await llm.run(input,a=>D.validatePlan(a,state));
 console.log(JSON.stringify({run,provider:local.provider,model:local.model,latencyMs:local.latencyMs,activities:local.activities.length,fallbackUsed:local.fallbackUsed}));
 }

})().catch(e=>{console.error('Smoke test failed:',e.category||'validation_or_provider_error');process.exitCode=1});
