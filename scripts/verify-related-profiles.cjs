// Isolated browser fixture: own API, disposable student sessions, mocked NLP/source responses.
const fs = require("node:fs/promises"), path = require("node:path");
const {spawn} = require("node:child_process"), {randomUUID,createHash} = require("node:crypto");
const {chromium,expect} = require("@playwright/test");
Object.assign(process.env,{AUTH_REQUIRED:"false",DATABASE_URL:"",GEMINI_API_KEY:"",
  CATALOGUE_PATH:path.resolve("services/api/src/catalogue.json"),NLP_API_URL:"http://related-fixture.invalid",
  WEB_ORIGIN:"http://127.0.0.1:15205"});
const {app} = require("../services/api/src/application"), store=require("../services/api/src/store");
const CR=require("../services/api/src/career-retrieval"), realFetch=global.fetch;
CR.retrieveCustomCareer=async()=>({ok:false,reason:"no_source_found",candidates:[]});
let available=true;
global.fetch=(url,options)=>{
  const target=String(url);
  if(target==="http://related-fixture.invalid/related-profiles") {
    const query=JSON.parse(options.body).query;
    return Promise.resolve(Response.json({available,threshold:0.35,model:"browser-fixture",
      profiles:available && query!=="Pastry chef" ? [{id:"cybersecurity",score:0.57},{id:"ml-engineer",score:0.55}] : []}));
  }
  if(target==="http://related-fixture.invalid/health")return Promise.resolve(Response.json({embeddingAvailable:true,pipelineVersion:"fixture"}));
  if(target==="http://related-fixture.invalid/match") {
    const body=JSON.parse(options.body),name=body.skills.find(name=>/programming/i.test(name)),evidence=body.outcomes.find(text=>/\bprogramming\b/i.test(text));
    return Promise.resolve(Response.json({matches:name && evidence ? [{name,evidence,score:1,method:"phrase"}] : [],comparisons:[],embeddingAvailable:true}));
  }
  return realFetch(url,options);
};

