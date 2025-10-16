# Production Deployment Checklist

## Environment Variables Required

### Core Platform
- ✅ `VITE_SUPABASE_URL` (client)
- ✅ `VITE_SUPABASE_ANON_KEY` (client)
- ✅ `SUPABASE_SERVICE_ROLE_KEY` (server)
- ✅ `VITE_STORAGE_ENCRYPTION_KEY` (32+ chars)

### Error Tracking & Analytics
- ⚠️ `VITE_SENTRY_DSN` (Sentry error tracking)
- ⚠️ `VITE_ENV` (production/staging)
- ⚠️ `VITE_POSTHOG_KEY` (optional, analytics)
- ⚠️ `VITE_POSTHOG_HOST` (optional, analytics)

### Abuse Protection
- ⚠️ `VITE_RECAPTCHA_SITE_KEY` (client)
- ⚠️ `RECAPTCHA_SECRET_KEY` (server, for edge functions)

### Payments - M-Pesa
- ⚠️ `MPESA_CONSUMER_KEY` (server)
- ⚠️ `MPESA_CONSUMER_SECRET` (server)
- ⚠️ `MPESA_PASSKEY` (server)
- ⚠️ `MPESA_SHORTCODE` (server)
- ⚠️ `MPESA_ENV` (sandbox/production)
- ⚠️ `MPESA_CALLBACK_URL` (server)

### Messaging
- ⚠️ `TWILIO_ACCOUNT_SID` (server, SMS)
- ⚠️ `TWILIO_AUTH_TOKEN` (server, SMS)
- ⚠️ `TWILIO_MESSAGING_SERVICE_SID` (server)
- ⚠️ `WABA_PERMANENT_ACCESS_TOKEN` (server, WhatsApp)
- ⚠️ `WABA_PHONE_NUMBER_ID` (server)
- ⚠️ `RESEND_API_KEY` (server, email) ✅

## Security Hardening

### Headers & CSP
- ✅ Strict CSP in `netlify.toml` and `nginx.conf`
- ✅ No `unsafe-eval` in CSP
- ✅ Referrer-Policy: strict-origin-when-cross-origin

### CORS
- ✅ Centralized CORS helper: `supabase/functions/_shared/cors.ts`
- ✅ Production allowlist enforced
- ⚠️ Update `edgeConfig.allowedOrigin` before deploy

### Caching
- ✅ Service workers exclude `/rest/` and `/functions/`
- ✅ PII responses use `Cache-Control: no-store, private`
- ✅ Export responses include `Content-Disposition: attachment`

### RLS & RBAC
- ✅ All public tables have RLS enabled
- ✅ RBAC routes in `src/components/RBACRoute.tsx`
- ✅ Role checks use `has_role()` security definer function

### Authentication
- ✅ Auto-confirm email enabled in Supabase Auth
- ✅ No anonymous signups
- ✅ Protected routes with `ProtectedRoute.tsx`

## Monitoring & Observability

### Health Checks
- ✅ `/health` edge function for uptime monitors
- ⚠️ Configure external monitors (UptimeRobot, Pingdom)

### Error Tracking
- ✅ Sentry integrated (`src/lib/sentry.ts`)
- ⚠️ Set `VITE_SENTRY_DSN` in production

### Logging
- ✅ Structured logging with `prodConsole`
- ✅ ESLint rule enforces no raw `console.log`
- ✅ 90-day audit log retention

### CI/CD
- ✅ GitHub Actions workflow (`.github/workflows/ci.yml`)
- ✅ Build, typecheck, lint on PR
- ✅ RLS policy check in CI

## Compliance

### GDPR
- ✅ Data export endpoint: `gdpr-export-data`
- ✅ Data deletion endpoint: `gdpr-delete-data`
- ✅ Audit logs for high-risk actions

### Legal Pages
- ✅ `/about`, `/privacy`, `/terms`, `/security` pages
- ✅ Footer links to legal pages

### Data Retention
- ✅ Audit logs: 90 days
- ⚠️ Define retention for other entities

## Performance

### Optimization
- ✅ Pagination on large datasets
- ✅ Service worker caching for static assets
- ⚠️ Add CDN for landing page assets
- ⚠️ Review indexes on largest tables

### Targets
- ⚠️ TTFB < 200ms
- ⚠️ LCP < 2.5s
- ⚠️ FID < 100ms

## Pre-Deploy Steps

1. ✅ Run `npm run build` locally
2. ✅ Run `npm run typecheck`
3. ✅ Run `npm run lint`
4. ⚠️ Set all production environment variables
5. ⚠️ Update `edgeConfig.allowedOrigin` in edge functions
6. ⚠️ Enable reCAPTCHA on signup/contact forms
7. ⚠️ Configure Sentry project and DSN
8. ⚠️ Test backup restore procedure
9. ⚠️ Set up uptime monitors
10. ⚠️ Review and enable rate limiting on sensitive endpoints

## Post-Deploy Verification

1. ⚠️ Verify health endpoint: `https://your-domain.com/functions/v1/health`
2. ⚠️ Check Sentry receiving errors
3. ⚠️ Test GDPR export/delete flows
4. ⚠️ Verify reCAPTCHA on public forms
5. ⚠️ Test payment flows (M-Pesa sandbox)
6. ⚠️ Verify uptime monitors active
7. ⚠️ Check CSP headers in browser DevTools
8. ⚠️ Test RBAC routes with different roles

## Incident Response

- ✅ Runbook: `docs/INCIDENT_RESPONSE.md`
- ⚠️ Define on-call rotation
- ⚠️ Set up incident comms channels
- ⚠️ Document escalation paths

Legend: ✅ Complete | ⚠️ Needs attention
