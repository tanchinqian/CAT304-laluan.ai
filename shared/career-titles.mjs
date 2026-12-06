// Spelling variants only. Occupational synonyms need source review before adding.
const spellingAliases = {
  "frontend-developer": ["front end developer"],
  "backend-developer": ["back end developer"],
  "fullstack-developer": ["fullstack developer"],
};

export const CAREER_NORMALIZATION_VERSION = 1;

export function normalizeCareerTitle(value) {
  if (typeof value !== "string") return "";
  return value.normalize("NFKC").toLowerCase()
    .replace(/[\p{Dash_Punctuation}_]+/gu, " ")
    .replace(/[^\p{L}\p{N}\s+#./]/gu, " ")
    .replace(/\s*\/\s*/g, "/")
    .replace(/\s+/g, " ").trim();
}

function terms(career) {
  return [career.id, career.name, ...(career.aliases || []),
    ...(spellingAliases[career.id] || [])].map(normalizeCareerTitle);
}

export function findCatalogueCareer(title, careers = []) {
  const key = normalizeCareerTitle(title);
  if (!key) return null;
  const matches = careers.filter(career => terms(career).includes(key));
  // Do not pick an occupation according to array order when an alias is ambiguous.
  return matches.length === 1 ? matches[0] : null;
}

export function filterCareerSuggestions(title, careers = []) {
  const key = normalizeCareerTitle(title);
  return careers.filter(career => terms(career).some(term => term.includes(key)));
}
