type ProfileValues = {programme: string; year: string; careerId: string; careerTitle?: string; courses: string[]};
// JSONB can return keys in a different order; course selections are sets.
export function profilesEqual(left: ProfileValues, right: ProfileValues) {
  const values = (p: ProfileValues) => [p.programme, p.year, p.careerId, p.careerTitle || "", [...new Set(p.courses)].sort()];
  return JSON.stringify(values(left)) === JSON.stringify(values(right));
}
