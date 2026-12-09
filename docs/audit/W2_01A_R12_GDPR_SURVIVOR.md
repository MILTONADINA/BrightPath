# W2-01a R12 — tenant-scoped GDPR erasure and canonical survivors

## Authority and decisions taken

This is the bounded correction to INV-TENANCY-027 under the CTO's round-12
ruling, not a new tenant-binding API, release approval or code-convergence
claim. The existing clause is clarified in the same change. No transition
reason, migration, RLS policy, provider configuration or public DTO is changed.

- Erasure ends A's legacy roles and canonical grants in the transaction holding
  the auth identity lock. Scheduled canonical grants are ended too, so they
  cannot reactivate A after erasure. School-role grants retain their immutable
  grant rows and receive append-only revocation facts and events. Unlabelled
  FEATURE-30 grants use the existing versioned status/event transition shape.
- Canonical revocation facts/events name the authorized erasure actor. If that
  actor is absent while canonical grants need ending, the transaction fails
  closed rather than inventing an actor.
- A current active canonical membership is sufficient to preserve the identity
  without any surviving legacy role. Revoked, expired, future and separately
  revoked grants are not active survivors. The global effects still run when
  the last active membership is gone.
- A profile-context update is conditional on its current tenant being A. A
  still-authorized B context (and its school columns) stays B even when C's
  legacy role sorts earlier. A tenantless survivor remains tenantless; this
  flow does not pretend an invitation, provisioning or onboarding ceremony
  occurred and does not weaken the NULL-first-binding reason table.
- The existing PostgreSQL suite remains registered in migration gate [17]
  through `scripts/run-w2-01a-r10-postgres.mjs`; its test floor rises from 60 to
  72, and workers are capped at two. No new test file requires registration.
- The bounded diagnostic runner retains its default suite population. An
  explicit `--modules=gdpr,users,identity` diagnostic subset honors the job's
  touched-module restriction. Wall-clock invitation probes run in separate
  processes after the ordinary batch, with `--detectOpenHandles`, retaining
  every assertion, sample count, floor and threshold. No production identity
  timing implementation or timing-test assertion was changed.

## Regression and mutation evidence from this session

The PostgreSQL runner owns a fresh `postgres:17-alpine` container, replays the
whole migration ledger and removes its exact owned container in `finally`.
It does not start/reset the shared Supabase stack or contact a live provider.
Provider-owned auth session/ban columns remain local fixtures.

Before the production fix, `node scripts/run-w2-01a-r10-postgres.mjs` returned
`R12_POSTGRES_VALID_RED rc=1`, with `Tests:       3 failed, 64 passed, 67 total`.
The secure-outcome canonical-survivor assertion expected false and received
true; the other probes reproduced `Profile departed tenant still has active
membership` and `Profile tenant binding reason is required`. An earlier C
fixture had a parameter-cast error; it was corrected before this valid RED.
The additional canonical-A departure probe also failed before the fix:
`R12_CANONICAL_DEPARTURE_RED rc=1`.

The strengthened PostgreSQL tests reserve a separate observer connection,
assert distinct PostgreSQL backend PIDs, assert that erasure writes are not
visible before COMMIT and read the exact committed profile through that
observer. The canonical survivor, non-current B and tenantless scenarios all
use this observer. Further assertions cover bearer-tracking/BFF/provider
session preservation, no ban/anonymization with B, canonical-A removal,
scheduled grants, generic school/tenant grants, actor attribution, rollback,
102 grants across multiple pages and replay without duplicate history.

Observed restored runs:

- `R12_POSTGRES_GREEN rc=0`: `Tests:       68 passed, 68 total`.
- `R12_POSTGRES_EXTENDED rc=0`: `Tests:       71 passed, 71 total`.
- `R12_POSTGRES_RESTORED rc=0`: `Tests:       71 passed, 71 total`, including
  the independent-session assertions.
- `R12_POSTGRES_PAGING_GREEN rc=0`: `Tests:       72 passed, 72 total`.
- After restoring the paging mutation and raising the registered floor,
  `R12_POSTGRES_FINAL rc=0`: `Tests:       72 passed, 72 total`.
- Every replay reported `R10_WHOLE_CHAIN migrations=709 rc=0` and the two
  `R10_RLS_ACL_UNCHANGED rc=0` checks.

Each following mutation was applied alone to production code, exercised with
`node scripts/run-w2-01a-r10-postgres.mjs`, then restored. These are EXPECTED
failing runs, not passing-gate claims:

