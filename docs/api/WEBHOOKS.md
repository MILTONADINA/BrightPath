# Webhooks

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

**Response**:
- `200 OK` - Event processed
- `400 Bad Request` - Invalid signature
- `500 Error` - Processing failed (triggers retry)

### M-Pesa Callback

**Endpoint**: `/functions/v1/mpesa-callback`

**Events**:
- STK Push result (success/failure)

**Security**:
- IP whitelist (Safaricom IPs)
- Request signature verification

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

## Testing Webhooks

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
