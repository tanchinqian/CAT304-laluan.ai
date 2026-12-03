const { existsSync } = require("node:fs");
const { spawn } = require("node:child_process");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const python = path.join(root, ".venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
if (!existsSync(python)) {
  console.error("Create .venv and install services/nlp/requirements.txt first. See docs/setup.md.");
  process.exit(1);
}
const child = spawn(python, ["-m", "uvicorn", "main:app", "--app-dir", "services/nlp", "--host", "127.0.0.1", "--port", process.env.NLP_PORT || "8000"], { cwd: root, stdio: "inherit" });
child.on("error", () => { console.error("NLP could not start. Check the Python environment."); process.exitCode = 1; });
child.on("exit", code => { process.exitCode = code ?? 1; });
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
