# SEC-045 / SEC-046 verifier follow-up

Bounded local implementation evidence; not a canonical backend receipt, graph
admission, code-convergence claim, release approval or live-state assertion.
Baseline for this worker: `de84163bb9` on
`fix/sec-045-046-ledger-settled-void-20261210`.

## Requirement and decisions taken

Authority: the assigned verifier FIX report and CTO dispositions; implementation
and verification trace to `INV-MONEY-063`. Its existing clause is extended with
status-filter/count/cursor, analytics and reminder acceptance criteria. The spec
was not formatted and its diff against `origin/dev` contains additions only.

- Preserve the pending contract for genuinely unpaid invoices. A settled invoice
  must instead belong to the paid cohort; filter, total, page boundary and
  generation must use the effective ledger status, not filter legacy status and
  then change the displayed row to paid.
- Select at most limit + 1 IDs in PostgreSQL after effective-status filtering,
  with an independent full-cohort count, inclusive first-unseen cursor and
  effective-cohort anchor membership. Hydrate those IDs with the existing
  tenant/relation predicates in the same repeatable-read transaction.
- Keep the list's relation poison preflight, including the original legacy
  status cohort as well as effective-status candidates. Do not let rebucketing
  conceal an existing poisoned relation.
- Use net allocation deltas for the existing analytics cohorts. Keep payment
  method cash receipts and their timing calculation unchanged: a ledger credit
  or unallocated cash is not a second collected payment.
- Project reminder money after the existing tenant writer/relation locks and
  before eligibility, contact lookup, fingerprinting or dispatch. Partial
  allocations render only the remainder; full allocations refuse the claim.
- Leave the CTO-authorized SEC-089 consent contract, exception and generated
  projections unchanged. No public API schema, migration, dependency or gate
  threshold change is needed in this follow-up.
- Extend existing gate-38 finance test files; no new test file or executable
  script was added, so no new suite registry entry is needed.

## Sweep dispositions

All three specifically requested sites were changed rather than declared safe:

- `backend/src/finance/finance-analytics.util.ts`: collection rate adds exact net
  allocations to the legacy paid aggregate within its current currency/status/
  school cohort and snapshot.
- `backend/src/finance/payment-analytics.helper.ts`: pending and overdue balances
  subtract the corresponding scoped/date-filtered net allocation deltas.
- `backend/src/finance/finance-reminder-delivery.helper.ts`: the locked invoice
  read selects its ID and applies the shared money projection before deciding
  whether a reminder is payable or rendering its balance.

The sibling cancel/void, generic status edit, detail/list/recent, statement,
PDF/CSV, fee-page, term-report and overdue-dashboard proofs remain in the HTTP
suite. This is not an assertion that every finance subsystem was re-audited.

## Existing assertion dispositions

- `backend/src/finance/invoice-stats.helper.spec.ts:65`:
  before `expect(sql).toContain("i.status = 'paid'")`;
  after `expect(sql).toContain("ELSE i.status END = 'paid'")`.
  The true expectation is the ledger-derived CASE result, not the raw stored
  status. The money/count result assertions are unchanged.
- `backend/src/finance/invoices.service.spec.ts`, the student/status and
  comma-joined-status tests: restate the original filter intent across the new
  SQL-to-hydration boundary. Assert the selected IDs and separate status bind
  values instead of demanding a raw Prisma status predicate. The joined literal
  is also explicitly rejected as a single bind value.
- `backend/src/finance/finance-analytics.service.spec.ts`: provide empty ledger
  delta results without consuming unrelated queued method/timing fixtures;
  identify the timing query by its result shape rather than its call index.
  Both existing currency assertions are retained on that same timing query.

## Red, green and mutation evidence

Commands below ran from `backend/` with `--maxWorkers=2`, using
`npx jest --runTestsByPath` and the named files (never the whole suite).

- Before production changes, `ledger-settled-invoice.SEC-045-046.http.spec.ts`:
  `Tests:       5 failed, 16 passed, 21 total`; `RED_HTTP_CONFIRMED exit_code=1`.
  Pending returned a paid row, paid returned no row, collection rate returned
  zero, payment outstanding returned 100, and a settled reminder reached contact
  lookup rather than refusing eligibility.
