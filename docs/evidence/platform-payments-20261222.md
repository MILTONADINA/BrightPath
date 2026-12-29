OUT-OF-LANE: scripts/lib/outbound-site-census.mjs and docs/security/inventories/egress-inventory.json retain the R3 egress review/regeneration need; docs/security/inventories/crypto-inventory.json additionally needs canonical regeneration for the R4 random callback correlation. backend/src/app.module.ts, HTTP routes/DTOs, catalogue/activation bindings, migration review declarations, restore notes and real-Postgres verification remain integration-owner work. No release admission is requested.

# Platform payment candidates — 2026-12-22

Current verdict: PARTIAL. The R4 continuation at the end supersedes the historical R2/R3 limitations only where explicitly proved. Independent provider-authenticated M-Pesa financial confirmation remains unimplemented. This remains a dormant practice candidate, not a release path or production receipt. The containing commit is identified in the final git report rather than self-referenced here.

The following sections through the first integration-handoff JSON preserve the R2 record. Their invalid migration prefix, unavailable persistence and earlier test totals are historical, not the current R3 result.

## Authority and source trace

The assigned brief authorizes practice construction for signup gaps G12/G13; its current 30-day trial direction supersedes the trace's older pay-before-open direction for this task. This change does not implement trial timing, rates, activation, or entitlement changes.

The existing collection stack is reused through typed initiation ports, not duplicated: backend/src/finance/subscription-stripe-payment.service.ts:36 and backend/src/finance/subscription-mpesa-payment.service.ts:45 retain their reservation, handoff, retirement and recovery work. The new ports additionally require an explicit sandbox-custody attestation, so an ambient-configured legacy service cannot accidentally satisfy the binding by itself. No concrete attestation binding is delivered here.

The existing collection evidence default at backend/src/tenancy-lifecycle/collection-evidence.port.ts:28 is unchanged. There is no automatic activation bridge to backend/src/subscriptions/lifecycle/saas-collection.service.ts:44. A browser redirect, successful initiation or unsigned callback is never a paid observation in this candidate.

Applied existing clauses: INV-MONEY-002 and INV-MONEY-004 (exact amounts and provider-specific limits); INV-TRUTH-025 (complete provider configuration); INV-CONC-014 and INV-CONC-021 (unknown effects and monotonic observations); INV-SEC-036 (Daraja query/local binding); INV-MONEY-027 (contradictory provider evidence); INV-SEC-230 (generated crypto inventory). No new invariant or lifecycle state was hand-edited into governed specifications.

## Delivery by requested point

1. PARTIAL — One provider interface and coordinator.

   platform-payment-contract.ts defines server-owned quote/reservation inputs, payment scope, provider bindings, observations and required integration ports. platform-payment.service.ts implements collect, callback and reconciliation across provider adapters, checks the tenant/school/payment tuple, admits exactly one provider registration, routes Kenya to M-Pesa and other supported inputs to Stripe, and refuses release-mode execution with PROVIDER_NOT_CONFIGURED. A persistent claim is required before initiating; uncertainty does not blindly reissue a payment.

   Not delivered: real quote/reservation-store binding, concrete initiation/custody bindings, transient Stripe checkout/client-secret projection and recovery to a browser, HTTP routes, Nest module factories and activation wiring. These are remaining implementation, not a request for a key, account or signature.

2. PARTIAL — Stripe and M-Pesa candidate adapters.

   stripe-platform-payment.adapter.ts verifies Stripe's raw-body timestamped v1 HMAC with timing-safe comparison, accepts signature rotation and ignores unsigned debug fields. It verifies account identity, test mode, the stored tenant/invoice/payment metadata, currency, intended amount and amount_received using fresh authoritative reads; stale callbacks do not override current provider state. Stripe's eight-digit amount bound is provider-specific, not imposed on M-Pesa.

   mpesa-platform-payment.adapter.ts reuses the existing STK initiation shape and phone normalization, requires complete sandbox custody and matching callback URL custody, queries the same checkout/merchant identity through sandbox OAuth/STK Query, and never treats callback metadata as captured-amount evidence. A query-only hint cannot determine the durable financial event identity or cause a contradiction from changed unsigned bytes. A separate required MpesaPlatformConfirmation port must supply independently provider-established amount, currency, merchant, reference, invoice, payment and receipt evidence. Its absence returns indeterminate. Whole-KES and the existing service's 10,000,000-KES provider bound are checked separately from Stripe's bound.

   No custody defaults, live network transport, live credentials or production service binding is supplied. Existing services still require the integration owner to bind their actual configuration immutably to the supplied platform custody. Stripe card-only initiation enforcement is not changed in the legacy helper. M-Pesa result codes not established as terminal by this candidate remain indeterminate rather than inventing a failure.

3. PARTIAL — Append-only ledger semantics, not a database ledger.

   platform-payment-ledger.ts implements immutable reservation comparison, one claim, non-reassignable reference binding, append-only actor/time facts, exact-event deduplication, paid-state monotonicity, late-capture quarantine, and committed contradiction facts before a replay-conflict refusal. Returned copies cannot rewrite history. The required PlatformPaymentJournalPort has no production memory fallback.

   The source-boundary test lists no shared exported domain symbols with the inspected fee entrypoints and refuses fee-domain imports, fee tables and ambient credential lookups in the new adapter files. This is NOT proof of transitive legacy credential separation or database isolation. The production journal still needs separate platform tables/credentials, tenant/school predicates, independent callback control-plane authorization, RLS, append-only UPDATE/DELETE/TRUNCATE guards, audit atomicity, provider/account/event uniqueness, cross-reference contradiction fan-out and real concurrency/persistence proofs.

   Migration blocker reproduced by the evidence checker:

       BLOCKED migration prefix 20261222136: minute must be in 0..59

   No valid YYYYMMDDHHMMSS migration can start with that reserved prefix. No alternative timestamp was invented, no migration or Prisma model was added, and no migration was applied. Whole-chain PGlite and real-Postgres write proofs are therefore NOT delivered. Docker was not used; the task forbids it.

4. PARTIAL — Simulator and mutation evidence.

   The focused module battery exercises transport wire fields, signatures, absent/live configuration refusals, provider/account/reference/amount/currency mismatches, response loss, retry reads, duplicate events, stale/out-of-order callbacks, changed unsigned hints, concurrency at the journal port, immutable reservation reuse, late capture and contradiction quarantine. MemoryJournal is explicitly test-only; its concurrency tests are not PostgreSQL lock tests. The test suite does not instantiate a real provider or claim provider delivery.

   Stripe official documents retrieved in this session:

   - https://docs.stripe.com/webhooks.md — "Step 1: Extract the timestamp and signatures", "Step 2: Prepare the signed_payload string", "Step 3: Determine the expected signature", "Step 4: Compare the signatures", "Preventing replay attacks".
   - https://docs.stripe.com/events/manage-webhook-endpoints.md — "Resolve signature verification errors", "Handle duplicate events", automatic retry guidance.
   - https://docs.stripe.com/api/payment_intents/create.md — amount/currency/metadata and eight-digit provider amount limit.
   - https://docs.stripe.com/api/payment_intents/retrieve.md — authoritative PaymentIntent read shape.

   Daraja documentation limitation: the older official /APIs/MpesaExpressSimulate and /Documentation URLs returned HTTP 404; the current /apis/MpesaExpressSimulate and /apis/MpesaExpressQuery pages returned a client-rendered portal shell, not the complete operation documentation. The M-Pesa simulator is provisional against the repository's documented contract, including backend/src/finance/payment-provider-query-http.helper.ts:180 (STK Query has no captured amount). Official-document conformance is NOT certified. Supply the official operation document/version before completing that row; no provider account is requested for building.

