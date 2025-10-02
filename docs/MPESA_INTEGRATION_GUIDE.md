# M-Pesa Payment Integration Guide

## Overview
The M-Pesa integration allows schools to collect fee payments directly through mobile money using Safaricom's Daraja API. The system supports automatic STK Push, real-time payment verification, and automatic invoice reconciliation.

## Architecture

### Components
1. **Database**: `mpesa_settings` table stores tenant-specific M-Pesa configuration
2. **Edge Functions**:
   - `initiate-mpesa-payment`: Initiates STK Push and creates pending payment
   - `mpesa-callback`: Handles Safaricom webhooks and updates payment status
3. **UI Components**:
   - `MpesaIntegrationCard`: Configuration interface in Settings > Integrations
   - `MpesaPaymentDialog`: Student/parent payment interface
   - `MpesaSubscriptionPaymentDialog`: Subscription billing payment

### Payment Flow
```
1. User clicks "Pay with M-Pesa" → MpesaPaymentDialog opens
2. User enters phone number → Frontend calls initiate-mpesa-payment
3. Edge function sends STK Push → Safaricom sends prompt to phone
4. User enters M-Pesa PIN → Safaricom processes payment
5. Safaricom sends callback → mpesa-callback edge function
6. Callback updates payment & invoice → Frontend polls for status
7. Payment complete → Receipt generated automatically
```

## Setup Instructions

