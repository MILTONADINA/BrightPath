# W2-01a R7 — verifier fixture repair and imported-staff rollback custody

## Authority and boundary

The assigned CTO ruling puts imported-staff provisioning rollback in scope of
INV-TENANCY-001: a persisted create receipt must establish ownership before a
provider identity can be destroyed. Missing receipts leave an indeterminate
attempt for an operator. This is bounded local diagnostic evidence, not canonical
backend closure, code convergence, real-PostgreSQL concurrency proof, release
approval or live-system evidence.

## Changes

- `backend/src/staff/staff.service.spec.ts:75` supplies the audit list delegate and
  held-claim read needed by the existing attachment/cleanup fences.
- `backend/src/queues/queue-edge-contracts.spec.ts:185` supplies absent identity
  rows, legitimate versioned custody metadata, claim CAS and held-claim reads.
  The primitive-error test additionally asserts that the provider ban was
  actually attempted and that neither deletion nor receipt resolution followed.
  Every pre-existing assertion and expected outcome is retained.
- `scripts/run-migration-regression-gate.sh:43` explicitly requires
  `supabase/migrations/tests/provisioning_identity_custody_fence.test.mjs`.
  The existing migration and its tests are not edited.
- Imported-staff provisioning reserves a durable saga before dispatch, persists
  the acknowledged create receipt, and completes the attempt in the employment
  transaction. Rollback uses `compensateBackendProvisioningSaga`: the same
  identity-global absence check, persisted cleanup transition, exclusive
  same-row claim and immediate held-claim recheck as staff/guardian rollback.
  Failed custody/claim checks leave the durable attempt unresolved.
- Neither foreground marker recovery nor the reconciliation worker may promote
  an unverified imported-staff attempt into verified custody. Lost provider or
  create-receipt acknowledgements remain `auth_dispatching` / `unknown`; the
  worker refuses them before any directory lookup, retaining operator work.
  Existing recovery policy for other provisioning sources is unchanged.
- The existing stable/sanitized imported-staff provider-error mapping is passed
  into the shared invite helper. Caller context, hire dates and no-grant outcomes
  remain covered by the existing tests.
- The misc helper/write-service and grant-row specs receive fixture-only audit
  and identity delegates. No existing assertion is replaced or removed.
- Two tenancy-triage citations move from lines 79/104 to 97/122 and their digest
  is repinned. Row identities, classifications, row count and floors do not
  change; no new debt allowance is added.

## Failing tests first

All Jest commands below ran from `backend/`, with `--runTestsByPath` and
`--maxWorkers=2`.

Original verifier fixtures:

    npx jest --runTestsByPath src/staff/staff.service.spec.ts src/queues/queue-edge-contracts.spec.ts --maxWorkers=2
    Tests:       6 failed, 57 passed, 63 total
    R7_FIXTURE_BASELINE rc=1

New imported-staff attack tests before production changes:

    npx jest --runTestsByPath src/misc/misc-staff-profile-custody.r7.spec.ts --maxWorkers=2
    Tests:       5 failed, 5 total
    R7_ATTACK_BEFORE_FIX rc=1

The additional marker-recovery probes showed that a marker could still authorize
foreground deletion or worker cleanup delegation without a create receipt:

    npx jest --runTestsByPath src/misc/misc-staff-profile-custody.r7.spec.ts --testNamePattern='R7 marker-only recovery|R7 operator quarantine' --maxWorkers=2
    Tests:       2 failed, 5 skipped, 7 total
    R7_NO_RECEIPT_RECOVERY_BEFORE_FIX rc=1

The registration regression also failed before the runner edit:

    node --test scripts/provisioning-custody-wiring.test.mjs
    R7_WIRING_BEFORE_FIX rc=1

## Mutations (expected failing runs, all restored)

- Bypass imported-staff compensation and directly delete the returned identity:
  selector `R7 attached identity|R7 claim refusal|R7 claim loss`.
  `R7_MUTATION_IMPORT_FENCE rc=1 expected=1`.
- Permit marker-only foreground recovery and remove the worker's imported-staff
  receipt admission check: selector
  `R7 marker-only recovery|R7 operator quarantine`.
  `R7_MUTATION_CREATE_RECEIPT_REQUIRED rc=1 expected=1`.
- Replace the staff fixture's audit-list result with null and make the primitive
  provider-error fixture's custody unknown. The original happy paths and the
  added provider-reachability assertion fail:
  `R7_MUTATION_FIXTURE_ADMISSION rc=1 expected=1`.
- Remove the required migration registration. The dedicated wiring regression
  fails: `R7_MUTATION_REQUIRED_REGISTRATION rc=1 expected=1`.

Restored dedicated custody tests:

    Tests:       7 passed, 7 total
    R7_ALL_CUSTODY_REGRESSIONS_FIXED rc=0

