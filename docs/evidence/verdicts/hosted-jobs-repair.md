VERDICT: ACCEPT. Both should-fix findings of the hosted-jobs verdict are repaired: the runbook now names host Node 24.21.0 and the dependency-PR threat with three preconditions, and tests pin both. Notes 4 and 5 are also addressed, with a new cross-gate floor-equality check.

Branch under review: feature/b80-cloud7-repair-hosted-jobs-20261218 @ 3e177fcd80dc. BASE 3cb2ce2e9d is an ancestor (`git merge-base --is-ancestor` exit 0).
Range: 24c61719c and 6a87a2849, reviewed in docs/evidence/verdicts/hosted-jobs.md on origin/feature/b80-cloud3-verdict-hosted-jobs-20261217, plus the repair 3e177fcd8 (8 files, +159/-24).
Verifier: independent cloud worker, 2026-12-18. I changed no product, test, gate or spec file.

## Old findings against this branch
1. Old 1 (should-fix, host Node omitted). REPAIRED. `docs/ops/LOCAL_ACTIONS_RUNNER.md:240-252` requires Node.js 24.21.0 first on the runner-service PATH, with a `node --version` → `v24.21.0` check, and says why (flutter-ci has no setup-node; pnpm/action-setup runs before setup-node). `scripts/privileged-runner-rule.test.mjs:610-626` takes the pin from the routed workflows' own `node-version` lines (asserts exactly one) and requires the runbook to name it and each routed job.
2. Old 2 (should-fix, threat understated). REPAIRED. The runbook (lines 262-285) names `dependabot/*` PRs for the npm, pub and GitHub Actions ecosystems, pnpm lifecycle scripts, `flutter pub get` and `npx --yes`. It requires (1) a dedicated non-admin account with no keychain secrets, keys, CLI credentials or other checkouts, (2) an independently reviewed macOS entry in agent-runner-permissions.json naming the account, work dir and jobs, with a reviewer who is not the operator, and (3) a recorded read test plus canaries. It ends "Without all three the route stays unset", placed before the `gh variable set` line. Test lines 628-642 pin these phrases and that order.
3. Old 3 (note, merge friction). The permissions hashes are refreshed at this tip: `agent-runner-permissions.test.mjs` 20/20. Whoever merges second, ci-mirror or this branch, must still re-run `refresh-runner-permission-hashes.mjs --write`.
4. Old 4 (note, queue). ADDRESSED: the runbook states that one runner serialises the 16 shards and the other jobs, and that required checks wait for the queue to drain.
5. Old 5 (note, floor 29 vs 34). REPAIRED, and the class is now checked. workflow-guard-tests.yml and run-governance-bootstrap-proof.mjs now carry 34. `scripts/script-tests-registered.test.mjs:299-348` fails when one file has different floors across a workflow `run_proof`, a ci-local-gates.sh `node_test_floor` and the PROOFS list. INV-VERIFY-062 is extended (same id, no new clause).

## New findings (all notes; none blocks)
1. note, CTO decision: `scripts/script-tests-registered.test.mjs:336-340` records FLOOR_MISMATCH_DEBT, a shrink-only list of 3 with a length assert. gate-integrity.yml:81,84,88 floors scan-edge-unchecked-writes at 14 (real 26), portal-typecheck-baseline at 18 (real 28) and shrink-only-ratchet at 13 (real 16). Those steps are hash-pinned in `scripts/check-governance-bootstrap-source.mjs:119-124` (INV-SEC-084), so raising them means a governance-pin change. The disclosure is accurate.
2. note: the class check sees only the `run_proof`, `node_test_floor` and PROOFS forms. `.github/workflows/pr-spec-contract.yml:121` still floors check-pr-spec-contract at `-lt 99` (real 105), while PROOFS now says 105. My mutation M2 sets PROOFS to 99 and the check stays green (`# pass 15`), because no second compared registry holds that file. The clause wording ("a workflow `run_proof`, ...") is accurate, but the inline-awk form is outside the class.
3. note: the ecosystem check in privileged-runner-rule.test.mjs:631-633 uses substring `includes`, so `npm` matches "pnpm" and `pub` matches "flutter pub get". Removing the whole ecosystem sentence is still caught (M4, via "GitHub Actions"). Dropping only "npm, pub" would not be caught.
4. note: a floor held by only one registry is still not bound to its real count. M6: ci-local-gates.sh backend-build-receipt 27→2 → script-tests-registered `# pass 15`. INV-VERIFY-062 already says the guard does not check this, so the repair's raised floors (24→26, 15→16, 9→12, 2→27) are correct but not guarded.

