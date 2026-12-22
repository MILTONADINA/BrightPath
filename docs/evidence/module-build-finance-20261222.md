# Finance module build — bounded decision-page disposition, 2026-12-22

Verdict: PARTIAL. J106's speculative missing-creator job is cancelled/reclassified after executable caller and persistence verification. No second invoice-line producer was added. J100, J109, J110, J175 and J196 remain not built for the reasons below. This is not release approval, code convergence, a canonical backend receipt or a live-system result.

Base: `b2ccc8539c3b0dac56021865f7f0c7c1436d7992`, branch `feature/module-build-finance-20261222`.
Decision input: the job's `prompt.md`, and `finance-billing-20261222.md` under the supplied external `notes/module-pages/` directory. The audit has empty requirement_rows for these jobs; no requirement binding or approval is invented here.

## Disposition, in assigned order

| Job | Delivery / reason not built | Source-bound pattern and remaining boundary |
| --- | --- | --- |
| J100 | NOT BUILT: Q1 requires commercial denomination/terms evidence and legacy plan-to-offer reconciliation. There is no approved mapping to apply. | `backend/src/finance/finance-subscription-catalog.service.ts:33-49` reads active legacy plans and truthfully returns null currency; `backend/prisma/schema.prisma:6946-6963` has no plan currency. The recommended authoritative pattern remains independent draft/approval in `backend/src/tenancy-lifecycle/commercial-offer.service.ts:73-95,121-129,167-176`. Reinterpreting existing `subscription_plans.price_monthly/price_annually`, linking legacy ids to offer versions, or changing readers would change existing money/terms interpretation. None is done; no new plan CRUD or duplicate commercial authority is introduced. |
| J106 | VERIFIED / RECLASSIFY, not a missing runtime creator: retain atomic parent-owned nested line creation; cancel standalone line CRUD. | `/finance/invoices` → `FinanceInvoicesController.createInvoice` (`backend/src/finance/finance-invoices.controller.ts:42-52`) → `InvoicesService.create` (`backend/src/finance/invoices.service.ts:27-32`) → `createFinanceInvoiceSerialized` (`backend/src/finance/invoice-create-serialized.helper.ts:244-377`, nested lines at `350-360`). `/financial/invoices` → controller (`backend/src/financial/financial-invoices.controller.ts:50-62`) → service delegation → `FinancialFeesService.createInvoice` (`backend/src/financial/financial-fees.service.ts:58-72`) → `createFinancialInvoiceSerialized` (`backend/src/financial/invoice-create.helper.ts:159-265`, payload at `143-154`). Canonical policy issuance also nests lines in `backend/src/finance-collection/obligations/finance-obligation-issue.helper.ts:139-169`, called in a per-item transaction at `finance-obligation-batch-write.helper.ts:190-215`. Published versions are checked at `finance-obligation-capture.helper.ts:75-110`. No historical lines, amounts, routes or client contracts are changed. |
| J109 | NOT BUILT: Q4's order-to-commitment read bridge and school/currency backfill cannot be guessed or implemented as a stored-data rewrite in this job. | The recommended commitment pattern at `backend/src/assets/journeys/asj-acquisition.service.ts:40-83` writes `purchase_commitments` with an `order_ref`, not `purchase_orders`. Legacy `purchase_orders.organization_id`, `currency`, `supplier_id`, `requisition_id` (`backend/prisma/schema.prisma:9801-9823`) would need an evidence-backed mapping to school/currency/commitment identity. Do not fill legacy null school/currency from current tenant settings, relink historic orders, or pretend commitment/receipt is settlement. No existing object is altered. |
| J110 | NOT BUILT: the same Q4 migration requires supplier ownership/import provenance and school/contact-retention mapping before switching maintenance/read authority. | `backend/prisma/schema.prisma:9825-9844` has nullable `organization_id` and stored contact/address/tax/payment-terms fields; `backend/src/finance/procurement-list.helper.ts:75-104` reads that legacy projection. Assigning existing supplier rows to schools, rewriting/importing contacts or relinking their historic orders needs owner-reviewed data mapping. No supplier data is moved, rewritten or deleted and no platform/admin self-approval is introduced. |
| J175 | OWNER-GATED / NOT BUILT: Q6 is explicitly owner-only: approved purpose, currency, effective version, custody and retirement/retention rules are missing. | Preserve the append-only, purpose/version-bound allocation pattern at `backend/src/finance/restricted-fund-allocation.helper.ts:23-30,185-219`; do not seed ACTIVE funds or infer legal purpose from a contribution. Existing fund ids and `alumni_fund_allocations.fund_id/fund_version` would require purpose-attribution reconciliation if the custody choice changes. Fund production/publication remains absent. |
| J196 | OWNER-GATED / NOT BUILT by the task's explicit table entry. No provider-operation decision writer, grant, approval, credential handling or provider contact is added. | Existing decisions are consumed by `backend/src/finance/provider-operation-store.helper.ts:56-87`; redacted status is read at `backend/src/finance/gateway-operation-admission-status.helper.ts:73-95`. New ceremonies/approvers/evidence are not invented. |

