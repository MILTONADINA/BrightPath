VERDICT: FIX — the closed macOS route and its gate are sound and inert until `BP_MACOS_RUNNER` is set, but the activation runbook omits a host prerequisite (Node) and understates the native-runner threat from dependency-update PRs.

Branch `feature/b80-cloud-hosted-jobs-20261217` @ 6a87a28495c1, BASE 3cb2ce2e9d (ancestor: yes). Two commits, 11 files, +199/-35.
Verifier: independent cloud worker, 2026-12-18. No product, test, gate or spec file was changed.

## What the branch does (verified from the diff, not the commit messages)
- `scripts/privileged-runner-rule.mjs:186-207`: moves `ci-comprehensive#test`, `flutter-ci#analyze-and-test`,
  `performance#lighthouse` from `HOSTED_EXEMPTIONS` to a new closed `MACOS_ROUTED_JOBS` list on
  `${{ fromJSON(vars.BP_MACOS_RUNNER || '"ubuntu-latest"') }}`. `localRunnerRoutingProblems` rejects: an unlisted job on
  that expression, a listed job on any other runs-on, a listed job that is privileged / not pull_request / missing, and
  (with `complete`) a listed job whose file is gone. Privileged jobs on the expression are also still refused by
  `privilegedRunnerProblems` (not literal ubuntu-latest/macos-latest).
- The three workflows use the expression; with the variable unset each resolves to `ubuntu-latest`, i.e. the BASE
  placement. No secrets, permissions, job names or required contexts changed. `TZ: UTC` added to vitest step and flutter job.
- INV-VERIFY-050 text extended (no new clause id). Floors 42 -> 52 for privileged-runner-rule.test.mjs in both
  `scripts/ci-local-gates.sh:2271` and `.github/workflows/workflow-guard-tests.yml:191`.

## Findings
1. should-fix — `docs/ops/LOCAL_ACTIONS_RUNNER.md:240-245`: host prerequisites omit Node.js. `flutter-ci.yml:60-66` runs
   `bash scripts/mobile-dart-sdk.sh --check` (`npx --yes @openapitools/openapi-generator-cli`) and `node --test` with no
   `setup-node` step, so it uses whatever Node the Mac has; `ci-comprehensive.yml` and `performance.yml` run
   `pnpm/action-setup` before `setup-node`, which this same doc (line 45) records crashing on an old host Node. The Linux
   image pins Node 24.21.0 and a hook enforces it; nothing equivalent is required or checked for the Mac. Evidence:
   `grep -niE 'node' <macOS section>` -> no match.
2. should-fix — `docs/ops/LOCAL_ACTIONS_RUNNER.md:250-256`: the native-runner precondition is a read test of `~/.ssh`,
   `~/.config/gh`, `.env`. It does not name the actual threat: every same-repo PR, including `dependabot/*` PRs for the npm,
   pub and actions ecosystems (`.github/dependabot.yml`), runs `pnpm install` (pnpm 9 runs dependency lifecycle scripts;
   `.npmrc`/`pnpm-workspace.yaml` set no `ignore-scripts`/`onlyBuiltDependencies`), `flutter pub get` and `npx --yes`
   natively on the owner's Mac with no ephemeral container. The runbook should require a dedicated non-admin macOS
   account (no login keychain secrets, no other checkouts) and a reviewed `agent-runner-permissions.json` entry BEFORE the
   variable is set, not only "needs an independently reviewed entry". Not a blocker today: route is inert while unset.
3. note — merge friction: `docs/security/agent-runner-permissions.json` (`sourceCommit`, LOCAL_ACTIONS_RUNNER.md hash) is
   also changed by `feature/b80-ci-mirror-runnable-20261217` and `feature/b80-cloud-eslint-scripts-20261217`; the
   latter also edits `scripts/check-governance-bootstrap-source.test.mjs`. Whoever integrates must re-run
   `node scripts/ci/refresh-runner-permission-hashes.mjs --write` after the merge, then `agent-runner-permissions.test.mjs`.
4. note — operational: 16 vitest shards (NODE_OPTIONS 12 GB heap, 60 min timeout each) on one Mac runner serialize;
   doc acknowledges memory contention but not the wall-clock/queue effect on required checks.
5. note (pre-existing, not this branch) — `.github/workflows/workflow-guard-tests.yml:190` floors
   `check-governance-bootstrap-source.test.mjs` at 29 while the real count is 34 (ci-local-gates uses 34). Same on BASE.

No blocker found. No tenant/backend code touched. No suppression, lowered floor or deleted assertion: the one re-targeted
assertion (`check-governance-bootstrap-source.test.mjs:345-354`) now proves both the HOSTED_EXEMPTIONS and the
MACOS_ROUTED_JOBS deleted-file errors.

## Commands (branch tip unless noted)
- `node --test scripts/privileged-runner-rule.test.mjs` -> `# pass 52 # fail 0` (BASE: 46; floor 52 = real count)
- `node --test scripts/check-governance-bootstrap-source.test.mjs` -> `# pass 34 # fail 0`
- agent-runner-permissions 20/20, workflow-concurrency-policy 13/13, ci/install-playwright-chromium 16/16,
  flutter-size-gate-floor 6/6, g62-flutter-workflow 1/1, lighthouse-ci 13/13, check-pr-spec-contract 105/105,
  feature-80-fr-012-container-iac-scan 20/20, script-tests-registered 12/12, workflow-node-pin 17/17 — all `# fail 0`
- `node --test scripts/local-actions-runner.test.mjs` -> `# pass 22 # fail 10`; the identical 10 tests (5,6,7,8,10,13,14,
  15,29,30: supervisor/docker timeouts) fail on BASE too -> environmental, not this branch.
- `node scripts/check-governance-bootstrap-source.mjs` -> `PASS: governance bootstrap source, unfiltered job, and required context`
- `bash -n scripts/ci-local-gates.sh` -> exit 0; every `node_test_floor` call followed by its own `[ $? -ne 0 ] && fail=1` (awk scan: none missing)
- `node scripts/check-spec-traceability.mjs` -> `PASS` (exit 0, after `pnpm install --frozen-lockfile`)
- Suppression grep over `+` lines of the diff (eslint-disable, ts-ignore, as any, .skip/.only, `|| true`, continue-on-error) -> none

## Own mutation proofs (each restored by copying the saved file back; sha256 prefix 31972fb8c5d5 before == after)
- M1 unlisted-job check disabled -> privileged-runner-rule tests `# fail 2`; restored -> 52/52
- M2 `privileged` dropped from MACOS_ROUTED_JOBS stale condition -> `# fail 1`
- M3 stale-entry loop short-circuited -> `# fail 3`
- M4 `macRouted` removed from the routing skip -> `# fail 1`
- M5 `flutter-ci.yml:39` set to the BP_LINUX_RUNNER expression -> `check-governance-bootstrap-source.mjs` exit 1
  `FAIL: ...flutter-ci.yml#analyze-and-test is listed in MACOS_ROUTED_JOBS but is not on ${{ fromJSON(vars.BP_MACOS_RUNNER ...`; restored -> PASS

## Clause-id / gate-number collisions
None: the branch adds no clause id and no gate step (edits INV-VERIFY-050 text and an existing floor). File overlaps
with other b80 branches: finding 3; `scripts/ci-local-gates.sh` is edited by most b80 branches but not on line 2271.

## Could not run here
- No macOS runner: none of the three jobs was executed on macOS arm64 (aapt2, Chrome, vitest memory are unproven).
- No GitHub Actions run of the changed workflows; actionlint not run. Backend typecheck/OpenAPI not applicable (no backend change).
