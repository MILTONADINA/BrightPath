# Production Deployment Checklist

## Pre-Deployment

### Security Configuration

- [ ] **CSP Headers:** Production CSP configured without wildcards (see `docs/SECURITY_CSP_POLICY.md`)
- [ ] **Edge Functions:** All `verify_jwt=false` functions have HMAC/auth protection
- [ ] **CORS:** `ALLOWED_ORIGINS` contains only explicit domains (no wildcards)
- [ ] **Sandbox Mode:** `SANDBOX_MODE` is `false` or unset in production
- [ ] **Secrets:** All HMAC webhook secrets are unique and secure
- [ ] **Environment Separation:** Production and preview use separate Supabase projects/keys

### Environment Variables

- [ ] **Frontend Variables:** All `VITE_*` variables set in deployment platform
- [ ] **Edge Function Secrets:** All required secrets configured in Supabase Dashboard
- [ ] **Payment Gateways:** Production API keys configured (not sandbox keys)
- [ ] **Encryption Key:** `VITE_STORAGE_ENCRYPTION_KEY` set (32+ characters)
- [ ] **Verification:** Test environment variables are accessible

### Code Quality

- [ ] **Tests:** All tests passing (`npm test`)
- [ ] **Linting:** No linting errors (`npm run lint`)
- [ ] **Type Check:** TypeScript validation passes (`npm run typecheck`)
- [ ] **Build:** Production build succeeds (`npm run build`)
- [ ] **No Console Logs:** Remove or guard console.log statements in production code

### Database

- [ ] **Migrations:** All migrations applied to production database
- [ ] **RLS Policies:** Row-Level Security policies verified
- [ ] **Backup:** Database backup created before deployment
- [ ] **Indexes:** Performance indexes verified

## Deployment

### Frontend Deployment

- [ ] **Platform:** Vercel/Netlify/Render configured
- [ ] **Build Command:** `npm run build` verified
- [ ] **Output Directory:** `dist` configured
- [ ] **Environment Variables:** All variables set for production environment
- [ ] **Domain:** Production domain configured and verified
- [ ] **SSL:** HTTPS/SSL certificate active

### Edge Functions Deployment

- [ ] **Functions Deployed:** All Edge Functions deployed to Supabase
- [ ] **Secrets Configured:** All function secrets set in Supabase Dashboard
- [ ] **CORS Verified:** Functions accept requests from production domain only
- [ ] **Webhooks:** Payment gateway webhooks configured with correct URLs

## Post-Deployment

### Immediate Verification (Within 1 Hour)

- [ ] **Health Check:** `/health` endpoint returns 200 OK
- [ ] **Authentication:** Login/signup flow works
- [ ] **CORS:** No CORS errors in browser console
- [ ] **API Calls:** Frontend can communicate with Supabase
- [ ] **Error Tracking:** Sentry/error tracking configured and working

### Functional Testing (Within 24 Hours)

- [ ] **User Flows:** Critical user paths tested (login, signup, dashboard)
- [ ] **Payment Flow:** Payment processing tested (test transactions only)
- [ ] **Notifications:** Email/SMS notifications working
- [ ] **Reports:** Report generation functional
- [ ] **Data Import:** CSV import/export working

### Security Verification

- [ ] **CSP:** Content Security Policy headers verified (no violations)
- [ ] **Rate Limiting:** Rate limits enforced on Edge Functions
- [ ] **Authentication:** JWT verification working on protected routes
- [ ] **HMAC:** Webhook HMAC verification working
- [ ] **CORS:** Only allowed origins can access APIs

### Performance Monitoring

- [ ] **Web Vitals:** Core Web Vitals within acceptable ranges
- [ ] **Load Time:** Initial page load < 3 seconds
- [ ] **API Response:** API response times < 500ms (p95)
- [ ] **Error Rate:** Error rate < 1%

### Monitoring Setup

- [ ] **Uptime Monitoring:** Uptime monitoring configured (e.g., UptimeRobot)
- [ ] **Error Tracking:** Sentry configured and capturing errors
- [ ] **Logging:** Application logs accessible and searchable
- [ ] **Alerts:** Critical error alerts configured

## Rollback Plan

### If Deployment Fails

1. **Identify Issue:** Check deployment logs and error tracking
2. **Revert Code:** Rollback to previous deployment (Vercel/Netlify support this)
3. **Verify Environment:** Ensure environment variables are correct
4. **Test Rollback:** Verify rollback deployment works
5. **Document:** Document the issue and resolution

### Emergency Rollback

```bash
# Vercel
vercel rollback

# Netlify
# Use Netlify dashboard to rollback to previous deployment

# Supabase Edge Functions
# Redeploy previous version from git commit
```

## Post-Deployment Documentation

- [ ] **Deployment Log:** Document deployment date, version, and any issues
- [ ] **Known Issues:** List any known issues or limitations
- [ ] **Next Steps:** Document planned improvements or fixes

## Continuous Monitoring (First Week)

### Daily Checks

- [ ] Error rate within acceptable range
- [ ] No critical errors in error tracking
- [ ] Performance metrics within SLA
- [ ] User feedback reviewed

### Weekly Review

- [ ] Performance metrics trend analysis
- [ ] Security audit log review
- [ ] User support tickets review
- [ ] Infrastructure costs review

## References

- [Environment Variables](docs/ENVIRONMENT_VARIABLES.md)
- [CSP Policy](docs/SECURITY_CSP_POLICY.md)
- [Edge Function Security](docs/SECURITY_EDGE_FUNCTION_AUDIT.md)
- [Secrets Rotation](docs/SECURITY_SECRETS_ROTATION.md)

## Last Updated

2025-01-24 - Initial checklist created