The page's Q1/Q4 dependencies are not treated as permission to backfill or reinterpret old records. Their engineering recommendations remain the direction for a subsequent owner-reviewed expand/contract change, not a reason to create a second authority here. The institution-appointed approver rule is retained unchanged: no admin/platform-operator approval powers or self-appointment were added.

## Files delivered

- `backend/src/finance/module-build-finance.J106.repo-contract.test.ts`: executes real controller/service/helper caller paths through a deliberately narrow SQL-backed Prisma transport on the entire replayed migration chain. Only identity/school/year prerequisites are fixtures; invoices and invoice_items come from product creators.
- `backend/src/finance/module-build-finance-admission.spec.ts`: current full AppModule route census, exact compiled binding refusal, typed-but-not-authorized obligation routes, and absent speculative creators.
- This evidence file.

No non-test backend source changed. The temporary mutation in `invoice-create-serialized.helper.ts` was restored byte-for-byte; schema, migrations, generated outputs, catalogue entries, baselines and module registration are unchanged.

## Executed verification

Prerequisite, from repository root:

`python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && CI=true DOTENV_CONFIG_PATH=/dev/null nice -n 10 timeout 300 pnpm install --frozen-lockfile --prefer-offline`

Output: `Lockfile is up to date, resolution step is skipped`; `Already up to date`; last line `Done in 1m 8.8s`. The postinstall regenerated the ignored Prisma client. `DOTENV_CONFIG_PATH=/dev/null` prevented dotenv file intake. Heavy commands below were each preceded by the required memory guard and run with nice/at most three Jest workers.

### J106 whole-chain persistence / restoration pass

From `backend/`:

`DOTENV_CONFIG_PATH=/dev/null nice -n 10 pnpm exec jest --config jest.repo-contract.config.js --runTestsByPath src/finance/module-build-finance.J106.repo-contract.test.ts --maxWorkers=3`

Last restored passing run:

    J106 migration replay: PASS migrations=735 failures=0
    J106 parent create/read: PASS invoice=1 lines=2 total=125.30 currency=KES status=pending
    J106 retry/conflict: PASS same intent preserves one invoice and two lines
    J106 scope/line guards: PASS sibling school, foreign tenant and incoherent line refused
    J106 interrupted nested write: PASS transaction rolls back parent and lines
    J106 legacy parent create/replay: PASS second invoice owns one exact 19.99 line
    Test Suites: 1 passed, 1 total
    Tests:       1 passed, 1 total
    Ran all test suites within paths "src/finance/module-build-finance.J106.repo-contract.test.ts".

