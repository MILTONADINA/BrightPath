# Integrations Architecture

> **Status:** Target contract under active reconciliation. Existing
> client-side business calls to Supabase Edge Functions are migration debt, not
> an approved pattern. Supabase Auth calls and byte transfer through a
> backend-issued Storage capability are the only client-side exceptions.
> No production release profile is approved: the checked-in shared Edge serve
> boundary denies every hosted function before handler work. That source repair
> is `FIXED_NOT_LIVE` until the exact deployment/orphan receipts tracked in
> `docs/OWNER_ACTIONS.md` exist. The flows below are target contracts, not proof
> that their provider operations are active.

## Payment Integrations

### M-Pesa (Safaricom Daraja)

**Purpose**: Mobile money payments for Kenyan market

**Flow**:
```
1. User initiates payment
2. Frontend → authenticated NestJS payment endpoint
3. NestJS validates tenant, payer, invoice, currency, entitlement, idempotency,
   and provider configuration before requesting the Safaricom STK Push
4. User receives prompt on phone
5. User confirms on phone
6. Safaricom → signed callback endpoint
7. Trusted callback handler verifies provenance and delegates settlement to the
   canonical backend transaction; it never trusts browser-supplied tenant or
   amount data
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
2. Frontend requests a payment intent from the authenticated NestJS API
3. NestJS derives the payable amount and tenant-owned merchant account, then
   creates the Stripe intent; Stripe.js confirms only that returned intent
4. Stripe → signed webhook endpoint
5. Trusted webhook handler delegates the monotonic financial effect to the
   canonical backend settlement transaction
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

2. **Idempotency and atomic settlement**
```typescript
// Trusted callback boundary: the canonical settlement operation owns the
// provider-event reservation and financial effect in one database transaction.
const result = await settlementApi.applyProviderEvent({
  provider: 'stripe',
  eventId: event.id,
  payload: verifiedPayload,
});
```

3. **Retry Handling**
```typescript
// A retry receives the durable prior result. An indeterminate capture remains
// quarantined for reconciliation; it is never blindly re-issued.
if (result.status === 'reconciliation_required') {
  await alertOperations(result.recoveryIdentity);
}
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

1. Define the user outcome, provider failure model, and stable API acceptance
   criteria.
2. Add a validated, authorized, tenant-scoped NestJS contract and provider
   adapter; keep provider secrets in the server-side secret store.
3. Add a minimal trusted callback handler only when the provider requires a
   public webhook boundary. The handler verifies authenticity and delegates
   authoritative writes to the canonical backend transaction.
4. Add idempotency, timeout, retry, duplicate, out-of-order, partial-failure,
   reconciliation, and rollback/containment tests.
5. Add exact-artifact deployment, monitoring, alerting, and recovery evidence,
   then update this file and the applicable ADR.

Browser and native code must not invoke a business Edge Function or Supabase
table directly. Auth-specific ceremonies may use an approved auth function;
all application data reads and writes traverse NestJS.
