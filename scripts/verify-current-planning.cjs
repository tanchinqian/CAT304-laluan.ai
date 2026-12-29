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
  // Reset clears saved ticks too, but nothing changes until the student saves.
  const git = page.getByRole('checkbox',{name:/Introduction to Git/});
  const reset = page.getByRole('button',{name:'Reset selection'});
  await page.getByRole('checkbox',{name:/Explore fundamental relational data concepts/}).check();
  await reset.press('Enter');
  await expect(git).not.toBeChecked();
  await expect(page.getByRole('tab',{name:/^Selected 0/})).toBeVisible();
  await expect(reset).toBeDisabled();
  assert.deepEqual(Object.keys((await store.read(identity)).activities), ['MS-GIT-INTRO']);
  await page.getByRole('button',{name:'Undo',exact:true}).press('Enter');
  await expect(git).toBeChecked();
  await page.getByRole('checkbox',{name:/Explore fundamental relational data concepts/}).uncheck();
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
  // The status menu shows the status, so the card has no separate badge for it.
  await expect(page.locator('.plan-activity-meta').getByText(/^(Pending|In Progress)$/)).toHaveCount(0);
  await store.update(identity, (await store.read(identity)).revision, async state => {
    state.plan = [{ id: 'MS-GIT-INTRO', order: 1, explanation: 'Fixture plan' }];
    state.planGeneration = { provider: 'gemini', model: 'fixture-model', generatedAt: '2026-12-01T12:00:00.000Z' };
  });
  await page.reload();
  await nav('Learning Plan');
  await nav('Recommendations');
  await expect(page.getByRole('checkbox',{name:/Introduction to Git/})).toHaveCount(0);
  await expect(preview.locator('.is-addressed')).toHaveText(/Version control/);
  // Courses in progress stay when the selection is reset.
  await page.getByRole('checkbox',{name:/Explore fundamental relational data concepts/}).check();
  await reset.click();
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
  const savedCourseState = await store.read(identity);
  assert.equal(savedCourseState.activities.CIC432, 'In Progress');
  assert.equal(savedCourseState.academicRecords.find(row => row.courseId === 'CIC432')?.result, 'in-progress');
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
    await page.getByRole('heading', { name: 'Course evidence' }).click();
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

