# Payment Integrations

## Supported Payment Methods

### 1. M-Pesa (Kenya)
- **STK Push** - Direct mobile money payment
- **Paybill/Till Number** - Business account payments
- **Webhook Callbacks** - Payment status updates
- **Idempotency** - Prevents duplicate processing

### 2. Airtel Money (Africa)
- **Mobile Money** - Direct payment
- **Webhook Callbacks** - Payment confirmation
- **Signature Verification** - HMAC verification

### 3. MTN Mobile Money (Africa)
- **MoMo Payments** - Mobile money transfers
- **Webhook Callbacks** - Payment status
- **Signature Verification** - HMAC verification

### 4. Stripe (International)
- **Card Payments** - Credit/debit cards
- **Webhooks** - Payment status updates
- **3D Secure** - Enhanced security

### 5. Bank Transfer
- **Manual Verification** - Admin approval required
- **Receipt Upload** - Proof of payment

## Payment Flow

```
1. User initiates payment
   ↓
2. Select payment method
   ↓
3. Payment provider API call
   ↓
4. Webhook callback received
   ↓
5. Payment verified and recorded
   ↓
6. Invoice updated
   ↓
7. Receipt generated
```

## Implementation

### Payment Provider Abstraction

```typescript
interface PaymentProvider {
  initiate(request: PaymentRequest): Promise<PaymentResponse>;
  verify(transactionId: string): Promise<PaymentStatus>;
}
```

### Webhook Handling

All payment webhooks:
- Verify signature (HMAC)
- Check idempotency
- Process payment
- Update invoice status
- Generate receipt

### Security

- **Signature Verification** - All webhooks verified
- **Idempotency** - Prevents duplicate processing
- **Encryption** - Sensitive data encrypted
- **Audit Logging** - All payment events logged

## Configuration

Payment methods configured per tenant:
- Enable/disable methods
- Configure credentials
- Set webhook URLs
- Configure callback timeouts

For environment variables, see [ENVIRONMENT-VARIABLES.md](ENVIRONMENT-VARIABLES.md).

