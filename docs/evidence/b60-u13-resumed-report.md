# U1/U3 provider-egress continuation receipt

Scope: confirmed candidates U1 / SEC-040 and U3 / SEC-042 only, on the existing
`fix/regression-b60-egress-dns-20261208` branch. Starting HEAD was `84be97afad`.
The initial status already contained six modified backend files, the
invariant/security changes, a wording correction in the historical commands
document, and three untracked evidence transcripts. Those inputs were read and
retained. U2/U4/U5 are not changed or credited as fixed here.

This is bounded local implementation and synthetic diagnostic verification, not
canonical backend coverage, graph convergence, provider activation, release
approval, a live SSRF demonstration, or a deployed change.

## Changes and decision chain

- U1: `backend/src/finance/momo-request-to-pay.helper.ts:124` starts one
  absolute 15,000 ms timer before destination resolution. Expiry rejects before
  POST; after a POST attempt it aborts the request and retains the same
  reference with `providerOutcome: unknown`. A late public DNS answer cannot
  POST. Terminal paths clear the timer and destroy the agent. Existing
  destination pinning, redirect refusal and proxy bypass remain unchanged.
- U3: `backend/src/integrations/integrations-smtp-port.helper.ts:28` refuses
  failed and empty lookup results. Every returned candidate must be public; the
  only value handed to nodemailer is a vetted IP literal. The existing SMTP
  transport retains the original hostname for TLS servername and never gets the
  fallback hostname. No socket or TLS integration is claimed by the synthetic
  recorder.
- `INV-SEC-142` records the request-to-pay budget and indeterminate-outcome
  rule.
  `git show origin/dev:docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` with
  numeric heading parsing printed `ORIGIN_DEV_SEC_MAX=122` and `NEW_SEC_ID=142`.
  `INV-SEC-081` now explicitly names failed/empty DNS refusal and mixed-answer
  refusal. `SECURITY_SPEC.md` section 1.7 links the acceptance rows to feature
  75 FR-006 and feature 73 FR-017, without activating either feature.

## Failing first, then green, then mutation

All Jest commands below run from `backend/`, with:

    export NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules"

Every selection uses explicit `--runTestsByPath`, `--maxWorkers=2`,
`--no-cache --verbose`. There are no source skip/only additions.

1. Restored the pre-fix production behavior temporarily, leaving secure-outcome
   assertions intact. Ran the U1/U3 specs with
   `--testNamePattern='outlives|refuses .* first DNS|control:'`. Receipt:
   `b60-u13-resumed-red.txt`; command output: `U13_RED_EXIT=1`. Jest:
   `Tests:       3 failed, 3 skipped, 2 passed, 8 total`. The three exclusions
   are solely that explicit CLI selection. U1 remained unsettled after 15,001
   fake milliseconds; both SMTP probes recorded loopback via the synthetic
   second lookup. Both positive controls passed.
2. Restored the fixes and ran both complete specs without a name filter.
   `b60-u13-resumed-green.txt`: `Tests:       8 passed, 8 total` and
   `U13_GREEN_EXIT=0`.
3. U1 mutation: extended only the absolute timer from 15,000 to 30,000 ms, then
   ran the U1 spec with `--testNamePattern=outlives`.
   `b60-u13-resumed-mutation-u1.txt`:
   `Tests:       1 failed, 4 skipped, 5 total` and `U1_MUTATION_JEST_EXIT=1`
   (expected). Failure is the unsettled secure assertion, not a setup error.
   Restored 15,000 ms.
4. U3 mutation: reinstated the failed/empty hostname fallback, then ran the full
   U3 spec. `b60-u13-resumed-mutation-u3.txt`:
   `Tests:       2 failed, 1 passed, 3 total` and `U3_MUTATION_JEST_EXIT=1`
   (expected). Restored refusal.
5. Strengthened U1 assertions for the timeout error, cancellation, agent
   cleanup, late DNS and shared DNS/response budget. Added U3 mixed-answer tests
   for loopback, metadata, IPv6 loopback and malformed addresses, plus literal
   IPv4 and IPv6 pinning controls. The final focused run after both mutations
   were restored is `b60-u13-resumed-suites.txt`:
   `Test Suites: 12 passed, 12 total`, `Tests:       142 passed, 142 total`,
   `U13_SUITES_EXIT=0`.
