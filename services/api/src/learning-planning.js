const { slotsOverlap } = require('../../../shared/timetable.mjs');
const { academicGrades, resultForGrade } = require('../../../shared/academic-grades.mjs');
const { planningSemester } = require('../../../shared/academic-semester.mjs');
const { allowedHistory, electiveOrigins, isCompulsory } = require('../../../shared/course-selection.mjs');
const { createHash }=require('node:crypto');
const hash=x => createHash('sha256').update(JSON.stringify(x)).digest('hex');
const weekdays=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
function check(ok,message) { if(!ok) throw Object.assign(Error(message),{ status: 400 }); }
function validateRecords(rows,catalog,programme,previousRecords = []) {
  check(Array.isArray(rows)&&rows.length<=100,'Use at most 100 academic results.');
  const seen=new Set();
  return rows.map(r => {
    check(r&&catalog.courses.some(c => c.id===r.courseId)&&!seen.has(r.courseId),'Choose each recognised course once.'); seen.add(r.courseId);
    check(!catalog.programmes?.length||allowedHistory(catalog,r.courseId,programme),'Result must belong to your programme or an elective pool.');
    check(['passed','failed','in-progress','unknown'].includes(r.result),'Choose a result state.');
    check(r.grade==null||academicGrades.includes(r.grade),'Choose a supported grade or unknown.');
    check(r.semester==null||/^[\w/-]{1,30}$/.test(r.semester),'Choose a valid result semester.');
    check(!(r.result==='passed'&&r.grade==='F'),'A failed grade cannot be recorded as passed.');
    const previous = previousRecords.find(record => record.courseId === r.courseId);
    const unchanged = previous?.grade === r.grade && previous?.result === r.result;
    const result = r.grade && !unchanged ? resultForGrade(r.grade) : r.result;
    return { courseId: r.courseId,result,grade: r.grade||null,semester: r.semester||null,provenance: 'student-reported' };
  });
}
function validatePlanning(p) {
  check(p&&Number.isInteger(p.weeks)&&p.weeks>=1&&p.weeks<=52,'Plan over 1–52 weeks.');
  check(p.otherCredits===null||(Number.isFinite(p.otherCredits)&&p.otherCredits>=0&&p.otherCredits<=100),'Other registered credits must be 0–100 or unknown.');
  check(Array.isArray(p.blocks)&&p.blocks.length<=100,'Use at most 100 study blocks.');
  const blocks=p.blocks.map(b => {
    check(b&&weekdays.includes(b.day)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(b.start)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(b.end)&&b.start<b.end,'Study blocks need valid times and an end after the start.');
    return { day: b.day,start: b.start,end: b.end };
  });
  blocks.forEach((b,i) => check(!blocks.slice(0,i).some(a => slotsOverlap(a,b)),'Study blocks must not overlap.'));
  check(p.estimates&&typeof p.estimates==='object'&&!Array.isArray(p.estimates)&&Object.keys(p.estimates).length<=100,'Provide bounded workload estimates.');
  for(const [id,h] of Object.entries(p.estimates)) check(id.length<=100&&Number.isFinite(h)&&h>0&&h<=2000,'Estimated hours must be greater than zero and at most 2000.');
  check(p.readyExternal===undefined||(Array.isArray(p.readyExternal)&&p.readyExternal.length<=100&&p.readyExternal.every(x => typeof x==='string'&&x.length<=100)),'Confirm prerequisites for recognised activities.');
  return { weeks: p.weeks,otherCredits: p.otherCredits,blocks,estimates: p.estimates,timetableConfirmed: p.timetableConfirmed===true,readyExternal: [...new Set(p.readyExternal||[])],provenance: 'student-reported' };
}
const mins=t => Number(t.slice(0,2))*60+Number(t.slice(3));
function switchProgramme(s,next,catalog){
 if(next.programme===s.profile.programme)return;
 s.academicRecordHistory||={};
 s.academicRecordHistory[s.profile.programme]=structuredClone(s.academicRecords||[]);
 const allowed=new Set([
   ...(catalog.programmes?.find(p=>p.id===next.programme)?.requirements || []).map(r=>r.courseId),
   ...(catalog.courses||[]).filter(c=>allowedHistory(catalog,c.id,next.programme)).map(c=>c.id),
 ]);
 const shared=(s.academicRecords||[]).filter(r=>allowed.has(r.courseId));
 s.academicRecords=[...new Map([...(s.academicRecordHistory[next.programme]||[]).filter(r=>allowed.has(r.courseId)),...shared].map(r=>[r.courseId,r])).values()];
 next.courses=[...new Set([...next.courses,...s.academicRecords.filter(r=>r.result==='passed').map(r=>r.courseId)])];
}
function compulsoryRetakeIds(s, catalog) {
  const requirements = catalog.programmes?.find(p => p.id === s.profile.programme)?.requirements || [];
  const compulsory = new Set(requirements.filter(r => isCompulsory(r.category)).map(r => r.courseId));
  return (s.academicRecords || []).filter(r => r.result === 'failed' && compulsory.has(r.courseId)).map(r => r.courseId);
}
function failedPrerequisiteIds(item, s) {
  const rule = item?.academicRules?.[s.profile.programme];
  if (rule?.reviewStatus !== 'approved') return [];
  return rule.prerequisites.filter(r => r.relation === 'before' || r.minimumGrade)
    .filter(r => s.academicRecords?.some(record => record.courseId === r.courseId && record.result === 'failed'))
    .map(r => r.courseId);
}
function corePreparationIds(item, s, catalog) {
  const programme = catalog.programmes?.find(p => p.id === s.profile.programme);
  return (item.planningPreparation || []).filter(id =>
    programme?.requirements.some(r => r.courseId === id && r.category === 'core'));
}

