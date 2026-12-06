const { createHash } = require("node:crypto");
const index = require("./career-source-index.json");

// Only implemented adapters can consume indexed sources; a new entry is not an adapter.
function approvedSource(id, registry = index) {
  const entries = registry.sources.filter(source => source.id === id);
  const source = entries[0];
  if (entries.length !== 1 || source.status !== "approved" || source.adapter !== "emasco" ||
      source.id !== "emasco" || source.evidenceType !== "technical-statements" ||
      source.selection !== "exact-title-or-user-confirmation" || source.reviewRequired !== true ||
      source.origin !== "https://emasco.mohr.gov.my" || source.sessionPath !== "/" ||
      source.searchPath !== "/api/autocomplete" || source.occupationPathPrefix !== "/masco/" ||
      source.evidenceSection !== "Kemahiran / Khusus") {
    const error = new Error("The requested occupation source is not approved or supported.");
    error.reason = "source_unavailable";
    throw error;
  }
  return source;
}

const sourcePolicyHash = createHash("sha256").update(JSON.stringify(index)).digest("hex");
module.exports = { approvedSource, sourcePolicyHash };
