# Production Deployment Runbook

**Purpose**: Pre-deployment checklist to ensure production readiness
**Use**: Execute before every production deployment
**Last Updated**: 2025-01-24

---

## Pre-Deployment Checklist

### 1. Security Configuration

#### 1.1 Environment Variables ✅
- [ ] **Frontend Variables** (Vercel/Netlify):
  - [ ] `VITE_SUPABASE_URL` - Production Supabase URL
  - [ ] `VITE_SUPABASE_PUBLISHABLE_KEY` - Production anon key
  - [ ] `VITE_SUPABASE_PROJECT_ID` - Project ID
  - [ ] `VITE_STORAGE_ENCRYPTION_KEY` - 32+ character key (generate: `openssl rand -base64 32`)

- [ ] **Edge Function Secrets** (Supabase Dashboard):
  - [ ] `ALLOWED_ORIGINS` - Explicit production domains (NO WILDCARDS)
    - ✅ Format: `https://yourdomain.com,https://www.yourdomain.com`
    - ❌ DO NOT use: `https://*.example.com` or `*`
  - [ ] `SANDBOX_MODE` - Set to `false` or unset (NOT `true`)
  - [ ] All HMAC webhook secrets configured (see `docs/SECURITY_SECRETS_ROTATION.md`)

#### 1.2 CORS Configuration ✅
- [ ] Verify `ALLOWED_ORIGINS` contains only production domains
- [ ] Test CORS rejection from unauthorized origin:
  ```bash
  curl -X POST https://your-project.supabase.co/functions/v1/health \
    -H "Origin: https://evil-site.com"
  # Expected: 403 Forbidden
  ```

#### 1.3 Security Headers ✅
- [ ] Verify CSP headers in `nginx.conf` / `vercel.json` / `netlify.toml`:
  - [ ] No `*.lovable.app` or `*.lovable.dev` in production
  - [ ] `frame-ancestors` set to `'self'` only
- [ ] Test headers: https://securityheaders.com
  - Expected grade: A or higher

#### 1.4 Key Rotation Status ✅
- [ ] Verify Supabase anon key was rotated (if previously exposed)
- [ ] All API keys are production keys (not sandbox/test)
- [ ] Storage encryption key is unique and secure

### 2. Database Security

#### 2.1 Row-Level Security (RLS) ✅
- [ ] Verify RLS enabled on all user-accessible tables:
  ```sql
  SELECT tablename, rowsecurity
  FROM pg_tables
  WHERE schemaname = 'public'
  AND rowsecurity = false;
  -- Should return zero rows
  ```

#### 2.2 Security Definer Functions ✅
- [ ] Verify `has_role()` and `get_user_tenant()` use `SECURITY DEFINER`
- [ ] Verify `search_path` is set correctly in all security definer functions

#### 2.3 Audit Logging ✅
- [ ] Confirm `audit_logs` table exists and is populated
- [ ] Verify audit log retention policy (90 days)

### 3. Payment Integration

#### 3.1 M-Pesa Configuration ✅
- [ ] `MPESA_CONSUMER_KEY` - Production key (not sandbox)
- [ ] `MPESA_CONSUMER_SECRET` - Production secret
- [ ] `MPESA_PASSKEY` - Production passkey
- [ ] `MPESA_SHORTCODE` - Production business shortcode
- [ ] `MPESA_ENV` - Set to `production`
- [ ] `MPESA_CALLBACK_URL` - Matches deployment URL

#### 3.2 Stripe Configuration ✅
- [ ] `STRIPE_SECRET_KEY` - Production key (`sk_live_...`)
- [ ] `STRIPE_WEBHOOK_SECRET` - Production webhook secret
- [ ] Webhook endpoint configured in Stripe dashboard

#### 3.3 Payment Testing ✅
- [ ] Test payment flow with test transaction
- [ ] Verify webhook callbacks are received
- [ ] Confirm payment records created in database

### 4. Communication Services

#### 4.1 Email Configuration ✅
- [ ] `RESEND_API_KEY` - Production API key
- [ ] `FROM_EMAIL` - Verified sender email
- [ ] Test email delivery (send test email)

#### 4.2 SMS Configuration (if applicable) ✅
- [ ] SMS API key configured (production)
- [ ] Test SMS delivery

#### 4.3 WhatsApp Configuration (if applicable) ✅
- [ ] WhatsApp Business API key configured
- [ ] Test WhatsApp delivery

### 5. Observability & Monitoring

#### 5.1 Error Tracking ✅
- [ ] `SENTRY_DSN` - Production Sentry DSN
- [ ] `SENTRY_ENVIRONMENT` - Set to `production`
- [ ] Verify errors are appearing in Sentry dashboard

#### 5.2 Analytics (Optional) ✅
- [ ] `VITE_POSTHOG_KEY` - If using PostHog
- [ ] `VITE_POSTHOG_HOST` - PostHog host URL

#### 5.3 Uptime Monitoring ✅
- [ ] Health check endpoint configured: `/health`
- [ ] Uptime monitor pointing to production URL
- [ ] Alert channels configured (email/SMS/Slack)

### 6. Rate Limiting & Abuse Protection

#### 6.1 Rate Limiting ✅
- [ ] Verify rate limiting active on:
  - [ ] OTP endpoints (3 req/min)
  - [ ] SMS endpoints (5 req/min)
  - [ ] Login endpoints (5 attempts/5 min)
  - [ ] Email endpoints (10 req/min)

