const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs/promises");
const { randomUUID, createHash } = require("node:crypto");
process.env.CATALOGUE_PATH = path.join(__dirname, "fixtures/catalogue.json");
process.env.AUTH_REQUIRED = "false";
process.env.DATABASE_URL = "";
process.env.GEMINI_API_KEY = "";
const D = require("../src/domain");

test("profile titles resolve canonical careers and clear stale assessment IDs for custom titles", () => {
  const p = {
    programme: "Computing",
    year: "2",
    careerId: "software",
    careerTitle: "  Backend Developer  ",
    courses: ["DEMO101"],
  };
  assert.equal(D.validateProfile(p).careerTitle, "Backend Developer");
  assert.equal(D.validateProfile(p).careerId, "");
  const s = D.initial();
  s.profile = D.validateProfile(p);
  assert.equal(D.coverage(s), null);
  s.profile = D.validateProfile({ ...p, careerTitle: " SOFTWARE   DEVELOPER " });
  assert.equal(s.profile.careerId, "software");
  assert.equal(s.profile.careerTitle, "Software developer");
  assert.equal(D.coverage(s).score, 25);
  assert.equal(D.validateProfile({ ...p, careerId: "data", careerTitle: "software_developer" }).careerId, "software");
  assert.equal(D.validateProfile({ ...p, careerTitle: "" }).careerId, "");
  const { careerTitle, ...idOnly } = p;
  assert.equal(D.validateProfile(idOnly).careerId, "software");
  s.profile = D.validateProfile({ ...p, careerId: "" });
  assert.equal(s.profile.careerTitle, "Backend Developer");
  assert.equal(D.coverage(s), null);
  assert.throws(
    () => D.validateProfile({ ...p, careerTitle: "x".repeat(121) }),
    /120/,
  );
  assert.throws(
    () => D.validateProfile({ ...p, careerTitle: "\uFB03".repeat(50) }),
    /120/,
  );
  assert.throws(
    () => D.validateProfile({ ...p, careerTitle: { title: "Backend" } }),
    /120/,
  );
  assert.throws(
    () => D.validateProfile({ ...p, careerId: "unverified" }),
    /career/,
  );
  assert.deepEqual(D.validateGoal({ target: 3, weekStart: "2026-11-23" }), {
    target: 3,
    weekStart: "2026-11-23",
  });
  for (const goal of [
    { target: 0, weekStart: "2026-11-23" },
    { target: 1.5, weekStart: "2026-11-23" },
    { target: 21, weekStart: "2026-11-23" },
    { target: 2, weekStart: "2026-11-24" },
    { target: 2, weekStart: "2026-02-30" },
  ]) {
    assert.throws(() => D.validateGoal(goal));
  }
});

test("custom goals persist; weekly targets do not change coverage; dated completion remains reversible", async () => {
  const { app } = require("../src/application");
  const store = require("../src/store");
  const originalFetch = global.fetch;
  const session = randomUUID(),
    uid = "dev:" + session;
  let server;
  try {
    await store.init();
    server = await new Promise((resolve) => {
      const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
    });
    const base = `http://127.0.0.1:${server.address().port}`;
    global.fetch = (url, options) =>
      String(url).endsWith("/match")
        ? Promise.resolve({
            ok: true,
            json: async () => ({ matches: [], embeddingAvailable: false }),
          })
        : originalFetch(url, options);
    let state = await originalFetch(base + "/api/workspace", {
      headers: { "x-dev-session": session },
    }).then((r) => r.json());
    async function change(route, method, body, expected = 200) {
      const response = await originalFetch(base + route, {
        method,
        headers: {
          "Content-Type": "application/json",
          "x-dev-session": session,
        },
        body: JSON.stringify({ ...body, revision: state.revision }),
      });
      assert.equal(response.status, expected);
      const data = await response.json();
      if (response.ok) state = data;
      return data;
    }
    await change("/api/profile", "PUT", {
      profile: {
        programme: "Computing",
        year: "2",
        careerId: "",
        careerTitle: "Backend Developer",
        courses: ["DEMO101"],
      },
    });
    assert.equal(state.analysis, null);
    assert.equal(state.profile.careerTitle, "Backend Developer");
    assert.match(state.analysisStatus, /target career/);
    await change("/api/profile", "PUT", {
      profile: { ...state.profile, careerId: "", careerTitle: " SOFTWARE   DEVELOPER " },
    });
    assert.equal(state.profile.careerId, "software");
    assert.equal(state.profile.careerTitle, "Software developer");
    assert.equal(state.analysis, null);
    assert.equal(state.snapshots.length, 0);
    await change("/api/analyze", "POST", {});
    assert.equal(state.analysis.score, 25);
    const snapshotCount = state.snapshots.length;
    await change("/api/goal", "PUT", {
      goal: { target: 3, weekStart: "2026-11-23" },
    });
    assert.equal(state.analysis.score, 25);
    assert.equal(state.snapshots.length, snapshotCount);
    assert.ok(!Number.isNaN(Date.parse(state.updatedAt)));
    await change(
      "/api/goal",
      "PUT",
      { goal: { target: -1, weekStart: "2026-11-23" } },
      400,
    );
    await change("/api/activities", "PUT", { ids: ["EXT-SQL"] });
    await change("/api/activity", "PATCH", {
      id: "EXT-SQL",
      status: "Completed",
    });
    assert.equal(state.analysis.score, 75);
    const completedAt = state.activityCompletedAt["EXT-SQL"];
    assert.ok(!Number.isNaN(Date.parse(completedAt)));
    await change("/api/activity", "PATCH", {
      id: "EXT-SQL",
      status: "Completed",
    });
    assert.equal(state.activityCompletedAt["EXT-SQL"], completedAt);
    await change("/api/activity", "PATCH", {
      id: "EXT-SQL",
      status: "In Progress",
    });
    assert.equal(state.activityCompletedAt["EXT-SQL"], undefined);
    assert.equal(state.analysis.score, 25);
    await change("/api/activity", "PATCH", {
      id: "EXT-SQL",
      status: "Completed",
    });
    await change("/api/activities", "PUT", { ids: [] });
    assert.deepEqual(state.activityCompletedAt, {});
    const saved = await originalFetch(base + "/api/workspace", {
      headers: { "x-dev-session": session },
    }).then((r) => r.json());
    assert.equal(saved.profile.careerTitle, "Software developer");
    assert.deepEqual(saved.weeklyGoal, { target: 3, weekStart: "2026-11-23" });
    const other = await originalFetch(base + "/api/workspace", {
      headers: { "x-dev-session": randomUUID() },
    }).then((r) => r.json());
    assert.equal(other.weeklyGoal, undefined);
  } finally {
    global.fetch = originalFetch;
    if (server) await new Promise((resolve) => server.close(resolve));
    await fs.rm(
      path.resolve(
        __dirname,
        "../../../.local-data",
        createHash("sha256").update(uid).digest("hex") + ".json",
      ),
      { force: true },
    );
  }
});
