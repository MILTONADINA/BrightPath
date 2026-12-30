# Reviewed repository root layout

This reviews all 88 tracked top-level entries at `2e45658698`. The index, not
untracked local files or ignored build output, defines the repository root.

For every entry, `git grep --threads=2 -I -l -F` searched tracked workflows,
scripts, manifests, Dockerfiles, configuration, source and documentation.
Environment/credential contents were excluded. Counts and candidate filenames
are retained in
[repo-layout-reference-search.json](repo-layout-reference-search.json).
Automatic tool discovery is a reader even without a literal reference. A
same-name nested path, package name or language keyword is not a root-file
reader.

KEEP rows below are the executable allowlist for
`scripts/check-repo-root-layout.mjs` (INV-VERIFY-158). MOVE/REMOVE rows document
departures, not allowed names. A new tracked entry requires a reviewed KEEP row
naming its reader. Both files and directories count; staged additions count.

## Reviewed root entries

| Root entry                        | What it is / reader evidence                                                                               | Verdict | Destination                                          |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------- | ---------------------------------------------------- |
| `.agent`                          | Agent workflow discovery: `.agent/workflows/GUIDE.md`.                                                     | KEEP    | —                                                    |
| `.agents`                         | Agent skill discovery; `docs/audit/ASTRA_INSTRUCTION_MIGRATION.md`.                                        | KEEP    | —                                                    |
| `.backend_routes.txt`             | Obsolete route scan; sole hit is an archived finding, not an executable reader.                            | REMOVE  | —                                                    |
| `.claude`                         | Claude Code agents/hooks/skills; CI hook proofs.                                                           | KEEP    | —                                                    |
| `.codex`                          | Codex agents/hooks; `.codex/hooks.json`.                                                                   | KEEP    | —                                                    |
| `.commitlintrc.js`                | Commitlint root configuration discovery.                                                                   | KEEP    | —                                                    |
| `.cursor`                         | Cursor rules/worktree discovery and governance inventory.                                                  | KEEP    | —                                                    |
| `.cursorrules`                    | Cursor legacy root-rule discovery; `scripts/candidate-input-inventory.mjs` and `docs/dev/SETUP.md`.        | KEEP    | —                                                    |
| `.deno-test-baseline`             | Edge-test count ratchet: CI and `scripts/test-edge-functions.sh`.                                          | KEEP    | —                                                    |
| `.deno-version`                   | Pinned Deno selection: `scripts/test-edge-functions.sh`.                                                   | KEEP    | —                                                    |
| `.dockerignore`                   | Docker build-context exclusion, including environment files.                                               | KEEP    | —                                                    |
| `.editorconfig`                   | EditorConfig-aware editor discovery.                                                                       | KEEP    | —                                                    |
| `.env`                            | Public configuration names; root operator scripts load it, package builds use surface directories.         | REMOVE  | Existing `.env.example`; ignored local copy retained |
| `.env.example`                    | Existing developer template for root-script configuration.                                                 | KEEP    | —                                                    |
| `.env.payment.example`            | Payment template: `docs/DEVELOPER_HANDOVER.md`.                                                            | KEEP    | —                                                    |
| `.env.vercel.example`             | Hosting template; `scripts/check-public-secret-prefix.mjs`.                                                | KEEP    | —                                                    |
| `.gitattributes`                  | Git attribute discovery.                                                                                   | KEEP    | —                                                    |
| `.github`                         | GitHub Actions, CODEOWNERS, PR and governance configuration.                                               | KEEP    | —                                                    |
| `.gitignore`                      | Git ignore discovery.                                                                                      | KEEP    | —                                                    |
| `.gitleaks.toml`                  | Gitleaks configuration; `.github/workflows/gitleaks.yml`.                                                  | KEEP    | —                                                    |
| `.gitleaksignore`                 | Gitleaks fingerprints; `scripts/check-governance-bootstrap-source.mjs`.                                    | KEEP    | —                                                    |
| `.husky`                          | Git hooks: `package.json` prepare sets `core.hooksPath`.                                                   | KEEP    | —                                                    |
| `.lighthouserc.json`              | Lighthouse: `.github/workflows/performance.yml`, `scripts/lighthouse-ci.test.mjs`.                         | KEEP    | —                                                    |
| `.loki`                           | Unreferenced local orchestration/session state, not application source.                                    | REMOVE  | —                                                    |
| `.mcp.json`                       | MCP client root discovery; credential-bearing contents not inspected.                                      | KEEP    | —                                                    |
| `.npmrc`                          | npm/pnpm configuration; portal Docker build copies it.                                                     | KEEP    | —                                                    |
| `.nvmrc`                          | nvm Node selection; `docs/dev/TROUBLESHOOTING.md`.                                                         | KEEP    | —                                                    |
| `.prettierignore`                 | Prettier ignore discovery.                                                                                 | KEEP    | —                                                    |
| `.prettierrc.json`                | Prettier root configuration discovery.                                                                     | KEEP    | —                                                    |
| `.semgrep-baseline`               | `scripts/semgrep-invariants-ratchet.sh` finding ratchet.                                                   | KEEP    | —                                                    |
| `.semgrep-registry-baseline`      | Security workflow and `scripts/tests/semgrep-gates-regression.sh`.                                         | KEEP    | —                                                    |
| `.semgrep`                        | Explicit local Semgrep configuration; historical gap-closure prompt. Not canonical CI rules.               | KEEP    | —                                                    |
| `.sentryclirc`                    | Sentry CLI root configuration discovery; contents not inspected.                                           | KEEP    | —                                                    |
| `.vercelignore`                   | Hosting CLI root upload-exclusion discovery.                                                               | KEEP    | —                                                    |
| `.vscode`                         | VS Code recommended-extension discovery: `extensions.json`.                                                | KEEP    | —                                                    |
| `.wf-round2.js`                   | Unreferenced one-off worker orchestration.                                                                 | REMOVE  | —                                                    |
| `AGENTS.md`                       | Cross-agent contributor instruction discovery.                                                             | KEEP    | —                                                    |
| `BLUEPRINT.md`                    | Blueprint reconciliation and requirement gates cite its root path.                                         | KEEP    | —                                                    |
| `BrightPath-Launch-Budget.pdf`    | Private business planning; no tracked reference.                                                           | REMOVE  | —                                                    |
| `CHANGELOG.md`                    | Release readers; `docs/ops/RELEASE_PROCESS.md`.                                                            | KEEP    | —                                                    |
| `CLAUDE.md`                       | Claude Code root instruction discovery.                                                                    | KEEP    | —                                                    |
| `CODEX.md`                        | Legacy audit-session handoff; no incoming reference.                                                       | MOVE    | docs/history/CODEX.md                                |
| `CODE_OF_CONDUCT.md`              | Contributor/community entry point.                                                                         | KEEP    | —                                                    |
| `CONTRIBUTING.md`                 | Contributor entry point; `scripts/check-pr-spec-contract.mjs`.                                             | KEEP    | —                                                    |
| `DOCKER_GUIDE.md`                 | Historical local Docker session notes; no incoming reference.                                              | MOVE    | docs/history/DOCKER_GUIDE.md                         |
| `Dockerfile`                      | IaC gate `EXPECTED_TARGETS` and root compose build reader; retained with build finding below.              | KEEP    | —                                                    |
| `GAP_CLOSURE.md`                  | Historical audit prompt; no incoming reference.                                                            | MOVE    | docs/history/GAP_CLOSURE.md                          |
| `LICENSE`                         | Legal/license readers and `README.md`.                                                                     | KEEP    | —                                                    |
| `LOOP_ENGINE.md`                  | Superseded engine; `scripts/masterpiece/test_loop_learning.py` reads its tombstone.                        | MOVE    | docs/history/LOOP_ENGINE.md                          |
| `PR-NOTES.md`                     | Four backend comment readers updated; immutable migration citation recorded below.                         | MOVE    | docs/history/PR-NOTES.md                             |
| `README.md`                       | Repository landing page for people.                                                                        | KEEP    | —                                                    |
| `RULES.md`                        | Root instruction contract read by `.claude/agents` and `.codex/agents`.                                    | KEEP    | —                                                    |
| `SECURITY.md`                     | GitHub security-policy discovery and README link.                                                          | KEEP    | —                                                    |
| `SUPPORT.md`                      | Community support entry point; `docs/dev/TROUBLESHOOTING.md`.                                              | KEEP    | —                                                    |
| `SYSTEM_EXPLORATION_AND_FIXES.md` | Historical exploration log; no incoming reference.                                                         | MOVE    | docs/history/SYSTEM_EXPLORATION_AND_FIXES.md         |
| `_test.txt`                       | Unreferenced hello-world scratch.                                                                          | REMOVE  | —                                                    |
| `apps`                            | Workspace manifest, web/native builds and CI.                                                              | KEEP    | —                                                    |
| `audit_scan.txt`                  | Unreferenced scan output.                                                                                  | REMOVE  | —                                                    |
| `backend`                         | Workspace manifest, Nest build and CI.                                                                     | KEEP    | —                                                    |
| `bruno`                           | Bruno desktop/CLI collection discovery: `bruno/bruno.json`.                                                | KEEP    | —                                                    |
| `cspell.json`                     | CSpell configuration discovery.                                                                            | KEEP    | —                                                    |
| `dash-admin.jpeg`                 | Unreferenced screenshot.                                                                                   | REMOVE  | —                                                    |
| `dash-wide.jpeg`                  | Unreferenced screenshot.                                                                                   | REMOVE  | —                                                    |
| `deno.lock`                       | Locked Edge dependencies: `scripts/test-edge-functions.sh`.                                                | KEEP    | —                                                    |
| `deploy`                          | Self-host operators and `docs/ops/SELFHOST_RUNBOOK.md`; selfhost stack untouched.                          | KEEP    | —                                                    |
| `docker-compose.production.yml`   | IaC gate, `scripts/sec-ops-hardening.test.mjs`, staging release-root proof.                                | KEEP    | —                                                    |
| `docker-compose.yml`              | IaC gate and security hardening proof; root Dockerfile build consumer.                                     | KEEP    | —                                                    |
| `docs`                            | Specs, runbooks, historical evidence, people and traceability gate.                                        | KEEP    | —                                                    |
| `eslint.config.mjs`               | ESLint flat config for the repository's Node scripts under scripts/ and deploy/ (gate [15c], INV-STRUCT-012). | KEEP    | —                                                    |
| `features`                        | Feature requirements and specification traceability gates.                                                 | KEEP    | —                                                    |
| `infra`                           | Unreferenced duplicate promtail config; compose mounts `monitoring/`, not this folder.                     | REMOVE  | —                                                    |
| `k6`                              | `k6/README.md` documents direct scenario commands; `docs/STACK_GAPS.md`.                                   | KEEP    | —                                                    |
| `load-tests`                      | Own manifest/README commands; `scripts/check-override-runtime-compat.mjs`.                                 | KEEP    | —                                                    |
| `monitoring`                      | Root compose mounts; IaC gate and hardening proof pin its compose.                                         | KEEP    | —                                                    |
| `netlify.toml`                    | Only deprecated prose and upload exclusion cite it; no approved root hosting reader.                       | REMOVE  | —                                                    |
| `next-env.d.ts`                   | Misplaced generated shim; Next config references resolve within `apps/marketing`, not root.                | REMOVE  | —                                                    |
| `null`                            | Empty redirection artifact; identifier hits are language literals, not file readers.                       | REMOVE  | —                                                    |
| `openapitools.json`               | Flutter CI workflow and `scripts/test-flutter-workflow-guards.sh`.                                         | KEEP    | —                                                    |
| `package.json`                    | Workspace scripts and dependency overrides.                                                                | KEEP    | —                                                    |
| `packages`                        | Workspace manifest and TypeScript/Dart contract consumers.                                                 | KEEP    | —                                                    |
| `pnpm-lock.yaml`                  | Frozen pnpm installs in workflows and Docker builds.                                                       | KEEP    | —                                                    |
| `pnpm-workspace.yaml`             | pnpm workspace discovery and override-consistency gates.                                                   | KEEP    | —                                                    |
| `scripts`                         | CI, local gates and developer tooling.                                                                     | KEEP    | —                                                    |
| `security`                        | Supply-chain exception register read by security workflow and `scripts/check-supply-chain-exceptions.mjs`. | KEEP    | —                                                    |
| `sharp`                           | Version-output scratch; references resolve to the package, not this root file.                             | REMOVE  | —                                                    |
| `stryker.conf.js`                 | Stryker mutation-tool configuration and mutation-score verification.                                       | KEEP    | —                                                    |
| `supabase`                        | Migration/Edge verification, database history and CLI discovery.                          | KEEP    | —                                          |
| `tools`                           | Local runner artefacts; holds only `.gitignore` (added by de33b580d5); CTO-reviewed 2026-12-21. | KEEP    | —                                                                                              |
| `tests`                           | `docs/load-testing-guide.md` executes the real `tests/load` scenarios.                                     | KEEP    | —                                                    |
| `vercel.json`                     | Root hosting build/rewrite/header configuration.                                                           | KEEP    | —                                                    |

