# Local-first learning plans

Dynamic career retrieval/extraction is deferred at the user's request. Existing sourced careers and the spaCy/Sentence Transformer pipeline are unchanged.

## Run on this Mac

The API runs on the host. Ollama runs in a separate Docker container, with a persistent `ollama_models` volume and a loopback-only port. Port 11435 is used because an existing service occupies 11434.

```sh
docker compose --profile ai up -d ollama
docker compose exec ollama ollama --version
docker compose exec ollama ollama pull qwen3:4b
docker compose exec ollama ollama list
```

If the pull command cannot connect immediately after container creation, wait for the server to start and repeat it. Model preparation is a setup step; web requests never download models.

Set these in the ignored root `.env`, then restart `npm run dev`:

```dotenv
LOCAL_FIRST_PLANNING_ENABLED=true
LLM_PROVIDER=auto
OLLAMA_URL=http://127.0.0.1:11435
OLLAMA_MODEL=qwen3:4b
OLLAMA_THINK=false
GEMINI_FALLBACK_ENABLED=true
```

Keep existing Gemini credentials backend-only. The switch is off in `.env.example` for a controlled rollout. Disable `LOCAL_FIRST_PLANNING_ENABLED` for Gemini-only operation. With the switch enabled, `LLM_PROVIDER=ollama` disables cloud fallback; `LLM_PROVIDER=gemini` explicitly chooses Gemini. `GEMINI_FALLBACK_ENABLED=false` also disables automatic fallback.

The legacy request mode `local` remains the deterministic preview. New clients use `auto`; legacy `gemini` requests still explicitly use Gemini.

## Runtime and resources

Compose pins the downloaded Ollama image by SHA-256 digest. The checked runtime is 0.40.19. The initial Mac has 16 GiB RAM and approximately 8 GiB allocated to Docker; Ollama's container limit is 6 GiB. qwen3:4b is the initial benchmark model, not a guarantee of acceptable latency on all machines.

Verified model digest: `359d7dd4bcdab3d86b87d73ac27966f4dbb9f5efdfcc75d34a8764a09474fae7`. Record the model digest from `/api/tags` after any new pull. The tag may change upstream; production should retain the tested model volume and verify its digest before upgrading. Do not commit model weights. No 8B model is selected or downloaded.

Docker on this Mac uses CPU inference; benchmark it before making it the team default. Native Ollama remains an optional alternative through `OLLAMA_URL=http://127.0.0.1:11434` if the user elects to use the existing native service. A containerized API on the same network uses `http://ollama:11434` instead of the host address.

## Generation policy

Both adapters receive the same minimised catalogue-only planning prompt. No student name, email or identity is sent. Local inference receives an explicit JSON schema, low temperature, bounded output/context and `stream:false`.

Auto mode attempts local generation once, then Gemini when local inference fails or returns invalid output. Gemini has at most two attempts; authentication/configuration errors are not retried. Both outputs pass the existing domain plan validator before acceptance. The total inference deadline defaults to 100 seconds, with a 60-second local timeout.

Local concurrency defaults to one active request and four queued requests. Queue expiry is bounded by the overall deadline. Repeated local failures trigger a cooldown; the first request after cooldown attempts local recovery. The API health endpoint caches model-presence checks for 15 seconds and never generates text to check health. Model presence is distinct from a successful inference smoke test.

No-gap and no-eligible-activity outcomes bypass generation. Invalid input and revision errors bypass fallback. Database writes occur after inference, with a revision recheck inside the existing atomic store update. If inputs changed during inference, the stale draft is discarded. Persistence failure cannot trigger Gemini fallback. Failed generation retains the old valid plan and reports awaiting refresh.

Saved plans include provider/model, fallback category, elapsed inference time, generation time and an input fingerprint. These contain no raw prompts or responses. Existing workspace JSONB/file storage carries the optional metadata; no destructive migration is required.

## Validation

Run `npm test` and `npm run build:web`. Tests cover local success with no Gemini request, invalid/truncated output, model unavailability, connection failures, bounded fallback, authentication failures, previous-plan preservation and stale generation rejection. A fixture browser workflow verifies selection, persistence, validated generation and reload.

Real provider smoke tests must use synthetic planning data. Test local inference with fallback disabled first, then deliberately point local inference at an unavailable endpoint and verify genuine Gemini fallback. State real versus simulated tests separately.

## Team and deployment

Each teammate can run their own container/model, or configure an explicitly approved private shared Ollama host. Keep inference private; do not expose an unauthenticated Ollama port to the Internet. A shared host must remain awake and connected. Docker restart policies cannot run on a powered-off machine.

Git pushes share configuration/code, not model weights, private `.env` values, or a running service. Named volumes survive ordinary container replacement; deleting `ollama_models` requires another model download. For independent hosting, run Ollama on an always-on private server reachable by the backend. Keep NLP, API and inference as separate processes.

