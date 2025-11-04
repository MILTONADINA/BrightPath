# Edge Function Security - verify_jwt=false Functions

**Date:** November 4, 2025
**Purpose:** Documentation of security measures for edge functions with `verify_jwt = false`
**Status:** Production Security Audit

---

## Executive Summary

This document inventories all 21 edge functions with `verify_jwt = false` and documents their security measures (HMAC authentication, rate limiting, CORS, etc.). These functions are used for:
- Webhooks (payment providers, external services)
- Cron jobs (scheduled tasks)
- Public endpoints (onboarding, OTP, health checks)

**Security Principle:** All `verify_jwt=false` functions MUST have one of:
1. HMAC signature verification (preferred for webhooks)
2. Rate limiting (for public endpoints)
3. Internal-only access (no CORS, cron jobs)

---

## Inventory of verify_jwt=false Functions

### Category 1: Payment Webhooks (HMAC Protected ✅)

These functions receive webhooks from external payment providers and use HMAC signature verification.

| Function | Secret Env Var | Rate Limit | CORS | Status |
|----------|---------------|------------|------|--------|
| `mpesa-callback` | `HMAC_WEBHOOK_SECRET_MPESA` | ✅ Yes | ✅ Allowlist | ✅ Secure |
| `stripe-webhook` | `STRIPE_WEBHOOK_SECRET` | ✅ Yes | ✅ Allowlist | ✅ Secure |
| `subscription-payment-webhook` | `HMAC_WEBHOOK_SECRET_SUBSCRIPTION` | ✅ Yes | ✅ Allowlist | ✅ Secure |
| `process-payment-webhook` | `HMAC_WEBHOOK_SECRET_PAYMENT_PROCESS` | ✅ Yes | ✅ Allowlist | ✅ Secure |

**Security Measures:**
- ✅ HMAC SHA-256 signature verification via `withHmacAuth`
- ✅ 5-minute timestamp max-age (replay attack prevention)
- ✅ Rate limiting via `_shared/rate-limiter-edge.ts`
- ✅ Strict CORS allowlist (no wildcards)
- ✅ Idempotency keys for duplicate request prevention

**Secret Rotation Policy:**
- Rotate secrets every 90 days
- Use separate secrets per function
- Document rotation date in secrets manager
- Test with new secret before enabling in production

---

### Category 2: Cron Jobs (HMAC Protected ✅)

These functions are triggered by Supabase cron jobs and use HMAC authentication.

| Function | Secret Env Var | Rate Limit | CORS | Status |
|----------|---------------|------------|------|--------|
| `process-notifications` | `HMAC_WEBHOOK_SECRET_PROCESS_NOTIFICATIONS` | ✅ Yes | ⚠️ Wildcard | ⚠️ Fix CORS |
| `send-event-reminders` | `HMAC_WEBHOOK_SECRET_EVENT_REMINDERS` | ✅ Yes | ⚠️ Wildcard | ⚠️ Fix CORS |
| `cleanup-expired-data` | `HMAC_WEBHOOK_SECRET_CLEANUP_EXPIRED` | ✅ Yes | ⚠️ Wildcard | ⚠️ Fix CORS |
| `cleanup-test-users` | `HMAC_WEBHOOK_SECRET_CLEANUP_TEST_USERS` | ✅ Yes | ⚠️ Wildcard | ⚠️ Fix CORS |

**Security Measures:**
- ✅ HMAC SHA-256 signature verification
- ✅ 5-minute timestamp max-age
- ✅ Rate limiting
- ⚠️ **CORS Issue**: Using wildcard - should remove CORS (internal-only) or use allowlist

**Recommendation:** Remove CORS headers (these are internal cron jobs, not public endpoints).

---

### Category 3: Scheduled Tasks (Needs Audit ⚠️)

These functions are triggered by scheduled tasks. Security varies.

| Function | Secret Env Var | Rate Limit | CORS | Status |
|----------|---------------|------------|------|--------|
| `scheduled-grade-release` | ❌ None | ❌ No | ✅ withCors | ⚠️ Add HMAC |
| `scheduled-invoice-generation` | ❌ None | ❌ No | ✅ withCors | ⚠️ Add HMAC |
| `process-subscription-dunning` | ❌ None | ❌ No | ⚠️ Wildcard | ⚠️ Add HMAC |
| `process-subscription-reminders` | ❌ None | ❌ No | ⚠️ Wildcard | ⚠️ Add HMAC |
| `compute-usage-snapshot` | ❌ None | ❌ No | ⚠️ Wildcard | ⚠️ Add HMAC |