## Files and tests

Production: backend/src/platform-payments/platform-payment-contract.ts, platform-payment-helper.ts, platform-payment-ledger.ts, platform-payment.service.ts, stripe-platform-payment.adapter.ts, mpesa-platform-payment.adapter.ts.

Tests/support: platform-payment-adapters.spec.ts, platform-payment.service.spec.ts, platform-payment-callback-boundary.spec.ts, platform-payment-separation.spec.ts and platform-payment.spec-helper.ts. The callback-boundary file checks the coordinator's own refusal even when a faulty ledger returns an absent or swapped binding.

Reproducible scoped compiler roots: backend/src/platform-payments/tsconfig.check.json. This does not replace or alter the backend project compiler or canonical coverage gate.

Read-only evidence checker: docs/evidence/platform-payments-verification.py. Required coverage input is an actual Istanbul coverage-final.json from this module. It rejects missing runtime files, checks uncovered changed statements/functions, checks the limited exported-symbol separation, proves the module is absent on the base, reproduces the invalid timestamp and prints a source digest. It does not execute or manufacture mutation evidence.

Generated inventory: docs/security/inventories/crypto-inventory.json, regenerated only by the canonical generator under the brief's explicit inventory-lane authorization. Whole-tree generation also incorporates pre-existing source entries/line drift; the full generated diff was reviewed. No finding review, baseline, threshold or ratchet was loosened. Egress inventory bytes did not change.

## Final execution evidence

Base: 1ff0723bee12fe2018575c43b481437c44340848.

Command (each heavy command was preceded by the assigned memory guard):

    nice -n 10 pnpm --filter backend exec jest src/platform-payments --maxWorkers=3 --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --coverage --coverageDirectory=/Users/milton/.hermes/cache/scratch/platform-payments-checks.yee77y/accepted-coverage --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='platform-payments/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Exact final output lines:

    Statements   : 100% ( 303/303 )
    Branches     : 99.61% ( 259/260 )
    Functions    : 100% ( 55/55 )
    Lines        : 100% ( 284/284 )
    Test Suites: 4 passed, 4 total
    Tests:       134 passed, 134 total
    Ran all test suites matching src/platform-payments.

The empty command-line coverageThreshold is the brief's diagnostic collection recipe, not an edit to Jest configuration or the canonical whole-backend 99/99/99/81 gate. All added production statements and functions are covered. A base comparison cannot produce an honest percentage because the module does not exist on the base; the same module selector has no base test module. The checker prints:

    BASE COVERAGE: N/A; platform-payments absent at 1ff0723bee12fe2018575c43b481437c44340848; no comparable base test module
    PASS uncovered changed production statements/functions: []
    PASS platform/fee shared exported domain symbols: [] (source boundary only)
    PLATFORM_SOURCE_SHA256: 684b916d2b33be260b638a6254ccf251e0cb2599f63127aa146cf30629469994

Other commands and exact result lines:

- nice -n 10 pnpm --filter backend exec eslint 'src/platform-payments/*.ts' --max-warnings=0 — wrapper: "PASS scoped platform-payments ESLint: final provider-bound checks".
- NODE_OPTIONS=--max-old-space-size=16384 pnpm --filter backend exec tsc --noEmit --incremental false -p src/platform-payments/tsconfig.check.json — wrapper: "PASS scoped platform-payments TypeScript roots (not whole backend)".
- node scripts/check-backend-jest-mount-scope.mjs — "PASS: 7075 backend jest specs read only inside backend/ (INV-VERIFY-097)".
- node --test scripts/script-tests-registered.test.mjs — "ℹ pass 15"; last line "ℹ duration_ms 294.845958".
- node scripts/check-tenancy-invariants.mjs --selftest — "selftest OK: 38 probe and ratchet cases hold".
- node scripts/check-tenancy-invariants.mjs — "tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9287 tenant-scoped calls scanned".
- node scripts/security-inventories.mjs --write — "egress: 87 files, 132 sites, 0 unlisted; crypto: 687 files, 35 findings, 0 unreviewed".
- node scripts/security-inventories.mjs --check — "security inventories: current".
- node --test scripts/security-inventories.test.mjs — "ℹ pass 21"; last line "ℹ duration_ms 26571.7". Later provider-unit-bound edits changed no normalized inventory kind/finding; the generator/check were repeated after those edits.
- git diff --check — wrapper: "PASS git diff --check" (also checked after staging).

No whole-backend suite, whole-project type check, canonical backend receipt, production build, HTTP end-to-end checkout, whole-chain database replay or release-convergence claim is made.

## Break-and-restore record

Each mutation was applied to production candidate code alone, the named focused Jest run failed, the mutation was restored, and the final module battery passed. The markers below are verbatim command output. Each command used --maxWorkers=3 and the matching spec's --testNamePattern; filtered tests are selection exclusions, not committed skips.

| Behaviour / mutation | Spec pattern | Expected failing-run output |
| --- | --- | --- |
| Raw-body signature comparison replaced with self-comparison | detects changed raw bytes | MUTATION stripe-raw-integrity jest_exit=1 (expected 1) |
| Captured amount check replaced with self-comparison | refuses mismatching authenticated financial evidence | MUTATION stripe-captured-amount jest_exit=1 (expected 1) |
| Independent M-Pesa amount check replaced with self-comparison | refuses independently authenticated evidence mismatches | MUTATION mpesa-confirmed-amount jest_exit=1 (expected 1) |
| School-scope check removed by self-comparison | rejects swapped schoolId | MUTATION school-scope jest_exit=1 (expected 1) |
| Practice-only coordinator boundary removed | release runtime refuses | MUTATION practice-only-boundary jest_exit=1 (expected 1) |
| Paid monotonicity guard removed | cannot downgrade captured money | MUTATION paid-monotonicity jest_exit=1 (expected 1) |
| Replay-conflict digest check removed | deduplicates exact events | MUTATION replay-conflict jest_exit=1 (expected 1) |
| Unsigned-hint selection inverted | independent M-Pesa confirmation | MUTATION unsigned-hint-not-evidence jest_exit=1 (expected 1) |
| Contradiction quarantine changed to paid | deduplicates exact events | MUTATION contradiction-quarantine jest_exit=1 (expected 1) |

This is sampled behavioural mutation evidence, not an exhaustive mutation inventory for every new guard, nor a canonical Stryker receipt. Those acceptance rows remain open.

## LESSONS

