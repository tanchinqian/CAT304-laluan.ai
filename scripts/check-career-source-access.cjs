// Public read-only probes. Does not enable sources or load application credentials.
const assert = require("node:assert/strict");
const { plainText, discoverOccupation } = require("../services/api/src/career-sources");
const UNKNOWN = "laluan-probe-nonexistent-occupation-7f39";

async function request(url, fetchFn = fetch) {
  const started = Date.now();
  const response = await fetchFn(url, { redirect: "error", signal: AbortSignal.timeout(12000) });
  const reader = response.body.getReader();
  const chunks = [];
  let bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.length;
      if (bytes > 1_000_000) throw Error("Response exceeds probe size limit");
      chunks.push(value);
    }
  } finally { await reader.cancel().catch(() => {}); }
  return { url, status: response.status, type: response.headers.get("content-type"),
    bytes, elapsedMs: Date.now() - started, text: Buffer.concat(chunks).toString("utf8") };
}

function requireDocument(result, type) {
  assert.equal(result.status, 200, `HTTP ${result.status} from ${new URL(result.url).hostname}`);
  assert.ok(result.type?.includes(type), `Expected ${type}, received ${result.type}`);
}

function mynsrSearchUrl(query) {
  const url = new URL("https://mynsr.talentcorp.com.my/wp-json/wp/v2/occupation/");
  url.search = new URLSearchParams({ search: query, per_page: "5", lang: "en", _fields: "id,title,link,content" });
  return url.href;
}

function myspikeSearchUrl(query) {
  const url = new URL("https://www.myspike.my/index.php");
  url.search = new URLSearchParams({ r: "umum-noss/index-noss", "NossinfoSearch[nossname]": query });
  return url.href;
}

function myspikeLink(value, route) {
  const url = new URL(value.replace(/&amp;/g, "&"), "https://www.myspike.my");
  assert.equal(url.origin, "https://www.myspike.my");
  assert.ok(!url.username && !url.password && !url.hash, "Unsupported competency link");
  assert.equal(url.pathname, "/index.php");
  assert.equal(url.searchParams.get("r"), route);
  assert.match(url.searchParams.get("id") || "", /^\d+$/);
  return url.href;
}

