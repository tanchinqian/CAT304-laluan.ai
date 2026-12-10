const { academicGrades } = require('../../../shared/academic-grades.mjs');
// This overlay is independent of the importer: reimporting handbook CLOs cannot erase reviewed rules.
function applyReviewedRules(catalog,overlay) {
  const requireValue=(ok,message) => { if(!ok) throw Error(message); };
  requireValue(overlay.version===1,'Unsupported academic rule overlay version.');
  for(const [programmeId,entries] of Object.entries(overlay.courses||{})) {
    const programme=catalog.programmes.find(p => p.id===programmeId); requireValue(programme,'Unknown rule programme.');
    for(const [courseId,rule] of Object.entries(entries)) {
      const course=catalog.courses.find(c => c.id===courseId); requireValue(course&&programme.requirements.some(r => r.courseId===courseId),'Rule course outside programme.');
      requireValue(rule.reviewStatus==='approved'&&typeof rule.reviewedBy==='string'&&rule.reviewedBy.trim()&&rule.source?.pdfPage>0&&typeof rule.source.file==='string','Academic rules need human review and a source page.');
      requireValue(Array.isArray(rule.prerequisites)&&rule.prerequisites.every(r => programme.requirements.some(c => c.courseId===r.courseId)&&r.courseId!==courseId&&['before','concurrent'].includes(r.relation)&&(!r.minimumGrade||academicGrades.includes(r.minimumGrade)&&r.minimumGrade!=='F')),'Invalid prerequisite rule.');
      (course.academicRules||={})[programmeId]=rule;
    }
    const visit=(id,seen=new Set()) => { requireValue(!seen.has(id),'Prerequisite cycle.'); for(const r of entries[id]?.prerequisites||[]) if(r.relation==='before') visit(r.courseId,new Set([...seen,id])); };
    Object.keys(entries).forEach(id => visit(id));
  }
  for(const [programmeId,policy] of Object.entries(overlay.programmes||{})) {
    const programme=catalog.programmes.find(p => p.id===programmeId);
    requireValue(programme&&policy.reviewStatus==='approved'&&policy.reviewedBy?.trim()&&policy.source?.pdfPage>0&&Number.isFinite(policy.maximumCredits)&&policy.maximumCredits>0,'Credit-load policy needs approved evidence and a positive limit.');
    programme.loadPolicy=policy;
  }
  return catalog;
}
module.exports={ applyReviewedRules };
