# Security Documentation for Edge Functions with `verify_jwt=false`

This document provides comprehensive security documentation for all Supabase Edge Functions that have `verify_jwt=false` configured. These functions bypass JWT verification for legitimate reasons (webhooks, scheduled tasks, public endpoints) but implement alternative security measures.

## Overview

Functions with `verify_jwt=false` are categorized into:
1. **Webhook Endpoints** - External service callbacks
2. **Public Authentication Endpoints** - User-facing auth flows
3. **Scheduled/Cron Jobs** - Internal automated tasks
4. **Health/Monitoring** - System status endpoints

---

## 1. Webhook Endpoints

These functions receive callbacks from external payment and service providers. They use signature verification instead of JWT.

### `mpesa-callback`
**Purpose:** Receives payment callbacks from M-Pesa  
**Security Measures:**
- ✅ HMAC signature verification via `withHmacAuth` middleware
- ✅ Rate limiting via `withRateLimit` (prevents DDoS)
- ✅ Strict CORS configuration (no wildcards)
- ✅ Idempotency checks to prevent duplicate processing
- ✅ Environment variable: `MPESA_WEBHOOK_SECRET` (required)

**Why `verify_jwt=false`:**
- External service (M-Pesa) cannot provide JWT tokens
- Uses HMAC-based authentication instead

**Risk Level:** High (handles financial transactions)  
**Mitigation:** HMAC verification ensures only M-Pesa can call this endpoint

---

### `stripe-webhook`
**Purpose:** Receives payment webhooks from Stripe  
**Security Measures:**
- ✅ Stripe signature verification using `stripe.webhooks.constructEvent()`
- ✅ Rate limiting via `withRateLimit`
- ✅ Strict CORS configuration
- ✅ Idempotency checks via Stripe event IDs
- ✅ Environment variable: `STRIPE_WEBHOOK_SECRET` (required)

**Why `verify_jwt=false`:**
- External service (Stripe) cannot provide JWT tokens
- Uses Stripe's native webhook signature verification

**Risk Level:** High (handles financial transactions)  
**Mitigation:** Stripe signature verification ensures only Stripe can call this endpoint

---

### `subscription-payment-webhook`
**Purpose:** Processes subscription payment webhooks  
**Security Measures:**
- ✅ HMAC signature verification
- ✅ Rate limiting
- ✅ Idempotency checks
- ✅ Environment variable: `SUBSCRIPTION_WEBHOOK_SECRET` (required)

**Why `verify_jwt=false`:**
- External payment provider callbacks
- Uses HMAC-based authentication

**Risk Level:** High (handles subscription payments)  
**Mitigation:** HMAC verification ensures only authorized services can call this endpoint

---

### `process-payment-webhook`
**Purpose:** Generic payment webhook processor  
**Security Measures:**
- ✅ HMAC signature verification
- ✅ Rate limiting
- ✅ Idempotency checks
- ✅ Environment variable: `PAYMENT_WEBHOOK_SECRET` (required)

**Why `verify_jwt=false`:**
- External payment provider callbacks
- Uses HMAC-based authentication

**Risk Level:** High (handles financial transactions)  
**Mitigation:** HMAC verification ensures only authorized services can call this endpoint

---

## 2. Public Authentication Endpoints

These functions handle user authentication flows and must be publicly accessible.

### `onboarding-signup`
**Purpose:** Public signup endpoint for new organizations  
**Security Measures:**
- ✅ Rate limiting: 5 requests per 10 minutes per IP
- ✅ Input validation (email format, password strength)
- ✅ CORS guard with strict origin checking
- ✅ No wildcard CORS allowed
- ✅ Environment variable: `ALLOWED_ORIGINS` (required)

**Why `verify_jwt=false`:**
- Public endpoint for new user registration
- Users don't have JWT tokens yet

**Risk Level:** Medium (public endpoint)  
**Mitigation:** Rate limiting prevents abuse, CORS restricts origins

---

### `send-email-otp`
**Purpose:** Sends OTP codes via email for authentication  
**Security Measures:**
- ✅ Rate limiting: 60-second cooldown between OTP requests per email
- ✅ Input validation (email format)
- ✅ CORS guard with strict origin checking
- ✅ OTP expiration: 10 minutes
- ✅ Database-backed rate limiting (persists across function restarts)

**Why `verify_jwt=false`:**
- Public endpoint for passwordless authentication
- Users may not be authenticated yet

**Risk Level:** Medium (public endpoint)  
**Mitigation:** Rate limiting prevents OTP spam, email validation required

---

### `send-parent-otp`
**Purpose:** Sends OTP codes to parents for authentication  
**Security Measures:**
- ✅ Rate limiting: 60-second cooldown between OTP requests
- ✅ Input validation (phone/email format)
- ✅ CORS guard
- ✅ OTP expiration: 10 minutes
- ✅ Database-backed rate limiting

**Why `verify_jwt=false`:**
- Public endpoint for parent authentication
- Parents may not have accounts yet

