# Environment Variables Documentation

## Overview

This document describes all environment variables used by BrightPath/SchoolHub Africa, their purposes, and configuration requirements for different environments.

## Environment Separation

### Production vs Preview/Development

**CRITICAL:** Production and preview environments MUST use separate environment variables to prevent security issues and data leakage.

### Vercel

Vercel supports environment-specific variables:

- **Production:** Set in Vercel Dashboard → Settings → Environment Variables → Production
- **Preview:** Set in Vercel Dashboard → Settings → Environment Variables → Preview
- **Development:** Set in Vercel Dashboard → Settings → Environment Variables → Development

**Best Practice:** Use different Supabase projects for production and preview, or use different API keys.

### Supabase Edge Functions

Edge Function secrets are configured per function in:
- Supabase Dashboard → Edge Functions → Secrets

**Best Practice:** Use different secrets for production and preview/staging environments.

## Frontend Variables (VITE_*)

### Required Variables

These variables are bundled into the frontend build and are publicly accessible.

| Variable | Description | Example | Required In |
|----------|-------------|---------|-------------|
| `VITE_SUPABASE_URL` | Supabase project URL | `https://xxx.supabase.co` | All |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase anon/public key | `eyJhbGc...` | All |
| `VITE_SUPABASE_PROJECT_ID` | Supabase project ID | `ffvsnhehnjdgowbubxub` | All |

**Security Note:** These are publishable keys and safe to expose in client-side code. They are protected by Row-Level Security (RLS) policies.

### Optional Variables

| Variable | Description | Example | Required In |
|----------|-------------|---------|-------------|
| `VITE_STORAGE_ENCRYPTION_KEY` | Key for encrypting local storage | 32+ character string | Production |
| `VITE_APP_URL` | Production app URL | `https://yourdomain.com` | Production |
| `VITE_SANDBOX` | Enable sandbox mode | `1` or `0` | Preview/Dev |

## Edge Function Variables

### CORS Configuration

| Variable | Description | Example | Production Rules |
|----------|-------------|---------|------------------|
| `ALLOWED_ORIGINS` | Comma-separated list of allowed origins | `https://app.example.com,https://www.example.com` | **NO WILDCARDS** |
| `ALLOWED_ORIGIN` | Single allowed origin (legacy) | `https://app.example.com` | **NO WILDCARDS** |
| `SANDBOX_MODE` | Enable sandbox/dev mode | `true` or `false` | **MUST be `false` or unset** |

**Production Rules:**
- ❌ **DO NOT** use wildcards like `https://*.example.com` in production
- ❌ **DO NOT** set `SANDBOX_MODE=true` in production
- ✅ **DO** use explicit domain names: `https://app.example.com`
- ✅ **DO** use comma-separated list for multiple domains

**Preview/Development:**
- ✅ Wildcards allowed for Lovable preview: `https://*.lovable.app`
- ✅ `SANDBOX_MODE=true` automatically includes localhost and Lovable origins

### HMAC Webhook Secrets

Each function with `verify_jwt=false` requires its own secret:

| Variable | Function | Purpose |
|----------|----------|---------|
| `HMAC_WEBHOOK_SECRET_MPESA` | `mpesa-callback` | M-Pesa callback authentication |
| `HMAC_WEBHOOK_SECRET_PAYMENT_PROCESS` | `process-payment-webhook` | Payment processing webhook |
| `HMAC_WEBHOOK_SECRET_PROCESS_NOTIFICATIONS` | `process-notifications` | Notification processing |
| `HMAC_WEBHOOK_SECRET_EVENT_REMINDERS` | `send-event-reminders` | Event reminder processing |
| `HMAC_WEBHOOK_SECRET_CLEANUP_EXPIRED` | `cleanup-expired-data` | Data cleanup |
| `HMAC_WEBHOOK_SECRET_CLEANUP_TEST_USERS` | `cleanup-test-users` | Test user cleanup |

**Generation:**
```bash
openssl rand -base64 32
```

### Payment Gateway Secrets

| Variable | Description | Example | Required In |
|----------|-------------|---------|-------------|
| `MPESA_CONSUMER_KEY` | M-Pesa API consumer key | `xxx` | Production |
| `MPESA_CONSUMER_SECRET` | M-Pesa API consumer secret | `xxx` | Production |
| `MPESA_SHORTCODE` | M-Pesa business shortcode | `174379` | Production |
| `MPESA_PASSKEY` | M-Pesa passkey | `xxx` | Production |
| `MPESA_CALLBACK_URL` | M-Pesa callback URL | `https://xxx.supabase.co/functions/v1/mpesa-callback` | Production |
| `STRIPE_SECRET_KEY` | Stripe secret key | `sk_live_...` | Production |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook secret | `whsec_...` | Production |

