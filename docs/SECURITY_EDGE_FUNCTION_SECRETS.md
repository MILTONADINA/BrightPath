# Security Documentation for Edge Functions with verify_jwt=false

This document details all Supabase Edge Functions that have `verify_jwt = false` configured and the security measures implemented to protect them.

## Required Environment Variables

### CORS Configuration
- **`ALLOWED_ORIGIN`** (Required in production): The frontend origin URL that is allowed to call edge functions (e.g., `https://yourdomain.com`)
  - In development: defaults to `*` (allows all origins)
  - In production: Must be set to your production domain (no wildcards)
  - Must match the domain in `vercel.json` CSP `connect-src` directive
  - Example: `ALLOWED_ORIGIN=https://brightpath.africa`

### CSP/CORS Alignment
The `vercel.json` Content-Security-Policy must include:
- `connect-src 'self' https://*.supabase.co wss://*.supabase.co` - for Supabase API connections
- Edge function CORS `ALLOWED_ORIGIN` must match your production/staging frontend domains
- All external services used (fonts, CDNs, analytics) must be whitelisted in CSP

**Deployment Checklist:**
- [ ] Set `ALLOWED_ORIGIN` env var in Supabase Edge Functions to production domain
- [ ] Verify `vercel.json` CSP includes all external domains used
- [ ] Test CORS from production frontend to edge functions
- [ ] Verify CSP doesn't block required resources in browser console

## Overview

Functions with `verify_jwt = false` bypass Supabase's automatic JWT verification. These functions are used for:
- Webhook endpoints (from external services)
- Scheduled tasks (cron jobs)
- Public endpoints (with alternative authentication)

**Security Principle:** All `verify_jwt=false` functions MUST implement alternative authentication/authorization mechanisms.

---

## Functions with verify_jwt=false

### Payment Webhooks

#### `mpesa-callback`
- **Purpose:** Receives M-Pesa STK Push callbacks
- **Security Measures:**
  - HMAC signature verification using M-Pesa passkey
  - Rate limiting (5 requests per minute per IP)
  - CORS restrictions (only M-Pesa IP ranges)
  - Request validation (CheckoutRequestID, amount, shortcode)
  - Idempotency checks (prevents duplicate processing)
- **Location:** `supabase/functions/mpesa-callback/index.ts`
- **Risk Level:** Medium (external payment provider)

#### `stripe-webhook`
- **Purpose:** Receives Stripe payment event webhooks
- **Security Measures:**
  - Stripe signature verification using webhook secret
  - Rate limiting (10 requests per minute per IP)
  - Event type validation
  - Idempotency checks (event ID tracking)
- **Location:** `supabase/functions/stripe-webhook/index.ts`
- **Risk Level:** Medium (external payment provider)

#### `subscription-payment-webhook`
- **Purpose:** Generic subscription payment webhook handler
- **Security Measures:**
  - HMAC signature verification
  - Rate limiting (5 requests per minute per IP)
  - CORS restrictions
  - Webhook timestamp validation (prevents replay attacks)
- **Location:** `supabase/functions/subscription-payment-webhook/index.ts`
- **Risk Level:** Medium (external payment provider)

#### `process-payment-webhook`
- **Purpose:** Generic payment webhook processor
- **Security Measures:**
  - HMAC authentication
  - Rate limiting (5 requests per minute per IP)
  - Webhook signature validation
- **Location:** `supabase/functions/process-payment-webhook/index.ts`
- **Risk Level:** Medium (external payment provider)

---

### Communication & OTP Functions

#### `send-email-otp`
- **Purpose:** Sends OTP via email for verification
- **Security Measures:**
  - Rate limiting (5 requests per 15 minutes per IP)
  - Email validation (prevents email enumeration)
  - OTP expiration (15 minutes)
  - OTP attempt limits (5 attempts)
  - IP-based throttling
- **Location:** `supabase/functions/send-email-otp/index.ts`
- **Risk Level:** Low (rate-limited, time-limited)

