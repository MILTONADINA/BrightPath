# D3 seed platform grantee — local evidence

Implementation uses the CTO ruling's synthetic seed account-creation exception,
not a new product onboarding endpoint. The operator account is created separately
from its authority (seed/synthetic-seed.sql:57-87,154-185; seed.sh:95-127).
The dedicated account uses the same auth/users/profile construction, insert-only,
without role labels, staff or grants. It never signs in and exports no credential.
Public fixture name only: E2E_PLATFORM_GRANTEE_ID.

Rebuild step: e2e-principals.mjs step 1b, seedPlatformGrantee(container), runs in
both the full and resume paths before writeFixtures. Its log message is:
step 1b: dedicated tenant-less platform grantee account seeded without authority; eligible public id is recorded as E2E_PLATFORM_GRANTEE_ID

Issuer sweep (four call sites, including seed.sh in addition to the three requested trees):
- deploy/selfhost/seed.sh:122: bootstrap principal operator_id from seeded_operator_id;
  synthetic-seed.sql gives this operator no tenant/school/organization binding.
- deploy/selfhost/practice/custodian-stack.mjs:51: bootstrap provider SUBJECT from
  /admin/users, through custodian-run.mjs:73. Hosted bootstrap creates/validates
  its tenant-less profile and issues both operator and release-owner grants to
  this same SUBJECT; no school profile is passed.
- apps/portal/e2e/list-a-operator.spec.ts:78: UI issuance names GRANTEE from
  E2E_PLATFORM_GRANTEE_ID; the spec now observes the submitted principal_id.
- apps/portal/e2e/list-a-role-backend.ts:82: deliberately refused issuance names
  granteeId; list-a-learners.spec.ts now passes PLATFORM_GRANTEE from the same
  fixture, not the signed-in teacher. The teacher remains the existing independent
  tenant-capability observer. AUTH.ELEVATION.REQUIRED is still asserted.
