const electiveCategories = new Set(['field-elective', 'specialisation']);

export function isCompulsory(category) {
  return category === 'core' || category === 'specialisation';
}

export function electiveOrigins(catalog, id) {
  return (catalog.programmes || []).filter(p =>
    p.requirements.some(r => r.courseId === id && electiveCategories.has(r.category)));
}

// A specialisation can be compulsory at home and elective in another programme.
export function selectableElective(catalog, id, programme) {
  if (!catalog.programmes?.length) return true;
  const own = catalog.programmes?.find(p => p.id === programme)?.requirements.find(r => r.courseId === id);
  return !isCompulsory(own?.category) && electiveOrigins(catalog, id).length > 0;
}

// History also includes compulsory courses managed by the study plan.
export function allowedHistory(catalog, id, programme) {
  return !!catalog.programmes?.find(p => p.id === programme)?.requirements.some(r => r.courseId === id)
    || electiveOrigins(catalog, id).length > 0
    || (catalog.courses || []).some(c => c.id === id && c.synthetic && c.programmeIds?.includes(programme));
}
