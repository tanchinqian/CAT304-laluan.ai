const test = require("node:test");
const assert = require("node:assert/strict");
const { DEMO_COURSES, toDraft, draftQuestions, reviewDrafts } = require("../../../scripts/quiz-drafts.cjs");
const D = require("../src/domain");

const course = { id: "X", name: "Course X", provider: "P", outcomes: ["First outcome", "Second outcome"], source: "https://example.test/x" };
const reply = { outcome: 2, question: "Which one?", correct: "Right", wrong: ["Wrong one", "Wrong two"], explanation: "Because." };
const gemini = body => Response.json({ candidates: [{ content: { parts: [{ text: typeof body === "string" ? body : JSON.stringify(body) }] } }] });
const base = { courses: [course, { ...course, id: "Y", name: "Course Y" }], approved: [], drafts: [], key: "k", model: "m", log() {}, save() {} };

test("demo courses are available external courses", () => {
  for (const id of DEMO_COURSES) assert.equal(D.itemById(id)?.kind, "external", id);
});

test("a draft keeps the right answer after mixing the options", () => {
  for (let i = 0; i < 30; i++) {
    const draft = toDraft(reply, course);
    assert.equal(draft.options[draft.answer], "Right");
    assert.deepEqual([...draft.options].sort(), ["Right", "Wrong one", "Wrong two"]);
    assert.equal(draft.outcome, "Second outcome");
  }
});

test("badly formed questions are refused", () => {
  for (const bad of [null, { ...reply, wrong: ["One"] }, { ...reply, outcome: 3 }, { ...reply, wrong: ["right.", "Other"] },
    { ...reply, question: " " }, { ...reply, wrong: ["All of the above", "Other"] }, { ...reply, explanation: "x".repeat(501) }])
    assert.throws(() => toDraft(bad, course));
});

test("drafting retries once, saves each draft and skips finished courses", async () => {
  const replies = ["not json", reply]; const saves = []; const sent = [];
  const fetchFn = async (url, options) => { sent.push(JSON.parse(options.body)); return gemini(replies.shift()); };
  const result = await draftQuestions(["X", "X", "Y"], { ...base, approved: [{ activityId: "Y" }], fetchFn, save: rows => saves.push(rows.length) });
  assert.equal(result.added, 1);
  assert.equal(sent.length, 2);
  assert.deepEqual(saves, [1]);
  assert.equal(result.drafts[0].reviewStatus, undefined);
  await assert.rejects(draftQuestions(["NOPE"], base), /NOPE/);
});

test("a quota error stops the run without losing earlier drafts", async () => {
  let calls = 0; const saves = [];
  const fetchFn = async () => ++calls === 1 ? gemini(reply) : new Response("secret provider text", { status: 429 });
  await assert.rejects(draftQuestions(["X", "Y"], { ...base, fetchFn, save: rows => saves.push(rows.map(row => row.activityId)) }),
    error => /quota/.test(error.message) && !/secret/.test(error.message));
  assert.deepEqual(saves, [["X"]]);
});

test("only approved drafts are published, with the reviewer recorded", async () => {
  const drafts = ["X", "Y", "Z", "W"].map(id => ({ ...toDraft(reply, { ...course, id }), draftedBy: "m" }));
  const answers = ["what?", "a", "r", "s", "q"]; const saves = [];
  const result = await reviewDrafts({ drafts, approved: [{ activityId: "OLD" }], courses: base.courses, reviewer: "Reviewer",
    today: "2026-12-25", ask: async () => answers.shift(), log() {}, save: next => saves.push(next) });
  assert.deepEqual(result.approved.map(row => row.activityId), ["OLD", "X"]);
  assert.deepEqual(result.drafts.map(row => row.activityId), ["Z", "W"]);
  assert.equal(saves.length, 2);
  const { reviewStatus, reviewedBy, version, draftedBy, outcome } = result.approved[1];
  assert.deepEqual({ reviewStatus, reviewedBy, version, draftedBy, outcome },
    { reviewStatus: "approved", reviewedBy: "Reviewer", version: "2026-12-25-v1", draftedBy: "m", outcome: undefined });
});
