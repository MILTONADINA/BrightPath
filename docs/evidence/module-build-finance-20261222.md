# Finance continuation — J175/J196 backend governance (round 2)

OUT-OF-LANE / INCOMPLETE: shared grant/catalogue/error-contract registration,
module registration, canonical generated clients, portal/native screens, crypto
inventory refresh and owner migration/PostgreSQL verification remain. The HTTP
adapter and DTO are also not delivered. Verdict: PARTIAL, not a completed vertical
journey, release approval, code convergence or production activation.

Base: `fbb2ec23aa` on `feature/module-build-finance-20261222`.
The current continuation supersedes the old owner-gated J175/J196 disposition
below: A1–A4 now authorize the mechanism, with school-supplied values and an
institution-named independent approver. The prior J106 receipt remains historical;
its existing tests also ran in this session's identical-selector module comparison.

## Assigned order and authority

- J100: not built, as the continuation explicitly assigns the replacement price list
  elsewhere; no legacy plan mapping is performed.
- J106: accepted as no gap; parent-owned invoice-line writers are preserved.
- J109, J110: not built, as the continuation reserves stored-order/supplier
  reconciliation to the supervisor. No stored record is rewritten.
- J175: backend mechanism built under A1/A2/A3/A4; school-authored exact fund rules
  (purpose, currency, custody reference and retirement-rule reference), immutable
  drafts/publications, independent publication, pinned policy version and linked
  retirement. A missing/mismatching/expired/retired policy refuses publication
  with `FINANCE.GOVERNANCE.NOT_AVAILABLE`. Newly governed fund allocations consult
  current publication and refuse a retired/expired/superseded snapshot.
- J196: the same mechanism for school MONEY operations only. Exact operation,
  provider/product/account/environment/country/currency plus custody/retirement
  references are school inputs, never defaults. UNKNOWN is stored distinctly but
  creates no usable provider decision. The existing exact-decision and redacted
  gateway readers reject newly governed retired decisions. No credential intake,
  provider SDK call, platform-subscription terms, messaging or identity writer is
  added.

Policy values are never seeded by product code. Publication checks the persisted
immutable drafter, not a caller's subject assertion; self-approval returns the
registered `FINANCE.SEPARATION_OF_DUTIES`. Missing exact school grants return the
registered `OPERATION.NOT_PERMITTED`; denial logs omit identifiers and payloads.
The school administrator/operator labels confer no lifecycle approval power.

Pattern citations: `backend/src/finance/fee-policy-publish.service.ts:110-165`
(serialized independent immutable publication with transactional audit),
`backend/src/finance/fee-policy-publish.helper.ts:11-25,61-92` (independence and
frozen copies), and `backend/src/auth/role-grants/role-grant-issue.helper.ts:30-37,77-125`
(existing non-self school grant issuer/store). The generic issuer at
`backend/src/auth/principal-capabilities.service.ts:101-108` requires catalogued
operations; the new exact family operations are absent from its shared metadata.
Per A2 the lifecycle is tested with synthetic grants in the existing access_grants
store, not with an invented issuer or an expanded first-school role catalogue.
A6 is retained: there is no new mounted binding or release activation.

Applicable existing guarantees: INV-TENANCY-001/002 (explicit scope),
INV-TENANCY-030 (RLS/immutable retained history), INV-AUTHZ-048 (registered
finance 403 codes), feature 48 FR-005/FR-006 and the continuation's A1–A6.
No new invariant clause or baseline is authored in this bounded lane.

## Files and persistence

- `backend/src/finance/finance-governance.service.ts`: immutable draft/replay and
  transactional publication entry point; intentionally unregistered.
- `finance-governance-contract.helper.ts`: closed mechanism families, validation,
  exact school-rule comparison and stable unavailable/conflict/invalid refusals.
- `finance-governance-store.helper.ts`: existing grant/revocation reads, live-school
  predicates, school row lock, current-version resolution and consumer fence.
- `finance-governance-publish.helper.ts`: CAS-style predecessor check, policy
  capture, new fund/provider snapshot and shared `writeAuditWithFact` writer.