async function checkCompletedColumn({ page, nav, session, webUrl }) {
  const activities = async () => (await store.read('dev:' + session)).activities;
  await page.goto(webUrl, { waitUntil: 'domcontentloaded' });
  await nav('Learning Plan');
  await expect(page.getByText(/practice/i)).toHaveCount(0);
  const completed = page.getByRole('region', { name: 'Completed activities' });
  const external = page.getByRole('region', { name: 'External learning', exact: true });
  const git = completed.getByRole('listitem').filter({ hasText: 'Introduction to Git' });
  await expect(git).toContainText('Microsoft Learn · Completed');
  await expect(completed.getByText('Database Fundamentals', { exact: true })).toHaveCount(0);
  if (page.viewportSize().width >= 1600) {
    const [a, b, usm] = [await external.boundingBox(), await completed.boundingBox(),
      await page.getByRole('region', { name: 'USM courses and electives' }).boundingBox()];
    assert.ok(a.x + a.width <= b.x || b.x + b.width <= a.x, 'Completed is not beside External learning');
    for (const box of [b, usm]) for (const side of ['y', 'width', 'height'])
      assert.ok(Math.abs(box[side] - a[side]) <= 1, `Learning activity columns differ in ${side}`);
  }
  // A failed save keeps the course ticked.
  const tick = git.getByRole('checkbox', { name: 'Introduction to Git' });
  await page.route('**/api/activity', route => route.fulfill({ status: 500, json: { error: 'Fixture undo failed' } }));
  await tick.press('Space');
  await expect(page.getByText('Fixture undo failed', { exact: true })).toBeVisible();
  await expect(tick).toBeChecked();
  assert.equal((await activities())['MS-GIT-INTRO'], 'Completed');
  await page.unroute('**/api/activity');
  // Unticking moves the course back to External learning, where it can be completed again.
  await tick.press('Space');
  await expect(git).toHaveCount(0);
  await expect(completed).toBeFocused();
  assert.equal((await activities())['MS-GIT-INTRO'], 'Pending');
  assert.equal((await activities()).CCA202, 'Pending');
  await external.getByRole('button', { name: 'List', exact: true }).click();
  await external.getByRole('button', { name: 'Mark complete', exact: true }).click();
  await expect(git).toBeVisible();
  // Removing asks first.
  const remove = git.getByRole('button', { name: 'Remove Introduction to Git from plan' });
  await remove.click();
  const dialog = page.getByRole('dialog', { name: 'Remove Introduction to Git?' });
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  assert.equal((await activities())['MS-GIT-INTRO'], 'Completed');
  await remove.click();
  await dialog.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(git).toHaveCount(0);
  assert.equal((await activities())['MS-GIT-INTRO'], undefined);
  await page.reload();
  await nav('Learning Plan');
  await expect(git).toHaveCount(0);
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
  await expect(checks).toHaveCount(0);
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
          const cicRow = page.locator('.coursework-item-wrap').filter({ hasText: 'CIC331' });
          for (const lowGrade of ['C-', 'D+', 'D', 'D-']) {
            await page.getByLabel('Grade or status for CIC331').selectOption('grade:' + lowGrade);
            await expect(cicRow.getByText(/Unconfirmed/i)).toHaveCount(0);
            await expect(cicRow.getByText(/Retake required/i)).toHaveCount(0);
          }
          await page.getByRole('button', { name: 'Done', exact: true }).first().click();
          await expect(cicRow.locator('.coursework-pill', { hasText: /^D-$/ })).toBeVisible();
          await expect(cicRow.getByText(/Unconfirmed/i)).toHaveCount(0);
          await expect(cicRow.getByText(/Retake required/i)).toHaveCount(0);
          await page.getByRole('button', { name: 'Edit', exact: true }).first().click();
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
      courses:{
        'SYN-WEB201':[{skillId:'testing',score:1,method:'phrase',evidence:'Fixture evidence'}],
        CIC432:[{skillId:'testing',score:1,method:'phrase',evidence:'Fixture evidence'}],
      }};
    state.analysis = D.coverage(state);
  });
  await page.goto(webUrl, {waitUntil:'domcontentloaded'});
  await nav('Recommendations');
  const card = page.locator('article').filter({has:page.getByRole('checkbox',{name:/SYN-WEB201/})});
  await expect(card).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /CIC432/ })).toHaveCount(0);
  await expect(page.locator('.page-meta')).toContainText('2026/27-1');
  await expect(card).not.toContainText('Timetable not checked');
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
  // Changing semester warns that unsaved classes go too, so they need no saving first.
  const warning = page.getByRole('dialog', { name: 'Start 2026/27-2?' });
  await save.click();
  await expect(warning).toContainText('unsaved changes');
  await warning.getByRole('button', { name: 'Cancel' }).click();
  // Without a semester change, unsaved classes still block the profile save.
  const first = page.getByRole('group', {name:'Current semester of study'}).getByRole('button',{name:'Semester 1'});
  await first.click();
  await save.click();
  await expect(page.getByText('Save your timetable changes before saving your academic profile.', { exact: true })).toBeVisible();
  assert.equal((await store.read(identity)).profile.currentSemester, '1');
  const [timetableSave] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === '/api/timetable' && r.request().method() === 'PUT'),
    page.getByRole('button', { name: 'Save timetable', exact: true }).click(),
  ]);
  assert.equal(timetableSave.status(), 200, await timetableSave.text());
  await expect(page.getByText('Unsaved timetable changes', { exact: true })).toHaveCount(0);
  // Cancelling the warning keeps the semester and the classes.
  await second.click();
  await save.click();
  await expect(warning).toContainText('permanently removes your 2026/27-1 timetable');
  await warning.getByRole('button', { name: 'Cancel' }).click();
  assert.equal((await store.read(identity)).timetable.length, 2);
  assert.equal((await store.read(identity)).profile.currentSemester, '1');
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
    await warning.getByRole('button', { name: 'Change semester' }).click();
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
  // The new semester starts with an empty timetable.
  const semesterInput = page.getByLabel('Semester', {exact:true});
  await expect(semesterInput).toHaveValue('2026/27-2');
  assert.equal((await store.read(identity)).semester, '2026/27-2');
  const schedule = page.locator('.timetable-schedule-panel');
  await expect(schedule.getByText(/^0 sessions/)).toBeVisible();
  // Only the academic year can be corrected here; the profile sets the term.
  assert.ok((await semesterInput.locator('option').allTextContents()).every(name => name.endsWith('-2')));
  await semesterInput.selectOption('2027/28-2');
  await page.getByRole('button', { name: 'Save timetable', exact: true }).click();
  await expect.poll(async () => (await store.read(identity)).semester).toBe('2027/28-2');
  await expect(semesterInput).toHaveValue('2027/28-2');
  await nav('Recommendations');
  await expect(page.locator('.page-meta')).toContainText('2027/28-2');
  await expect(card).toHaveCount(0);
  assert.deepEqual((await store.read(identity)).timetable, []);
}

