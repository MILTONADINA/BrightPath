# Runbook: M-Pesa Payment Failures

**Last Updated:** December 18, 2025

---

## Symptoms

- Users report payment not processing
- M-Pesa STK Push not appearing on phone
- "Transaction failed" errors
- Payments stuck in "pending" status
- Sentry errors from M-Pesa integration

---

## Quick Diagnostics

### Step 1: Check M-Pesa Service Status

```bash
# Check Daraja API status
curl -I https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials

# Expected: 200 or 401 (means API is up)
# If timeout or 5xx: M-Pesa API is down
```

### Step 2: Check Recent Payments

```sql
SELECT
  id,
  amount,
  phone_number,
  status,
  provider_transaction_id,
  created_at,
  error_message
FROM payments
WHERE payment_method = 'mpesa'
  AND created_at > NOW() - INTERVAL '1 hour'
ORDER BY created_at DESC
LIMIT 20;
```

### Step 3: Check Webhook Logs

```bash
# View Supabase Edge Function logs
supabase functions logs mpesa-webhook --limit 50

# Or check in Supabase Dashboard:
# Project > Edge Functions > mpesa-webhook > Logs
```

---

## Common Issues & Fixes

### Issue 1: STK Push Not Reaching Customer Phone

**Cause**: Invalid phone number format

**Diagnostic**:

```sql
-- Check phone number format
SELECT phone_number, COUNT(*)
FROM payments
WHERE payment_method = 'mpesa'
  AND status = 'failed'
  AND created_at > NOW() - INTERVAL '24 hours'
GROUP BY phone_number;
```

**Fix**:

- Verify phone number is in format: `254XXXXXXXXX`
- Check `formatPhoneNumber()` function in `mpesa-config.ts`
- Test with known working number

**Code Check**:

```typescript
// src/lib/payments/processors/mpesa-config.ts
export function formatPhoneNumber(phone: string): string {
  // Should convert 0712345678 => 254712345678
  let cleaned = phone.replace(/[\s\-\(\)]/g, "");
  if (cleaned.startsWith("0")) {
    cleaned = "254" + cleaned.substring(1);
  }
  return cleaned;
}
```

### Issue 2: "Insufficient Balance" Error

**Cause**: Customer has insufficient M-Pesa balance

**Diagnostic**:

```sql
SELECT error_message, COUNT(*)
FROM payments
WHERE payment_method = 'mpesa'
  AND error_message LIKE '%insufficient%'
  AND created_at > NOW() - INTERVAL '24 hours'
GROUP BY error_message;
```

**Fix**:

- This is a user error, not a system issue
- Display clear error message to user
- Suggest retry with sufficient balance

### Issue 3: Webhook Not Receiving Callbacks

**Cause**: M-Pesa webhook URL misconfigured or unreachable

**Diagnostic**:

```bash
# Check if webhook is accessible
curl -I https://[YOUR_DOMAIN]/functions/v1/mpesa-webhook

# Expected: 200 or 405 (Method Not Allowed is OK for GET)
# If timeout: webhook unreachable

# Check Supabase function status
supabase functions list
```

**Fix**:

1. Verify `MPESA_CALLBACK_URL` in `.env`:

   ```
   VITE_MPESA_CALLBACK_URL=https://[PROJECT_REF].supabase.co/functions/v1/mpesa-webhook
   ```

2. Ensure Edge Function is deployed:

   ```bash
   supabase functions deploy mpesa-webhook
   ```

3. Check IP whitelisting (M-Pesa IPs change rarely):
   ```typescript
   // Safaricom M-Pesa callback IPs (update if Safaricom changes)
   const SAFE ARICOM_IPS = ['196.201.214.200', '196.201.214.206', /*...*/];
   ```

### Issue 4: OAuth Token Expired

**Cause**: Access token caching issue

**Diagnostic**:

```typescript
// Check Sentry for errors containing "401" or "token"
```

**Fix**:

- OAuth tokens are cached for 3600s in `mpesa.ts`
- Clear token cache and retry:

  ```typescript
  // Manually clear (or wait 1 hour)
  // Token is stored in memory, restarting app clears it
  ```