The proof starts empty, creates two exact-money lines in one invoice, reads them back, replays the keyed request without duplication, refuses conflicting replay and wrong scope, refuses incoherent lines, rolls back a parent insert after line-transport failure, and exercises the legacy parent's one-line creation and replay. It does not claim real Prisma-driver interoperability, HTTP authentication, multi-connection concurrency, real PostgreSQL, a provider ceremony, browser/mobile transport or production activation. PGlite's substrate is the repository's canonical replay stub, not a live Supabase stack.

### Break-and-restore proof

Removed only `validateInvoiceCreate(items, invoiceData.status);` from the in-lane `backend/src/finance/invoice-create-serialized.helper.ts:209`; ran the same J106 command. EXPECTED failure (exit 1):

    AssertionError [ERR_ASSERTION]: The validation function is expected to return "true". Received false
    ConflictException: client_request_id was already used for a different invoice payload
    Test Suites: 1 failed, 1 total
    Tests:       1 failed, 1 total

Without the line guard, the incoherent-line case falls through to keyed replay conflict (409), rather than the required pre-write validation refusal (400). Restored the guard, then the separate restored passing command above completed all assertions. `git diff --exit-code -- backend/src/finance/invoice-create-serialized.helper.ts` also returned exit 0. No assertion was removed to obtain the pass.

### Current route/admission proof

From `backend/`:

`DOTENV_CONFIG_PATH=/dev/null nice -n 10 pnpm exec jest --runTestsByPath src/finance/module-build-finance-admission.spec.ts --maxWorkers=3`

    Test Suites: 1 passed, 1 total
    Tests:       18 passed, 18 total
    Ran all test suites within paths "src/finance/module-build-finance-admission.spec.ts".

Uncatalogued compiled bindings use the real ReleaseOperationGuard's `404 RELEASE.OPERATION.DISABLED`. Absent speculative creator bindings use the existing unregistered-route refusal, with `This operation is not available.` (the helper is asserted; this test is not a new HTTP adapter proof). Obligation create/resume are already typed: ReleaseOperationGuard defers, but the admission guard without installed release authority returns 503 `RELEASE_AUTHORITY_UNAVAILABLE`. Typing is not activation. The tests do not assert the false claim that every finance path lacks a catalogue entry.

### Existing published-policy issue/resume callers

From `backend/`:

`DOTENV_CONFIG_PATH=/dev/null nice -n 10 pnpm exec jest --runTestsByPath src/finance-collection/obligations/obligation-batch-issue.fr-019.spec.ts src/finance-collection/obligations/obligation-batch-resume.us-19-3.spec.ts --maxWorkers=3`

    Test Suites: 2 passed, 2 total
    Tests:       17 passed, 17 total
    Ran all test suites within paths "src/finance-collection/obligations/obligation-batch-issue.fr-019.spec.ts", "src/finance-collection/obligations/obligation-batch-resume.us-19-3.spec.ts".

These are existing unit proofs, not additional real database issuance evidence.

### Lint and registration

From `backend/`:

`nice -n 10 pnpm exec eslint src/finance/module-build-finance-admission.spec.ts src/finance/module-build-finance.J106.repo-contract.test.ts --max-warnings=0 && printf 'PASS: finance changed-file ESLint (2 files, zero warnings)\n'`

Last line: `PASS: finance changed-file ESLint (2 files, zero warnings)`.

From repository root:

`node scripts/check-backend-jest-mount-scope.mjs`

Last line: `PASS: 7072 backend jest specs read only inside backend/ (INV-VERIFY-097)`. Cross-repository migration reads stay in the separately collected `.repo-contract.test.ts`, not canonical backend-only specs.

`node --test scripts/script-tests-registered.test.mjs`

Result lines: `ℹ tests 15`, `ℹ pass 15`, `ℹ fail 0`; last line `ℹ duration_ms 148.910166`. No new script test needs registration.

## Identical-selector module coverage and inherited red