## Deferred scope

Career source retrieval, profile extraction/review, versioned occupational repositories and dynamic-career resolution are not enabled. A custom title alone still cannot establish an occupational skill denominator. Generative fallback never replaces an unavailable NLP matching service.

## Verified on 4 December 2026

- Pinned Docker Ollama 0.40.19 started successfully on 127.0.0.1:11435.
- Downloaded qwen3:4b; model ID prefix 359d7dd4bcda.
- Real local planning returned 3 activities passing the domain validator in 22.7 seconds, with no Gemini fallback.
- With local inference deliberately unreachable, genuine Gemini fallback returned 5 validated activities in 8.4 seconds using the existing configured model.
- Tests used synthetic fixture activities, not private student inputs. Different valid provider outputs do not imply equivalent educational quality. This is a smoke test, not a latency/accuracy benchmark suite.
- A browser workflow passed with simulated provider responses and real local persistence. Career extraction and occupational evidence retrieval remain deferred.

Run `node scripts/check-local-ai.cjs` for the synthetic local-provider and genuine configured-Gemini fallback smoke tests. This script uses port 11435 and makes a cloud request only when Gemini credentials/model exist. It writes no student records. Run the ordinary test suite with `LOCAL_FIRST_PLANNING_ENABLED=false npm test` to keep fixtures independent of an installed inference service.

## Native performance check (4 December 2026)

The local ignored `.env` now selects native Ollama at `http://127.0.0.1:11434` with `qwen2.5:3b` and thinking disabled. Provider/fallback policy is unchanged. Restart the API after this configuration change.

`node scripts/benchmark-local-ai.cjs qwen2.5:3b` runs three sequential synthetic fixture plans through the real provider and domain validator, with cloud fallback disabled and no student-state writes. Results: 8,067 ms first request, then 4,288 ms and 5,632 ms; all passed validation. Native `/api/ps` reported size_vram equal to model size (2,411,567,513 bytes), indicating full GPU residency. Model digest: `357c53fb659c5076de1d65ccb0b397446227b71a42be9d1603d46168015c9e4b`.

The prior Docker Qwen3 smoke test took 22.7 seconds, but model, output length and runtime differ, so this does not isolate the effect of GPU acceleration. Generated activity counts were 4, 4 and 5. These checks establish structural validity, not educational quality. Qwen3 and Llama 3.2 native downloads were stopped because of slow/inconsistent transfer; those models were not benchmarked.

For this Mac, set `SENTENCE_TRANSFORMER_DEVICE=cpu` in the root `.env` before `npm run dev:nlp`. Native MPS embedding inference crashed with an Apple command-buffer assertion during matching; CPU avoids that backend. This setting affects NLP embeddings only, not Ollama.

## Teammate quick start: native Ollama

1. Install Ollama from https://ollama.com/download for your operating system and launch it. If no server is running, use `ollama serve` in a separate terminal. Prefer native Ollama on Mac for GPU acceleration.
2. Pull the tested lightweight model on each teammate's computer:

   ```sh
   ollama pull qwen2.5:3b
   ollama list
   ```

3. Add or update these settings in your own ignored root `.env` (preserve your existing database and Firebase configuration):

   ```dotenv
   LOCAL_FIRST_PLANNING_ENABLED=true
   LLM_PROVIDER=auto
   OLLAMA_URL=http://127.0.0.1:11434
   OLLAMA_MODEL=qwen2.5:3b
   OLLAMA_THINK=false
   GEMINI_FALLBACK_ENABLED=true
   SENTENCE_TRANSFORMER_DEVICE=cpu
   ```

   Gemini fallback requires your own backend Gemini configuration. Set `GEMINI_FALLBACK_ENABLED=false` for local-only operation. CPU embedding selection is a stable option for NLP on this Mac; it does not disable Ollama GPU inference.

4. Complete the dependencies and Python `.venv` setup in `docs/setup.md`. Start Docker Desktop and `docker compose up -d db`, then `npm run dev`. In another project-root terminal run `npm run dev:nlp`. Both Ollama (learning-plan generation) and NLP (skill analysis) must be running for their respective features.
5. Check `http://127.0.0.1:8000/health` for `embeddingAvailable:true` and `http://127.0.0.1:4000/api/health` for NLP/local-provider readiness. Run `node scripts/benchmark-local-ai.cjs qwen2.5:3b` to verify three synthetic plans locally without cloud requests or student writes. Run `ollama ps` after inference to inspect GPU use.

Git shares code and setup instructions, not your `.env`, model downloads or running services. Each teammate downloads the model separately. Native Ollama uses port 11434; the optional Docker setup above uses 11435. Do not point a teammate's `localhost` URL at your laptop: it always refers to their own computer.
