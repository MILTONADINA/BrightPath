# Edge Function Security Audit - verify_jwt=false Functions

## Overview

This document audits all Edge Functions with `verify_jwt=false` in `supabase/config.toml`. These functions bypass JWT verification and must implement alternative security measures.

**Total Functions Audited:** 19

## Security Requirements

Each function with `verify_jwt=false` must have:

1. ✅ **HMAC Verification** - For webhooks/cron jobs (using `withHmacAuth`)
2. ✅ **Signature Verification** - For payment provider webhooks (Stripe, M-Pesa)
3. ✅ **Rate Limiting** - Prevent abuse (using `withRateLimit`)
4. ✅ **Timestamp Validation** - Prevent replay attacks (built into HMAC auth)
5. ✅ **Per-Function Secrets** - Limit blast radius (each function has its own secret)

## Audit Results

### ✅ Payment Webhooks (Secure)

| Function | HMAC | Signature | Rate Limit | Status |
|----------|------|-----------|------------|--------|
| `mpesa-callback` | ✅ | ✅ (HMAC) | ✅ | **SECURE** |
| `stripe-webhook` | ❌ | ✅ (Stripe) | ✅ | **SECURE** |
| `subscription-payment-webhook` | ❌ | ✅ (Webhook) | ✅ | **SECURE** |
| `process-payment-webhook` | ❌ | ❌ | ❌ | **⚠️ NEEDS FIX** |

**Issue:** `process-payment-webhook` has no authentication. This is a critical security vulnerability.

### ✅ OTP Functions (Acceptable)

| Function | HMAC | Rate Limit | DB Rate Limit | Status |
|----------|------|------------|---------------|--------|
| `send-email-otp` | ❌ | ❌ | ✅ (60s cooldown) | **ACCEPTABLE** |
| `send-parent-otp` | ❌ | ❌ | ✅ (60s cooldown) | **ACCEPTABLE** |
| `verify-email-otp` | ❌ | ✅ | ✅ (attempt limits) | **ACCEPTABLE** |
| `verify-parent-otp` | ❌ | ✅ | ✅ (attempt limits) | **ACCEPTABLE** |

**Note:** OTP functions have database-level rate limiting and attempt limits, which is acceptable. Consider adding edge-level rate limiting for defense in depth.

### ✅ Scheduled/Cron Jobs (Needs HMAC)

| Function | HMAC | Rate Limit | Status |
|----------|------|------------|--------|
| `process-notifications` | ✅ | ❌ | **SECURE** |
| `send-event-reminders` | ✅ | ❌ | **SECURE** |
| `sync-attendance-alerts` | ❌ | ❌ | **⚠️ NEEDS HMAC** |
| `process-subscription-dunning` | ❌ | ❌ | **⚠️ NEEDS HMAC** |
| `process-subscription-reminders` | ❌ | ❌ | **⚠️ NEEDS HMAC** |
| `scheduled-grade-release` | ❌ | ❌ | **⚠️ NEEDS HMAC** |
| `scheduled-invoice-generation` | ❌ | ❌ | **⚠️ NEEDS HMAC** |
| `compute-usage-snapshot` | ❌ | ❌ | **⚠️ NEEDS HMAC** |

**Issue:** Scheduled/cron jobs should be protected with HMAC to prevent unauthorized execution.

### ✅ Maintenance Functions

| Function | HMAC | Rate Limit | Status |
|----------|------|------------|--------|
| `cleanup-expired-invitations` | ❌ | ❌ | **⚠️ NEEDS HMAC** |
| `cleanup-expired-data` | ✅ | ❌ | **SECURE** |
| `cleanup-test-users` | ✅ | ❌ | **SECURE** |

**Issue:** `cleanup-expired-invitations` should have HMAC protection.

### ✅ Onboarding/Public Functions

| Function | HMAC | Rate Limit | Status |
|----------|------|------------|--------|
| `onboarding-signup` | ❌ | ✅ (in-memory) | **ACCEPTABLE** |
| `health` | ❌ | ❌ | **ACCEPTABLE** |

**Note:** `onboarding-signup` has in-memory rate limiting. `health` is intentionally public for monitoring.

## Critical Issues (P0)

### 1. process-payment-webhook - No Authentication

**File:** `supabase/functions/process-payment-webhook/index.ts`

**Issue:** This function has no authentication, signature verification, or rate limiting. It can be called by anyone.

**Fix Required:**
- Add HMAC authentication or webhook signature verification
- Add rate limiting
- Add idempotency checks

**Impact:** CRITICAL - Anyone can trigger payment processing

## High Priority Issues (P1)

### 2. Scheduled/Cron Jobs - Missing HMAC

The following functions are intended for scheduled execution but have no authentication:

- `sync-attendance-alerts`
- `process-subscription-dunning`
- `process-subscription-reminders`
- `scheduled-grade-release`
- `scheduled-invoice-generation`
- `compute-usage-snapshot`
- `cleanup-expired-invitations`