async function checkCurrentTermCourses({ page, nav, session, webUrl }) {
  const identity = 'dev:' + session;
  const programme = D.catalog.programmes.find(p => p.id === 'US6481002');
  const setup = (year, currentSemester) => async state => {
    const passed = programme.requirements.filter(r => r.category === 'core').map(r => r.courseId);
    state.profile = { programme: programme.id, year, currentSemester, careerId: 'ml-engineer', careerTitle: 'Machine learning / AI engineer', courses: passed };
    state.semester = '2026/27-' + currentSemester;
    state.activities = {};
    state.academicRecords = passed.map(courseId => ({ courseId, result: 'passed', grade: 'B', semester: null, provenance: 'student-reported' }));
    const role = D.catalog.careers.find(r => r.id === 'ml-engineer');
    const match = skillId => [{ skillId, score: 1, method: 'phrase', evidence: 'Fixture evidence' }];
    state.nlpMappings = { careerId: role.id, version: 'current-term-fixture', inputVersion: inputVersion(role),
      courses: { CIC331: match('ml'), CIC333: match('deep-learning'), CIC432: match('deep-learning'), 'MS-GIT-INTRO': match('version-control') } };
    state.analysis = D.coverage(state);
  };
  const option = code => page.getByRole('checkbox', { name: new RegExp(code) });
  const expectOnly = async code => {
    for (const id of ['CIC331', 'CIC333', 'CIC432']) await expect(option(id)).toHaveCount(id === code ? 1 : 0);
  };
  await store.update(identity, (await store.read(identity)).revision, setup('3', '1'));
  await page.goto(webUrl, { waitUntil: 'domcontentloaded' });
  await nav('Recommendations');
  await expectOnly('CIC331');
  await option('CIC331').focus();
  await option('CIC331').press('Space');
  await expect(option('CIC331')).toBeChecked();
  // An unsaved tick must not follow the student into a semester that cannot save it.
  await nav('Academic Profile');
  await page.getByRole('group', { name: 'Current semester of study' }).getByRole('button', { name: 'Semester 2' }).click();
  await page.getByRole('button', { name: 'Save profile', exact: true }).click();
  const warning = page.getByRole('dialog', { name: 'Start 2026/27-2?' });
  if (await warning.waitFor({ timeout: 1500 }).then(() => true, () => false))
    await warning.getByRole('button', { name: 'Change semester' }).click();
  await expect.poll(async () => (await store.read(identity)).profile.currentSemester, { timeout: 15000 }).toBe('2');
  await nav('Recommendations');
  await expectOnly('CIC333');
  await expect(option('CIC333')).toBeEnabled();
  await option('CIC333').click();
  const [saved] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === '/api/activities' && r.request().method() === 'PUT'),
    page.getByRole('button', { name: /Save selected activities/ }).click(),
  ]);
  assert.equal(saved.status(), 200, await saved.text());
  assert.deepEqual((await store.read(identity)).activities, { CIC333: 'In Progress' });
  await store.update(identity, (await store.read(identity)).revision, setup('4', '2'));
  await page.goto(webUrl, { waitUntil: 'domcontentloaded' });
  await nav('Recommendations');
  await expect(option('MS-GIT-INTRO').or(page.locator('.rec-master-card')).first()).toBeVisible();
  await page.getByRole('tab', { name: /USM courses/ }).click();
  await expect(page.getByText(/No USM electives for Year 4, Semester 2 match your missing skills/)).toBeVisible();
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
  // The list opens on the current year and can be browsed without editing.
  await expect(page.getByLabel('Course year')).toHaveValue('2');
  await expect(page.getByText('+ Add course', { exact: true })).toHaveCount(0);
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

