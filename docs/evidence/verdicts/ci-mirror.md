VERDICT: FIX — the runner-image and full-history fix is correct and verified, but the new test's Dart/Flutter "pinned version" check always passes, so the clause claims more than the test enforces.

Branch under review: feature/b80-ci-mirror-runnable-20261217 @ d36dc110453f (one commit on BASE c3de3d9e88; BASE is an ancestor, `git merge-base --is-ancestor` exit 0).
Scope: 8 files, +310/-8 (Dockerfile, Local gates job checkout, new gate-[65] test, INV-VERIFY-050 text, runbook, permissions hashes, reviewed job digest).

## Findings
1. scripts/ci/runner-image-gate-tools.test.mjs:29-30 — should-fix. For `dart` and `flutter`, `version: () => 'run: bash scripts/ci/setup-flutter.sh'` repeats the step test, so any version the preflight demands is accepted. The preflight compares dart exactly against scripts/mobile-dart-sdk.sh:18 (`DART_VERSION="3.14.0"`), but nothing here ties that to the Dart bundled with the .fvmrc Flutter. INV-VERIFY-050 (new text) says "at the exact version the preflight compares". Evidence: probe calling `provenanceProblems` with the report's dart line rewritten to `9.9.9` → `problems with dart 9.9.9: []`. Fix: either check DART_VERSION against the .fvmrc Flutter's bundled Dart (or setup-flutter.sh's verified output), or narrow the clause wording and list dart as unenforced.
2. .github/workflows/code-quality-gates.yml:33 — note (pre-existing). `runs-on` still falls back to `ubuntu-latest` when `BP_LINUX_RUNNER` is unset. The hosted image has no trivy 0.77.0 or luajit, so on that path the preflight still stops before gate [1]. The new clause covers only the self-hosted image.
3. .github/workflows/code-quality-gates.yml:42 — note. Only the reviewed job digest enforces `fetch-depth: 0` and the no-`--depth` PR-base fetch (scripts/test-verification-workflow-guards.py:244). The new test does not check them. Re-pinning the digest would quietly drop the history requirement. A direct assertion in the gate-[65] test would be stronger.
4. Merge-order note: feature/b80-cloud-hosted-jobs-20261217 and feature/b80-cloud-eslint-scripts-20261217 also edit docs/security/agent-runner-permissions.json (sourceCommit/sha256 lines); hosted-jobs also edits docs/ops/LOCAL_ACTIONS_RUNNER.md. Whichever merges second must regenerate the permissions inventory. Many b80 branches touch scripts/ci-local-gates.sh, so expect textual conflicts near line 2276.
5. Correct, verified: trivy SHA-256s match upstream `trivy_0.77.0_checksums.txt` (amd64 c9504e6f…, arm64 fd74c025…). The amd64 tarball stores `trivy` as `1001/1001` (`tar -tvzf --numeric-owner`), so `--no-same-owner` is justified. The base image digest is Ubuntu 24.04 (registry config label `org.opencontainers.image.version=24.04`), which carries openjdk-21-jre-headless and luajit. Pinned commits 6ce6f5b2da and 68076acae8 are ancestors of origin/dev, so a fetch-depth-0 checkout satisfies the preflight's [73]/[98] checks.
No security regression: the downloaded binaries stay root-owned, the final USER stays 1001:121, and no secrets are involved. No floor, baseline or assertion was lowered and no suppression was added. Floor 6 = 6 real tests. No new clause id or gate number, so nothing collides with other b80 branches or first-school-integration.

## Commands (last lines)
- `node --test scripts/ci/runner-image-gate-tools.test.mjs` → `# pass 6` / `# fail 0` (exit 0)
- `node scripts/check-spec-traceability.mjs` → `PASS` (exit 0, after `pnpm install --frozen-lockfile`)
- `bash -n scripts/ci-local-gates.sh` → exit 0; new floor line 2278-2279 is followed by `[ $? -ne 0 ] && fail=1` (line 2280)
- workflow-node-pin 17/17, privileged-runner-rule 46/46, governance-bootstrap-source 34/34, agent-runner-permissions 20/20, install-playwright-chromium 13/13, workflow-concurrency-policy 13/13, workflow-exit-capture 33/33, test-edge-functions 8/8, check-pr-spec-contract 105/105, code-quality-deno-summary 4/4: all exit 0
- `python3 scripts/test_code_quality_subgates.py` → `OK`; `python3 scripts/security-build-posture.py --workflows` → `PASS: workflow posture (28 workflows; ...)`; `python3 scripts/test-branch-graph-recurrence.py` → exit 0
- `python3 scripts/test-verification-workflow-guards.py` → exit 1 on branch AND on BASE with the identical 4 FAIL lines (gitleaks absent here; session-custody/adr007 env). There was no digest failure, so the re-pinned Local gates digest matches.
- `node --test scripts/local-actions-runner.test.mjs` → `# fail 10` on branch AND BASE (same 10 tests: supervisor timing/docker), so the branch did not cause these failures.

## Mutation proofs (own; restored with cp from saved copies; final run 6/6 pass, `git status` clean)
- M1 workflow `fetch-depth: 0`→`1` → guards: `required-check job local-gates-mirror differs from its exact reviewed semantic allowlist`
- M2 drop `luajit` from the Dockerfile gate-tool loop → test fails: `lua or luajit: the preflight demands it but neither ...`
- M3 add `"zstd|[99] fake"` to the preflight tool list → test fails: `zstd: the preflight demands it ...`
- M4 replace the image's trivy `= "0.77.0"` comparison with `true` → test fails: `trivy 0.77.0: the image build does not compare the exact version ...`
- M5 (finding 1) dart version 9.9.9 in the report → no problem reported (check is vacuous)

## Could not run here
- `docker build` of scripts/ops/runner/Dockerfile: no Docker daemon in this environment. The apt package availability and `docker compose version` inside the image were not executed, only inferred from the base image's OS label and history.
- The real Local gates job on the self-hosted runner, and the full `scripts/ci-local-gates.sh`. Node here is 22.23.5, not the 24.21.0 pin.