### Step 1: Get Safaricom Daraja API Credentials
1. Visit [Safaricom Developer Portal](https://developer.safaricom.co.ke/)
2. Create an account and login
3. Create a new app in the dashboard
4. Note down:
   - Consumer Key
   - Consumer Secret
   - Business Shortcode (Paybill/Till Number)
   - Passkey (LNM Online Passkey)

### Step 2: Configure in Application
1. Navigate to **Settings > Integrations**
2. Find the **M-Pesa Integration** card
3. Enter your credentials:
   - Business Shortcode: Your Paybill/Till number
   - Consumer Key: From Daraja portal
   - Consumer Secret: From Daraja portal
   - Passkey: LNM Online Passkey
   - Use Sandbox: Toggle ON for testing, OFF for production
4. Click **Save Configuration**
5. Toggle the switch to **Enable** M-Pesa

### Step 3: Test the Integration
1. Go to **Student Fees** page
2. Select an invoice with a balance
3. Click **Pay with M-Pesa**
4. Enter a test phone number (for sandbox: 254708374149)
5. Submit and check your phone for STK Push prompt
6. Enter PIN and verify payment is recorded

## Database Schema

### mpesa_settings Table
```sql
- id: uuid (PK)
- tenant_id: uuid (FK to tenants)
- provider: text (default: 'safaricom')
- is_enabled: boolean
- is_sandbox: boolean
- shortcode: text
- consumer_key: text
- consumer_secret: text
- passkey: text
- callback_url: text (auto-generated)
- created_at: timestamptz
- updated_at: timestamptz
```

### payments Table (Enhanced)
```sql
- id: uuid (PK)
- invoice_id: uuid (FK)
- amount: numeric
- method: payment_method (includes 'mpesa')
- provider: text ('safaricom')
- phone_number: text
- status: payment_status ('pending', 'completed', 'failed')
- payment_reference: text
- transaction_ref: text (M-Pesa receipt number)
- metadata: jsonb (includes CheckoutRequestID, MerchantRequestID)
- webhook_signature: text
- paid_at: timestamptz
- processed_at: timestamptz
- created_at: timestamptz
```

## API Reference

### Edge Function: initiate-mpesa-payment

**Endpoint**: `/functions/v1/initiate-mpesa-payment`

**Authentication**: Required (JWT)

**Request Body**:
```json
{
  "invoiceId": "uuid",
  "phoneNumber": "254712345678",
  "amount": 1000
}
```

**Response (Success)**:
```json
{
  "success": true,
  "paymentId": "uuid",
  "checkoutRequestId": "ws_CO_...",
  "message": "Payment initiated. Please enter your M-Pesa PIN on your phone."
}
```

**Response (Error - Not Configured)**:
```json
{
  "success": false,
  "error": "M-Pesa integration not configured. Please add your API credentials in Settings > Integrations."
}
```

### Edge Function: mpesa-callback

**Endpoint**: `/functions/v1/mpesa-callback`

**Authentication**: None (public webhook)

**Headers Required**:
- `x-webhook-signature`: SHA256 HMAC signature (optional but recommended)

**Request Body**: Safaricom STK Push callback format

**Processing**:
1. Verifies webhook signature (if configured)
2. Extracts payment details from callback
3. Updates payment record with status
4. Updates invoice paid_amount and status
5. Generates receipt for successful payments

## Security Features

### Row Level Security (RLS)
- Only tenant admins/owners can manage M-Pesa settings
- All tenant staff can view settings (read-only)
- Payments are scoped to tenant

### Credential Storage
- Credentials stored in database (encrypted at rest by Supabase)
- Passwords never exposed in API responses
- Edge function uses secure server-side keys

### Webhook Verification
- Optional HMAC signature verification
- Prevents unauthorized callback requests
- Validates payload integrity

## Testing

### Sandbox Mode
When `is_sandbox` is enabled:
- Uses Safaricom sandbox API: `https://sandbox.safaricom.co.ke`
- Test credentials from Daraja portal
- Test phone numbers: 254708374149, 254712345678

### Test Scenarios
1. **Successful Payment**:
   - Use valid test phone
   - Complete STK Push prompt
   - Verify payment status updates to "completed"
   - Check invoice balance is reduced

2. **Failed Payment**:
   - Cancel STK Push prompt
   - Verify payment status updates to "failed"
   - Check invoice balance unchanged

3. **Timeout**:
   - Ignore STK Push prompt
   - Verify payment remains "pending"
   - Frontend should show timeout message

## Production Deployment

### Prerequisites
1. Safaricom production credentials
2. Production callback URL configured
3. `is_sandbox` set to `false`

### Go-Live Checklist
- [ ] Production credentials entered and saved
- [ ] Sandbox mode disabled
- [ ] Test transaction in production
- [ ] Monitor callback logs
- [ ] Verify receipt generation
- [ ] Test payment reconciliation

## Monitoring

### Edge Function Logs
View logs in Lovable Cloud dashboard:
1. Click "View Backend"
2. Navigate to Edge Functions
3. Select function and view logs

### Key Metrics to Monitor
- Payment success rate
- Average payment time
- Failed payment reasons
- Callback response times

## Troubleshooting

### Issue: "M-Pesa integration not configured"
**Solution**: Add credentials in Settings > Integrations

### Issue: STK Push not received
**Causes**:
- Invalid phone number format (must be 254...)
- Phone not M-Pesa registered
- Insufficient M-Pesa balance
- Network issues

### Issue: Payment stuck in "pending"
**Causes**:
- Callback not received from Safaricom
- Callback URL misconfigured
- User didn't complete STK Push

**Solution**: Check edge function logs for callback errors

### Issue: Duplicate payments
**Prevention**: 
- Payment reference uses timestamp + invoice ID
- Idempotency key in payment metadata
- Check for existing pending payment before creating new

## Future Enhancements

### Planned Features
1. Africa's Talking API support (alternative provider)
2. Payment plan integration
3. Partial payment support
4. Automatic retry for failed payments
5. SMS payment reminders
6. Payment receipt via WhatsApp

### Configuration Options
1. Minimum payment amount
2. Payment deadline enforcement
3. Late payment penalties
4. Payment method priorities

## Support

For issues or questions:
1. Check edge function logs
2. Verify credentials in Safaricom portal
3. Test in sandbox mode first
4. Contact Safaricom support for API issues

## API References
- [Safaricom Daraja API Documentation](https://developer.safaricom.co.ke/docs)
- [M-Pesa STK Push Guide](https://developer.safaricom.co.ke/APIs/MpesaExpressSimulate)
- [Webhook Integration](https://developer.safaricom.co.ke/docs#webhooks)