Base was materialized with `git archive b2ccc8539c3b0dac56021865f7f0c7c1436d7992` in `/Users/milton/.hermes/cache/scratch/finance-base.XRRpZQ`, with the same installed node_modules linked. No branch/ref was switched. Final comparable commands differ only in working directory and coverage output directory:

    DOTENV_CONFIG_PATH=/dev/null NODE_OPTIONS=--max-old-space-size=8192 nice -n 10 pnpm exec jest --testPathPatterns='/src/finance/' --testRegex '.*\.(spec|repo-contract\.test)\.ts$' --testPathIgnorePatterns='\.integration\.spec\.ts$' --maxWorkers=3 --coverage --coverageDirectory=/Users/milton/.hermes/cache/scratch/finance-base-coverage-exact --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='finance/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.test.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Run from the scratch base's `backend/`; current command uses the working checkout's `backend/` and `--coverageDirectory=/Users/milton/.hermes/cache/scratch/finance-current-coverage`. This diagnostic threshold argument is the brief's prescribed module comparison, not a changed repository threshold or canonical whole-backend pass.

Both summaries:

    Statements   : 98.79% ( 14825/15006 )
    Branches     : 89.54% ( 8903/9943 )
    Functions    : 98.88% ( 2213/2238 )
    Lines        : 99.08% ( 13696/13823 )

Base: `Test Suites: 1 failed, 370 passed, 371 total`; `Tests:       1 failed, 4943 passed, 4944 total`.
Current: `Test Suites: 1 failed, 372 passed, 373 total`; `Tests:       1 failed, 4962 passed, 4963 total`.
Both last lines: `Ran all test suites matching /src/finance/.`

Both exit 1 solely on the unchanged `backend/src/finance/ledger-settled-invoice.SEC-045-046.http.spec.ts:119` statement test: `Expected: 200`, `Received: 500`. Its file is absent from the diff to base, as are its unchanged HTTP page helper and the restored mutation target. This is INHERITED, not a passing module suite and not repaired in this bounded job. The two new files' 19 tests pass; production statement/function coverage is unchanged. Changed non-test statements/functions: none; uncovered changed non-test lines: none. Nothing here claims the module percentage meets the canonical whole-backend 99/99/99/81 gate.

Retained host-local diagnostic receipts:

- `/Users/milton/.hermes/cache/scratch/finance-base-coverage-receipt.json`
- `/Users/milton/.hermes/cache/scratch/finance-current-coverage-receipt.json`
- Coverage JSONs in the directories above.

`node /Users/milton/.hermes/cache/scratch/finance-evidence-verify.mjs` reads both actual coverage JSONs, verifies equal source/statement denominators and no coverage drop, compares the inherited failure on both trees, verifies the mutation target against base, and checks changed-path scope. Output:

    PASS: finance statement coverage base=98.79% (14825/15006) current=98.79% (14825/15006); changed non-test lines=0
    INHERITED: unchanged ledger-settled-invoice.SEC-045-046.http.spec.ts:119 expects 200, receives 500 on base and current
    PASS: J106 mutation target restored byte-for-byte to base
    HANDOFF: no new product operations, module registrations or migrations; only finance tests and evidence changed

The scratch verifier/receipts are local diagnostics, not registered release gates or durable canonical receipts.

## Failed attempts and lessons

