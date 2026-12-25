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
  VITE_FIREBASE_API_KEY: '',
  VITE_FIREBASE_AUTH_DOMAIN: '',
  VITE_FIREBASE_PROJECT_ID: '',
  VITE_FIREBASE_APP_ID: '',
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

async function seedPriorCoreResults(session) {
  const identity = 'dev:' + session;
  await store.update(identity, (await store.read(identity)).revision, async state => {
    state.profile.currentSemester = '1';
    state.academicRecords = ['CCA101','CCA102','CCA103','CKC111','CKC112','CKC113'].map(courseId => ({
      courseId, result: 'passed', grade: 'B', semester: null, provenance: 'student-reported',
    }));
  });
}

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
  await expect(page.getByText(/I meet the prerequisites:/)).toHaveCount(0);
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
  await page.getByRole('region', { name: 'External learning' }).getByRole('button', { name: 'List', exact: true }).click();
  const gitDetails = page.locator('details.resource-details').filter({ has: page.locator('summary', { hasText: 'Details — Introduction to Git' }) });
  await expect(gitDetails).toHaveAttribute('open', '');
  await expect(page.getByRole('link', { name: /Open Microsoft Learn resource/ })).toBeVisible();
  const savedCoverage = page.getByRole('region', { name: 'Saved plan skill coverage' });
  await expect(savedCoverage).toBeVisible();
  await expect(savedCoverage.getByText('Skills not yet addressed by saved activities')).toBeVisible();
  assert.ok(await savedCoverage.evaluate(node => Boolean(node.closest('section')?.querySelector('h2')?.textContent === 'Learning activities')));
  await expect(savedCoverage.getByText('− Version control', { exact: true })).toHaveCount(0);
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

async function checkPreparation({ page, nav, session, webUrl }) {
  const identity = 'dev:' + session;
  await store.update(identity, (await store.read(identity)).revision, async state => {
    state.profile = { programme: 'US6481004', year: '4', currentSemester: '1', careerId: 'software', courses: [] };
    state.activities = {};
    state.academicRecords = [{ courseId: 'CIC331', result: 'failed', grade: 'F' }];
    const role = D.catalog.careers.find(r => r.id === 'software');
    state.nlpMappings = { careerId: role.id, version: 'preparation-fixture', inputVersion: inputVersion(role),
      courses: { CIC432: [{ skillId: 'testing', score: 1, method: 'phrase', evidence: 'Fixture evidence' }] } };
    state.analysis = D.coverage(state);
  });
  await page.goto(webUrl, { waitUntil: 'domcontentloaded' });
  await nav('Recommendations');
  await expect(page.getByRole('checkbox', { name: /CIC432/ })).toBeDisabled();
  await expect(page.getByText(/CKC113.*Fundamental of Artificial Intelligence/).first()).toBeVisible();
  await store.update(identity, (await store.read(identity)).revision, async state => {
    state.academicRecords.push({ courseId: 'CKC113', result: 'passed', grade: 'B', semester: '2027/28-2' });
  });
  await page.reload();
  await nav('Recommendations');
  await expect(page.getByRole('checkbox', { name: /CIC432/ })).toBeDisabled();
  await expect(page.getByText(/Pass recorded in 2027\/28-2, after the planned semester 2026\/27-1/)).toBeVisible();
  await store.update(identity, (await store.read(identity)).revision, async state => {
    state.academicRecords.find(r => r.courseId === 'CKC113').semester = '2025/26-2';
  });
  await page.goto(webUrl, { waitUntil: 'domcontentloaded' });
  await nav('Recommendations');
  const elective = page.getByRole('checkbox', { name: /CIC432/ });
  await expect(elective).toBeEnabled();
  await elective.focus();
  await elective.press('Space');
  await expect(elective).toBeChecked();
  const [response] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === '/api/activities' && r.request().method() === 'PUT'),
    page.getByRole('button', { name: /Save selected activities/ }).click(),
  ]);
  assert.equal(response.status(), 200, await response.text());
  assert.equal((await store.read(identity)).activities.CIC432, 'Pending');
}

async function checkSavedOutcomes({ page, nav, session, webUrl }) {
  const identity = 'dev:' + session;
  await store.update(identity, (await store.read(identity)).revision, async state => {
    state.profile.courses = [];
    state.academicRecords = [
      { courseId: 'CCA201', result: 'in-progress', grade: null },
      { courseId: 'CCA102', result: 'failed', grade: 'F' },
    ];
    state.activities = {};
  });
  const openOutcomes = async () => {
    await page.goto(webUrl, { waitUntil: 'domcontentloaded' });
    await nav('Skill-Gap Analysis');
    await page.getByText('Review saved course outcomes', { exact: true }).click();
  };
  await openOutcomes();
  const picker = page.getByRole('combobox', { name: 'Course to review', exact: true });
  await expect(picker).toHaveValue('CCA201');
  await expect(picker.locator('option')).toHaveCount(1);
  const ongoing = page.getByRole('region', { name: 'Course outcomes for CCA201' });
  await expect(ongoing.getByText('In progress', { exact: true })).toBeVisible();
  await expect(ongoing.getByRole('listitem').first()).toBeVisible();

  await store.update(identity, (await store.read(identity)).revision, async state => {
    state.profile.courses = ['CCA101'];
    state.academicRecords.push({ courseId: 'CCA101', result: 'passed', grade: 'B' });
  });
  await openOutcomes();
  await expect(picker.locator('option')).toHaveCount(2);
  await expect(picker).toHaveValue('CCA101');
  await picker.focus();
  await expect(picker).toBeFocused();
  // Native select menus handle ArrowDown differently across operating systems.
  // Select the value through Playwright and verify the rendered outcome instead.
  await picker.selectOption('CCA201');
  await expect(picker).toHaveValue('CCA201');
  await expect(picker).toBeFocused();
  await expect(ongoing.getByRole('listitem').first()).toBeVisible();
  await picker.selectOption('CCA101');
  await expect(page.getByRole('region', { name: 'Course outcomes for CCA101' })).toBeVisible();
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
  await page.getByRole('button', { name: 'Week', exact: true }).click();
  const toolbar = page.locator('.timetable-toolbar');
  await expect(toolbar.getByLabel('Timetable end hour')).toBeVisible();
  const swapAxes = toolbar.getByRole('button', { name: 'Swap axes' });
  await swapAxes.click();
  await expect(swapAxes).toHaveAttribute('aria-pressed', 'true');
  await swapAxes.click();
  await expect(swapAxes).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Add class', exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'Session editor' });
  await expect(editor).toBeVisible();
  const coursePicker = editor.getByRole('combobox', { name: 'Course', exact: true });
  await coursePicker.click();
  const suggestions = editor.getByRole('listbox', { name: 'Course suggestions' });
  await expect(suggestions).toBeVisible();
  await coursePicker.press('ArrowDown');
  await expect(suggestions.getByRole('option').first()).toHaveAttribute('aria-selected', 'true');
  await coursePicker.press('Enter');
  await expect(suggestions).toHaveCount(0);
  await expect(coursePicker).not.toHaveValue('');
  await coursePicker.click();
  await coursePicker.press('Escape');
  await expect(suggestions).toHaveCount(0);
  await expect(editor).toBeVisible();
  await page.getByRole('heading', { name: 'Degree & goal', exact: true }).click();
  await expect(editor).toHaveCount(0);
  const cell = page.locator('.planning-cell[data-day="Monday"][data-hour="8"]');
  await cell.click();
  await expect(cell).toHaveClass(/selected/);
  await page.getByRole('heading', { name: 'Degree & goal', exact: true }).click();
  await expect(page.locator('.planning-cell.selected')).toHaveCount(0);
  await expect(editor).toHaveCount(0);
  const checks = page.getByRole('region', { name: 'Timetable conflict checks' });
  await expect(checks.getByText('Add your current semester classes', { exact: false })).toBeVisible();
  await expect(page.getByText('Checklist semester filters suggestions only.', { exact: false })).toHaveCount(0);
  const years=page.getByRole('group',{name:'Current year of study'});
  const checklist=page.getByRole('region',{name:'Current year of study checklist'});
  await expect(checklist.getByText(/Year 2 ·/)).toBeVisible();
  await expect(checklist.getByText('CCA102',{exact:true})).toHaveCount(0);
  await years.getByRole('button',{name:'Year 1',exact:true}).click();
  await page.getByRole('group', { name: 'Current semester of study' })
    .getByRole('button', { name: 'Semester 1' }).click();
  await page.getByRole('button',{name:'Save profile',exact:true}).click();
  await expect(page.getByText('Academic profile saved.')).toBeVisible();
  await expect(checklist.getByText(/Year 1 ·/)).toBeVisible();
  await expect(checklist.getByText('CCA102',{exact:true})).toBeVisible();
  await expect(checklist.getByText('CCA101',{exact:true})).toBeVisible();
}

