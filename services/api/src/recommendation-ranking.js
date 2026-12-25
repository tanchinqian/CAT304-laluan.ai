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

// Keep at most `limit` external options per missing skill. Saved choices always
// stay and count towards the limit, so a skill can exceed it only through them or
// through an option picked for another skill. University courses are not limited.
function limitExternal(rows, keep = [], limit = 2) {
  const external = rows.filter(row => row.kind === 'external');
  const picked = new Set(external.filter(row => keep.includes(row.id)));
  const addresses = skill => row => (row.addressed || []).includes(skill);
  const score = (row, skill) => row.matches?.find(match => match.skillId === skill)?.score ?? 0;
  const skills = [...new Set(external.flatMap(row => row.addressed || []))];
  // Scarce skills first, so their only options can also serve common skills.
  skills.sort((a, b) => external.filter(addresses(a)).length - external.filter(addresses(b)).length || a.localeCompare(b));
  for (const skill of skills) {
    for (;;) {
      const chosen = [...picked].filter(addresses(skill));
      if (chosen.length >= limit) break;
      const sameProvider = row => Number(chosen.some(other => other.provider === row.provider));
      const [best] = external.filter(row => !picked.has(row) && addresses(skill)(row)).sort((a, b) =>
        Number(a.cost !== 'free') - Number(b.cost !== 'free') || score(b, skill) - score(a, skill) ||
        b.addressed.length - a.addressed.length || sameProvider(a) - sameProvider(b) || a.id.localeCompare(b.id));
      if (!best) break;
      picked.add(best);
    }
  }
  return rows.filter(row => row.kind !== 'external' || picked.has(row));
}

module.exports = { rankRecommendations, limitExternal };
