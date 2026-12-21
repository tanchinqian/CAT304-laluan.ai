const { createHash } = require("node:crypto");
const D = require("./domain");
const cache = new Map();
const versionedCourse = c => [c.id, c.outcomes, c.version, c.excludedSkillMatches];

function inputVersion(role) {
  return createHash('sha256').update(JSON.stringify({role:role.id,skills:role.skills.map(id=>D.catalog.skills.find(s=>s.id===id)),items:[...D.catalog.courses,...D.catalog.resources.filter(r=>!r.archived&&r.reviewStatus==='source-checked')].map(versionedCourse)})).digest('hex');
}
async function mappings(role, base) {
  const healthResponse = await fetch(base + "/health", {
    signal: AbortSignal.timeout(5000),
  });
  if (!healthResponse.ok) throw Error("NLP unavailable");
  const configuration = await healthResponse.json();
  const skills = role.skills.map(id => D.catalog.skills.find(s => s.id === id));
  const courses = [...D.catalog.courses, ...D.catalog.resources.filter(r => !r.archived && r.reviewStatus === 'source-checked' && r.outcomes?.length)];
  const key = createHash("sha256").update(JSON.stringify({
    careerId: role.id, configuration, skills, courses: courses.map(versionedCourse),
  })).digest("hex");
  if (!cache.has(key)) {
    const task = (async () => {
      const result = {};
      const comparisons = {};
      for (const course of courses) {
        const response = await fetch(base + "/match", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            outcomes: course.outcomes,
            skills: skills.map(s => s.name),
            aliases: Object.fromEntries(skills.map(s => [s.name, s.aliases || []])),
          }),
          signal: AbortSignal.timeout(20000),
        });
        if (!response.ok) throw Error("NLP matching failed");
        const data = await response.json();
        comparisons[course.id] = data.comparisons || [];
        if (!Array.isArray(data.matches)) throw Error("Invalid NLP response");
        result[course.id] = D.acceptedMatches(course, data.matches.map(match => {
          const skill = skills.find(s => s.name === match.name);
          if (!skill || !["phrase", "embedding"].includes(match.method) ||
              !Number.isFinite(match.score) || match.score < 0 || match.score > 1 ||
              typeof match.evidence !== "string" || !match.evidence.trim() ||
              !course.outcomes.some(text => text.includes(match.evidence))) {
            throw Error("NLP returned unsupported evidence");
          }
          return { ...match, skillId: skill.id };
        }));
      }
      return { careerId: role.id, version: key, inputVersion:inputVersion(role), configuration, courses: result, comparisons };
    })();
    cache.set(key, task);
    try { await task; } catch (error) { cache.delete(key); throw error; }
    if (cache.size > 16) cache.delete(cache.keys().next().value);
  }
  return structuredClone(await cache.get(key));
}

module.exports = { mappings, inputVersion };
