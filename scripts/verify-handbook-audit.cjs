const fs = require("node:fs"), path = require("node:path"), assert = require("node:assert/strict");
const {createHash} = require("node:crypto");
const root = path.resolve(__dirname,"..");
const audit = path.join(root,"data/usm/2026-27/audit");
const read = name => JSON.parse(fs.readFileSync(path.join(audit,name),"utf8"));
const sha = file => createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const evidence = read("evidence.json"), rows = read("course-inventory.json"), rules = read("programme-rule-candidates.json");
const edges = read("prerequisite-candidates.json"), plan = read("study-plan-observations.json");
const cataloguePath = path.join(root,"services/api/src/catalogue.json");
const catalogue = JSON.parse(fs.readFileSync(cataloguePath,"utf8"));
assert.equal(evidence.runtimeUse,false);
assert.equal(evidence.runtimeCatalogueSha256,sha(cataloguePath),"Catalogue changed after audit: re-evaluate the snapshot");
assert.equal(evidence.documents.length,3);
for(const document of evidence.documents) assert.equal(document.sha256,sha(path.join(root,"reference/handbooks",document.sourceFile)));
const evidenceIds = new Set(evidence.evidence.map(item=>item.id));
assert.equal(evidenceIds.size,evidence.evidence.length);
for(const source of evidence.evidence) {
  assert.equal(source.reviewStatus,"candidate-human-review-required");
  const document=evidence.documents.find(document=>document.programmeId===source.programmeId);
  assert.ok(document);
  assert.equal(source.sourceSha256,document.sha256);
  assert.ok(source.pdfPages.every(page=>Number.isInteger(page)&&page>0&&page<=document.pdfPageCount));
  assert.equal(source.printedPages.length,source.pdfPages.length);
}
assert.equal(new Set(rows.map(row=>row.courseId)).size,47);
assert.equal(rows.length,90);
assert.equal(new Set(rows.map(row=>row.programmeId+":"+row.courseId)).size,90);
for(const programme of catalogue.programmes) {
  const own=rows.filter(row=>row.programmeId===programme.id);
  assert.equal(own.length,programme.requirements.length);
  for(const row of own) {
    assert.equal(row.enforceable,false);
    assert.equal(row.reviewStatus,"candidate-human-review-required");
    assert.equal(row.offeringStatus,"not-provided");
    assert.equal(row.contactHoursStatus,"not-established");
    assert.equal(row.creditsAsImported,programme.requirements.find(item=>item.courseId===row.courseId).credits);
    assert.equal(row.derivedTotalSLTHours,row.creditsAsImported*40);
    assert.ok(evidenceIds.has(row.requirementsSource)&&evidenceIds.has(row.workloadSource));
    assert.ok(evidenceIds.has(row.prerequisiteDiagramSource));
    assert.ok(["candidate-human-review-required","not-established"].includes(row.prerequisiteStatus));
  }
}
assert.equal(edges.length,21);
assert.equal(new Set(edges.map(edge=>edge.id)).size,21);
for(const edge of edges) {
  assert.equal(edge.enforceable,false);assert.ok(evidenceIds.has(edge.source));
  if(edge.programmeId==="US6481004") {
    assert.equal(edge.reviewStatus,"blocked-code-scope-confirmation");
    assert.equal(edge.predecessorId,null);assert.equal(edge.successorId,null);
    assert.ok(edge.predecessorAsPrinted.endsWith("W")&&edge.successorAsPrinted.endsWith("W"));
  } else {
    assert.ok(catalogue.courses.some(course=>course.id===edge.predecessorId));
    assert.ok(catalogue.courses.some(course=>course.id===edge.successorId));
  }
}
for(const observation of plan) {
  assert.ok(evidenceIds.has(observation.source));
  assert.equal(observation.enforceable,false);
  assert.ok(observation.suggestedYear>=1&&observation.suggestedYear<=4);
  assert.ok([1,2].includes(observation.suggestedSemester));
  assert.equal(observation.interpretation,"ideal-sequence-only-not-confirmed-offering");
  assert.ok(!observation.rawRow.includes("Course Registration Guideline"));
}
assert.equal(rules.length,3);
for(const rule of rules) {
  assert.equal(rule.enforceable,false);
  assert.equal(rule.credits.fullGraduationAuditAvailable,false);
  assert.equal(rule.currentSemesterOfferings.status,"not-provided");
  assert.equal(rule.workload.totalSLTHoursPerUnit,40);
  assert.ok(rule.industrialTraining.courseListAsPrinted.length>0);
  assert.ok(evidenceIds.has(rule.industrialTraining.source));
}
const software=rules.find(rule=>rule.programmeId==="US6481002");
assert.deepEqual(software.industrialTraining.courseListOutsideImportedProgramme,["CKC211","CKC212"]);
assert.ok(rows.find(row=>row.programmeId==="US6481003"&&row.courseId==="CKC112").courseDescriptionSources.length===0);
assert.equal(fs.readFileSync(path.join(audit,"course-inventory.csv"),"utf8").trim().split(/\r?\n/).length,91);
assert.match(fs.readFileSync(path.join(audit,"UNRESOLVED.md"),"utf8"),/Human reviewer decision\/name\/date: \*\*not yet recorded\*\*/);
console.log(`PASS: ${rows.length} programme-course rows / 47 courses, ${edges.length} non-enforceable arrow candidates, source hashes/pages, credits/SLT, advisory plans and unresolved scope preserved.`);
