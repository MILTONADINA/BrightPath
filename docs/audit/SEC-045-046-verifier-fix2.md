# SEC-045 / SEC-046 legacy continuation verifier follow-up

Bounded local implementation evidence, not a canonical backend receipt, graph
admission, code convergence, release approval or live-state assertion.
Worker baseline: `0cdf57f5a2` on
`fix/sec-045-046-ledger-settled-void-20261210`.

## Requirement and decisions taken

The assigned verifier findings trace to the existing `INV-MONEY-063` requirement:
status selection, total, cursor membership and generation must describe the same
ledger-effective cohort. No new policy, public schema or migration is needed.

- Reuse the existing PostgreSQL ledger-effective selector for the legacy alias;
  carry the resolved family student IDs into that selector before counting or
  limiting. Keep tenant, school, relation preflight, repeatable-read snapshot,
  inclusive first-unseen cursors and generation-change refusal.
- Project returned list money using that same snapshot. The same-shape sweep
  found the legacy detail sibling also recomputing only stored paid; it now uses
  the shared allocation projection without changing legacy invoice columns.
- Repair allocation-query result shapes in the two G6.3 fixtures and the invoice
  CAS fixture, not the production Decimal decoder. The service-path suite uses
  the shared `g6-3-fake-prisma.spec-helper.ts` dispatcher. Its preflight fixture
  remains separate from its zero-allocation rows. Existing assertions in the
  three verifier-named preservation files are unchanged.
- Extend the already registered gate-38 PGlite file; no new executable, test file,
  migration, dependency, baseline or gate threshold is introduced.
- Keep the assigned current branch; do not push or change the inherited branch
  topology. Full suites remain the orchestrator's responsibility.

## Existing assertion dispositions

`backend/src/financial/financial.service.spec.ts`, the student/status and Flutter
outstanding-status cases: before, require a stored Prisma `status` or `status.in`
predicate; after, require hydration to use the ledger-selected ID set and verify
one effective-cohort query carrying the same tenant, student and individual
status values. The tenant, soft-delete, student, page size, order and include
assertions remain. This replaces an insecure implementation requirement, not
the original filter intent. No assertion or test was deleted or skipped.

## Reproduction and mutation evidence

All Jest commands use `npx jest --runTestsByPath` and `--maxWorkers=2` from
`backend/`, never a full backend run.

- The three verifier-named preservation suites reproduced exactly:
  `Tests:       4 failed, 67 passed, 71 total`;
  `PRESERVATION_BASELINE_EXIT=1`. Each failing file was rerun alone before edits.
- The new two-page regression was written before the production change. It
  executes the real legacy page helper, generation SQL and allocation SQL using
  isolated PGlite tables plus a predicate-applying Prisma delegate adapter.
  Before the fix, the assertion rejecting a changed unseen settled invoice
  received `true`; `LEGACY_REGRESSION_RED_EXIT=1`.
- The initial restored five-file run passed:
  `Tests:       77 passed, 77 total`; `FIXED_FOCUSED_EXIT=0`.
- Mutation: replace the selector's effective ledger status with stored status.
  The continuation assertion again received `true`;
  `MUTATION_STORED_STATUS_EXIT=1`.
- Mutation: remove the repaired allocation-query branches from both G6.3 doubles
  and the CAS double. The original four failures return:
  `Tests:       4 failed, 67 passed, 71 total`;
  `MUTATION_ALLOCATION_DOUBLES_REMOVED_EXIT=1`.
- Both mutations were restored. The module and shared-fixture consumer run:
  `Test Suites: 15 passed, 15 total`; `Tests:       278 passed, 278 total`;
  `FINAL_FOCUSED_TESTS_EXIT=0`.
- Final SQL/continuation suite: `Tests:       4 passed, 4 total`;
  `FINAL_SQL_CONTINUATION_EXIT=0`. Its measured output is:
  `LEGACY_CONTINUATION accepted_changed_unseen_invoice=false same_generation=true in_cohort_change_status=409 family_total=2 staff_total=3 invalid_anchor_status=400`.
  Assertions additionally cover paid-list/detail amounts, exact pagination
  metadata, tenant/sibling-school exclusion and unchanged legacy paid/status.

The PGlite scalar schema is isolated and deliberately has no production
constraints. The detail constituent function is a documented fixture stub;
this proves pagination/projection behavior, not database constraints, migrations,
RLS, concurrent transactions or a production session. No shared Supabase stack
is started or reset.

## Same-shape sweep and checks

- Both `invoiceListGeneration` consumers now use effective-status selection;
  the modern consumer was already aligned. The only production caller of
  `buildInvoiceListWhere` clears its stored-status filter before calling it.
- The legacy list and detail are the only production consumers of the legacy
  balance wrappers. Both now add the shared net-allocation projection.
- Shared G6.3 fixture consumers in files, security and sync were included in the
  focused run; payment pages retain their existing generation behavior.
- Backend type check: `FINAL_TYPECHECK_EXIT=0` for
  `NODE_OPTIONS=--max-old-space-size=8192 nice -n 10 npx tsc -p tsconfig.build.json --noEmit`.
- Changed TypeScript was formatted before ESLint with `--max-warnings=0`:
  `FINAL_FORMAT_ESLINT_EXIT=0`.
- Spec traceability, tenancy invariants, behavioral proofs and ratchet maintenance
  checks returned exit 0. Gate-floor and R122 wiring checks returned exit 0;
  wiring reported 48 passing tests and no failures.
- OpenAPI breaking and response-schema checks returned exit 0. Freshness built
  the production backend in the isolated placeholder environment and reported
  `PASS: backend/openapi.json exactly matches a fresh deterministic export`;
  `OPENAPI_FRESHNESS_EXIT=0`. No controller, DTO or generated artifact changed.
- The inherited `origin/dev...HEAD` diff contains 48 prohibited cast/suppression
  additions from before this worker. The task diff introduces none. These
  inherited additions were also recorded in the preceding follow-up receipt;
  this bounded task does not rewrite unrelated changes.
- Self-check ran: `SELF_CHECK_RAN allowed_paths=true task_paths=9 forbidden_additions=0 changed_capped_sources=0 new_test_files=0 diff_whitespace_exit=0`.
  No new suite registration or controller/DTO regeneration is required. The
  existing SQL suite remains in gate 38, and the same-shape sweep is recorded
  above. No previously accepted guard was relaxed.
- Precommit range scan: `gitleaks detect --log-opts="origin/dev..HEAD" --redact --no-banner`;
  `GITLEAKS_PRECOMMIT_EXIT=0`. The committed range is scanned again before report.
- Full backend, portal and Flutter suites, and canonical whole-backend receipt:
  NOT RUN (orchestrator). No deployment, migration apply, provider write, branch
  promotion or push is authorized by this evidence.
