const electiveCategories = new Set(['field-elective', 'specialisation']);
function electiveOrigins(catalog, id) {
  return (catalog.programmes || []).filter(p =>
    p.requirements.some(r => r.courseId === id && electiveCategories.has(r.category)));
}
function selectableElective(catalog, id, programme) {
  if (!catalog.programmes?.length) return true;
  const own = catalog.programmes?.find(p => p.id === programme)?.requirements.find(r => r.courseId === id);
  return !['core', 'specialisation'].includes(own?.category) && electiveOrigins(catalog, id).length > 0;
}
function allowedHistory(catalog, id, programme) {
  return !!catalog.programmes?.find(p => p.id === programme)?.requirements.some(r => r.courseId === id)
    || electiveOrigins(catalog, id).length > 0
    || (catalog.courses || []).some(c => c.id === id && c.synthetic && c.programmeIds?.includes(programme));
}
module.exports = { electiveOrigins, selectableElective, allowedHistory };
