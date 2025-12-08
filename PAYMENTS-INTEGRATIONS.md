# Payments Integrations

## Supported Payment Methods

| Provider      | Region          | Type          |
| ------------- | --------------- | ------------- |
| M-Pesa        | Kenya, Tanzania | Mobile Money  |
| Stripe        | Global          | Card Payments |
| Bank Transfer | Africa          | Manual        |

## M-Pesa Integration

### STK Push Flow

```
1. User initiates payment
2. Server triggers STK Push via Daraja API
3. User enters PIN on phone
4. M-Pesa processes payment
5. Callback updates invoice status
```

### Configuration

```env
MPESA_CONSUMER_KEY=xxx
MPESA_CONSUMER_SECRET=xxx
MPESA_SHORTCODE=xxx
MPESA_PASSKEY=xxx
MPESA_CALLBACK_URL=https://api.example.com/mpesa/callback
```

### Callback Handling

```typescript
// Edge function handles M-Pesa callback
export async function handleMpesaCallback(request: Request) {
  const { Body } = await request.json();
  const { stkCallback } = Body;

  if (stkCallback.ResultCode === 0) {
    // Payment successful
    await updateInvoiceStatus(stkCallback);
  }
}
```

## Stripe Integration

### Configuration

```env
STRIPE_PUBLISHABLE_KEY=pk_xxx
STRIPE_SECRET_KEY=sk_xxx
STRIPE_WEBHOOK_SECRET=whsec_xxx
```

### Payment Intent Flow

1. Create PaymentIntent on server
2. Client confirms payment
3. Webhook updates invoice

## Idempotency

All payments use idempotency keys:

```sql
CREATE UNIQUE INDEX payments_idempotency_key
ON payments(idempotency_key);
```

## Atomic Transactions

```sql
-- Atomic payment + invoice update
SELECT record_payment_atomic(
  invoice_id,
  amount,
  'mpesa',
  reference
);
```

## Reconciliation

Daily reconciliation check:

1. Compare M-Pesa statement vs records
2. Flag discrepancies
3. Auto-match pending payments