**Fix Required:**
- Wrap handlers with `withHmacAuth` using function-specific secrets
- Configure cron jobs to include HMAC headers

**Impact:** HIGH - Unauthorized execution could cause data corruption or resource exhaustion

## Medium Priority Issues (P2)

### 3. OTP Functions - Edge Rate Limiting

While OTP functions have database-level rate limiting, adding edge-level rate limiting would provide defense in depth:

- `send-email-otp`
- `send-parent-otp`

**Fix Required:**
- Wrap with `withRateLimit` middleware

**Impact:** MEDIUM - Additional protection against abuse

## Environment Variables Required

Each function with HMAC protection requires its own secret:

| Function | Secret Name |
|----------|------------|
| `mpesa-callback` | `HMAC_WEBHOOK_SECRET_MPESA` |
| `process-notifications` | `HMAC_WEBHOOK_SECRET_PROCESS_NOTIFICATIONS` |
| `send-event-reminders` | `HMAC_WEBHOOK_SECRET_EVENT_REMINDERS` |
| `cleanup-expired-data` | `HMAC_WEBHOOK_SECRET_CLEANUP_EXPIRED` |
| `cleanup-test-users` | `HMAC_WEBHOOK_SECRET_CLEANUP_TEST_USERS` |

**Additional secrets needed for:**
- `sync-attendance-alerts` → `HMAC_WEBHOOK_SECRET_SYNC_ATTENDANCE`
- `process-subscription-dunning` → `HMAC_WEBHOOK_SECRET_DUNNING`
- `process-subscription-reminders` → `HMAC_WEBHOOK_SECRET_REMINDERS`
- `scheduled-grade-release` → `HMAC_WEBHOOK_SECRET_GRADE_RELEASE`
- `scheduled-invoice-generation` → `HMAC_WEBHOOK_SECRET_INVOICE_GEN`
- `compute-usage-snapshot` → `HMAC_WEBHOOK_SECRET_USAGE_SNAPSHOT`
- `cleanup-expired-invitations` → `HMAC_WEBHOOK_SECRET_CLEANUP_INVITATIONS`
- `process-payment-webhook` → `HMAC_WEBHOOK_SECRET_PAYMENT_PROCESS` (or webhook signature)

## Secrets Rotation Policy

### When to Rotate

1. **Immediately:** If a secret is leaked or suspected to be compromised
2. **Quarterly:** Rotate all secrets every 3 months
3. **After Incident:** Rotate all secrets after any security incident

### Rotation Process

1. Generate new secret (32+ characters, random)
2. Update environment variable in Supabase dashboard
3. Update cron job configuration to use new secret
4. Test function with new secret
5. Monitor for 24 hours for any issues
6. Document rotation date in `docs/SECURITY_SECRETS_ROTATION.md`

### Generating Secrets

```bash
# Generate a secure random secret (32 bytes, base64 encoded)
openssl rand -base64 32

# Or using Node.js
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

## Security Checklist for New Webhook Functions

When creating a new function with `verify_jwt=false`, ensure:

- [ ] HMAC authentication implemented (`withHmacAuth`)
- [ ] Rate limiting implemented (`withRateLimit`)
- [ ] Function-specific secret configured
- [ ] Secret added to environment variables
- [ ] CORS configured (no wildcards in production)
- [ ] Idempotency checks for state-changing operations
- [ ] Error handling doesn't leak sensitive information
- [ ] Logging doesn't include sensitive data
- [ ] Function documented in this audit

## Testing Security

### Test HMAC Authentication

```bash
# Generate HMAC signature
SECRET="your-secret"
TIMESTAMP=$(date +%s)
BODY='{"test": "data"}'
PAYLOAD="${TIMESTAMP}.${BODY}"
SIGNATURE=$(echo -n "$PAYLOAD" | openssl dgst -sha256 -hmac "$SECRET" | cut -d' ' -f2)

# Call function with HMAC headers
curl -X POST https://your-project.supabase.co/functions/v1/function-name \
  -H "x-webhook-signature: $SIGNATURE" \
  -H "x-webhook-timestamp: $TIMESTAMP" \
  -H "Content-Type: application/json" \
  -d "$BODY"
```

### Test Rate Limiting

Send multiple requests rapidly to verify rate limiting:

```bash
for i in {1..20}; do
  curl -X POST https://your-project.supabase.co/functions/v1/function-name \
    -H "x-webhook-signature: $SIGNATURE" \
    -H "x-webhook-timestamp: $TIMESTAMP" \
    -H "Content-Type: application/json" \
    -d "$BODY"
done
```

Expected: First N requests succeed, subsequent requests return 429.

## Next Steps

1. **P0 (Critical):** Fix `process-payment-webhook` authentication
2. **P1 (High):** Add HMAC to all scheduled/cron jobs
3. **P2 (Medium):** Add edge rate limiting to OTP functions
4. Document all secrets in secure location
5. Set up secrets rotation schedule

## Last Updated

2025-01-24 - Initial audit completed

