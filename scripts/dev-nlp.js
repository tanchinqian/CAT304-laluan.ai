const { existsSync } = require("node:fs");
const { spawn } = require("node:child_process");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const python = path.join(root, ".venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
if (!existsSync(python)) {
  console.error("Create .venv and install services/nlp/requirements.txt first. See docs/setup.md.");
  process.exit(1);
}
let child;
let stopping = false;
let restarts = 0;
let restartTimer;
const maxRestarts = 3;
function start() {
  const started = Date.now();
  child = spawn(python, ["-m", "uvicorn", "main:app", "--app-dir", "services/nlp", "--host", "127.0.0.1", "--port", "8000"], { cwd: root, stdio: "inherit" });
  child.on("error", () => {
    console.error("NLP could not start. Check the Python environment.");
    stopping = true;
    process.exitCode = 1;
  });
  child.on("exit", (code, signal) => {
    if (stopping) return;
    // A sustained healthy run resets the consecutive-crash budget.
    if (Date.now() - started >= 60000) restarts = 0;
    if (restarts >= maxRestarts) {
      console.error("NLP stopped repeatedly. Check the logs, Python dependencies and port 8000, then restart npm run dev.");
      process.exitCode = code || 1;
      return;
    }
    restarts++;
    console.error(`NLP stopped (${signal || `exit ${code}`}). Restarting in 2 seconds (${restarts}/${maxRestarts}).`);
    restartTimer = setTimeout(start, 2000);
  });
}
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => {
  stopping = true;
  clearTimeout(restartTimer);
  child?.kill(signal);
});
start();
