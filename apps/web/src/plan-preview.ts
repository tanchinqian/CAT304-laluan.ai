type PreviewActivity = { id: string; skills: string[]; eligibility?: { status: string } };

// Inputs use current API mappings, including ongoing work separately from new opportunities.
export function selectionPreview(missing: string[] | null, selected: string[], activities: PreviewActivity[]) {
  if (missing === null) return null;
  const gaps = [...new Set(missing)];
  const ids = [...new Set(selected)];
  const available = activities.filter(item => item.eligibility?.status !== "ineligible");
  const selectedItems = available.filter(item => ids.includes(item.id));
  const skills = new Set(selectedItems.flatMap(item => item.skills));
  return {
    addressed: gaps.filter(id => skills.has(id)),
    remaining: gaps.filter(id => !skills.has(id)),
    totalGaps: gaps.length,
    activityCount: selectedItems.length,
    unavailableIds: ids.filter(id => !available.some(item => item.id === id)),
  };
}
