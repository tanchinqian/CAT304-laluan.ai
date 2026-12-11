const fs = require('node:fs');
const path = require('node:path');
const definitions = require('../data/synthetic/courses.json');
const programmeId = 'SYN-DEMO-COMPUTING';
function buildDemoCatalogue(base, {mixed=false}={}) {
  if(base.syntheticDemo)throw Error("Synthetic catalogue conflicts with an existing demo edition.");
  const catalogue = structuredClone(base);
  catalogue.courses = catalogue.courses.filter(row=>!row.synthetic);
  const membership = mixed ? catalogue.programmes.map(row=>row.id) : [programmeId];
  const ids = new Set([...catalogue.courses, ...catalogue.resources].map(row => row.id));
  const names = new Set(catalogue.courses.map(row => row.name.toLowerCase()));
  for (const row of definitions) {
    if (ids.has(row.id) || names.has(row.title.toLowerCase())) throw Error('Synthetic course conflicts with existing catalogue.');
    ids.add(row.id);
    names.add(row.title.toLowerCase());
  }
  for (const row of definitions) {
    if (!row.id.startsWith('SYN-') || ![2,3,4].includes(row.demoYear) || row.demoCredits !== 3 || row.outcomes.length < 3 || row.prerequisites.some(id => !definitions.some(other => other.id === id && other.demoYear <= row.demoYear))) throw Error('Invalid synthetic course definition.');
  }
  catalogue.courses.push(...definitions.map(row => ({
    id: row.id, name: `${row.title} (Synthetic demo course)`, synthetic: true,
    credits: row.demoCredits, description: `Synthetic demo course. ${row.outcomes.join(' ')} These outcomes, credits and prerequisites are project-authored assumptions, not an official USM offering.`,
    outcomes: row.outcomes, programmeIds: membership, skills: [], prerequisites: row.prerequisites,
    prerequisiteStatus: 'Synthetic demo assumptions', offerings: [], mappingStatus: 'NLP computed',
    source: 'Project-authored synthetic demo; data/synthetic/courses.json; not a USM handbook',
    version: '2026-12-10-synthetic-v1',
    planningEvidence: membership.map(programmeId=>({programmeId, source:'Synthetic demo plan; not handbook evidence', enforceable:false,
      suggestedSemesters:[{year:row.demoYear,semester:1,source:'Synthetic demo assumption; not a semester offering'}]})),
  })));
  if(mixed) {
    catalogue.syntheticAvailable=true;
    return catalogue;
  }
  if (catalogue.programmes.some(row => row.id === programmeId)) throw Error('Synthetic programme already exists.');
  catalogue.programmes.push({id:programmeId,name:'Synthetic Computing — demo only',academicYear:'Synthetic demo',synthetic:true,
    requirements:definitions.map(row=>({courseId:row.id,credits:row.demoCredits,category:'synthetic-demo'}))});
  catalogue.edition = `${base.edition || 'catalogue'}-synthetic-v1`;
  catalogue.syntheticDemo = true;
  catalogue.notice = 'Synthetic demo catalogue: SYN-* courses and their credits, years and prerequisites are fictional project examples, not USM offerings or graduation requirements. ' + (base.notice || '');
  return catalogue;
}
if (require.main === module) {
  if (process.env.CATALOGUE_PATH) throw Error('Unset CATALOGUE_PATH before building the demo from the default catalogue.');
  const destination = path.resolve(__dirname, '../tmp/synthetic-demo/catalogue.json');
  const catalogue = buildDemoCatalogue(require('../services/api/src/domain').catalog);
  fs.mkdirSync(path.dirname(destination), {recursive:true});
  fs.writeFileSync(destination, JSON.stringify(catalogue,null,2)+'\n');
  console.log(`Created ${destination}: ${definitions.length} labelled synthetic courses. Default catalogue unchanged.`);
}
module.exports = {buildDemoCatalogue, programmeId};
