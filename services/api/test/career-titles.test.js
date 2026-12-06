const { test } = require("node:test");
const assert = require("node:assert/strict");
const titles = require("../../../shared/career-titles.mjs");
const retrieval = require("../src/career-retrieval");
const catalogue = require("../src/catalogue.json");

test("career spelling variants resolve to one ID across API and picker matching", () => {
  for (const input of [" FULL STACK DEVELOPER ", "Full–stack developer", "Full_stack developer", "Ｆｕｌｌ－ｓｔａｃｋ developer", "fullstack developer"]) {
    assert.equal(titles.findCatalogueCareer(input, catalogue.careers)?.id, "fullstack-developer");
    assert.equal(retrieval.findCatalogueCareer(input, catalogue.careers)?.id, "fullstack-developer");
    assert.ok(titles.filterCareerSuggestions(input, catalogue.careers).some(c => c.id === "fullstack-developer"));
  }
  assert.equal(titles.findCatalogueCareer("Back-end developer", catalogue.careers)?.id, "backend-developer");
  assert.equal(titles.findCatalogueCareer("Front end developer", catalogue.careers)?.id, "frontend-developer");
  assert.equal(titles.findCatalogueCareer("  UI / UX designer ", catalogue.careers)?.id, "ui-ux-designer");
});

test("normalisation preserves technical distinctions and refuses ambiguous or invented equivalences", () => {
  assert.notEqual(titles.normalizeCareerTitle("C++ developer"), titles.normalizeCareerTitle("C# developer"));
  assert.equal(titles.findCatalogueCareer("Software engineer", catalogue.careers), null);
  assert.equal(titles.findCatalogueCareer("Blockchain Developer", catalogue.careers), null);
  assert.equal(titles.findCatalogueCareer("Senior backend developer", catalogue.careers), null);
  assert.equal(titles.findCatalogueCareer(null, catalogue.careers), null);
  const roles = [
    { id: "one", name: "One", aliases: ["Shared role"] },
    { id: "two", name: "Two", aliases: ["Shared-role"] },
  ];
  assert.equal(titles.findCatalogueCareer("shared role", roles), null);
  assert.equal(titles.findCatalogueCareer("shared role", [...roles].reverse()), null);
  assert.equal(titles.findCatalogueCareer("one", roles)?.id, "one");
});