**Risk Level:** Medium (public endpoint)  
**Mitigation:** Rate limiting prevents abuse, validation required

---

### `verify-email-otp`
**Purpose:** Verifies OTP codes sent via email  
**Security Measures:**
- ✅ Rate limiting: 5 attempts per 10 minutes per email
- ✅ OTP expiration check (10 minutes)
- ✅ One-time use enforcement (OTP deleted after successful verification)
- ✅ CORS guard
- ✅ Input validation

**Why `verify_jwt=false`:**
- Public endpoint for passwordless authentication
- Users are not authenticated yet

**Risk Level:** Medium (public endpoint)  
**Mitigation:** Rate limiting prevents brute force, OTP expiration and one-time use

---

### `verify-parent-otp`
**Purpose:** Verifies OTP codes sent to parents  
**Security Measures:**
- ✅ Rate limiting: 5 attempts per 10 minutes
- ✅ OTP expiration check (10 minutes)
- ✅ One-time use enforcement
- ✅ CORS guard
- ✅ Input validation

**Why `verify_jwt=false`:**
- Public endpoint for parent authentication
- Parents may not be authenticated yet

**Risk Level:** Medium (public endpoint)  
**Mitigation:** Rate limiting prevents brute force, OTP expiration and one-time use

---

## 3. Scheduled/Cron Jobs

These functions are triggered by Supabase cron jobs or internal schedulers. They run automatically and don't receive user requests.

### `process-notifications`
**Purpose:** Processes queued notifications  
**Security Measures:**
- ✅ Internal-only (called by Supabase cron)
- ✅ No external access (not exposed to public)
- ✅ Service role key required for database access
- ✅ Idempotency checks

**Why `verify_jwt=false`:**
- Scheduled task, no user context
- Runs with service role permissions

**Risk Level:** Low (internal only)  
**Mitigation:** Not publicly accessible, service role key required

---

### `send-event-reminders`
**Purpose:** Sends event reminder notifications  
**Security Measures:**
- ✅ Internal-only (called by Supabase cron)
- ✅ No external access
- ✅ Service role key required
- ✅ Rate limiting on email sending

**Why `verify_jwt=false`:**
- Scheduled task, no user context
- Runs with service role permissions

**Risk Level:** Low (internal only)  
**Mitigation:** Not publicly accessible, service role key required

---

### `sync-attendance-alerts`
**Purpose:** Syncs attendance alerts and notifications  
**Security Measures:**
- ✅ Internal-only (called by Supabase cron)
- ✅ No external access
- ✅ Service role key required

**Why `verify_jwt=false`:**
- Scheduled task, no user context
- Runs with service role permissions

**Risk Level:** Low (internal only)  
**Mitigation:** Not publicly accessible, service role key required

---

### `process-subscription-dunning`
**Purpose:** Processes subscription payment reminders  
**Security Measures:**
- ✅ Internal-only (called by Supabase cron)
- ✅ No external access
- ✅ Service role key required
- ✅ Idempotency checks

**Why `verify_jwt=false`:**
- Scheduled task, no user context
- Runs with service role permissions

**Risk Level:** Low (internal only)  
**Mitigation:** Not publicly accessible, service role key required

---

### `process-subscription-reminders`
**Purpose:** Sends subscription renewal reminders  
**Security Measures:**
- ✅ Internal-only (called by Supabase cron)
- ✅ No external access
- ✅ Service role key required
- ✅ Rate limiting on email sending

**Why `verify_jwt=false`:**
- Scheduled task, no user context
- Runs with service role permissions

**Risk Level:** Low (internal only)  
**Mitigation:** Not publicly accessible, service role key required

---

### `cleanup-expired-invitations`
**Purpose:** Removes expired user invitations  
**Security Measures:**
- ✅ Internal-only (called by Supabase cron)
- ✅ No external access
- ✅ Service role key required
- ✅ Safe deletion (only expired invitations)

**Why `verify_jwt=false`:**
- Scheduled maintenance task
- Runs with service role permissions

**Risk Level:** Low (internal only)  
**Mitigation:** Not publicly accessible, service role key required

---

### `compute-usage-snapshot`
**Purpose:** Computes usage statistics for billing  
**Security Measures:**
- ✅ Internal-only (called by Supabase cron)
- ✅ No external access
- ✅ Service role key required
- ✅ Read-only operations (no data modification)

**Why `verify_jwt=false`:**
- Scheduled analytics task
- Runs with service role permissions

**Risk Level:** Low (internal only)  
**Mitigation:** Not publicly accessible, read-only operations

---

### `scheduled-grade-release`
**Purpose:** Automatically releases grades on schedule  
**Security Measures:**
- ✅ Internal-only (called by Supabase cron)
- ✅ No external access
- ✅ Service role key required
- ✅ Idempotency checks

**Why `verify_jwt=false`:**
- Scheduled task, no user context
- Runs with service role permissions