| Removed protection | Command receipt | Log under backend/ |
| --- | --- | --- |
| Canonical survivor in global-disable decision | `R12_MUTATION_CANONICAL_SURVIVOR rc=1` | `r12-mutation-canonical.log` |
| Preserve non-current non-NULL context | `R12_MUTATION_CURRENT_CONTEXT rc=1` | `r12-mutation-current-context.log` |
| Leave tenantless survivor tenantless | `R12_MUTATION_TENANTLESS rc=1` | `r12-mutation-tenantless.log` |
| End departed canonical grants | `R12_MUTATION_CANONICAL_DEPARTURE rc=1` | `r12-mutation-departure.log` |
| Canonical ACTIVE status predicate | `R12_MUTATION_CANONICAL_STATUS rc=1` | `r12-mutation-status.log` |
| Canonical effective-from predicate | `R12_MUTATION_EFFECTIVE_FROM rc=1` | `r12-mutation-effective-from.log` |
| Canonical effective-to predicate | `R12_MUTATION_EFFECTIVE_TO rc=1` | `r12-mutation-effective-to.log` |
| Canonical revocation-fact exclusion | `R12_MUTATION_REVOCATION_FACT rc=1` | `r12-mutation-revocation.log` |
| Continue after the first grant page | `R12_MUTATION_PAGING rc=1` | `r12-mutation-paging.log` |

## Preservation, static checks and limitations

`node scripts/run-w2-01a-r10-touched-tests.mjs --modules=gdpr,users,identity`
returned `R10_TOUCHED_MODULES files=123 maxWorkers=2 rc=0` and
`R12_BOUNDED_MODULES rc=0`. The ordinary batch reported
`Test Suites: 120 passed, 120 total` / `Tests:       1114 passed, 1114 total`;
the separate timing batches reported 7, 4 and 8 passing tests respectively.
Their log is `backend/r12-modules.log`. No fake timers are used by the two
FR-026 timing suites. The original aggregate timing failure's precise cause
is NOT proven by this passing subset: resource contention is a hypothesis,
not a reproduced fake-timer leak or an established diagnosis. The complete
646-suite historical aggregate is NOT RUN in this worker under the current
CTO touched-module restriction; the orchestrator must exercise the default
runner and review teardown output.

Observed checks include `R12_TSC_FINAL rc=0`,
`R12_BACKEND_ESLINT_FINAL rc=0`, `R12_SCRIPTS_ESLINT rc=0`,
`R12_SPEC_TRACEABILITY_FINAL rc=0`, `R12_TENANCY_FINAL rc=0`,
`R12_TENANCY_SELFTEST rc=0`, `R12_BEHAVIOURAL_PROOFS rc=0`,
`R12_RATCHET_POLICY rc=0`, `R12_OPENAPI_BREAKING rc=0`,
`R12_OPENAPI_RESPONSE_SCHEMAS rc=0`, and `R12_OPENAPI_FRESHNESS rc=0`.
The isolated export printed `PASS: backend/openapi.json exactly matches a
fresh deterministic export`. Backend ESLint uses the repository config;
the two scripts use explicit correctness rules because the repository root
has no ESLint config. Prettier ran before ESLint. No DTO/controller changed,
so no generated API/client replacement was needed. Initial tenancy-check
failures were stale line-bound citations after added fixture/argument lines;
existing citation line numbers were preserved without changing the catalogue,
its pin, baseline or ratchet.

Existing assertion disposition:
`backend/src/gdpr/gdpr-erasure.service.spec.ts:313` keeps its survivor-context
and PII/session assertions; its expected profile-write predicate changes from
`{ id: 'u1' }` to `{ id: 'u1', tenant_id: tenantId }`. Three existing GDPR
fixture raw-query doubles now return an empty canonical-grant set instead of
misrepresenting the auth-lock row as a grant. No assertion was removed.

## Same-shape sweep and remaining sites

`node scripts/audit-profile-tenant-writers.mjs` returned
`R12_PROFILE_WRITER_SWEEP rc=0`; its complete inventory is
`backend/r12-profile-writers.log`. Searches for legacy-only global-disable
choices identified these remaining sites outside the CTO's minimal GDPR fix:

- `backend/src/users/users-deprovision.helper.ts:215-218` counts legacy roles.
- `backend/src/staff/staff-offboarding-exit-report.helper.ts:160-163` counts
  legacy roles before the identity-wide branch.
- `backend/src/staff/staff-offboarding.helper.ts:312-315` does the same.

These sites are listed, not silently certified or changed. Exhaustive mutation
coverage of every other lifecycle writer, membership-lock trigger,
custody-retention SQL branch and unique-insert/upsert substitution remains
unclaimed. No migration or custody SQL branch changed in this round.
The full canonical backend battery and coverage are NOT RUN (orchestrator).
Local regression evidence is not release readiness, graph admission, live
status, or independent-verifier approval.

The requested source self-check ran and reported
`R12_SOURCE_SELF_CHECK changed_paths=11 prohibited_additions=0 migration_changes=0 source_caps=ok registration=existing rc=0`.
The first self-check attempt used a repository-relative filename against the
runner's backend-relative argument and failed its registration assertion; the
check was corrected to the actual runner argument, without changing the gate.
All retained mutation logs were then parsed for a real failed-test summary,
runner failure and owned-container removal. The teardown audit reported
`R12_TIMING_TEARDOWN_AUDIT warning_count=0 bounded_modules=123 rc=0`.
The source self-check supplements, not replaces, the separately executed lint,
type, PostgreSQL, traceability, tenancy, behavioural-proof, ratchet and OpenAPI
checks above. The unresolved historical timing diagnosis remains explicit.
