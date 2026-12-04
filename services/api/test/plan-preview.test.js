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
