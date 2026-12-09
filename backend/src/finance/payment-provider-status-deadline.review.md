# Payment status absolute-deadline review (SEC-015 / INV-SEC-125)

## Outcome and boundary

The approved SEC-015 follow-up requires a slow but active provider to stop consuming a worker without inventing an authoritative payment outcome. MTN and Airtel tenant collection status GETs now use the existing common deadline wrapper with `deadlineMs: PROVIDER_TIMEOUT_MS` (8000 ms), matching their unchanged inactivity budget. No provider-wide combined OAuth-plus-status deadline is claimed: each individual HTTP call has its own budget.

The sibling request-to-pay path now bounds DNS and the buffered axios POST at its existing 15000 ms budget. The generic deadline supplies an abort signal, rejects with `ProviderEgressTimeoutError`, and clears its unref'ed timer in `finally`. A DNS answer arriving after expiry cannot dispatch a POST. Pre-dispatch refusals remain definite; a dispatched timeout retains the external reference and `providerOutcome: 'unknown'`. The same HTTPS agent, destination vetting, proxy refusal, redirect refusal, GET byte ceiling and inactivity timeouts remain in place.

The payment-status regression exercises the real query service, stale-fee classifier and cleanup resolver. Timeout returns an unknown observation, writes only retry metadata, leaves the payment pending, does not update its invoice and does not create a terminal resolution audit. The response double sends one byte every 1000 ms, explicitly resets the socket inactivity timer, and never emits end. Each new test has a 1900 ms real Jest deadline; provider time is advanced with fake timers.

## INV-VERIFY-013: every production provider egress helper caller

- backend/src/finance/payment-provider-query-http.helper.ts:307 — MTN tenant collection status GET: absolute 8000 ms, including DNS and the complete buffered body; inactivity remains 8000 ms.
- backend/src/finance/payment-provider-query-http.helper.ts:337 — Airtel tenant collection status GET: absolute 8000 ms, including DNS and the complete buffered body; inactivity remains 8000 ms.
- backend/src/queues/processors/import.processor.ts:85 — caller-supplied import download: existing absolute 30000 ms and inactivity 30000 ms, retaining MAX_IMPORT_FILE_BYTES; unchanged.
- backend/src/common/provider-egress-deadline.helper.ts:64 — forwarding call to the low-level guarded GET, not a separate business destination: inside the caller-required absolute deadline (8000 ms status / 30000 ms import).
- backend/src/finance/provider-egress.helper.ts:76 — GET's internal vetProviderEgress call: inherits the common wrapper deadline; the low-level primitive itself remains deliberately timer-free and is reached by production GETs only through that wrapper.
- backend/src/finance/momo-request-to-pay.helper.ts:129 — shared MTN/Airtel request-to-pay vetProviderEgress call: inside withProviderEgressDeadline at :126, absolute 15000 ms through DNS and the axios POST at :133; inactivity remains 15000 ms. Fixed as a sibling helper consumer, not left as debt.

There are no production helper consumers for M-Pesa or Stripe. Their fixed-origin calls in backend/src/finance/payment-provider-query-http.helper.ts remain unchanged: M-Pesa OAuth :137 and status :156, Stripe status :196, official MTN OAuth :271 and status :312, official Airtel OAuth :354 and status :367. Each already supplies AbortSignal.timeout(PROVIDER_TIMEOUT_MS), retaining the signal during response JSON consumption. No MTN/Airtel token exchange uses providerEgressGet.

Test-only helper callers and forwarders, left unchanged because they use injected transports or mocks rather than production destinations:

- backend/src/common/provider-egress-deadline.helper.spec.ts:43,:71 — absolute-deadline GETs (50 ms); response-path cleanup and DNS expiry.
- backend/src/queues/processors/import.processor.egress.spec.ts:35 — real deadline helper forwarding with injected resolver/transport; inherits the import caller's 30000 ms budget.
- backend/src/common/egress-guard.refusal-classes.spec.ts:168,:210,:255,:258 — deliberately low-level guard GETs without an absolute timer; injected immediate-response transports prove refusal and pinning independently.
- backend/src/common/egress-guard.refusal-classes.spec.ts:83,:102,:131,:149,:182,:188,:194,:227 — vetProviderEgress-only refusal/pinning tests; no outbound HTTP operation to bound.
- backend/src/finance/provider-egress.bypass.spec.ts:6 — vetProviderEgress-only test with an injected resolver; no HTTP operation.
- backend/src/finance/payment-provider-query-http.helper.spec.ts:12 — mocked low-level GET forwards to the test's fetch mock at :15, not a real socket; the new status-deadline spec exercises the real wrapper separately.
- backend/src/queues/processors/import.processor.spec.ts:17 — mocked low-level GET, with the import call's deadline asserted at :158; no actual socket.

