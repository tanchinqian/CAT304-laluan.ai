// Keep the university/free-resource ordering while surfacing complementary options.
function rankRecommendations(rows) {
  const tier = row => row.kind === 'course' ? 0 : row.cost === 'free' ? 1 : 2;
  const status = row => ({ eligible: 0, unverified: 1, ineligible: 2 }[row.eligibility?.status] ?? 1);
  const covered = new Set();
  const providers = new Set();
  const result = [];
  for (let group = 0; group < 3; group++) {
    const remaining = rows.filter(row => tier(row) === group);
    while (remaining.length) {
      const gain = row => (row.addressed || []).filter(skill => !covered.has(skill)).length;
      remaining.sort((a, b) => status(a) - status(b) || gain(b) - gain(a) ||
        b.rank - a.rank || Number(providers.has(a.provider)) - Number(providers.has(b.provider)) ||
        a.id.localeCompare(b.id));
      const [next] = remaining.splice(0, 1);
      result.push(next);
      if (status(next) < 2) {
        for (const skill of next.addressed || []) covered.add(skill);
        if (next.provider) providers.add(next.provider);
      }
    }
  }
  return result;
}

module.exports = { rankRecommendations };