| Anomaly | Instance fix | Cause / location | Earliest class check | Proof |
| --- | --- | --- | --- | --- |
| Reserved migration prefix cannot encode valid minutes | Added a refusal/probe, authored no invalid migration | Job prompt reserved block 20261222136; checker in platform-payments-verification.py | Parse reserved timestamp components before schema authoring | "BLOCKED migration prefix 20261222136: minute must be in 0..59" |
| A raw unsigned hint could incorrectly become a financial replay digest | Separate signed_callback from query_only and use authoritative observations for the latter | platform-payment.service.ts callback evidence selection | Change only unsigned callback amount between deliveries | unsigned-hint-not-evidence mutation fails; restored final battery passes |
| Replay refusal alone would leave contradictory paid evidence usable | Append contradiction fact and quarantine before returning the refusal | platform-payment-ledger.ts append/fold; INV-MONEY-027 | Contradict a stored event and re-read ledger status | contradiction-quarantine mutation fails; restored final battery passes |
| M-Pesa callback URL comparison added an unreviewed weak-shape finding | Use the existing timing-safe comparator, retain missing/mismatch tests | mpesa-platform-payment.adapter.ts configuration validation | Canonical inventory generator and weak-shape tests | Initially "1 unreviewed"; final "35 findings, 0 unreviewed"; inventory tests pass |
| Common validation initially imposed Stripe's amount ceiling on M-Pesa | Keep input spelling validation common, provider numeric limits separate | platform-payment-helper.ts and both adapters | Large whole-KES success plus create/reconcile upper-bound refusals | Final module battery: "134 passed, 134 total" |
| Initial coverage omitted the coordinator's redundant faulty-ledger refusal | Add callback-boundary fault-injection tests | platform-payment.service.ts binding check | Inspect actual coverage-final.json after tests | Initial uncovered line reported; final checker prints no uncovered statements/functions |
| Formatter/linter disagreed on a multiline Jest chain | Bind the mocked loader to a short local before configuring it | platform-payment.service.spec.ts | Per-package ESLint, without suppressions | Final scoped ESLint wrapper passes |
| File tool truncates long JSON lines | Use a read-only structured parser after the truncation was observed | Evidence inspection, not product logic | Reject unparsable/truncated JSON rather than infer coverage | Initial JSONDecodeError; final committed checker parses coverage and asserts expected runtime files |
| Ambient TMPDIR differed from the declared scratch path | Removed the empty directory this job created and used explicit Hermes scratch paths | Host environment, not application code | Resolve the created path before placing outputs | Subsequent outputs reside under /Users/milton/.hermes/cache/scratch/platform-payments-checks.yee77y |

## Integration handoff

```json
{
  "verdict": "PARTIAL",
  "commits": [],
  "built": [
    { "point": 1, "tests": "Common provider contract/coordinator, typed existing-service initiation ports; focused module battery" },
    { "point": 2, "tests": "Stripe raw HMAC/re-query, sandbox refusals and M-Pesa query/independent-confirmation candidate; simulator battery" },
    { "point": 3, "tests": "Append-only journal domain semantics and limited source separation only; no database claim" },
    { "point": 4, "tests": "134 focused tests, complete changed statement/function coverage, nine sampled mutation behaviours" }
  ],
  "not_built": [
    { "point": 1, "why": "No real quote/custody/initiation bindings, transient browser checkout projection, HTTP/module or activation wiring" },
    { "point": 2, "why": "No real absolute-deadline transport/custody binding or independently authenticated M-Pesa financial-confirmation implementation; official Daraja document conformance and card-only legacy initiation remain unfinished" },
    { "point": 3, "why": "No persisted platform ledger or complete credential/table isolation; reserved migration prefix is invalid; need a valid slot then RLS/history/transaction and cross-reference contradiction proofs" },
    { "point": 4, "why": "No real provider/HTTP/database proof or exhaustive guard-mutation inventory; no canonical whole-backend receipt" }
  ],
  "ports": [
    "PlatformPaymentQuotePort: server-owned immutable quote and existing subscription reservation",
    "StripePlatformInitiation/MpesaPlatformInitiation: bind existing services to exact sandbox custody; assertSandbox is mandatory",
    "PlatformPaymentTransport: host-owned request transport with absolute deadline through body completion",
    "MpesaPlatformConfirmation: independently provider-established financial evidence; null remains indeterminate",
    "PlatformPaymentJournalPort: real scoped, serialized, append-only transactional writer and control-plane locator; provider/account/event uniqueness and contradiction fan-out required"
  ],
  "catalogue_entries_needed": [
    "Exact platform collect, Stripe callback, M-Pesa callback, scoped reconcile and verified-evidence-read operations; integration owner chooses typed ids and authorities",
    "Keep all new operations absent/refused in release until separately catalogued/admitted; no catalogue or generated API projection changed here"
  ],
  "module_registration_needed": [
    "Integration-owned factories for PlatformPaymentService, both provider adapters, PlatformPaymentJournalLedger and all required ports in the backend module graph",
    "Integration-owned callback HTTP raw-body/authentication contracts and DTOs, then the owner's canonical OpenAPI/client generation"
  ],
  "migrations": [],
  "follow_ups": [
    "Assign a valid migration timestamp block instead of 20261222136; then implement and prove the separate durable platform journal",
    "Bind actual legacy subscription creation to isolated platform sandbox custody, preserve interactive Stripe checkout/resume data without persisting secrets, and enforce card-only creation",
    "Supply official Daraja documentation and an independently authenticated amount-confirmation source; do not promote unsigned callback metadata or bare STK Query success",
    "Implement callback HTTP admission, audit/cross-reference dispute atomicity, provider event/account uniqueness and real concurrency tests",
    "Wire conclusive payment evidence into activation/renewal without lifting tenant restrictions or bypassing release authority",
    "Retire edge money-effect paths after equivalent NestJS transport/persistence proofs: stripe-webhook, create-stripe-payment-intent, initiate-mpesa-payment, mpesa-webhook",
    "Complete exhaustive per-guard mutation inventory and orchestrator-owned canonical/full integration verification"
  ]
}
```

## R3 continuation — current implementation and evidence

Baseline: de3665043c. The assigned replacement timestamp prefix admits
20261222191000 (2026-12-22 19:10:00). No existing committed migration was edited.
Only the new migration was replayed/mutated within disposable in-process databases.

### Delivery by numbered point

1. Concrete quote and journal bindings are now implemented.

   PostgresPlatformPaymentQuotes publishes an immutable snapshot of a trusted
   upstream server quote against the existing SaaS subscription reservation.
   Database predicates check school/tenant, invoice/payment identity, original
   reserved amount, country, currency, method and outstanding coverage. Retired
   reservations and closed invoices cannot authorize dispatch from an old quote.
   Only new canonical issued invoice states are admitted, not legacy-row mapping. Reads
   require tenant, school and payment together. This does not invent tariff,
   academic-period, tax, expiry or approver values: the adjacent billing lane
   still owns quote acceptance and creation of the original reservation.

   PostgresPlatformPaymentJournal supplies the previously missing durable port.
   The existing ledger still owns the fold/deduplication semantics. Transactions
   serialize using one global practice writer lock. A separate durable dispatched
   fact prevents a lost initiation reply from authorizing another M-Pesa prompt.
   There is no memory fallback in runtime code.

