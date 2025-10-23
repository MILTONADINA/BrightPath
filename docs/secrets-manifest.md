# Secrets Manifest

This document lists all secrets required by the application. **NO VALUES ARE STORED HERE.**

## Production Secrets

### Payment Processing
- `STRIPE_WEBHOOK_SECRET` - Stripe webhook signature verification (live mode)
- `STRIPE_WEBHOOK_SECRET_TEST` - Stripe webhook signature verification (test mode)

### Webhook Security
- `HMAC_WEBHOOK_SECRET_MPESA` - M-Pesa callback HMAC verification
- `HMAC_WEBHOOK_SECRET_PROCESS_NOTIFICATIONS` - Process notifications job auth
- `HMAC_WEBHOOK_SECRET_CLEANUP_EXPIRED` - Cleanup expired data job auth
- `HMAC_WEBHOOK_SECRET_EVENT_REMINDERS` - Send event reminders job auth
- `HMAC_WEBHOOK_SECRET_CLEANUP_TEST_USERS` - Cleanup test users job auth

### CORS & Request Security
- `ALLOWED_ORIGINS` - Comma-separated list of allowed origins for CORS
  - Format: `https://app.example.com,https://staging.example.com`
  - Dev/preview automatically includes `https://*.lovable.app,https://*.lovable.dev`

### Monitoring (Optional)
- `RUM_DSN` - Real User Monitoring endpoint (Sentry/OpenTelemetry)
  - Feature is disabled if not set (graceful degradation)

### Email & SMS (Already Configured)
- `RESEND_API_KEY` - Email delivery service ✓
- `TWILIO_ACCOUNT_SID` - SMS delivery (if using Twilio)
- `TWILIO_AUTH_TOKEN` - SMS delivery auth (if using Twilio)

## Supabase Auto-Configured (DO NOT MANUALLY SET)
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_DB_URL`

## Secret Management

### Adding Secrets
Secrets are managed via Supabase secrets management and are automatically available as environment variables in edge functions.

### Missing Secret Behavior
When a required secret is missing:
- **Payment webhooks**: Return 503 with clear error message
- **Scheduled jobs**: Log warning and skip execution
- **Monitoring (RUM_DSN)**: Feature disabled, no-op instrumentation
- **Dev/Staging**: Non-blocking banner appears in admin UI

### Verification Commands
```bash
# Check which secrets are configured (doesn't show values)
supabase secrets list

# Verify edge function has access to secrets
supabase functions invoke <function-name> --verify-jwt false
```

## Security Notes
- Never commit secret values to git
- Rotate secrets quarterly or immediately after suspected compromise
- Use separate secrets for test/staging/production environments
- Document secret rotation procedures in incident response plan

## Secret Status Dashboard
Location: Admin Settings → System → Secrets Status (shows configured/missing without revealing values)
