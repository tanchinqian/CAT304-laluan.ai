# Optional synthetic course demo

The ten SYN-* courses are project-authored examples approved by Elson on
10 December 2026. They are not USM offerings. Names, outcomes, three demo credits,
years and prerequisite links are fictional demonstration assumptions. No weekly
sessions or accepted skill mappings are supplied; the existing NLP processes the
outcomes. They belong only to `SYN-DEMO-COMPUTING`, named **Synthetic Computing —
demo only**, and cannot be selected in real USM programmes.

The builder clones the loaded default catalogue, including its 47 handbook courses,
15 active external resources and existing programme metadata. It adds the demo
programme and ten labelled courses without editing the source catalogue. Its
output has a distinct catalogue edition and is ignored by Git. Do not point a
real student session at a different edition: the existing catalogue-reconciliation
flow archives prior work and requests profile review.

## Build and run on this Mac

From the repository root, with CATALOGUE_PATH unset:

```sh
node scripts/build-synthetic-catalogue.cjs
```

Use a separate demo API and browser origin so existing development sessions stay
separate. These shell overrides leave your private `.env` unchanged and force
local development identity and file storage (no Firebase login or PostgreSQL):

```sh
CATALOGUE_PATH="$PWD/tmp/synthetic-demo/catalogue.json" DATABASE_URL= AUTH_REQUIRED=false API_PORT=4015 WEB_ORIGIN=http://localhost:5185 npm run dev:api
```

In a second terminal:

```sh
VITE_API_URL=http://localhost:4015 npm run dev --workspace @laluan/web -- --port 5185 --strictPort
```

Open http://localhost:5185 in a fresh browser session. Keep the main app on its
normal ports. Select the synthetic programme, choose Year 2–4, and use the stated
demo completion years. The Year 2 web course is the starting selection; later
courses exercise API integration, accessibility, pipelines, deployment and recovery.
The demo credits are not graduation credits or a complete study plan.

Skill analysis still needs NLP on port 8000. Reuse an already running NLP service;
otherwise run `npm run dev:nlp` in another terminal and wait for readiness. Use
only synthetic student inputs in this demo. The API inherits your usual Gemini
configuration; cloud generation is optional and is not called by the builder or
the demo checks. There is no automatic model request at catalogue creation.

Stop the two demo commands with Ctrl+C. The default app does not acquire these
courses. Rebuild the ignored demo JSON after updating its base catalogue or source
definitions, then restart the demo API. Do not change `.env` to enable the demo.

## Verification scope

Automated checks use temporary catalogue files and synthetic records. They cover
unique IDs, unchanged original records, programme membership, year restrictions,
empty manual skill assignments, prerequisite order, recommendations and reversible
completion. NLP matches show textual similarity, not educational validation.