6. Additional U3 mutation after those mixed-answer tests were added: vet only
   the first DNS answer instead of every candidate. The complete U3 suite in
   `b60-u13-resumed-mutation-u3-candidates.txt` reports
   `Tests:       4 failed, 5 passed, 9 total` and
   `U3_ALL_CANDIDATES_MUTATION_JEST_EXIT=1` (expected). Restored all-candidate
   vetting, then reran the focused suites and self-check.
7. Additional existing caller/refusal suites: `b60-u13-resumed-neighbours.txt`:
   `Test Suites: 5 passed, 5 total`, `Tests:       148 passed, 148 total`,
   `U13_NEIGHBOURS_EXIT=0`. Nest ERROR lines in these receipts are expected
   negative-case diagnostics, not an unreported failed test.

Final restored run combined those same selections after the all-candidate
mutation: `b60-u13-resumed-final-suites.txt` reports
`Test Suites: 17 passed, 17 total`, `Tests:       290 passed, 290 total`, and
`U13_FINAL_SUITES_EXIT=0`. It uses the union of the two explicit file lists
below with `--maxWorkers=2 --no-cache --verbose`, not the whole backend suite.

The 12-spec command is:

    pnpm exec jest --runTestsByPath src/finance/b60-unconfirmed-u1-momo-dns-deadline.spec.ts src/finance/momo-request-to-pay.helper.spec.ts src/finance/finance-momo.service.spec.ts src/finance/provider-egress.ssrf.spec.ts src/finance/provider-egress-budget.spec.ts src/finance/b60-review-provider-query-deadline.spec.ts src/finance/payment-provider-query-http.helper.spec.ts src/common/provider-egress-deadline.helper.spec.ts src/queues/processors/import.processor.egress.spec.ts src/queues/provider-webhook-delivery.helper.spec.ts src/integrations/b60-unconfirmed-u3-smtp-dns-fallback.spec.ts src/integrations/integrations-messaging-test.service.spec.ts --maxWorkers=2 --no-cache --verbose

The five additional suites are:

    pnpm exec jest --runTestsByPath src/integrations/integrations.service.spec.ts src/integrations/integrations-messaging-test.fr-006.spec.ts src/finance/momo-initiation-outcome.cov.spec.ts src/common/ssrf-guard.non-public-ranges.spec.ts src/common/egress-guard.refusal-classes.spec.ts --maxWorkers=2 --no-cache --verbose

## Verification commands

- Production typecheck, tracked background process, 1,800-second command budget:
  `cd backend && NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc -p tsconfig.build.json --noEmit`.
  `b60-u13-resumed-typecheck.txt`: `PRODUCTION_TYPECHECK_EXIT=0`.
- Narrow spec/imported-path typecheck:
  `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc -p docs/evidence/b60-u13-resumed.tsconfig.json`.
  `b60-u13-resumed-narrow-typecheck.txt`: `U13_NARROW_TYPECHECK_EXIT=0`.
- Prettier followed by ESLint on the six changed backend TypeScript files,
  explicit paths, `--max-warnings=0`: `U13_FORMAT_ESLINT_EXIT=0`.
- `node scripts/check-spec-traceability.mjs`,
  `node scripts/check-tenancy-invariants.mjs`,
  `node scripts/check-behavioural-proofs.mjs`,
  `node scripts/check-ratchet-maintenance-policy.mjs`,
  `node scripts/check-openapi-breaking.mjs`, and
  `node scripts/check-openapi-response-schemas.mjs` each exited 0 in
  `b60-u13-resumed-static-gates.txt`. Each has its own `GATE_EXIT <name>=0`.
- `node scripts/check-openapi-freshness.mjs`, with `NODE_PATH` resolving the
  installed tslib and an isolated CommonJS temporary parent in the docs tree:
  `b60-u13-resumed-freshness-commonjs.txt` prints
  `PASS: backend/openapi.json exactly matches a fresh deterministic export` and
  `OPENAPI_FRESHNESS_EXIT=0`. No DTO, controller or tracked schema changed, so
  no schema/client regeneration was necessary.
- The first freshness attempt used a docs-tree temporary parent without a
  package type boundary. Its export failed with the exact error
  `ReferenceError: exports is not defined in ES module scope`, exit 1, retained
  in `b60-u13-resumed-freshness.txt`. This was not a stale-schema verdict. A
  temporary parent `package.json` containing `{"type":"commonjs"}` corrected the
  module boundary; the canonical script itself was not changed. Temporary export
  files and that parent package file were removed after success.