function futurePassReason(record, semester) {
  const term = /^\d{4}\/\d{2}-[12]$/;
  if (record?.result !== 'passed' || !term.test(record.semester) || !term.test(semester)) return null;
  if (record.semester <= semester) return null;
  return `Pass recorded in ${record.semester}, after the planned semester ${semester}`;
}

// Planning assumptions are advisory project rules, not verified USM requirements.
function preparationSteps(item, s, catalog) {
  if (item.kind !== 'course') return [];
  const semester = planningSemester(s.semester, s.profile.currentSemester);
  const rule = item.academicRules?.[s.profile.programme];
  const approved = rule?.reviewStatus === 'approved'
    ? (rule.prerequisites || []).filter(r => r.relation === 'before' || r.minimumGrade)
      .map(r => ({ id: r.courseId, minimumGrade: r.minimumGrade, basis: 'reviewed rule' }))
    : [];
  const assumed = corePreparationIds(item, s, catalog).filter(id => !approved.some(r => r.id === id))
    .map(id => ({ id, basis: 'planning assumption' }));
  return [...approved, ...assumed].flatMap(step => {
    const record = s.academicRecords?.find(r => r.courseId === step.id);
    const status = activityStatus(s, step.id);
    const gradeMet = !step.minimumGrade || (record?.grade &&
      academicGrades.indexOf(record.grade) >= 0 &&
      academicGrades.indexOf(record.grade) <= academicGrades.indexOf(step.minimumGrade));
    const timing = futurePassReason(record, semester);
    if (!timing && status === 'Completed' && gradeMet &&
        (step.basis !== 'planning assumption' || record?.result === 'passed')) return [];
    return [{ ...step, name: catalog.courses.find(c => c.id === step.id)?.name || step.id,
      status: timing || (record?.result === 'failed' ? 'Retake required' :
        status === 'In Progress' ? 'In progress' :
        status === 'Completed' ? (record?.grade ? 'Higher grade required' : 'Confirm required grade') : 'Not completed') }];
  });
}
function activityIds(s, catalog) {
  const career=s.profile.careerId||s.profile.comparisonCareerId||'';
  const plan=!s.planCareerId||s.planCareerId===career?s.plan||[]:[];
  const ids = [...plan.filter(p => Object.hasOwn(s.activities || {}, p.id)).map(p => p.id), ...Object.keys(s.activities || {})];
  if (!catalog) return [...new Set(ids)];
  const retakes = compulsoryRetakeIds(s, catalog);
  return [...new Set([...ids, ...retakes])].filter(id =>
    retakes.includes(id) || activityStatus(s, id) !== 'Pending' ||
    !failedPrerequisiteIds(catalog.courses.find(course => course.id === id), s).length);

}
function workload(item,planning) {
  const override=planning?.estimates?.[item.id];
  if(Number.isFinite(override))return {hours:override,basis:'student estimate'};
  if(item.kind==='course'&&Number.isFinite(item.credits))return {hours:item.credits*40,basis:'total SLT (credits × 40)'};
  if(Number.isFinite(item.durationHours))return {hours:item.durationHours,basis:'provider duration'};
  return {hours:null,basis:'duration unknown'};
}
function activityStatus(s,id){
 const record=s.academicRecords?.find(r=>r.courseId===id);
 if(record?.result==='failed' || (record?.result==='unknown' && record.grade))return 'Pending';if(record?.result==='in-progress')return 'In Progress';
 return s.profile.courses.includes(id)||record?.result==='passed'?'Completed':s.activities[id]||'Pending';
}
function summary(s,catalog){const ids=activityIds(s,catalog);const completed=ids.filter(id=>activityStatus(s,id)==='Completed').length;return {ids,total:ids.length,completed,remaining:ids.length-completed};}
function currentRegistrations(s) {
  const term = planningSemester(s.semester || '', s.profile.currentSemester);
  return new Set((s.academicRecords || []).filter(r => r.result === 'in-progress' &&
    (!r.semester || r.semester === term || r.semester === s.profile.currentSemester)
  ).map(r => r.courseId));
}
function credits(s,catalog) {
  const requirements=catalog.programmes?.find(p => p.id===s.profile.programme)?.requirements||[];
  const records=s.academicRecords||[]; const passed=new Set(records.filter(r => r.result==='passed').map(r => r.courseId));
  const selected=new Set(activityIds(s,catalog).filter(id => s.activities[id]!=='Completed'&&!s.profile.courses.includes(id)&&!passed.has(id)));
  const registered = currentRegistrations(s);
  const categories={}; let earned=0,planned=0,inProgress=0;
  for(const r of requirements) {
    if(passed.has(r.courseId)) { earned+=r.credits; (categories[r.category]||={ earned: 0 }).earned+=r.credits; }
  }
  // Cross-programme electives count toward semester load, not degree requirements.
  for (const id of new Set([...registered, ...selected])) {
    const own = requirements.find(r => r.courseId === id);
    if (!own && !electiveOrigins(catalog, id).length) continue;
    const course = catalog.courses.find(c => c.id === id);
    if (course?.synthetic || passed.has(id)) continue;
    const units = own?.credits ?? course?.credits ?? 0;
    planned += units;
    if (registered.has(id)) inProgress += units;
  }
  const demo=(catalog.courses||[]).filter(c=>c.synthetic&&c.programmeIds?.includes(s.profile.programme));
  const demoEarned=demo.filter(c=>passed.has(c.id)).reduce((sum,c)=>sum+c.credits,0);
  const demoPlanned=demo.filter(c=>selected.has(c.id)).reduce((sum,c)=>sum+c.credits,0);
  return {
    creditWarningThreshold: catalog.planningAssumptions?.creditWarningThreshold ?? null,
    inProgress,
    earned,planned,demoEarned,demoPlanned,categories,otherRegistered: s.planning?.otherCredits??null,totalPlanned: s.planning?.otherCredits==null? null:planned+s.planning.otherCredits,
    unconfirmed: [...new Set([...s.profile.courses,...records.filter(r => r.result === 'unknown' && r.grade).map(r => r.courseId),...Object.keys(s.activities).filter(id=>s.activities[id]==='Completed'&&requirements.some(r=>r.courseId===id))])].filter(id => !records.some(r => r.courseId===id&&['passed','failed','in-progress'].includes(r.result))).length,scope: 'Imported programme courses only; not a graduation audit',loadRuleStatus: 'unverified'
};
}
function eligibility(item,s,catalog) {
  if(item.kind==='external') { const reasons=[]; if(item.reviewStatus!=='source-checked') reasons.push('External source has not been checked.'); return { status: reasons.length? 'unverified':'eligible',reasons }; }
  const semester = planningSemester(s.semester, s.profile.currentSemester);
  if(item.synthetic) {
    const missing=(item.prerequisites||[]).filter(id=>activityStatus(s,id)!=='Completed' ||
      futurePassReason(s.academicRecords?.find(record => record.courseId === id), semester));
    const reasons=['Synthetic demo course. Credits and prerequisites are fictional; no USM offering is verified.', ...missing.map(id=>`Complete demo prerequisite ${id} first.`)];
    return {status:!item.programmeIds?.includes(s.profile.programme)||missing.length?'ineligible':'unverified',reasons};
  }
  const reasons=failedPrerequisiteIds(item,s).map(id => `Retake and pass ${id} before taking this course.`); let blocked=reasons.length>0;
  const p=catalog.programmes?.find(p => p.id===s.profile.programme);
  if(p&&!p.requirements.some(r => r.courseId===item.id)) {
    if(electiveOrigins(catalog,item.id).length) reasons.push('Cross-programme elective permitted for planning; confirm registration with USM.');
    else { reasons.push('Not listed for your programme.'); blocked=true; }
  }
  const missingCore = [];
  for (const id of corePreparationIds(item, s, catalog)) {
    const record = s.academicRecords?.find(row => row.courseId === id);
    const timing = futurePassReason(record, semester);
    if (timing) {
      reasons.push(`${id}: ${timing}.`);
      blocked = true;
    } else if (record?.result !== 'passed') missingCore.push(id);
  }
  if (missingCore.length) {
    reasons.push('Planning assumption requires a passed result for ' + missingCore.join(', ') + '.');
    blocked = true;
  }
  const rule=item.academicRules?.[s.profile.programme];
  if(!rule||rule.reviewStatus!=='approved') reasons.push('Prerequisite and semester rules await verification.');
  else {
    if(rule.semesters?.length&&!rule.semesters.includes(semester)) { blocked=true; reasons.push('Not allowed in this semester.'); }
    for(const r of rule.prerequisites||[]) {
      const record=s.academicRecords?.find(x => x.courseId===r.courseId);
      if (record?.result === 'unknown' && record.grade) {
        blocked = true;
        reasons.push('Confirm a passed result for ' + r.courseId + ' before registration.');
        continue;
      }
      if(r.relation==='concurrent'&&s.activities[r.courseId]&&s.activities[r.courseId]!=='Completed'&&!r.minimumGrade) continue;
      if(!record||record.result==='unknown') {
        if(r.relation==='before') blocked=true;
        reasons.push(`Confirm a passed result for ${r.courseId}.`); continue;
      }
      const timing = futurePassReason(record, semester);
      if (timing) {
        blocked = true;
        const reason = `${r.courseId}: ${timing}.`;
        if (!reasons.includes(reason)) reasons.push(reason);
        continue;
      }
      if(record.result!=='passed') { blocked=true; reasons.push(`${r.courseId} must be passed before registration.`); continue; }
      if(r.minimumGrade) {
        const grades=[...academicGrades].reverse();
        if(!record.grade) reasons.push(`Grade for ${r.courseId} is unknown.`);
        else if(grades.indexOf(record.grade)<grades.indexOf(r.minimumGrade)) { blocked=true; reasons.push(`${r.courseId} requires ${r.minimumGrade} or above.`); }
      }
    }
  }
  const offers=(item.offerings||[]).filter(o => o.semester===semester&&o.verificationStatus==='verified'&&o.sessions?.length);
  if(!offers.length) reasons.push('No verified current-semester class group.');
  else if(offers.every(o => o.sessions.some(a => (s.timetable||[]).some(b => (b.semester || s.semester)===semester&&slotsOverlap(a,b))))) { blocked=true; reasons.push('All verified class groups clash with your timetable.'); }
  if (semester !== s.semester) reasons.push(`The saved timetable is for ${s.semester}. Check the timetable for ${semester}.`);
  // No approved load policy exists in the supplied contradictory handbook tables.
  if(p?.loadPolicy?.reviewStatus!=='approved') reasons.push('Programme credit-load rule requires confirmation.');
  const ledger = credits(s,catalog);
  const registered = currentRegistrations(s).has(item.id);
  if(p?.loadPolicy?.reviewStatus==='approved') {
    const extra = registered || (s.activities[item.id] && s.activities[item.id] !== 'Completed') ? 0 : item.credits || 0;
    if(ledger.totalPlanned == null) reasons.push('Other registered credits are unknown.');
    else if(ledger.totalPlanned + extra > p.loadPolicy.maximumCredits) { blocked=true; reasons.push('Planned load exceeds the approved credit limit.'); }
  }
  const warningLimit = catalog.planningAssumptions?.creditWarningThreshold;
  const planned = ledger.totalPlanned ?? ledger.planned;
  if (warningLimit && planned + (registered || s.activities[item.id] ? 0 : item.credits || 0) > warningLimit)
    reasons.push('Estimated planned load exceeds the advisory ' + warningLimit + '-credit threshold.');
  return { status: blocked? 'ineligible':reasons.length? 'unverified':'eligible',reasons };
}
function roadmap(s,items,catalog) {
  const planning=s.planning; const reasons=[]; let hours=0; const milestones=[];
  const semester = planningSemester(s.semester, s.profile.currentSemester);
  for(const [index,id] of activityIds(s,catalog).entries()) {
    const row={id,order:index+1};
const item=items.find(x => x.id===row.id); if(!item) { reasons.push('An activity is no longer in the catalogue.'); continue; }
    const completed=activityStatus(s,item.id)==='Completed';
    const result=eligibility(item,s,catalog); if(!completed&&result.status!=='eligible') reasons.push(...result.reasons.map(r => `${item.id}: ${r}`));
    const load=workload(item,planning);const total=load.hours;
    if(!completed){if(total==null) reasons.push(`${item.id}: record estimated learning hours.`); else hours+=total;}
    milestones.push({ id: item.id,order: row.order,hours: total,status: completed?'Completed':s.activities[item.id]||'Pending',workloadBasis: load.basis });
  }
  if(s.planNeedsUpdate)reasons.push('Learning choices changed. Regenerate the roadmap to update its order.');
  if(!planning?.blocks?.length) reasons.push('Add available study blocks.');
  if (semester !== s.semester) reasons.push(`Save and confirm the timetable for ${semester}.`);
  else if(!planning?.timetableConfirmed) reasons.push('Confirm your saved timetable includes all current commitments.');
  const blocks=planning?.blocks||[];
  if(blocks.some(a => (s.timetable||[]).some(b => (b.semester || s.semester)===semester&&slotsOverlap(a,b)))) reasons.push('Study availability overlaps a saved class.');
  const capacity=blocks.reduce((n,b) => n+(mins(b.end)-mins(b.start))/60,0)*(planning?.weeks||0);
  if(hours>capacity) reasons.push(`Planned workload exceeds capacity by ${Math.ceil(hours-capacity)} hours.`);
  const fingerprint=hash({ semester: s.semester,timetable: s.timetable,planning: s.planning,records: s.academicRecords,profile: s.profile,activities: s.activities,plan: s.plan,items: items.map(i => [i.id,i.version,i.academicRules,i.offerings]) });
  const activeMilestones=milestones.filter(m=>m.status!=='Completed');
  if(milestones.length&&!activeMilestones.length)reasons.length=0;
  const allocations=[]; let cursor=0,remaining=activeMilestones[0]?.hours==null? 0:Math.ceil(activeMilestones[0].hours*60);
  const time=n => String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
  if(!reasons.length&&activeMilestones.length&&planning) for(let week=1;week<=planning.weeks;week++)for(const b of [...blocks].sort((a,b) => weekdays.indexOf(a.day)-weekdays.indexOf(b.day)||a.start.localeCompare(b.start))) {
    let start=mins(b.start),end=mins(b.end);
    while(cursor<activeMilestones.length&&start<end) { if(remaining<=0) { cursor++; remaining=activeMilestones[cursor]?.hours==null? 0:Math.ceil(activeMilestones[cursor].hours*60); continue; } const duration=Math.min(remaining,end-start); allocations.push({ activityId: activeMilestones[cursor].id,week,day: b.day,start: time(start),end: time(start+duration) }); start+=duration; remaining-=duration; }
  }
  return { allocations,status: !activityIds(s,catalog).length? 'empty':!activeMilestones.length?'completed':reasons.length? 'draft':'schedule-checked',reasons: [...new Set(reasons)],hours,capacity,milestones,fingerprint };
}
module.exports={ compulsoryRetakeIds, failedPrerequisiteIds, preparationSteps, switchProgramme, activityStatus, activityIds, summary, workload, validateRecords,validatePlanning,credits,eligibility,roadmap,hash };
