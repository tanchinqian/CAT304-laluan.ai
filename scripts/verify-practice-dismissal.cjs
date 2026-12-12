// Owned preview and mocked API only: no live accounts, providers or student storage.
const {spawn}=require('node:child_process'),net=require('node:net'),path=require('node:path');
const {once}=require('node:events');
const {chromium,expect}=require('@playwright/test');
delete process.env.CATALOGUE_PATH;
const D=require('../services/api/src/domain'),question=require('../data/external/quizzes.json')[0];
(async()=>{
 let web,browser;
 try{
  const reserve=net.createServer();reserve.listen(0,'127.0.0.1');await once(reserve,'listening');const port=reserve.address().port;await new Promise(r=>reserve.close(r));
  const root=path.resolve(__dirname,'..');
  web=spawn(process.execPath,['node_modules/vite/bin/vite.js','--config','apps/web/vite.config.ts','apps/web','--host','127.0.0.1','--port',String(port),'--strictPort'],{cwd:root,stdio:'ignore'});
  const url=`http://127.0.0.1:${port}`;let ready=false;
  for(let i=0;i<50;i++){if(web.exitCode!==null)throw Error('Fixture preview could not start.');try{if((await fetch(url)).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,100));}if(!ready)throw Error('Fixture preview timed out.');
  browser=await chromium.launch({headless:true,...(process.env.BROWSER_CHANNEL?{channel:process.env.BROWSER_CHANNEL}:{})});
  for(const viewport of [{width:1365,height:900},{width:390,height:900},{width:390,height:640},{width:320,height:640}]){
   const page=await browser.newPage({viewport}),errors=[];page.on('pageerror',error=>errors.push(error.message));
   const s=D.initial();Object.assign(s,{activities:{'MS-GIT-INTRO':'Completed'},recommendations:[],activityChecks:{},quizAvailable:['MS-GIT-INTRO'],quizAttempts:[]});
   let posts=0,delaySave=false,release;
   await page.route('**/api/**',async route=>{
    const pathname=new URL(route.request().url()).pathname;let data=s;
    if(pathname.endsWith('/config'))data={authRequired:false,storage:'Practice fixture',geminiConfigured:false,generationConfigured:false};
    else if(pathname.endsWith('/catalogue'))data=D.catalog;
    else if(pathname.endsWith('/quiz/MS-GIT-INTRO')){const {answer,explanation,...publicQuestion}=question;data=publicQuestion;}
    else if(pathname.endsWith('/quiz')&&route.request().method()==='POST'){
     posts++;if(posts===1)return route.fulfill({status:500,json:{error:'Fixture practice save failed'}});
     if(delaySave)await new Promise(resolve=>{release=resolve;});
     const body=route.request().postDataJSON();s.quizAttempts.push({activityId:body.id,version:body.version,answer:body.answer,correct:body.answer===question.answer,explanation:question.explanation,date:new Date().toISOString()});s.revision++;
    }
    await route.fulfill({json:data});
   });
   async function plan(){await expect(page.locator('#workspace-navigation')).toBeAttached();const button=page.getByRole('navigation',{name:'Workspace sections'}).getByRole('button',{name:'Learning Plan',exact:true});if(!await button.isVisible())await page.getByRole('button',{name:'Menu',exact:true}).click();await button.click();await page.getByRole('region',{name:'External learning',exact:true}).getByRole('button',{name:'List',exact:true}).click();}
   await page.goto(url);await plan();
   const launch=page.getByRole('button',{name:'Quick practice for Introduction to Git',exact:true}),close=page.getByRole('button',{name:'Close',exact:true}),radios=page.getByRole('radio'),check=page.getByRole('button',{name:'Check answer',exact:true});
   await launch.click();await close.focus();await page.keyboard.press('Enter');await expect(radios).toHaveCount(0);await expect(launch).toBeFocused();if(posts!==0)throw Error('Closing submitted an attempt.');
   await launch.click();await radios.nth(1).check();await close.click();await expect(launch).toBeFocused();if(posts!==0)throw Error('Closing a selected answer submitted it.');
   await launch.click();await radios.nth(1).check();await check.click();await expect(page.getByText('Fixture practice save failed',{exact:true})).toBeVisible();await expect(close).toBeEnabled();await close.click();await expect(page.getByText('Fixture practice save failed',{exact:true})).toBeVisible();await expect(radios).toHaveCount(0);await expect(launch).toBeFocused();if(s.quizAttempts.length!==0)throw Error('Failed save created history.');await page.getByRole('button',{name:'Dismiss notification',exact:true}).click();
   await launch.click();await radios.nth(1).check();await check.click();await expect(page.getByRole('heading',{name:'Let’s review this',exact:true})).toBeVisible();await page.getByRole('button',{name:'Try again',exact:true}).click();await expect(check).toBeDisabled();await expect(close).toBeEnabled();await radios.first().check();await check.click();await expect(page.getByRole('heading',{name:'Nice work!',exact:true})).toBeVisible();await page.getByRole('button',{name:'Done',exact:true}).click();await expect(launch).toBeFocused();if(s.quizAttempts.length!==2)throw Error('Retry/history changed.');
   delaySave=true;await launch.click();await radios.first().check();await check.click();await expect.poll(()=>typeof release).toBe('function');await close.click();await expect(radios).toHaveCount(0);release();await expect(launch).toBeEnabled();await expect(launch).toBeFocused();await expect(radios).toHaveCount(0);if(s.quizAttempts.length!==3)throw Error('Already submitted attempt was lost.');
   await page.reload();await plan();await expect(page.getByText('Latest practice: Correct',{exact:true})).toBeVisible();if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('Horizontal overflow');if(errors.length)throw Error(errors.join('\n'));
   await page.close();
  }
  console.log('PASS: Close before selection, after selection/failed save, in-flight response safety, focus restoration, retry/history/reload, keyboard and desktop/mobile layout (including 320px/short phones); pointer Close works while failed-save notification remains visible. API fully mocked.');
 }finally{if(browser)await browser.close();if(web&&web.exitCode===null){web.kill();await once(web,'exit');}}
})().catch(error=>{console.error(error);process.exitCode=1;});