The separate pinned webhook POST transport is not a providerEgressGet/vetProviderEgress caller; this bounded payment/import helper census does not establish conformance for unrelated HTTP, SMTP or SDK transports.

## Edge-function sites (reported only)

Repository search found no providerEgressGet, vetProviderEgress or withProviderEgressDeadline callers in supabase/functions. The following MTN/Airtel sites call their fixed provider origins directly, with no explicit absolute abort/deadline in their request options. They are left unchanged because this task authorizes backend fixes only:

- supabase/functions/mtn-webhook/provider-status.ts:115 — authoritative-verification OAuth POST; :153 — authoritative status GET (destination at :154).
- supabase/functions/initiate-mtn-payment/provider.ts:90 — OAuth POST; :133 — collection POST.
- supabase/functions/initiate-airtel-payment/index.ts:537 — OAuth POST; :570 — collection POST.

The Airtel webhook performs callback bearer validation at supabase/functions/airtel-webhook/index.ts:175-177, not its own provider status/token query. Edge deadline follow-up remains outside this backend-only change.

## Clause and local evidence

Reservation provenance correction: the registry and reserve-inv.py are outside this checkout and were not inspected in this round. The CTO supplied the following as an "orchestrator-provided registry line, not inspectable from this checkout":

```text
INV-SEC-125	egress-status-absolute-deadline-20261206	2026-12-06 19:53:20
```

This is attributed owner-provided evidence, not a claim that this worker executed reserve-inv.py or independently verified the external registry. The identifier remains INV-SEC-125.

Failing first: the status spec reported `Tests:       4 failed, 4 total` before switching either GET to the wrapper. The request-to-pay sweep spec reported `Tests:       3 failed, 1 passed, 4 total` before adding its absolute bound. The first combined corrected run reported `Tests:       8 passed, 8 total`.

Mutation proof: routing only MTN back to the low-level guarded GET and removing its deadline produced `Tests:       2 failed, 2 passed, 4 total` in payment-provider-status-deadline.spec.ts. The Airtel tests remained green. Re-applying the MTN wrapper/deadline edit (no stash/reset/checkout) restored `Tests:       4 passed, 4 total`.

The focused preservation run reported `Test Suites: 13 passed, 13 total` and `Tests:       230 passed, 230 total`. This is diagnostic local evidence, not canonical backend closure, code convergence, release readiness or a deployment claim. No existing assertion was replaced, deleted or suppressed.

## Independent-verifier follow-up, round 3

The preceding call-site census was limited to the payment/import guard consumers; it was not evidence that other HTTP clients conformed. This round addresses the verifier's additional backend sites under INV-SEC-125. Decision CTO-EGRESS-CONNTEST-BUDGET-001 supplies the 10000 ms absolute budget only where no timeout previously existed; existing budgets are retained, not raised.

| Boundary | Named budget | Regression and preserved outcome |
| --- | --- | --- |
| Finance M-Pesa and Stripe connection tests | GATEWAY_CONNECTION_TIMEOUT_MS = 10000 | finance-http-deadline.spec.ts: both fail as report data; no successful connection on an incomplete body |
| M-Pesa OAuth and STK initiation | MPESA_TOKEN_TIMEOUT_MS = 10000; MPESA_STK_TIMEOUT_MS = 15000 | finance-http-deadline.spec.ts: OAuth expiry never sends STK; dispatched STK expiry remains MpesaProviderOutcomeUnknownError |
| Stripe intent creation, existing-intent recovery, refund, subscription creation and recovery | STRIPE_REQUEST_TIMEOUT_MS = 15000 in each boundary | finance-http-deadline.spec.ts: stable intent/refund/subscription keys, no retry, duplicate refusal, unknown subscription outcomes |
| Integration M-Pesa, Airtel, Stripe connection probes | CONNECTION_TEST_TIMEOUT_MS = 10000 | integrations-http-deadline.spec.ts: failed connection reports; existing public provider-admission tests remain separate and authoritative |
| Africa's Talking and WhatsApp HTTP connection probes | MESSAGING_TEST_TIMEOUT_MS = 10000 | integrations-http-deadline.spec.ts: failed connection reports; SMTP retains its 5000 ms connection and greeting timeouts |
| Meta ownership verification | META_OWNERSHIP_TIMEOUT_MS = 10000 | settings-meta-deadline.spec.ts: abort through real fetch JSON consumption, retryable 503, late header response cannot start JSON consumption |
| Webhook verification, worker delivery, platform probe | WEBHOOK_ATTEMPT_TIMEOUT_MS / WEBHOOK_TEST_TIMEOUT_MS = 5000 | webhook-http-deadline.spec.ts: consumed verification-body trickle aborts, DNS and POST share one deadline, stalled DNS cannot dispatch later; dispatched worker/platform timeouts remain indeterminate |