2. Concrete sandbox custody/initiation/transport bindings are implemented;
   independent M-Pesa financial confirmation is NOT implemented.

   StripeSandboxSubscriptionInitiation reuses createStripeSubscriptionIntent and
   recoverStripeSubscriptionIntent, with the existing SaaS reservation identity,
   exact metadata, a card-only request and injected immutable platform custody.
   Its checkout read recovers transient provider client-secret/public-key fields;
   the journal records neither. MpesaSandboxSubscriptionInitiation reuses
   requestMpesaSubscriptionCollection, including its existing callback reservation
   correlation and response/error classifier. Both provider helpers retain their
   legacy defaults; new dependency arguments supply bounded sandbox transport
   and an explicit fixture clock, not ambient provider credentials.

   PlatformPaymentHttpTransport admits only the Stripe API and Safaricom sandbox
   HTTPS origins, rejects redirects, caps response bytes, cancels the reader and
   applies one absolute deadline through body consumption. Frozen custody copies
   prevent a caller mutating the configured object after construction. M-Pesa's
   concrete and outer entrypoints share the same sandbox/callback custody check.

   MpesaPlatformConfirmation remains an explicit required integration port.
   Simulator success uses a TEST-ONLY independent receipt source. No concrete
   provider-authenticated amount/receipt source was available in this lane;
   no implementation relabels the unsigned STK metadata or bare STK Query result
   as captured-money evidence. A null confirmation remains indeterminate.
   Configuring keys alone must not be presented as completing this row.

3. Separate append-only database storage is now implemented and replay-proven.

   New tables: platform_payment_quotes and platform_payment_journal; matching
   additive Prisma scalar models. Both have tenant_id, school_id, enabled RLS,
   revoked anon/authenticated privileges and server-only SELECT/INSERT grants.
   Foreign keys and insert guards bind the exact quote and reservation. UPDATE,
   DELETE and TRUNCATE refuse. Audit actor JSON null is independently refused.
   Provider/account/reference uniqueness, one reservation/claim/dispatch/binding,
   sequence ordering and committed contradiction markers are database-enforced.
   Re-pointed events quarantine both known intents within the same admitted
   tenant/school; another tenant's newly referenced intent is not marked or paid.
   The original stored event's intent is quarantined before replay refusal.

   This proves the new storage boundary and injected provider custody mechanism,
   not operational ownership of real provider accounts or complete transitive
   credential isolation of the legacy fee stack. The exported-symbol test still
   finds no shared domain symbols with the inspected fee entrypoints.

4. Focused simulators, database handoff and break/restore proofs were executed.

   Added tests: platform-payment-bindings.spec.ts,
   platform-payment-postgres.spec.ts and platform-payment-transport.spec.ts.
   Existing assertions were retained, including the exact initiation arguments,
   which now additionally assert the immutable expected-payment handoff.

   docs/evidence/platform-payments-database.mjs replays the entire migration chain
   and exercises the actual quote store, SQL journal, ledger, coordinator, Stripe
   adapter, existing Stripe helper and real HTTP adapter against a fetch stub.
   It asserts exact wire fields, one create, verified paid readback, restart,
   rollback, duplicate/reordered evidence, both contradiction scope cases,
   immutable history, RLS/privilege refusal and absence of checkout secrets in
   stored journal entries. This is not real PostgreSQL lock contention evidence.

### Official document review — read 2026-12-22

Command: node docs/evidence/platform-payments-documents.mjs.

- https://developer.safaricom.co.ke/apis/MpesaExpressSimulate
- https://developer.safaricom.co.ke/apis/MpesaExpressQuery
- https://developer.safaricom.co.ke/apis/TransactionStatus

Each returned HTTP 200 with an unauthenticated client-rendered portal shell.
The official page's publicly linked client resource contained STK process/query
request builders, and explicitly distinguished authenticated documentation
sections. The Transaction Status request builder also referenced an initiator,
security credential and asynchronous result URLs; it did not supply a public
authenticated captured-amount pull result. No sign-in, account or payment was
attempted; authenticated documentation sections were not fetched around that
boundary. Full request/response/callback conformance remains UNVERIFIED. The
M-Pesa simulator follows the existing subscription helper's public request and
response contract, provisionally corroborated by the official request builders;
it is not certified Daraja callback/receipt conformance.

- https://docs.stripe.com/api/payment_intents/create.md — amount, currency,
  metadata and explicit payment-method selection.
- https://docs.stripe.com/api/payment_intents/retrieve.md — authoritative reads
  and transient client_secret projection.
- https://docs.stripe.com/webhooks.md — raw-body timestamp/v1 verification and
  replay handling; the R2 signature implementation was retained.

### Executed checks and exact output lines

Every heavy command was preceded by the assigned mem-guard and used nice -n 10;
Jest parallelism never exceeded --maxWorkers=3 per invocation. Dependency setup
was CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline; output:
"Lockfile is up to date, resolution step is skipped".

Restored focused module command:

    pnpm --filter backend exec jest src/platform-payments --maxWorkers=3 --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --coverage --coverageDirectory=/Users/milton/.hermes/cache/scratch/platform-payments-r3-restored-coverage --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='platform-payments/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

    Statements   : 100% ( 504/504 )
    Branches     : 98.92% ( 369/373 )
    Functions    : 100% ( 93/93 )
    Lines        : 100% ( 467/467 )
    Test Suites: 7 passed, 7 total
    Tests:       174 passed, 174 total
    Ran all test suites matching src/platform-payments.

Module comparison used the identical selector on archived de3665043c and this
tree: src/(finance|platform-payments)/, the same spec/repo-contract regex and
coverage flags, excluding database-dependent integration specs as in the
repository unit recipe. The archive contained the real baseline OpenAPI,
shared projection and migration inputs. Baseline was run with node pointing
to the installed Jest; current tree used pnpm --filter backend exec jest.

    BASE finance: statements=98.79382% functions=98.88293%
    CURRENT finance: statements=98.79390% functions=98.88293%
    BASE platform-payments: statements=100.00000% functions=100.00000%
    CURRENT platform-payments: statements=100.00000% functions=100.00000%
    PASS uncovered changed production statements/functions: []

The source-bound comparison/checker command is:

    python3 docs/evidence/platform-payments-r3-verification.py --coverage /Users/milton/.hermes/cache/scratch/platform-payments-r3-current-modules/coverage-final.json --base-coverage /Users/milton/.hermes/cache/scratch/platform-payments-r3-base-modules-corrected/coverage-final.json

The final run additionally supplied --jest-report with the real current Jest
JSON report and --base-log/--current-log with those two actual stdout logs;
it checks all platform assertions passed and that both batteries fail only the
same unchanged inherited HTTP spec. The parser recognizes both of Jest's valid
src-relative/progress and rootDir-relative/summary path spellings.

The broader module battery is INHERITED RED, not passing:
base "Tests:       1 failed, 5077 passed, 5078 total";
current "Tests:       1 failed, 5117 passed, 5118 total".
Both fail finance/ledger-settled-invoice.SEC-045-046.http.spec.ts:119 with
"Received: 500" (expected 200). git diff de3665043c --name-only -- that file
returned nothing. That file was not changed and is not claimed fixed.
Full logs are in the named scratch coverage paths with .log suffixes.

Other commands/results:

- pnpm exec tsx docs/evidence/platform-payments-database.mjs:
  "PASS whole-chain PGlite replay: 736 migrations, 0 failures";
  "PASS platform-payment Prisma scalar parity: 0 mismatches";
  "PASS platform payment database proofs (PGlite; no real PostgreSQL contention claim)".