(async()=>{
  let server,web,browser;const sessions=[];
  try {
    await fs.mkdir("tmp",{recursive:true});await store.init();
    server=app.listen(0,"127.0.0.1");await new Promise(resolve=>server.once("listening",resolve));
    const api="http://127.0.0.1:"+server.address().port;
    web=spawn(process.execPath,["node_modules/vite/bin/vite.js","--config","apps/web/vite.config.ts","apps/web","--host","127.0.0.1","--port","15205"],{stdio:"ignore"});
    for(let attempt=0;attempt<40;attempt++) {
      if(web.exitCode!==null)throw Error("Fixture Vite server failed to start");
      try {if((await realFetch("http://127.0.0.1:15205")).ok)break;}catch{}
      await new Promise(resolve=>setTimeout(resolve,250));
    }
    browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||"msedge"});
    for(const width of [1365,390]) {
      available=true;const session=randomUUID();sessions.push(session);
      const headers={"Content-Type":"application/json","x-dev-session":session};
      const initial=await realFetch(api+"/api/workspace",{headers}).then(response=>response.json());
      const saved=await realFetch(api+"/api/profile",{method:"PUT",headers,body:JSON.stringify({revision:initial.revision,
        profile:{programme:"US6481003",year:"2",careerId:"",careerTitle:"AI Security Engineer",courses:["CCA101"]}})});
      if(!saved.ok)throw Error("Fixture profile could not be saved");
      const seeded=await saved.json();
      await store.update("dev:"+session,seeded.revision,async workspace=>{
        workspace.retrievedCareer={source:"legacy-fixture",canonicalTitle:"AI Ops Engineer",skills:[],matchedSkillIds:[]};
        workspace.careerRetrievalQuery="AI Security Engineer";
        workspace.careerRetrievalOutcome="source_checked";
        workspace.analysisStatus="Choose an assessment profile for your career goal on Academic Profile.";
      });
      const context=await browser.newContext({viewport:{width,height:1000}}),page=await context.newPage();page.setDefaultTimeout(10000);
      await context.addInitScript(value=>localStorage.setItem("laluan-session",value),session);
      await page.route("**/api/**",route=>route.continue({url:api+new URL(route.request().url()).pathname}));
      const errors=[];page.on("pageerror",error=>errors.push(error.message));
      async function navigate(name) {
        const button=page.getByRole("button",{name,exact:true,includeHidden:true});await button.waitFor({state:"attached"});
        if(!await button.isVisible())await page.getByRole("button",{name:"Menu",exact:true}).click();await button.click();
      }
      await page.goto("http://127.0.0.1:15205");await navigate("Academic Profile");
      const input=page.getByRole("combobox",{name:"Target career",exact:true});
      await expect(input).toHaveValue("AI Security Engineer");
      await expect(page.getByRole("button",{name:"Find related profiles",exact:true})).toHaveCount(0);
      await expect(page.getByText("AI Ops Engineer",{exact:true})).toHaveCount(0);
      await navigate("Skill-Gap Analysis");
      await expect(page.getByRole("heading",{name:"Choose a related profile",exact:true})).toBeVisible();
      await expect(page.getByText("Your academic profile is saved.",{exact:false})).toBeVisible();
      await expect(page.getByText("Choose an assessment profile",{exact:false})).toHaveCount(0);
      await page.getByRole("button",{name:"Choose related profile",exact:true}).click();
      await expect(input).toBeVisible();
      await page.getByRole("button",{name:/Find official career profile/}).click();
      await expect(page.getByRole("heading",{name:"Related profiles",exact:true})).toBeVisible();
      await expect(page.locator(".related-profiles").getByRole("status")).toContainText("No verified occupation profile was found for “AI Security Engineer”, but we found related profiles.");
      await expect(page.getByText("No verified occupation source found",{exact:true})).toHaveCount(0);
      await expect(page.getByText("AI Ops Engineer",{exact:true})).toHaveCount(0);
      const retained=await realFetch(api+"/api/workspace",{headers}).then(response=>response.json());
      if(retained.retrievedCareer?.canonicalTitle!=="AI Ops Engineer")throw Error("Failed search must preserve the legacy saved record");
      const summary=page.locator(".related-profile-list summary").filter({hasText:"Cybersecurity specialist"});
      await summary.focus();await page.keyboard.press("Enter");
      await expect(page.locator(".related-profile-list details[open]").getByText("Profile skills",{exact:true})).toBeVisible();
      if(await page.locator(".academic-context-grid").evaluate(element=>getComputedStyle(element).alignItems)!=="start")throw Error("Academic details must not stretch beside expanded suggestions");
      await page.screenshot({path:`tmp/related-profiles-${width}.png`,fullPage:true});
      await page.getByRole("button",{name:"Use Cybersecurity specialist",exact:true}).click();
      await expect(input).toHaveValue("AI Security Engineer");
      await expect(page.getByText("Selected profile:",{exact:false})).toBeVisible();
      await page.reload();await navigate("Skill-Gap Analysis");
      await expect(page.locator(".comparison-context")).toContainText("AI Security Engineer");
      await expect(page.locator(".comparison-context")).toContainText("Cybersecurity specialist");
      await expect(page.getByRole("heading",{name:"Ready to run analysis",exact:true})).toBeVisible();
      await expect(page.locator(".page-header").getByRole("button",{name:"Run Analysis",exact:true})).toBeEnabled();
      await page.locator(".page-header").getByRole("button",{name:"Run Analysis",exact:true}).click();
      await expect(page.getByText("Calculated",{exact:true})).toBeVisible();
      const matchedSkill=page.locator(".skill-row").filter({hasText:"Software programming — View Evidence"});
      await matchedSkill.locator("summary").focus();await page.keyboard.press("Enter");
      await expect(matchedSkill.getByRole("heading",{name:"Course: CCA101 — Programming Fundamentals",exact:true})).toBeVisible();
      await navigate("Academic Profile");await expect(input).toHaveValue("AI Security Engineer");
      available=false;await page.getByRole("button",{name:/Find official career profile/}).click();
      await expect(page.getByRole("button",{name:"Retry related profiles",exact:true})).toBeVisible();
      await expect(page.locator(".related-profiles")).not.toContainText("but we found related profiles");
      await expect(page.locator(".comparison-context")).toContainText("Cybersecurity specialist");
      available=true;await page.getByRole("button",{name:"Retry related profiles",exact:true}).click();
      await expect(page.locator(".related-profile-list")).toBeVisible();
      await page.getByRole("button",{name:"Remove comparison profile",exact:true}).click();
      await expect(page.locator(".comparison-context")).toHaveCount(0);await expect(input).toHaveValue("AI Security Engineer");
      await input.fill("Pastry chef");await input.press("Escape");
      await page.getByRole("button",{name:/Find official career profile/}).click();
      await expect(page.getByText("No close profiles were found in the current catalogue.",{exact:false})).toBeVisible();
      await expect(page.locator(".related-profiles")).not.toContainText("but we found related profiles");
      if(errors.length)throw Error(errors.join("; "));
      if(!await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))throw Error("Horizontal overflow");
      console.log(`PASS ${width}px: no-source recovery, keyboard preview, explicit selection, unchanged goal, reload, analysis, unavailable/retry, removal and empty results.`);
      await context.close();
    }
  } finally {
    await browser?.close();web?.kill();if(server)await new Promise(resolve=>server.close(resolve));
    for(const session of sessions)await fs.rm(path.resolve(".local-data",createHash("sha256").update("dev:"+session).digest("hex")+".json"),{force:true});
  }
})().catch(error=>{console.error(error.stack);process.exitCode=1});