- Existing `restricted-fund-allocation.helper.ts`, `provider-operation-store.helper.ts`
  and `gateway-operation-admission-status.helper.ts`: apply that fence to new
  linked snapshots. Existing unlinked records are not mapped or reinterpreted;
  their pre-existing reader semantics remain, explicitly not a legacy-conformance
  or migration-completion claim.
- `backend/prisma/schema.prisma`: additive lines only. New draft/version models,
  nullable governance links and a scoped fund identity key.
- `supabase/migrations/20261222122000_finance_governance_publication.sql`: new
  tables/indexes/columns only; scoped composite history/target FKs, RLS, direct
  client revocation and raising UPDATE/DELETE/TRUNCATE guards. No existing
  migration or stored row is changed. Migration review declarations and restore
  notes belong to the owner and are not authored here.
- `backend/src/finance/finance-governance.spec.ts` and
  `module-build-finance.governance.repo-contract.test.ts`: focused behaviour and
  full-chain product-writer proof respectively.

The PGlite proof uses a narrow SQL-backed Prisma transport, real product service
and shared audit writer; only identity/school/grant prerequisites are fixtures.
It is not Prisma-driver, real PostgreSQL, independent-connection concurrency,
HTTP/BFF/client transport, provider ceremony or production proof. Real fund and
provider output rows are read back. Audit failure rolls back both publication
and a newly inserted fund snapshot. Policies/decisions are append-only with
actor, reason, effective window and evidence/provenance references; corrections
supersede, and previous fund purpose/policy history is retained.

## Executed evidence in this session

Prerequisite (root):
`python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && CI=true DOTENV_CONFIG_PATH=/dev/null nice -n 10 timeout 300 pnpm install --frozen-lockfile --prefer-offline`

Output: `Lockfile is up to date, resolution step is skipped`; `Already up to date`;
last line `Done in 2m 22.7s`. Ignored Prisma client generation also ran explicitly
before tests. DOTENV_CONFIG_PATH was /dev/null, and no hosted command or Docker
command was run. Heavy commands were memory-guarded, niced, with <=3 Jest workers.

### Real product writer / final restored database pass

From backend:
`DOTENV_CONFIG_PATH=/dev/null nice -n 10 pnpm exec jest --config jest.repo-contract.config.js --runTestsByPath src/finance/module-build-finance.governance.repo-contract.test.ts --maxWorkers=3`

Final output:

    J175/J196 chain replay: PASS migrations=736 failures=0 schema_mismatches=0
    J175 fund lifecycle: PASS real publication, pinned policy N, append-only retirement, preserved original purpose and replay conflict
    J196 provider lifecycle: PASS exact MONEY decision, UNKNOWN never admitted, retirement removed admission in both finance readers
    J175/J196 immutable history: PASS UPDATE DELETE TRUNCATE and direct authenticated read refused; RLS enabled
    J175/J196 recovery: PASS audit failure rolled back publication; revoked school-named approver refused
    Test Suites: 1 passed, 1 total
    Tests:       1 passed, 1 total
    Ran all test suites within paths "src/finance/module-build-finance.governance.repo-contract.test.ts".

No test-only insert substitutes for fund or provider publication. The test also
refuses an administrator who has no exact grant, foreign tenant, sibling school,
self approval, no policy and changed-intent replay. Version N+1 changes later
publications only; a fund already evaluated under N retains its N reference, and
its later retirement still records N.

### Mutation / restore

Eight independent temporary source mutations inverted family validation, school
existence, school-named grant, self approval, required policy, expected predecessor,
current snapshot and CLEAR/UNKNOWN admission. Each ran the corresponding targeted
`finance-governance.spec.ts` case with `--maxWorkers=3 -t <case>` and exited 1:

    Test Suites: 1 failed, 1 total
    Tests:       1 failed, 9 skipped, 10 total

For self approval and missing-grant/school/policy mutations the actual failure was
`Received promise resolved instead of rejected`. The 9 non-selected cases in a
targeted run are Jest's selector accounting, not added skip annotations. All code
was restored via inverse patches. The subsequent full finance selector below
executes all 10 cases and confirms them passed.

