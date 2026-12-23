OUT-OF-LANE: backend/src/app.module.ts and subscriptions/lifecycle module exports need integration-owner wiring; trial guard/snapshot enforcement, published prices, enrolment and provider evidence need their owners' port bindings. Legacy jobs J108, J111-J115 and J201 are NOT closed by this change.

# Platform billing periods — practice-only handoff, 2026-12-22

Verdict: PARTIAL. This is an exercised persistence/domain implementation, not an admitted route, a running scheduler integration, a released invoice issuer, or a claim of production readiness. No release catalogue, generated projection, signed receipt, existing migration or lifecycle implementation was edited. The only migration authored is 20261222194000_platform_billing_period_snapshots.sql.

## Authority and reconciliation

The assigned prompt's 2026-12-22 orders control this practice build. The older billing inventory's G02 prices (KES 50 / 5,000 and USD 1 / 75) are superseded, NOT implemented. Current acceptance fixtures assert KES 100 / 7,500 per term; Africa USD 0.80 / 60 per term; elsewhere USD 2 / 100 per month. These amounts are test data, not production constants or a newly activated price list. The published-price producer remains a port.

Design inputs: BLUEPRINT.md:732-734,749-769 (no implicit activation; retained rights); features/feature-93-workflow-account-release-recovery.md:459-477 (exactly one term/intent; evidence and minimum rights); PLATFORM_INVARIANTS_SPEC.md:3968-3986 (bounded period evidence). The signup trace's payment/activation, initial-session and retention gaps are not turned into release permission by this job.

Inventory E01: immutable school/period price and enrolment snapshots. E02: integer multiplication/max and the existing server ISO exponent table via finance-adjustments/finance-adjustments-money.helper.ts:102, not floating point or a new exponent table. E03: bind period, existing term/intent/effect and exact verified evidence. E04: revision-fenced standing port with cache/guard contract; the actual allowlist/guard binding is still outside this lane. E05: no fee-provider/Edge money writer was reused or retired here. E06: invoice number is persisted once, with a clearly labelled practice-only reservation; legal transactional series is still an owner decision.

Existing implementation reused, not reimplemented:
- backend/src/subscriptions/lifecycle/saas-renewal.service.ts:51 creates/converges the canonical term and collection intent.
- backend/src/subscriptions/lifecycle/saas-collection.service.ts:44 reconciles the canonical collection intent.
- backend/src/subscriptions/lifecycle/saas-lifecycle-store.helper.ts:128 supplies their existing transaction-bound audit writer.
- backend/src/common/guards/subscription.guard.ts:72,112-169 is NOT changed or claimed to enforce the new retained-rights standing yet.

No new production policy, publication authority, school-named approver family, tax rate, calendar, provider account, export dataset or release admission is invented. A1/A4/A6 are applied as immutable inputs, missing-input refusal, no reevaluation of existing periods, and no release activation. No existing rows are imported/mapped/backfilled (A5).

## Built by numbered point

1. Billing period and frozen invoice facts

backend/src/platform-billing/billing-period.service.ts:54 serializes opening on the existing tenant_subscription row, verifies tenant plus active leaf school and a one-school/subscription binding, then persists the immutable period/invoice and opened audit fact together. schoolId in this contract is organizations.id (the ADR-006 leaf), NOT the schools profile id. The server-derived scope port supplies the billed country and initial PAID-school boundary. It must not fabricate a boundary for an unpaid/trial school.

The snapshot retains plan, price version, region-map version/region/country, distinct active-student count, cutoff, count-source version/evidence, period boundaries, calendar version, integer rate/minimum/currency, explicit undetermined tax with null rate, computed integer amount, invoice number and practice marker. No mid-period recalculation occurs. New count/price snapshots are obtained only for the next period. Dates must be canonical offset-explicit UTC ISO strings. No client amount or currency is accepted by the orchestrator.

Persistence: platform_billing_accounts, platform_billing_periods, platform_billing_period_events and platform_billing_standing_revisions. Composite FKs preserve tenant/school/subscription scope; unique subscription/start and invoice-number indexes prevent duplicate periods/invoices. JSON CHECKs bind snapshot scope, dates, exact count/cutoff and max(rate*count,minimum) to the persisted period. History refuses UPDATE, DELETE and TRUNCATE. Events carry the automatic job actor and server recorded_at.

2. Country term calendar and monthly boundaries

billing_term_calendars is an immutable, RLS-enabled platform control-plane table, intentionally seeded EMPTY. A term-period opening requires a published matching country/start boundary, otherwise BILLING_TERM_CALENDAR_UNPUBLISHED. The published version and end are frozen. Monthly periods need no calendar and clamp UTC month ends correctly, including leap years. No universal African term or guessed end is supplied.

3. Exactly one immutable practice invoice per period