## Infrastructure reader decisions

The root Dockerfile and compose files remain because the IaC gate pins their
exact paths (`scripts/check-container-iac-scan.mjs:67`), and the hardening proof
reads the production compose. Removing them would narrow a gate population,
which this task forbids. Their root build is exercised separately; the observed
result is a pre-existing finding, not repaired here. The command
`docker build --progress=plain -t brightpath-repo-hygiene-proof .` exited 1 at
`Dockerfile:10` (`RUN npm ci`), emitting:

    #11 ERROR: process "/bin/sh -c npm ci" did not complete successfully: exit code: 1

This is not evidence that the root image is usable. The gate and compose readers
above are why the files remain, not an assertion of deployability.

The approved self-host entry point is
[deploy/selfhost/README.md](../../deploy/selfhost/README.md) and
[SELFHOST_RUNBOOK.md](../ops/SELFHOST_RUNBOOK.md), not the historical
quick-start. The root compose mounts `monitoring/promtail-local-config.yaml`; no
reference uses `infra/promtail-config.yml`. Manual load-test tooling is retained
because its actual scenario files have documented command readers. No load test
is run against a live service for this cleanup.

## Public environment configuration (names only)

All 17 root assignments are public configuration. A Supabase anonymous/public
browser key is not a privileged service-role credential. No credential key was
found in the root file. Values are never included in inventory evidence/logs.

