INTEGRATION WAVE 1: head 06dfaaff47, 23 commits from 6 branches on base e5971b02d7, checks FAILED: test-verification-workflow-guards.py (3 sub-tests, environment-only, identical failure on base) and backend npm ci (lock drift, identical on base); every other check passes

DELIVER: feature/b80-integration-wave1-20261218. Picks end at 06dfaaff4785ad73a0b1a09b9b36aee129c3fe29; this report is the commit after them.
BASE: feature/first-school-integration-20261215 @ e5971b02d70af5cf28dccc6af02aeaa27ef604c4 (matched the expected e5971b02d7).
All six branch tips matched the SHAs in the prompt. `git cherry` found no commit already in BASE.
Picked with `cherry-pick -x`, in order:
- hosted-project-guard @ec60851fa9: 1; cloud-row-honesty @dc0ed25016: 5; communication-rows @251de9e2cb: 5
- cloud-preflight-b @eb5efa4b2b: 9; dep-advisories @ebaa6f45e4: 1; cloud-eslint-scripts @9ed9baa2f4: 2

Conflicts: none. Every pick applied cleanly, including the spec, ci-local-gates.sh and pnpm-lock.yaml.
Semantic overlap check: new spec clauses INV-SEC-270, INV-VERIFY-174/175/191 and INV-STRUCT-012 are each defined once; no `### INV-*` heading is duplicated; no gate number was reused for a different purpose. Gate [15c] is new. Every node_test_floor call is followed by its own `[ $? -ne 0 ] && fail=1`.
Renumbered ids/gates: none.
Floors equal real TAP counts: guard-dangerous-bash 275, hosted-project-guard 27, k14-freshness 3, g1-5-stale-examples 4, workspace-dev-audit-gate 6, lint-node-scripts-gate 5, count-tables 1.
openapi.json and operation-catalogue.json: both `--check` commands passed with no regeneration, so the union is already consistent.

Commands (exit, last line):
- [0] CI=true timeout 600 pnpm install --frozen-lockfile --prefer-offline: Done in 56.1s
- [0] bash -n scripts/ci-local-gates.sh: (no output)
- [0] node scripts/check-spec-traceability.mjs: PASS
- [0] node scripts/check-gate-floors.mjs: PASS: all 109 gates parsed and 522 active gate sources scanned (...)
- [0] node --test scripts/script-tests-registered.test.mjs: # duration_ms 64.47
- [1] python3 scripts/test-verification-workflow-guards.py. Its FAIL lines:
  gitleaks-database-uri-rule (no gitleaks binary: ENOENT); workflow-guards-dependency-scope 1/3 (`node:test` missing from builtinModules on Node v22.23.5; repo pins 20); the aggregate "shipped proof step fails" line.
  - The base worktree at e5971b02d7 fails the same lines, plus adr007-release-build.
- [0] python3 .github/scripts/test-workflow-supply-chain.py: PASS (28 workflows, 13 hostile canaries rejected)
- [0] node scripts/check-agent-runner-permissions.mjs: REVIEW ONLY: no runtime, host or release authorization established
- [0] node scripts/generate-operation-catalogue.mjs --check: sha256:026a541a... count=3324 unclassified=67 check
- [0] node scripts/check-openapi-freshness.mjs: PASS: backend/openapi.json exactly matches a fresh deterministic export
- [0] 45 added or changed node test files, each run alone: all pass, 0 failures.
  - unzipper-reachability passed after installing semgrep==1.172.0, the CI pin.
  - k14-reconciliation-freshness passed 3/3 after `git fetch --unshallow`.
- [0] python3 -B .../k14-tools/reconcile.py --check: CHECK OK
- [2] scripts/sprint2_test.py and sprint4_test.py: REFUSED (the intended hosted-project refusal; nothing reached the network)
- [0] backend jest, 19 touched specs (--runTestsByPath): Tests: 392 passed, 392 total
- [0] backend tsc --noEmit: exit 0. It needed --max-old-space-size=12288; at 6656 it ran out of heap (exit 134).
- [1] backend npm ci --workspaces=false: "Missing: chokidar@4.0.3 from lock file". Base fails the same way (npm 10.9.9 here). tsc and jest used the pnpm-installed backend node_modules.
- [0] pnpm --filter @brightpath/portal run typecheck: PASS
- [0] vitest g52-learner-onboard-receipt.test.tsx: Tests 8 passed (8)
- [0] pnpm exec eslint scripts deploy --max-warnings=0: (no output)
- [0] node --check on docs/evidence/b80-push-admission/*.mjs. These were not executed: persistence-probe may need a database.
- God-file caps hold: announcements.controller 150, communication.controller 143, delivery.service 171, push.service 170.

Could not run in the cloud:
- Flutter tests (5 dart test files from cloud-row-honesty: no flutter or dart); gitleaks-dependent tests; Node 20-specific behavior; full ci-local-gates.sh (not required by the brief).

Mutation proofs: none new. No code was written; each source branch's ACCEPT carries its own proofs.

Decisions for CTO:
- Backend package-lock drift on BASE (chokidar@4.0.3) blocks the npm ci the RULES name.
- tsc needs more than 6656 MB of heap on the union.

LESSONS (proposed, not implemented: this branch is a faithful union):
- shallow clone | git fetch --unshallow | the cloud clone is shallow and k14-reconciliation-freshness.test.mjs:61 needs 1033ef052 | have the brief or runner fetch full history before checks | test failed before the unshallow, passed 3/3 after
- tsc out of memory | raised the heap to 12288 | the RULES heap value 6656 is too small for the union | re-measure the heap and update the RULES | exit 134 at 6656, exit 0 at 12288
- missing binaries | installed semgrep==1.172.0 | the guards suite expects semgrep and gitleaks on PATH | add a preflight that names any missing pinned binary | unzipper test failed with ENOENT, then passed
