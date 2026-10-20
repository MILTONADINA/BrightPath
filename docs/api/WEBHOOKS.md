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

### Stripe Webhook

**Endpoint**: `/functions/v1/stripe-webhook`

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

### M-Pesa Callback

**Future endpoint**: `/functions/v1/mpesa-webhook`

**Events**:
- STK Push result (success/failure)

**Security**:
- Authentication: before any state change the function re-queries Daraja's STK Push Query with server-held credentials and acts only if the answer matches the callback (CheckoutRequestID, MerchantRequestID, ResultCode, and amount when returned). Contradiction: `403`, no change. Query outage or unusable answer: `503` with `ResultCode` 1 (retryable, nothing credited).
- Additional check: path/query shared secret (`MPESA_WEBHOOK_SECRET`), constant-time comparison.
- Defence in depth only, not authentication: config-driven source IP allowlist (`MPESA_CALLBACK_ALLOWED_CIDRS`, read from `x-forwarded-for`, optional `MPESA_CALLBACK_TRUSTED_HOPS`). Unset, empty, malformed or allow-all (`0.0.0.0/0`, `::/0`) values answer `503` with `code: MPESA_ALLOWLIST_NOT_CONFIGURED`. Daraja callbacks carry no signature, so none is verified.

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
| M-Pesa | 3 retries, 60 second intervals |

### Logging

All webhook events are logged:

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

```bash
# Install Stripe CLI
brew install stripe/stripe-cli/stripe

# Forward webhooks to local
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