- NODE_OPTIONS=--max-old-space-size=16384 pnpm --filter backend exec tsc --noEmit --incremental false -p src/platform-payments/tsconfig.check.json:
  wrapper "PASS scoped platform payment TypeScript roots". This is NOT whole-backend type checking.
- pnpm --filter backend exec eslint 'src/platform-payments/*.ts' src/finance/subscription-stripe-provider.helper.ts src/finance/subscription-mpesa-provider.helper.ts --max-warnings=0:
  wrapper "PASS scoped platform payment and subscription helper ESLint".
- DOTENV_CONFIG_PATH=/dev/null DATABASE_URL=postgresql://localhost:1/unused DIRECT_URL=postgresql://localhost:1/unused pnpm --filter backend exec prisma validate:
  "The schema at prisma/schema.prisma is valid 🚀". No database connection was requested.
- node scripts/check-tenancy-invariants.mjs --selftest: "selftest OK: 38 probe and ratchet cases hold".
- node scripts/check-tenancy-invariants.mjs:
  "tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9287 tenant-scoped calls scanned".
- node scripts/check-backend-jest-mount-scope.mjs:
  "PASS: 7078 backend jest specs read only inside backend/ (INV-VERIFY-097)".
- node --test scripts/script-tests-registered.test.mjs: "ℹ pass 15"; final line "ℹ duration_ms 399.609083".
- git diff --check: wrapper "PASS git diff --check".
- node scripts/security-inventories.mjs --check: FAIL,
  "docs/security/inventories/egress-inventory.json is stale: run node scripts/security-inventories.mjs --write".
  Read-only inventory generation identifies platform-payment-transport.ts and
  stripe-sandbox-subscription.ts as UNLISTED consumers. The M-Pesa helper's
  census moves from two direct sites to one injected fetch binding. Reviewing
  the census and regenerating its inventory are outside the job's strict globs;
  no allowlist, inventory, baseline or ratchet was edited around the failure.

The mandatory real-Postgres runner was inspected, not executed: it starts Docker
containers, while this job explicitly forbids Docker. No real-Postgres PASS,
external migration application, hosted provider call or canonical verification receipt
is claimed. The integration owner must run bash scripts/run-r124-finance-postgres-regression.sh.

### R3 mutation record

Production guards alone were changed temporarily; tests were never weakened.
All mutations below returned the expected failing run, then were restored.
The restored 174-test module battery and final full-chain database proof passed.

| Guard | Focused command selection | Exact failing-run marker |
| --- | --- | --- |
| Stripe explicit card-only request | platform-payment-bindings.spec.ts --testNamePattern="collects Stripe cards" | MUTATION stripe-card-only jest_exit=1 (expected 1) |
| Durable no-reissue dispatch | platform-payment-bindings.spec.ts --testNamePattern="preserves uncertainty after a lost" | MUTATION dispatch-no-reissue jest_exit=1 (expected 1) |
| HTTP origin allowlist | platform-payment-transport.spec.ts --testNamePattern="refuses unsafe destination" | MUTATION transport-origin jest_exit=1 (expected 1) |
| Absolute body deadline | platform-payment-transport.spec.ts --testNamePattern="bounds a stalled body" | MUTATION absolute-body-deadline jest_exit=1 (expected 1) |
| Real quote tenant predicate | pnpm exec tsx docs/evidence/platform-payments-database.mjs | MUTATION persisted-quote-tenant-scope exit=1 (expected 1) |
| Database history immutability | same database command | MUTATION database-history-immutability exit=1 (expected 1) |
| Database event contradiction | same database command | MUTATION database-event-contradiction exit=1 (expected 1) |
| Non-null database audit actor | same database command | MUTATION database-audit-actor exit=1 (expected 1) |
| Still-payable reservation and invoice | same database command | MUTATION quote-reservation-payability exit=1 (expected 1) |

This is sampled mutation coverage, not an exhaustive mutation inventory of every
individual condition or a Stryker receipt. The exhaustive row remains open.

### LESSONS — R3

| Anomaly | Instance fix | Tool/source cause | Earliest class check | Proof |
| --- | --- | --- | --- | --- |
| Reusing initiation without pinning the exact original reservation could swap payment metadata | Carry expected payment into both initiation ports and re-read it before durable dispatch | Original tenant/invoice-only port shape in platform-payment-contract.ts | Exact-wire metadata plus database quote/reservation guard | Persisted Stripe handoff and binding tests pass; card/no-reissue mutants fail |
| Concrete and outer M-Pesa custody checks could drift | Extract platform-payment-custody.ts, used at both boundaries | Previously adapter-only validation | Direct concrete-entrypoint missing/unsafe-custody test | Restored focused battery passes |
| PostgreSQL CHECK treats unknown as acceptable | Require IS TRUE for audit actor and journal kind | New migration journal checks | Direct JSON-null actor insertion | database-audit-actor mutant fails; restored database proof passes |
| A historical quote could otherwise outlive reservation retirement or invoice cancellation | Recheck pending reservation and canonical issued invoice states on the concrete quote read | platform-payment-quotes.ts load and the quote insert trigger | Retire/cancel the actual synthetic reservation/invoice after publication, then reload | quote-reservation-payability mutant fails; restored database proof passes |
| Whole-chain school pairing is deferred and rejects separately committed fixture rows | Seed organization/school together in one transaction | assert_organization_school_pair database invariant | Full-chain fixture setup rather than handcrafted tables | Initial "non-group organization must have exactly one school profile"; restored replay/write proof passes |
| Initial scalar parity probe passed an array to compare instead of its object contract | Supply {models: ...} | scripts/lib/pglite-whole-chain-replay.mjs compare contract | Execute the real database evidence script | Initial "TypeError: expected.models is not iterable"; final parity has zero mismatches |
| Shell exports did not survive the terminal boundary | Set explicit paths and workdir in every subsequent scratch command | Tool environment persistence differed from its advertised contract | Validate scratch identity before extraction | Initial "tar: Meaningless option: -C ''"; corrected archive input check passed |
| Initial module regex also selected sibling finance-* modules and omitted their archive inputs | Anchor src/(finance\|platform-payments)/, include real repo-contract inputs, give Jest an explicit heap budget | Broad path regex plus incomplete scratch archive | Identical base/current selector and complete inputs | Corrected runs each have only the same inherited HTTP failure |
| One read-only inventory probe had an extra closing parenthesis | Correct the probe, retain the failed command as diagnostic only | Inline probe syntax, not application code | Execute before making an inventory claim | Initial "SyntaxError: Unexpected token ')'"; corrected EGRESS_UNLISTED output names both actual consumers |
| Jest progress and summary use different valid path roots | Recognize the explicit optional src/ prefix when comparing failing spec sets | platform-payments-r3-verification.py log parser | Compare the real base and current logs and still require exactly the same sole inherited failure | Initial AssertionError named both path spellings; corrected checker passed |

### Current integration handoff

