# Environment Variables

## Required Variables

```bash
# Supabase Configuration
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key

# Supabase Service Role (for server-side operations)
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

## Optional Variables

### Application

```bash
VITE_APP_ENV=development
VITE_APP_NAME=BrightPath
```

### Error Tracking

```bash
VITE_SENTRY_DSN=https://your-sentry-dsn@sentry.io/project-id
VITE_SENTRY_ENVIRONMENT=development
```

### Payment Providers

```bash
# Stripe
VITE_STRIPE_PUBLIC_KEY=pk_test_...

# M-Pesa
MPESA_CONSUMER_KEY=your-mpesa-key
MPESA_CONSUMER_SECRET=your-mpesa-secret
MPESA_SHORTCODE=your-shortcode
MPESA_PASSKEY=your-passkey

# Airtel Money
AIRTEL_CLIENT_ID=your-airtel-id
AIRTEL_CLIENT_SECRET=your-airtel-secret

# MTN Mobile Money
MTN_CLIENT_ID=your-mtn-id
MTN_CLIENT_SECRET=your-mtn-secret
```

### Communication Providers

```bash
# Africa's Talking (SMS)
AFRICASTALKING_API_KEY=your-api-key

# WhatsApp Business
WHATSAPP_BUSINESS_ID=your-business-id
WHATSAPP_ACCESS_TOKEN=your-access-token
```

### Webhook Secrets

```bash
MPESA_WEBHOOK_SECRET=your-webhook-secret
STRIPE_WEBHOOK_SECRET=your-webhook-secret
AIRTEL_WEBHOOK_SECRET=your-webhook-secret
MTN_WEBHOOK_SECRET=your-webhook-secret
```

## Configuration Files

### `.env` (Local Development)
- Contains all environment variables
- **Never commit** to version control
- Use `.env.example` as template

### `.env.production` (Production)
- Production-specific values
- Managed via deployment platform
- Never commit to version control

## Security Notes

1. **Never commit `.env` files** - They are in `.gitignore`
2. **Use different keys for dev/prod** - Never share production keys
3. **Rotate secrets regularly** - Especially after team changes
4. **Use environment-specific configs** - `.env.local`, `.env.production`

For local setup, see [LOCAL-SETUP.md](LOCAL-SETUP.md).
