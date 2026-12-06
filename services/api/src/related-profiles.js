const { normalizeCareerTitle, findCatalogueCareer } = require("../../../shared/career-titles.mjs");

async function suggest(title, catalogue, nlpUrl) {
  const query = title.normalize("NFKC").trim().replace(/\s+/g, " ");
  const empty = { query, status: "empty", profiles: [] };
  if (query.length < 3 || findCatalogueCareer(query, catalogue.careers)) return empty;
  const profiles = catalogue.careers.filter(role => role.skills.length).map(role => ({
    id: role.id,
    text: `${role.name}. Skills: ${role.skills.map(id => catalogue.skills.find(skill => skill.id === id)?.name).filter(Boolean).join(", ")}`,
  }));
  if (!profiles.length) return empty;
  try {
    const response = await fetch(nlpUrl + "/related-profiles", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, profiles }), signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw Error();
    const data = await response.json();
    if (data.available !== true) throw Error();
    if (!Array.isArray(data.profiles) || data.profiles.length > 3 ||
        !Number.isFinite(data.threshold) || data.threshold < 0.35 || data.threshold > 1 ||
        new Set(data.profiles.map(row => row.id)).size !== data.profiles.length ||
        data.profiles.some(row => !profiles.some(role => role.id === row.id) ||
          !Number.isFinite(row.score) || row.score < data.threshold || row.score > 1)) throw Error();
    const ranked = data.profiles.filter(row => normalizeCareerTitle(catalogue.careers.find(role => role.id === row.id).name) !== normalizeCareerTitle(query))
      .map(({id,score}) => ({id,score})).sort((a,b) => b.score-a.score || a.id.localeCompare(b.id));
    return { query, status: ranked.length ? "ready" : "empty", profiles: ranked,
      model: String(data.model || "").slice(0,200), threshold: data.threshold };
  } catch {
    return { query, status: "unavailable", profiles: [] };
  }
}

module.exports = { suggest };