```json
{
  "verdict": "PARTIAL",
  "commits": [],
  "built": [
    { "point": 1, "tests": "Concrete immutable quote/reservation and PostgreSQL journal bindings; exact-scope and persisted transport handoff proofs" },
    { "point": 2, "tests": "Concrete sandbox Stripe/card-only and M-Pesa initiation using existing provider helpers, frozen custody, absolute-deadline HTTP transport and transient Stripe checkout recovery; 174 focused tests" },
    { "point": 3, "tests": "Separate RLS-enabled append-only quote/journal tables; whole-chain PGlite writes, Prisma scalar parity, reference uniqueness, scope-limited contradiction fan-out and source symbol separation" },
    { "point": 4, "tests": "174 focused tests; all changed statements/functions covered; unchanged-or-increased module coverage; nine sampled break-and-restore proofs" }
  ],
  "not_built": [
    { "point": 2, "why": "No concrete independently provider-authenticated M-Pesa amount/receipt confirmation source. Official public Daraja pages expose an unauthenticated shell and separate authenticated documentation sections; full response/callback conformance remains UNVERIFIED. Bare STK Query or unsigned callback metadata never proves captured money." },
    { "point": 3, "why": "No real-Postgres contention or mandatory regression-runner receipt: Docker is explicitly forbidden in this job. Operational provider-credential ownership and full legacy fee-stack transitive isolation are not established." },
    { "point": 4, "why": "No exhaustive per-condition mutation inventory or canonical whole-backend receipt. Broader finance battery retains the independently reproduced base HTTP failure. Egress census/inventory review remains outside the strict lane." }
  ],
  "ports": [
    "PostgresPlatformPaymentQuotes.publish: adjacent billing owner supplies its accepted server quote and already reserved subscription payment; no invented pricing/period/expiry policy",
    "PlatformPaymentPool: integration injects a server-owned PostgreSQL pool and its reviewed authorization; no ambient credentials or runtime memory fallback",
    "StripeSandboxSubscriptionInitiation and MpesaSandboxSubscriptionInitiation: concrete custody/transport bindings over the existing SaaS provider helpers and original reservation",
    "MpesaPlatformConfirmation: independent provider-established amount/currency/reference/receipt source still required; null remains indeterminate"
  ],
  "catalogue_entries_needed": [
    "Exact collect, transient checkout-read, Stripe callback, M-Pesa callback, scoped reconciliation and verified-evidence-read operations; integration owner chooses typed ids and authorities",
    "New operations remain absent/refused in release; independent callback CONTROL_PLANE authority and server-derived scope must be reviewed"
  ],
  "module_registration_needed": [
    "backend/src/app.module.ts or its integration-owned feature module: register coordinator, both adapters, PostgreSQL quote/journal pool, custody and transport factories, plus the independent M-Pesa confirmation source",
    "Integration-owned routes/DTOs and raw-body/admission contracts; canonical OpenAPI and TypeScript/Dart/mobile generation afterwards",
    "Activation/renewal binding consumes only conclusive matching journal evidence, preserves restrictions and invalidates standing caches; no redirect/initiation shortcut"
  ],
  "migrations": ["supabase/migrations/20261222191000_platform_payment_journal.sql"],
  "follow_ups": [
    "Review the new egress consumers in scripts/lib/outbound-site-census.mjs and canonically regenerate docs/security/inventories/egress-inventory.json without weakening a ratchet",
    "Complete independent Daraja financial confirmation and official authenticated-document conformance review without treating an unsigned callback as a receipt",
    "Finish provider-reference recovery after an initiation reply or binding acknowledgement is lost; the current candidate safely remains indeterminate rather than reissuing a charge",
    "Regenerate migration review/restore declarations, run the mandatory real-Postgres regression and independent contention proofs under the integration owner's authorization",
    "Close malformed/dropped-reference event contradiction intake before activation, and complete the exhaustive guard-mutation inventory",
    "Wire module/HTTP/catalogue/activation separately; no release catalogue, signed receipt or generated API source changed in this lane",
    "Retire stripe-webhook, create-stripe-payment-intent, initiate-mpesa-payment and mpesa-webhook Edge money paths after their NestJS equivalents are fully integrated and independently proved"
  ]
}
```

## R4 continuation — correlated reference recovery and durable refusal intake

Baseline: c67f0121a1, current branch feature/platform-payments-20261222.
This continuation changes the dormant M-Pesa callback path, not a controller,
DTO, release catalogue, generated client, trial policy or activation authority.
No production/hosted provider request or Docker command was run.

### Specification and implementation boundary

The assigned R4 brief names two remaining behaviours. One is delivered here:
callback-assisted recovery of an M-Pesa reference after initiation response
loss, plus durable intake of malformed, dropped and contradictory references.
The other is still NOT delivered: an independent provider-authenticated source
of captured amount and receipt. No fixture or bare query is substituted for it.

Source trace: BLUEPRINT.md:879-918 separates recoverable server transitions
from entitlement activation; features/feature-93-workflow-account-release-recovery.md:99-104
requires reconcilable intents and forbids provider acceptance as settlement.
Existing clauses applied: INV-CONC-014/021, INV-SEC-036, INV-MONEY-027 and
INV-TENANCY-030. No normative clause, threshold or baseline was changed.
The task's independent financial-confirmation requirement is stricter than
INV-SEC-036's historical callback-metadata settlement description: that older
description is NOT used to turn this candidate's STK success into paid evidence.

The caller-visible callback correlation is a new random value generated with
node:crypto randomUUID. Only its SHA-256 digest enters the durable dispatch
fact, before provider I/O. The existing subscription request helper transmits
the correlation in the exact callback URL together with its original reservation
fields. Intake ignores caller-supplied tenant/invoice hints: the dedicated
PostgresMpesaCallbackStore derives scope from provider, immutable merchant and
the stored dispatch digest. Historical dispatches without that digest are not
backfilled or adopted; their unresolved state remains visible.

MpesaPlatformCallbackIntake authenticates the configured callback custody,
enforces practice mode and bounded input, records a receipt, checks both
references and re-queries the configured sandbox merchant BEFORE reference
repair. It never reissues initiation. A duplicate binding is unchanged; a
different binding is refused. Fresh reconciliation still requires the existing
independent MpesaPlatformConfirmation before returning paid. With a null source,
even STK ResultCode 0 stays indeterminate. The coordinator refuses M-Pesa
callbacks without the durable intake binding instead of silently using the old
reference-only path.

Malformed/dropped references, contradictory references and uncorrelated
deliveries have append-only dispositions. These unsigned hints never become
money events or dispute already verified money. Raw callback bodies, telephone
numbers, callback capabilities and provider credentials are not stored in the
receipt table. Oversized/unauthenticated inputs refuse before intake work.
The ledger also projects every binding to its two reference fields so a typed
hint cannot accidentally persist unsigned event metadata through structural
TypeScript assignment.

### New persistence and ports

New additive migration:
supabase/migrations/20261222203000_platform_payment_callback_receipts.sql.
No existing migration was edited. The additive Prisma model is
platform_payment_callback_receipts. It is explicitly CONTROL_PLANE, including
tenant-less uncorrelated records, with nullable MATCH FULL tenant/school/payment
scope for correlated records. Its trigger independently checks merchant,
dispatch and scope. It has RLS, server-only SELECT/INSERT privileges and
UPDATE/DELETE/TRUNCATE refusal. The existing journal receives only an additive
optional callback digest constraint and unique correlation index.

