// Comparison key only. Keep the user's spelling in displayed and saved sessions.
export function normalizeCourseName(text) {
  return text.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
}

// Callers select the semester. Adjacent HH:mm intervals may share an endpoint.
export function slotsOverlap(a, b) {
  return Boolean(a.day && b.day && a.day === b.day && a.start < b.end && b.start < a.end);
}
