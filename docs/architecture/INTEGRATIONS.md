# Integrations Architecture

## Payment Integrations

### M-Pesa (Safaricom Daraja)

**Purpose**: Mobile money payments for Kenyan market

**Flow**:
```
1. User initiates payment
2. Frontend → Edge Function (initiate-mpesa-payment)
3. Edge Function → Safaricom API (STK Push)
4. User receives prompt on phone
5. User confirms on phone
6. Safaricom → Callback URL (webhook)
7. Edge Function → Update payment status in DB
```

**Configuration**:
- `MPESA_CONSUMER_KEY`
- `MPESA_CONSUMER_SECRET`
- `MPESA_PASSKEY`
- `MPESA_SHORTCODE`

### Stripe

**Purpose**: Card payments for international market

**Flow**:
```
1. User enters card details (Stripe Elements)
2. Stripe.js creates payment intent
3. Payment processed by Stripe
4. Stripe → Webhook (stripe-webhook)
5. Edge Function → Update payment status in DB
```

**Configuration**:
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `VITE_STRIPE_PUBLISHABLE_KEY`

---

## Communication Integrations

### SMS (Africa's Talking)

**Purpose**: SMS notifications, OTP, announcements

**Features**:
- Bulk SMS
- Delivery reports
- Sender ID

### WhatsApp (Coming Soon)

**Purpose**: Rich messaging, document sharing

### Email (Resend/SendGrid)

**Purpose**: Transactional emails, reports

---

## Webhook Security

All webhooks implement:

1. **Signature Verification**
```typescript
// Stripe example
const sig = req.headers.get('stripe-signature');
const event = stripe.webhooks.constructEvent(body, sig, secret);
```

2. **Idempotency**
```typescript
// Check if already processed
const existing = await supabase
  .from('webhook_logs')
  .select()
  .eq('event_id', event.id)
  .single();
if (existing) return; // Already processed
```

3. **Retry Handling**
```typescript
// Log for retry visibility
await supabase.from('webhook_logs').insert({
  provider: 'stripe',
  event_id: event.id,
  status: 'processed'
});
```

---

## Integration Health Monitoring

| Check | Frequency | Alert |
|-------|-----------|-------|
| Payment gateway reachable | 5 min | Slack |
| Webhook last success | 30 min | Email |
| SMS balance low | Daily | Dashboard |

---

## Adding New Integrations

1. Create Edge Function in `supabase/functions/`
2. Add secrets to Supabase dashboard
3. Implement webhook handler if needed
4. Add monitoring checks
5. Document in this file