- Self-check: `node docs/evidence/b60-u13-resumed-selfcheck.mjs` validates
  scope, forbidden additions relative to origin/dev, retained assertion counts,
  source caps, existing Jest discovery and U2/U4/U5 isolation. The final command
  receipt is `b60-u13-resumed-selfcheck.txt`; the committed three-dot diff is
  also checked after the single commit.
- Full backend suite: NOT RUN (orchestrator). Canonical coverage/receipt and the
  full CI mirror are not claimed. No portal/Flutter changes or full suites.

## Same-shape sweep

Discovery: existing `scripts/egress-census.test.mjs` exports were executed to
print every backend census entry and source line. The same run executed its six
census tests: `EGRESS_CENSUS_EXIT=0`; receipt `b60-u13-resumed-census.txt`. This
proves the inventory/allowlist contract, not an absolute-timeout contract.
Additional file-tool searches inspected `dns.lookup`, `resolveAndVet`,
`assertSafeFetchUrl`, raw axios/HttpService/fetch and SMTP/SDK call paths. The
inherited `b60-u13-20261208-egress-sweep.txt` is preserved as historical source
discovery, not credited as a command rerun in this session.

Reviewed destination paths:

- Tenant MTN/Airtel POST: fixed here. Tenant status GETs at
  `backend/src/finance/payment-provider-query-http.helper.ts:307,336` use the
  shared absolute wrapper in `backend/src/finance/provider-egress.helper.ts:83`.
  Import-by-URL at `backend/src/queues/processors/import.processor.ts:85` uses
  the same vetted, pinned buffered GET with a 30,000 ms ceiling. Their focused
  suites passed above; these GET fixes were inherited, not authored here.
- SMTP test: fixed refusal at the only `resolveSafeSmtpAddress` production
  caller,
  `backend/src/integrations/integrations-messaging-test.service.ts:125,134`. The
  test double confirms no hostname reaches its synthetic transport after
  failed/empty lookup. Public names/literals stay pinned and unsafe candidates
  refuse. No live SMTP socket or certificate ceremony was run.
- Webhook destination vetting:
  `backend/src/queues/provider-webhook-delivery.helper.ts:34` converts failed
  lookup into an empty answer, then the real policy at
  `backend/src/common/graph-provider-webhook-delivery-policy-helper.ts:133`
  refuses it. `pinnedLookup` at helper line 55 returns only the vetted address.
  Callers are delivery processor, platform probe, registration/verification and
  replay. No analogous hostname fallback was found in those inspected paths.
- Validation-only `assertSafeFetchUrl` at `backend/src/common/ssrf-guard.ts:127`
  refuses failed/empty/unsafe lookup; its alumni caller
  (`backend/src/alumni/alumni-job-destination.helper.ts:37`) validates a
  handoff, not a backend HTTP connection. The tenant-domain proof port is a
  disabled/future adapter contract, not a live HTTP implementation.
- Constant-origin fetch paths in
  `backend/src/finance/payment-provider-query-http.helper.ts:137,156,196,271,311,352,365`,
  `backend/src/finance/subscription-mpesa-provider.helper.ts:175,198`, and
  `backend/src/financial/financial-mpesa-daraja.helper.ts:13`,
  `backend/src/financial/financial-mpesa-initiation.helper.ts:233`,
  `backend/src/financial/financial-mpesa-status.service.ts:89` supply
  `AbortSignal.timeout` per request. Resend at
  `backend/src/communication/email/email-resend-transport.helper.ts:113` uses
  10,000 ms per attempt. Their individual provider/socket behavior was not
  retested and is not inferred from the U1/U3 synthetic cases.
- Auth exchange, native revocation, JWKS and web-ceremony transports use
  controller/signal timers before fetch. File-chunk reads at
  `backend/src/files/usage/files-read-storage.adapter.ts:61` use a 10,000 ms
  fetch signal after signing. These operator-origin paths are inventoried, not
  granted live-provider or whole-operation verification here.
- Census `not-network` callbacks in communication broadcast, platform bulk and
  tertiary paging do not open HTTP connections; the integrations module's
  HttpModule import is registration, not a request.