A ninth mutation changed only the new migration's raising append-only function to
`RETURN NEW;`; the same database command above exited 1 with:

    AssertionError [ERR_ASSERTION]: Missing expected rejection.
    Test Suites: 1 failed, 1 total
    Tests:       1 failed, 1 total

The raising function was restored via inverse patch; the separate final database
pass above then completed all assertions, including the strengthened real-fund
rollback proof. The migration now contains the original raising guard.

### Identical-selector coverage and inherited red

Base materialized with `git archive fbb2ec23aa` at
`/Users/milton/.hermes/cache/scratch/finance-r2-base.tR6Cmv`, using the same installed
modules; no ref was switched. Both runs use precisely this selector and coverage
inputs (working directory and output directories are the only differences):

    DOTENV_CONFIG_PATH=/dev/null NODE_OPTIONS=--max-old-space-size=8192 nice -n 10 pnpm exec jest --testPathPatterns='/src/finance/' --testRegex '.*\.(spec|repo-contract\.test)\.ts$' --testPathIgnorePatterns='\.integration\.spec\.ts$' --maxWorkers=3 --coverage --coverageDirectory=<scratch-output> --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='finance/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.test.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}' --json --outputFile=<scratch-receipt>

The prescribed diagnostic threshold argument does not change repository floors,
configs or baselines. Base output directory: `finance-r2-base-coverage`, receipt
`finance-r2-base-receipt.json`; current: `finance-r2-current-coverage` and
`finance-r2-current-receipt.json`, all under /Users/milton/.hermes/cache/scratch.

Base text summary:

    Statements   : 98.79% ( 14825/15006 )
    Branches     : 89.54% ( 8903/9943 )
    Functions    : 98.88% ( 2213/2238 )
    Lines        : 99.08% ( 13696/13823 )
    Test Suites: 1 failed, 372 passed, 373 total
    Tests:       1 failed, 4962 passed, 4963 total

Final current text summary:

    Statements   : 98.8% ( 15014/15195 )
    Branches     : 89.71% ( 9079/10120 )
    Functions    : 98.89% ( 2236/2261 )
    Lines        : 99.09% ( 13871/13998 )
    Test Suites: 1 failed, 374 passed, 375 total
    Tests:       1 failed, 4973 passed, 4974 total

Both exit 1 solely on unchanged
`ledger-settled-invoice.SEC-045-046.http.spec.ts:119`: `Expected: 200`,
`Received: 500`. It is absent from the diff and fails identically on base. The
continuation explicitly assigns this inherited red elsewhere; it is not chased
and the finance suite is not reported green. The final command's last line:
`Test results written to: ../../../../../.hermes/cache/scratch/finance-r2-current-receipt.json`.

The newly delivered unit file passes 10/10 and repository proof 1/1. The existing
registered-refusal contract passes 12/12 after the fix below. A local evidence
analyzer reads both real coverage JSONs and Jest receipts, checks changed source
lines/functions and unchanged inherited failure, verifies scope/additive schema,
and compares coverage without rounding the pass decision:

`node "$HOME/.hermes/cache/scratch/finance-r2-evidence-audit.mjs"`

    PASS: finance statement coverage base=98.79% (14825/15006) current=98.81% (15014/15195); no decrease
    PASS: changed source coverage statements=194 functions=28 uncovered_changed_lines=0
    PASS: finance-governance.spec.ts 10/10 tests
    PASS: module-build-finance.governance.repo-contract.test.ts 1/1 tests
    PASS: finance-forbidden-code.contract.spec.ts 12/12 tests
    INHERITED: unchanged ledger-settled-invoice.SEC-045-046.http.spec.ts:119 Expected: 200 / Received: 500 on base and current

The exact computed current ratio rounds to 98.81%; Jest truncates its text summary
to 98.8%. Neither is a canonical whole-backend 99/99/99/81 pass. The analyzer and
receipts are host-local diagnostics, not registered release gates.

### Type, lint, source guards