No seed/** JavaScript issues a platform grant; it exports the eligible recipient.
No new authority or lifecycle state is seeded. Browser staging journeys not run.

Required proof commands and exact output lines:

node --test --test-concurrency=1 deploy/selfhost/tests/seed-platform-grantee.test.mjs
  PLATFORM_GRANTEE_REPLAY migrations=734 substrate_failures=0
  PLATFORM_GRANTEE_PERSISTENCE tenant_less=true grants=0 roles=0 staff=0 rerun=insert-only
  ℹ pass 4
The exact account SQL captured at the production psql transport boundary is
executed on the whole-chain PGlite database. The real fixture predicate selects
its output. The production portal API sender is transpiled and exercised against
a capturing backendApi.post transport, asserting route, principal_id, intent_id
and Idempotency-Key. Provider-only auth schema/crypto stubs are explicit;
this is not proof of GoTrue password handling or a browser staging journey.

node deploy/selfhost/fixture-client-contracts.mjs
  fixture-client-contracts: 8 bound operations, 19 clients, 0 findings
node --test --test-concurrency=1 deploy/selfhost/tests/fixture-client-contracts.test.mjs deploy/selfhost/tests/seed-bound-invitation.test.mjs deploy/selfhost/tests/setup-grant-contract.test.mjs
  ℹ pass 14
node --test --test-concurrency=1 scripts/script-tests-registered.test.mjs
  ℹ pass 12
node scripts/check-gate-floors.mjs
  PASS: all 108 gates parsed and 505 active gate sources scanned (402 JS, 43 Python, 25 shell, 28 workflows, 12 hooks); every tree walk has a non-empty per-root floor
bash -n scripts/ci-local-gates.sh
  Exit 0; the combined final source-check command printed FINAL_SOURCE_CHECKS_PASS.
node scripts/check-backend-jest-mount-scope.mjs
  PASS: 6994 backend jest specs read only inside backend/ (INV-VERIFY-097)
pnpm --filter @brightpath/portal run typecheck
  portal E2E typecheck surface: 187/187 exact files, 0 errors
  PASS
pnpm exec eslint -c e2e/eslint.roles.config.mjs e2e/list-a-operator.spec.ts e2e/list-a-learners.spec.ts e2e/list-a-role-backend.ts --max-warnings=0
  Exit 0; the command printed ESLINT_CHECKED_PASS operator learners role-backend.
node --check deploy/selfhost/seed/e2e-principals.mjs
node --check deploy/selfhost/tests/seed-platform-grantee.test.mjs
  Both exit 0.

Mutations (same four-test command above, actual source edited then restored):
1. Point grantee_id back at the old school recipient. The test database includes
   that real tenant-bound recipient, so this is not an absent-account mutation.
   Expected failing output:
   AssertionError [ERR_ASSERTION]: platform fixture must select its dedicated tenant-less account, never the school grantee
   ℹ pass 3
   ℹ fail 1
2. Remove p.tenant_id IS NULL from the fixture predicate. Expected failing output:
   ✖ a tenant-bound recipient is never exported, and rerunning account creation never rehomes it (3.654917ms)
   ℹ pass 3
   ℹ fail 1
Both mutations restored before the final passing run and commit.

Additional touched-script regressions, each run separately with concurrency 1:

node --test --test-concurrency=1 scripts/backend-build-artifact.test.mjs
  ✔ the local test-floor helper is executable before its first invocation (0.5045ms)
  ℹ tests 8
  ℹ suites 0
  ℹ pass 8
  ℹ fail 0
  ℹ cancelled 0
  ℹ skipped 0
  ℹ todo 0
  ℹ duration_ms 290.305125

node --test --test-concurrency=1 scripts/backend-build-receipt.test.mjs
  ✔ gate [6] retains only a successful build after selftest and propagates every failure (141.831709ms)
  ℹ tests 27
  ℹ suites 0
  ℹ pass 27
  ℹ fail 0
  ℹ cancelled 0
  ℹ skipped 0
  ℹ todo 0
  ℹ duration_ms 16744.182791

node --test --test-concurrency=1 scripts/check-pr-spec-contract.test.mjs
  ✔ CLI rejects absent API token and trust root (88.4635ms)
  ℹ tests 105
  ℹ suites 0
  ℹ pass 105
  ℹ fail 0
  ℹ cancelled 0
  ℹ skipped 0
  ℹ todo 0
  ℹ duration_ms 24484.994041

node --test --test-concurrency=1 scripts/check-spec-traceability-duplicate-gates.test.mjs
  ✔ main() fails on a duplicated gate banner label and not on the committed file (7167.724167ms)
  ℹ tests 2
  ℹ suites 0
  ℹ pass 2
  ℹ fail 0
  ℹ cancelled 0
  ℹ skipped 0
  ℹ todo 0
  ℹ duration_ms 7464.72075

node --test --test-concurrency=1 scripts/checker-removal-wiring.test.mjs
  ✔ selftest adapter rejects a named test without any enforcement removal (368.19675ms)
  ℹ tests 45
  ℹ suites 0
  ℹ pass 45
  ℹ fail 0
  ℹ cancelled 0
  ℹ skipped 0
  ℹ todo 0
  ℹ duration_ms 64258.720584

node --test --test-concurrency=1 scripts/ci-local-gates-receipt.test.mjs
  ✔ no environment variable can point run or check at a stub outside the repository (483.6775ms)
  ℹ tests 8
  ℹ suites 0
  ℹ pass 8
  ℹ fail 0
  ℹ cancelled 0
  ℹ skipped 0
  ℹ todo 0
  ℹ duration_ms 6355.707833

node --test --test-concurrency=1 scripts/feature-80-fr-012-container-iac-scan.test.mjs
  ✔ INV-SEC-071 the scan uses a fresh gate-owned cache, never a downloaded check bundle (0.32925ms)
  ℹ tests 20
  ℹ suites 0
  ℹ pass 20
  ℹ fail 0
  ℹ cancelled 0
  ℹ skipped 0
  ℹ todo 0
  ℹ duration_ms 6127.561542

node --test --test-concurrency=1 scripts/g62-flutter-workflow.test.mjs
  ℹ G6.2 flutter-workflow: clean rc=0; planted rc=1; restored rc=0; FAIL: flutter-ci.yml: mutable Flutter master channel is forbidden
  ℹ tests 1
  ℹ suites 0
  ℹ pass 1
  ℹ fail 0
  ℹ cancelled 0
  ℹ skipped 0
  ℹ todo 0
  ℹ duration_ms 44265.085792

node --test --test-concurrency=1 scripts/loop-graph/graph.test.mjs
  ✔ the durable run lock rejects a concurrent mutating orchestrator (78.391709ms)
  ℹ tests 27
  ℹ suites 0
  ℹ pass 27
  ℹ fail 0
  ℹ cancelled 0
  ℹ skipped 0
  ℹ todo 0
  ℹ duration_ms 912.038583

node --test --test-concurrency=1 scripts/portal-shard-runner.test.mjs
  ✔ successful process exits without test totals still fail the corpus floor (506.331542ms)
  ℹ tests 4
  ℹ suites 0
  ℹ pass 4
  ℹ fail 0
  ℹ cancelled 0
  ℹ skipped 0
  ℹ todo 0
  ℹ duration_ms 2526.508292

node --test --test-concurrency=1 scripts/portal-vercel-routing.test.mjs
  ✔ HTTP rehearsal of effective rewrites preserves method, query, CSRF, cookies, status and redirects (26.086417ms)
  ℹ tests 9
  ℹ suites 0
  ℹ pass 9
  ℹ fail 0
  ℹ cancelled 0
  ℹ skipped 0
  ℹ todo 0
  ℹ duration_ms 2703.855958

node --test --test-concurrency=1 scripts/quick-verify.test.mjs
  ✔ the wrapper contains no independent success claims or swallowed test legs (0.215583ms)
  ℹ tests 3
  ℹ suites 0
  ℹ pass 3
  ℹ fail 0
  ℹ cancelled 0
  ℹ skipped 0
  ℹ todo 0
  ℹ duration_ms 137.390166

node --test --test-concurrency=1 scripts/r122-verification-wiring.test.mjs
  ✔ payment reversal DB binding and money-lock reproducers stay wired into the migration gate (2.387708ms)
  ℹ tests 58
  ℹ suites 0
  ℹ pass 58
  ℹ fail 0
  ℹ cancelled 0
  ℹ skipped 0
  ℹ todo 0
  ℹ duration_ms 2163.658625

node --test --test-concurrency=1 scripts/runtime-toolchain.test.mjs
  ✔ gate 71 retains the nineteen-test floor and the specification clause (1.138875ms)
  ℹ tests 19
  ℹ suites 0
  ℹ pass 19
  ℹ fail 0
  ℹ cancelled 0
  ℹ skipped 0
  ℹ todo 0
  ℹ duration_ms 181.965041

node --test --test-concurrency=1 scripts/script-tests-registered.test.mjs
  ✔ registered floor equals the real test count (0.767583ms)
  ℹ tests 12
  ℹ suites 0
  ℹ pass 12
  ℹ fail 0
  ℹ cancelled 0
  ℹ skipped 0
  ℹ todo 0
  ℹ duration_ms 172.602917

node --test --test-concurrency=1 scripts/test-edge-functions.test.mjs
  ✔ exact JUnit mode rejects ambiguous names, extra arguments and directory targets (448.871375ms)
  ℹ tests 8
  ℹ suites 0
  ℹ pass 8
  ℹ fail 0
  ℹ cancelled 0
  ℹ skipped 0
  ℹ todo 0
  ℹ duration_ms 1710.361084

Additional commands:
node --test --test-concurrency=1 deploy/selfhost/tests/web-session-client.test.mjs deploy/selfhost/tests/synthetic-seed.test.mjs deploy/selfhost/tests/seed/e2e-principals-p7-seed.test.mjs
  ℹ pass 45
  ℹ duration_ms 9834.754833
cd backend && pnpm exec jest -c jest.repo-contract.config.js src/common/canonical-controls-fr-011-fr-014.repo-contract.test.ts src/common/graph-department-acceptance-fr006.repo-contract.test.ts --maxWorkers=3
  Test Suites: 2 passed, 2 total
  Tests:       4 passed, 4 total
python3 scripts/test_brightpath_semgrep_rules.py
  PASS: Semgrep rule behavior + 57 live mutation proofs (receiver alias, cross-surface parseFloat, calendar-day exclusion, service-layer IDOR, raw-SQL injection sinks; INV-CONC-037 void-function $queryRaw)
cd apps/portal && VITE_SUPABASE_PUBLISHABLE_KEY=test-key-1 VITE_SUPABASE_URL=http://127.0.0.1:54321 pnpm exec tsx --test --test-concurrency=1 e2e/harness.check.ts
  ℹ pass 33

Unfinished ancillary verification (not represented as passing):
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 node --test --test-concurrency=1 scripts/masterpiece/run-round.test.mjs
  [Command timed out after 600s]
Retry, alone in foreground:
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 node --test --test-reporter=tap --experimental-test-isolation=none --test-concurrency=1 scripts/masterpiece/run-round.test.mjs
  [Command timed out after 600s]
Both exited 124. Cause is unknown; no inherited-red claim is made. The suite is
outside this lane and no threshold, baseline or test timeout was changed.

LESSONS
- Profile tenant binding refused the test's naked UPDATE | use the schema's
  tenant_onboarding reason in the hostile fixture | lifecycle guard at
  supabase/migrations/20261208020000_profile_tenant_lifecycle_guard.sql:29-32 |
  whole-chain persistence test catches this class before a fake database does |
  initial error: Profile tenant binding reason is required; corrected test passes.
- Default portal eslint ignored the e2e file | rerun with the existing strict
  e2e/eslint.roles.config.mjs | config documents the excluded default scope at
  e2e/eslint.roles.config.mjs:5-7 | explicit config and --max-warnings=0 |
  ESLINT_CHECKED_PASS operator learners role-backend.
- Harness listing refused missing publishable configuration | provide only a
  low-entropy test setting with an explicit loopback URL | fail-closed resolver
  e2e/supabase-target.ts:43-49 | harness default-suite listing |
  initial refusal fixed; isolated harness retry reports ℹ pass 33.
- Ancillary masterpiece suite exceeds this tool's foreground limit | retry alone
  with TAP and no test-process isolation | cause unknown, outside lane |
  no fabricated pass or gate weakening | both runs: [Command timed out after 600s].
