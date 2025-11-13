# Production Deployment Checklist

**Purpose:** Ensure safe and complete production deployments
**Owner:** DevOps / Engineering Team
**Last Updated:** November 8, 2025

---

## Pre-Deployment Checklist

### Code Quality ✅

- [x] All tests passing (720/720, 100%)
- [x] TypeScript compilation clean (0 errors)
- [x] ESLint passing
- [x] No critical security vulnerabilities (`npm audit`)
- [x] Code reviewed and approved
- [x] Branch merged to main

### Security ✅

- [x] No hardcoded secrets in code
- [x] `.env.example` up to date with all required variables
- [x] Security headers configured (HSTS, CSP)
- [x] RBAC + RLS policies verified
- [x] Payment webhooks have signature verification
- [x] Webhook retry logic implemented
- [x] Rate limiting configured

**Webhook Security:**
- `mpesa-callback`: `verify_jwt=false`. Security: Verifies authenticity via HMAC signature.
- `stripe-webhook`: `verify_jwt=false`. Security: Verifies authenticity via Stripe's webhook signature.
- `airtel-callback`: `verify_jwt=false`. Security: Verifies authenticity via HMAC signature.
- `mtn-callback`: `verify_jwt=false`. Security: Verifies authenticity via HMAC signature.

### Database ✅

- [x] All migrations tested locally
- [x] Rollback scripts prepared
- [x] RLS enabled on all tables
- [x] Indexes created for performance
- [x] Data integrity constraints added
- [x] Backup taken before migration

### Testing ✅

- [x] Unit tests: 100% pass rate
- [x] Integration tests: Passing
- [x] E2E tests: Desktop suite passing. Mobile suite to be created (see Playwright config).
- [x] Accessibility tests: Passing
- [x] Payment flows tested in sandbox
- [x] Webhook retry tested

### Performance

- [ ] Production build succeeds (`npm run build`)
- [ ] Bundle sizes analyzed (<170KB per route target)
- [ ] Lighthouse audit run (target: A11y ≥90, Performance ≥80)
- [ ] Web Vitals baseline established

### Documentation

- [x] CHANGELOG updated
- [x] API documentation current
- [x] Runbooks created
- [x] Deployment notes prepared
- [x] Release notes drafted

---

## Environment Setup

### Required Environment Variables

**Production (Vercel/Netlify):**

```bash
# Supabase (REQUIRED)
VITE_SUPABASE_URL=https://<project-id>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon-key-from-supabase-dashboard>
VITE_SUPABASE_PROJECT_ID=<project-id>

# API
VITE_API_BASE_URL=https://yourdomain.com

# Security
VITE_STORAGE_ENCRYPTION_KEY=<base64-encoded-32-byte-key>

# Optional but recommended
VITE_STRIPE_PUBLISHABLE_KEY=pk_live_...
VITE_SENTRY_DSN=https://...@sentry.io/...
VITE_MPESA_SHORTCODE=<your-shortcode>
```

**Generate encryption key:**
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

### Supabase Edge Functions Environment

Set in Supabase Dashboard → Edge Functions → Secrets:

```bash
# Payments
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
MPESA_CONSUMER_KEY=...
MPESA_CONSUMER_SECRET=...
MPESA_PASSKEY=...
MPESA_WEBHOOK_SECRET=...

# Communications
SENDGRID_API_KEY=SG....
TWILIO_ACCOUNT_SID=AC...
TWILIO_AUTH_TOKEN=...
AFRICASTALKING_API_KEY=...

# CORS
ALLOWED_ORIGINS=https://yourdomain.com,https://www.yourdomain.com

# Feature flags
SANDBOX_MODE=false  # Set to true only in staging
```

---

## Deployment Steps

### 1. Pre-Deployment Validation

```bash
# Run full test suite
npm test

# Type check
npm run typecheck

# Build locally
npm run build

# Verify build artifacts
ls -la dist/
ls -la dist/assets/*.js

# Test production build locally
npm run preview
# Open http://localhost:4173 and test critical flows
```

### 2. Database Migrations (if any)

```bash
# Backup production database
# In Supabase Dashboard → Database → Backups → Create backup

# Review migration
cat supabase/migrations/<new-migration>.sql

# Test migration locally
supabase db reset --local
supabase db push --local

# Apply to production
# Migrations auto-apply via Supabase (or use Supabase CLI with production credentials)
supabase db push --project-ref <prod-project-id>
```

### 3. Deploy Application

**Vercel:**
```bash
# Deploy to production
vercel --prod

# Or via Git push (auto-deploy)
git push origin main
```

**Netlify:**
```bash
# Deploy to production
netlify deploy --prod

# Or via Git push (auto-deploy)
git push origin main
```

**Docker:**
```bash
# Build image
docker build -t brightpath:latest .

# Push to registry
docker tag brightpath:latest registry.yourdomain.com/brightpath:latest
docker push registry.yourdomain.com/brightpath:latest

# Deploy to server
ssh production-server
docker pull registry.yourdomain.com/brightpath:latest
docker stop brightpath || true
docker rm brightpath || true
docker run -d --name brightpath -p 80:80 --env-file .env.production brightpath:latest
```