// Clicking a class opens its editor right beside it, on screen, in both axis layouts.
async function checkEditorPlacement({ page, nav, session, webUrl }) {
  const identity = 'dev:' + session;
  await store.update(identity, (await store.read(identity)).revision, async state => {
    const slot = (course, day, start, end) => ({ course, group: '', day, start, end, semester: state.semester });
    state.timetable = [
      slot('CCA201', 'Monday', '08:00', '08:50'), slot('CCA202', 'Wednesday', '11:00', '12:50'),
      slot('CCA203', 'Sunday', '17:00', '18:50'), slot('CKS223', 'Thursday', '09:00', '17:50'),
    ];
  });
  await page.goto(webUrl, { waitUntil: 'domcontentloaded' });
  await nav('Academic Profile');
  await page.getByRole('button', { name: 'Week', exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'Session editor' });
  for (const layout of ['days across', 'time across']) {
    if (layout === 'time across') await page.getByRole('button', { name: 'Swap axes' }).click();
    for (const course of ['CCA201', 'CCA202', 'CCA203', 'CKS223']) {
      const event = page.locator('.planning-event').filter({ hasText: course });
      await event.scrollIntoViewIfNeeded();
      await event.click();
      await expect(editor.getByRole('combobox', { name: 'Course', exact: true })).toHaveValue(course);
      const [target, popup, view] = [await event.boundingBox(), await editor.boundingBox(), page.viewportSize()];
      const label = `${course} with ${layout}`;
      assert.ok(popup.y >= 0 && popup.y + popup.height <= view.height + 1, `${label}: editor leaves the screen`);
      // Phones show the editor as a sheet at the bottom.
      if (view.width > 760) {
        const x = Math.max(popup.x - target.x - target.width, target.x - popup.x - popup.width, 0);
        const y = Math.max(popup.y - target.y - target.height, target.y - popup.y - popup.height, 0);
        assert.ok(Math.hypot(x, y) <= 40, `${label}: editor is ${Math.round(Math.hypot(x, y))}px away`);
        if (course !== 'CKS223') assert.ok(x + y > 0, `${label}: editor covers the class`);
      }
      await editor.getByRole('button', { name: 'Close session editor' }).click();
    }
  }
}

async function checkResultShortcut({ page, nav, session, webUrl }) {
  const identity = 'dev:' + session;
  await store.update(identity, (await store.read(identity)).revision, async state => {
    state.activities = { 'SYN-DB401': 'Pending' };
  });
  await page.goto(webUrl);
  await nav('Learning Plan');
  await page.getByRole('button', { name: 'Record course result' }).click();
  const grade = page.getByLabel('Grade or status for SYN-DB401', { exact: true });
  await expect(grade).toBeFocused();
  await expect(grade).toBeInViewport();
  await expect(grade).toHaveValue('in-progress');
  await grade.press('a');
  await expect(grade).toHaveValue('grade:A');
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
  const planner = page.getByRole('region', { name: 'Plan your study week' });
  const item = id => [...D.catalog.resources].find(r => r.id === id);
  const course = planner.locator('.study-planner-course').filter({ hasText: item('MS-RELATIONAL-CONCEPTS').name });
  await course.click();
  await expect(course).toHaveAttribute('aria-pressed', 'true');
  // Narrow screens open in the list view.
  await planner.getByRole('button', { name: 'Week', exact: true }).click();
  // Dragging on a weekend adds study time for the picked course.
  const from = planner.locator('.planning-cell[data-day="Saturday"][data-hour="9"]');
  const to = planner.locator('.planning-cell[data-day="Saturday"][data-hour="10"]');
  await from.scrollIntoViewIfNeeded();
  await to.scrollIntoViewIfNeeded();
  const start = await from.boundingBox(), end = await to.boundingBox();
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2, { steps: 5 });
  await page.mouse.up();
  const editor = page.getByRole('dialog', { name: 'Session editor' });
  await expect(editor.getByRole('combobox', { name: 'Course', exact: true })).toHaveValue(item('MS-RELATIONAL-CONCEPTS').name);
  await editor.getByRole('button', { name: 'Add to timetable', exact: true }).click();
  await expect(planner.getByText('Unsaved timetable changes', { exact: true })).toBeVisible();
  await expect(course).toContainText('1.8 h');
  await expect(planner.getByRole('spinbutton')).toHaveCount(0);
  [response] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === '/api/timetable' && r.request().method() === 'PUT'),
    planner.getByRole('button', { name: 'Save timetable' }).click(),
  ]);
  assert.equal(response.status(), 200, await response.text());
  await openPlan();
  await expect(course).toContainText('1.8 h');
  const saved = (await store.read(identity)).timetable.filter(row => row.day === 'Saturday');
  assert.deepEqual(saved.map(row => [row.group, row.start, row.end]), [['Self-study', '09:00', '10:50']]);
  await nav('Academic Profile');
  await expect(page.getByRole('button', { name: 'Edit session 1' })).toBeVisible();
  await nav('Learning Plan');
  await store.update(identity, (await store.read(identity)).revision, async state => {
    const programme = D.catalog.programmes.find(p => p.id === state.profile.programme);
    state.academicRecords = programme.requirements
      .filter(r => r.credits === 3 && !state.profile.courses.includes(r.courseId))
      .slice(0, 10).map(r => ({ courseId: r.courseId, result: 'in-progress', semester: null, grade: null }));
  });
  await openPlan();
  await expect(planner).toContainText('semester limit of 27 credits by 3.');
  if (process.env.LAYOUT_SCREENSHOTS) {
    await fs.mkdir(process.env.LAYOUT_SCREENSHOTS, { recursive: true });
    await page.getByRole('region', { name: 'Plan your study week' }).screenshot({
      path: path.join(process.env.LAYOUT_SCREENSHOTS, 'study-capacity-' + await page.evaluate(() => innerWidth) + '.png'),
    });
  }
}