The Axios and Nest HttpService adapters use provider-http-deadline.helper.ts, which retains the common absolute deadline's signal through the installed Axios adapter's buffered response. The local HTTP regression server sends a chunk every 250 ms and never ends; fake time advances the production budget, and real socket closure is observed. The wrapper does not change provider headers, idempotency keys or existing inactivity timeouts.

Webhook callers capture a single deadlineAt before destination resolution and pass it through the pinned POST. Registration and replay vetting also bound DNS. The shared resolver's optional deadline leaves the already accepted payment/import guard wrappers in charge of their own typed deadlines and budgets. Resolver expiry is a pre-dispatch refusal; a dispatched POST timeout retains the existing indeterminate classification. Status-only responses close the unused body immediately instead of draining it forever. Verification still captures only its bounded prefix, keeps the request deadline until end/error, never follows redirects and uses the same vetted literal address and TLS hostname.

Failing-first evidence in this session: the new finance/integration/Meta battery reported `Tests:       16 failed, 16 total` with DEADLINE_RED_EXIT=1. The webhook battery reported `Tests:       8 failed, 4 passed, 12 total` with WEBHOOK_RED_EXIT=1. Initial corrected runs reported `Tests:       16 passed, 16 total` with DEADLINE_GREEN_EXIT=0 and `Tests:       12 passed, 12 total` with WEBHOOK_GREEN_EXIT=0.

Mutation evidence: removing the common absolute abort made all 16 finance/integration/Meta regressions fail (HTTP_ABORT_MUTATION_EXPECTED_FAILURE_EXIT=1). Removing the webhook DNS race and POST wall-clock timer produced `Tests:       7 failed, 5 passed, 12 total` (WEBHOOK_MUTATION_EXPECTED_FAILURE_EXIT=1). Both mutations were restored using targeted edits, without changing assertions.

Additional caller-specific mutation: removing only deadlineAt from the ceremony, worker and platform POST options produced `Tests:       3 failed, 11 passed, 14 total` (WEBHOOK_SHARED_BUDGET_MUTATION_EXPECTED_FAILURE_EXIT=1). Each caller then incorrectly granted a fresh POST budget after 4900 ms of DNS. The shared timestamps were restored. A corrected focused restoration run reported `Tests:       86 passed, 86 total` with RESTORED_DEADLINES_EXIT=0 before that additional mutation.

The first preservation run exposed a too-broad initial resolver deadline that changed the accepted request-to-pay DNS error class. The resolver was corrected to accept an optional caller deadline; the original payment/import timeout ownership is preserved. Three existing assertions are strengthened to include the new signal or shared deadline argument, with their original URL, credential, timeout and scope expectations intact:

- settings-comms-whatsapp-claim.helper.spec.ts:403: original exact headers -> same exact headers plus AbortSignal.
- stripe-pending-intent.helper.spec.ts:36: original exact authorization and 15000 ms timeout -> same values plus AbortSignal.
- platform-webhook-test.service.spec.ts:92: original exact URL, resolver and vetting flag -> same arguments plus the absolute deadline timestamp.

This remains a bounded local verification task. The complete backend suite and canonical coverage receipt belong to the orchestrator; no production readiness, deployment or independent external-registry inspection is asserted.

Final restored diagnostic battery: `bash backend/scripts/check-provider-deadlines.sh` reported `Test Suites: 30 passed, 30 total`, `Tests:       398 passed, 398 total` and `PROVIDER_DEADLINE_BATTERY_EXIT=0`. The script records the exact explicit test inventory and caps Jest at three workers. An earlier manually typed invocation used the wrong directory for webhooks.FR-013.spec.ts and failed with ENOENT; the script uses its actual integrations/ path, and no test was skipped or removed.

Final production typecheck returned FINAL_EGRESS_TYPECHECK_EXIT=0. Backend-local Prettier was applied before the zero-warning changed-file ESLint run, which returned EGRESS_ESLINT_EXIT=0. The required spec-traceability, tenancy-invariants, OpenAPI-breaking, OpenAPI-freshness and OpenAPI-response-schema commands each returned exit 0, as did the god-file guard. OpenAPI freshness reported `PASS: backend/openapi.json exactly matches a fresh deterministic export`; no wire schema or generated projection changed.
