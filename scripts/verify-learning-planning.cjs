// Own fixture API, mock NLP, disposable file-backed students; never uses live credentials.
const { once }=require('node:events'),net=require('node:net');
const { spawn }=require('node:child_process'),fs=require('node:fs/promises'),path=require('node:path'),{ randomUUID,createHash }=require('node:crypto');
const { chromium,expect }=require('@playwright/test');
Object.assign(process.env,{ AUTH_REQUIRED: 'false',DATABASE_URL: '',GEMINI_API_KEY: '',NLP_API_URL: 'http://planning-fixture.invalid',WEB_ORIGIN: 'http://127.0.0.1:15206' }); delete process.env.CATALOGUE_PATH;
const { app }=require('../services/api/src/application'),store=require('../services/api/src/store'),D=require('../services/api/src/domain'); const realFetch=global.fetch;
global.fetch=(url,options) => String(url).startsWith('http://planning-fixture.invalid')? Promise.resolve(Response.json(String(url).endsWith('/health')? { pipelineVersion: 'browser-planning-fixture' }:{ matches: [],comparisons: [] })):realFetch(url,options);
(async () => {
let server,web,browser; const sessions=[]; try {
    await fs.mkdir('tmp',{ recursive: true }); await store.init(); server=app.listen(0,'127.0.0.1'); await new Promise(r => server.once('listening',r)); const base='http://127.0.0.1:'+server.address().port;
    const reserve=net.createServer();reserve.listen(0,'127.0.0.1');await once(reserve,'listening');const port=reserve.address().port;await new Promise(r=>reserve.close(r));const webUrl=`http://127.0.0.1:${port}`;
    web=spawn(process.execPath,['node_modules/vite/bin/vite.js','--config','apps/web/vite.config.ts','apps/web','--host','127.0.0.1','--port',String(port),'--strictPort'],{ stdio: 'ignore' });
    let ready=false;for(let i=0;i<50;i++) { if(web.exitCode!==null)throw Error('Owned fixture web server exited');try { if((await realFetch(webUrl)).ok){ready=true;break;} } catch { } await new Promise(r => setTimeout(r,200)); }if(!ready)throw Error('Owned fixture web server timed out');
    browser=await chromium.launch({headless:true,...(process.env.BROWSER_CHANNEL?{channel:process.env.BROWSER_CHANNEL}:{})});
    for(const width of [1365,1440,1920,390]) {
      const session=randomUUID(); sessions.push(session); await store.update('dev:'+session,0,async s => { s.profile={ programme: 'US6481003',year: '2',careerId: '',courses: ['CCA101'] }; s.activities={ 'MS-GIT-INTRO': 'Completed',CCA202:'Pending',CCA101:'Completed' }; s.activityCompletedAt={ 'MS-GIT-INTRO': new Date().toISOString() }; });
      const context=await browser.newContext({ viewport: { width,height: 1000 } }),page=await context.newPage(); page.setDefaultTimeout(12000); const errors=[]; page.on('pageerror',e => errors.push(e.message));
      await context.addInitScript(id => localStorage.setItem('laluan-session',id),session); await page.route('**/api/**',async route => route.fulfill({response:await route.fetch({url:base+new URL(route.request().url()).pathname})}));
      async function nav(name) { const button=page.getByRole('button',{ name,exact: true,includeHidden: true }); await button.waitFor({ state: 'attached' }); if(!await button.isVisible()) await page.getByRole('button',{ name: 'Menu',exact: true }).click(); await button.click(); }
      await page.goto(webUrl,{waitUntil:'domcontentloaded'}); await nav('Academic Profile');
      await page.getByLabel('Completed in',{exact:false}).selectOption('2');
      await page.locator('.course-picker > summary').click();
      const toggle=page.locator('.course-list label').filter({hasText:'CCA102'}).getByRole('checkbox');
      await toggle.check();await expect(page.getByLabel('Completion year for CCA102',{exact:true})).toHaveValue('2');await expect(page.locator('[aria-label="Results for selected courses"] > fieldset')).toHaveCount(2);await expect(page.getByLabel('Grade for CCA102',{exact:true})).toHaveCount(1);
      await toggle.uncheck();await expect(page.getByLabel('Completion year for CCA102',{exact:true})).toHaveCount(0);await expect(page.locator('[aria-label="Results for selected courses"] > fieldset')).toHaveCount(1);await expect(page.getByLabel('Grade for CCA102',{exact:true})).toHaveCount(0);
      await page.locator('.course-picker > summary').click();
      await expect(page.getByRole('heading',{name:'Academic results & credits',exact:true})).toBeVisible();
      const panels=page.locator('.academic-records-grid > section');await expect(panels).toHaveCount(2);
      const left=await panels.nth(0).boundingBox(),right=await panels.nth(1).boundingBox();
      const metrics=await panels.evaluateAll(nodes=>nodes.map(n=>{const s=getComputedStyle(n);return [s.paddingTop,s.paddingRight,s.paddingBottom,s.paddingLeft].join(',')}));
      if(metrics[0]!==metrics[1])throw Error('Academic panels have inconsistent padding');
      const gap=await page.locator('.academic-records-grid').evaluate(n=>parseFloat(getComputedStyle(n).gap));
      if(width>980){if(Math.abs(left.height-right.height)>1||Math.abs(left.y-right.y)>1||Math.abs(right.x-left.x-left.width-gap)>1)throw Error('Desktop panels must align side by side with the grid gap');}
      else if(Math.abs(left.x-right.x)>1||Math.abs(right.y-left.y-left.height-gap)>1)throw Error('Mobile panels must stack with the grid gap');
      await page.locator('#academic-profile').screenshot({path:`tmp/pinkkaito-profile-${width}.png`});
      await page.getByText('Record passed, failed or ongoing courses',{ exact: true }).click(); await page.getByLabel('Grade for CCA101',{ exact: true }).selectOption('C'); await page.getByRole('button',{ name: 'Save academic results',exact: true }).click();
      await expect(page.locator('.learning-planning').filter({has:page.getByRole('heading',{name:'Academic results & credits',exact:true})}).locator('.planning-totals')).toContainText('3'); await page.reload({waitUntil:'domcontentloaded'}); await nav('Academic Profile'); await page.getByText('Record passed, failed or ongoing courses',{ exact: true }).click(); await expect(page.getByLabel('Grade for CCA101',{ exact: true })).toHaveValue('C');
      const persisted=await store.read('dev:'+session); await store.update('dev:'+session,persisted.revision,async s => { s.activities['MS-RELATIONAL-CONCEPTS']='Pending'; s.plan=[{ id: 'MS-RELATIONAL-CONCEPTS',order: 1,explanation: 'Fixture: relational learning roadmap' }]; }); await page.reload({waitUntil:'domcontentloaded'});
      await nav('Learning Plan'); await expect(page.getByRole('heading',{name:'Academic results & credits',exact:true})).toHaveCount(0); await page.getByText('Set study availability and workload',{ exact: true }).click(); await page.getByLabel('Planning weeks',{ exact: true }).fill('4'); await page.getByLabel('Other registered credits',{ exact: true }).fill('0'); await page.getByLabel('My saved timetable includes all current commitments.').check(); await page.getByRole('button',{ name: 'Add study block',exact: true }).click();
      await page.getByLabel('Estimated total hours for MS-RELATIONAL-CONCEPTS',{ exact: true }).fill('2'); await page.getByRole('button',{ name: 'Save study availability',exact: true }).click(); await expect(page.getByText('Changes saved.',{ exact: true })).toBeVisible();
      await expect(page.locator('.learning-planning .badge').first()).toHaveText('draft'); await expect(page.locator('.roadmap-milestones')).toHaveCount(0);await expect(page.getByRole('heading',{name:'Learning activities',exact:true})).toHaveCount(1);
      await page.getByLabel('Planning weeks',{exact:true}).fill('5');
      await expect(page.getByLabel('Estimated total hours for CCA202',{exact:true})).toHaveAttribute('placeholder','120');
      await expect(page.getByText('Provider duration unknown',{exact:true})).toHaveCount(0);
      await expect(page.locator('.plan-toolbar')).toContainText('4 activities · 2 completed · 2 remaining');
      const university=page.getByRole('region',{name:'USM courses and electives'});
      const external=page.getByRole('region',{name:'External learning'});
      const usmCourse=university.locator('article').filter({hasText:'CCA101'});
      await usmCourse.getByText('Course learning outcomes',{exact:true}).click();
      await expect(usmCourse.locator('.course-outcomes li').first()).toBeVisible();
      await expect(external.locator('.learning-skill-tree')).toBeVisible();
      const diagram=external.getByRole('region',{name:'External skill diagram'});
      const root=diagram.getByRole('button',{name:'External learning',exact:true});
      await root.press('Enter');
      const overview=external.getByRole('region',{name:'Selected branch'});
      await expect(overview.getByRole('heading',{name:'All external courses'})).toBeVisible();
      await expect(overview.getByRole('button')).toHaveCount(2);
      await external.getByRole('button',{name:'List',exact:true}).click();
      await expect(external.locator('.learning-skill-tree')).toHaveCount(0);
      await expect(external.getByRole('button',{name:'List',exact:true})).toHaveAttribute('aria-pressed','true');
      await external.getByRole('button',{name:'Skill tree'}).click();
      await expect(external.getByRole('button',{name:'Skill tree'})).toHaveAttribute('aria-pressed','true');
      await external.getByRole('searchbox').fill('relational');
      const resource=external.locator('article').filter({hasText:'Explore fundamental relational data concepts'});
      const courseNodes=external.locator('.learning-tree-course');
      await expect(courseNodes).toHaveCount(1);
      await expect(external.locator('.learning-skill-edges g > path')).toHaveCount(2);
      await courseNodes.first().dblclick();
      await expect(resource.getByRole('button',{name:'Undo completion'})).toBeVisible();
      await expect(page.locator('.plan-toolbar')).toContainText('3 completed · 1 remaining');
      await resource.getByRole('button',{name:'Undo completion'}).click();
      await expect(resource.getByRole('button',{name:'Mark complete'})).toBeVisible();
      await expect(page.locator('.plan-toolbar')).toContainText('2 completed · 2 remaining');
      await external.getByRole('searchbox').clear();
      await expect(courseNodes).toHaveCount(2);
      await expect(external.locator('.learning-skill-edges g > path')).toHaveCount(3);
      const connected=await diagram.evaluate(region=>{
        const circles=[...region.querySelectorAll('.learning-tree-circle')].map(circle=>{
          const box=circle.getBoundingClientRect();
          return {x:box.x+box.width/2,y:box.y+box.height/2,r:box.width/2};
        });
        return [...region.querySelectorAll('.learning-skill-edges g > path')].every(path=>{
          const transform=path.getScreenCTM();
          return [0,path.getTotalLength()].every(length=>{
            const point=path.getPointAtLength(length);
            const screen=new DOMPoint(point.x,point.y).matrixTransform(transform);
            return circles.some(circle=>Math.abs(Math.hypot(screen.x-circle.x,screen.y-circle.y)-circle.r)<1);
          });
        });
      });
      if(!connected)throw Error('Diagram arrows must meet circle boundaries');
      const usmBox=await university.boundingBox(), externalBox=await external.boundingBox();
      if(width>980 ? externalBox.x<=usmBox.x : externalBox.y<=usmBox.y) throw Error('Learning Plan tracks are incorrectly positioned');
      await page.locator('.learning-plan-tracks').screenshot({path:`tmp/learning-plan-tracks-${width}.png`});
      await external.getByRole('button',{name:'List',exact:true}).click();await page.getByRole('button',{ name: 'Quick practice for Introduction to Git',exact: true }).click(); await page.getByLabel('A version control system',{ exact: true }).check(); await page.getByRole('button',{ name: 'Check answer',exact: true }).click(); await expect(page.getByRole('heading',{name:'Nice work!',exact:true})).toBeVisible();
      await expect(page.getByLabel('Planning weeks',{exact:true})).toHaveValue('5');
      await nav('Academic Profile');await page.getByRole('dialog',{name:'Discard unsaved changes?',exact:true}).getByRole('button',{name:'Cancel',exact:true}).click();await expect(page.getByRole('heading',{name:'Learning Plan',exact:true})).toBeVisible();
      await page.getByRole('button',{name:'Save study availability',exact:true}).click();await expect(page.getByText('Changes saved.',{exact:true})).toBeVisible();
      await page.reload({waitUntil:'domcontentloaded'}); await nav('Learning Plan'); await external.getByRole('button',{name:'List',exact:true}).click();await expect(page.getByText('Latest practice: Correct',{exact:true})).toBeVisible();
      await page.screenshot({ path: `tmp/learning-planning-${width}.png`,fullPage: true }); if(width===1365) await page.locator(".learning-planning").first().screenshot({path:"tmp/learning-roadmap-preview.png"});
      await page.getByText('Set study availability and workload',{ exact: true }).click(); await page.getByRole('button',{ name: 'Add study block',exact: true }).click(); await page.getByRole('button',{ name: 'Save study availability',exact: true }).click(); await expect(page.getByText('Study blocks must not overlap.',{ exact: true })).toBeVisible();
      await nav('My Semester Timetable');await page.getByRole('dialog',{name:'Discard unsaved changes?',exact:true}).getByRole('button',{name:'Discard changes',exact:true}).click();
      const times=page.getByRole('region',{name:'Course times',exact:true});
      const expectedYear2=D.catalog.courses.filter(c=>c.planningEvidence?.some(e=>e.programmeId==='US6481003'&&e.suggestedSemesters.some(t=>t.year===2))).map(c=>c.id);
      await expect(times.getByRole('status')).toHaveText(`${expectedYear2.length} courses need times`);
      await expect(times.locator('li')).toHaveCount(expectedYear2.length);
      for(const id of expectedYear2)await expect(times).toContainText(id);
      await expect(times).not.toContainText('CCA101');await expect(times).not.toContainText('MS-GIT-INTRO');
      await times.getByRole('button',{name:'Add times for CCA202',exact:true}).focus();await page.keyboard.press('Enter');
      const editor=page.getByRole('dialog',{name:'Session editor',exact:true});
      await expect(editor.getByLabel('Course',{exact:true})).toHaveValue('CCA202');
      await editor.getByLabel('Course',{exact:true}).fill('cca202');
      await editor.getByLabel('Start',{exact:true}).fill('09:00');await editor.getByLabel('End',{exact:true}).fill('10:00');
      await editor.getByRole('button',{name:'Add to timetable',exact:true}).click();
      await expect(times.getByRole('status')).toHaveText(`${expectedYear2.length-1} courses need times`);await expect(times).toContainText('Changes not saved');
      await page.getByRole('button',{name:'Save timetable & check conflicts',exact:true}).click();
      await expect(times).toContainText('1 session entered · Saved');
      await page.reload({waitUntil:'domcontentloaded'});await nav('My Semester Timetable');await expect(times).toContainText('1 session entered · Saved');
      await page.getByRole('button',{name:'List',exact:true}).click();await page.getByRole('button',{name:'Remove session 1',exact:true}).click();
      await expect(times.getByRole('status')).toHaveText(`${expectedYear2.length} courses need times`);await expect(times).toContainText('Changes not saved');
      await page.screenshot({path:`tmp/timetable-course-times-${width}.png`,fullPage:true});
      console.log(`PASS ${width}px timetable: missing times, course prefill via keyboard, case-insensitive matching, draft/saved state, reload and removal; year-2 handbook courses included without individual selection; external/prior-year completed courses excluded.`);
      await page.reload({waitUntil:'domcontentloaded'});await nav('Academic Profile');
      await page.getByLabel('Year of study',{exact:false}).selectOption('3');
      await page.getByRole('button',{name:'Save & analyse',exact:true}).click();
      await expect(page.getByText('Academic profile saved.',{exact:true})).toBeVisible();
      await nav('My Semester Timetable');
      const expectedYear3=D.catalog.courses.filter(c=>c.planningEvidence?.some(e=>e.programmeId==='US6481003'&&e.suggestedSemesters.some(t=>t.year===3))).map(c=>c.id);
      await expect(times.locator('li')).toHaveCount(expectedYear3.length+1);
      for(const id of expectedYear3)await expect(times).toContainText(id);
      await expect(times).not.toContainText('CKC214');
      await page.reload({waitUntil:'domcontentloaded'});await nav('My Semester Timetable');await expect(times).toContainText('Handbook Year 3');
      await nav('Academic Profile');
      await page.getByRole('button',{name:'Reset profile',exact:true}).click();const resetDialog=page.getByRole('dialog',{name:'Reset academic profile?',exact:true});await expect(resetDialog.getByRole('button',{name:'Cancel',exact:true})).toBeFocused();await resetDialog.screenshot({path:`tmp/reset-dialog-${width}.png`});await page.keyboard.press('Shift+Tab');await expect(resetDialog.getByRole('button',{name:'Reset profile',exact:true})).toBeFocused();await page.keyboard.press('Tab');await expect(resetDialog.getByRole('button',{name:'Cancel',exact:true})).toBeFocused();await page.keyboard.press('Escape');await expect(resetDialog).toHaveCount(0);await expect(page.getByRole('button',{name:'Reset profile',exact:true})).toBeFocused();
      await expect(page.getByLabel('Year of study',{exact:false})).toHaveValue('3');
      await page.getByRole('button',{name:'Reset profile',exact:true}).click();await page.getByRole('dialog',{name:'Reset academic profile?',exact:true}).getByRole('button',{name:'Reset profile',exact:true}).click();
      await expect(page.getByLabel('Year of study',{exact:false})).toHaveValue('1');
      await expect(page.getByRole('combobox',{name:'Target career',exact:true})).toHaveValue('');
      await expect(page.getByLabel('Programme',{exact:false})).toHaveValue('');
      await page.reload({waitUntil:'domcontentloaded'});await nav('Academic Profile');await expect(page.getByLabel('Year of study',{exact:false})).toHaveValue('1');
      console.log(`PASS ${width}px: reset cancel, confirm, empty profile and reload.`);
      const reset=await store.read('dev:'+session);
      await store.update('dev:'+session,reset.revision,async s => {
        const role=D.catalog.careers.find(entry=>entry.id==='software');
        s.profile={programme:'US6481003',year:'2',careerId:role.id,courses:['CCA101']};
        s.nlpMappings={
          careerId:role.id,version:'track-fixture',
          inputVersion:require('../services/api/src/nlp-mappings').inputVersion(role),
          courses:{
            CCA101:[{skillId:'programming',evidence:D.itemById('CCA101').outcomes[0],method:'phrase',score:1}],
            'MS-RELATIONAL-CONCEPTS':[{skillId:'database-management',evidence:D.itemById('MS-RELATIONAL-CONCEPTS').outcomes[0],method:'phrase',score:1}],
          },
        };
        s.plan=[{id:'MS-RELATIONAL-CONCEPTS',order:1,explanation:'Fixture learning activity'}];
        delete s.activities['MS-RELATIONAL-CONCEPTS'];
        s.analysis=D.coverage(s);
      });
      await page.reload({waitUntil:'domcontentloaded'});await nav('Learning Plan');
      const skillName=D.catalog.skills.find(entry=>entry.id==='database-management').name;
      await expect(external.locator('.learning-tree-skill').first()).toContainText(skillName);
      await diagram.getByRole('button',{name:skillName,exact:true}).click();
      await expect(overview.getByRole('button')).toHaveCount(1);
      await expect(overview.getByRole('button')).toHaveText('Explore fundamental relational data concepts');
      await usmCourse.getByText('Course learning outcomes',{exact:true}).click();
      await expect(usmCourse.locator('.course-outcomes .skill-tags').first()).toContainText(D.catalog.skills.find(entry=>entry.id==='programming').name);
      const resourceNode=diagram.getByRole('button',{name:'Explore fundamental relational data concepts',exact:true});
      await resourceNode.focus();
      await resourceNode.press('Enter');
      await resource.getByRole('button',{name:'Mark complete'}).click();
      await expect(resource.getByRole('button',{name:'Undo completion'})).toBeVisible();
      const updated=await store.read('dev:'+session);
      if(!updated.analysis.covered.includes('database-management')) throw Error('External completion did not update skill coverage');
      console.log(`PASS ${width}px: plan tracks, resource search and view toggle, scoped CLO evidence, generated activity completion, undo and recalculated skill coverage.`);
      await resource.getByRole('combobox').selectOption('In Progress');
      await expect(resource.getByRole('button',{name:'Mark complete',exact:true})).toBeVisible();
      const ongoing=await store.read('dev:'+session),ongoingScore=ongoing.analysis.score;
      await nav('Recommendations');
      const coveragePreview=page.getByRole('region',{name:'Selection coverage preview'});
      await expect(coveragePreview).toContainText('1 eligible selected activity could address 1 of');
      await expect(coveragePreview).toContainText(skillName);
      await expect(page.locator('.recommendation-list article').filter({hasText:'Explore fundamental relational data concepts'})).toHaveCount(0);
      await page.reload({waitUntil:'domcontentloaded'});await nav('Recommendations');
      await expect(coveragePreview).toContainText('1 eligible selected activity could address 1 of');
      if((await store.read('dev:'+session)).analysis.score!==ongoingScore)throw Error('Preview changed readiness');
      console.log(`PASS ${width}px: ongoing learning retained in coverage preview after reload, excluded from new opportunities; preview does not change readiness.`);
      for(const count of [1,12]){
        const saved=await store.read('dev:'+session);
        await store.update('dev:'+session,saved.revision,async s=>{
          const ids=D.catalog.programmes.find(p=>p.id==='US6481003').requirements.slice(0,count).map(r=>r.courseId);
          s.profile={programme:'US6481003',year:'4',careerId:'',courses:ids,courseYears:Object.fromEntries(ids.map(id=>[id,'1']))};
          s.academicRecords=ids.map(courseId=>({courseId,result:'unknown',grade:null,semester:null}));
          s.analysis=null;s.plan=[];
        });
        await page.reload({waitUntil:'domcontentloaded'});await nav('Academic Profile');
        await page.getByText('Record passed, failed or ongoing courses',{exact:true}).click();
        await expect(page.locator('.selected-course')).toHaveCount(count);
        await expect(page.locator('[aria-label="Results for selected courses"] > fieldset')).toHaveCount(count);
        const boxes=await panels.evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,height:r.height,width:r.width};}));
        if(width>980&&Math.abs(boxes[0].height-boxes[1].height)>1)throw Error(`Unequal expanded panel heights at ${width}/${count}`);
        const controls=await page.locator('.selected-course select').evaluateAll(nodes=>nodes.map(n=>({width:n.getBoundingClientRect().width,overflow:n.scrollWidth>n.clientWidth+1})));
        if(controls.some(c=>c.width<140||c.overflow))throw Error(`Squeezed completion-year control at ${width}/${count}`);
        if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('Academic profile overflow');
        await page.locator('#academic-profile').screenshot({path:`tmp/academic-profile-${width}-${count}.png`});
      }
      console.log(`PASS ${width}px: one/12-course academic layout with expanded grades and usable year controls.`);

      if(errors.length) throw Error(errors.join('; ')); if(!await page.evaluate(() => document.documentElement.scrollWidth<=innerWidth)) throw Error('Horizontal overflow');
      console.log(`PASS ${width}px: academic results, credit display, reload, study capacity save, overlapping blocks rejected, practice check persisted; no browser errors/overflow.`); await context.close();
    }
  } finally { await browser?.close(); if(web&&web.exitCode===null){web.kill();await once(web,'exit');} if(server) await new Promise(r => server.close(r)); for(const id of sessions) await fs.rm(path.resolve('.local-data',createHash('sha256').update('dev:'+id).digest('hex')+'.json'),{ force: true }); }
})().catch(e => { console.error(e.stack); process.exitCode=1; });
