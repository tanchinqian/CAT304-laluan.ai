// Own fixture API, mock NLP, disposable file-backed students; never uses live credentials.
const { spawn }=require('node:child_process'),fs=require('node:fs/promises'),path=require('node:path'),{ randomUUID,createHash }=require('node:crypto');
const { chromium,expect }=require('@playwright/test');
Object.assign(process.env,{ AUTH_REQUIRED: 'false',DATABASE_URL: '',GEMINI_API_KEY: '',NLP_API_URL: 'http://planning-fixture.invalid',WEB_ORIGIN: 'http://127.0.0.1:15206' }); delete process.env.CATALOGUE_PATH;
const { app }=require('../services/api/src/application'),store=require('../services/api/src/store'),D=require('../services/api/src/domain'); const realFetch=global.fetch;
global.fetch=(url,options) => String(url).startsWith('http://planning-fixture.invalid')? Promise.resolve(Response.json(String(url).endsWith('/health')? { pipelineVersion: 'browser-planning-fixture' }:{ matches: [],comparisons: [] })):realFetch(url,options);
(async () => {
let server,web,browser; const sessions=[]; try {
    await fs.mkdir('tmp',{ recursive: true }); await store.init(); server=app.listen(0,'127.0.0.1'); await new Promise(r => server.once('listening',r)); const base='http://127.0.0.1:'+server.address().port;
    web=spawn(process.execPath,['node_modules/vite/bin/vite.js','--config','apps/web/vite.config.ts','apps/web','--host','127.0.0.1','--port','15206'],{ stdio: 'ignore' });
    for(let i=0;i<50;i++) { try { if((await realFetch('http://127.0.0.1:15206')).ok) break; } catch { } await new Promise(r => setTimeout(r,200)); }
    browser=await chromium.launch({ channel: process.env.BROWSER_CHANNEL||'msedge' });
    for(const width of [1365,390]) {
      const session=randomUUID(); sessions.push(session); await store.update('dev:'+session,0,async s => { s.profile={ programme: 'US6481003',year: '2',careerId: '',courses: ['CCA101'] }; s.activities={ 'MS-GIT-INTRO': 'Completed' }; s.activityCompletedAt={ 'MS-GIT-INTRO': new Date().toISOString() }; });
      const context=await browser.newContext({ viewport: { width,height: 1000 } }),page=await context.newPage(); page.setDefaultTimeout(12000); const errors=[]; page.on('pageerror',e => errors.push(e.message));
      await context.addInitScript(id => localStorage.setItem('laluan-session',id),session); await page.route('**/api/**',route => route.continue({ url: base+new URL(route.request().url()).pathname }));
      async function nav(name) { const button=page.getByRole('button',{ name,exact: true,includeHidden: true }); await button.waitFor({ state: 'attached' }); if(!await button.isVisible()) await page.getByRole('button',{ name: 'Menu',exact: true }).click(); await button.click(); }
      await page.goto('http://127.0.0.1:15206'); await nav('Academic Profile');
      await page.getByLabel('Completed in',{exact:false}).selectOption('2');
      await page.locator('.course-picker > summary').click();
      const toggle=page.locator('.course-list label').filter({hasText:'CCA102'}).getByRole('checkbox');
      await toggle.check();await expect(page.getByLabel('Completion year for CCA102',{exact:true})).toHaveValue('2');
      await toggle.uncheck();await expect(page.getByLabel('Completion year for CCA102',{exact:true})).toHaveCount(0);
      await page.locator('.course-picker > summary').click();
      await page.getByText('Record passed, failed or ongoing courses',{ exact: true }).click(); await page.getByLabel('Result for CCA101',{ exact: true }).selectOption('passed'); await page.getByLabel('Grade for CCA101',{ exact: true }).selectOption('C'); await page.getByRole('button',{ name: 'Save academic results',exact: true }).click();
      await expect(page.locator('.planning-totals').first()).toContainText('3'); await page.reload(); await nav('Academic Profile'); await page.getByText('Record passed, failed or ongoing courses',{ exact: true }).click(); await expect(page.getByLabel('Result for CCA101',{ exact: true })).toHaveValue('passed');
      const persisted=await store.read('dev:'+session); await store.update('dev:'+session,persisted.revision,async s => { s.activities['MS-RELATIONAL-CONCEPTS']='Pending'; s.plan=[{ id: 'MS-RELATIONAL-CONCEPTS',order: 1,explanation: 'Fixture: relational learning roadmap' }]; }); await page.reload();
      await nav('Learning Plan'); await page.getByText('Set study availability and workload',{ exact: true }).click(); await page.getByLabel('Planning weeks',{ exact: true }).fill('4'); await page.getByLabel('Other registered credits',{ exact: true }).fill('0'); await page.getByLabel('My saved timetable includes all current commitments.').check(); await page.getByRole('button',{ name: 'Add study block',exact: true }).click();
      await page.getByLabel('Estimated total hours for MS-RELATIONAL-CONCEPTS',{ exact: true }).fill('2'); await page.getByRole('button',{ name: 'Save study availability',exact: true }).click(); await expect(page.getByText('Changes saved.',{ exact: true })).toBeVisible();
      await expect(page.locator('.learning-planning .badge')).toHaveText('schedule-checked'); await expect(page.locator('.roadmap-milestones')).toContainText('Explore fundamental relational data concepts');
      await page.getByRole('button',{ name: 'Practice check for MS-GIT-INTRO',exact: true }).click(); await page.getByLabel('A version control system',{ exact: true }).check(); await page.getByRole('button',{ name: 'Check answer',exact: true }).click(); await expect(page.getByText('Correct.',{ exact: false })).toBeVisible();
      await page.reload(); await nav('Learning Plan'); await expect(page.getByText('Correct.',{ exact: false })).toBeVisible();
      await page.screenshot({ path: `tmp/learning-planning-${width}.png`,fullPage: true }); if(width===1365) await page.locator(".learning-planning").screenshot({path:"tmp/learning-roadmap-preview.png"});
      await page.getByText('Set study availability and workload',{ exact: true }).click(); await page.getByRole('button',{ name: 'Add study block',exact: true }).click(); await page.getByRole('button',{ name: 'Save study availability',exact: true }).click(); await expect(page.getByText('Study blocks must not overlap.',{ exact: true })).toBeVisible();
      if(errors.length) throw Error(errors.join('; ')); if(!await page.evaluate(() => document.documentElement.scrollWidth<=innerWidth)) throw Error('Horizontal overflow');
      console.log(`PASS ${width}px: academic results, credit display, reload, study capacity save, overlapping blocks rejected, practice check persisted; no browser errors/overflow.`); await context.close();
    }
  } finally { await browser?.close(); web?.kill(); if(server) await new Promise(r => server.close(r)); for(const id of sessions) await fs.rm(path.resolve('.local-data',createHash('sha256').update('dev:'+id).digest('hex')+'.json'),{ force: true }); }
})().catch(e => { console.error(e.stack); process.exitCode=1; });
