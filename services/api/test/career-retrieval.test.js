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

test("verified retrieval requires evidence and reuses a durable shared profile", async t => {
    const fs = require("node:fs/promises"), path = require("node:path");
    const { createCareerProfileCache } = require("../src/career-profile-cache");
    const { sourceFetch } = require("./fixtures/career-source.cjs");
    const root = path.resolve(__dirname, "../../../tmp");
    await fs.mkdir(root,{recursive:true});
    const dir = await fs.mkdtemp(path.join(root,"career-test-"));
    t.after(async () => { assert.ok(dir.startsWith(root+path.sep)); await fs.rm(dir,{recursive:true,force:true}); });
    const oldKey=process.env.GEMINI_API_KEY, oldModel=process.env.GEMINI_MODEL;
    t.after(()=>{ if(oldKey===undefined)delete process.env.GEMINI_API_KEY;else process.env.GEMINI_API_KEY=oldKey;
      if(oldModel===undefined)delete process.env.GEMINI_MODEL;else process.env.GEMINI_MODEL=oldModel; });
    const cache=createCareerProfileCache(null,dir);
    delete process.env.GEMINI_API_KEY;
    assert.equal((await CR.retrieveCustomCareer("Fixture Programmer",D.catalog.skills,{cache})).reason,"missing_api_key");
    process.env.GEMINI_API_KEY="fixture-not-a-real-key"; process.env.GEMINI_MODEL="fixture-model";
    const bad=sourceFetch({badQuote:true});
    const failed=await CR.retrieveCustomCareer("Fixture Programmer",D.catalog.skills,{cache,fetchFn:bad.fetchFn});
    assert.equal(failed.ok,false); assert.equal(failed.reason,"validation_failed"); assert.equal(bad.calls.model,2);
    const good=sourceFetch();
    const result=await CR.retrieveCustomCareer("Fixture Programmer",D.catalog.skills,{cache,fetchFn:good.fetchFn});
    assert.equal(result.ok,true); assert.equal(result.profile.verificationStatus,"source-checked");
    assert.equal(result.profile.reviewStatus,"pending"); assert.equal(result.profile.skills[0].id,"python");
    assert.equal(result.profile.sources[0].occupationCode,"2512-01");
    assert.equal(result.profile.configuration.sourcePolicyHash, require("../src/career-source-index").sourcePolicyHash);
    assert.equal(good.calls.modelBodies[0].generationConfig.responseJsonSchema.type,"object");
    const again=await CR.retrieveCustomCareer(" FIXTURE   PROGRAMMER ",D.catalog.skills,{
      cache:createCareerProfileCache(null,dir), fetchFn:()=>{throw Error("Cache must avoid every network call");},
    });
    assert.equal(again.cached,true); assert.deepEqual(again.profile,result.profile); assert.equal(good.calls.model,1);
    delete process.env.GEMINI_API_KEY;
    assert.equal((await CR.retrieveCustomCareer("Fixture Programmer",D.catalog.skills,{cache,fetchFn:()=>{throw Error("Offline cache read");}})).ok,true);
    process.env.GEMINI_API_KEY="fixture-not-a-real-key";
    const changed=sourceFetch();
    await CR.retrieveCustomCareer("Fixture Programmer",D.catalog.skills.map(x=>({...x,name:x.name+" revised"})),{cache,fetchFn:changed.fetchFn});
    assert.equal(changed.calls.model,1,"taxonomy changes must invalidate the request key");
});

test("refresh sends only source-checked and approved custom skills to NLP /match", async (t) => {
    const s = D.initial();
    s.profile = {
        programme: "US6481002",
        year: "2",
        careerId: "",
        careerTitle: "Blockchain Developer",
        courses: ["CCA101"],
    };
    s.retrievedCareer = {
        source: "emasco",
        verificationStatus: "source-checked",
        reviewStatus: "approved",
        version: "fixture-version",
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
    t.mock.method(require("../src/career-profile-cache").getCareerProfileCache(), "readVersion", async () => structuredClone(s.retrievedCareer));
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
    assert.match(s.candidates.note, /human-approved/);
    s.retrievedCareer.reviewStatus = "pending";
    nlpPayload = null;
    await refresh(s, "Pending profile");
    assert.equal(nlpPayload, null);
    assert.equal(s.candidates, null);
});