async function checkPlannerSemester({ page, nav, session, webUrl }) {
  const identity = 'dev:' + session;
  await store.update(identity, (await store.read(identity)).revision, async state => {
    state.semester = '2026/27-1';
    state.profile.currentSemester = '2';
    state.activities = { 'MS-RELATIONAL-CONCEPTS': 'Pending' };
    state.timetable = [
      { course: 'CCA202', group: 'A', day: 'Monday', start: '09:00', end: '10:00', semester: '2026/27-1' },
      { course: 'CCA201', group: 'A', day: 'Tuesday', start: '11:00', end: '12:00', semester: '2026/27-2' },
    ];
  });
  await page.goto(webUrl, { waitUntil: 'domcontentloaded' });
  await nav('Learning Plan');
  const planner = page.getByRole('region', { name: 'Plan your study week' });
  await expect(planner.locator('.timetable-semester-controls')).toContainText('2026/27-2');
  // Narrow screens open in the list view.
  // A class left from another semester is not shown, and the next save removes it.
  await planner.getByRole('button', { name: 'Week', exact: true }).click();
  await expect(planner.locator('.planning-event').filter({ hasText: 'CCA201' })).toBeVisible();
  await expect(planner.locator('.planning-event').filter({ hasText: 'CCA202' })).toHaveCount(0);
  await expect(planner.getByText(/1 session · 1\.0 h \/ wk/)).toBeVisible();

  const plannedCourse = planner.getByRole('button', { name: /Explore fundamental relational data concepts/ });
  await plannedCourse.click();
  await expect(plannedCourse).toHaveAttribute('aria-pressed', 'true');
  await planner.getByRole('button', { name: 'Add time', exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'Session editor' });
  await editor.locator('select').last().selectOption('Monday');
  await editor.locator('input[type="time"]').nth(0).fill('09:00');
  await editor.locator('input[type="time"]').nth(1).fill('10:00');
  await editor.getByRole('button', { name: 'Add to timetable', exact: true }).click();
  const [response] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === '/api/timetable' && r.request().method() === 'PUT'),
    planner.getByRole('button', { name: 'Save timetable' }).click(),
  ]);
  assert.equal(response.status(), 200, await response.text());
  const saved = (await store.read(identity)).timetable;
  assert.deepEqual(saved.map(row => [row.course, row.semester]), [
    ['CCA201', '2026/27-2'],
    ['Explore fundamental relational data concepts', '2026/27-2'],
  ]);
}