- Fixture omitted the school profile: `error: non-group organization must have exactly one school profile`. Fixed by inserting organization+school in one transaction in the new persistence test. Cause: fixture construction ignored the deferred ADR-006 topology constraint at `supabase/migrations/20260904210000_school_authorization_scope.sql:265-299`. Earliest class check: full-chain replay and actual constrained fixture transaction; subsequent J106 pass retains the original constraint and verifies both parent writers.
- Fixture omitted required public user names: `error: null value in column "first_name" of relation "users" violates not-null constraint`. Fixed fixture fields to the actual model (`backend/prisma/schema.prisma:8444-8451`); the same real database proof now passes without disabling constraints.
- Initial admission assertion conflated typed catalogue presence with admission: `Received promise resolved instead of rejected` / `Resolved to value: true` for obligation create/resume. Corrected the test to assert both operation-guard deferral and admission-guard refusal, without changing either production guard. Cause boundary: `release-operation.guard.ts:100-109`; earliest class check is now the two explicit typed-route cases. A combined failed attempt also reported a worker teardown warning; the standalone corrected suite with TestingModule cleanup passes without that warning.
- First ESLint attempt had 16 Prettier errors in the new typed-case callback; corrected only that callback formatting. Rerun passed with zero warnings. No suppression was added.
- The initial broad baseline selector `src/finance` also included sibling `finance-collection` and the root finance controller test, and a worker ran out of memory. That baseline diagnostic is not the final comparison. The final matching `/src/finance/` selectors on both trees exclude siblings and use the same explicit heap budget. Both final runs complete and retain the one identical inherited red above. Cause: the brief's unanchored sample selector; class check: identical exact-directory selector and equal coverage source/statement sets in the verifier. No suite exclusion or repository config was changed.
- Shell TMPDIR/cwd did not match the launch description after scratch work. Moved this job's own scratch base to `/Users/milton/.hermes/cache/scratch/`, explicitly set TMPDIR, and returned cwd to the authorized checkout. Subsequent edit paths are absolute and terminal verification commands name their working directory. No other job's files, refs, containers or processes were touched.

## Not run / limits

No Docker, port 8080 service, Supabase start/reset/apply, hosted-provider command, whole backend suite, whole-project typecheck, canonical runner, swagger export or generation was run. No endpoint/DTO/schema/source query changed, so schema/PostgreSQL regression, generated-contract regeneration and endpoint-change censuses were not triggered. Full CI, real PostgreSQL/Prisma-driver proof and production admission remain with the owner lanes. No build completion or release-ready claim is made for a blocked lifecycle.

## Structured handoff

```json
{
  "verdict": "PARTIAL",
  "jobs_built": [
    {
      "id": "J106",
      "delivery": "Q3 verification delivered; cancel/reclassify missing standalone creator, preserve parent writers",
      "tests": [
        "backend/src/finance/module-build-finance.J106.repo-contract.test.ts: 1 passed",
        "backend/src/finance/module-build-finance-admission.spec.ts: 18 passed",
        "existing obligation issue/resume specs: 17 passed"
      ]
    }
  ],
  "rows_not_built": [
    { "id": "J100", "why": "No approved legacy plan-to-offer/currency mapping; no reinterpretation of stored prices or accepted terms authorized." },
    { "id": "J109", "why": "Q4 needs evidence-backed legacy school/currency backfill and order-to-commitment linkage; stored-row relinking/backfill is forbidden here." },
    { "id": "J110", "why": "Q4 needs supplier ownership/import provenance and school/contact-retention mapping before a legacy reader/maintenance swap." },
    { "id": "J175", "why": "Owner-only purpose, custody, currency/version and retirement/retention decision; no ACTIVE funds or publication authority invented." },
    { "id": "J196", "why": "Explicitly NOT BUILT: needs the owner; no provider decision ceremony/grants created." }
  ],
  "catalogue_entries_needed": [],
  "module_registration_needed": [],
  "migrations": [],
  "follow_ups": [
    "Orchestrator: reclassify J106 in the shared audit; no standalone invoice_items CRUD is needed.",
    "Owner: supply/review J100 legacy commercial denomination and mapping; separately authorize any stored-data reconciliation.",
    "Owner/procurement: supply/review Q4 legacy supplier/order school/currency/contact/commitment mappings before implementation that changes stored records or reader authority.",
    "Owner/institution: decide J175 fund custody/purpose/retirement and J196 provider-operation authority before their lifecycles are built.",
    "Shared verification owner: repair the inherited ledger statement HTTP fixture failure independently; run the canonical whole-backend and real-PostgreSQL legs on the assembled tree."
  ]
}
```
