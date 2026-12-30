# Webhooks

> **Status — no-profile containment:** the endpoints below are future target
> contracts, not active production operations. ADR-007 is Proposed. Every
> hosted Edge request currently must return
> `503 EDGE_RELEASE_AUTHORITY_UNAVAILABLE` before signature parsing, body/DB
> work or provider effects. The checked-in repair is `FIXED_NOT_LIVE` until the
> receipts in `docs/OWNER_ACTIONS.md` exist. Do not register, re-enable or replay
> a production provider callback.

## Overview

Webhooks receive external events from payment providers and other integrations.

---

## Payment Webhooks

### Where provider callbacks enter (O-55-6, DECIDED)

NestJS owns raw-byte verification and the durable receipt. No Edge Function
webhook is deployed: `stripe-webhook`, `mpesa-webhook`, `mtn-webhook`,
`airtel-webhook` and `whatsapp-webhook` are `NOT_RETAINED` in
`backend/src/common/edge-function-registry.helper.ts`, and
`POST /internal/mobile-money/settle` is absent from the release build. Do not
register any `/functions/v1/*-webhook` URL in a provider console.

The NestJS intake is `POST /api/v1/integrations/callbacks/{providerOperation}`
(feature 55). It answers `404 RELEASE.OPERATION.DISABLED` for every operation
until the operation has a reviewed contract, an enabled contract row and a
signed profile that admits it. No Stripe, M-Pesa, MTN, Airtel or WhatsApp
operation has a contract yet, so there is no callback URL to register for any
of them. The open questions per provider are in
`docs/evidence/provider-callback-ingress-20261128.md`, section 4.

The sections below describe the legacy Edge handlers as they are in the
repository. They are kept as reference for the NestJS rebuild, not as
endpoints.

### Stripe Webhook (legacy Edge handler, not deployed)

**Legacy endpoint (never register it)**: `/functions/v1/stripe-webhook`

**Events Handled**:
- `payment_intent.succeeded`
- `payment_intent.payment_failed`
- `charge.refunded`

**Security**:
```typescript
// Signature verification
const sig = req.headers.get('stripe-signature');
const event = stripe.webhooks.constructEvent(
  body,
  sig,
  STRIPE_WEBHOOK_SECRET
);
```

**Current response:** `503 Service Unavailable` at the outer containment
boundary. The intended admitted-profile handler outcomes are `200` for a
durably processed/reconciled event, `400` for invalid input/signature, and a
retryable failure when durable truth is unavailable.

### M-Pesa Callback (legacy Edge handler, not deployed)

**Legacy endpoint (never register it)**: `/functions/v1/mpesa-webhook`

**Events**:
- STK Push result (success/failure)

**Security** (INV-SEC-036):
- Mandatory shared secret (`MPESA_WEBHOOK_SECRET`, at least 32 characters), compared in constant time, checked first. It is read from the first non-empty of `?s=`, `?secret=` and the last URL path segment (only when the path has two or more segments).
- Authentication: before any state change the function re-queries Daraja's STK Push Query with server-held credentials and acts only if the answer matches the callback (CheckoutRequestID, MerchantRequestID when returned, ResultCode). The documented query response carries no amount, receipt or phone (the code compares an `Amount` only if Daraja ever returns one), so the callback is then bound to the stored payment (tenant, currency KES, and for a success callback the exact stored amount). A reference found in both `payments` and `subscription_payments`, or matching more than one stored payment, is a permanent 403 mismatch (`mpesa-local-binding.ts`), not a retry, UNLESS exactly one matching row carries the server-authored initiation identity (a fee row whose `metadata` holds the provider-accepted `merchant_request_id` equal to the callback's, or a subscription row named by the durable handoff alias in `webhook_logs`); status never selects the row, because a manual payment may be created `pending` with any reference. The bound row's id is carried through settlement, so no other row sharing the reference is read or settled. A 500 is answered only for a retryable failure in the responses table below (a failed database lookup or write, a confirmed success with no usable `CallbackMetadata` or no owned local settlement target, or a failed durable recovery record); nothing is ACKed. The callback's `MpesaReceiptNumber` is written to the payment row (`receipt_number`) only AFTER the claim, which follows the re-query and local binding. It is reference data for reconciliation and display, never an authority: no credit or idempotency decision depends on it. A replay of an already settled payment writes nothing to `payments`, including the receipt (`receipt_number` is `NOT NULL` and minted at creation, so there is no unset value to heal). The confirmed body is also kept in `webhook_logs`.
- Defence in depth only, not authentication: config-driven source IP allowlist (`MPESA_CALLBACK_ALLOWED_CIDRS`, read from `x-forwarded-for`, optional `MPESA_CALLBACK_TRUSTED_HOPS`). IPv4 only: an IPv6 or IPv4-mapped IPv6 client is denied (403). The list itself is refused (503) if it has a prefix shorter than /16, touches non-public space (0/8, 10/8, 172.16/12, 192.168/16, 100.64/10, loopback, link-local, 192.0.0/24, 192.0.2/24, 192.88.99/24 (6to4 relay), 198.51.100/24, 203.0.113/24, 198.18/15, multicast and reserved 224/3), or covers more than 2^17 addresses. A request is denied (403) when `x-forwarded-for` is absent, the chain is shorter than the hop count, any chain entry is empty, or the selected entry is not a bare IPv4 address (an entry with a port is denied). Daraja callbacks carry no signature, so none is verified.

