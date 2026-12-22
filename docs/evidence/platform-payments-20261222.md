OUT-OF-LANE: supabase/migrations/<new valid owner-assigned timestamp> is needed because reserved prefix 20261222136 fixes minutes at 60..69; backend/src/app.module.ts and the integration owner's HTTP/catalogue/activation bindings remain needed. No release admission is requested by this partial build.

# Platform payment candidates — 2026-12-22

Verdict: PARTIAL. This is a dormant, dependency-injected practice candidate, not a working persisted checkout, a release path, or a production receipt. The containing commit is identified in the final git report rather than self-referenced here.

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