There is no security regression: the route is inert until `BP_MACOS_RUNNER` is set, and the change touches no secrets, permissions, backend or tenant paths.

## Hygiene
- Floors in the range only rise, each to the real count I measured: privileged-runner-rule 54, script-tests-registered 15, check-governance-bootstrap-source 34, check-pr-spec-contract 105, branch-governance-maintenance 25, scan-edge-unchecked-writes 26, shrink-only-ratchet 16, backend-build-catalogue 12, backend-build-receipt 27.
- All 208 `node_test_floor` calls are each followed by their own `[ $? -ne 0 ] && fail=1` (python scan: missing []).
- The added lines contain no suppression (grep exit 1). No assertion was deleted.
- The branch adds no new clause id or gate number, so nothing can collide.

## Commands (last lines)
- `node --test` privileged-runner-rule `# pass 54 # fail 0`; script-tests-registered `15/0`; check-governance-bootstrap-source `34/0`; check-pr-spec-contract `105/0`; branch-governance-maintenance `25/0`; scan-edge-unchecked-writes `26/0`; shrink-only-ratchet `16/0`; backend-build-receipt `27/0`; agent-runner-permissions `20/0`; portal-typecheck-baseline `28/0`.
- `node --test scripts/backend-build-catalogue.test.mjs` → `# pass 11 # fail 1`. Test 12 fails with "the backend is not built: backend/dist/... (run `npm run build`)", which is environmental. Its floor of 12 equals the 12 tests.
- `node scripts/check-governance-bootstrap-source.mjs` → `PASS: governance bootstrap source, unfiltered job, and required context`
- `node scripts/run-governance-bootstrap-proof.mjs` → exit 0, `PASS: scripts/test-branch-graph-recurrence.py (seven graph scenarios)`
- `bash -n scripts/ci-local-gates.sh` → exit 0. `node scripts/check-spec-traceability.mjs` → `PASS`.
- `python3 scripts/test-verification-workflow-guards.py` → exit 1 with 4 FAIL lines: licenses proof env, gitleaks absent, session-custody 20/22, and workflow-guards-dependency-scope 1/3. The last one fails identically at BASE 3cb2ce2e9d (worktree, `# fail 2`) because Node 22 lists `node:test` as a bare import, so it is environmental.

## Own mutation proofs (each restored with cp from a saved copy; `git status` clean afterwards)
- M1 workflow-guard-tests floor for check-governance-bootstrap-source 34→29 → script-tests-registered `# fail 1`
- M2 PROOFS check-pr-spec-contract 105→99 → `# pass 15` (finding 2)
- M3 runbook "Node.js 24.21.0" → "Node.js 22.0.0" → privileged-runner-rule `# fail 1`
- M4 ecosystem sentence removed → `# fail 1`
- M5 "Without all three the route stays unset." removed → `# fail 1`
- M6 ci-local-gates backend-build-receipt 27→2 → `# pass 15` (finding 4)

## Could not run here
- No macOS runner and no GitHub Actions run, so none of the three routed jobs ran on macOS arm64. actionlint was not run.
- The backend build (dist) for backend-build-catalogue test 12. The full ci-local-gates.sh. Node here is 22.23.5, not the 24.21.0 pin.