**Responses**, in the order the gates run:

| Status | Body | Meaning |
|---|---|---|
| 503 | `{"error":"Webhook secret not configured"}` | `MPESA_WEBHOOK_SECRET` unset or shorter than 32 characters |
| 403 | `{"error":"Forbidden"}` | secret missing or wrong |
| 503 | `{"error":"Source allowlist not configured","code":"MPESA_ALLOWLIST_NOT_CONFIGURED"}` | allowlist or hop count unusable (unset, empty, malformed, allow-all) |
| 403 | `{"error":"Forbidden"}` | source IP not in the allowlist |
| 405 | `{"error":"Method Not Allowed"}` | not POST |
| 503 | `{"ResultCode":1,"ResultDesc":"Server not configured"}` | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` or `BACKEND_URL` missing |
| 400 | `{"error":"Bad Request"}` | invalid JSON or payload shape |
| 503 | `{"ResultCode":1,"ResultDesc":"Payment status could not be verified; retry"}` | Daraja re-query outage, credential refusal (401/403), any other 4xx except 408 and 429 (which are retryable outages in their own right; a 4xx may be our own shortcode/passkey/base URL), an unset or unrecognised `MPESA_ENVIRONMENT`, unusable answer, "still processing" (4999), or an unexpected error before the provider confirmed the callback; nothing credited, nothing ACKed |
| 403 | `{"error":"Callback not confirmed by provider"}` | Daraja answered and contradicted the callback; permanent (CTO ruling R-M2: never retryable, so a forged callback cannot be retried; a genuine student-fee payment whose callback was refused is recovered by manual reconcile, see INV-SEC-036; `payments/:id/reconcile` cannot see `subscription_payments`, so a refused subscription payment needs the separate owner-subscription procedure in `docs/ops/RUNBOOKS/MPESA_ALLOWLIST_ROTATION.md`); no state change. A durable record is written first; if it cannot be written the answer is the 503 below instead |
| 403 | `{"error":"Callback does not match the stored payment"}` | callback amount or currency differs from the stored payment, the stored currency is NULL or missing (only exactly `KES` passes), or the stored payment has no tenant; no state change. Same durable-record-first rule. The `webhook_logs` row (`local_binding_mismatch`) is the only trace: there is no automatic quarantine, so reconcile these by hand (owner decision pending). The two causes "reference matches more than one stored payment" and "reference matches both payments and subscription_payments" (and a stored payment with no tenant) log that row with `tenantId: null`, so a tenant-scoped reconcile cannot find it; look it up by `provider` and `event_id` instead |
| 503 | `{"ResultCode":1,"ResultDesc":"Rejection could not be recorded; retry"}` | a 403 above could not be recorded durably; retry so the callback is not lost |
| 500 | `{"ResultCode":1,"ResultDesc":"Retry settlement"}` or `"Server error"` | settlement or recovery write failed, a confirmed SUCCESS callback without usable `CallbackMetadata` (left pending for reconciliation; the anomaly is logged first) or matching no stored payment (`has no owned local settlement target`; retryable, never dropped), reference-handoff repair failed, the local binding database lookup failed, or an idempotency lookup failed; retryable, nothing is ACKed |
| 200 | `{"ResultCode":0,"ResultDesc":"Success"}` | processed, OR a confirmed NON-success callback (failure/cancel) that matches no stored payment (recorded as unowned in `webhook_logs`, nothing credited) |
| 200 | `{"ResultCode":0,"ResultDesc":"Already processed"}` | idempotent duplicate or settled replay; nothing changed |
| 200 | `{"ResultCode":0,"ResultDesc":"Review required","needs_review":true}` | replay of a payment whose settlement is quarantined for manual review |
| 200 | `{"ResultCode":0,"ResultDesc":"Review required","needs_review":true}` | a re-query-confirmed SUCCESS callback for a stored fee payment already closed as `failed` or `cancelled`: the row is left untouched, a `webhook_logs` recovery record is written (if it cannot be, the answer is a retryable 500) and the callback is ACKed instead of looping; reconcile by hand |
| 200 | `{"ResultCode":0,"ResultDesc":"Accepted"}` | an error after the provider confirmed the callback, answered 200 because a durable `webhook_logs` recovery record was written; reconcile from that row |

Status mapping of a confirmed callback: ResultCode 0 is `completed`; 1031, 1032 and 1037 are `cancelled`; EVERY other non-zero code (1, 1001, 1019, 1025, 2001, unknown) is `failed`. Daraja sends one final callback per STK push, so no code is left `pending`. Extra `CallbackMetadata` items (for example `Balance`) are ignored, with or without a value; only `Amount`, `TransactionDate` and `PhoneNumber` must be present and valid.

The 503 re-query body and the 500 settlement-retry body both carry `ResultCode` 1 ("retry me"); they differ by HTTP status and `ResultDesc`.

The table describes the handler. For a hosted project the entrypoint wrapper `supabase/functions/_shared/release-contained-serve.ts` answers `EDGE_RELEASE_AUTHORITY_UNAVAILABLE` (503) before the handler runs, so none of these outcomes is reachable there until the release authority admits the function; see the containment runbook.

---

## Webhook Best Practices

### Idempotency

Each event is logged to prevent duplicate processing:

```typescript
// Check if already processed
const { data: existing } = await supabase
  .from('webhook_logs')
  .select()
  .eq('event_id', event.id)
  .single();

