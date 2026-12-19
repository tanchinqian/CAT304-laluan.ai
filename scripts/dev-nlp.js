const { existsSync } = require("node:fs");
const { spawn } = require("node:child_process");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const python = path.join(root, ".venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
function startNlp(port = process.env.NLP_PORT || "8000") {
  if (!existsSync(python)) {
    throw new Error("Create .venv and install services/nlp/requirements.txt first. See docs/setup.md.");
  }
  return spawn(python, ["-m", "uvicorn", "main:app", "--app-dir", "services/nlp", "--host", "127.0.0.1", "--port", port], {
    cwd: root, stdio: "inherit",
  });
}
function stopNlp(child, signal = "SIGTERM") {
  if (!child.pid || child.exitCode !== null || child.signalCode !== null) return;
  if (process.platform === "win32") {
    // The venv redirector can launch a second Python process.
    const stop = spawn("taskkill.exe", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    stop.on("error", () => child.kill(signal));
  } else {
    child.kill(signal);
  }
}
if (require.main === module) {
  try {
    const child = startNlp();
    child.on("error", () => {
      console.error("NLP could not start. Check the Python environment.");
      process.exitCode = 1;
    });
    child.on("exit", code => { process.exitCode ??= code ?? 1; });
    for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => {
      process.exitCode = 0;
      stopNlp(child, signal);
    });
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
module.exports = { startNlp, stopNlp };
