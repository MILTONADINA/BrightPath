# Payment Test Fixtures

This directory contains test fixtures for payment webhook and integration testing.

## Purpose

These fixtures allow testing payment webhooks without requiring:
- Real payment provider credentials (Stripe, M-Pesa, etc.)
- Live network calls to payment APIs
- Actual payment processing

## Usage

Set `MOCK_PAYMENTS=true` in your test environment to enable mock mode.

## Fixtures

### Stripe Webhooks

#### `stripe-event-valid.json`
Valid Stripe `payment_intent.succeeded` event with proper structure and metadata.

```typescript
// Usage in tests
import stripeEventValid from './stripe-event-valid.json';
const body = JSON.stringify(stripeEventValid);
```

#### `stripe-event-invalid-signature.json`
Event with tampered data for signature verification testing.

### M-Pesa STK Push

#### `mpesa-stk-valid.json`
Valid M-Pesa payment callback with successful transaction.

Fields:
- `CheckoutRequestID`: Unique request identifier
- `MerchantRequestID`: Merchant-side request ID
- `ResultCode`: "0" for success
- `transactionRef`: M-Pesa transaction reference

#### `mpesa-stk-replay.json`
Duplicate payment attempt with same `CheckoutRequestID` for idempotency testing.

### Subscription Payments

#### `subscription-payment-valid.json`
Valid subscription payment webhook payload.

Fields:
- `invoiceId`: Subscription invoice reference
- `amount`: Payment amount in minor units
- `paymentMethod`: Payment provider (e.g., "mpesa")
- `transactionRef`: Unique transaction reference
- `status`: "success" or "failed"

## Test Scenarios

### 1. Signature Verification

```typescript
// Valid signature
const response = await testWebhook(validFixture, 'valid-signature');
expect(response.status).toBe(200);

// Invalid signature
const response = await testWebhook(validFixture, 'invalid-signature');
expect(response.status).toBe(401);
```

### 2. Idempotency

```typescript
// First request
const response1 = await testWebhook(fixture, signature);
expect(response1.status).toBe(200);

// Replay (same event/transaction ID)
const response2 = await testWebhook(fixture, signature);
expect(response2.status).toBe(200);
expect(response2.body).toContain('already_processed');
```

### 3. Error Handling

```typescript
// Malformed JSON
const response = await testWebhook('invalid-json{', signature);
expect(response.status).toBeGreaterThanOrEqual(400);

// Missing required fields
const incomplete = { amount: 1000 }; // Missing invoiceId
const response = await testWebhook(incomplete, signature);
expect(response.status).toBeGreaterThanOrEqual(400);
```

## Environment Variables

Required for mock mode (no actual secrets needed):

```env
MOCK_PAYMENTS=true
SUPABASE_URL=https://test.supabase.co
SUPABASE_SERVICE_ROLE_KEY=test-key

# M-Pesa (mock values)
MPESA_CONSUMER_KEY=mock-key
MPESA_CONSUMER_SECRET=mock-secret
MPESA_SHORTCODE=174379
MPESA_PASSKEY=mock-passkey
MPESA_CALLBACK_URL=https://test.example.com/callback

# Stripe (mock values)
STRIPE_SECRET_KEY=sk_test_mock
STRIPE_WEBHOOK_SECRET=whsec_mock

# Webhook secrets (mock values)
WEBHOOK_SECRET=test-webhook-secret
SUBSCRIPTION_PAYMENT_WEBHOOK_SECRET=test-sub-webhook-secret
```

## Adding New Fixtures

1. Create JSON file with representative data
2. Ensure all required fields are present
3. Use realistic but clearly fake values (e.g., "test-invoice-123")
4. Document the fixture in this README
5. Add corresponding test cases

## Security Notes

- **Never commit real credentials** or webhook secrets
- All fixture data should be clearly identifiable as test data
- Use "test", "mock", or "fake" prefixes in identifiers
- Fixtures should not contain any PII or sensitive information

## Testing Best Practices

1. **Test both success and failure paths**
2. **Verify idempotency** - same input should not cause duplicate processing
3. **Test edge cases** - malformed data, missing fields, invalid signatures
4. **Check error messages** - ensure they don't leak sensitive information
5. **Validate security** - signature verification, timestamp validation, etc.

## Running Tests

```bash
# Run all payment tests
npm run test tests/payments

# Run specific test file
npm run test tests/payments/stripe-webhook.test.ts

# Run with coverage
npm run test:coverage tests/payments

# Enable mock mode
MOCK_PAYMENTS=true npm run test tests/payments
```

## Troubleshooting

### Test failing with "signature invalid"
- Ensure `MOCK_PAYMENTS=true` is set
- Check that signature header is being passed
- Verify fixture JSON is valid

### Test failing with "already processed"
- Clear mock idempotency store between tests
- Use unique transaction IDs for each test case

### Test failing with "not found"
- Mock database lookups are not implemented
- Edge function may need additional mock configuration

## Related Documentation

- [Payment Webhooks Documentation](../../../docs/payments/webhooks.md)
- [Testing Guide](../../../docs/testing.md)
- [Security Best Practices](../../../SECURITY.md)