Ports/bindings:
- MpesaPlatformCallbackHandler is the coordinator's required M-Pesa intake port.
- MpesaCallbackStore has locate and record operations;
  PostgresMpesaCallbackStore is its concrete runtime binding.
- PlatformPaymentPool remains the dedicated server-owned SQL pool port.
- MpesaPlatformConfirmation remains required and UNIMPLEMENTED as a concrete
  authenticated financial source; tests that supply it are explicitly fakes.
- Integration must pass the exact callback correlation query value to
  PlatformPaymentService.callback's fourth argument. It must not infer scope
  from reservation_tenant/reservation_invoice/reservation_id query parameters.

### Official documentation review in THIS R4 session

node docs/evidence/platform-payments-documents.mjs retrieved the official STK
initiation, STK Query and Transaction Status pages again, plus the Stripe
documents listed in R3. Exact output includes:

    OFFICIAL https://developer.safaricom.co.ke/apis/TransactionStatus read 2026-12-22: HTTP 200, unauthenticated portal shell; full request/response/callback conformance UNVERIFIED

A separate unauthenticated public-page probe of PullTransaction and
PullTransactionQuery also returned the shell, not an operation response contract:

    OFFICIAL PullTransaction HTTP 200; isAuthenticated=false; public portal shell, not an authenticated financial response contract
    OFFICIAL PullTransactionQuery HTTP 200; isAuthenticated=false; public portal shell, not an authenticated financial response contract

No authentication boundary was bypassed. This is NOT evidence that an adequate
Daraja product does not exist; it is the exact retrieval limitation in this
session. A reviewed official operation/version with authenticated amount,
receipt and checkout/reservation correlation is still needed to implement the
first remaining row without inventing an API or relabelling unsigned bytes.
No key or new account was requested as a building prerequisite.

The M-Pesa simulator remains provisional against the existing repository STK
request/query contract, not certified against unavailable official response
sections. It makes no claim to simulate an implemented independent receipt API.

### Executed checks and exact output

Dependencies: CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline
returned "Lockfile is up to date, resolution step is skipped". Heavy commands
used the assigned mem-guard and nice -n 10. Jest used --maxWorkers=3.

Identical base/current selector (base was run before source edits):

    pnpm --filter backend exec jest src/platform-payments --maxWorkers=3 --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --coverage --coverageDirectory=<base-or-current-scratch-directory> --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='platform-payments/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Base directory: /Users/milton/.hermes/cache/scratch/platform-payments-r4-base-coverage.
Current directory: /Users/milton/.hermes/cache/scratch/platform-payments-r4-current-coverage.
Base: "Tests:       174 passed, 174 total". Restored current output:

    Statements   : 100% ( 573/573 )
    Branches     : 98.78% ( 407/412 )
    Functions    : 100% ( 102/102 )
    Lines        : 100% ( 533/533 )
    Test Suites: 8 passed, 8 total
    Tests:       191 passed, 191 total
    Ran all test suites matching src/platform-payments.

python3 docs/evidence/platform-payments-r4-verification.py --base-coverage
/Users/milton/.hermes/cache/scratch/platform-payments-r4-base-coverage/coverage-final.json
--coverage /Users/milton/.hermes/cache/scratch/platform-payments-r4-current-coverage/coverage-final.json:

    BASE platform-payments: statements=100.00000% (504/504); functions=93/93
    CURRENT platform-payments: statements=100.00000% (573/573); functions=102/102
    PASS R4 uncovered changed production statements/functions: []; module statements remain 100%

pnpm exec tsx docs/evidence/platform-payments-r4-database.mjs:

    PASS R4 whole-chain PGlite replay: 737 migrations, 0 failures
    PASS R4 platform-payment Prisma scalar parity: 0 mismatches
    PASS R4 persisted lost-reply reference recovery, exact transport fields, restart and duplicate: one prompt, no invented paid evidence
    PASS R4 persisted malformed, dropped, contradictory and uncorrelated intake: receipts recorded, monetary journal unchanged
    PASS R4 database receipt scope/correlation guards, MATCH FULL, digest constraints, append-only history, RLS and service-role write
    PASS R4 database proofs (PGlite only; real PostgreSQL contention not claimed)

Other checks:
- pnpm --filter backend exec eslint 'src/platform-payments/*.ts' --max-warnings=0:
  "PASS R4 platform-payments ESLint" (wrapper after exit 0).
- NODE_OPTIONS=--max-old-space-size=16384 pnpm --filter backend exec tsc --noEmit
  --incremental false -p src/platform-payments/tsconfig.check.json:
  "PASS R4 scoped TypeScript roots (not whole backend)" (wrapper after exit 0).
- DOTENV_CONFIG_PATH=/dev/null DATABASE_URL=postgresql://localhost:1/unused
  DIRECT_URL=postgresql://localhost:1/unused pnpm --filter backend exec prisma validate:
  "The schema at prisma/schema.prisma is valid 🚀". This does not connect to a database.
- node scripts/check-tenancy-invariants.mjs --selftest:
  "selftest OK: 38 probe and ratchet cases hold".
- node scripts/check-tenancy-invariants.mjs:
  "tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9287 tenant-scoped calls scanned".
- node scripts/check-backend-jest-mount-scope.mjs:
  "PASS: 7079 backend jest specs read only inside backend/ (INV-VERIFY-097)".
- node --test scripts/script-tests-registered.test.mjs: "ℹ pass 15";
  last line "ℹ duration_ms 368.468458".
- git diff --check: "PASS R4 git diff --check" (wrapper after exit 0).
- node --check docs/evidence/platform-payments-r4-database.mjs: exit 0, no stdout.
- node scripts/security-inventories.mjs --check remains FAIL:
  "docs/security/inventories/egress-inventory.json is stale: run node scripts/security-inventories.mjs --write";
  "docs/security/inventories/crypto-inventory.json is stale: run node scripts/security-inventories.mjs --write".
  Those paths and the egress census are outside the strict lane; no generator
  write or baseline edit was used to conceal this red.

### Break-and-restore evidence

Each production mutation used the single new callback spec with --maxWorkers=3
and the stated --testNamePattern. Expected failing runs are NOT passing claims.
The restored 191-test run above is the separate passing proof.

| Mutation | Test name pattern | Exact expected failing-run output |
| --- | --- | --- |
| Remove reference binding | recovers a lost initiation reference | MUTATION recovery-binding jest_exit=1 (expected 1) |
| Admit malformed reference spelling | records malformed or dropped references | MUTATION malformed-reference jest_exit=1 (expected 1) |
| Remove contradiction disposition | records contradictory | MUTATION contradictory-reference jest_exit=1 (expected 1) |
| Remove contradiction guard | records contradictory | MUTATION contradiction-guard-removed jest_exit=1 (expected 1) |
| Remove authoritative query before repair | does not bind a reference that the authoritative query contradicts | MUTATION query-before-repair jest_exit=1 (expected 1) |
| Remove practice-only guard | refuses missing durable intake | MUTATION intake-practice-only jest_exit=1 (expected 1) |
| Remove receipt write before effects | retries safely after a committed binding acknowledgement | MUTATION receipt-before-effect jest_exit=1 (expected 1) |
| Reintroduce unprojected ledger bindings | projects all ledger bindings | MUTATION ledger-projection jest_exit=1 (expected 1) |
| Drop receipt-scope trigger in disposable PGlite only | database script --mutation-receipt-scope | MUTATION database-receipt-scope exit=1 (expected 1) |

