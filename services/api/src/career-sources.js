const { createHash } = require("node:crypto");
const { normalizeCareerTitle } = require("../../../shared/career-titles.mjs");
const { approvedSource } = require("./career-source-index");
const CODE = /^\d{4}-\d{2}$/;
const clean = value => String(value || "").replace(/\s+/g, " ").trim();
const hash = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");

class SourceError extends Error {
  constructor(reason, message, candidates = []) {
    super(message); this.reason = reason; this.candidates = candidates;
  }
}

function allowedUrl(value) {
  const source = approvedSource("emasco");
  const url = new URL(value);
  if (url.origin !== source.origin || url.username || url.password || url.hash || url.search ||
      !(url.pathname === source.sessionPath ||
        (url.pathname.startsWith(source.occupationPathPrefix) && CODE.test(url.pathname.slice(source.occupationPathPrefix.length))) ||
        url.pathname === source.searchPath)) {
    throw new SourceError("source_unavailable", "The occupation source URL is not approved.");
  }
  return url.href;
}

async function fetchSource(url, options = {}, fetchFn = fetch) {
  url = allowedUrl(url);
  // Never follow a redirect with session headers to another host or occupation.
  const response = await fetchFn(url, {
    ...options, redirect: "manual", signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new SourceError("source_unavailable", "The official occupation source could not be retrieved. Retry later.");
  const expectedType = url.includes("/api/") ? "application/json" : "text/html";
  if (!response.headers.get("content-type")?.includes(expectedType))
    throw new SourceError("source_unavailable", "The official source returned an unsupported document.");
  let size = 0, chunks = [];
  const reader = response.body.getReader();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 2_000_000) throw new SourceError("source_unavailable", "The source document exceeds the supported size.");
      chunks.push(value);
    }
  } finally { await reader.cancel().catch(() => {}); }
  return { response, text: Buffer.concat(chunks).toString("utf8") };
}

function plainText(html) {
  return clean(html.replace(/<(script|style|svg)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ").replace(/<[^>]+>/g, " ")
    .replace(/&#(x[\da-f]+|\d+);/gi, (_, value) => {
      const code = value[0].toLowerCase() === "x" ? parseInt(value.slice(1), 16) : Number(value);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : " ";
    }).replace(/&(amp|quot|apos|lt|gt|nbsp);/g, (_, name) =>
      ({amp:"&",quot:'"',apos:"'",lt:"<",gt:">",nbsp:" "})[name]));
}

function parseOccupation(html, candidate) {
  const source = approvedSource("emasco");
  if (!CODE.test(candidate.code)) throw new SourceError("validation_failed", "Invalid occupation identifier.");
  const anchors = [...html.matchAll(new RegExp(`<a\\b[^>]*href=["']/masco/${candidate.code}["'][^>]*>([\\s\\S]*?)<\\/a>`, "gi"))];
  const active = anchors.find(match => /\bfont-bold\b/.test(match[1]));
  const occupationTitle = active && plainText(active[1]).replace(new RegExp(`^${candidate.code}\\s*`), "");
  const skillsHeading = html.search(/>\s*Kemahiran\s*<\/div>/i);
  const start = html.indexOf("<!-- Khusus side -->", skillsHeading);
  const end = html.indexOf(">Maklumat Tambahan</div>", start);
  if (!occupationTitle || skillsHeading < 0 || start < 0 || end < start)
    throw new SourceError("validation_failed", "The official page's occupation or technical skill section could not be identified.");
  const section = html.slice(start, end).replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, "");
  const statements = [...section.matchAll(/<div\b[^>]*>\s*([^<>]+?)\s*<\/div>/gi)]
    .map(match => plainText(match[1])).filter(Boolean);
  if (!statements.length || statements.length > 40 || statements.some(s => s.length > 2000))
    throw new SourceError("validation_failed", "No supported technical statements were found on the official profile.");
  const evidence = { occupationCode: candidate.code, occupationTitle, section: source.evidenceSection, statements };
  return { ...evidence, url: `${source.origin}${source.occupationPathPrefix}${candidate.code}`, provider: source.provider,
    matchedSearchTitle: candidate.title, retrievedAt: new Date().toISOString(), contentHash: hash(evidence) };
}

async function discoverOccupation(title, confirmedCode, fetchFn = fetch) {
  const source = approvedSource("emasco");
  if (confirmedCode && !CODE.test(confirmedCode)) throw new SourceError("validation_failed", "Invalid confirmed occupation.");
  // The public site uses an anonymous cookie and CSRF token for its search POST.
  const session = await fetchSource(`${source.origin}${source.sessionPath}`, {}, fetchFn);
  const token = session.text.match(/<meta\s+name="csrf-token"\s+content="([^"]+)"/)?.[1];
  const cookie = session.response.headers.getSetCookie().map(value => value.split(";")[0]).join("; ");
  if (!token || !cookie) throw new SourceError("source_unavailable", "The official search session is unavailable.");
  const result = await fetchSource(`${source.origin}${source.searchPath}`, {
    method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json", "X-CSRF-TOKEN": token, Cookie: cookie },
    body: JSON.stringify({ q: normalizeCareerTitle(title), limit: 5 }),
  }, fetchFn);
  const data = JSON.parse(result.text);
  if (!Array.isArray(data.results)) throw new SourceError("source_unavailable", "The official search response could not be read.");
  const candidates = data.results.filter(row => CODE.test(row.value) && typeof row.label === "string" && clean(row.label).length > 0 && clean(row.label).length <= 120)
    .slice(0, 5).map(row => ({ code: row.value, title: clean(row.label), url: `${source.origin}${source.occupationPathPrefix}${row.value}` }));
  const matches = candidates.filter(row => normalizeCareerTitle(row.title) === normalizeCareerTitle(title));
  const chosen = confirmedCode ? candidates.find(row => row.code === confirmedCode) : matches.length === 1 ? matches[0] : null;
  if (!chosen) throw new SourceError(candidates.length ? "needs_confirmation" : "no_source_found",
    candidates.length ? "Confirm an official occupation before using its skills." : "No verified occupation source was found for this title.", candidates);
  const page = await fetchSource(chosen.url, {}, fetchFn);
  return parseOccupation(page.text, chosen);
}

module.exports = { SourceError, allowedUrl, fetchSource, plainText, parseOccupation, discoverOccupation, hash };
