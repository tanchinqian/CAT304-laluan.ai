// Runs against a private fixture API and disposable student IDs.
const assert = require('node:assert/strict');
const { createHash, randomUUID } = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium, expect } = require('@playwright/test');

Object.assign(process.env, {
  AUTH_REQUIRED: 'false',
  DATABASE_URL: '',
  GEMINI_API_KEY: '',
  NLP_API_URL: 'http://planning-fixture.invalid',
});
delete process.env.CATALOGUE_PATH;

const realFetch = global.fetch;
global.fetch = (url, options) => String(url).startsWith('http://planning-fixture.invalid')
  ? Promise.resolve(Response.json(String(url).endsWith('/health')
    ? { pipelineVersion: 'browser-planning-fixture' }
    : { matches: [], comparisons: [] }))
  : realFetch(url, options);
const store = require('../services/api/src/store');
const D = require('../services/api/src/domain');
const { inputVersion } = require('../services/api/src/nlp-mappings');

async function checkCoverage({ page, nav, session, webUrl, base }) {
  const identity='dev:'+session;
  await store.update(identity,(await store.read(identity)).revision,async state=>{
    state.profile.careerId='software'; state.activities={};
    const role=D.catalog.careers.find(role=>role.id==='software');
    state.nlpMappings={careerId:role.id,version:'preview-fixture',inputVersion:inputVersion(role),courses:{'MS-GIT-INTRO':[{skillId:'version-control',score:1,method:'phrase',evidence:'track changes'}]}};
    state.analysis=D.coverage(state);
  });
  const initial=await store.read(identity);
  const candidates=[
    {...D.itemById('MS-GIT-INTRO'),name:'Eligible Git',skills:['version-control'],addressed:['version-control'],eligibility:{status:'eligible',reasons:[]},conflicts:[]},
    {...D.itemById('MS-RELATIONAL-CONCEPTS'),name:'Unverified databases',skills:['database-management'],addressed:['database-management'],eligibility:{status:'unverified',reasons:[]},conflicts:[]},
  ];
  await page.route('**/api/workspace',async route=>{
    const r=await realFetch(base+'/api/workspace',{headers:{'x-dev-session':session}});
    const body=await r.json();
    body.analysis={careerId:'software',score:25,missing:['version-control','database-management'],covered:[],sources:{}};
    body.recommendations=body.activities["MS-GIT-INTRO"] === "In Progress" ? [] : candidates;
    await route.fulfill({json:body,headers:{'access-control-allow-origin':webUrl}});
  });
  await page.goto(webUrl,{waitUntil:'domcontentloaded'});
  await nav('Recommendations');
  await page.getByRole('checkbox',{name:/Eligible Git/}).check();
  const preview=page.getByRole('region',{name:'Selection coverage preview'});
  await expect(preview).toContainText('1 of 2 skill gaps');
  await expect(preview.locator('.is-addressed')).toHaveCount(1);
  await expect(preview.locator('.is-unaddressed')).toHaveCount(1);
  if(!await preview.evaluate(node=>Boolean(node.previousElementSibling?.matches('.underline-tabs')&&node.nextElementSibling?.matches('.rec-list-panel')))) throw Error('Preview position is incorrect');
  await page.getByRole('checkbox',{name:/Unverified databases/}).check();
  await expect(preview.locator('.is-addressed')).toHaveCount(2);
  await expect(preview.locator('.is-unaddressed')).toHaveCount(0);
  await nav('Learning Plan');
  await expect(page.getByRole('heading',{name:'Build your learning plan'})).toBeVisible();
  const after=await store.read(identity);
  if(after.revision!==initial.revision || Object.keys(after.activities).length || JSON.stringify(after.analysis)!==JSON.stringify(initial.analysis)) throw Error('Preview changed saved state');
  await nav('Recommendations');
  await page.getByRole('checkbox',{name:/Unverified databases/}).uncheck();
  await page.getByRole('button',{name:/Save selected activities/}).click();
  await expect.poll(async()=>Object.keys((await store.read(identity)).activities)).toEqual(['MS-GIT-INTRO']);
  await nav('Learning Plan');
  await expect(page.getByRole('heading',{name:'Learning activities'})).toBeVisible();
  const savedCoverage = page.getByRole('region', { name: 'Saved plan skill coverage' });
  await expect(savedCoverage).toBeVisible();
  await expect(savedCoverage.getByRole('heading', { name: 'Skills not addressed by this plan' })).toBeVisible();
  await expect(savedCoverage.getByText('− Version control', { exact: true })).toHaveCount(0);
  await page.getByRole('region', { name: 'External learning' }).getByRole('button', { name: 'List', exact: true }).click();
  await page.getByLabel(/Status for MS-GIT-INTRO/).selectOption('In Progress');
  await expect.poll(async () => (await store.read(identity)).activities['MS-GIT-INTRO']).toBe('In Progress');
  await page.reload();
  await nav('Recommendations');
  await expect(page.getByRole('checkbox',{name:/Eligible Git|Introduction to Git/})).toHaveCount(0);
  await expect(preview.locator('.is-addressed')).toHaveText(/Version control/);
  const ongoing = await store.read(identity);
  assert.equal(ongoing.analysis.score, initial.analysis.score);
}

