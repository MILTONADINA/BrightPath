# Security Documentation for Edge Functions

## Overview

This document provides security documentation for all Edge Functions that have `verify_jwt = false` in `supabase/config.toml`. These functions do not require a JWT token, so they must have alternative security measures in place.

## Functions with `verify_jwt = false`

### Payment Webhooks

These functions receive callbacks from external payment providers and must verify the authenticity of incoming requests.

#### `mpesa-callback`
- **Security Measure**: HMAC signature verification
- **Implementation**: Validates `x-webhook-signature` header using shared secret (`MPESA_WEBHOOK_SECRET`)
- **Additional Protection**: Idempotency checks to prevent duplicate processing
- **Risk Level**: Low (webhook signature validation is industry standard)

#### `stripe-webhook`
- **Security Measure**: Stripe webhook signature verification
- **Implementation**: Uses Stripe's built-in signature validation with `STRIPE_WEBHOOK_SECRET`
- **Additional Protection**: Idempotency checks via `stripe_webhook_events` table
- **Risk Level**: Low (Stripe's signature validation is battle-tested)

#### `airtel-callback`
- **Security Measure**: HMAC signature verification
- **Implementation**: Validates `x-webhook-signature` header using shared secret (`AIRTEL_WEBHOOK_SECRET`)
- **Additional Protection**: Idempotency checks and amount validation
- **Risk Level**: Low (same pattern as M-Pesa)

#### `mtn-callback`
- **Security Measure**: HMAC signature verification
- **Implementation**: Validates `x-webhook-signature` header using shared secret (`MTN_WEBHOOK_SECRET`)
- **Additional Protection**: Idempotency checks and amount validation
- **Risk Level**: Low (same pattern as M-Pesa and Airtel)

#### `subscription-payment-webhook`
- **Security Measure**: HMAC signature verification
- **Implementation**: Validates webhook signature using provider-specific secrets
- **Additional Protection**: Idempotency checks
- **Risk Level**: Low

#### `process-payment-webhook`
- **Security Measure**: HMAC signature verification
- **Implementation**: Generic webhook processor with signature validation
- **Additional Protection**: Idempotency checks
- **Risk Level**: Low

### OTP & Authentication Functions

These functions handle one-time passwords and must rate-limit to prevent abuse.

#### `send-email-otp`
- **Security Measure**: Rate limiting by IP and email
- **Implementation**: Uses `rate-limiter-edge.ts` to enforce cooldown periods
- **Additional Protection**: OTP expiry (5 minutes), max attempts tracking
- **Risk Level**: Low (rate limiting prevents brute force)

#### `send-parent-otp`
- **Security Measure**: Rate limiting by phone number
- **Implementation**: Enforces cooldown period between OTP requests
- **Additional Protection**: OTP expiry, max verification attempts
- **Risk Level**: Low

#### `verify-email-otp`
- **Security Measure**: Rate limiting and OTP expiry validation
- **Implementation**: Marks OTP as used after verification, enforces max attempts
- **Additional Protection**: Time-based expiry
- **Risk Level**: Low

#### `verify-parent-otp`
- **Security Measure**: Rate limiting and OTP expiry validation
- **Implementation**: Marks OTP as used, limits verification attempts
- **Additional Protection**: Links to specific parent-student relationship
- **Risk Level**: Low

### Public/Unauthenticated Functions

These functions must be publicly accessible but have security controls.

#### `onboarding-signup`
- **Security Measure**: CORS guard with allowed origins whitelist
- **Implementation**: Uses `cors-guard.ts` to restrict origins
- **Additional Protection**: Input validation, email verification required
- **Risk Level**: Medium (public endpoint, but CORS-protected)

#### `health`
- **Security Measure**: None required (read-only status check)
- **Implementation**: Returns simple JSON status
- **Risk Level**: None (no sensitive data)

### Scheduled/System Functions

These functions are triggered by the system, not by users.

#### `process-notifications`
- **Security Measure**: Triggered by cron only (not exposed to public)
- **Implementation**: Scheduled task, no external access
- **Risk Level**: None

#### `send-event-reminders`
- **Security Measure**: Triggered by cron only
- **Implementation**: Scheduled task
- **Risk Level**: None

#### `sync-attendance-alerts`
- **Security Measure**: Triggered by cron only
- **Implementation**: Scheduled task
- **Risk Level**: None

#### `process-subscription-dunning`
- **Security Measure**: Triggered by cron only
- **Implementation**: Scheduled task
- **Risk Level**: None

#### `process-subscription-reminders`
- **Security Measure**: Triggered by cron only
- **Implementation**: Scheduled task
- **Risk Level**: None

#### `cleanup-expired-data`
- **Security Measure**: Triggered by cron only
- **Implementation**: Scheduled task
- **Risk Level**: None

#### `cleanup-test-users`
- **Security Measure**: Triggered by cron only
- **Implementation**: Scheduled task, sandbox mode only
- **Risk Level**: None

#### `cleanup-expired-invitations`
- **Security Measure**: Triggered by cron only
- **Implementation**: Scheduled task
- **Risk Level**: None

#### `compute-usage-snapshot`
- **Security Measure**: Triggered by cron only
- **Implementation**: Scheduled task
- **Risk Level**: None

#### `scheduled-grade-release`
- **Security Measure**: Triggered by cron only
- **Implementation**: Scheduled task
- **Risk Level**: None

#### `scheduled-invoice-generation`
- **Security Measure**: Triggered by cron only
- **Implementation**: Scheduled task
- **Risk Level**: None

## Security Review Process

All functions with `verify_jwt = false` have been reviewed and documented. The security measures in place are:

1. **Webhook Functions**: HMAC signature verification + idempotency
2. **OTP Functions**: Rate limiting + expiry validation
3. **Public Functions**: CORS guards + input validation
4. **Scheduled Functions**: Not publicly accessible (cron-triggered only)

## Maintenance

When adding new functions with `verify_jwt = false`:

1. Document the function in this file
2. Specify the security measure (HMAC, rate limiting, CORS, etc.)
3. Indicate the risk level
4. Update `supabase/config.toml`

Last Updated: November 13, 2025  
Last Reviewed: November 13, 2025