| Key name                   | Classification       |
| -------------------------- | -------------------- |
| `VITE_SUPABASE_URL`        | Public configuration |
| `VITE_SUPABASE_ANON_KEY`   | Public configuration |
| `VITE_SUPABASE_PROJECT_ID` | Public configuration |
| `VITE_ENV`                 | Public configuration |
| `VITE_SANDBOX`             | Public configuration |
| `VITE_APP_VERSION`         | Public configuration |
| `VITE_ENABLE_PWA`          | Public configuration |
| `VITE_ENABLE_OFFLINE_MODE` | Public configuration |
| `VITE_ENABLE_ANALYTICS`    | Public configuration |
| `VITE_ENABLE_AXE_AUTO`     | Public configuration |
| `VITE_SENTRY_ENVIRONMENT`  | Public configuration |
| `VITE_SENTRY_DSN`          | Public configuration |
| `VITE_API_BASE_URL`        | Public configuration |
| `VITE_API_URL`             | Public configuration |
| `BACKEND_URL`              | Public configuration |
| `FRONTEND_URL`             | Public configuration |
| `PORT`                     | Public configuration |

The existing root `.env.example` already contains the public names read by root
operator scripts; no values are copied from `.env` and no unused telemetry names
are added. The ignored local `.env` remains available to those scripts.
`apps/portal/vite.config.ts:58` loads from the portal cwd, fixed by
`scripts/portal-production-build.mjs`. Next builds run from `apps/marketing`;
Nest builds run from `backend`. These package builds do not load root `.env`.
Root operator scripts (`scripts/check_indices.mjs`,
`scripts/check_policies.mjs`, `scripts/cleanup_test_data.mjs`,
`scripts/inspect_rpc.mjs`, `scripts/list_tables.mjs`) explicitly load root
`.env`; the template and ignored copy preserve that interface. Those five
scripts read `DATABASE_URL`, which is not among the tracked root assignments.
`scripts/fix_onboarding.mjs`, `scripts/debug-admin.ts`,
`scripts/fix-school-admin.ts` and `scripts/check_db_config.cjs` read
`VITE_SUPABASE_URL`; that name already has a placeholder in the root template.
Operational scripts are not run because some address live data. Package builds
are verified in an isolated worktree of the resulting commit, where root `.env`
is absent.

## Historical citations and private artifacts

The business PDF and both screenshots are removed from the current tree only.
Their blobs remain in Git history; an owner must decide whether separate
history/privacy remediation is required. This task never rewrites history.

Source-bound historical evidence is not rewritten to pretend its original paths
were different. `docs/audit/_round31_findings.json` names the former route scan
as historical evidence, not an executable reader. The immutable migration
`supabase/migrations/20261110124331_inventory_maintenance_school_scope.sql:12`
retains its original PR-notes citation in a comment; the preserved runbook is
now [docs/history/PR-NOTES.md](../history/PR-NOTES.md). Existing migrations are
not edited. Executable readers and current links for moves are updated; these
two historical citations and the inventory necessarily retain the old names.

## Scope and recovery

Owner outcome: reduce root clutter without product changes and reject future
unreviewed tracked root entries. Acceptance: complete inventory, preserved
readers, positive/negative/mutation proofs, existing gate registration and
package-build proofs. No business API, schema, generated client, release state,
live service or self-host stack changes. Recovery is a reviewed revert.
