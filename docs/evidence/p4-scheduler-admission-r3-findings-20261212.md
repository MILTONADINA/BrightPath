# P4 scheduler admission R3 — verifier finding repairs

Scope: the four findings supplied for `feature/p4-sched-on-b74-20261212` at
`3cc6d60dd9`. This is targeted local evidence, not canonical backend closure,
graph admission, release readiness or live scheduler approval.

## Decisions taken

- Apply INV-AUTHZ-157 to admitted scheduler invocations without changing the
  catalogue's 1100-item ceiling. Use one locked, in-place expiry statement with
  both existing expiry predicates and a 500-subscription maximum. Reserve at
  least one dunning page under expiry backlog; dunning uses the remainder of
  the existing 1000-subscription budget, and transfers retain their 100 ceiling.
- Retain the legacy non-admitted development/service path and its existing
  conditional updates. Only the admitted path is the signed scheduler contract;
  this work does not authorize another ingress or a tenant enumerator.
- Preserve the tenant-wide audit chain head exception only for `audit_facts`,
  `findFirst`, `{ where: { tenant_id }, orderBy: { sequence: 'desc' },
  select: { sequence: true, hash: true } }`. All non-head reads still require
  school scope. This is a test-strengthening change, not new audit authority.
- Re-measure the tenancy triage pin after moving three source citations and
  clarifying the two legacy-path descriptions. All 298 row identities and
  classifications, all floors and every baseline remain unchanged.
- Extend the existing registered Jest suites; no new test file, gate, migration,
  dependency, DTO, controller or generated client is introduced.

## Failing tests first

The added 1500-overdue regressions cover trial, trialing and cancelled rows.
Before the production fix, the standalone run ended `EXPIRY_RED exit=1` and
reported `Expected: <= 1100`, `Received:    1600` (including the reserved 100
transfer slots). The original dunning/resumption regression still passed.

The injected non-head, tenant-only audit lookup was recorded by the existing
Prisma double and checked by the same assertion function used by the real
attendance-correction row proof. Before narrowing the exception, the standalone
run ended `AUDIT_SCOPE_RED exit=1`: `Received function did not throw`.

## Behaviour and mutation proofs

Commands run from `backend/` used the prepared tslib NODE_PATH and
`npx jest --runTestsByPath <explicit paths> --maxWorkers=2`.

- The oversized real-database regression uses the real Prisma client and
  PrismaPg adapter with an in-process PGlite transport, not a mocked query
  implementation. It creates only local fixture tables. The shipped lifecycle
  service and SQL process 1500 mixed expiry candidates plus 1500 past-due
  tenants across three invocations, preserving future trials and cancelled rows
  without period-end cancellation. Output:
  `REAL_PRISMA_PGLITE expiry=1500 dunning=1500 runs=3 max_items=1100 future_and_nonrenewal_preserved=true`.
- Removing only the SQL LIMIT, then running the same spec with
  `--testNamePattern='executes oversized'`, ended
  `MUTATION_EXPIRY_SQL_LIMIT_REMOVED exit=1`: `1500 !== 500`.
- Removing only expiry's deduction from the dunning budget, then selecting
  `--testNamePattern='shares the remaining'`, ended
  `MUTATION_SHARED_BUDGET_REMOVED exit=1`. The 1/137/499-expiry cases observed
  1101/1237/1599 logical items against the unchanged 1100 ceiling.
- Restoring the blanket `audit_facts && arg.where` exemption and running the
  entire attendance row-proof file ended
  `MUTATION_AUDIT_BLANKET_EXEMPTION exit=1`:
  `Received function did not throw`.
- All mutations were restored. The 12-file owning/preservation battery ended
  `Tests:       150 passed, 150 total` and
  `RESTORED_MODULE_REGRESSIONS exit=0`. It covered subscription lifecycle,
  facade, cron, FR-009 retirement, attendance correction, signed scheduler
  practice, bounds, receipts, principal transfers and recovery acceptance.

## Existing assertions restated, not removed

- `backend/src/subscriptions/subscription-lifecycle-bounded.spec.ts:297`:
  two runs formerly asserted two transfer queries; now assert four raw queries,
  accounting for each bounded expiry statement and each transfer sweep.
- `backend/src/subscriptions/subscription-lifecycle-bounded.spec.ts:348`:
  four unbounded updateMany calls -> zero unbounded updateMany calls. Both
  expiry-selection predicates remain asserted on the atomic statement; the
  existing exact expired-row and no-repeat checks remain intact.
- `backend/src/release-authority/scheduled-control-plane-bounds.spec.ts:170`:
  two unbounded updates -> zero; the transfer query assertion moves to its
  new position and the expiry query's 500 limit is additionally asserted.
- The attendance row proof retains its tenant and school assertions inside
  the reusable assertion function; only the head-read exception is narrowed.

## Same-shape review and limits

The lifecycle call-site search found the cron and service facade plus tests.
The signed scheduled invocation uses bounded expiry and shared-budget dunning;
its principal-transfer helper retains `LIMIT 100`. The legacy non-admitted
updates remain at `subscription-lifecycle.service.ts:50` and `:66`, explicitly
outside INV-AUTHZ-157's admitted-run scope. The dunning query at `:116` retains
its existing tenant cursor and 500-page ceiling, with partial final pages when
expiry consumes part of the budget. A backend-wide search found no remaining
`audit_facts.*arg.where` blanket school-scope exemption.

The spec was patched only in INV-AUTHZ-157; it was not formatted. Its missing
Why field is now in canonical order. The scanner regex change removes only the
unnecessary escaped hyphen; its security-inventory suite passed all 21 tests.
The tenancy gate and its 38-case selftest, ratchet-maintenance policy, 108-gate
floor check and 57-test verification-wiring suite passed. Backend and explicit
Node-script ESLint passed. Spec traceability, behavioural proofs, OpenAPI
breaking and response-schema checks passed.

On the fully restored production source, the final three-file regression run
ended `Tests:       21 passed, 21 total` and
`FINAL_RESTORED_REGRESSIONS exit=0`. The final background backend typecheck
and offline build/OpenAPI freshness runs ended
`FINAL_BACKEND_TYPECHECK exit=0` and `FINAL_OPENAPI_FRESHNESS exit=0`.
The requested precommit history scan ended `PRECOMMIT_GITLEAKS exit=0` and
`no leaks found`.

The requested self-check ran. Its diff inspection reported
`SELF_CHECK scope=PASS suppressions=0 focused_tests_registered=existing_Jest_specs baseline_files_changed=0 spec_edits=INV-AUTHZ-157_only`.
The changed service has 189 lines against the 200-line cap. The focused
Prettier check ended `FOCUSED_FORMAT_CHECK exit=0`; the invariant spec and
existing triage document were not formatted.

Full backend, portal and Flutter suites: NOT RUN (orchestrator).
No production deployment, migration application, push or live scheduler action
is part of this evidence.