if (existing) {
  return new Response('Already processed', { status: 200 });
}
```

### Retry Handling

| Provider | Retry Strategy |
|----------|---------------|
| Stripe | Exponential backoff, up to 3 days |
| M-Pesa | Safaricom's redelivery schedule is not documented in this repository; do not rely on it. A callback answered non-2xx may be lost, and there is no automatic STK-query settlement: a manual reconcile is needed for student-fee payments only (`POST payments/:id/reconcile`, supplying the receipt number; it cannot see `subscription_payments`; see `docs/ops/RUNBOOKS/MPESA_ALLOWLIST_ROTATION.md`). |

### Logging

All webhook events are logged:

> **SUPERSEDED (preflight G1.5, 2026-11-26):** the Edge-side example below drops the
> `{ error }` result and writes no `tenant_id`. Edge writes whose loss affects
> money, authentication or entitlement must check `{ error }`
> (`supabase/AGENTS.md`, "Edge Function correctness"); the current dedup and
> tenant resolution live in `supabase/functions/stripe-webhook/dedup-tenant.ts`.
> The endpoints remain under the no-profile containment above.

```typescript
await supabase.from('webhook_logs').insert({
  provider: 'stripe',
  event_type: event.type,
  event_id: event.id,
  payload: event.data,
  status: 'processed',
  processed_at: new Date().toISOString()
});
```

---

## Local-only testing of future handlers

Only a local Supabase runtime whose provisioned `SUPABASE_URL` is literal
loopback may enter a handler. Use sandbox/mocked provider identities and zero
production credentials; a hosted callback test is not authorized.

### Stripe CLI

Only for exercising the legacy Edge handler on a loopback runtime; it is not
the Stripe ingress (see "Where provider callbacks enter" above).

```bash
# Install Stripe CLI
brew install stripe/stripe-cli/stripe

# Forward webhooks to the local, loopback-only legacy handler
stripe listen --forward-to localhost:54321/functions/v1/stripe-webhook

# Trigger test event
stripe trigger payment_intent.succeeded
```

### M-Pesa Sandbox

Use Safaricom Daraja sandbox for testing.

---

## Monitoring

| Metric | Alert Threshold |
|--------|-----------------|
| Webhook failures | > 5% in 1 hour |
| Processing time | > 10 seconds |
| Queue depth | > 100 pending |