async function checkTimetableSlots({ page, nav, session, webUrl }) {
  await seedPriorCoreResults(session);
  await page.goto(webUrl);
  await nav('Academic Profile');
  const button = name => page.getByRole('button', { name, exact: true });
  const editor = page.getByRole('dialog', { name: 'Session editor' });
  const events = page.locator('.planning-event');
  const checklist = page.getByRole('region', { name: 'Current year of study checklist' });
  const add = button('Add to timetable');
  const start = editor.getByLabel('Start', { exact: true });
  const end = editor.getByLabel('End', { exact: true });
  async function openClass(course, from, to) {
    await button('Add class').click();
    const picker = editor.getByRole('combobox', { name: 'Course', exact: true });
    await picker.fill(course);
    await picker.press('Tab');
    await editor.getByRole('combobox', { name: 'Day' }).selectOption('Monday');
    await start.fill(from);
    await end.fill(to);
  }
  await button('Week').click();
  await openClass('  cca201  ', '09:00', '11:00');
  await editor.getByRole('radio', { name: 'Blue' }).click();
  await add.click();
  await expect(events).toHaveAttribute('data-color', 'blue');
  await expect(checklist).toContainText('1 / 4 scheduled');
  await openClass('CCA202', '10:00', '12:00');
  await expect(add).toBeDisabled();
  await expect(editor).toContainText('Overlaps existing class');
  await start.fill('11:00');
  await expect(add).toBeEnabled();
  await add.click();
  await expect(events).toHaveCount(2);
  await events.filter({ hasText: 'CCA202' }).click();
  await editor.getByRole('combobox', { name: 'Day' }).selectOption('Tuesday');
  await start.fill('09:00');
  await button('Update class').click();
  await expect(checklist).toContainText('2 / 4 scheduled');
  await button('Save timetable').press('Enter');
  const read = () => store.read('dev:' + session);
  await expect.poll(async () => (await read()).timetable.length).toBe(2);
  await page.reload();
  await nav('Academic Profile');
  await button('Week').click();
  await expect(events.filter({ hasText: 'cca201' })).toHaveAttribute('data-color', 'blue');
  await events.filter({ hasText: 'CCA202' }).click();
  await button('Delete').click();
  await expect(checklist).toContainText('1 / 4 scheduled');
  await button('Save timetable').press('Enter');
  await expect.poll(async () => (await read()).timetable.length).toBe(1);
}