#### `send-parent-otp`
- **Purpose:** Sends OTP to parent for verification
- **Security Measures:**
  - Rate limiting (5 requests per 15 minutes per IP)
  - Phone number validation
  - OTP expiration (15 minutes)
  - OTP attempt limits (5 attempts)
- **Location:** `supabase/functions/send-parent-otp/index.ts`
- **Risk Level:** Low (rate-limited, time-limited)

#### `verify-email-otp`
- **Purpose:** Verifies email OTP codes
- **Security Measures:**
  - Rate limiting (10 attempts per 15 minutes per IP)
  - OTP expiration validation
  - Attempt tracking and blocking
  - IP-based throttling
- **Location:** `supabase/functions/verify-email-otp/index.ts`
- **Risk Level:** Low (rate-limited, time-limited)

#### `verify-parent-otp`
- **Purpose:** Verifies parent OTP codes
- **Security Measures:**
  - Rate limiting (10 attempts per 15 minutes per IP)
  - OTP expiration validation
  - Attempt tracking and blocking
- **Location:** `supabase/functions/verify-parent-otp/index.ts`
- **Risk Level:** Low (rate-limited, time-limited)

---

### Scheduled Tasks & Background Jobs

#### `process-notifications`
- **Purpose:** Processes queued notifications
- **Security Measures:**
  - Internal-only (called by Supabase cron)
  - No external access
  - Rate limiting (internal)
- **Location:** `supabase/functions/process-notifications/index.ts`
- **Risk Level:** Low (internal-only)

#### `send-event-reminders`
- **Purpose:** Sends event reminder notifications
- **Security Measures:**
  - Internal-only (called by Supabase cron)
  - No external access
- **Location:** `supabase/functions/send-event-reminders/index.ts`
- **Risk Level:** Low (internal-only)

#### `sync-attendance-alerts`
- **Purpose:** Syncs attendance alerts
- **Security Measures:**
  - Internal-only (called by Supabase cron)
  - No external access
- **Location:** `supabase/functions/sync-attendance-alerts/index.ts`
- **Risk Level:** Low (internal-only)

#### `process-subscription-dunning`
- **Purpose:** Processes subscription payment reminders
- **Security Measures:**
  - Internal-only (called by Supabase cron)
  - No external access
- **Location:** `supabase/functions/process-subscription-dunning/index.ts`
- **Risk Level:** Low (internal-only)

#### `process-subscription-reminders`
- **Purpose:** Sends subscription renewal reminders
- **Security Measures:**
  - Internal-only (called by Supabase cron)
  - No external access
- **Location:** `supabase/functions/process-subscription-reminders/index.ts`
- **Risk Level:** Low (internal-only)

#### `scheduled-grade-release`
- **Purpose:** Scheduled grade release automation
- **Security Measures:**
  - Internal-only (called by Supabase cron)
  - No external access
- **Location:** `supabase/functions/scheduled-grade-release/index.ts`
- **Risk Level:** Low (internal-only)

#### `scheduled-invoice-generation`
- **Purpose:** Automated invoice generation
- **Security Measures:**
  - Internal-only (called by Supabase cron)
  - No external access
- **Location:** `supabase/functions/scheduled-invoice-generation/index.ts`
- **Risk Level:** Low (internal-only)

#### `compute-usage-snapshot`
- **Purpose:** Computes usage statistics snapshots
- **Security Measures:**
  - Internal-only (called by Supabase cron)
  - No external access
- **Location:** `supabase/functions/compute-usage-snapshot/index.ts`
- **Risk Level:** Low (internal-only)

---

### Maintenance Functions

#### `cleanup-expired-data`
- **Purpose:** Cleans up expired data (GDPR compliance)
- **Security Measures:**
  - Internal-only (called by Supabase cron)
  - No external access
  - Audit logging enabled
- **Location:** `supabase/functions/cleanup-expired-data/index.ts`
- **Risk Level:** Low (internal-only)