async function checkPractice({ page, nav, session, webUrl, base }) {
  await page.goto(webUrl,{waitUntil:'domcontentloaded'});
  await nav('Learning Plan');
  const finished=page.getByRole('region',{name:'Completed activities'}); await expect(finished).toBeVisible(); await expect(finished.getByText('Programming Fundamentals',{exact:true})).toHaveCount(0); await expect(finished.getByText('Database Fundamentals',{exact:true})).toHaveCount(0); const quick=finished.getByRole('button',{name:/Quick practice for Introduction to Git/});
  await quick.focus(); await quick.press('Enter');
  await expect(page.locator('.practice-question')).toBeFocused();
  await page.getByRole('button',{name:'Close',exact:true}).press('Enter');
  await expect(page.locator('.practice-question')).toHaveCount(0);
  await expect(quick).toBeFocused();
  if ((await store.read('dev:'+session)).quizAttempts?.length) throw Error('Closing submitted an attempt');
  await quick.press('Enter');
  await expect(page.locator('.practice-question')).toBeFocused();
  await page.getByRole('radio').nth(1).check();
  await page.getByRole('button',{name:'Check answer'}).click();
  const result=page.locator('.practice-feedback');
  await expect(result).toBeFocused();
  {
    const retry=page.getByRole('button',{name:'Try again'});
    await retry.scrollIntoViewIfNeeded();
    const before=await page.evaluate(()=>window.scrollY);
    await retry.click();
    await expect(result).toHaveCount(0);
    if (Math.abs(await page.evaluate(()=>window.scrollY)-before)>2) throw Error('Retry moved the page');
    await page.getByRole('radio').first().check();
    await page.getByRole('button',{name:'Check answer'}).click();
    await expect(result).toBeFocused();
  }
  await expect(page.getByRole('link',{name:/Review learning material/})).toBeVisible();
  await page.getByRole('button',{name:'Done',exact:true}).click();
  await expect(quick).toBeFocused();
  const state=await store.read('dev:'+session);
  if(state.quizAttempts.map(a=>a.correct).join(',')!=='false,true' || state.activities.CCA202!=='Pending') throw Error('Attempt or saved selection missing');
  await page.reload(); await nav('Learning Plan');
  await expect(page.getByText(/Latest practice:/)).toBeVisible();
}

async function checkChecklist({ page, nav, session, webUrl, base }) {
  await page.goto(webUrl,{waitUntil:'domcontentloaded'});
  await nav('Academic Profile');
  const years=page.getByRole('group',{name:'Current year of study'});
  const checklist=page.getByRole('region',{name:'Current year of study checklist'});
  await expect(checklist.getByText(/Year 2 ·/)).toBeVisible();
  await expect(checklist.getByText('CCA102',{exact:true})).toHaveCount(0);
  await years.getByRole('button',{name:'Year 1',exact:true}).click();
  await page.getByRole('button',{name:'Save profile',exact:true}).click();
  await expect(checklist.getByText(/Year 1 ·/)).toBeVisible();
  await expect(checklist.getByText('CCA102',{exact:true})).toBeVisible();
  await expect(checklist.getByText('CCA101',{exact:true})).toHaveCount(0);
}

async function main() {
  let browser, web, server;
  const sessions = [];
  try {
    const { createServer } = await import('vite');
    web = await createServer({
      root: path.resolve('apps/web'),
      configFile: path.resolve('apps/web/vite.config.ts'),
      server: { host: '127.0.0.1', port: 0, strictPort: true },
    });
    await web.listen(0);
    const webUrl = 'http://127.0.0.1:' + web.httpServer.address().port;
    process.env.WEB_ORIGIN = webUrl;
    const { app } = require('../services/api/src/application');
    await store.init();
    await new Promise((resolve, reject) => {
      server = app.listen(0, '127.0.0.1', resolve);
      server.once('error', reject);
    });
    const base = 'http://127.0.0.1:' + server.address().port;
    const channel = process.env.BROWSER_CHANNEL;
    browser = await chromium.launch(channel ? { channel } : {});
    for (const width of [1365, 390]) {
      for (const [label, verify] of [
        ['coverage pills and saved selections', checkCoverage],
        ['quiz close, retry and persistence', checkPractice],
        ['current-year timetable checklist', checkChecklist],
      ]) {
        const session = randomUUID();
        sessions.push(session);
        await store.update('dev:' + session, 0, async state => {
          state.profile = { programme: 'US6481003', year: '2', careerId: '', courses: ['CCA101'] };
          state.activities = { 'MS-GIT-INTRO': 'Completed', CCA202: 'Pending', CCA101: 'Completed' };
          state.activityCompletedAt = { 'MS-GIT-INTRO': new Date().toISOString() };
        });
        const context = await browser.newContext({ viewport: { width, height: 1000 } });
        try {
          await context.addInitScript(id => localStorage.setItem('laluan-session', id), session);
          const page = await context.newPage();
          page.setDefaultTimeout(12000);
          const errors = [];
          page.on('pageerror', error => errors.push(error.message));
          await page.route('**/api/**', route => {
            const url = new URL(route.request().url());
            return route.continue({ url: base + url.pathname + url.search });
          });
          async function nav(name) {
            const button = page.getByRole('navigation', { name: 'Workspace sections', includeHidden: true })
              .getByRole('button', { name, exact: true, includeHidden: true });
            await button.waitFor({ state: 'attached' });
            if (!(await button.isVisible())) await page.getByRole('button', { name: 'Menu', exact: true }).click();
            await button.click();
          }
          await verify({ page, nav, session, webUrl, base });
          assert.deepEqual(errors, []);
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Page overflow');
          console.log('PASS', width, label);
        } finally {
          await context.close();
        }
      }
    }
  } finally {
    await browser?.close();
    await web?.close();
    if (server) await new Promise(resolve => server.close(resolve));
    for (const session of sessions) {
      const key = createHash('sha256').update('dev:' + session).digest('hex');
      await fs.rm(path.resolve('.local-data', key + '.json'), { force: true });
    }
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