**Security Measures:**
- ❌ No HMAC verification
- ❌ No rate limiting
- ⚠️ CORS issues (wildcard or unnecessary)

**Recommendation:**
- Add HMAC authentication (cron jobs should use HMAC)
- Remove CORS (internal-only endpoints)
- Add rate limiting if external access needed

---

### Category 4: Public Endpoints (Rate Limited ⚠️)

These functions are public-facing and use rate limiting instead of HMAC.

| Function | Secret Env Var | Rate Limit | CORS | Status |
|----------|---------------|------------|------|--------|
| `onboarding-signup` | ❌ None | ✅ In-memory (10min/5req) | ⚠️ Wildcard | ⚠️ Add HMAC or DB rate limit |
| `send-email-otp` | ❌ None | ✅ DB-based (60s cooldown) | ✅ withCors | ⚠️ Add HMAC if needed |
| `send-parent-otp` | ❌ None | ✅ DB-based | ✅ withCors | ⚠️ Add HMAC if needed |
| `verify-email-otp` | ❌ None | ✅ DB-based | ✅ withCors | ⚠️ Add HMAC if needed |
| `verify-parent-otp` | ❌ None | ✅ DB-based | ✅ withCors | ⚠️ Add HMAC if needed |

**Security Measures:**
- ✅ Rate limiting (in-memory or DB-based)
- ⚠️ No HMAC (acceptable for public endpoints, but could be strengthened)
- ⚠️ CORS issues (wildcard on onboarding-signup)

**Recommendation:**
- Replace in-memory rate limiting with DB-based (survives function restarts)
- Fix CORS wildcard to allowlist
- Consider adding HMAC for sensitive operations (signup, OTP)

---

### Category 5: Maintenance Functions (Needs Audit ⚠️)

| Function | Secret Env Var | Rate Limit | CORS | Status |
|----------|---------------|------------|------|--------|
| `cleanup-expired-invitations` | ❌ None | ❌ No | ⚠️ Wildcard | ⚠️ Add HMAC |
| `health` | ❌ None | ❌ No | ✅ withCors | ✅ Acceptable (public) |

**Security Measures:**
- `health`: ✅ Public endpoint (acceptable)
- `cleanup-expired-invitations`: ❌ No protection, wildcard CORS

**Recommendation:**
- `health`: ✅ No changes needed (public health check)
- `cleanup-expired-invitations`: Add HMAC (cron job) or remove CORS (internal-only)

---

## Secret Management

### Per-Function Secrets

Each function that requires HMAC authentication uses a dedicated environment variable:

```
HMAC_WEBHOOK_SECRET_MPESA
HMAC_WEBHOOK_SECRET_STRIPE
HMAC_WEBHOOK_SECRET_SUBSCRIPTION
HMAC_WEBHOOK_SECRET_PAYMENT_PROCESS
HMAC_WEBHOOK_SECRET_PROCESS_NOTIFICATIONS
HMAC_WEBHOOK_SECRET_EVENT_REMINDERS
HMAC_WEBHOOK_SECRET_CLEANUP_EXPIRED
HMAC_WEBHOOK_SECRET_CLEANUP_TEST_USERS
```

### Secret Requirements

1. **Length**: Minimum 32 characters (recommended: 64+)
2. **Entropy**: Use cryptographically secure random generator
3. **Storage**: Supabase Edge Function secrets (encrypted)
4. **Rotation**: Every 90 days (or after security incident)
5. **Separation**: One secret per function (no sharing)

### Secret Rotation Procedure

1. **Generate new secret**:
   ```bash
   openssl rand -hex 32
   ```

2. **Update Supabase secret**:
   ```bash
   supabase secrets set HMAC_WEBHOOK_SECRET_<FUNCTION>=<new-secret>
   ```

3. **Update webhook configuration** (if external):
   - Update provider webhook secret
   - Test with new secret
   - Verify old requests fail

4. **Monitor logs** for 24 hours after rotation

5. **Document rotation date** in secrets manager

---

## Timestamp Max-Age Requirement

All HMAC-protected functions enforce a **5-minute timestamp max-age**:

```typescript
// Example from _shared/hmac-auth.ts
const timestamp = parseInt(req.headers.get('X-Webhook-Timestamp') || '0');
const now = Date.now();
const maxAge = 5 * 60 * 1000; // 5 minutes

if (Math.abs(now - timestamp) > maxAge) {
  return new Response(JSON.stringify({ error: 'Request timestamp too old' }), {
    status: 401,
  });
}
```

**Purpose**: Prevents replay attacks (reusing old requests)

**Rationale**: 5 minutes is sufficient for:
- Network latency
- Clock skew
- Processing delays

**Recommendation**: Keep 5-minute window. If needed, document why longer window is required.

---

## Rate Limiting

### Implementation Options

1. **In-Memory Rate Limiting** (simple, resets on restart):
   ```typescript
   const rateLimitStore = new Map<string, { count: number; resetAt: number }>();
   ```

2. **Database-Based Rate Limiting** (persistent):
   ```typescript
   // Check OTP table for recent requests
   const { data: recentOtp } = await supabase
     .from('otp_verifications')
     .select('created_at')
     .eq('phone', email)
     .order('created_at', { ascending: false })
     .limit(1);
   ```

3. **Shared Rate Limiter** (`_shared/rate-limiter-edge.ts`):
   - Uses Supabase database for persistence
   - Supports per-IP and per-user rate limiting
   - Configurable limits and windows

### Recommendation

- **Webhooks**: Use HMAC (stronger than rate limiting)
- **Public endpoints**: Use database-based rate limiting (survives restarts)
- **Cron jobs**: Use HMAC (no rate limiting needed)

---

## CORS Configuration

### Current Issues

**Wildcard CORS** (`Access-Control-Allow-Origin: *`) is used in:
- `onboarding-signup`
- `process-notifications`
- `send-event-reminders`
- `cleanup-expired-data`
- `cleanup-test-users`
- `process-subscription-dunning`
- `process-subscription-reminders`
- `compute-usage-snapshot`
- `cleanup-expired-invitations`

### Recommendation

1. **Internal cron jobs**: Remove CORS headers entirely
2. **Public endpoints**: Use allowlist via `_shared/cors-guard.ts` or `_shared/cors.ts`
3. **Webhooks**: Already using allowlist ✅

### Migration Plan

1. Identify function type (cron, public, webhook)
2. Remove CORS if internal-only
3. Use `withCors` wrapper if public
4. Set `ALLOWED_ORIGINS` secret for production

---

## Action Items

### P0 (Critical - Before Production)

1. ✅ **Payment webhooks**: Already secure (HMAC + rate limit + CORS allowlist)
2. ⚠️ **Scheduled tasks**: Add HMAC authentication
3. ⚠️ **Cron jobs**: Fix CORS (remove wildcard or use allowlist)
4. ⚠️ **Public endpoints**: Fix CORS wildcard, strengthen rate limiting

### P1 (High Priority)

1. Replace in-memory rate limiting with DB-based
2. Add HMAC to sensitive public endpoints (onboarding, OTP)
3. Document secret rotation schedule
4. Create test suite for HMAC verification

### P2 (Medium Priority)

1. Add monitoring/alerts for HMAC failures
2. Implement secret rotation automation
3. Add rate limit metrics to observability

---

## Testing

### HMAC Verification Tests

1. **Valid request**: Should succeed with correct signature
2. **Invalid signature**: Should return 401
3. **Missing signature**: Should return 401
4. **Expired timestamp**: Should return 401 (timestamp > 5 minutes old)
5. **Replay attack**: Should fail (idempotency + timestamp check)

### Rate Limiting Tests

1. **Within limit**: Should succeed
2. **Exceeds limit**: Should return 429
3. **After cooldown**: Should succeed again

### CORS Tests

1. **Allowed origin**: Should include CORS headers
2. **Disallowed origin**: Should reject (403) or omit CORS headers
3. **No origin**: Should handle gracefully

---

## Related Documentation

- [HMAC Auth Implementation](supabase/functions/_shared/hmac-auth.ts)
- [Rate Limiter](supabase/functions/_shared/rate-limiter-edge.ts)
- [CORS Guard](supabase/functions/_shared/cors-guard.ts)
- [Security Audit](docs/SECURITY_AUDIT_COMPLETION.md)
- [Edge Function Configuration](supabase/config.toml)

---

**Last Updated**: November 4, 2025
**Next Review**: December 4, 2025 (monthly security audit)

