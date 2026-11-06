# Environment Variables

> **Release-state constraint:** ADR-007 is Proposed and no production profile is
> approved. Payment/provider variables below document a future target contract;
> do not provision them to activate a hosted Edge business handler. The shared
> Edge boundary has no production enable variable and must return `503` for
> every non-loopback `SUPABASE_URL`. Deployment truth remains
> `FIXED_NOT_LIVE` in `docs/OWNER_ACTIONS.md`.

## Overview

Environment variables are managed via `.env` files. Never commit real secrets to version control.

| File | Purpose | Git |
|------|---------|-----|
| `.env.example` | Template with placeholders | ✅ Committed |
| `.env` | Local development | ❌ Ignored |
| `.env.local` | Local overrides | ❌ Ignored |

---

## Required Variables

### Supabase

| Variable | Description | Example |
|----------|-------------|---------|
| `VITE_SUPABASE_URL` | Supabase project URL | `https://xxx.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase anon key | `eyJhbG...` |
| `VITE_SUPABASE_PROJECT_ID` | Project ID | `abcd1234` |

### Database (Backend Only)

| Variable | Description | Example |
|----------|-------------|---------|
| `DATABASE_URL` | Postgres connection string | `postgres://...` |
| `DATABASE_PASSWORD` | Database password | `*****` |

---

## Optional Variables

### Monitoring

| Variable | Description | Default |
|----------|-------------|---------|
| `VITE_SENTRY_DSN` | Sentry error tracking | (disabled) |
| `VITE_ENABLE_ANALYTICS` | Analytics toggle | `false` |

### Security

| Variable | Description | Default |
|----------|-------------|---------|
| `VITE_RECAPTCHA_SITE_KEY` | reCAPTCHA site key | (disabled) |
| `VITE_SANDBOX` | Enable sandbox/test mode | `false` |

### Payments

| Variable | Description | Default |
|----------|-------------|---------|
| `STRIPE_PUBLISHABLE_KEY` | Stripe browser key; mode must match the backend secret | (disabled) |
| `STRIPE_SECRET_KEY` | Stripe API key | (disabled) |
| `STRIPE_WEBHOOK_SECRET` | Webhook verification | (disabled) |
| `MPESA_CONSUMER_KEY` | M-Pesa API key | (disabled) |
| `MPESA_CONSUMER_SECRET` | M-Pesa secret | (disabled) |
| `MPESA_PASSKEY` | Daraja STK password passkey | (disabled) |
| `MPESA_SHORTCODE` | Explicit Daraja merchant shortcode | (disabled) |
| `MPESA_WEBHOOK_SECRET` | Secret carried by and verified at the callback URL (constant-time). Mandatory, at least 32 characters (CTO ruling R-M1): unset or shorter answers 503 `Webhook secret not configured` before any processing; a missing or wrong value answers 403. Read from the first non-empty of `?s=`, `?secret=` and the last path segment (two or more segments) | none (unset or short => every callback 503) |
| `MPESA_CALLBACK_ALLOWED_CIDRS` | Edge `mpesa-webhook` source allowlist (defence in depth, not authentication; read from `x-forwarded-for`): IPv4 CIDRs separated by commas and/or whitespace; no default. Unset, empty, malformed, `/0`, a list covering all IPv4 addresses, a prefix shorter than /16, any range touching non-public space (this-network 0/8, private 10/8, 172.16/12 and 192.168/16, CGNAT 100.64/10, loopback, link-local, IETF 192.0.0/24, documentation 192.0.2/24, 192.88.99/24 (6to4 relay), 198.51.100/24 and 203.0.113/24, benchmarking 198.18/15, multicast and reserved 224/3), or a union over 2^17 addresses answers 503 `MPESA_ALLOWLIST_NOT_CONFIGURED` to a request that has passed the `MPESA_WEBHOOK_SECRET` gate (a wrong secret is 403 first; unset secret is 503). A request is denied (403) when the `x-forwarded-for` header is absent, the chain is shorter than `MPESA_CALLBACK_TRUSTED_HOPS`, any chain entry is empty, or the selected entry is not a bare IPv4 address (an entry with a port is denied). Startup only logs (INV-SEC-036; see `docs/ops/RUNBOOKS/MPESA_ALLOWLIST_ROTATION.md`) | (none: unset answers 503 on every callback that passed the secret gate) |
| `MPESA_CALLBACK_TRUSTED_HOPS` | Trusted proxy hops in `x-forwarded-for` for the allowlist: integer 1..8; an invalid value answers 503 `MPESA_ALLOWLIST_NOT_CONFIGURED` after the secret gate | `1` |
| `MPESA_CALLBACK_URL` | HTTPS Supabase `mpesa-webhook` URL containing the same secret | (disabled) |
| `MPESA_ENVIRONMENT` | Explicit `sandbox` or `production` account mode. The `mpesa-webhook` Daraja re-query accepts only these two exact values (surrounding whitespace is trimmed first, `supabase/functions/_shared/mpesa-stk-query.ts:180`); unset or anything else (e.g. `Production`) is a retryable 503 and no payment is credited | none |

No payment secret may use a `VITE_` prefix. In a future approved profile,
subscription initiation reads its admitted values from the backend secret
store, while an admitted callback artifact receives only the exact provider
credentials named by that profile. In the current no-profile state, do not set
callback URLs or Edge provider secrets as a substitute for release authority.

---

## Obtaining Credentials

### Supabase
1. Go to [supabase.com/dashboard](https://supabase.com/dashboard)
2. Select your project
3. Settings → API → Copy URL and anon key

### Stripe
1. Go to [dashboard.stripe.com/apikeys](https://dashboard.stripe.com/apikeys)
2. Use test keys for development

### M-Pesa
1. Register at [developer.safaricom.co.ke](https://developer.safaricom.co.ke)
2. Create sandbox app
3. Get consumer key/secret

---

## Environment-Specific

| Environment | Pattern |
|-------------|---------|
| Development | `.env` + `.env.local` |
| Staging | Set via CI/CD or hosting |
| Production | Set via hosting provider |

---

## Security Notes

- Never commit `.env` files
- Rotate secrets regularly
- Use different keys per environment
- VITE_ prefix exposes to frontend
