const {test}=require("node:test");
const assert=require("node:assert/strict");
const {profilesEqual}=require("../../../apps/web/src/profile-comparison.ts");
test("saved profile equality ignores JSONB key order and course order, but detects actual edits",()=>{
  const a={programme:"US6481003",year:"1",careerId:"data",careerTitle:"Data analyst",courses:["CCA101","CCA103"]};
  const b={courses:["CCA103","CCA101"],careerTitle:"Data analyst",careerId:"data",year:"1",programme:"US6481003"};
  assert.equal(profilesEqual(a,b),true);
  for(const changed of [{year:"2"},{careerId:"software"},{careerTitle:"Other goal"},{courses:["CCA101"]},{programme:"US6481002"}])assert.equal(profilesEqual(a,{...b,...changed}),false);
});
