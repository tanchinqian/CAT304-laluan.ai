const {test} = require("node:test");
const assert = require("node:assert/strict");
const {selectionPreview} = require("../../../apps/web/src/plan-preview.ts");
test("selection preview counts distinct gaps from selectable recommendations without mutating inputs", () => {
  const missing=["sql","database","api","sql"];
  const activities=[{id:"A",skills:["sql"],eligibility:{status:"eligible"}},{id:"B",skills:["sql","database"],eligibility:{status:"eligible"}},{id:"C",skills:["api"],eligibility:{status:"eligible"}},{id:"D",skills:["api"],eligibility:{status:"ineligible"}},{id:"E",skills:["api"],eligibility:{status:"unverified"}}];
  const snapshot=JSON.stringify({missing,activities});
  const result=selectionPreview(missing,["A","B","B","D","E","UNKNOWN"],activities);
  assert.deepEqual(result,{addressed:["sql","database","api"],remaining:[],totalGaps:3,activityCount:3,unavailableIds:["D","UNKNOWN"]});
  assert.equal(JSON.stringify({missing,activities}),snapshot);
  assert.deepEqual(selectionPreview(missing,["B","C"],activities).remaining,[]);
  assert.deepEqual(selectionPreview(missing,[],activities).addressed,[]);
  assert.equal(selectionPreview(null,["A"],activities),null);
  assert.equal(selectionPreview([],[],activities).totalGaps,0);
});
