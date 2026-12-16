const { spawn } = require("node:child_process");
const path = require("node:path");
const { startNlp, stopNlp } = require("./dev-nlp");
const root = path.resolve(__dirname, "..");
require("dotenv").config({ path: path.join(root, ".env"), quiet: true });

const processes = [];
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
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

async function start() {
  const port = process.env.NLP_PORT;
  if (port && (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535)) {
    throw new Error("NLP_PORT must be between 1 and 65535.");
  }
  const url = new URL(port ? "http://127.0.0.1:" + port : process.env.NLP_API_URL || "http://127.0.0.1:8000");
  const address = url.href.replace(/\/$/, "");
  let available = false;
  try {
    const response = await fetch(address + "/health", { signal: AbortSignal.timeout(2000) });
    if (response.ok) {
      const health = await response.json();
      available = health.status === "ok" && health.phraseMatcher === "spacy";
    }
  } catch {
    // An idle local port is expected on first startup.
  }
  if (stopping) return;
  if (available) {
    console.log("Using the running NLP service at " + address + ".");
  } else if (url.protocol === "http:" && ["127.0.0.1", "localhost"].includes(url.hostname) && url.pathname === "/") {
    supervise("NLP", startNlp(url.port || "80"), stopNlp);
  } else {
    throw new Error("NLP is unavailable at " + address + ". Start that service or configure a local NLP address.");
  }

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
  console.error(error.message);
  stop(1);
});