The invoice is the immutable invoiceNumber + price/count/tax/amount snapshot embedded in the unique period row, not a second mutable invoice ledger. InvoiceNumberPort reserves by period id. PracticeInvoiceNumbers returns PRACTICE-ONLY-<period-id>; the database also requires the practice marker/prefix. Replays return the same persisted invoice. Legal seller/series/tax documents, PDF and a bridge to legacy subscription_invoices issuance are NOT claimed.

4. Renewal, missed renewal, verified recovery

SaasBillingLifecycleAdapter delegates the frozen term to the existing SaasRenewalService and verified evidence to the existing SaasCollectionService. It neither implements another charge engine nor infers settlement from invoice/browser state. Frozen period id is the canonical renewal intent id; stored renewal_linked facts retain term/collection/effect identifiers. A lost response resumes the same frozen facts; an unresolved previous handoff prevents opening another period.

BillingPeriodService.tick is an entry point for the EXISTING scheduler, not another cron. It opens the next due period and refreshes standing. One invocation advances at most one overdue period; the integration owner must schedule catch-up retries, not assume arbitrary backlog catch-up in one call.

Due unpaid periods persist one in-app reminder (email disabled). Full-access grace ends exactly 14 elapsed server-clock days after the unpaid period start/due instant, then a read_only event retains exportAllowed=true. The standing projection has a durable monotonic revision and validUntil; delayed delivery must not overwrite a newer payment recovery. A paid period cannot grant access beyond its end. VerifiedPayment matches tenant, school, subscription, period, effect, currency, exact minor amount and provider evidence before canonical reconciliation; paid facts are idempotent. A lost standing response is recoverable by refreshing/replaying the durable paid fact. There is no archive/purge/delete-on-nonpayment path.

The returned standing is NOT itself the authorization boundary. Binding it to the trial builder's authoritative operation allowlist and request/guard snapshots, invalidating all caches, and existing scheduler registration remain integration work. Authorised export implementation and email delivery are not supplied here.

5. Tests/proofs

The three unit files exercise region/minimum boundaries (below/equal/above), zero/invalid counts, integer overflow, exact ISO conversion, month ends/leap years, mid-period additions/price changes, missing/published Kenyan calendars, day-14 read-only/recovery, duplicate payment, wrong evidence dimensions, missing/cross-tenant/sibling scope, legal-series refusal, lost renewal/reconciliation/standing responses, expired paid evidence, scheduler idempotency and database rollback/release.

The cross-repository test spawns a Node/PGlite process, replays the complete migration directory, executes the actual new PgBillingDatabase/store/service SQL as service_role, and reads the rows back. The EXISTING feature-93 services are represented by an explicitly labelled transport stub in that test; it asserts their exact received fields and persists the term/intent writes. Their own focused tests were also run separately. This is not a live-provider or real-PostgreSQL contention proof. Backend ordinary Jest specs do not read outside backend/; only the *.repo-contract.test.ts supplies the whole-chain paths.

## Tests and exact session results

Before tests: CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline
Result line: Already up to date

Final current module command (from backend; TMPDIR explicitly set to /Users/milton/.hermes/cache/scratch):

    nice -n 10 npx jest src/platform-billing --testRegex='.*(\.spec\.ts|\.repo-contract\.test\.ts)$' --maxWorkers=3 --passWithNoTests --coverage --coverageDirectory="$TMPDIR/cov-platform-billing-current" --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='platform-billing/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Final output lines:
    Statements   : 100% ( 218/218 )
    Branches     : 100% ( 113/113 )
    Functions    : 100% ( 50/50 )
    Lines        : 100% ( 206/206 )
    Test Suites: 4 passed, 4 total
    Tests:       22 passed, 22 total
    Ran all test suites matching src/platform-billing.

Files: billing-period-policy.spec.ts; billing-period.service.spec.ts; billing-adapters.spec.ts; billing-persistence.repo-contract.test.ts. This selector collects both *.spec.ts and *.repo-contract.test.ts and no integration/database suite was excluded to hide new code. Coverage JSON is /Users/milton/.hermes/cache/scratch/cov-platform-billing-current/coverage-final.json. All statements/functions in all eight new non-test TypeScript files are covered by asserting tests; no uncovered changed statements/functions remain. Child-process SQL coverage is behavioural persistence evidence, not substituted into Istanbul coverage.

Base comparison: git archive a8ab815ae7a6b6dc0c274578aa8a787c3f54ba83 backend into /Users/milton/.hermes/cache/scratch/billing-base.5Yhnfd, then the IDENTICAL selector/collection flags above, changing only coverageDirectory to cov-platform-billing-base. This module does not exist on the base. Its real output was:
    No tests found, exiting with code 0
    Statements   : Unknown% ( 0/0 )
    Branches     : Unknown% ( 0/0 )
    Functions    : Unknown% ( 0/0 )
    Lines        : Unknown% ( 0/0 )
