const { test } = require("node:test");
const assert = require("node:assert/strict");
const S = require("../src/career-sources");
const { QUOTE, page, sourceFetch } = require("./fixtures/career-source.cjs");
const { approvedSource, sourcePolicyHash } = require("../src/career-source-index");
const sourceIndex = require("../src/career-source-index.json");

test("source index permits only approved, implemented technical-evidence sources", () => {
  assert.equal(approvedSource("emasco").provider, "KESUMA eMASCO");
  assert.equal(sourcePolicyHash, S.hash(sourceIndex));
  assert.throws(() => approvedSource("unknown"), /not approved/);
  for (const change of [{status:"candidate"}, {status:"disabled"}, {adapter:"unimplemented"},
    {evidenceType:"occupation-titles"}, {origin:"https://example.com"},
    {searchPath:"/other"}, {reviewRequired:false}, {selection:"first-result"}]) {
    const registry = structuredClone(sourceIndex);
    Object.assign(registry.sources[0], change);
    assert.throws(() => approvedSource("emasco", registry), /not approved/);
    assert.notEqual(S.hash(registry), sourcePolicyHash);
  }
  const duplicate = structuredClone(sourceIndex);
  duplicate.sources.push({...duplicate.sources[0]});
  assert.throws(() => approvedSource("emasco", duplicate), /not approved/);
});

test("source parser isolates the active occupation and technical section", () => {
  const source = S.parseOccupation(page(), {code:"2512-01", title:"Fixture Programmer"});
  assert.deepEqual(source.statements, [QUOTE]);
  assert.equal(source.occupationTitle, "Fixture Occupation");
  assert.equal(source.contentHash, S.parseOccupation(page(), {code:"2512-01", title:"Fixture Programmer"}).contentHash);
  assert.throws(() => S.parseOccupation(page("2512-02"), {code:"2512-01",title:"Wrong"}), /could not be identified/);
  assert.throws(() => S.parseOccupation(page().replace("<!-- Khusus side -->", ""), {code:"2512-01",title:"Changed"}), /could not be identified/);
});

test("official source requests reject unapproved URLs and never follow redirects", async () => {
  for (const url of ["http://emasco.mohr.gov.my/masco/2512-01", "https://emasco.mohr.gov.my.evil.test/masco/2512-01", "https://user@emasco.mohr.gov.my/masco/2512-01", "https://emasco.mohr.gov.my:4000/masco/2512-01", "https://127.0.0.1/masco/2512-01", "https://emasco.mohr.gov.my/admin"]) assert.throws(() => S.allowedUrl(url));
  let calls=0;
  await assert.rejects(S.fetchSource("https://emasco.mohr.gov.my/masco/2512-01", {}, async (_url, options) => {
    calls++; assert.equal(options.redirect,"manual"); return new Response("", {status:302,headers:{location:"http://127.0.0.1"}});
  }), /could not be retrieved/);
  assert.equal(calls,1);
  await assert.rejects(S.fetchSource("https://emasco.mohr.gov.my/masco/2512-01", {}, async () =>
    new Response("x".repeat(2_000_001), {headers:{"content-type":"text/html"}})), /exceeds/);
});

test("discovery refuses to substitute related occupations without confirmation", async () => {
  const related=sourceFetch({related:true});
  await assert.rejects(S.discoverOccupation("Unknown Role", undefined, related.fetchFn), error => {
    assert.equal(error.reason,"needs_confirmation"); assert.equal(error.candidates.length,1); return true;
  });
  assert.equal(related.calls.model,0);
  const source=await S.discoverOccupation("Unknown Role","2512-01",related.fetchFn);
  assert.equal(source.matchedSearchTitle,"Different Occupation");
  const missing=sourceFetch({empty:true});
  await assert.rejects(S.discoverOccupation("Missing",undefined,missing.fetchFn), {reason:"no_source_found"});
});
