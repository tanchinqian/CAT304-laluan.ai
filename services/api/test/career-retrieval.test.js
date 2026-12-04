const { test } = require("node:test");
const assert = require("node:assert/strict");

// Load the real expanded Malaysian IT catalogue (not the small test fixture).
delete process.env.CATALOGUE_PATH;
process.env.AUTH_REQUIRED = "false";
process.env.DATABASE_URL = "";

const D = require("../src/domain");
const CR = require("../src/career-retrieval");
const { refresh } = require("../src/application");

test("catalogue has 31 unique canonical skills, 30 Malaysian IT careers, and zero alias overlaps", () => {
    const { skills, careers } = D.catalog;
    assert.equal(skills.length, 31);
    assert.equal(careers.length, 30);

    // Verify core Step 1 roles & skills exist.
    for (const id of [
        "software",
        "systems-developer",
        "data",
        "web-developer",
        "qa-tester",
        "cybersecurity",
    ]) {
        assert.ok(careers.some((c) => c.id === id), `Missing career: ${id}`);
    }
    for (const id of [
        "data-visualisation",
        "statistics",
        "web-development",
        "networking",
        "cybersecurity",
        "database-management",
    ]) {
        assert.ok(skills.some((s) => s.id === id), `Missing skill: ${id}`);
    }

    // Zero duplicate skill IDs or career IDs.
    assert.equal(new Set(skills.map((s) => s.id)).size, skills.length);
    assert.equal(new Set(careers.map((c) => c.id)).size, careers.length);

    // Zero duplicate skills inside any single career.
    for (const c of careers) {
        assert.equal(
            new Set(c.skills).size,
            c.skills.length,
            `Duplicate skill inside career ${c.id}`,
        );
    }

    // Zero overlapping IDs, names, or aliases across different skills.
    const ownerByTerm = new Map();
    for (const sk of skills) {
        for (const term of [sk.id, sk.name, ...(sk.aliases || [])]) {
            const key = CR.normalizeTerm(term);
            if (ownerByTerm.has(key)) {
                assert.equal(
                    ownerByTerm.get(key),
                    sk.id,
                    `Term "${term}" overlaps between ${ownerByTerm.get(key)} and ${sk.id}`,
                );
            }
            ownerByTerm.set(key, sk.id);
        }
    }
});

test("findCatalogueCareer matches existing Malaysian roles and skips unknown custom titles", () => {
    assert.equal(CR.findCatalogueCareer("Data Analyst", D.catalog.careers)?.id, "data");
    assert.equal(CR.findCatalogueCareer("cybersecurity", D.catalog.careers)?.id, "cybersecurity");
    assert.equal(
        CR.findCatalogueCareer("Full-stack developer", D.catalog.careers)?.id,
        "fullstack-developer",
    );
    assert.equal(CR.findCatalogueCareer("Blockchain Developer", D.catalog.careers), null);
});

test("sanitizeCareerProfile filters soft skills/noise, aligns catalogue IDs, and deduplicates", () => {
    const cleaned = CR.sanitizeCareerProfile(
        {
            canonicalTitle: "Blockchain Developer",
            malaysianContextNote: "Emerging Web3 and FinTech engineering role in Malaysia.",
            skills: [
                { name: "Structured Query Language", aliases: ["MySQL"] },
                { name: "PostgreSQL", aliases: ["SQL queries"] }, // overlaps with sql -> must deduplicate
                { name: "Database design", aliases: ["ERD"] }, // maps to database-management
                { name: "Strong communication skills", aliases: ["Teamwork"] }, // soft skill -> dropped
                { name: "Must be able to collaborate across business units.", aliases: [] }, // sentence -> dropped
                { name: "Smart Contracts", aliases: ["Solidity", "EVM", "Good leadership"] }, // new technical skill
            ],
        },
        D.catalog.skills,
        "Blockchain Developer",
    );

    const ids = cleaned.skills.map((s) => s.id);
    assert.deepEqual(ids, ["sql", "database-management", "custom-smart-contracts"]);
    assert.deepEqual(cleaned.matchedSkillIds, ["sql", "database-management"]);

    const smartContracts = cleaned.skills.find((s) => s.id === "custom-smart-contracts");
    assert.equal(smartContracts.matchedCatalogue, false);
    assert.deepEqual(smartContracts.aliases, ["Solidity", "EVM"]);
});

