const {test} = require("node:test");
const assert = require("node:assert/strict");
const {selectionPreview} = require("../../../apps/web/src/plan-preview.ts");
test("selection preview counts distinct gaps from eligible selections without mutating inputs", () => {
  const missing=["sql","database","api","sql"];
  const activities=[{id:"A",skills:["sql"]},{id:"B",skills:["sql","database"]},{id:"C",skills:["api"]}];
  const snapshot=JSON.stringify({missing,activities});
  const result=selectionPreview(missing,["A","B","B","UNKNOWN"],activities);
  assert.deepEqual(result,{addressed:["sql","database"],remaining:["api"],totalGaps:3,activityCount:2,unavailableIds:["UNKNOWN"]});
  assert.equal(JSON.stringify({missing,activities}),snapshot);
  assert.deepEqual(selectionPreview(missing,["B","C"],activities).remaining,[]);
  assert.deepEqual(selectionPreview(missing,[],activities).addressed,[]);
  assert.equal(selectionPreview(null,["A"],activities),null);
  assert.equal(selectionPreview([],[],activities).totalGaps,0);
});


test("blocked saved selections do not overstate usable coverage, while unverified options retain advisories", () => {
  const activities=[{id:"A",skills:["api"],eligibility:{status:"ineligible"}},{id:"B",skills:["sql"],eligibility:{status:"unverified"}}];
  const before=structuredClone(activities);
  assert.deepEqual(selectionPreview(["api","sql"],["A","B"],activities),{addressed:["sql"],remaining:["api"],totalGaps:2,activityCount:1,unavailableIds:["A"]});
  assert.deepEqual(activities,before);
});


test("semester changes block previously saved selections in preview and generation without deleting them", () => {
  process.env.CATALOGUE_PATH=require('node:path').join(__dirname,'fixtures/catalogue.json');
  const D=require('../src/domain'),s=D.initial(),item=D.itemById('DEMO202');
  const original=item.academicRules;
  try {
    s.profile={programme:'Computing',year:'2',careerId:'software',courses:['DEMO101']};
    s.activities={DEMO202:'Pending'};s.analysis=D.coverage(s);
    item.academicRules={Computing:{reviewStatus:'approved',semesters:[s.semester],prerequisites:[]}};
    const plan=[{id:'DEMO202',order:1,explanation:'API'}];
    assert.equal(selectionPreview(s.analysis.missing,['DEMO202'],D.recommendations(s)).activityCount,1);
    assert.doesNotThrow(()=>D.validatePlan(plan,s));
    s.semester='2026/27-2';
    const options=D.recommendations(s);assert.ok(options.find(x=>x.id==='DEMO202').eligibility.reasons.includes('Not allowed in this semester.'));
    const preview=selectionPreview(s.analysis.missing,['DEMO202'],options);
    assert.equal(preview.activityCount,0);assert.deepEqual(preview.addressed,[]);assert.deepEqual(preview.unavailableIds,['DEMO202']);
    assert.throws(()=>D.validatePlan(plan,s),/ineligible/);assert.equal(s.activities.DEMO202,'Pending');
  } finally { if(original===undefined)delete item.academicRules;else item.academicRules=original; }
});