### Remaining sweep sites

These are source-level follow-up boundaries, NOT reproduced new security
findings or claims that all outbound timeouts are fixed. The bounded U1/U3
changes do not silently certify the following sites:

- `backend/src/integrations/integrations-messaging-test.service.ts:125,144`:
  SMTP DNS precedes its separate 5,000 ms connect/greeting timers; no absolute
  resolution-through-verify deadline was added. HTTP probes at `:80,166` and
  `backend/src/integrations/integrations-test.service.ts:108,143,177` declare no
  per-call absolute signal/race; `integrations.module.ts:34` imports bare
  HttpModule. A 10,000 ms default-budget proof remains absent.
- `backend/src/queues/provider-webhook-delivery.helper.ts:47,116`: destination
  resolution precedes the pinned transport's idle timer. Callers:
  `backend/src/queues/processors/webhook.processor.ts:150,215`,
  `backend/src/platform/platform-webhook-test.service.ts:111,150`,
  `backend/src/integrations/integrations-webhooks-ceremony.helper.ts:51,77,88`,
  `backend/src/queues/provider-webhook-delivery.service.ts:107`. Whole-attempt
  DNS/body absolute-budget proofs remain absent; destination pinning is a
  separate reviewed property and is not weakened by this change.
- Source-only axios timeout sites, without an explicit absolute signal/race at
  these call sites:
  `backend/src/finance/finance-gateway-settings.service.ts:167,172`,
  `backend/src/finance/mpesa-stk-push.helper.ts:53,70`,
  `backend/src/finance/stripe-payment-intent-request.helper.ts:21`,
  `backend/src/finance/stripe-pending-intent.helper.ts:48`,
  `backend/src/finance/stripe-refund-provider.helper.ts:171`,
  `backend/src/finance/subscription-stripe-provider.helper.ts:145,177`.
  Installed transport behavior under slow DNS/trickle requires separate probes;
  these are not labelled confirmed gaps from source alone.
- `backend/src/settings/settings-comms-whatsapp-claim.helper.ts:152,186`:
  ownership fetch has no supplied deadline signal. The endpoint is constant and
  its path id is encoded; no SSRF hostname-fallback defect is claimed.
- Operator mail sink at
  `backend/src/communication/email/email-smtp-sink.helper.ts:70,82` declares
  connect/greeting/socket timers but no one-operation absolute deadline. SDK
  boundaries at `backend/src/communication/sms/sms-provider-adapter.ts:61,118`
  and `backend/src/ai/ai-client.ts:30,43` were also inspected: no
  caller-selected destination fallback was found, but their internal DNS/default
  timeouts and retries were not exercised. The SMS SDK require shape is not
  represented by the census's enumerated SDK-import pattern, so census PASS
  alone is not an exhaustive SDK network inventory.

## DECISIONS TAKEN

- Preserve and finish the interrupted checkout; do not switch branch or discard
  inherited evidence. Leave the unrelated intentionally red candidates alone.
- Keep the declared 15,000 ms MoMo budget, not a new 10,000 ms value; the CTO
  default applies only where no timeout is declared. Retain ambiguous POST
  outcomes under feature 75 FR-006 and INV-CONC-002, never release the duplicate
  barrier merely because the local budget expired.
- Use existing spec files discovered by backend Jest's `.*\\.spec\\.ts$` rule;
  no new test-file registration, new CI gate, floor/baseline change or migration
  is needed. Add the invariant and the security acceptance rows in scope.
- Replace the insecure existing assertion at
  `backend/src/integrations/integrations-messaging-test.service.spec.ts:348`:
  before, an unresolved hostname was sent to transport and its error was
  `unable to reach SMTP server`; after, resolution refuses with
  `invalid SMTP host` and transport must not be constructed. The success=false
  assertion remains. `backend/src/finance/finance-momo.service.spec.ts:210` adds
  the abort signal to the exact axios option expectation, retaining its other
  fields.
- Record remaining sweep sites explicitly instead of widening this bounded
  payment/SMTP fix into unproved SDK, webhook, or cross-provider changes.
- No push/deploy/migration-apply, provider request or live production change is
  part of this receipt. No secret file was required. Full backend verification
  remains with the orchestrator.

Historical reproduction reports remain historical: their deliberately red U1/U3
results describe the pre-fix source, not the current bounded fix.