### Communication API Keys

| Variable | Description | Example | Required In |
|----------|-------------|---------|-------------|
| `SMS_API_KEY` | SMS provider API key | `xxx` | Production |
| `SMS_API_BASE_URL` | SMS API base URL | `https://api.africastalking.com` | Production |
| `WHATSAPP_API_KEY` | WhatsApp Business API key | `xxx` | Production |
| `WHATSAPP_API_BASE_URL` | WhatsApp API base URL | `https://graph.facebook.com` | Production |
| `RESEND_API_KEY` | Resend email API key | `re_...` | Production |

### Service Configuration

| Variable | Description | Default | Required In |
|----------|-------------|---------|-------------|
| `ENV` | Environment mode | `development` | All |
| `SUPABASE_URL` | Supabase project URL (for Edge Functions) | Auto-configured | All |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key | Auto-configured | All |
| `WEBHOOK_SECRET` | Generic webhook secret | - | If used |

## Environment-Specific Configuration

### Production

**Required:**
- All `VITE_*` variables set
- `ALLOWED_ORIGINS` with explicit domains (no wildcards)
- `SANDBOX_MODE` unset or `false`
- All payment gateway secrets
- All HMAC webhook secrets
- `VITE_STORAGE_ENCRYPTION_KEY` (32+ characters)

**Forbidden:**
- ❌ Wildcards in `ALLOWED_ORIGINS`
- ❌ `SANDBOX_MODE=true`
- ❌ `*.lovable.app` or `*.lovable.dev` in production CORS

### Preview/Staging

**Allowed:**
- ✅ `SANDBOX_MODE=true` (adds Lovable/localhost origins)
- ✅ Wildcards for Lovable preview domains
- ✅ Test/sandbox API keys

**Recommended:**
- Use separate Supabase project for staging
- Use test payment gateway accounts
- Use separate HMAC secrets

### Development

**Allowed:**
- ✅ `SANDBOX_MODE=true`
- ✅ Localhost origins
- ✅ Sandbox API keys
- ✅ Mock/test secrets

## Validation

### Frontend

Frontend environment variables are validated at build time in:
- `src/lib/env-config.ts` - Validates required variables
- `src/main.tsx` - Fails fast if critical vars missing

### Edge Functions

Edge Function variables are validated at runtime in:
- `supabase/functions/_shared/config.ts` - Validates production requirements

## Security Checklist

Before deploying to production:

- [ ] `SANDBOX_MODE` is `false` or unset
- [ ] `ALLOWED_ORIGINS` contains only explicit domains (no wildcards)
- [ ] Production and preview use separate Supabase projects/keys
- [ ] All HMAC secrets are unique per function
- [ ] All secrets are stored securely (not in git)
- [ ] `VITE_STORAGE_ENCRYPTION_KEY` is set and >= 32 characters
- [ ] No test/sandbox keys in production environment

## Common Mistakes

### ❌ Using Wildcards in Production

```bash
# WRONG - Production
ALLOWED_ORIGINS=https://*.example.com

# CORRECT - Production
ALLOWED_ORIGINS=https://app.example.com,https://www.example.com
```

### ❌ Enabling Sandbox Mode in Production

```bash
# WRONG - Production
SANDBOX_MODE=true

# CORRECT - Production
SANDBOX_MODE=false
# OR unset the variable
```

### ❌ Sharing Secrets Between Environments

```bash
# WRONG - Same secret for prod and preview
HMAC_WEBHOOK_SECRET_MPESA=same_secret_for_both

# CORRECT - Different secrets per environment
# Production
HMAC_WEBHOOK_SECRET_MPESA=prod_secret_xyz

# Preview
HMAC_WEBHOOK_SECRET_MPESA=preview_secret_abc
```

## Verification

### Check Production Environment

```bash
# In Supabase Edge Function
curl -X GET https://your-project.supabase.co/functions/v1/health

# Check response headers for CORS
# Should only include your production domain
```

### Check Environment Variables

```bash
# Vercel CLI
vercel env ls

# Supabase CLI (if using)
supabase secrets list
```

## References

- [Vercel Environment Variables](https://vercel.com/docs/concepts/projects/environment-variables)
- [Supabase Edge Functions Secrets](https://supabase.com/docs/guides/functions/secrets)
- [CORS Configuration](docs/SECURITY_CSP_POLICY.md)

## Last Updated

2025-01-24 - Initial documentation created

