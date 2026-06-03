# Environment Variables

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
| `STRIPE_SECRET_KEY` | Stripe API key | (disabled) |
| `STRIPE_WEBHOOK_SECRET` | Webhook verification | (disabled) |
| `MPESA_CONSUMER_KEY` | M-Pesa API key | (disabled) |
| `MPESA_CONSUMER_SECRET` | M-Pesa secret | (disabled) |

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