#### `cleanup-test-users`
- **Purpose:** Removes test users from production
- **Security Measures:**
  - Internal-only (called by Supabase cron)
  - No external access
  - Environment check (production only)
- **Location:** `supabase/functions/cleanup-test-users/index.ts`
- **Risk Level:** Low (internal-only)

#### `cleanup-expired-invitations`
- **Purpose:** Removes expired user invitations
- **Security Measures:**
  - Internal-only (called by Supabase cron)
  - No external access
- **Location:** `supabase/functions/cleanup-expired-invitations/index.ts`
- **Risk Level:** Low (internal-only)

---

### Public Endpoints

#### `onboarding-signup`
- **Purpose:** Handles initial user signup
- **Security Measures:**
  - Rate limiting (5 requests per 15 minutes per IP)
  - CORS guard (only allowed origins)
  - Email validation
  - Input sanitization
  - CAPTCHA verification (optional)
  - IP-based throttling
- **Location:** `supabase/functions/onboarding-signup/index.ts`
- **Risk Level:** Medium (public endpoint, heavily rate-limited)

#### `health`
- **Purpose:** Health check endpoint for monitoring
- **Security Measures:**
  - Read-only operations
  - No sensitive data exposed
  - Rate limiting (100 requests per minute per IP)
- **Location:** `supabase/functions/health/index.ts`
- **Risk Level:** Low (read-only, no sensitive data)

---

## Security Patterns Implemented

### 1. Rate Limiting
All public-facing functions implement rate limiting:
- **Webhooks:** 5-10 requests per minute per IP
- **OTP Functions:** 5-10 requests per 15 minutes per IP
- **Public Endpoints:** 5 requests per 15 minutes per IP

### 2. Signature Verification
All webhook functions verify request signatures:
- **M-Pesa:** HMAC-SHA256 with passkey
- **Stripe:** Stripe signature header verification
- **Generic:** HMAC-SHA256 with shared secret

### 3. CORS Restrictions
Webhook functions restrict CORS to known origins:
- **M-Pesa:** Only M-Pesa IP ranges
- **Stripe:** Only Stripe IP ranges
- **Generic:** Whitelist of allowed origins

### 4. Input Validation
All functions validate inputs:
- Type checking
- Range validation
- Format validation (email, phone, etc.)
- SQL injection prevention

### 5. Idempotency
Webhook functions implement idempotency:
- Event ID tracking
- Duplicate request detection
- Idempotency keys

### 6. Audit Logging
All functions log security events:
- Failed authentication attempts
- Rate limit violations
- Suspicious activity
- Error logging

---

## Security Checklist

When adding new `verify_jwt=false` functions:

- [ ] Implement alternative authentication (HMAC, signature verification, etc.)
- [ ] Add rate limiting appropriate to function purpose
- [ ] Implement CORS restrictions if applicable
- [ ] Add input validation and sanitization
- [ ] Implement idempotency for webhooks
- [ ] Add audit logging for security events
- [ ] Document security measures in this file
- [ ] Test security measures in staging environment
- [ ] Review with security team before production deployment

---

## Monitoring & Alerts

All `verify_jwt=false` functions are monitored for:
- Unusual traffic patterns
- Failed authentication attempts
- Rate limit violations
- Error rates
- Response times

Alerts are configured for:
- High error rates (>5% in 5 minutes)
- Rate limit violations (>10 per minute)
- Authentication failures (>5 per minute)
- Unusual traffic spikes (>2x normal)

---

## References

- [Supabase Edge Functions Security](https://supabase.com/docs/guides/functions/security)
- [Webhook Security Best Practices](https://docs.github.com/en/webhooks-and-events/webhooks/securing-your-webhooks)
- [OWASP API Security Top 10](https://owasp.org/www-project-api-security/)

---

**Last Updated:** 2025-01-XX
**Reviewed By:** Security Team
**Status:** Active

