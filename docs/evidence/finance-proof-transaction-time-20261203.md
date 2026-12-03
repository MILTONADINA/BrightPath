# Finance proof transaction time (2026-12-03)

Case: `finance-writer-callgraph.postgres.integration.spec.ts` >
"settles one installment and closes its plan with one exact invoice credit".
Production transaction: `payment-installment-settlement.helper.ts`
(interactive, timeout 10_000, NOT changed).

## Cause

PostgreSQL JIT. The exact-relation guard statements (`assertPaymentPlanCohortIntegrity`,
invoice/payment relation proofs) carry about 350 correlated subplans. Their planner
cost estimate (319745 for the plan-cohort statement) exceeds `jit_above_cost`
(100000, `jit = on` in postgres:17-alpine), so the executor JIT-compiled
10,633 functions before running a query that executes in milliseconds:

    JIT:
      Functions: 10633
      Timing: Generation 511.166 ms, Inlining 0.000 ms, Optimization 142.365 ms,
              Emission 4205.946 ms, Total 4859.478 ms

(auto_explain, log_analyze, log_nested_statements on the throwaway database; every
plan node under the top Result had actual time under 1 ms.) No missing index, no
lock wait, no trigger scan, no repeated read: the time was compilation, not data
access. The settlement transaction runs these guards repeatedly (plan, invoice, payment
final state, invoice final state, plan final state), each paying JIT, so it exceeded 10 s.
The slow `TRUNCATE ... CASCADE` setup (1-3 s, outside the transaction) is test
setup and was not changed.

## Fix

`lockFinanceTenantWriter` (first statement of every finance writer transaction)
now also runs `set_config('jit', 'off', true)` in the same statement: transaction
local, no extra round trip, every tenant/school predicate and every lock unchanged,
timeout unchanged. Files:

- backend/src/finance/finance-exact-relation-guard.helper.ts
- backend/src/finance/finance-writer-jit-containment.spec.ts (new, test first)
- docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md (INV-CONC-046)

No controller, DTO, migration, OpenAPI or SDK file changed. The writer-proof
floor (21) and every pinned count are unchanged (no case added).

## Case duration, whole spec, same harness (jest --runInBand, local PostgreSQL 17)

Harness: a scratch copy of the writer-proof portion of
`scripts/run-r124-finance-postgres-regression.sh` (same image, same bootstrap
fixture, whole migration chain replay, same jest config and env), one container,
three runs per state.

    before  run1  FAILED 15760 ms  (commit on expired transaction); suite 19/21
    before  run2  FAILED 17987 ms  (commit on expired transaction); suite 19/21
    before  run3  FAILED 16395 ms  (commit on expired transaction); suite 19/21
    after   run1  passed  4408 ms; suite 21/21
    after   run2  passed  4109 ms; suite 21/21
    after   run3  passed  4050 ms; suite 21/21

(Before runs also failed "replays an already-settled installment" and, once,
"applies one payment across two invoices": the same guard cost.)

## Per-statement timing inside the settlement transaction

log_min_duration_statement=0, case run alone (`-t "settles one installment"`).
Each statement logs parse/bind/execute; the execute row is the third of each
triple. Selected statements, milliseconds:

    statement                                            before     after
    plan lock (locked_plan CTE)                            0.05      0.04
    invoice relation proof, plan lock phase (#12)        926.97      1.99
    plan cohort integrity guard (#15)                   4236.28      0.39
    plan cohort integrity guard, plan parse (#14)        908.84    113.27
    invoice relation proof after credit (#27)           1033.81      1.60
    payment relation proof final state (#57)               7.65      7.02
    invoice relation proof final state (#63)            1021.69      2.64
    invoice relation proof, plan final state (#81)      1039.27      2.89
    INSERT payment / UPDATE invoice / UPDATE installment  <1 each   <1 each
    transaction total, all statements (sum of log rows) 10073.5     456.2
    outcome                                       ROLLBACK (expired)   COMMIT

## Mutation

Guard removed (`git show HEAD:backend/src/finance/finance-exact-relation-guard.helper.ts`
restored over the fixed file): `finance-writer-jit-containment` fails
("Tests: 1 failed, 1 total") and the real-PostgreSQL case fails again at 13653 ms.
Fix restored: unit test passes, spec 21/21.

## NOT_PROVEN

- The canonical full runner (all of scripts/run-r124-finance-postgres-regression.sh,
  gate [17]) was not run: only the writer spec, per the task.
- Hosted Supabase/production JIT settings were not inspected. The fix is
  transaction-local and harmless if JIT is already off.
- Read-only plan list/summary paths (`assertPaymentPlanCohortIntegrity` outside a
  finance writer transaction) do not call `lockFinanceTenantWriter` and keep JIT
  at the server default; they were not measured.