- Check credentials:
  ```bash
  # Verify env variables are set correctly
  echo $VITE_MPESA_CONSUMER_KEY
  echo $VITE_MPESA_CONSUMER_SECRET
  ```

### Issue 5: Duplicate Transaction Prevention

**Cause**: User submits payment multiple times

**Diagnostic**:

```sql
SELECT
  invoice_id,
  COUNT(*) as payment_count
FROM payments
WHERE payment_method = 'mpesa'
  AND created_at > NOW() - INTERVAL '1 hour'
GROUP BY invoice_id
HAVING COUNT(*) > 1;
```

**Fix**:

- Implement client-side button disable after click
- Check for idempotency in payment initiation
- Add unique constraint on (invoice_id, provider_transaction_id)

---

## Emergency Actions

### Scenario: Mass Payment Failures (>10 users in 5 min)

1. **Check M-Pesa API Status** (Step 1 above)
2. **If M-Pesa is down**:

   - Update status page
   - Notify users via in-app message
   - Monitor for recovery
   - No code changes needed

3. **If API is up, check credentials**:

   ```bash
   # Test OAuth (will fail if credentials wrong)
   node scripts/test-mpesa-auth.js
   ```

4. **If credentials invalid**:
   - Check if Consumer Key/Secret rotated
   - Update environment variables
   - Redeploy application/functions

### Scenario: Payments Stuck in "Pending"

1. **Check webhook delivery**:

   ```sql
   SELECT
     id,
     created_at,
     status,
     provider_transaction_id
   FROM payments
   WHERE status = 'pending'
     AND created_at < NOW() - INTERVAL '10 minutes'
   LIMIT 20;
   ```

2. **Manually query M-Pesa for status**:

   ```bash
   # Use query transaction status API
   # Implement in: src/lib/payments/processors/mpesa.ts
   const status = await mpesaClient.queryTransactionStatus(transaction_id);
   ```

3. **Update database**:
   ```sql
   UPDATE payments
   SET status = 'completed',  -- or 'failed'
       updated_at = NOW()
   WHERE provider_transaction_id = '[MPESA_CODE]';
   ```

---

## Testing M-Pesa Integration

### Sandbox Test Numbers

- Test phone: `254708374149` (Safaricom sandbox)
- Test amount: Any amount works in sandbox
- Test PIN: `1234` (default sandbox PIN)

### Test Command

```bash
npm run test:mpesa-sandbox
# Or manually:
curl -X POST https://[YOUR_DOMAIN]/api/payments/mpesa \
  -H "Content-Type: application/json" \
  -d '{
    "phone_number": "254708374149",
    "amount": 100,
    "account_reference": "TEST001"
  }'
```

---

## Monitoring

### Key Metrics to Watch

- M-Pesa success rate (should be >95%)
- Average confirmation time (<60 seconds)
- Pending transaction age (alert if >10 min)
- Webhook failure rate

### Set Up Alerts

```yaml
# Example Grafana alert
- alert: MpesaHighFailureRate
  expr: (mpesa_failed_payments / mpesa_total_payments) > 0.10
  for: 5m
  annotations:
    summary: "M-Pesa failure rate above 10%"
```

---

## Escalation

Escalate to **Payments Team Lead** if:

- M-Pesa API down >30 minutes
- Success rate <70% for >15 minutes
- Unable to identify cause
- Safaricom support needed

**Safaricom Support**:

- Email: apisupport@safaricom.co.ke
- Portal: https://developer.safaricom.co.ke/support

---

## Post-Resolution Checklist

- [ ] Update payment status in database
- [ ] Notify affected users
- [ ] Document root cause
- [ ] Update monitoring if new failure mode discovered
- [ ] Review error handling in code
- [ ] Consider adding retry logic if appropriate

---

## References

- [M-Pesa Daraja API Documentation](https://developer.safaricom.co.ke/Documentation)
- [BrightPath M-Pesa Integration Code](file:////Users/milto/Projects/BrightPath/src/lib/payments/processors/mpesa.ts)
- [M-Pesa Error Codes Reference](https://developer.safaricom.co.ke/APIs/MpesaExpressSimulate/ErrorCodes)
