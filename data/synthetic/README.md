# Synthetic course options

The ten SYN-* courses are project-authored demo examples, not USM offerings.
Their outcomes, three demo credits, suggested years and prerequisite links are
fictional demonstration assumptions approved by the requester. No verified
institutional offerings or accepted skill assignments are supplied.

## Show alongside real courses

Restart the API, refresh the app, and choose your normal programme. In Academic
Profile or Recommendations, enable **Include synthetic demo courses**. The same
preference controls both pages and starts off on each page reload.

Names and badges identify each example. Official handbook programme requirements
and the source catalogue file are unchanged: synthetic options are appended only
to the runtime catalogue. The existing NLP processes their learning outcomes;
rerun Analysis after updating the catalogue to refresh cached matches.

Turning the preference off hides new demo options. It does not delete saved
selections, grades, completions or plans. Saved completed examples remain visible
for review, and their learning evidence may still affect the demo analysis. A
notice identifies saved synthetic learning. Explicitly remove/revise it through
the normal saved-learning controls if you want to remove that evidence.

Passed and planned synthetic credits are displayed separately. They are excluded
from official programme credits, category totals and official load calculations.
The examples do not confer academic credit or establish registration eligibility.

## Optional standalone demo catalogue

For a fully separate demo programme, run from the root with CATALOGUE_PATH unset:

```sh
node scripts/build-synthetic-catalogue.cjs
```

This generates ignored `tmp/synthetic-demo/catalogue.json` with programme
`SYN-DEMO-COMPUTING` and a distinct edition. Use a separate development session and
browser origin; don't switch a real student's workspace to a different edition.
To launch a disposable local demo, use two terminals:

```sh
CATALOGUE_PATH="$PWD/tmp/synthetic-demo/catalogue.json" DATABASE_URL= AUTH_REQUIRED=false API_PORT=4015 WEB_ORIGIN=http://localhost:5185 npm run dev:api
```

```sh
VITE_API_URL=http://localhost:4015 npm run dev --workspace @laluan/web -- --port 5185 --strictPort
```

Open http://localhost:5185 and select **Synthetic Computing — demo only**. Enable
synthetic options if the display toggle is shown. The existing NLP must be running;
use `npm run dev:nlp` if needed. The builder makes no cloud/model calls and never
modifies `.env` or student records. Stop demo commands with Ctrl+C.