#### 6.2 reCAPTCHA (Optional but Recommended) ✅
- [ ] `VITE_RECAPTCHA_SITE_KEY` - reCAPTCHA site key
- [ ] `RECAPTCHA_SECRET_KEY` - reCAPTCHA secret key
- [ ] Configured on public forms (signup, password reset)

### 7. Data Protection

#### 7.1 Encryption ✅
- [ ] Storage encryption key configured (`VITE_STORAGE_ENCRYPTION_KEY`)
- [ ] Database encryption verified (Supabase managed)
- [ ] TLS 1.3 enforced (HTTPS only)

#### 7.2 GDPR Compliance ✅
- [ ] GDPR export endpoint tested: `/gdpr-export-data`
- [ ] GDPR deletion endpoint tested: `/gdpr-delete-data`
- [ ] Data retention policies verified

### 8. Backup & Recovery

#### 8.1 Backup Configuration ✅
- [ ] Database backup verified (Supabase dashboard)
- [ ] Backup retention period confirmed (7 days minimum)
- [ ] Backup restoration tested (within last 90 days)

#### 8.2 Disaster Recovery ✅
- [ ] RPO documented: ≤ 24 hours
- [ ] RTO documented: ≤ 4 hours
- [ ] DR procedure documented and tested

### 9. Code Quality

#### 9.1 Testing ✅
- [ ] All tests passing: `npm test`
- [ ] Linting passes: `npm run lint`
- [ ] Type checking passes: `npm run typecheck`
- [ ] Build succeeds: `npm run build`

#### 9.2 Security Scans ✅
- [ ] No secrets in code (verified with `git-secrets` or similar)
- [ ] No `.env` files committed
- [ ] Dependencies up to date (no critical vulnerabilities)

### 10. Performance

#### 10.1 Performance Budget ✅
- [ ] LCP < 2.5s (tested)
- [ ] FID < 100ms (tested)
- [ ] CLS < 0.1 (tested)
- [ ] TTFB < 500ms (tested)

#### 10.2 Database Performance ✅
- [ ] Indexes verified on large tables (> 10K rows)
- [ ] Query performance acceptable (< 500ms p95)

### 11. Accessibility

#### 11.1 Quick Accessibility Check ✅
- [ ] Skip link present and functional
- [ ] Keyboard navigation works (Tab, Enter, Escape)
- [ ] Focus indicators visible
- [ ] Color contrast verified (WCAG 2.1 AA)

### 12. Documentation

#### 12.1 Deployment Documentation ✅
- [ ] Release notes prepared
- [ ] Breaking changes documented
- [ ] Migration steps documented (if applicable)

---

## Deployment Execution

### Step 1: Final Verification
- [ ] All checklist items completed
- [ ] Team notified of deployment
- [ ] Rollback plan ready

### Step 2: Deploy
- [ ] Deploy to production
- [ ] Monitor deployment logs
- [ ] Verify deployment successful

### Step 3: Post-Deployment Verification

#### Immediate Checks (Within 5 minutes)
- [ ] Health check endpoint returns 200 OK
- [ ] Application loads without errors
- [ ] Authentication works (test login)
- [ ] No error spikes in Sentry

#### Functional Testing (Within 30 minutes)
- [ ] Critical user flows tested:
  - [ ] Login/signup
  - [ ] Dashboard loads
  - [ ] Payment processing (test transaction)
  - [ ] Attendance entry
  - [ ] Grade entry
- [ ] No console errors in browser
- [ ] No CORS errors

#### Security Verification (Within 1 hour)
- [ ] CSP headers verified: https://securityheaders.com
- [ ] CORS restrictions working (test unauthorized origin)
- [ ] Security headers present (X-Frame-Options, etc.)

### Step 4: Monitoring

#### First 24 Hours
- [ ] Monitor error rates (< 1% of requests)
- [ ] Monitor performance metrics
- [ ] Monitor payment processing
- [ ] Review audit logs for anomalies

#### First Week
- [ ] Review error trends
- [ ] Review performance trends
- [ ] Gather user feedback
- [ ] Document any issues

---

## Rollback Procedure

### If Critical Issues Detected

1. **Immediate Rollback**:
   ```bash
   # Vercel
   vercel rollback

   # Netlify
   # Use dashboard to rollback to previous deployment
   ```

2. **Verify Rollback**:
   - [ ] Previous version deployed
   - [ ] Application functional
   - [ ] No data loss

3. **Investigate**:
   - [ ] Review error logs
   - [ ] Identify root cause
   - [ ] Document incident

4. **Fix and Redeploy**:
   - [ ] Fix identified issue
   - [ ] Test in staging
   - [ ] Redeploy to production

---

## Emergency Contacts

- **On-Call Engineer**: [Contact Info]
- **DevOps Lead**: [Contact Info]
- **Security Team**: [Contact Info]
- **Product Owner**: [Contact Info]

---

## Related Documentation

- [Environment Variables](docs/ENVIRONMENT_VARIABLES.md)
- [Security Edge Function Audit](docs/SECURITY_EDGE_FUNCTION_AUDIT.md)
- [Secrets Rotation Policy](docs/SECURITY_SECRETS_ROTATION.md)
- [CSP Policy](docs/SECURITY_CSP_POLICY.md)
- [Deployment Checklist](docs/operations/DEPLOYMENT_CHECKLIST.md)

---

**Last Updated**: 2025-01-24
**Next Review**: Quarterly

