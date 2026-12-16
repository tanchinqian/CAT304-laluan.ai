type PreviewActivity = { id: string; skills: string[]; eligibility?: { status: string } };

// Inputs are the API's current recommendations, which already use NLP mappings.
export function selectionPreview(missing: string[] | null, selected: string[], activities: PreviewActivity[]) {
  if (missing === null) return null;
  const gaps = [...new Set(missing)];
  const ids = [...new Set(selected)];
  const selectedItems = activities.filter(item => item.eligibility?.status !== "ineligible" && ids.includes(item.id));
  const skills = new Set(selectedItems.flatMap(item => item.skills));
  return {
    addressed: gaps.filter(id => skills.has(id)),
    remaining: gaps.filter(id => !skills.has(id)),
    totalGaps: gaps.length,
    activityCount: selectedItems.length,
    unavailableIds: ids.filter(id => !selectedItems.some(item => item.id === id)),
  };
}