The DB mutant reported "AssertionError [ERR_ASSERTION]: Missing expected rejection."
The restored database command replayed a fresh chain and passed as shown above.
No committed migration was mutated. This remains sampled behavioural mutation
evidence, not exhaustive per-condition mutation certification.

### LESSONS — R4

| Anomaly | Instance fix | Tool/source cause | Earliest class check | Proof |
| --- | --- | --- | --- | --- |
| A typed callback hint was persisted with unsigned event metadata in its binding | Project both intake and ledger binding to reference fields | Structural assignment in mpesa-platform-callback.ts and structuredClone in platform-payment-ledger.ts | Exact binding equality plus generic ledger projection test | Initial Jest: "Tests:       2 failed, 187 passed, 189 total"; ledger-projection mutant fails; restored 191 tests pass |
| MATCH FULL refusal was hidden by the earlier scope trigger, then its detail was mistaken for the error message | Exercise payment_id null and assert PostgreSQL code 23503 plus exact detail | New database probe originally matched /MATCH FULL/ against Error.message | Full-chain real insert and predicate over code/detail | Initial "'error: PLATFORM_PAYMENT_CALLBACK_UNCORRELATED'", then detail "MATCH FULL does not allow mixing of null and nonnull key values."; restored database proof passes |
| Promise-only fake methods were unnecessarily async | Return Promise.resolve explicitly | MemoryMpesaCallbacks in platform-payment.spec-helper.ts | Package-scoped ESLint | Initial "Async method 'locate' has no 'await' expression"; restored ESLint wrapper passes |

### R4 integration handoff

The final session JSON supplies the containing commit id. This source document
does not attempt to predict its own commit hash.

```json
{
  "verdict": "PARTIAL",
  "commits": [],
  "built": [
    { "point": 1, "tests": "Coordinator requires concrete durable M-Pesa callback intake; existing interface and quote/reservation flow retained" },
    { "point": 2, "tests": "Callback-assisted M-Pesa reference recovery after lost initiation reply, query-before-repair, no re-prompt, duplicate/interleaved/early/late/out-of-order and acknowledgement-loss tests" },
    { "point": 3, "tests": "Separate append-only CONTROL_PLANE receipt store with server-derived nullable tenant scope, exact dispatch correlation, RLS and SQL guards; whole-chain PGlite persistence proof" },
    { "point": 4, "tests": "191 focused tests, 100% statements/functions, unchanged module statement coverage, sampled code/database break-and-restore proofs" }
  ],
  "not_built": [
    { "point": 2, "why": "No concrete independent provider-authenticated M-Pesa amount/receipt source: the official STK/TransactionStatus/PullTransaction pages retrieved in this session expose unauthenticated shells, not the required response/correlation contract. No API or paid result was invented." },
    { "point": 2, "why": "Recovery here requires a valid later M-Pesa callback with its exact persisted dispatch correlation. If the provider never delivers it, or drops both the reference and correlation permanently, the attempt remains indeterminate and is never reissued. Historical dispatches are not backfilled. No broader Stripe lost-reference or signed malformed-reference intake implementation is claimed by R4." },
    { "point": 3, "why": "No real-Postgres regression/contention receipt: the mandatory runner starts Docker, explicitly forbidden by this job. No hosted migration or live provider evidence." },
    { "point": 4, "why": "Security inventory regeneration/review is outside strict lanes; canonical whole-backend verification and exhaustive mutation certification remain integration-owner work." }
  ],
  "ports": [
    "MpesaPlatformCallbackHandler -> MpesaPlatformCallbackIntake",
    "MpesaCallbackStore -> PostgresMpesaCallbackStore over dedicated PlatformPaymentPool",
    "MpesaPlatformConfirmation still requires a concrete independently authenticated financial source; no runtime memory fallback",
    "Integration must forward the exact callback correlation query value as callback argument four; untrusted reservation scope fields confer no authority"
  ],
  "catalogue_entries_needed": [
    "Exact collect, transient checkout read, Stripe callback, correlated M-Pesa callback, scoped reconciliation and verified-evidence read operations",
    "Independent callback CONTROL_PLANE admission, budgets and server-derived scope; owner chooses typed operation ids; nothing enabled in release"
  ],
  "module_registration_needed": [
    "backend/src/app.module.ts: integration-owned module/factories bind coordinator, adapters, custody, dedicated SQL pool, quote/journal/receipt stores, transport and financial confirmation",
    "Integration-owned callback routes/DTOs preserve raw bytes, callback custody and correlation; canonical API projections afterwards",
    "Activation/renewal consumes only conclusive matching evidence, preserves restrictions and invalidates standing caches"
  ],
  "migrations": ["supabase/migrations/20261222203000_platform_payment_callback_receipts.sql"],
  "follow_ups": [
    "Owner reviews scripts/lib/outbound-site-census.mjs and canonically regenerates docs/security/inventories/egress-inventory.json and crypto-inventory.json",
    "Obtain reviewed official independent M-Pesa financial-confirmation operation/version and implement its authenticated amount/receipt/correlation path; keys alone do not complete it",
    "Owner regenerates migration review/restore declarations and runs scripts/run-r124-finance-postgres-regression.sh under Docker authorization",
    "Complete HTTP/module/catalogue/activation wiring outside this lane; keep new candidates dark",
    "Retire stripe-webhook, create-stripe-payment-intent, initiate-mpesa-payment and mpesa-webhook Edge effects only after complete NestJS parity and independent proof"
  ]
}
```

## R6 continuation

Built AC1 to AC8 of the round 6 brief (clause INV-MONEY-271). Proofs, red and
green lines, unconfirmed wire fields, open items and the changed assertions are
in docs/evidence/platform-payments-r6-report.json. The R4 statement that a
concrete independent M-Pesa amount source is missing is superseded: the
authenticated status query verifies the stored initiation amount.
AC9 to AC11 (security review findings) were added in the same round; see the report.

## R7 continuation

The Stripe lost-reply recovery now compares fields, not serialised text: the
jsonb journal reorders keys, and the in-memory double now does the same. A
reused settling event id refuses with a stable code and a journal fact, and a
provider outcome received during a hold is kept as `reportedStatus`. Proofs:
`docs/evidence/platform-payments-r7-database.mjs`; red and green lines and open
items: `docs/evidence/platform-payments-r7-report.json`.

## b1229 repair of the fee boundary claim (verdict finding 1, medium)

| Row | Clause | Requirement | Proof | Falsified by |
| --- | --- | --- | --- | --- |
| B1229-1 | INV-MONEY-271 | The ambient-credential trap MUST also run the payment paths that collect, callback and reconcile of a bound attempt do not reach: both providers' hold and release branches of collect (including a bind that fails after the send), Stripe recovery through the adapter and initiation, checkout, the never-dispatched release, a late success on a released attempt, retireStranded and cancelReservation. | `backend/src/platform-payments/platform-payment-separation.spec.ts`, 'reads no ambient credential while it loads and takes payments' | One of those paths not running under the trap, or reading `process.env`. |
