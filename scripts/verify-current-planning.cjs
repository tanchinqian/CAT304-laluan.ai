// Runs against a private fixture API and disposable student IDs.
const assert = require('node:assert/strict');
const { createHash, randomUUID } = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const net = require('node:net');
const { once } = require('node:events');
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

async function checkCoverage({ page, nav, session, webUrl }) {
  const identity='dev:'+session;
  await store.update(identity,(await store.read(identity)).revision,async state=>{
    state.profile.careerId='software'; state.activities={}; state.activityCompletedAt={};
    const role=D.catalog.careers.find(role=>role.id==='software');
    state.nlpMappings={careerId:role.id,version:'preview-fixture',inputVersion:inputVersion(role),courses:{
      'MS-GIT-INTRO':[{skillId:'version-control',score:1,method:'phrase',evidence:'track changes'}],
      'MS-RELATIONAL-CONCEPTS':[{skillId:'database-management',score:1,method:'phrase',evidence:'relational database concepts'}],
    }};
    state.analysis=D.coverage(state);
  });
  const initial=await store.read(identity);
  await page.goto(webUrl,{waitUntil:'domcontentloaded'});
  await nav('Skill-Gap Analysis');
  const skillList=page.locator('.skill-list-panel'), summary=page.getByRole('heading',{name:'Coverage summary'}).locator('..').locator('..');
  await expect(skillList).toBeVisible();
  await expect(summary).toBeVisible();
  const listBox=await skillList.boundingBox(), summaryBox=await summary.boundingBox();
  if(!listBox || !summaryBox) throw Error('Missing analysis panels');
  if((await page.evaluate(()=>innerWidth))>1020 && Math.abs(listBox.y-summaryBox.y)>1) throw Error('Analysis panels are misaligned');
  await nav('Recommendations');
  await page.getByRole('checkbox',{name:/Introduction to Git/}).check();
  const preview=page.getByRole('region',{name:'Selection coverage preview'});
  await expect(preview).toContainText(`1 of ${initial.analysis.missing.length} skill gaps`);
  await expect(preview.locator('.is-addressed')).toHaveCount(1);
  await expect(preview.locator('.is-unaddressed')).toHaveCount(initial.analysis.missing.length - 1);
  if(!await preview.evaluate(node=>Boolean(node.previousElementSibling?.matches('.underline-tabs')&&node.nextElementSibling?.matches('.rec-list-panel')))) throw Error('Preview position is incorrect');
  await page.getByRole('checkbox',{name:/Explore fundamental relational data concepts/}).check();
  await expect(preview.locator('.is-addressed')).toHaveCount(2);
  await expect(preview.locator('.is-unaddressed')).toHaveCount(initial.analysis.missing.length - 2);
  await nav('Learning Plan');
  await expect(page.getByRole('heading',{name:'Build your learning plan'})).toBeVisible();
  const after=await store.read(identity);
  if(after.revision!==initial.revision || Object.keys(after.activities).length || JSON.stringify(after.analysis)!==JSON.stringify(initial.analysis)) throw Error('Preview changed saved state');
  await nav('Recommendations');
  await page.getByRole('checkbox',{name:/Explore fundamental relational data concepts/}).uncheck();
  const [saveResponse] = await Promise.all([
    page.waitForResponse(response => new URL(response.url()).pathname === '/api/activities' && response.request().method() === 'PUT'),
    page.getByRole('button',{name:/Save selected activities/}).click(),
  ]);
  assert.equal(saveResponse.status(), 200, await saveResponse.text());
  assert.deepEqual(Object.keys((await store.read(identity)).activities), ['MS-GIT-INTRO']);
  await nav('Learning Plan');
  await expect(page.getByRole('heading',{name:'Learning activities'})).toBeVisible();
  const savedCoverage = page.getByRole('region', { name: 'Saved plan skill coverage' });
  await expect(savedCoverage).toBeVisible();
  await expect(savedCoverage.getByText('Skills not yet addressed by saved activities')).toBeVisible();
  assert.ok(await savedCoverage.evaluate(node => Boolean(node.closest('section')?.querySelector('h2')?.textContent === 'Learning activities')));
  await expect(savedCoverage.getByText('− Version control', { exact: true })).toHaveCount(0);
  await page.getByRole('region', { name: 'External learning' }).getByRole('button', { name: 'List', exact: true }).click();
  await page.getByLabel(/Status for MS-GIT-INTRO/).selectOption('In Progress');
  await expect.poll(async () => (await store.read(identity)).activities['MS-GIT-INTRO']).toBe('In Progress');
  await store.update(identity, (await store.read(identity)).revision, async state => {
    state.plan = [{ id: 'MS-GIT-INTRO', order: 1, explanation: 'Fixture plan' }];
    state.planGeneration = { provider: 'gemini', model: 'fixture-model', generatedAt: '2026-12-01T12:00:00.000Z' };
  });
  await page.reload();
  await nav('Learning Plan');
  await expect(page.getByText(/Generated by Gemini · fixture-model/)).toBeVisible();
  await nav('Recommendations');
  await expect(page.getByRole('checkbox',{name:/Introduction to Git/})).toHaveCount(0);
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
  let release, intercepted=false;
  await page.route('**/api/quiz/MS-GIT-INTRO', async route=>{
    intercepted=true;
    await new Promise(resolve=>{release=resolve;});
    await route.fulfill({status:200,json:{activityId:'MS-GIT-INTRO',version:'stale',question:'Stale response',options:['A','B']}});
  });
  await quick.press('Enter');
  await expect.poll(()=>intercepted && typeof release).toBe('function');
  await page.getByRole('button',{name:'Cancel',exact:true}).press('Enter');
  await expect(quick).toBeFocused();
  release();
  await page.unroute('**/api/quiz/MS-GIT-INTRO');
  await expect(page.locator('.practice-question')).toHaveCount(0);
  await page.route('**/api/quiz', route=>route.fulfill({status:500,json:{error:'Fixture practice save failed'}}));
  await quick.press('Enter');
  await page.getByRole('radio').nth(1).check();
  await page.getByRole('button',{name:'Check answer'}).click();
  await expect(page.getByRole('button',{name:'Close',exact:true})).toBeEnabled();
  await expect(page.getByText('Fixture practice save failed',{exact:true}).first()).toBeVisible();
  await page.getByRole('button',{name:'Close',exact:true}).click();
  await expect(quick).toBeFocused();
  await page.unroute('**/api/quiz');
  if ((await store.read('dev:'+session)).quizAttempts?.length) throw Error('Failed save recorded an attempt');
  let releaseSave;
  await page.route('**/api/quiz', async route=>{
    await new Promise(resolve=>{releaseSave=resolve;});
    await route.fulfill({status:500,json:{error:'Delayed fixture save failed'}});
  });
  await quick.press('Enter');
  await page.getByRole('radio').nth(1).check();
  await page.getByRole('button',{name:'Check answer'}).click();
  await expect.poll(()=>typeof releaseSave).toBe('function');
  await page.getByRole('button',{name:'Close',exact:true}).click();
  await expect(page.locator('.practice-question')).toHaveCount(0);
  releaseSave();
  await expect(quick).toBeFocused();
  await page.unroute('**/api/quiz');
  if ((await store.read('dev:'+session)).quizAttempts?.length) throw Error('Closed failed save recorded an attempt');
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

async function checkSemesterFilter({ page, nav, session, webUrl }) {
  for (const term of ['1', '2']) {
    const semester = `2026/27-${term}`;
    const timetable = [{ course: 'CCA202', group: 'L1', day: 'Monday', start: '09:00', end: '10:00', semester }];
    await store.update('dev:' + session, (await store.read('dev:' + session)).revision, async state => {
      state.semester = semester;
      state.timetable = timetable;
    });
    await page.goto(webUrl, { waitUntil: 'domcontentloaded' });
    await nav('Academic Profile');
    const filter = page.getByRole('group', { name: 'Checklist semester', exact: true });
    const otherTerm = term === '1' ? '2' : '1';
    const button = filter.getByRole('button', { name: `Sem ${otherTerm}`, exact: true });
    await button.focus();
    await button.press('Space');
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('heading', { name: `Current year of study checklist · Y2S${otherTerm}` })).toBeVisible();
    await expect(page.getByLabel('Semester', { exact: true })).toHaveValue(semester);
    await expect(page.getByText('Unsaved timetable changes', { exact: true })).toHaveCount(0);
    const [response] = await Promise.all([
      page.waitForResponse(r => new URL(r.url()).pathname === '/api/timetable' && r.request().method() === 'PUT'),
      page.getByRole('button', { name: 'Save timetable', exact: true }).click(),
    ]);
    assert.equal(response.status(), 200, await response.text());
    const payload = response.request().postDataJSON();
    assert.equal(payload.semester, semester);
    assert.deepEqual(payload.timetable, timetable);
    await page.reload();
    await nav('Academic Profile');
    await expect(page.getByLabel('Semester', { exact: true })).toHaveValue(semester);
    const saved = await store.read('dev:' + session);
    assert.equal(saved.semester, semester);
    assert.deepEqual(saved.timetable, timetable);
  }
}

