INTEGRATION WAVE 2: head 42ef3527c8, 35 commits (34 picks + 1 lint fix) from 8 branches on base 67f9f61569, checks FAILED: portal vitest IdentityAcceptInvitationPage.rebind.test.tsx 1/4 (fails identically at accepted tip da283b8f0c), plus environment-only failures listed below

DELIVER: feature/b80-integration-wave2-20261218. Picks end at 42ef3527c8; this report is the commit after them.
BASE: feature/b80-integration-wave1-20261218 @ 67f9f61569 (matched). All eight branch tips matched the SHAs in the prompt.
Picked with cherry-pick -x, in order: setup-accept-outcomes 4; cloud4-practice-fixes-repair 9; cloud7-repair-ci-mirror 2;
cloud7-repair-hosted-jobs 3; cloud6-b5 1; cloud8-g16 1; cloud8-pt-p2 1; flutter-native-fixes 13.
Skipped as already in BASE (git cherry "-", content verified present): flutter 617022e88d, 32c9c9366b, 2f094c38f1 (= wave-1 e84466991, f6dd3801e, aaeb9ee6c).

DECISION TAKEN (CTO please confirm): git cherry marked setup-accept 62885c0608 and 03e8a624b3 as in BASE, because their patches
5fffabce9/d6690d0d0 are BASE ancestors, but BASE also holds their reverts 6511fbb0d/29de7ad48. Their content was therefore NOT in BASE,
and 7817b26889 conflicted in 8 files without them. I picked both (clean), then 7817b268 and da283b8f applied clean. The portal,
e2e and selfhost files they touch now equal the branch tip byte for byte.

Conflicts:
- docs/security/agent-runner-permissions.json, on d36dc11044, 24c61719cb, 6a87a28495 and 3e177fcd80. Both sides differed only in
  sourceCommit and sha256 values; each picked commit changed nothing structural (checked by script). Resolved each time by taking
  HEAD and running node scripts/ci/refresh-runner-permission-hashes.mjs --write (PASS). No hand edits.
- None elsewhere. The spec, ci-local-gates.sh and workflow-guard-tests.yml auto-merged.
Renumbered ids/gates: none. New clauses INV-AUTHZ-176 and INV-VERIFY-214 are each defined once, and no ### INV heading is duplicated.
Every node_test_floor is followed by its own fail line (scripted check: 0 bad). openapi.json and the catalogue needed no regeneration.
Union fix 42ef3527c: two wave-2 test files tripped wave-1's root ESLint (no-useless-escape, no-regex-spaces). I used equivalent
regexes. Mutation: {2}->{3} in runner-image-gate-tools.test.mjs gives fail 1; restored gives fail 0.

Floors equal real TAP counts: custodian-run 15, first-school-handoff 5, first-school-smoke 16, practice-runbook-commands 9,
publication-driver 17, restore-drill-prefix 4, setup-grant-contract 6, backend-build-receipt 27, scan-edge-unchecked-writes 26,
shared-ts-projection 9, runner-image-gate-tools 7, backend-build-catalogue 12 (11 pass; the 12th needs backend/dist).
run_proof: governance-bootstrap 34/34, privileged-runner-rule 54/54, script-tests-registered 15/15, setup-flutter 9/9.
Python driver apps/flutter/tool/test_adr012_network_driver.py: real count 21. No gate or workflow registers it, so it has no floor.
Here it ran 20 pass, 1 error: test_d7 failed with socket.gaierror resolving auth.localhost, because this container's glibc does not
resolve *.localhost. The tool dir equals the flutter tip. Note: local_origin (adr012_network_driver.py:139) lets gaierror escape where
a ValueError is expected. That is a candidate fix for the flutter worker.

Commands (exit, last line):
- [0] CI=true timeout 600 pnpm install --frozen-lockfile --prefer-offline: Done in 1m 28.1s
- [0] bash -n scripts/ci-local-gates.sh: (no output)
- [0] node scripts/check-spec-traceability.mjs: PASS
- [0] node scripts/check-gate-floors.mjs: PASS: all 109 gates parsed and 523 active gate sources scanned (...)
- [0] node --test scripts/script-tests-registered.test.mjs: # duration_ms 111.2499
- [1] python3 scripts/test-verification-workflow-guards.py, with semgrep==1.172.0 installed. FAIL lines are the same environment-only
  set as wave 1: gitleaks-database-uri-rule (no gitleaks binary); workflow-guards-dependency-scope 1/3 (Node 22 here, repo pins 20);
  the aggregate shipped-proof line.
- [0] python3 .github/scripts/test-workflow-supply-chain.py: PASS (28 workflows, 13 hostile canaries rejected)
- [0] node scripts/check-agent-runner-permissions.mjs: REVIEW ONLY: no runtime, host or release authorization established
- [0] node scripts/generate-operation-catalogue.mjs --check: sha256:026a541a... count=3324 unclassified=67 check
- [0] node scripts/check-openapi-freshness.mjs: PASS: backend/openapi.json exactly matches a fresh deterministic export
- [0] node scripts/check-tenancy-invariants.mjs: 207 current / 207 recorded identities (529 findings). No update needed; no branch touched the baseline.
- [0] backend jest, 4 touched specs: Tests: 63 passed, 63 total
- [0] backend tsc --noEmit (12288 MB heap, as in wave 1): exit 0
- [0] pnpm --filter @brightpath/portal run typecheck: PASS
- [1] portal vitest, 7 touched files: Tests 1 failed | 106 passed (107). The failure is rebind.test.tsx "a new subject that must complete
  MFA lands after the factor without any acceptance call": it expects no acceptIdentityInvitation call, but 7817b268 makes the portal
  always accept. Same failure at da283b8f0c (worktree run), so the branch caused it, not the union. Not fixed: the intended MFA-path
  behaviour is a CTO/worker decision.
- [0] pnpm exec eslint scripts deploy --max-warnings=0: (no output), after 42ef3527c
- [1] node --test deploy/selfhost/staging-proofs/bff-invitation.test.mjs: ENOENT staging/certs/ca.pem. Live-stack proof, not runnable here.

Not run (Flutter, coordinator to run locally in apps/flutter with FLUTTER_SUPPRESS_ANALYTICS=true):
  dart run build_runner build --delete-conflicting-outputs; flutter analyze;
  flutter test test/features/sync_repair/d1_probe_lifecycle_test.dart test/features/sync_repair/d1_reprobe_on_sign_in_test.dart
    test/features/sync_repair/d1_signed_out_strip_test.dart test/core/performance/d3_hud_debug_only_test.dart; flutter test (full);
  flutter test integration_test/adr012_device_custody_test.dart (device/simulator); python3 tool/test_adr012_network_driver.py (expect 21).

LESSONS: git cherry patch-id equivalence | re-picked 2 reverted commits | git cherry ignores later reverts | before trusting "-", check
  that no BASE commit reverts the matched patch (git log --grep 'This reverts commit <sha>') | 7817b268 conflicted without them, clean with them.