- Before correcting the stats assertion, `invoice-stats.helper.spec.ts`:
  `Tests:       1 failed, 6 passed, 7 total`; `RED_STATS exit_code=1`.
- Before mutation, the HTTP, SQL and stats suites passed:
  `Tests:       34 passed, 34 total`; `PRE_MUTATION_GREEN exit_code=0`.
- Replacing the effective-status SQL predicate with stored status independently
  failed both pending and paid PostgreSQL probes:
  `Tests:       2 failed, 1 passed, 3 total`; `FILTER_MUTATION exit_code=1`.
- Returning zero allocation deltas and bypassing the reminder projection failed
  the HTTP collection, pending, overdue, unwind, settled-reminder and partial
  reminder-content probes:
  `Tests:       6 failed, 19 passed, 25 total`; `MUTATION exit_code=1`.
- Replacing the paid-count CASE expression with stored status failed the corrected
  stats assertion:
  `Tests:       1 failed, 6 passed, 7 total`; `MUTATION exit_code=1`.
- All mutations were restored. Final focused run, including existing invoice,
  analytics, reminder and action preservation suites:
  `Test Suites: 11 passed, 11 total`; `Tests:       253 passed, 253 total`;
  `FINAL_FOCUSED_SUITES exit_code=0`.

The PGlite tests execute shipped parameterized SQL against isolated in-process
PostgreSQL tables, including count-before-limit, inclusive cursor, rejected
out-of-cohort cursor, multi-status, tenant/school/date exclusion and applied
unwind cases. They do not apply migrations or use the shared Supabase stack.

## Checks and limits

- Backend production type check: `NODE_OPTIONS=--max-old-space-size=8192 nice -n 10
  npx tsc -p tsconfig.build.json --noEmit`; `FINAL_TYPECHECK exit_code=0`.
- ESLint on all changed TypeScript files with `--max-warnings=0`:
  `FINAL_ESLINT exit_code=0`. Changed TypeScript was formatted first; the HTTP
  fixture's formatter-version difference was resolved by ESLint's own fixer.
- `node scripts/check-spec-traceability.mjs`: `PASS` (exit 0).
- `node scripts/check-tenancy-invariants.mjs`: exit 0, with 207 current / 207
  recorded identities and no baseline change.
- `node scripts/check-behavioural-proofs.mjs`: `PASS` (exit 0).
- `node scripts/check-ratchet-maintenance-policy.mjs`:
  `PASS: 31 maintenance/proposal paths are registered and shrink-only` (exit 0).
- `node scripts/check-gate-floors.mjs`: all 107 gates parsed (exit 0).
- `node --test scripts/r122-verification-wiring.test.mjs`: 48 pass, 0 fail (exit 0).
- `node scripts/check-openapi-freshness.mjs`:
  `PASS: backend/openapi.json exactly matches a fresh deterministic export`;
  `OPENAPI_FRESHNESS exit_code=0`. This also compiled the production backend
  using the canonical offline placeholder export environment.
- `node scripts/check-openapi-breaking.mjs`:
  `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`
  (exit 0). This worker added no exception or schema change.
- `node scripts/check-openapi-response-schemas.mjs`: exact sealed baseline passes
  (exit 0).
- Self-check ran: diff whitespace, authorized paths, prohibited additions, spec
  additions-only, source caps and unchanged contract/projections were checked.
  The 48 prohibited additions already in the inherited unrelated test diff are
  left to the separately authorized batch, as directed; this worker adds none.
- `gitleaks detect --log-opts="origin/dev..HEAD" --redact --no-banner`:
  `GITLEAKS_PRECOMMIT exit_code=0`; the final committed range is checked again
  before the worker report.
- Full backend/portal/Flutter suites and canonical whole-backend verification:
  NOT RUN (orchestrator). No deployment, live-provider access, migration apply,
  branch promotion, roadmap update or push is part of this task.
