# Dependency security review

Reviewed **5 December 2026** against the repository lockfile and this machine's installed NLP environment. This is a known-advisory check, not a penetration test or a guarantee of vulnerability-free software. No exploit traffic was sent to the app.

## Findings and remediation

| Component | Finding | Action |
| --- | --- | --- |
| `websocket-driver` 0.8.0 | npm reported one high-severity vulnerable package with five advisory entries. Transitive chain: Firebase Admin → database-compat → database → faye-websocket → websocket-driver. Maintainer advisories describe denial-of-service/crash issues fixed through 0.8.3. | Updated only this compatible lockfile entry to **0.8.3**. No new dependency or override. Repeat npm audit: **0 known vulnerabilities**. |
| Python environment's `pip` 25.2 | pip-audit returned 12 advisory records for this one package, including duplicate aliases. These are installer issues, not 12 distinct application-package vulnerabilities. | Upgraded the project's virtual-environment pip to **26.3**. Repeat audit: **77 installed packages checked, no known vulnerabilities, no skipped packages**. `pip check` passed. NLP package versions were not broadly upgraded. |
| Node.js 22.12.0 | Below the application's dependency minimum. Official Node 24 releases include later security fixes. | Target **24.23.0 LTS**, recorded in `.node-version`. Official MSI SHA-256 matched Node's published checksums and Authenticode signature was valid for OpenJS Foundation. Machine installation outcome and test results are recorded in PROGRESS.md. |

The npm package is present through Firebase Admin, but the app uses Firebase Authentication and does not expose a websocket-driver server. Installation alone does not prove an exploitable route in this app. Patch the dependency anyway; do not claim a proven remote exploit from the audit.

## Official sources

- [websocket-driver maintainer advisories](https://github.com/faye/websocket-driver-node/security/advisories), including [server crash, fixed in 0.8.3](https://github.com/faye/websocket-driver-node/security/advisories/GHSA-mxfr-rg9v-vp3c) and [draft-frame buffering, fixed in 0.8.3](https://github.com/faye/websocket-driver-node/security/advisories/GHSA-x2cx-5r9c-953q).
- [pip release notes](https://pip.pypa.io/en/stable/news/), including archive/path handling and CVE-2026-13346 fixes in 26.2; 26.3 incorporates prior releases.
- [Node 24.23.0 release](https://nodejs.org/en/blog/release/v24.23.0), [preceding security release 24.22.3](https://nodejs.org/en/blog/release/v24.22.3), and [official checksums](https://nodejs.org/dist/v24.23.0/SHASUMS256.txt).
- [Node's announced December 9 security release](https://nodejs.org/en/blog/vulnerability/december-2026-security-releases): fixes are scheduled for December 9, 2026, with highest severity HIGH. As of this review those fixes are not yet released. Upgrade/re-audit after release and before January 1 delivery. Do not describe today's audit as resolving undisclosed upcoming Node issues.

## Repeat before integration and delivery

```powershell
npm.cmd ci
npm.cmd audit
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip check
```

Run application tests/build after changes. `npm ci` installs exactly the reviewed lockfile; it does not automatically patch future advisories. The Python requirements use version ranges rather than a lock, so a fresh installation may resolve a different set of versions. Record its resolved inventory and re-audit rather than assuming this machine's result applies.

For this review, pip-audit was installed in an isolated ignored `tmp/security-audit-env` to avoid adding audit tooling to production requirements. To repeat on Windows from this same checkout:

```powershell
python -m venv tmp/security-audit-env
.\tmp\security-audit-env\Scripts\python.exe -m pip install pip-audit
.\tmp\security-audit-env\Scripts\python.exe -m pip_audit --path .venv/Lib/site-packages
```

Do not use automatic major-version fixes without reviewing compatibility. Keep Firebase server credentials, Gemini keys, model weights and saved student records out of Git. This audit did not scan the PostgreSQL container's OS packages, the operating system, browser or model weights. It did not verify live Firebase configuration, Gemini quota or local LLM model/runtime security.