function tableRows(html) {
  return [...html.matchAll(/<tr\s+data-key="[^"]+">([\s\S]*?)<\/tr>/gi)].map(match => match[1]);
}

function specificSkills(html) {
  return [...html.matchAll(/id="specialist-task-\d+"[\s\S]*?<h6\b[^>]*>([\s\S]*?)<\/h6>/g)]
    .map(match => plainText(match[1]));
}

async function mynsr() {
  const checks = [];
  for (const query of ["software", "AI security engineer", UNKNOWN]) {
    const result = await request(mynsrSearchUrl(query));
    requireDocument(result, "application/json");
    const rows = JSON.parse(result.text);
    assert.ok(Array.isArray(rows));
    if (query === UNKNOWN) assert.equal(rows.length, 0, "Unknown query must not return a default occupation");
    for (const row of rows) {
      const url = new URL(row.link);
      assert.equal(url.origin, "https://mynsr.talentcorp.com.my");
      assert.ok(!url.username && !url.password && !url.search && !url.hash);
      assert.match(url.pathname, /^\/occupation\/[a-z0-9-]+\/$/);
      assert.equal(typeof row.content?.rendered, "string");
    }
    checks.push({ query, status: result.status, results: rows.map(row => ({
      id: row.id, title: plainText(row.title.rendered), url: row.link,
      specificSkillCount: specificSkills(row.content.rendered).length,
    })) });
    if (query === "software") {
      const evidenceRow = rows.find(row => specificSkills(row.content.rendered).length);
      assert.ok(evidenceRow, "Search returned no occupation with specific skill evidence");
      const page = await request(evidenceRow.link);
      requireDocument(page, "text/html");
      const skills = specificSkills(evidenceRow.content.rendered);
      assert.ok(specificSkills(page.text).includes(skills[0]), "JSON and public page evidence differ");
      checks.push({ detailStatus: page.status, url: evidenceRow.link,
        specificSkillCount: skills.length, example: skills[0] });
    }
  }
  return { status: "search-and-evidence-passed", checks,
    limitation: "Some returned occupations have no rendered specific skill cards. No automatic role equivalence or complete coverage is proven." };
}

async function myspike() {
  const search = await request(myspikeSearchUrl("Pembangunan Aplikasi"));
  requireDocument(search, "text/html");
  const row = tableRows(search.text).find(row => plainText(row).includes("IT-010-3:2016"));
  assert.ok(row, "Application-development standard not found");
  const href = row.match(/href="([^"]*index-cp[^"]*)"/)?.[1];
  assert.ok(href, "Missing competency-chart link");
  const chartUrl = myspikeLink(href, "umum-noss/index-cp");
  const chart = await request(chartUrl);
  requireDocument(chart, "text/html");
  assert.ok(plainText(chart.text).includes("IT-010-3:2016"), "Competency chart belongs to another standard");
  const units = tableRows(chart.text);
  assert.ok(units.length > 0, "Empty competency chart");
  const bugFixing = units.find(row => plainText(row).includes("APPLICATION BUG FIXING"));
  assert.ok(bugFixing, "Expected competency unit missing");
  const detailUrl = myspikeLink(bugFixing.match(/href="([^"]*%2Fview[^"]*)"/)?.[1] || "", "umum-noss/view");
  const detail = await request(detailUrl);
  requireDocument(detail, "text/html");
  const text = plainText(detail.text);
  assert.ok(text.includes("IT-010-3:2016-C05") && text.includes("APPLICATION BUG FIXING") &&
    text.includes("Debug application code"), "Competency description or learning outcomes missing");
  const negative = [];
  for (const query of ["AI security engineer", UNKNOWN]) {
    const result = await request(myspikeSearchUrl(query));
    requireDocument(result, "text/html");
    // An empty parsed table alone could mean the website layout changed.
    assert.ok(/grid-view|<table\b/i.test(result.text) && /NossinfoSearch/.test(result.text));
    const count = tableRows(result.text).length;
    if (query === UNKNOWN) assert.equal(count, 0, "Unknown query must not return default standards");
    negative.push({ query, resultCount: count });
  }
  return { status: "search-and-evidence-passed", searchStatus: search.status, chartUrl,
    competencyUnits: units.length, detailUrl, detailStatus: detail.status,
    learningOutcomePresent: true, negative,
    limitation: "A NOSS competency standard/level is not automatically equivalent to a career title. Malay title mapping requires review; no full paid standard was accessed." };
}

async function emasco() {
  const profile = await discoverOccupation("Computer Programmer");
  assert.ok(profile.statements.length > 0);
  let unknown;
  try { await discoverOccupation(UNKNOWN); }
  catch (error) { unknown = error.reason; }
  assert.equal(unknown, "no_source_found");
  return { status: "search-and-evidence-passed", code: profile.occupationCode,
    url: profile.url, technicalStatements: profile.statements.length, unknown };
}

async function hrd() {
  const result = await request("https://hrdcorp.gov.my/indsf/digital-technology");
  return { status: result.status === 403 && /Just a moment|cf-chl/i.test(result.text)
    ? "blocked-browser-verification" : "landing-only-not-search-validated",
    httpStatus: result.status, contentType: result.type,
    limitation: "No challenge bypass, alternate identity or browser automation attempted. A landing-page response does not establish role search." };
}

async function selfTest() {
  assert.deepEqual(specificSkills('<div id="specialist-task-1"><h6>Test &amp; document</h6>'), ["Test & document"]);
  assert.deepEqual(specificSkills('<h6>Unrelated heading</h6>'), []);
  assert.deepEqual(tableRows('<tr><td>Header</td></tr><tr data-key="1"><td>Result</td></tr>'), ["<td>Result</td>"]);
  for (const url of ["https://evil.test/index.php?r=umum-noss/view&id=1", "https://user@www.myspike.my/index.php?r=umum-noss/view&id=1", "/index.php?r=admin&id=1", "/index.php?r=umum-noss/view&id=abc"])
    assert.throws(() => myspikeLink(url, "umum-noss/view"));
  await assert.rejects(request("https://example.test", async (_url, options) => {
    assert.equal(options.redirect, "error");
    return new Response("x".repeat(1_000_001));
  }), /size limit/);
  assert.throws(() => requireDocument({status:403,type:"text/html",url:"https://example.test"}, "text/html"), /HTTP 403/);
  console.log("Source probe self-checks passed (offline)");
}

async function main() {
  if (process.argv.includes("--self-test")) return selfTest();
  const report = { checkedAt: new Date().toISOString(), runtime: process.version,
    mode: "public-read-only-no-credentials-no-model-calls", sources: {} };
  for (const [id, probe] of Object.entries({ emasco, mynsr, myspike, hrd })) {
    try { report.sources[id] = await probe(); }
    catch (error) { report.sources[id] = { status: "failed", error: error.message, cause: error.cause?.code }; }
  }
  report.sources.mymahir = { status: "not-probed-automation-restricted", terms: "https://www.mymahir.my/assets/document/NOTICE_PRIVACY_POLICY_TERMS_OF_USE_AND_RETURN_POLICY_GROUP.pdf" };
  report.sources.fsf = { status: "not-probed-automation-restricted", terms: "https://www.aicb.org.my/future-skills-framework/resources" };
  console.log(JSON.stringify(report, null, 2));
  if (Object.values(report.sources).some(source => source.status === "failed")) process.exitCode = 1;
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
