// Synthetic HTTP fixtures model the official markup; these are not occupational data.
const QUOTE = "Develop Python programs for the fixture application.";
function page(code = "2512-01") {
  return `<meta name="csrf-token" content="public-fixture-token">
    <a href="/masco/${code}"><div>${code}</div><div class="font-bold">Fixture Occupation</div></a>
    <div>Kemahiran</div><div>Asas</div><div>Teamwork</div>
    <!-- Khusus side --><div><div><svg><path/></svg>${QUOTE}</div></div>
    <div>Maklumat Tambahan</div><div>Unrelated navigation skills</div>`;
}
function sourceFetch({ title = "Fixture Programmer", code = "2512-01", related = false, empty = false, badQuote = false, unavailable = false } = {}) {
  const calls = { source: 0, search: 0, model: 0, modelBodies: [] };
  const fetchFn = async (url, options = {}) => {
    if (url === "https://emasco.mohr.gov.my/" || url.startsWith("https://emasco.mohr.gov.my/masco/")) {
      calls.source++;
      return new Response(page(url.split("/").pop()), { status: unavailable ? 503 : 200,
        headers: { "content-type": "text/html", "set-cookie": "fixture-session=anonymous; HttpOnly" } });
    }
    if (url.endsWith("/api/autocomplete")) {
      calls.search++;
      if (options.method !== "POST" || !options.headers["X-CSRF-TOKEN"] || !options.headers.Cookie)
        throw Error("Search must follow the site's anonymous session flow.");
      return Response.json({ results: empty ? [] : [{ value: code, label: related ? "Different Occupation" : title },
        { value: "2512", label: "Unit group must not be treated as a detailed occupation" }] });
    }
    if (url.startsWith("https://generativelanguage.googleapis.com/")) {
      calls.model++; calls.modelBodies.push(JSON.parse(options.body));
      if (options.headers.Cookie) throw Error("Source session must not be forwarded to Gemini.");
      return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ skills: [{
        name: "Python", evidence: [{ statementIndex: 1, quote: badQuote ? "Invented evidence" : QUOTE }],
      }] }) }] } }] });
    }
    throw Error("Unexpected outbound URL: " + url);
  };
  return { fetchFn, calls };
}
module.exports = { QUOTE, page, sourceFetch };