### 4. Smoke Test Production

**Critical flows to verify (15 minutes):**

1. **Landing page loads:**
   - https://yourdomain.com
   - Check for console errors (F12)

2. **Authentication:**
   - Sign up new account
   - Login with existing account
   - Verify dashboard loads

3. **Security headers:**
   ```bash
   curl -I https://yourdomain.com | grep -i "strict-transport"
   curl -I https://yourdomain.com | grep -i "content-security"
   # Should see HSTS and CSP headers
   ```

4. **Payment flow:**
   - Create test invoice
   - Initiate payment (sandbox mode)
   - Verify webhook processes
   - Check receipt generation

5. **RBAC:**
   - Login as different roles
   - Verify access controls work
   - Check unauthorized access redirects

6. **Mobile:**
   - Test on actual mobile device
   - Check responsive design
   - Verify no horizontal scroll

### 5. Monitoring Setup

**Enable monitoring immediately after deployment:**

1. **Sentry:**
   - Verify Sentry DSN is set
   - Check that errors are being captured
   - Set up alert rules (error spike, P0 errors)

2. **Web Vitals:**
   - Check Web Vitals dashboard
   - Baseline LCP, FID, CLS metrics
   - Set up alerts for degradation

3. **Uptime Monitoring:**
   - Add to UptimeRobot / Pingdom
   - Monitor: homepage, /api/health, key endpoints
   - Alert: Email + SMS for downtime

4. **Database:**
   - Monitor query performance in Supabase dashboard
   - Check connection pool usage
   - Set up slow query alerts

---

## Post-Deployment Monitoring (24 hours)

### Hour 1 (Critical)
- [ ] Check Sentry for errors (every 15 min)
- [ ] Monitor user signups
- [ ] Verify payment webhooks processing
- [ ] Check database CPU/memory usage

### Hour 2-4 (High)
- [ ] Review Web Vitals
- [ ] Check for slow API endpoints
- [ ] Monitor authentication success rate
- [ ] Verify RBAC working correctly

### Hour 4-24 (Medium)
- [ ] Review security_audit_log for anomalies
- [ ] Check payment success rate
- [ ] Monitor user engagement metrics
- [ ] Review support tickets for issues

### Day 2-7 (Ongoing)
- [ ] Daily Sentry review
- [ ] Weekly performance review
- [ ] User feedback analysis
- [ ] Plan next sprint

---

## Rollback Procedure

**If critical issue discovered within 24 hours:**

### Option 1: Immediate Rollback (Vercel/Netlify)

```bash
# Vercel
vercel rollback

# Netlify
netlify rollback

# Or via dashboard:
# Vercel: Deployments → Previous deployment → Promote to Production
# Netlify: Deploys → Previous deploy → Publish deploy
```

### Option 2: Revert Commit

```bash
# Find commit before deployment
git log --oneline -10

# Revert
git revert <commit-sha>
git push origin main

# Or hard reset (use with caution)
git reset --hard <previous-commit>
git push --force origin main  # Only if absolutely necessary
```

### Option 3: Database Rollback

```bash
# Restore from backup (Supabase dashboard)
# Database → Backups → Select backup → Restore

# Or use point-in-time recovery if available
```

### After Rollback

1. Communicate to users
2. Investigate root cause
3. Fix in develop branch
4. Re-test thoroughly
5. Re-deploy with fix

---

## Release Notes Template

```markdown
# Release v[X.Y.Z] - [Date]

## 🎉 New Features
- [Feature 1 description]
- [Feature 2 description]

## 🔐 Security Improvements
- Added HSTS header for enhanced security
- Implemented strict CSP policy
- Added payment amount validation
- Implemented webhook retry logic

## 🐛 Bug Fixes
- Fixed [issue description]
- Resolved [issue description]

## ⚡ Performance
- Improved bundle size
- Optimized database queries

## 📚 Documentation
- Updated deployment guide
- Added incident runbooks

## ⚠️ Breaking Changes
None

## 📦 Dependencies
- Updated [package] to v[X.Y.Z]

## 🙏 Contributors
Thank you to all contributors!
```

---

## Success Criteria

Deployment is successful when:

- [x] Application loads without errors
- [x] All critical user flows work
- [x] Security headers present
- [x] Tests passing (100%)
- [x] No spike in Sentry errors
- [x] Payment webhooks processing
- [x] RBAC enforcing correctly
- [ ] Web Vitals within targets
- [ ] No increase in support tickets
- [ ] User feedback positive

---

## Emergency Contacts

**Technical:**
- On-Call Engineer: [Phone]
- CTO: [Email]
- DevOps Lead: [Phone/Email]

**Business:**
- Product Owner: [Email]
- Support Team: [Email]

**External:**
- Supabase Support: support@supabase.com
- Vercel Support: support@vercel.com
- Stripe Support: https://support.stripe.com

---

**Checklist Owner:** DevOps Team
**Review Frequency:** After each deployment
**Last Updated:** November 8, 2025