## Final preservation and static checks

The committed bounded runner enumerates every non-integration spec under staff,
queues, guardians, onboarding and misc, plus the shared provisioning/error/
rollback specs and the grant-row preservation spec. It prints the exact expanded
Jest command and fixes parallelism at two workers.

    node scripts/run-w2-01a-r7-touched-tests.mjs
    Test Suites: 432 passed, 432 total
    Tests:       3521 passed, 3521 total
    R7_TOUCHED_MODULES files=432 maxWorkers=2 rc=0

Captured output:
`/Users/milto/.hermes/cache/scratch/w2-01a-r7-touched-modules-final.log`.
The complete final log was read and checked for the worker-teardown warning,
Jest non-exit warning and open-handle notices:

    R7_TEARDOWN_WARNING_AUDIT count=0
    R7_LOG_AUDIT rc=0

The warning did not reproduce, so no timer/handle workaround or forced exit was
added. An earlier more expansive diagnostic invocation timed out at the tool's
300-second execution limit and is not represented as a completed passing run.

Other observed checks:

    R7_BACKEND_TSC_FINAL rc=0 log=/Users/milto/.hermes/cache/scratch/w2-01a-r7-tsc-final.log
    R7_CHANGED_BACKEND_ESLINT_FINAL rc=0
    R7_SPEC_TRACEABILITY_FINAL rc=0
    R7_TENANCY_FINAL rc=0
    R7_TENANCY_SELFTEST rc=0
    R7_CHANGED_SCRIPT_SYNTAX rc=0
    R7_OPENAPI_BREAKING rc=0
    R7_OPENAPI_RESPONSE_SCHEMAS rc=0
    R7_OPENAPI_STATIC_FINAL breaking_rc=0 response_schemas_rc=0
    R7_OPENAPI_FRESHNESS_FINAL rc=0 log=/Users/milto/.hermes/cache/scratch/w2-01a-r7-openapi-freshness-final.log
    R7_MIGRATION_REGRESSION rc=0
    R7_WIRING_RESTORED rc=0

Backend tsc ran as `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p
tsconfig.build.json --noEmit` in a tracked background process. Prettier ran on
changed backend files before zero-warning ESLint. Migration regression used
`node --test --test-concurrency=1
supabase/migrations/tests/provisioning_identity_custody_fence.test.mjs` and
reported `ℹ pass 8`. No shared stack or real-database proof is involved.
The final isolated freshness export reports
`PASS: backend/openapi.json exactly matches a fresh deterministic export`.
There is no wire-schema change to project into generated clients.

## Backend identity ban/delete inventory

`node scripts/audit-provisioning-identity-cleanup.mjs` performs a read-only AST
inventory of backend source and reports:

    IDENTITY_ADMIN_CALL backend/src/common/auth-user-rollback.helper.ts:20 deleteUser
    IDENTITY_ADMIN_CALL backend/src/queues/provisioning-cleanup.service.ts:149 ban_duration
    IDENTITY_ADMIN_CALL backend/src/queues/provisioning-cleanup.service.ts:156 deleteUser
    IDENTITY_ADMIN_CALL backend/src/staff/staff-offboarding-exit-report.helper.ts:365 ban_duration
    IDENTITY_ADMIN_CALL backend/src/staff/staff-offboarding.helper.ts:506 ban_duration
    IDENTITY_ADMIN_CALL backend/src/users/users-deprovision.helper.ts:282 ban_duration
    ROLLBACK_CALLER backend/src/guardians/guardian-import.service.ts:126
    ROLLBACK_CALLER backend/src/misc/misc-staff-profile-provisioning.helper.ts:181
    ROLLBACK_CALLER backend/src/staff/staff-core.service.ts:143
    R7_IDENTITY_ADMIN_INVENTORY calls=6 rollback_callers=3 rc=0

Caller review: all three provisioning-rollback callers invoke the delete helper
inside `compensateBackendProvisioningSaga`; the queue worker independently
claims/checks custody before its ban/delete phases. The remaining three bans
are staff exit/offboarding and explicit user deprovisioning, not provisioning
rollback: they run after their revocation/deprovisioning transaction commits.
No additional provisioning-rollback caller was found in the backend search.
The AST inventory is an inventory, not a substitute for authorization tests.

## Operational limits

The pre-existing R6 additive migration must precede code requiring its custody
columns/triggers. Quiesce unfenced older executors before rollout. Indeterminate
imported-staff attempts and non-expiring cleanup claims require a separately
authorized operator procedure; this change adds no claim-stealing/release path.
Real-PostgreSQL independent-session concurrency evidence remains outside this
round, as assigned by the CTO. No deployment, migration application or push is
part of this task.