Scoped only, from backend:
`DOTENV_CONFIG_PATH=/dev/null NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 pnpm exec tsc --noEmit --incremental false --project "$HOME/.hermes/cache/scratch/finance-governance-tsconfig.json"`
followed by `DOTENV_CONFIG_PATH=/dev/null nice -n 10 pnpm exec prisma validate`.
The scratch config extends backend/tsconfig.json with only the seven changed
production source files as roots; this is not a whole-project typecheck/build.
Last line: `PASS: scoped finance governance TypeScript and Prisma schema validation`.
Prisma output: `The schema at prisma/schema.prisma is valid 🚀`.

Changed-file ESLint (all nine changed backend TypeScript files, from backend,
`nice -n 10 pnpm exec eslint <those exact files> --max-warnings=0`):
`PASS: finance changed-file ESLint (9 files, zero warnings)`.

Root scoped checkers:

- `node scripts/check-tenancy-invariants.mjs --selftest`: `selftest OK: 38 probe and ratchet cases hold`.
- `node scripts/check-tenancy-invariants.mjs`: `tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9287 tenant-scoped calls scanned` (exit 0; no baseline edit).
- `node scripts/security-inventories.mjs --check`: exit 1, `docs/security/inventories/crypto-inventory.json is stale: run node scripts/security-inventories.mjs --write`. Not repaired across the strict lane/shared-generated-file boundary; owner review/refresh is required.
- `node scripts/check-backend-jest-mount-scope.mjs`: `PASS: 7073 backend jest specs read only inside backend/ (INV-VERIFY-097)`.
- `node --test scripts/script-tests-registered.test.mjs`: `ℹ pass 15`, `ℹ fail 0`; last line `ℹ duration_ms 447.870625`.
- `git diff --check`: exit 0.

The job explicitly forbids Docker. Therefore
`bash scripts/run-r124-finance-postgres-regression.sh` is NOT RUN, not passed,
and remains an owner integration prerequisite despite the generic schema rule.
No whole backend suite, whole-project typecheck, deployment, migration apply to
any stack, hosted Supabase/Vercel/Stripe contact, commit signing or push occurred.

## LESSONS / retained failed attempts

- Schema comparison called the existing helper with `.models` instead of its full
  result: `TypeError: expected.models is not iterable`. Fixed the new proof's call;
  cause: local adapter misuse, not the canonical helper. Earliest class check:
  full-chain schema comparison now asserts zero mismatches and passes.
- Real audit write omitted required status: `error: null value in column "status" of relation "audit_logs" violates not-null constraint`.
  Fixed BOTH draft and publication payloads with explicit `status: 'success'`;
  cause: the new call sites omitted the pattern's field. Unit assertions check
  that field and full-chain writes pass; no constraint/default was weakened.
- SQL-backed audit adapter returned sequence text, not Prisma bigint:
  `DomainException: The required audit fact could not be recorded`. Fixed its
  head projection with BigInt; cause: incomplete transport representation. Real
  chained audit appends and rollback now execute, not a fake audit success.
- TRUNCATE first hit an FK fence rather than the intended trigger:
  `error: cannot truncate a table referenced in a foreign key constraint`.
  Changed the probe to TRUNCATE CASCADE on the isolated in-process database;
  both trigger refusals and the removed-guard expected failure now prove the
  retained-history class. No assertion was removed.
- Authenticated probe's unqualified relation hid schema authorization:
  `error: relation "finance_governance_versions" does not exist`. Qualified
  public.finance_governance_versions; direct-read permission refusal now passes.
- Synthetic revocation omitted its explicit timestamp:
  `error: null value in column "revoked_at" of relation "access_grant_revocations" violates not-null constraint`.
  Fixed only the synthetic seed; subsequent real grant read refuses it.
- First ESLint found 9 no-base-to-string errors. Fixed the class by using the
  validated governanceText accessor, not String(object) or a suppression. Scoped
  compile, second ESLint and restored writer proof pass.
- First current module comparison found two new unregistered 403 codes in
  `finance-forbidden-code.contract.spec.ts`. Fixed BOTH authorization paths to
  existing registered finance errors; kept the existing scanner/assertions.
  Subsequent identical module selector has only the inherited ledger failure
  and that contract passes 12/12. A fuzzy patch briefly changed a test object's
  wrapper; its diff was reviewed and corrected before running tests.
- One new changed statement initially lacked coverage (monotonic effective-from
  refusal). Added a direct stale scheduled-version case. Final changed-source
  coverage reports zero uncovered changed statements/functions.