async function checkCareerHistory({ page, session, webUrl }) {
  const identity = 'dev:' + session;
  const original = await store.read(identity);
  try {
    await store.update(identity, original.revision, async state => {
      state.profile = { programme: 'US6481003', year: '2', currentSemester: '1', careerId: 'data', careerTitle: 'Data analyst', courses: ['CCA101'], courseYears: { CCA101: '1' } };
      state.activities = { 'MS-RELATIONAL-CONCEPTS': 'Pending', 'MS-GIT-INTRO': 'In Progress' };
      state.careerHistory = [{ careerId: 'software', endedAt: '2026-12-02T04:00:00.000Z', plan: [],
        activities: [{ id: 'MS-GITHUB-INTRO', name: 'Introduction to GitHub', status: 'Pending' }] }];
      state.learningHistory = [{ id: 'RETIRED', name: 'Retired course', kind: 'external', completedAt: '2026-11-20T04:00:00.000Z', removedAt: '2026-12-01T04:00:00.000Z' }];
      state.snapshots = [
        { date: '2026-09-04T04:00:00.000Z', careerId: 'software', score: 29, covered: 2, reason: 'Analysis requested' },
        { date: '2026-12-01T04:00:00.000Z', careerId: 'software', score: 43, covered: 3, reason: 'Analysis requested' },
        { date: '2026-12-03T04:00:00.000Z', careerId: 'data', score: 14, covered: 1, reason: 'Analysis requested' },
      ];
      state.analysis = null; state.plan = []; state.academicRecords = [];
    });
    await page.goto(webUrl, { waitUntil: 'domcontentloaded' });
    const history = page.getByRole('region', { name: 'History' });
    await expect(history).toContainText('Programming Fundamentals');
    await expect(history).toContainText('Year 1');
    const course = name => history.getByRole('listitem').filter({ hasText: name });
    await expect(course('Retired course')).toContainText('No longer in your courses');
    const filters = history.getByRole('group', { name: 'Filter completed courses' });
    await filters.getByRole('button', { name: 'Year 1 1', exact: true }).press('Enter');
    await expect(course('Retired course')).toHaveCount(0);
    await expect(course('Programming Fundamentals')).toBeVisible();
    await filters.getByRole('button', { name: 'All 2', exact: true }).press('Enter');
    await expect(course('Retired course')).toBeVisible();
    await expect(history.getByRole('button', { name: 'Open Skill-Gap Analysis' })).toBeVisible();
    await history.getByRole('button', { name: /Career goals \(2\)/ }).press('Enter');
    await expect(history).toContainText('29% → 43%');
    await history.getByText('View saved plan (1)').click();
    await expect(history).toContainText('Introduction to GitHub');
    if (process.env.OVERVIEW_SHOTS) await page.screenshot({ path: `${process.env.OVERVIEW_SHOTS}-careers-${page.viewportSize().width}.png`, fullPage: true });
    // With a current analysis, each course shows the skills it counts towards.
    const role = D.catalog.careers.find(row => row.id === 'data');
    await store.update(identity, (await store.read(identity)).revision, async state => {
      state.nlpMappings = { careerId: 'data', version: 'history-fixture', inputVersion: inputVersion(role),
        courses: { CCA101: [{ skillId: role.skills[0], method: 'phrase', score: 1, evidence: 'fixture' }] } };
      state.analysis = D.coverage(state);
      state.snapshots.push({ date: '2026-12-14T04:00:00.000Z', careerId: 'data', score: 29, covered: 2, reason: 'Activity completion updated' });
    });
    await page.reload();
    await expect(course('Programming Fundamentals')).toContainText(D.catalog.skills.find(row => row.id === role.skills[0]).name);
    await history.getByRole('button', { name: 'Counts towards Data analyst 1', exact: true }).press('Enter');
    await expect(course('Retired course')).toHaveCount(0);
    await expect(page.getByText(`${role.skills.length - 1} left to learn`, { exact: true })).toBeVisible();
    if (process.env.OVERVIEW_SHOTS) await page.screenshot({ path: `${process.env.OVERVIEW_SHOTS}-courses-${page.viewportSize().width}.png`, fullPage: true });
    await history.getByRole('button', { name: /Career goals/ }).click();
    const open = () => history.getByRole('button', { name: /Switch back to/ }).click();
    const dialog = page.getByRole('dialog', { name: /Switch from Data analyst to/ });
    const before = (await store.read(identity)).revision;
    await open();
    await expect(dialog).toContainText('1 course you have not started');
    await expect(dialog).toContainText(/Your Data analyst score \(\d+%\) and its progress chart/);
    await expect(dialog).toContainText('Introduction to Git');
    if (process.env.OVERVIEW_SHOTS) await page.screenshot({ path: `${process.env.OVERVIEW_SHOTS}-switch-${page.viewportSize().width}.png` });
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    assert.equal((await store.read(identity)).revision, before);
    await open();
    await dialog.getByLabel('Save to History').check();
    await dialog.getByRole('button', { name: 'Switch career' }).click();
    await expect.poll(async () => (await store.read(identity)).profile.careerId).toBe('software');
    const saved = await store.read(identity);
    assert.deepEqual(saved.activities, { 'MS-GITHUB-INTRO': 'Pending' });
    assert.deepEqual(saved.careerHistory.map(row => [row.careerId, row.activities.map(a => a.id).sort()]),
      [['data', ['MS-GIT-INTRO', 'MS-RELATIONAL-CONCEPTS']]]);
    assert.deepEqual(saved.profile.courses, ['CCA101']);
    await page.reload();
    // A new career needs analysis before its saved plan is the next step.
    const next = page.getByRole('region', { name: 'Next step' });
    await expect(next.getByRole('button', { name: 'Open Skill-Gap Analysis' })).toBeVisible();
    const softwareRole = D.catalog.careers.find(row => row.id === 'software');
    await store.update(identity, (await store.read(identity)).revision, async state => {
      state.nlpMappings = { careerId: softwareRole.id, version: 'next-step-fixture', inputVersion: inputVersion(softwareRole), courses: {} };
      state.analysis = D.coverage(state);
    });
    await page.reload();
    await expect(next).toContainText('Introduction to GitHub');
    await expect(next).toContainText('External course');
  } finally {
    const current = await store.read(identity);
    await store.update(identity, current.revision, async state => {
      for (const key of Object.keys(state)) if (key !== 'revision') delete state[key];
      const { revision, ...rest } = original;
      Object.assign(state, rest);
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

    // 3. Reset while editing a class + unsaved academic year + delayed response locks timetable edits.
    await semesterInput.selectOption('2027/28-2');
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
    const planner = page.locator('.study-planner');
    await expect(planner.getByText('0 sessions · 0.0 h / wk')).toBeVisible();

    // 5. Add and save a new class after reset.
    await nav('Academic Profile');
    await addBtn.click();
    await editor.getByRole('combobox', { name: 'Course' }).fill('CCA203');
    await editor.getByLabel('Class group').fill('L1');
    await editor.getByRole('button', { name: 'Add to timetable' }).click();
    await expect(resetBtn).toBeEnabled();
    await saveBtn.click();
    await expect(page.getByText('Timetable saved.')).toBeVisible();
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
    await expect(resetBtn).toBeEnabled();
    await timetableSection.getByLabel('Edit session 1').click();
    await editor.getByLabel('Class group').fill('L2');
    await editor.getByRole('button', { name: 'Update class' }).click();

    // Student A can immediately mutate while student B's old request is still held.
    await saveBtn.click();
    await expect(page.getByText('Timetable saved.')).toBeVisible();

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
    await expect(page.getByText('Timetable saved.')).toBeVisible();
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
    await expect(editor.getByLabel('Class group')).toHaveValue('L2');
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
    // CHECK_WIDTHS=390 runs one width, so both can run at the same time.
    for (const width of (process.env.CHECK_WIDTHS || '1365,390').split(',').map(Number)) {
      for (const [label, verify] of [
        ['saved course result shortcut', checkResultShortcut],
        ['coverage pills and saved selections', checkCoverage],
        ['saved outcomes for completed and ongoing courses', checkSavedOutcomes],
        ['study capacity and course hours', checkStudyCapacity],
        ['timetable editor opens beside the class', checkEditorPlacement],
        ['Learning Plan filters and saves sessions for its active semester', checkPlannerSemester],
        ['course and career history', checkCareerHistory],
        ['core prerequisite eligibility', checkPreparation],
        ['completed column: untick, complete again, remove', checkCompletedColumn],
        ['current-year timetable checklist', checkChecklist],
        ['timetable colours, conflicts and saved classes', checkTimetableSlots],
        ['profile checklist covers eight terms and preserves classes', checkChecklistTerms],
        ['a new semester warns, then starts an empty timetable', checkRecommendationSemester],
        ['USM electives follow the current year and semester', checkCurrentTermCourses],
        ['default synthetic courses and saved work', checkSynthetic],
        ['elective results and completion counts', checkElectiveResults],
        ['required core results and current status', checkRequiredCore],
        ['completed USM and external courses modal', checkCompletedCoursesModal],
        ['timetable reset confirmation, locking and identity safety', checkTimetableReset],
        ['page spacing and overflow', checkPageSpacing],
      ]) {
        if (process.env.CHECK_LABEL && !label.includes(process.env.CHECK_LABEL)) continue;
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