test("retrieveCustomCareer enforces strict Gemini schema, retries on bad output, and handles missing keys", async (t) => {
    const oldKey = process.env.GEMINI_API_KEY;
    const oldModel = process.env.GEMINI_MODEL;
    t.after(() => {
        if (oldKey === undefined) delete process.env.GEMINI_API_KEY;
        else process.env.GEMINI_API_KEY = oldKey;
        if (oldModel === undefined) delete process.env.GEMINI_MODEL;
        else process.env.GEMINI_MODEL = oldModel;
    });

    // 1. Missing API key returns a clean error without calling fetch.
    delete process.env.GEMINI_API_KEY;
    const missing = await CR.retrieveCustomCareer("Blockchain Developer", D.catalog.skills);
    assert.equal(missing.ok, false);
    assert.equal(missing.reason, "missing_api_key");

    // 2. Invalid title rejected before calling Gemini.
    process.env.GEMINI_API_KEY = "test-fixture-key";
    process.env.GEMINI_MODEL = "gemini-3.5-flash-lite";
    const invalid = await CR.retrieveCustomCareer("   ", D.catalog.skills);
    assert.equal(invalid.ok, false);
    assert.equal(invalid.reason, "invalid_title");

    // 3. First attempt returns only soft skills -> retries once -> second attempt succeeds.
    let attempts = 0;
    let capturedUrl = "";
    let capturedBody = null;
    t.mock.method(global, "fetch", async (url, options) => {
        attempts++;
        capturedUrl = String(url);
        capturedBody = JSON.parse(options.body);
        const payload =
            attempts === 1
                ? {
                    canonicalTitle: "Robotics Engineer",
                    malaysianContextNote: "Automation role.",
                    skills: [{ name: "Teamwork", aliases: ["Leadership"] }],
                }
                : {
                    canonicalTitle: "Robotics Software Engineer",
                    malaysianContextNote: "Industrial automation and E&E role in Penang/Malaysia.",
                    skills: [
                        { name: "C++", aliases: ["Software development"] },
                        { name: "ROS2", aliases: ["Robot Operating System"] },
                    ],
                };
        return Response.json({
            candidates: [{ content: { parts: [{ text: JSON.stringify(payload) }] } }],
        });
    });

    const result = await CR.retrieveCustomCareer("Robotics Engineer", D.catalog.skills);
    assert.equal(attempts, 2);
    assert.match(capturedUrl, /gemini-3\.5-flash-lite:generateContent/);
    assert.equal(capturedBody.generationConfig.temperature, 0.1);
    assert.equal(capturedBody.generationConfig.responseMimeType, "application/json");
    assert.deepEqual(
        capturedBody.generationConfig.responseJsonSchema,
        CR.CAREER_PROFILE_SCHEMA,
    );
    assert.equal(result.ok, true);
    assert.deepEqual(
        result.profile.skills.map((s) => s.id),
        ["programming", "custom-ros2"],
    );
    assert.deepEqual(result.profile.matchedSkillIds, ["programming"]);
});

test("refresh sends retrieved custom career skills to NLP /match while preserving accepted-mapping rules", async (t) => {
    const s = D.initial();
    s.profile = {
        programme: "US6481002",
        year: "2",
        careerId: "",
        careerTitle: "Blockchain Developer",
        courses: ["CCA101"],
    };
    s.retrievedCareer = {
        source: "gemini-fallback",
        requestedTitle: "Blockchain Developer",
        canonicalTitle: "Blockchain Developer",
        malaysianContextNote: "Emerging FinTech role.",
        skills: [
            { id: "programming", name: "Software programming", aliases: ["C++"], matchedCatalogue: true },
            { id: "custom-smart-contracts", name: "Smart Contracts", aliases: ["Solidity"], matchedCatalogue: false },
        ],
        matchedSkillIds: ["programming"],
    };

    let nlpPayload = null;
    t.mock.method(global, "fetch", async (_url, options) => {
        nlpPayload = JSON.parse(options.body);
        return {
            ok: true,
            json: async () => ({ matches: [], embeddingAvailable: false }),
        };
    });

    await refresh(s, "Custom career analysis");
    assert.equal(s.analysis, null);
    assert.deepEqual(nlpPayload.skills, ["Software programming", "Smart Contracts"]);
    assert.deepEqual(nlpPayload.aliases["Smart Contracts"], ["Solidity"]);
    assert.match(s.candidates.note, /Gemini custom career profile/);
});