- Crypto inventory became stale from new identifier-generation call sites.
  The existing earliest class checker refuses it; strict lane ownership prevents
  this worker's refresh. This anomaly remains explicitly unresolved for the
  shared inventory owner, never hidden by a baseline or inventory edit.

## Current structured handoff

```json
{
  "verdict": "PARTIAL",
  "jobs_built": [
    {
      "id": "J175",
      "delivery": "Backend policy/draft/independent publication/retirement mechanism and new-fund consumer fence; not an end-to-end shipped journey",
      "tests": [
        "finance-governance.spec.ts: 10/10",
        "module-build-finance.governance.repo-contract.test.ts: 1/1"
      ]
    },
    {
      "id": "J196",
      "delivery": "School-scoped MONEY provider-decision mechanism, UNKNOWN state and retirement-aware finance readers; no provider contact or release activation",
      "tests": [
        "finance-governance.spec.ts: 10/10",
        "module-build-finance.governance.repo-contract.test.ts: 1/1"
      ]
    }
  ],
  "rows_not_built": [
    {
      "id": "J100",
      "why": "Excluded by continuation: platform price-list replacement owns this; legacy plans-to-offers mapping would reinterpret stored rows."
    },
    {
      "id": "J106",
      "why": "Accepted as no gap by continuation; predecessor parent-owned creators retained. No duplicate lifecycle added."
    },
    {
      "id": "J109",
      "why": "Excluded by continuation: legacy school/currency/order-to-commitment reconciliation moves stored rows and needs the supervisor."
    },
    {
      "id": "J110",
      "why": "Excluded by continuation: supplier ownership/contact/provenance reconciliation moves stored rows and needs the supervisor."
    },
    {
      "id": "J175/J196 integration",
      "why": "No HTTP/DTO adapter, registered service, generated contract or screen delivered. Grant issuer lacks these closed operation entries. These lifecycles are not end-to-end complete."
    },
    {
      "id": "J196 non-MONEY",
      "why": "Messaging and identity consumer changes are outside this school-finance lane; no new decisions in those families are produced."
    }
  ],
  "catalogue_entries_needed": [
    "finance.governance.fund_policy.draft",
    "finance.governance.fund_policy.publish",
    "finance.governance.provider_policy.draft",
    "finance.governance.provider_policy.publish",
    "finance.governance.fund.draft",
    "finance.governance.fund.publish",
    "finance.governance.provider.draft",
    "finance.governance.provider.publish"
  ],
  "module_registration_needed": [
    "Register FinanceGovernanceService through the shared module owner only after its reviewed HTTP/DTO and capability bindings exist; shared module registration was not edited."
  ],
  "migrations": [
    "supabase/migrations/20261222122000_finance_governance_publication.sql"
  ],
  "follow_ups": [
    "approver_grant_issuer: register the exact family operations in the existing grant issuer; only a current school administrator issues to another person; no bootstrap issuer was invented.",
    "HTTP/DTO adapter, validated response projections, catalogue/admission bindings and canonical OpenAPI/TypeScript/Dart generation remain before client use. New custom governance conflict/invalid/unavailable codes need shared error-contract registration before exposure.",
    "Portal/native policy/fund/provider management screens, accessible loading/empty/error/not-available states and transport proof remain outside this delivery.",
    "Owner must canonically review/refresh docs/security/inventories/crypto-inventory.json for the new identifier-generation sites; strict worker lanes leave it unchanged.",
    "Migration owner regenerates review declarations/restore notes and runs R124 real PostgreSQL plus assembled-tree canonical checks; Docker was explicitly prohibited here.",
    "Legacy rows with no governance link retain their pre-existing reader semantics; no legacy fund/provider records were mapped or re-evaluated. Any transition of those stored rows requires supervisor review before activation.",
    "Shared verification owner retains the inherited ledger-statement HTTP failure; this worker did not change or chase it."
  ]
}
```

## Prior job receipt — historical, not this session's commands

The original record below is preserved as provenance. Its owner-gated J175/J196
and mapping follow-ups are superseded ONLY as stated in the continuation above.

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
