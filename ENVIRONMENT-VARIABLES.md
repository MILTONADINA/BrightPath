# Environment Variables

## Required Variables

### Supabase Configuration

```env
VITE_SUPABASE_URL=https://xxx.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=eyJxxx...
VITE_SUPABASE_PROJECT_ID=xxx
```

### For Backend/Scripts (not in frontend)

```env
SUPABASE_SERVICE_ROLE_KEY=eyJxxx...  # Admin access - NEVER expose to client
```

## Optional Variables

### Feature Flags

```env
VITE_ENABLE_PWA=true
VITE_ENABLE_ANALYTICS=false
VITE_ENABLE_SENTRY=false
```

### Payment Providers

```env
# M-Pesa
MPESA_CONSUMER_KEY=xxx
MPESA_CONSUMER_SECRET=xxx
MPESA_SHORTCODE=xxx
MPESA_PASSKEY=xxx
MPESA_CALLBACK_URL=https://...

# Stripe
STRIPE_PUBLISHABLE_KEY=pk_xxx
STRIPE_SECRET_KEY=sk_xxx
```

### Monitoring

```env
VITE_SENTRY_DSN=https://xxx@sentry.io/xxx
```

### Security

```env
VITE_STORAGE_ENCRYPTION_KEY=xxx  # For local storage encryption
```

## Environment Files

| File              | Purpose           | Git Ignored |
| ----------------- | ----------------- | ----------- |
| `.env`            | Default values    | ❌          |
| `.env.local`      | Local overrides   | ✅          |
| `.env.production` | Production values | ✅          |
| `.env.example`    | Template          | ❌          |

## Setup

1. Copy `.env.example` to `.env.local`
2. Fill in your Supabase credentials
3. Add optional integrations as needed

```bash
cp .env.example .env.local
# Edit .env.local with your values
```

## Security Notes

- Never commit `.env.local` or secrets
- `VITE_` prefix exposes to frontend
- Service role key is server-side only
- Rotate keys if compromised
