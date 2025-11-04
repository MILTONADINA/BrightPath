# Secrets Rotation Policy

## Overview

This document outlines the policy and procedures for rotating secrets used by Edge Functions with `verify_jwt=false`.

## Secret Locations

Secrets are stored as environment variables in Supabase Edge Functions configuration.

**Access:** Supabase Dashboard → Project Settings → Edge Functions → Secrets

## Rotation Schedule

### Regular Rotation

- **Frequency:** Every 3 months (quarterly)
- **Scope:** All HMAC webhook secrets
- **Method:** Rotate all secrets in a single maintenance window

### Emergency Rotation

- **Trigger:** Secret leak or suspected compromise
- **Timeline:** Immediately (within 1 hour of detection)
- **Scope:** All secrets (full rotation)

### Post-Incident Rotation

- **Trigger:** Security incident involving authentication or webhooks
- **Timeline:** Within 24 hours of incident resolution
- **Scope:** All secrets related to the incident, plus related secrets

## Secrets to Rotate

### Payment Webhooks

- `HMAC_WEBHOOK_SECRET_MPESA` - M-Pesa callback authentication
- `HMAC_WEBHOOK_SECRET_PAYMENT_PROCESS` - Payment processing webhook
- `WEBHOOK_SECRET` - Generic webhook secret (if used)

### Scheduled/Cron Jobs

- `HMAC_WEBHOOK_SECRET_PROCESS_NOTIFICATIONS` - Notification processing
- `HMAC_WEBHOOK_SECRET_EVENT_REMINDERS` - Event reminder processing
- `HMAC_WEBHOOK_SECRET_SYNC_ATTENDANCE` - Attendance sync (when implemented)
- `HMAC_WEBHOOK_SECRET_DUNNING` - Subscription dunning (when implemented)
- `HMAC_WEBHOOK_SECRET_REMINDERS` - Subscription reminders (when implemented)
- `HMAC_WEBHOOK_SECRET_GRADE_RELEASE` - Grade release (when implemented)
- `HMAC_WEBHOOK_SECRET_INVOICE_GEN` - Invoice generation (when implemented)
- `HMAC_WEBHOOK_SECRET_USAGE_SNAPSHOT` - Usage snapshot (when implemented)

### Maintenance Functions

- `HMAC_WEBHOOK_SECRET_CLEANUP_EXPIRED` - Expired data cleanup
- `HMAC_WEBHOOK_SECRET_CLEANUP_TEST_USERS` - Test user cleanup
- `HMAC_WEBHOOK_SECRET_CLEANUP_INVITATIONS` - Invitation cleanup (when implemented)

## Rotation Procedure

### Step 1: Generate New Secrets

Generate secure random secrets for each function:

```bash
# Method 1: Using OpenSSL
openssl rand -base64 32

# Method 2: Using Node.js
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"

# Method 3: Using Python
python3 -c "import secrets; print(secrets.token_urlsafe(32))"
```

**Requirements:**
- Minimum 32 bytes (256 bits)
- Base64 encoded
- Store securely (password manager, secure vault)

### Step 2: Update Supabase Secrets

1. Navigate to Supabase Dashboard
2. Go to Project Settings → Edge Functions → Secrets
3. For each secret:
   - Click "Add new secret" or edit existing
   - Enter secret name (e.g., `HMAC_WEBHOOK_SECRET_MPESA`)
   - Enter new secret value
   - Save

**Important:** Update all secrets before updating cron jobs to prevent auth failures.

### Step 3: Update Cron Job Configuration

If using Supabase cron jobs or external schedulers:

1. Update cron job configuration to use new secrets
2. Generate new HMAC signatures for test requests
3. Verify cron job can authenticate

**Example cron job update (if using external scheduler):**

```bash
# Generate new HMAC signature
SECRET="new-secret-value"
TIMESTAMP=$(date +%s)
BODY='{"cron": "true"}'
PAYLOAD="${TIMESTAMP}.${BODY}"
SIGNATURE=$(echo -n "$PAYLOAD" | openssl dgst -sha256 -hmac "$SECRET" | cut -d' ' -f2)

# Update cron job with new headers
# x-webhook-signature: $SIGNATURE
# x-webhook-timestamp: $TIMESTAMP
```

### Step 4: Test Functions

Test each function with new secret:

```bash
# Test script
for FUNCTION in mpesa-callback process-payment-webhook; do
  echo "Testing $FUNCTION..."
  # Generate test request with new secret
  # Verify response is 200 OK
done
```

### Step 5: Monitor for 24 Hours

- Monitor error logs for authentication failures
- Check function execution logs
- Verify cron jobs are executing successfully
- Watch for any webhook delivery failures

### Step 6: Document Rotation

Update rotation log:

| Date | Rotated By | Secrets Rotated | Reason | Status |
|------|-----------|-----------------|--------|--------|
| 2025-01-24 | System Admin | All | Initial setup | ✅ Complete |
| 2025-04-24 | TBD | All | Quarterly rotation | Pending |

## Rollback Procedure

If rotation causes issues:

1. **Immediate:** Revert secrets to previous values in Supabase Dashboard
2. **Revert Cron Jobs:** Update cron job configurations to use old secrets
3. **Investigate:** Review logs to identify cause of failure
4. **Fix:** Address root cause before retrying rotation

## Secret Generation Best Practices

### ✅ DO

- Use cryptographically secure random number generators
- Generate secrets with at least 32 bytes (256 bits) of entropy
- Store secrets in secure vault (not in code, not in git)
- Use different secrets for each function
- Rotate secrets regularly

### ❌ DON'T

- Use predictable patterns (dates, names, etc.)
- Reuse secrets across functions
- Commit secrets to version control
- Share secrets via insecure channels
- Use secrets shorter than 32 bytes

## Emergency Response

If a secret is compromised:

1. **Immediately:** Rotate the compromised secret
2. **Within 1 hour:** Rotate all related secrets
3. **Investigate:** Review logs for unauthorized access
4. **Notify:** Inform security team and stakeholders
5. **Document:** Record incident in security log

## Automation

### Future: Automated Rotation

Consider implementing automated secret rotation:

- **Schedule:** Monthly rotation with gradual rollout
- **Method:** Rotate one secret at a time, test, then proceed
- **Monitoring:** Alert on rotation failures
- **Documentation:** Auto-generate rotation logs

## References

- [Supabase Edge Functions Secrets](https://supabase.com/docs/guides/functions/secrets)
- [OWASP Secret Management](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html)
- [NIST Password Guidelines](https://pages.nist.gov/800-63-3/sp800-63b.html)

## Last Updated

2025-01-24 - Initial policy created