**Risk Level:** Low (internal only)  
**Mitigation:** Not publicly accessible, service role key required

---

### `scheduled-invoice-generation`
**Purpose:** Generates invoices on schedule  
**Security Measures:**
- ✅ Internal-only (called by Supabase cron)
- ✅ No external access
- ✅ Service role key required
- ✅ Idempotency checks

**Why `verify_jwt=false`:**
- Scheduled task, no user context
- Runs with service role permissions

**Risk Level:** Low (internal only)  
**Mitigation:** Not publicly accessible, service role key required

---

### `cleanup-expired-data`
**Purpose:** Removes expired data (GDPR compliance)  
**Security Measures:**
- ✅ Internal-only (called by Supabase cron)
- ✅ No external access
- ✅ Service role key required
- ✅ Safe deletion (only expired data)

**Why `verify_jwt=false`:**
- Scheduled maintenance task
- Runs with service role permissions

**Risk Level:** Low (internal only)  
**Mitigation:** Not publicly accessible, service role key required

---

### `cleanup-test-users`
**Purpose:** Removes test users from production  
**Security Measures:**
- ✅ Internal-only (called by Supabase cron)
- ✅ No external access
- ✅ Service role key required
- ✅ Environment check (only runs in specific environments)

**Why `verify_jwt=false`:**
- Scheduled maintenance task
- Runs with service role permissions

**Risk Level:** Low (internal only)  
**Mitigation:** Not publicly accessible, environment-gated

---

## 4. Health/Monitoring Endpoints

### `health`
**Purpose:** Health check endpoint for uptime monitoring  
**Security Measures:**
- ✅ Read-only (no data modification)
- ✅ CORS guard
- ✅ No sensitive data returned
- ✅ Minimal response (status only)

**Why `verify_jwt=false`:**
- Public health check endpoint
- Used by monitoring services (UptimeRobot, etc.)
- No authentication needed for status checks

**Risk Level:** Very Low (read-only, no sensitive data)  
**Mitigation:** No sensitive operations, read-only endpoint

---

## Security Best Practices

### For Webhook Endpoints:
1. ✅ Always use HMAC signature verification
2. ✅ Implement rate limiting
3. ✅ Use strict CORS (no wildcards)
4. ✅ Implement idempotency checks
5. ✅ Store secrets in environment variables (never in code)
6. ✅ Use constant-time comparison for signatures (prevents timing attacks)

### For Public Authentication Endpoints:
1. ✅ Implement rate limiting (per IP and per user)
2. ✅ Validate all inputs
3. ✅ Use CORS guards with strict origin checking
4. ✅ Implement cooldown periods
5. ✅ Enforce expiration times for tokens/OTPs
6. ✅ Use one-time tokens where possible

### For Scheduled Tasks:
1. ✅ Ensure functions are not publicly accessible
2. ✅ Use service role key for database operations
3. ✅ Implement idempotency for critical operations
4. ✅ Add environment checks for destructive operations
5. ✅ Log all operations for audit trails

### For Health Endpoints:
1. ✅ Keep responses minimal (no sensitive data)
2. ✅ Use read-only operations
3. ✅ Implement CORS guards
4. ✅ No authentication required (by design)

---

## Environment Variables Required

All functions with `verify_jwt=false` require specific environment variables:

### Webhook Secrets:
- `MPESA_WEBHOOK_SECRET` - HMAC secret for M-Pesa callbacks
- `STRIPE_WEBHOOK_SECRET` - Stripe webhook signing secret
- `SUBSCRIPTION_WEBHOOK_SECRET` - Subscription webhook HMAC secret
- `PAYMENT_WEBHOOK_SECRET` - Payment webhook HMAC secret

### CORS Configuration:
- `ALLOWED_ORIGINS` - Comma-separated list of allowed origins
- `SANDBOX_MODE` - Set to "true" for development (adds preview domains)

### Service Configuration:
- `SUPABASE_URL` - Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY` - Service role key for database operations

---

## Monitoring and Alerting

All functions with `verify_jwt=false` should be monitored for:
1. **Unusual request patterns** - May indicate abuse or attacks
2. **Failed authentication attempts** - May indicate brute force attempts
3. **Rate limit violations** - May indicate DDoS attempts
4. **Error rates** - May indicate security issues or bugs

---

## Incident Response

If a function with `verify_jwt=false` is compromised:
1. **Immediately rotate** the associated secret/API key
2. **Review logs** for unauthorized access
3. **Check for data exfiltration** or unauthorized modifications
4. **Update security measures** if vulnerabilities are found
5. **Notify affected users** if personal data was accessed

---

## Review Schedule

This documentation should be reviewed:
- **Quarterly** - Review all functions and their security measures
- **After any security incident** - Update documentation with lessons learned
- **When adding new functions** - Document security measures immediately
- **When changing security measures** - Update documentation accordingly

---

## Last Updated

**Date:** 2025-01-27  
**Reviewed By:** System Audit  
**Status:** Production Ready