async function checkChecklistTerms({ page, nav, session, webUrl }) {
  const identity = 'dev:' + session;
  const semester = '2026/27-1';
  const timetable = [{ course: 'CCA202', group: 'L1', day: 'Monday', start: '09:00', end: '10:00', semester }];
  await store.update(identity, (await store.read(identity)).revision, async state => {
    state.profile.currentSemester = '1';
    state.profile.courses.push('CCA201');
    state.academicRecords = [{ courseId: 'CCA201', result: 'passed', grade: 'B' }];
    state.timetable = timetable;
  });
  await page.goto(webUrl, { waitUntil: 'domcontentloaded' });
  await nav('Academic Profile');
  await expect(page.getByRole('group', { name: 'Checklist semester' })).toHaveCount(0);
  const checklist = page.getByRole('region', { name: 'Current year of study checklist' });
  await page.getByRole('button', {name:'Edit', exact:true}).click();
  for (const programme of D.catalog.programmes) {
    await page.locator('#academic-profile select').filter({has:page.locator('option[value="' + programme.id + '"]')}).selectOption(programme.id);
    for (const year of ['2', '1', '3', '4']) {
      await page.getByRole('group', {name:'Current year of study'})
        .getByRole('button', {name:'Year ' + year, exact:true}).press('Space');
      for (const term of ['1', '2']) {
        await page.getByRole('group', {name:'Current semester of study'})
          .getByRole('button', {name:'Semester ' + term}).press('Space');
        await expect(checklist.getByRole('heading')).toContainText(`Y${year}S${term}`);
        const expected = D.catalog.courses.filter(course => programme.requirements.some(r =>
          r.courseId === course.id && ['core', 'specialisation'].includes(r.category)) &&
          course.planningEvidence.some(e => e.programmeId === programme.id &&
            e.suggestedSemesters.some(t => t.year === Number(year) && t.semester === Number(term))));
        await expect(checklist.locator('.course-code')).toHaveText(expected.map(course => course.id));
        await page.getByLabel('Course year').selectOption(year);
        await page.getByLabel('Course semester').selectOption(term);
        for (const course of expected) {
          await expect(page.getByLabel('Grade or status for ' + course.id)).toBeVisible();
        }
        if (programme.id === 'US6481003' && year === '3' && term === '1') {
          await expect(page.getByLabel('Grade or status for CIC331')).toHaveValue('in-progress');
          const retakes = page.getByRole('region', { name: 'Failed compulsory courses requiring retake' });
          for (const code of ['CIC331', 'CKC311']) {
            await page.getByLabel('Grade or status for ' + code).selectOption('grade:F');
          }
          await expect(retakes.getByText('Core · Retake required', { exact: true })).toBeVisible();
          await expect(retakes.getByText('Specialisation · Retake required', { exact: true })).toBeVisible();
          for (const code of ['CIC331', 'CKC311']) {
            const dropdown = retakes.getByLabel('Grade or status for ' + code);
            await expect(dropdown).toHaveValue('grade:F');
            await expect(dropdown).toHaveAttribute('aria-invalid', 'true');
            await dropdown.selectOption('grade:B');
            const restored = page.getByLabel('Grade or status for ' + code);
            await expect(restored).toHaveValue('grade:B');
            await restored.selectOption('in-progress');
          }
          await expect(retakes).toHaveCount(0);
          await page.getByText('+ Add course', {exact:true}).click();
          await expect(page.getByRole('checkbox', {name:/CIC331/})).toHaveCount(0);
          await page.getByRole('button', {name:'Done', exact:true}).last().click();
        }
        await expect(page.getByLabel('Semester', {exact:true})).toHaveValue(semester);
        await expect(page.getByText('Unsaved timetable changes', {exact:true})).toHaveCount(0);
      }
    }
  }
  assert.deepEqual((await store.read(identity)).timetable, timetable);
}

async function checkRecommendationSemester({ page, nav, session, webUrl, base }) {
  await seedPriorCoreResults(session);
  const identity = 'dev:' + session;
  const timetable = [{ course: 'CCA202', group: 'L1', day: 'Monday', start: '09:00', end: '10:00', semester: '2026/27-1' }];
  await store.update(identity, (await store.read(identity)).revision, async state => {
    state.profile.programme = 'US6481004';
    const prior = ['CCA201','CCA202','CKC211','CKC212'];
    state.profile.courses.push(...state.academicRecords.map(r => r.courseId).filter(id => !state.profile.courses.includes(id)), ...prior);
    state.academicRecords.push(...prior.map(courseId => ({courseId,result:'passed',grade:'B'})));
    state.academicRecords.push(...['CCA203','CKC213','CKC214'].map(courseId => ({courseId,result:'in-progress',grade:null})));
    state.profile.careerId = 'software';
    state.timetable = timetable;
    const role = D.catalog.careers.find(r => r.id === 'software');
    state.profile.careerTitle = role.name;
    state.nlpMappings = {careerId: role.id, version:'semester-fixture', inputVersion:inputVersion(role),
      courses:{CIC432:[{skillId:'testing',score:1,method:'phrase',evidence:'Fixture evidence'}]}};
    state.analysis = D.coverage(state);
  });
  await page.goto(webUrl, {waitUntil:'domcontentloaded'});
  await nav('Recommendations');
  const card = page.locator('article').filter({has:page.getByRole('checkbox',{name:/CIC432/})});
  await expect(card).toContainText(/2026\/27-1.*Timetable not checked/);
  await nav('Academic Profile');
  const second = page.getByRole('group', {name:'Current semester of study'}).getByRole('button',{name:'Semester 2'});
  await second.focus();
  await second.press('Space');
  await expect(second).toHaveAttribute('aria-pressed', 'true');
  const save = page.getByRole('button',{name:'Save profile',exact:true});
  await expect(save).toBeEnabled();
  // Unsaved timetable edits block saving Academic Profile until Save timetable is clicked.
  await page.getByRole('button', { name: 'Add class', exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'Session editor' });
  await editor.getByRole('combobox', { name: 'Course', exact: true }).fill('CCA201');
  await editor.locator('select').selectOption('Tuesday');
  await editor.getByLabel('Start', { exact: true }).fill('10:00');
  await editor.getByLabel('End', { exact: true }).fill('11:00');
  await editor.getByRole('button', { name: 'Add to timetable', exact: true }).click();
  await expect(page.getByText('Unsaved timetable changes', { exact: true })).toBeVisible();
  await save.click();
  await expect(page.getByText('Save your timetable changes before saving your academic profile.', { exact: true })).toBeVisible();
  assert.equal((await store.read(identity)).profile.currentSemester, '1');
  const [timetableSave] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === '/api/timetable' && r.request().method() === 'PUT'),
    page.getByRole('button', { name: 'Save timetable', exact: true }).click(),
  ]);
  assert.equal(timetableSave.status(), 200, await timetableSave.text());
  await expect(page.getByText('Unsaved timetable changes', { exact: true })).toHaveCount(0);
  const expectedTimetable = (await store.read(identity)).timetable;
  const requests = [];
  const record = request => {
    if (request.method() === 'PUT') requests.push({ url: request.url(), body: request.postData() });
  };
  const reorderJsonb = async route => {
    const response = await route.fetch({ url: base + '/api/profile' });
    const json = await response.json();
    if (Array.isArray(json.timetable)) {
      json.timetable = json.timetable.map(({ day, end, group, start, course, semester }) => ({
        day, end, group, start, course, semester,
      }));
    }
    await route.fulfill({ response, json });
  };
  await page.route('**/api/profile', reorderJsonb);
  page.on('request', record);
  try {
    await save.click();
    await expect.poll(async () => (await store.read(identity)).profile.currentSemester, {timeout: 15000}).toBe('2');
  } catch (error) {
    console.error('Semester save requests:', JSON.stringify(requests));
    console.error('Semester save page:', await page.locator('body').innerText());
    throw error;
  } finally {
    page.off('request', record);
    await page.unroute('**/api/profile', reorderJsonb);
  }
  await expect(page.getByText('Unsaved timetable changes', { exact: true })).toHaveCount(0);
  await expect(page.getByLabel('Semester', {exact:true})).toHaveValue('2026/27-1');
  await nav('Recommendations');
  await expect(page.locator('.page-meta')).toContainText('2026/27-2');
  await expect(card).toContainText(/2026\/27-2.*Timetable not checked/);
  assert.deepEqual((await store.read(identity)).timetable, expectedTimetable);
}