async function checkSynthetic({ page, nav, session, webUrl }) {
  await page.goto(webUrl, { waitUntil: 'domcontentloaded' });
  await nav('Academic Profile');
  const toggle = page.getByRole('checkbox', { name: 'Include synthetic demo courses' });
  await expect(toggle).not.toBeChecked();
  await toggle.check();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByLabel('Course year').selectOption('2');
  await page.getByText('+ Add course', { exact: true }).click();
  await page.getByRole('searchbox', { name: /Search Year 2 course/ }).fill('SYN-WEB201');
  await page.getByRole('checkbox', { name: /SYN-WEB201/ }).check();
  await page.getByRole('button', { name: 'Save profile', exact: true }).click();
  await expect.poll(async () => (await store.read('dev:' + session)).profile.courses.includes('SYN-WEB201')).toBe(true);
  await toggle.uncheck();
  await expect(page.locator('[aria-label="Selected completed courses"]').getByText('SYN-WEB201', { exact: true })).toBeVisible();
  await nav('Learning Plan');
  await nav('Recommendations');
  await expect(page.getByRole('checkbox', { name: 'Include synthetic demo courses' })).not.toBeChecked();
}

async function checkPageSpacing({ page, nav, session, webUrl }) {
  const identity = 'dev:' + session;
  await store.update(identity, (await store.read(identity)).revision, async state => {
    state.profile.careerId = 'software';
    const role = D.catalog.careers.find(item => item.id === 'software');
    state.nlpMappings = { careerId: role.id, version: 'spacing-fixture', inputVersion: inputVersion(role), courses: {} };
    state.analysis = D.coverage(state);
  });
  await page.goto(webUrl, { waitUntil: 'domcontentloaded' });
  for (const name of ['Overview & progress', 'Academic Profile', 'Skill-Gap Analysis', 'Recommendations', 'Learning Plan']) {
    if (name !== 'Overview & progress') await nav(name);
    const header = page.locator('.page-header');
    await expect(header.getByRole('heading', { name, exact: true })).toBeVisible();
    for (const button of await header.getByRole('button', { disabled: false }).all()) {
      await button.click({ trial: true });
    }
    const metrics = await page.locator('.content').evaluate(content => {
      const bounds = content.getBoundingClientRect();
      const panels = [...content.querySelectorAll('.panel')].filter(panel => {
        const rect = panel.getBoundingClientRect();
        return rect.width && rect.height && getComputedStyle(panel).visibility !== 'hidden';
      });
      return {
        overflow: document.documentElement.scrollWidth > innerWidth,
        outside: panels.filter(panel => {
          const rect = panel.getBoundingClientRect();
          return rect.left < bounds.left - 1 || rect.right > bounds.right + 1;
        }).map(panel => panel.className),
        headerPadding: getComputedStyle(content.querySelector('.page-header')).padding,
      };
    });
    assert.equal(metrics.overflow, false, `${name} page overflow`);
    assert.deepEqual(metrics.outside, [], `${name} panels outside content`);
    if (process.env.LAYOUT_SCREENSHOTS) {
      await fs.mkdir(process.env.LAYOUT_SCREENSHOTS, { recursive: true });
      await page.screenshot({ path: path.join(process.env.LAYOUT_SCREENSHOTS, `${name.replaceAll(' ', '-')}-${await page.evaluate(() => innerWidth)}.png`) });
    }
  }
}

async function main() {
  let browser, web, server;
  const sessions = [];
  try {
    const { createServer } = await import('vite');
    const reservation = net.createServer();
    reservation.listen(0, '127.0.0.1');
    await once(reservation, 'listening');
    const webPort = reservation.address().port;
    await new Promise(resolve => reservation.close(resolve));
    web = await createServer({
      root: path.resolve('apps/web'),
      configFile: path.resolve('apps/web/vite.config.ts'),
      server: { host: '127.0.0.1', port: webPort, strictPort: true },
    });
    await web.listen();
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
        ['semester filter preserves saved classes', checkSemesterFilter],
        ['synthetic course opt-in and saved work', checkSynthetic],
        ['page spacing and overflow', checkPageSpacing],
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