There is no numeric base-module percentage to compare; do not call the base a 0% passing module. Current added code is 100% covered. No floor, baseline, Jest config or repository exclusion was edited.

Existing service regression command:
    nice -n 10 npx jest src/subscriptions/lifecycle/saas-renewal.us-93-4.spec.ts src/subscriptions/lifecycle/saas-collection.fr-012.spec.ts --maxWorkers=3
    Test Suites: 2 passed, 2 total
    Tests:       11 passed, 11 total
    Ran all test suites matching src/subscriptions/lifecycle/saas-renewal.us-93-4.spec.ts|src/subscriptions/lifecycle/saas-collection.fr-012.spec.ts.

Targeted type check (NOT whole-project tsc):
    nice -n 10 npx tsc --noEmit --incremental false --skipLibCheck --strict --target es2023 --module commonjs --moduleResolution node --esModuleInterop --experimentalDecorators --emitDecoratorMetadata src/platform-billing/*.ts
    BILLING TARGETED TYPES: PASS

Backend ESLint:
    nice -n 10 npx eslint 'src/platform-billing/*.ts' --max-warnings=0
    BILLING ESLINT: PASS
Runner syntax also checked with node --check src/platform-billing/billing-persistence-runner.mjs.

Prisma schema-only validation (explicit scratch config with no dotenv import or datasource adapter):
    nice -n 10 npx prisma validate --config /Users/milton/.hermes/cache/scratch/platform-billing-schema-only-1222.mjs
    The schema at prisma/schema.prisma is valid 🚀

Root checks run, without changing baselines/inventories:
    node scripts/security-inventories.mjs --check
    security inventories: current
    node scripts/check-tenancy-invariants.mjs --selftest
    selftest OK: 38 probe and ratchet cases hold
    node scripts/check-tenancy-invariants.mjs
    tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9287 tenant-scoped calls scanned
    node scripts/check-backend-jest-mount-scope.mjs
    PASS: 7074 backend jest specs read only inside backend/ (INV-VERIFY-097)
    node --test scripts/script-tests-registered.test.mjs
    ℹ tests 15
    ℹ pass 15
    ℹ fail 0

No Docker, local Supabase startup/reset, migration apply, whole backend suite, whole-project tsc, full CI mirror, deployed endpoint or live provider was run. scripts/run-r124-finance-postgres-regression.sh explicitly owns a Docker PostgreSQL container (lines 6-12); it cannot be run under this job's explicit no-Docker rule. Required real PostgreSQL concurrency/whole-chain regression remains with the integration verifier. No inherited red is asserted.

Final staged-tree/coverage self-check command:
    python3 /Users/milton/.hermes/cache/scratch/platform-billing-scope-and-coverage-1222.py
    SCOPE_CHECK: 17/17 staged files authorized; correct branch; no unstaged diff
    PRISMA_ADDITIVE_CHECK: original schema unchanged; 60 appended lines
    SOURCE_COVERAGE: 8 files; 218/218 statements; 50/50 functions; uncovered changed lines: none
    SOURCE_CAP: billing-period.service.ts 194/200 lines

## Break-and-restore proofs

All mutations below were temporary and restored; no production mutation switch was added. The persistence runner's mutation input affects only its disposable in-process database.

- Reverse max(rate*count,minimum), refuse existing-period replay, extend grace to 15 days, and guess a missing calendar; run:
      nice -n 10 npx jest src/platform-billing/billing-period-policy.spec.ts src/platform-billing/billing-period.service.spec.ts --maxWorkers=3 --testNamePattern='minimum boundary|freezes current enrolment|fourteen days|refuses Kenya'
  EXPECTED failure: Tests:       9 failed, 7 skipped, 3 passed, 19 total
  Individual evidence: Expected: "750000" / Received: "740000"; BILLING_MUTATION_REPLAY_REMOVED; Received promise resolved instead of rejected (calendarVersion guessed); grace validUntil changed to 2026-01-16 instead of 2026-01-15.
- Remove verified-payment refusal; run:
      nice -n 10 npx jest src/platform-billing/billing-period-policy.spec.ts --maxWorkers=3 --testNamePattern='matches provider evidence'
  EXPECTED failure: Received function did not throw
  Summary: Tests:       1 failed, 12 skipped, 13 total
- Remove release-runtime and scope refusal; run:
      nice -n 10 npx jest src/platform-billing/billing-period-policy.spec.ts src/platform-billing/billing-period.service.spec.ts --maxWorkers=3 --testNamePattern='refuses non-practice|refuses cross-tenant'
  EXPECTED failure: Tests:       2 failed, 17 skipped, 19 total
- Disable the invoice/period immutability trigger only in the disposable replayed database; run:
      BP_BILLING_MUTATION=immutable nice -n 10 npx jest src/platform-billing/billing-persistence.repo-contract.test.ts --testRegex='.*\.repo-contract\.test\.ts$' --maxWorkers=3
  EXPECTED failure: AssertionError [ERR_ASSERTION]: Missing expected rejection.
  Summary: Tests:       1 failed, 1 total

Restored passing run is the final unmutated 22/22 coverage run above. Test-name filters in mutation runs do not add .skip/.only to any file.

## Audit-job disposition (source JSON read, not relabelled)

All seven supplied job rows have empty requirement_rows arrays. They are VERIFY_BEFORE_BUILD candidates for legacy table lifecycles, not numbered requirements for the new period tariff. This build does NOT close those rows by silently creating unrelated legacy admin writers:

- J108 — plan_instances lifecycle: NOT BUILT. New periods freeze an explicit planVersion and canonical feature-93 term, not a legacy plan_instance creation/import. Its cited auth-calendar-billing/owner/finance lanes are outside this job's allowed changes.
- J111 — plan_feature_catalog lifecycle: NOT BUILT. All-modules student billing consumes the published-price port; no new per-feature fee or publisher is invented.
- J112 — plan_parameter_catalog lifecycle: NOT BUILT. No mutable parameter-catalogue authoring or new pricing defaults are introduced.
- J113 — plan_addon_catalog lifecycle: NOT BUILT. No module/add-on surcharge is invented for all-modules pricing.
- J114 — plan_pricing_rules lifecycle: NOT BUILT. Frozen max(rate*count,minimum) consumes a versioned external price list; this is not a governed writer for the legacy rule table. No old rule rows are remapped.
- J115 — subject_catalog lifecycle: NOT BUILT. Academic subject governance is not established by a platform billing tariff and no per-subject charge is invented.
- J201 — subscription_policies lifecycle: NOT BUILT. The ordered practice 14-day grace projection does not publish/edit subscription_policies. That writer, approver grant and migration of legacy policy values are separate work outside this lane.

## ports

- BillingScopePort.resolve: server-authenticated tenant/school lookup; persisted country, subscribed plan and first paid-school period boundary. Reject missing paid evidence; do not use browser country or a trial as paid evidence.
- ActiveStudentCountPort.count: canonical enrolment-store distinct active learners as of the explicit cutoff, with source version/evidence; no future/withdrawn/deleted learners or duplicate sections. Fake in asserting tests; real store binding belongs to the enrolment job.
- BillingPricePort.at: immutable published country/region/rate/minimum/cadence/tax version effective at period start. Fake in tests; real publication/map producer belongs to pricing job.
- InvoiceNumberPort.reserve: durable reservation by period id. PracticeInvoiceNumbers implemented; legal series waits for owner.
- BillingLifecyclePort: concrete SaasBillingLifecycleAdapter implemented against existing renewal/collection services; tests assert exact handoff fields and replay persistence.
- BillingPaymentPort.verify: only provider-verified exact evidence, bound through period/intent/effect/merchant/environment by the payments owner; default returns null, never guessed paid.
- BillingStandingPort.apply: atomic revision compare-and-set, invalidate all subscription/authorization caches, preserve approved read/export/payment/recovery rights, refuse business writes/jobs, and enforce validUntil. The trial builder owns the actual guard/request-snapshot binding; fake CAS proves delayed delivery in unit tests. No fabricated success default.
- BillingDatabase: concrete PgBillingDatabase uses an injected backend-owned pool, transaction/rollback and deterministic connection release. Tests also execute it against a disposable PGlite connection adapter.

UnconfiguredBillingDependencies refuses scope/count/price/standing bindings and returns no verified payment. BillingPeriodService construction refuses any runtime string other than practice. The runtime string must come from server-owned composition, not a caller DTO.

## module_registration_needed

Integration owner: register a practice-only BillingPeriodService factory using the server-owned pool, SaasBillingLifecycleAdapter and named bindings above; make existing SaasRenewalService/SaasCollectionService available through their lifecycle module exports or the existing owning composition. Do not instantiate a second scheduler. Call tick from the existing bounded scheduler, and route verified provider recovery to verifiedPayment. app.module.ts and subscriptions/lifecycle are outside this lane, so neither is edited here.

## catalogue_entries_needed

No route/controller/DTO/release entry was added. Before any future exposure, the owner must catalogue the exact period/invoice read/open, renewal-job, verified-payment reconciliation/standing-refresh, and calendar-publication operations with their actor/capability/school/retained-rights contracts. These are proposed operation purposes, not invented canonical IDs or release grants. The platform control-plane classification/publication authority for billing_term_calendars needs its independent authorization review/catalogue entry. Restore notes and migration review declarations remain owner regeneration work, as directed. Existing first-school admission is unchanged.

## not_built and follow_ups

- Actual enrolment/price/provider/standing bindings, existing scheduler registration and web/native invoice/reminder/read-only screens: integration or other lanes. No runtime end-to-end school signup/renewal claim.
- Early payment during a trial: this entry point only opens a due PAID-school period; before start it refuses BILLING_PERIOD_NOT_DUE. Trial-prepayment reservation, trial expiry and initial activation remain the trial/payments builders' contract.
- Legal invoice/receipt issuance, seller/tax determination, provider settlement/reversal/dispute and legacy subscription_invoices projection: not invented by this practice snapshot. No tax rate assumed.
- Whose term calendar defines each country's school terms, first mid-term period/proration and legal invoice series: owner questions. Until published, term billing visibly refuses rather than guesses.
- Existing SaasCollectionService.applyTermOutcome updates current-period dates from the reconciled term (saas-collection.service.ts:159-168). Integration must prove late settlement of an older term after a newer paid term never regresses authoritative paid-through evidence; no change to that out-of-lane implementation is claimed here.
- Multiple billable schools under one tenant subscription are not represented by the existing tenant_subscription uniqueness model. The new binding refuses a sibling-school/subscription collision rather than silently sharing or cross-charging it. Group billing needs an explicit owner model, not an inferred allocation.
- True concurrent PostgreSQL lock contention, the required R124 Docker regression, canonical whole-backend coverage and final batch gates are not run here. They remain integration-verifier work, not waived gates.
- No legacy catalogue/policy job is marked done; dispositions above must remain on the supervisor ledger.

## LESSONS

anomaly | instance fix | cause | earliest class check | proof

Whole-chain school fixture failed `non-group organization must have exactly one school profile` | create organization and school profile in one transaction | billing-persistence-runner.mjs fixture omitted the pair required by assert_organization_school_pair | complete-chain replay plus normal FK/trigger enforcement, without disabling guards | failed initial persistence run; final 22/22 restored run

Scoped-FK probe hit a date CHECK before its FK | pass the snapshot's exact ISO instants as bound parameters; replace sibling bare-date SQL literals | fixture SQL used timezone-dependent date-only timestamptz input while JSON was UTC | instant() rejects date-only values; the PGlite probe now requires the specific foreign-key refusal, not any generic failure | final unmutated persistence test passed

Overloaded pg mock types produced TS2345 never | use typed async mockImplementation instead of mockResolvedValue on callback-overloaded methods | billing-adapters.spec.ts mock selected the callback overload | targeted tsc includes all new specs/helpers as well as production code | BILLING TARGETED TYPES: PASS after fix

Fixture lint rejected async-without-await and unsafe JSON values | return Promise.resolve and type only fixture JSON projections explicitly | spec-helper is production-typechecked/linted, unlike *.spec.ts | ESLint over every new TypeScript file with zero warnings | BILLING ESLINT: PASS after fix

New application UUID allocation made the crypto inventory stale | allocate the database identity in the same period transaction instead; no cryptographic protection needed | application import created an unnecessary inventory site | unchanged security-inventory gate | initial stale error; security inventories: current after fix

CLI inherited a non-scratch TMPDIR and later retained the scratch base cwd | explicitly set TMPDIR for outputs, move the initial coverage output into scratch, and return to the authorized root before edits | shell state is persistent and differs from the environment snapshot | explicit workdir on checks and exact root/branch/diff checks before commit | base/current evidence paths both under scratch; rejected wrong-cwd patch modified no files

Coverage JSON file-tool read truncated long lines | parse the actual JSON artifact programmatically and inspect every statement/function counter | read_file reports truncated_lines even when line pagination is complete | reject truncated structured input before decoding; this is a tooling follow-up, not a product workaround | complete coverage artifact inspection found no uncovered statements/functions

## Round 2: clauses and criteria (written before the round's tests and code)

OUT-OF-LANE: features/feature-93-workflow-account-release-recovery.md — the job's lane does not include `features/**`, so the clauses below are written here, in that file's FR format, for the spec owner to apply. Their ids are proposals (`PROPOSED-F93-BP-nn`); none is registered and none is an approval.

### Proposed clauses (behaviour no existing clause states)

- **PROPOSED-F93-BP-01** (`BP-SAAS-RENEW-001`): A period amount MUST be `max(rate × distinct active students at the period cutoff, minimum)` in integer minor units of the price version's currency; the tax status is recorded and no rate is assumed; an unverifiable count, price or out-of-range amount MUST refuse with a stable code.
- **PROPOSED-F93-BP-02** (`BP-SAAS-RENEW-001`): The count, price version, region, rate, minimum and currency MUST be frozen when the period is opened; students added and price versions published afterwards apply from the next period.
- **PROPOSED-F93-BP-03** (`BP-SAAS-RENEW-001`): A term-billed period MUST take its boundaries from a published calendar of the school's country and MUST refuse while none is published; a monthly period ends one UTC calendar month later, clamped to the month end.
- **PROPOSED-F93-BP-04** (`BP-SAAS-RENEW-001`): Each period MUST have exactly one immutable invoice number; until the legal series is decided only a marked practice series is accepted.
- **PROPOSED-F93-BP-05** (`BP-SAAS-PAST-DUE-001`): A paid school's unpaid renewal MUST record an in-app reminder, keep full access for 14 days from the due instant, then be read-only with export until a verified payment.
- **PROPOSED-F93-BP-06** (`BP-SAAS-PAST-DUE-001`): Standing deliveries MUST carry an increasing revision and an end of validity, so a delayed delivery cannot replace a newer one.
- **PROPOSED-F93-BP-07** (`BP-SAAS-RENEW-001`): One tenant subscription bills exactly one school; a second school on it MUST refuse.
- **PROPOSED-F93-BP-08** (`BP-SAAS-TRIAL-001`, feature 36 FR-011; `BP-SAAS-RENEW-001`): A school MAY pay early during its trial. The first paid period MUST start at the trial end, never at the payment time; its student count is recorded with the time it was taken; a replay MUST open no second period and record no second payment.
- **PROPOSED-F93-BP-09** (`BP-SAAS-TRIAL-001`, feature 36 FR-011): At trial end without a verified payment the school MUST be read-only with export, with no grace period; a prepared but unpaid first period MUST confer no access.

Source of BP-05, BP-08 and BP-09: the order of 2026-12-22 quoted in the job brief.

### Where built behaviour differs from its nearest clause (owner items, not claimed as covered)

- FR-009 requires a versioned owner-approved past-due policy and says elapsed time alone MUST NOT enter past-due. This build uses a fixed 14 days by the server clock, from the order of 2026-12-22, and there is no policy version. The owner must approve a policy version, or amend FR-009, before any release profile enables it.
- Whether periods keep opening for a school that lapsed after its trial and never paid.
- Whether a first payment made after the trial end buys the period that started at trial end (built today) or one that starts at payment.
- Whose term calendar applies per country, and the legal invoice series (from round 1).
- No "not authorised" route check and no "no approver named" refusal exist: the branch has no route and no operation that needs an approval.

### Numbered criteria

| Criterion | Behaviour | Clause |
|---|---|---|
| C01 | amount and its refusals | PROPOSED-F93-BP-01; feature 93 FR-011 (exact money) |
| C02 | frozen snapshot; changes apply next period | PROPOSED-F93-BP-02; FR-008 |
| C03 | term calendar refusal; month boundaries | PROPOSED-F93-BP-03 |
| C04 | one invoice, practice series only | PROPOSED-F93-BP-04 |
| C05 | one next period, only when due; resumable | FR-007 |
| C06 | only exact verified evidence settles | FR-008 |
| C07 | missed renewal, read-only, recovery | PROPOSED-F93-BP-05; FR-010 |
| C08 | history is never changed or deleted | FR-010, FR-014 |
| C09 | every transition recorded and idempotent | FR-007, FR-009, FR-014 |
| C10 | delayed standing cannot win | PROPOSED-F93-BP-06 |
| C11 | tenant and school isolation | FR-005, FR-006 (`BP-BLUEPRINT-0491-001`) |
| C12 | one school per subscription | PROPOSED-F93-BP-07 |
| C13 | release runtime refused | FR-003, FR-004 (`BP-BLUEPRINT-0488-001`) |
| C14 | unconfigured dependency refused | FR-003 |
| C15 | failed write rolls back | FR-006 (crash before commit) |
| C16 | early payment starts at trial end; replay safe (AC6) | PROPOSED-F93-BP-08 |
| C17 | trial end unpaid: read-only, no grace | PROPOSED-F93-BP-09 |

## Round 2: results

This section supersedes the round-1 statement above that early payment during a trial is not built.

### Criteria to named tests

Files are under `backend/src/platform-billing/`. SPEC = `billing-period.service.spec.ts`, POL = `billing-period-policy.spec.ts`, ADP = `billing-adapters.spec.ts`, TRIAL = `billing-trial-payment.spec.ts`, ISO = `billing-isolation.repo-contract.test.ts`, DB = `billing-persistence.repo-contract.test.ts`. The per-mutation failing and passing lines are in `platform-billing-periods-r2-report.json`.

| Criterion | Tests |
|---|---|
| C01 | POL "counts each %s region at the minimum boundary"; POL "refuses unverifiable counts and overflowing/invalid money instead of rounding" |
| C02 | SPEC "freezes current enrolment and prices, charges additions/new versions only next period" |
| C03 | SPEC "refuses Kenya without a published calendar, ..."; POL "keeps UTC month ends, leap dates and exact integer conversion" |
| C04 | SPEC "refuses cross-tenant/sibling scope, ... legal numbering"; POL "refuses non-practice runtime and every unbound dependency" |
| C05 | SPEC "refuses cross-tenant/sibling scope, ..."; SPEC "recovers lost renewal and standing responses without repricing or duplicate invoices" |
| C06 | POL "matches provider evidence to every frozen dimension before reconciliation"; ADP "passes exact frozen wire fields to existing renewal and collection services" |
| C07 | SPEC "gives fourteen days full access, read-only/export at the boundary, verified payment restores once" |
| C08 | DB "replays every migration and exercises real writes, constraints, RLS and the lifecycle handoff" |
| C09 | SPEC "gives fourteen days ..."; SPEC "freezes current enrolment and prices, ..." |
| C10 | SPEC "gives fourteen days ..." |
| C11 | ISO "reads nothing of a school under another tenant, school or subscription", "numbers terms from the own subscription only", "refuses every operation that reaches into another tenant or school, writing nothing", "reads a term calendar only for the school country"; SPEC "refuses cross-tenant/sibling scope, ..."; DB (browser table grants); ADP |
| C12 | SPEC "refuses cross-tenant/sibling scope, ..." |
| C13 | POL "cannot be constructed in a release runtime"; POL "refuses non-practice runtime and every unbound dependency" |
| C14 | POL "refuses non-practice runtime and every unbound dependency" |
| C15 | ADP "commits successful SQL, rolls back failure and always releases its own connection" |
| C16 | TRIAL "opens the first paid period at the trial end, not at the payment time", "replaying the payment during and after the trial opens no second period", "writes no payment for unverified or mismatched evidence", "refuses early payment outside a trial and keeps the ordinary path due-only"; ISO "stores one early-paid period starting at the trial end and one payment" |
| C17 | TRIAL "gives a prepared but unpaid period no access past the trial end and no grace", "keeps a school with no period full until the trial end, then read-only" |

### What changed

- `openForTrialPayment(tenantId, schoolId)` freezes the first paid period starting at the trial end. The ordinary `open` path still refuses a period that is not due. The scope port supplies `trialEndsAt`.
- The count for an early period is recorded with `learners.countedAt`; `cutoff` stays the period start. No migration or schema change in this round.
- Standing: until the period that follows a trial is paid, access ends at the trial end with no grace.
- Test defect repaired: the round-1 browser-role refusal passed because `authenticated` lacks USAGE on schema `public` in the replayed chain, so it stayed green with the table grant restored. The runner now reads the table grants directly.
- Latent round-1 behaviour, repaired only for the trial case: the standing projection treated any period not yet started as full until its end. No ordinary path can freeze such a period.

### Not proven end to end (AC6 is proven at the port boundary and on the chain with a lifecycle stub)

- `SaasRenewalService` refuses unless the subscription is `active` and the term starts at the previous end (`backend/src/common/graph-workflow-account-release-recovery-policy-helper.ts:283-289`). A subscription in a trial status is refused `STATE_NOT_RENEWABLE`.
- `TenantTrialService.start` writes only `tenant_trials`; it creates no `tenant_subscription` row, and billing refuses without one.
- `SaasCollectionService.applyTermOutcome` (`backend/src/subscriptions/lifecycle/saas-collection.service.ts`) marks the term `cancelled` on a non-active subscription, and on an active one moves `current_period_start/end` to the future term at once. The subscription guard's behaviour during the trial must be checked when this is wired.
- A prepared, unpaid early period keeps the count and price of the day it was prepared; students added before the trial end are charged from the next period.

## Repair round 1 after independent verification (FIX verdict on f98ec0c86a)

Source: `docs/evidence/cloud-verify-billing-periods-r2-report.json` (findings F1-F14) on
`origin/feature/cloud-verify-billing-periods-r2-20261222`. Nothing below admits, enables or activates anything.

### Clauses (written before the code; the owning spec `features/feature-93-workflow-account-release-recovery.md` is outside this lane)

- **BILL-R1 (under FR-007, FR-008, `BP-SAAS-RENEW-001`).** A verified provider charge is never dropped. If the period's canonical collection intent was settled by another charge, the new charge is recorded append-only as an excess charge and refused `BILLING_EXCESS_CHARGE`. The same charge replayed converges.
- **BILL-R2 (under FR-007 "exactly one reconcilable collection intent per term", FR-012).** The collection intent of a billing period cannot be closed `failed`: a declined or cancelled attempt is not the outcome of the term's collection.
- **BILL-R3 (under FR-007, FR-008).** A period is frozen, numbered and invoiced only if canonical renewal would accept its term now; otherwise `BILLING_RENEWAL_<canonical refusal>` and nothing is written.
- **BILL-R4 (under FR-007).** The canonical term number is taken when the term is created, from the canonical terms, so another term cannot strand a frozen period by taking its number.
- **BILL-R5 (under FR-009).** A period whose renewal was never linked is never dunned; the scheduler entry retries the link.
- **BILL-R6 (under FR-010).** A verified payment is recorded for a school that was deactivated or archived after its invoice.
- **BILL-R7 (order of 2026-12-22: a missed renewal gives 14 days of full access; FR-011).** With no unpaid due period, access ends 14 days after the latest billed period ends; after a cancellation it ends with that period. The scheduler entry delivers a standing even when opening refuses.
- **BILL-R8 (INV-VERIFY-013 spirit).** Every billing guard has a test that fails without it.
- **BILL-R9 (under FR-007).** The database refuses overlapping periods of one subscription, a JSON null or non-number count, a non-string rate, minimum, cut-off, count provenance or price and region version, and a standing revision that does not advance.
- **BILL-R10 (order of 2026-12-22: USD 2 per month).** A monthly period keeps the anchor day of the school's first period.
- **BILL-R11 (under FR-008).** One provider reference marks at most one period paid. Port contract: `BillingPaymentPort.verify` returns a `providerRef` that is unique per provider charge and the one `periodId` that charge was made for.

### Criteria to tests

| Criterion | Clause | Finding | Test file |
|---|---|---|---|
| R-AC1 | BILL-R1 | F2 | billing-canonical-handoff.spec.ts, billing-repair.repo-contract.test.ts |
| R-AC2 | BILL-R2 | F3 | billing-repair.repo-contract.test.ts |
| R-AC3 | BILL-R3 | F5 | billing-canonical-handoff.spec.ts, billing-repair.repo-contract.test.ts |
| R-AC4 | BILL-R4 | F5 | billing-canonical-handoff.spec.ts |
| R-AC5 | BILL-R5 | F5 | billing-period-repair.spec.ts |
| R-AC6 | BILL-R6 | F7 | billing-repair.repo-contract.test.ts |
| R-AC7 | BILL-R7 | F8, F1 (standing part) | billing-period-repair.spec.ts |
| R-AC8 | BILL-R8 | F11 | billing-period-repair.spec.ts, billing-repair.repo-contract.test.ts |
| R-AC9 | BILL-R9 | F12 | billing-repair.repo-contract.test.ts |
| R-AC10 | BILL-R10 | F13 | billing-period-repair.spec.ts |
| R-AC11 | BILL-R11 | F14 | billing-period-repair.spec.ts, billing-repair.repo-contract.test.ts |

Not decided here (money rules, left as built): F1 (price and end of a first period that starts inside or between terms), F4 (which count and price an early payer pays), F6 (per-school or per-tenant accounts), F9 and F10 (allocation of payments across unpaid periods). Options are in `docs/evidence/cloud-billing-periods-r2-fix1-report.json`.

## Repair round 2 after re-verification (FIX verdict on 889e1de127)

Source: `docs/evidence/cloud-verify-auto-billing-periods-r2-fix1-report.json` on
`origin/feature/cloud-verify-auto-billing-periods-r2-fix1-20261222`. Nothing below admits, enables or activates anything.

### Clause (written before the code; the owning spec `features/feature-93-workflow-account-release-recovery.md` is outside this lane)

- **BILL-R12 (under FR-008, FR-012; narrows BILL-R1).** A settled collection intent that holds no provider reference (none, or blank: it was settled by hand) is not proof that a verified charge is a second one. The first verified exact charge for that period MUST be recorded as the period's payment, marked that canonical collection held no reference. A different charge afterwards MUST be recorded as excess, also when it arrives while the first is still being applied. Only a settled intent counts: otherwise nothing is recorded as paid and the attempt is refused `BILLING_SETTLEMENT_UNCONFIRMED`.

Residual, not closed by this clause: a hand settlement made with other money (for example a bank transfer) and a later provider charge for the same period cannot be told apart. The marker on the paid event is the only trace, and nothing reads it yet.

| Criterion | Behaviour | Test file |
|---|---|---|
| R-AC12a | hand settlement with no or blank reference, then the verified charge: paid once, no excess, full access after the grace | billing-canonical-handoff.spec.ts, billing-repair.repo-contract.test.ts |
| R-AC12b | a different charge afterwards is excess | billing-canonical-handoff.spec.ts, billing-repair.repo-contract.test.ts |
| R-AC12c | two charges at once with no held reference: one pays, the other is kept as excess | billing-canonical-handoff.spec.ts |
| R-AC12d | an intent that is not settled records no payment | billing-canonical-handoff.spec.ts |