async function checkSynthetic({ page, nav, session, webUrl }) {
  await seedPriorCoreResults(session);
  await page.goto(webUrl, { waitUntil: 'domcontentloaded' });
  await nav('Academic Profile');
  const toggle = page.getByRole('checkbox', { name: 'Include synthetic demo courses' });
  await expect(toggle).toHaveCount(0);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByLabel('Course year').selectOption('1');
  await page.getByText('+ Add course', { exact: true }).click();
  const firstYearSearch = page.getByRole('searchbox', { name: /Search Year 1 course/ });
  await firstYearSearch.fill('CCA101');
  await expect(page.getByRole('checkbox', { name: /CCA101/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Done', exact: true }).last().click();
  await page.getByLabel('Course year').selectOption('2');
  await page.getByLabel('Course semester').selectOption('1');
  await expect(page.getByLabel('Grade or status for CCA201')).toHaveValue('in-progress');
  await page.getByText('+ Add course', { exact: true }).click();
  await expect(page.getByRole('checkbox', { name: /CCA201/ })).toHaveCount(0);
  const demo = page.getByRole('checkbox', { name: /SYN-WEB201/ });
  await demo.press('Space');
  await expect(demo).toBeChecked();
  await page.getByRole('button', { name: 'Save profile', exact: true }).click();
  const read = () => store.read('dev:' + session);
  await expect.poll(async () => (await read()).academicRecords.find(r => r.courseId === 'SYN-WEB201')?.result).toBe('in-progress');
  const saved = await read();
  assert.equal(saved.academicRecords.find(r => r.courseId === 'CCA201').result, 'in-progress');
  assert.deepEqual(D.completedCourses(saved).sort(), ['CCA101','CCA102','CCA103','CKC111','CKC112','CKC113']);
  await page.reload();
  await nav('Academic Profile');
  const coursework = page.locator('[aria-label="Selected completed courses"]');
  await expect(page.getByLabel('Course year')).toHaveCount(0);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByLabel('Course year').selectOption('1');
  await expect(coursework.getByText('CCA101', { exact: true })).toBeVisible();
  await expect(coursework.getByText('CCA201', { exact: true })).toHaveCount(0);
  await page.getByLabel('Course year').selectOption('2');
  await page.getByLabel('Course semester').selectOption('1');
  await expect(coursework.getByText('CCA101', { exact: true })).toHaveCount(0);
  await expect(coursework.getByText('CCA201', { exact: true })).toBeVisible();
  await expect(coursework.getByText('CCA203', { exact: true })).toHaveCount(0);
  await page.getByLabel('Course semester').selectOption('all');
  await expect(coursework.locator('.coursework-semester-group').filter({ hasText: 'Semester 1' }).getByText('CCA201', { exact: true })).toBeVisible();
  await expect(coursework.getByText('CCA203', { exact: true })).toHaveCount(0);
  await expect(page.locator('[aria-label="Selected completed courses"]').getByText('SYN-WEB201', { exact: true })).toBeVisible();
  await nav('Learning Plan');
  await nav('Recommendations');
  await expect(page.getByRole('checkbox', { name: 'Include synthetic demo courses' })).toHaveCount(0);
}

async function checkElectiveResults({ page, nav, session, webUrl }) {
  const read = () => store.read('dev:' + session);
  await store.update('dev:' + session, (await read()).revision, async state => {
    state.profile.programme = 'US6481002';
    state.profile.year = '3';
    state.profile.currentSemester = '1';
    const programme = D.catalog.programmes.find(p => p.id === state.profile.programme);
    state.profile.courses = programme.requirements.filter(r => ['core','specialisation'].includes(r.category) &&
      D.itemById(r.courseId).planningEvidence.some(e => e.programmeId === programme.id &&
        e.suggestedSemesters.some(t => t.year < 3))).map(r => r.courseId);
    state.academicRecords = state.profile.courses.map(courseId => ({courseId,result:'passed',grade:'B',semester:null}));
    state.activities = {};
  });
  const before = D.completedCourses(await read()).length;
  await page.goto(webUrl);
  await nav('Academic Profile');
  await page.getByRole('button', {name:'Edit',exact:true}).click();
  await page.getByLabel('Course year').selectOption('3');
  await page.getByText('+ Add course', {exact:true}).click();
  for (const code of ['CIC331', 'CIC333']) {
    await page.getByRole('checkbox',{name:new RegExp(code)}).press('Space');
  }
  const save = page.getByRole('button',{name:'Save profile',exact:true});
  await save.click();
  await expect.poll(async () => (await read()).academicRecords.find(r => r.courseId === 'CIC333')?.result).toBe('unknown');
  await page.reload();
  await nav('Overview & progress');
  await expect(page.getByRole('button', { name: /Completed USM courses/ })).toContainText(String(before));
  await nav('Academic Profile');
  await page.getByRole('button', {name:'Edit',exact:true}).click();
  await page.getByLabel('Course year').selectOption('3');
  await expect(page.getByLabel('Grade or status for CIC333')).toHaveValue('unknown');
  const current = page.getByLabel('Grade or status for CIC331');
  await expect(current).toHaveValue('in-progress');
  await page.getByRole('group', {name:'Current semester of study'}).getByRole('button', {name:'Semester 2'}).click();
  const revision = (await read()).revision;
  await save.click();
  await expect(page.getByText(/Enter grades for previous semesters.*CIC331/)).toBeVisible();
  assert.equal((await read()).revision, revision);
  await page.getByRole('group', {name:'Current semester of study'}).getByRole('button', {name:'Semester 1'}).click();
  await current.selectOption('grade:B');
  await current.press('Escape');
  await current.press('Tab');
  await expect(current).toHaveValue('grade:B');
  await save.focus();
  await save.press('Enter');
  // The grade can be written before the profile's course year is saved.
  await expect(page.getByText('Academic profile saved.')).toBeVisible();
  await expect.poll(async () => (await read()).academicRecords.find(r => r.courseId === 'CIC331')?.grade).toBe('B');
  await expect.poll(async () => D.completedCourses(await read()).length).toBe(before + 1);
  assert.ok((await read()).profile.courses.includes('CIC331'));
}

async function checkRequiredCore({ page, nav, session, webUrl }) {
  await page.goto(webUrl, { waitUntil: 'domcontentloaded' });
  await nav('Academic Profile');
  await page.getByRole('group', { name: 'Current semester of study' })
    .getByRole('button', { name: 'Semester 2' }).click();
  const before = await store.read('dev:' + session);
  await page.getByRole('button', { name: 'Save profile', exact: true }).click();
  await expect(page.getByText(/Enter grades for previous semesters/)).toBeVisible();
  await expect(page.getByLabel('Grade or status for CCA101')).toHaveAttribute('aria-invalid', 'true');
  assert.equal((await store.read('dev:' + session)).revision, before.revision);
  const prior = ['CCA101','CCA102','CCA103','CKC111','CKC112','CKC113','CCA201','CCA202','CKC211','CKC212'];
  for (const [index, id] of prior.entries()) {
    if (index === 6) await page.getByLabel('Course year').selectOption('2');
    await page.getByLabel(`Grade or status for ${id}`).selectOption('grade:B');
  }
  for (const id of ['CCA203','CKC213','CKC214']) {
    await expect(page.getByLabel(`Grade or status for ${id}`)).toHaveValue('in-progress');
  }
  // Adding an ungraded previous-semester elective also highlights and blocks saving until graded.
  await page.getByText('+ Add course', { exact: true }).click();
  const prevElective = page.getByRole('checkbox', { name: /SYN-WEB201/ });
  await prevElective.press('Space');
  await expect(prevElective).toBeChecked();
  await page.getByRole('button', { name: 'Done', exact: true }).last().click();
  await page.getByRole('button', { name: 'Save profile', exact: true }).click();
  await expect(page.getByText(/Enter grades for previous semesters before saving \(SYN-WEB201\)/)).toBeVisible();
  await expect(page.getByLabel('Grade or status for SYN-WEB201')).toHaveAttribute('aria-invalid', 'true');
  assert.equal((await store.read('dev:' + session)).revision, before.revision);
  await page.getByLabel('Grade or status for SYN-WEB201').selectOption('grade:A-');
  await expect(page.getByLabel('Grade or status for SYN-WEB201')).not.toHaveAttribute('aria-invalid', 'true');
  // Live prerequisite warning clears once CCA101 and CCA102 have passing grades.
  await expect(page.getByText(/Handbook prerequisite \(pending review\): CCA101/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Save profile', exact: true }).press('Enter');
  await expect(page.getByText('Academic profile saved.')).toBeVisible();
  assert.equal((await store.read('dev:' + session)).academicRecords
    ?.find(r => r.courseId === 'CCA203')?.result, 'in-progress');
  assert.equal((await store.read('dev:' + session)).academicRecords
    ?.find(r => r.courseId === 'SYN-WEB201')?.grade, 'A-');
  // Removing a passed core course and re-entering the same passing grade must save without error,
  // and deleting/re-adding a passed elective and grading it must keep it visible.
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByLabel('Course year').selectOption('1');
  await page.getByRole('button', { name: 'Remove CCA102', exact: true }).click();
  await page.getByLabel('Grade or status for CCA102').selectOption('grade:B');
  await page.getByLabel('Course year').selectOption('2');
  await page.getByRole('button', { name: 'Remove SYN-WEB201', exact: true }).click();
  await page.getByText('+ Add course', { exact: true }).click();
  await page.getByRole('checkbox', { name: /SYN-WEB201/ }).press('Space');
  await page.getByRole('button', { name: 'Done', exact: true }).last().click();
  await page.getByLabel('Grade or status for SYN-WEB201').selectOption('grade:A');
  await expect(page.getByLabel('Grade or status for SYN-WEB201')).toBeVisible();
  await expect(page.getByLabel('Grade or status for SYN-WEB201')).toHaveValue('grade:A');
  await page.getByRole('button', { name: 'Save profile', exact: true }).press('Enter');
  await expect(page.getByText(/has a passed result/)).toHaveCount(0);
  await expect(page.getByText('Academic profile saved.')).toBeVisible();
  assert.equal((await store.read('dev:' + session)).academicRecords
    ?.find(r => r.courseId === 'SYN-WEB201')?.grade, 'A');
}

async function checkStudyCapacity({ page, nav, session, webUrl }) {
  const identity = 'dev:' + session;
  await store.update(identity, (await store.read(identity)).revision, async state => {
    state.activities = { 'MS-RELATIONAL-CONCEPTS': 'Pending', 'OL-SOFTWARE-APPROACHES': 'Pending' };
  });
  async function openPlan() {
    await page.goto(webUrl, { waitUntil: 'domcontentloaded' });
    await nav('Learning Plan');
  }
  await openPlan();
  const hours = page.getByRole('region', { name: 'Course hours' });
  const availability = page.getByRole('region', { name: 'Study availability' });
  const estimate = hours.getByRole('spinbutton', { name: /Explore fundamental relational data concepts/ });
  const override = hours.getByRole('spinbutton', { name: /Approaches to software development/ });
  await expect(availability).toContainText('Add a weekly study block');
  const credits = availability.getByLabel('Other registered credits');
  const warning = page.locator('.planning-totals .credit-warning');
  await credits.fill('28');
  await expect(warning).toContainText('Laluan.ai’s suggested semester limit of 27 credits by 1 credit.');
  await credits.fill('27');
  await expect(warning).toBeHidden();
  await credits.fill('29');
  await expect(warning).toContainText('Laluan.ai’s suggested semester limit of 27 credits by 2 credits.');
  await credits.fill('30');
  await expect(warning).toContainText('Laluan.ai’s suggested semester limit of 27 credits by 3 credits.');
  await expect(page.locator('.learning-planning .planning-totals')).toContainText('1 activity needs an estimate');
  await expect(estimate).toBeVisible();
  await expect(override).toBeHidden();
  const defaults = hours.getByText('Adjust default hours (1)', { exact: true });
  await defaults.focus();
  await defaults.press('Enter');
  await expect(override).toBeVisible();
  await override.fill('8');
  await estimate.fill('4');
  await availability.getByRole('button', { name: 'Add study block' }).click();
  const save = page.getByRole('button', { name: 'Save study settings' });
  await availability.getByLabel('End 1', { exact: true }).fill('18:00');
  await expect(availability.getByRole('alert')).toContainText('End time must be later');
  await expect(save).toBeDisabled();
  await availability.getByLabel('End 1', { exact: true }).fill('21:00');
  await expect(page.locator('.learning-planning .planning-totals')).toContainText('28.0 h');
  await expect(page.locator('.learning-planning .planning-totals')).toContainText('12.0 h');
  await expect(save).toBeEnabled();
  const [response] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === '/api/planning' && r.request().method() === 'PUT'),
    save.click(),
  ]);
  assert.equal(response.status(), 200, await response.text());
  await openPlan();
  await expect(estimate).toHaveValue('4');
  await expect(warning).toContainText('Laluan.ai’s suggested semester limit of 27 credits by 3 credits.');
  await expect(availability.getByLabel('End 1', { exact: true })).toHaveValue('21:00');
  await hours.getByText('Adjust default hours (1)', { exact: true }).click();
  await expect(override).toHaveValue('8');
  await store.update(identity, (await store.read(identity)).revision, async state => {
    const programme = D.catalog.programmes.find(p => p.id === state.profile.programme);
    state.academicRecords = programme.requirements
      .filter(r => r.credits === 3 && !state.profile.courses.includes(r.courseId))
      .slice(0, 10).map(r => ({ courseId: r.courseId, result: 'in-progress', semester: null, grade: null }));
    state.planning.otherCredits = null;
  });
  await openPlan();
  await expect(credits).toHaveValue('');
  await expect(page.locator('.planning-totals')).toContainText('At least 30');
  await expect(warning).toContainText('27 credits by 3 credits.');
  await credits.fill('2');
  await expect(warning).toContainText('27 credits by 5 credits.');
  await credits.fill('');
  if (process.env.LAYOUT_SCREENSHOTS) {
    await fs.mkdir(process.env.LAYOUT_SCREENSHOTS, { recursive: true });
    await page.getByRole('region', { name: 'Roadmap & study capacity' }).screenshot({
      path: path.join(process.env.LAYOUT_SCREENSHOTS, 'study-capacity-' + await page.evaluate(() => innerWidth) + '.png'),
    });
  }
}

async function checkCompletedCoursesModal({ page, webUrl }) {
  await page.goto(webUrl, { waitUntil: 'domcontentloaded' });
  const usmButton = page.getByRole('button', { name: /Completed USM courses/ });
  const externalButton = page.getByRole('button', { name: /Completed external courses/ });
  await expect(usmButton).toContainText('1');
  await expect(externalButton).toContainText('1');
  await usmButton.focus();
  await usmButton.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Completed USM courses' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('CCA101', { exact: true })).toBeVisible();
  await expect(dialog.getByText('Programming Fundamentals', { exact: true })).toBeVisible();
  await dialog.getByText('Course details & outcomes', { exact: true }).click();
  await expect(dialog.getByText('Course learning outcomes', { exact: true })).toBeVisible();
  await dialog.getByRole('tab', { name: /External courses/ }).click();
  const externalDialog = page.getByRole('dialog', { name: 'Completed external courses' });
  await expect(externalDialog).toBeVisible();
  await expect(externalDialog.getByText('Introduction to Git', { exact: true })).toBeVisible();
  await expect(externalDialog.getByText('Microsoft Learn', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(externalDialog).toBeHidden();
  await expect(usmButton).toBeFocused();
  await externalButton.click();
  await expect(externalDialog).toBeVisible();
  await externalDialog.getByRole('button', { name: 'Close completed courses dialog' }).click();
  await expect(externalDialog).toBeHidden();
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

async function checkTimetableReset({ page, nav, session, webUrl, base }) {
  const identity = 'dev:' + session;
  const otherSession = randomUUID();
  const otherIdentity = 'dev:' + otherSession;
  const seed = async (id, timetable) => {
    const role = D.catalog.careers.find(r => r.id === 'software');
    await store.update(id, (await store.read(id)).revision, async s => {
      s.profile = {
        programme: 'US6481003',
        year: '2',
        currentSemester: '2',
        careerId: 'software',
        courses: ['CCA101', 'CCA102'],
      };
      s.academicRecords = [
        { courseId: 'CCA101', result: 'passed', grade: 'A', semester: '2025/26-1', provenance: 'student-reported' },
      ];
      s.nlpMappings = {
        careerId: 'software',
        version: 'reset-regression-fixture',
        inputVersion: inputVersion(role),
        courses: {
          CCA101: [{ skillId: 'programming', method: 'phrase', score: 1, evidence: 'fixture' }],
          'MS-GIT-INTRO': [{ skillId: 'version-control', method: 'phrase', score: 1, evidence: 'fixture' }],
        },
      };
      s.analysis = D.coverage(s);
      s.activities = { 'MS-GIT-INTRO': 'In Progress' };
      s.plan = [{ id: 'MS-GIT-INTRO', order: 1, explanation: 'Fixture plan' }];
      s.planCareerId = 'software';
      s.weeklyGoal = { target: 3, weekStart: '2026-12-21' };
      s.semester = '2026/27-2';
      s.timetable = timetable;
      s.planning = {
        weeks: 6,
        otherCredits: 3,
        blocks: [{ day: 'Friday', start: '10:00', end: '12:00' }],
        estimates: { 'MS-GIT-INTRO': 4 },
        timetableConfirmed: true,
        readyExternal: [],
        provenance: 'student-reported',
      };
    });
  };
  const twoClasses = [
    { course: 'CCA202', group: 'L1', day: 'Monday', start: '09:00', end: '10:50', semester: '2026/27-2' },
    { course: 'CKC211', group: 'T1', day: 'Wednesday', start: '14:00', end: '15:50', semester: '2026/27-2' },
  ];
  try {
    // 1. Empty timetable starts with Reset button disabled.
    await page.goto(webUrl, { waitUntil: 'domcontentloaded' });
    await nav('Academic Profile');
    const timetableSection = page.locator('#semester-timetable');
    const resetBtn = timetableSection.getByRole('button', { name: 'Reset timetable' });
    const saveBtn = timetableSection.getByRole('button', { name: 'Save timetable' });
    const addBtn = timetableSection.getByRole('button', { name: 'Add class' });
    const semesterInput = timetableSection.getByLabel('Semester');
    await expect(resetBtn).toBeDisabled();

    // Seed two classes for student A and two classes for student B.
    await seed(identity, twoClasses);
    await seed(otherIdentity, twoClasses);

    let failNextPut = false;
    let holdPut = null;
    let putCount = 0;
    let putStarted = null;
    await page.route('**/api/timetable', async route => {
      if (route.request().method() === 'PUT') {
        putCount++;
        if (putStarted) { const fn = putStarted; putStarted = null; fn(); }
        if (failNextPut) {
          failNextPut = false;
          return route.fulfill({
            status: 500,
            contentType: 'application/json',
            body: JSON.stringify({ error: 'Simulated reset failure.' }),
          });
        }
        if (holdPut) {
          const waiter = holdPut;
          holdPut = null;
          await waiter;
        }
      }
      const url = new URL(route.request().url());
      return route.continue({ url: base + url.pathname + url.search });
    });

    await page.reload({ waitUntil: 'domcontentloaded' });
    await nav('Academic Profile');
    await expect(resetBtn).toBeEnabled();

    const width = await page.evaluate(() => innerWidth);
    const dialog = page.locator('dialog.confirmation-dialog');
    const editor = page.getByRole('dialog', { name: 'Session editor' });
    const openReset = async () => {
      if (width <= 600) {
        await resetBtn.focus();
        await page.keyboard.press('Enter');
      } else {
        await resetBtn.click();
      }
    };

    // 2. Desktop grid selection preserved across dialog open, Escape, Cancel, and failed reset.
    if (width > 760) {
      const freeCell = timetableSection.locator('.planning-cell[data-day="Thursday"][data-hour="11"]');
      await freeCell.focus();
      await page.keyboard.press('Enter');
      await expect(freeCell).toHaveClass(/selected/);
      await expect(editor).toBeVisible();
      await editor.getByLabel('Class group').fill('T9-DRAFT');

      await resetBtn.click();
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole('heading', { name: 'Reset timetable?' })).toBeVisible();
      const cancelBtn = dialog.getByRole('button', { name: 'Cancel' });
      await expect(cancelBtn).toBeFocused();
      await expect(freeCell).toHaveClass(/selected/);

      // Escape dismisses dialog without clearing grid selection or editor draft.
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await expect(freeCell).toHaveClass(/selected/);
      await expect(editor).toBeVisible();
      await expect(editor.getByLabel('Class group')).toHaveValue('T9-DRAFT');

      // Cancel preserves grid selection and editor draft.
      await resetBtn.click();
      await expect(dialog).toBeVisible();
      await cancelBtn.click();
      await expect(dialog).toHaveCount(0);
      await expect(freeCell).toHaveClass(/selected/);
      await expect(editor).toBeVisible();

      // Failed reset preserves saved classes, grid selection, and editor draft.
      failNextPut = true;
      await resetBtn.click();
      await dialog.getByRole('button', { name: 'Reset timetable' }).click();
      await expect(page.getByText('Simulated reset failure.')).toBeVisible();
      await expect(freeCell).toHaveClass(/selected/);
      await expect(editor).toBeVisible();
      await expect(editor.getByLabel('Class group')).toHaveValue('T9-DRAFT');
      assert.equal((await store.read(identity)).timetable.length, 2);

      await editor.getByRole('button', { name: 'Cancel' }).click();
      await expect(editor).toHaveCount(0);
    } else {
      // Narrow mobile: test keyboard dialog open, Cancel default focus, Escape, Cancel, and simulated failure.
      await resetBtn.focus();
      await page.keyboard.press('Enter');
      await expect(dialog).toBeVisible();
      const cancelBtn = dialog.getByRole('button', { name: 'Cancel' });
      await expect(cancelBtn).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);

      await timetableSection.getByLabel('Edit session 1').click();
      await expect(editor).toBeVisible();
      await editor.getByLabel('Class group').fill('L9-DRAFT');
      failNextPut = true;
      await openReset();
      await dialog.getByRole('button', { name: 'Reset timetable' }).click();
      await expect(page.getByText('Simulated reset failure.')).toBeVisible();
      await expect(editor).toBeVisible();
      await expect(editor.getByLabel('Class group')).toHaveValue('L9-DRAFT');
      assert.equal((await store.read(identity)).timetable.length, 2);
      await editor.getByRole('button', { name: 'Cancel' }).click();
    }

    // 3. Reset while editing a class + unsaved semester edit + delayed response locks timetable edits.
    await semesterInput.fill('2026/27-TEMP');
    await timetableSection.getByLabel('Edit session 1').click();
    await expect(editor).toBeVisible();
    await editor.getByLabel('Class group').fill('L8-UNSAVED');

    putCount = 0;
    let releasePut;
    holdPut = new Promise(resolve => { releasePut = resolve; });
    const started = new Promise(resolve => { putStarted = resolve; });

    await openReset();
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Reset timetable' }).click();
    await started;

    // While reset is in flight, timetable editing controls must be disabled.
    await expect(resetBtn).toBeDisabled();
    await expect(saveBtn).toBeDisabled();
    await expect(addBtn).toBeDisabled();
    await expect(semesterInput).toBeDisabled();
    await expect(editor.getByLabel('Class group')).toBeDisabled();
    await expect(editor.getByRole('button', { name: 'Update class' })).toBeDisabled();
    await expect(editor.getByRole('button', { name: 'Delete' })).toBeDisabled();
    if (width > 760) {
      await expect(timetableSection.locator('.planning-cell').first()).toBeDisabled();
    } else {
      await expect(timetableSection.getByLabel('Remove session 1')).toBeDisabled();
    }

    releasePut();
    await expect(page.getByText('Timetable reset successfully.')).toBeVisible();
    assert.equal(putCount, 1, 'Duplicate PUT /api/timetable requests must not be sent');
    await expect(editor).toHaveCount(0);
    await expect(timetableSection.locator('.planning-cell.selected')).toHaveCount(0);
    await expect(timetableSection.getByText('Unsaved timetable changes')).toHaveCount(0);
    await expect(timetableSection.getByText('0 sessions · 0.0 h / wk')).toBeVisible();
    await expect(resetBtn).toBeDisabled();
    await expect(semesterInput).toHaveValue('2026/27-2');

    // 4. Reload verifies persistence, preserved records, and invalidated roadmap timetable confirmation.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await nav('Academic Profile');
    await expect(timetableSection.getByText('0 sessions · 0.0 h / wk')).toBeVisible();
    await expect(resetBtn).toBeDisabled();
    const persisted = await store.read(identity);
    assert.deepEqual(persisted.timetable, []);
    assert.equal(persisted.semester, '2026/27-2');
    assert.equal(persisted.planning.timetableConfirmed, false);
    assert.deepEqual(persisted.profile.courses, ['CCA101', 'CCA102']);
    assert.equal(persisted.academicRecords[0].grade, 'A');
    assert.equal(persisted.plan[0].id, 'MS-GIT-INTRO');

    await nav('Learning Plan');
    const roadmapRegion = page.getByRole('region', { name: 'Roadmap & study capacity' });
    await expect(roadmapRegion).toContainText('draft');
    await expect(
      roadmapRegion.getByRole('checkbox', { name: /My timetable includes all current commitments \(0 classes saved\)/i }),
    ).not.toBeChecked();

    // 5. Add and save a new class after reset.
    await nav('Academic Profile');
    await addBtn.click();
    await editor.getByRole('combobox', { name: 'Course' }).fill('CCA203');
    await editor.getByLabel('Class group').fill('L1');
    await editor.getByRole('button', { name: 'Add to timetable' }).click();
    await expect(resetBtn).toBeEnabled();
    await saveBtn.click();
    await expect(page.getByText('Timetable saved and checked.')).toBeVisible();
    assert.equal((await store.read(identity)).timetable.length, 1);

    // 6. Account change during pending confirmation dismisses dialog and loads other student cleanly.
    await openReset();
    await expect(dialog).toBeVisible();
    await page.evaluate(nextId => {
      localStorage.setItem('laluan-session', nextId);
      window.dispatchEvent(new StorageEvent('storage', { key: 'laluan-session', newValue: nextId }));
    }, otherSession);
    await expect(dialog).toHaveCount(0);
    await expect(timetableSection.getByText('2 sessions ·')).toBeVisible();
    assert.equal((await store.read(identity)).timetable.length, 1);

    // 7. Account change during pending delayed reset does not block or overwrite the next student.
    let releaseOtherPut;
    holdPut = new Promise(resolve => { releaseOtherPut = resolve; });
    const otherStarted = new Promise(resolve => { putStarted = resolve; });
    await openReset();
    await dialog.getByRole('button', { name: 'Reset timetable' }).click();
    await otherStarted;

    await page.evaluate(nextId => {
      localStorage.setItem('laluan-session', nextId);
      window.dispatchEvent(new StorageEvent('storage', { key: 'laluan-session', newValue: nextId }));
    }, session);
    await expect(timetableSection.getByText('1 session ·')).toBeVisible();
    await expect(saveBtn).toBeEnabled();
    await expect(resetBtn).toBeEnabled();

    // Student A can immediately mutate while student B's old request is still held.
    await saveBtn.click();
    await expect(page.getByText('Timetable saved and checked.')).toBeVisible();

    // Releasing student B's old request must not overwrite student A's timetable UI.
    releaseOtherPut();
    await page.waitForTimeout(200);
    await expect(timetableSection.getByText('1 session ·')).toBeVisible();
    assert.equal((await store.read(identity)).timetable.length, 1);

    // 8. Pending class editor draft for Student A must not leak into Student B on account switch.
    await seed(otherIdentity, twoClasses);
    await timetableSection.getByLabel('Edit session 1').click();
    await expect(editor).toBeVisible();
    await editor.getByLabel('Class group').fill('A-UNSAVED-EDIT');

    await page.evaluate(nextId => {
      localStorage.setItem('laluan-session', nextId);
      window.dispatchEvent(new StorageEvent('storage', { key: 'laluan-session', newValue: nextId }));
    }, otherSession);
    await expect(editor).toHaveCount(0);
    await expect(timetableSection.getByText('2 sessions ·')).toBeVisible();
    assert.equal((await store.read(otherIdentity)).timetable.length, 2);

    // Student B can immediately add, edit, and save classes.
    await addBtn.click();
    await expect(editor).toBeVisible();
    await expect(editor.getByRole('combobox', { name: 'Course' })).toHaveValue('');
    await expect(editor.getByLabel('Class group')).toHaveValue('A');
    await editor.getByRole('combobox', { name: 'Course' }).fill('CCA204');
    await editor.getByLabel('Class group').fill('B1');
    await editor.getByLabel('Day').selectOption('Thursday');
    await editor.getByLabel('Start').fill('10:00');
    await editor.getByLabel('End').fill('11:50');
    await editor.getByRole('button', { name: 'Add to timetable' }).click();
    await timetableSection.getByLabel('Edit session 3').click();
    await editor.getByLabel('Class group').fill('B2');
    await editor.getByRole('button', { name: 'Update class' }).click();
    await saveBtn.click();
    await expect(page.getByText('Timetable saved and checked.')).toBeVisible();
    const savedB = await store.read(otherIdentity);
    assert.equal(savedB.timetable.length, 3);
    assert.equal(savedB.timetable[2].group, 'B2');

    // Returning to Student A restores their saved timetable without the unsaved draft.
    await page.evaluate(nextId => {
      localStorage.setItem('laluan-session', nextId);
      window.dispatchEvent(new StorageEvent('storage', { key: 'laluan-session', newValue: nextId }));
    }, session);
    await expect(editor).toHaveCount(0);
    await expect(timetableSection.getByText('1 session ·')).toBeVisible();
    await timetableSection.getByLabel('Edit session 1').click();
    await expect(editor.getByLabel('Class group')).toHaveValue('L1');
    await editor.getByRole('button', { name: 'Cancel' }).click();
  } finally {
    await page.unroute('**/api/timetable').catch(() => {});
    const key = createHash('sha256').update(otherIdentity).digest('hex');
    await fs.rm(path.resolve('.local-data', key + '.json'), { force: true });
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
      define: {
        'import.meta.env.VITE_FIREBASE_API_KEY': '""',
        'import.meta.env.VITE_FIREBASE_AUTH_DOMAIN': '""',
        'import.meta.env.VITE_FIREBASE_PROJECT_ID': '""',
        'import.meta.env.VITE_FIREBASE_APP_ID': '""',
      },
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
        ['saved outcomes for completed and ongoing courses', checkSavedOutcomes],
        ['study capacity and course hours', checkStudyCapacity],
        ['core prerequisite eligibility', checkPreparation],
        ['quiz close, retry and persistence', checkPractice],
        ['current-year timetable checklist', checkChecklist],
        ['timetable colours, conflicts and saved classes', checkTimetableSlots],
        ['profile checklist covers eight terms and preserves classes', checkChecklistTerms],
        ['recommendations follow profile semester without moving saved classes', checkRecommendationSemester],
        ['default synthetic courses and saved work', checkSynthetic],
        ['elective results and completion counts', checkElectiveResults],
        ['required core results and current status', checkRequiredCore],
        ['completed USM and external courses modal', checkCompletedCoursesModal],
        ['timetable reset confirmation, locking and identity safety', checkTimetableReset],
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
          page.on('pageerror', error => { errors.push(error.message); console.error('Browser error:', error.message); });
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
