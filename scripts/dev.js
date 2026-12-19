const { spawn } = require("node:child_process");
const net = require("node:net");
const path = require("node:path");
const { setTimeout: delay } = require("node:timers/promises");
const { startNlp, stopNlp } = require("./dev-nlp");
const root = path.resolve(__dirname, "..");
require("dotenv").config({ path: path.join(root, ".env"), quiet: true });

const processes = [];
const shutdown = new AbortController();
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  shutdown.abort();
  for (const { child, terminate } of processes) terminate(child);
  process.exitCode = code;
}

function supervise(name, child, terminate = child => child.kill()) {
  processes.push({ child, terminate });
  child.on("exit", (code, signal) => {
    if (!stopping) console.error(name + " stopped (" + (signal || "exit " + code) + "). Shutting down development services.");
    stop(code ?? 1);
  });
  child.on("error", error => {
    console.error(name + " could not start: " + error.message);
    stop(1);
  });
}

async function readNlpHealth(address) {
  try {
    const response = await fetch(address + "/health", {
      signal: AbortSignal.any([shutdown.signal, AbortSignal.timeout(1500)]),
      redirect: "error",
    });
    if (!response.ok) return null;
    const health = await response.json();
    return health.status === "ok" && health.phraseMatcher === "spacy" &&
      health.pipelineVersion === 2 && typeof health.embeddingAvailable === "boolean" ? health : null;
  } catch {
    return null;
  }
}

function portOccupied(host, port) {
  return new Promise(resolve => {
    const socket = net.connect({ host, port: Number(port) });
    const finish = occupied => {
      socket.destroy();
      resolve(occupied);
    };
    socket.setTimeout(1500);
    socket.once("connect", () => finish(true));
    socket.once("timeout", () => finish(true));
    socket.once("error", error => finish(error.code !== "ECONNREFUSED"));
  });
}

async function start() {
  const port = process.env.NLP_PORT;
  if (port && (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535)) {
    throw new Error("NLP_PORT must be between 1 and 65535.");
  }
  const url = new URL(port ? "http://127.0.0.1:" + port : process.env.NLP_API_URL || "http://127.0.0.1:8000");
  const address = url.href.replace(/\/$/, "");
  let health = await readNlpHealth(address);
  if (stopping) return;
  if (health) {
    console.log("Using the running NLP service at " + address + ".");
  } else if (url.protocol === "http:" && ["127.0.0.1", "localhost"].includes(url.hostname) && url.pathname === "/") {
    const localPort = url.port || "80";
    const occupied = await portOccupied("127.0.0.1", localPort);
    if (stopping) return;
    if (occupied) throw new Error("NLP port " + localPort + " is occupied by a service that did not pass the NLP health check. Check NLP_PORT or NLP_API_URL.");
    console.log("Starting NLP at " + address + " and waiting for it to be ready.");
    supervise("NLP", startNlp(localPort), stopNlp);
    const deadline = Date.now() + 180_000;
    while (!stopping && Date.now() < deadline) {
      health = await readNlpHealth(address);
      if (health || stopping) break;
      await delay(300, undefined, { signal: shutdown.signal });
    }
    if (stopping) return;
    if (!health) throw new Error("NLP did not become ready within 3 minutes. Check the Python and model startup logs.");
    console.log("NLP is ready.");
  } else {
    throw new Error("NLP is unavailable at " + address + ". Start that service or configure a local NLP address.");
  }
  if (!health.embeddingAvailable) console.warn("NLP is ready in phrase-only mode. Semantic embeddings are unavailable.");

  const options = { cwd: root, stdio: "inherit" };
  supervise("API", spawn(process.execPath, ["services/api/src/server.js"], {
    ...options, env: { ...process.env, NLP_API_URL: address },
  }));
  supervise("Web server", spawn(process.execPath, [
    "node_modules/vite/bin/vite.js", "--config", "apps/web/vite.config.ts", "apps/web",
    ...(process.env.WEB_PORT ? ["--port", process.env.WEB_PORT] : []),
  ], options));
}

process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());
start().catch(error => {
  if (stopping) return;
  console.error(error.message);
  stop(1);
});
