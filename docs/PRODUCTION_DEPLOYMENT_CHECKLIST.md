# Production Deployment Checklist

**Purpose:** Single-page go/no-go checklist for production releases

---

## Pre-Deployment (Complete ALL before deploying)

### 🔐 Security

- [ ] **CORS:** Zero `Access-Control-Allow-Origin: *` in codebase (grep verified)
- [ ] **Secrets:** All secrets stored in Vault/env, zero in code/SQL/migrations
- [ ] **Keys Rotated:** Any previously exposed keys have been rotated
- [ ] **JWT Verification:** Functions with `verify_jwt=false` have alternate auth (HMAC)
- [ ] **Rate Limiting:** Active on auth, invites, payments, imports endpoints
- [ ] **Security Headers:** CSP, X-Frame-Options, X-Content-Type-Options present
- [ ] **TLS:** All URLs use HTTPS (no http:// except localhost)
- [ ] **RLS:** Row Level Security validated, cross-tenant access impossible
- [ ] **Logging:** No `console.log` in production paths, using `prodConsole`
- [ ] **Input Validation:** All user inputs validated client + server side

### 📊 Data Quality

- [ ] **SELECT Queries:** Zero `SELECT *`, all queries use explicit column lists
- [ ] **Supabase Linter:** All warnings closed or documented with waivers
- [ ] **Migrations:** All DB migrations tested in staging
- [ ] **Backups:** Automated backups configured and tested (restore verified)
- [ ] **Data Retention:** Audit log retention policy active

### 🌍 Internationalization

- [ ] **Hard-coded Values:** Zero Kenya-specific literals in code
- [ ] **Tenant Config:** Currency/phone/locale read from `tenant_config`
- [ ] **Multi-Currency:** Payment flows tested with different currencies
- [ ] **Phone Validation:** Supports multiple country formats

### 🎨 Design & Accessibility

- [ ] **Dark Mode:** Zero hard-coded white/black, all colors use theme tokens
- [ ] **Skip Link:** Present and tested, jumps to main content
- [ ] **Keyboard Navigation:** All core flows completable keyboard-only
- [ ] **Screen Readers:** Form labels, ARIA attributes, alt text present
- [ ] **Touch Targets:** Minimum 44×44px on mobile screens
- [ ] **Axe Checks:** No serious violations on critical pages
- [ ] **Heading Hierarchy:** H1→H2→H3 logical on key pages
- [ ] **Color Contrast:** Meets WCAG AA minimums

### 📱 Mobile & Device

- [ ] **Responsive:** Layouts tested on phone/tablet/desktop breakpoints
- [ ] **Touch UI:** No hover-only actions, all gestures work on touch
- [ ] **Tables:** Scrollable/collapsible on mobile, no precision taps required
- [ ] **PWA:** Installable, service worker working, offline behavior defined
- [ ] **Performance:** First load meets target on mid-tier mobile (3G/4G)

### 💳 Payments

- [ ] **Provider Config:** Payment gateways configured per region
- [ ] **Sandbox Tested:** End-to-end payment flow works in test mode
- [ ] **Idempotency:** Replay attacks prevented, no duplicate charges
- [ ] **Webhook Auth:** Signatures verified (even with JWT off)
- [ ] **Currency:** Tenant currency applied end-to-end (UI/validation/receipts)
- [ ] **Receipt Generation:** Automatic and stored in database
- [ ] **Sensitive Logs:** No phone/card/token data in logs

### 🧪 Testing

- [ ] **Unit Tests:** Key utilities/repositories covered, tests passing
- [ ] **Integration Tests:** Hooks/repos tested, tests passing
- [ ] **RBAC Tests:** Role-based access verified per role
- [ ] **Edge Function Tests:** Auth/CORS/signatures tested
- [ ] **E2E Tests:** Critical flows automated (signup, fees, grading)
- [ ] **CI Gates:** Type/lint/a11y-lint/tests/secret-scan pass required
- [ ] **Coverage:** Meets defined thresholds

### 🚀 Operations

- [ ] **Monitoring:** Uptime/health checks configured
- [ ] **Error Tracking:** Client + server error tracking wired (Sentry)
- [ ] **Alerting:** Critical alerts routed to on-call (5xx, auth spikes)
- [ ] **Logging:** Structured logs with PII redaction
- [ ] **Runbooks:** Incident response and rollback procedures documented
- [ ] **Backups:** Restore tested to disposable environment (success)

### 📝 Documentation

- [ ] **Secrets Manifest:** Complete with where to paste values
- [ ] **Deployment Guide:** Step-by-step instructions for staging→prod
- [ ] **Admin Onboarding:** End-to-end checklist for new schools
- [ ] **Tenant Localization:** How to configure currency/phone/locale
- [ ] **Security Config:** Key rotation procedures documented

### 🔑 Secrets & Configuration (Values Pasted)

- [ ] `ALLOWED_ORIGINS` (staging + production domains)
- [ ] `VITE_STORAGE_ENCRYPTION_KEY` (32+ chars, unique per environment)
- [ ] `EDGE_ANON_KEY` (stored in Vault)
- [ ] Payment provider keys (sandbox for staging, live for prod)
- [ ] Messaging provider keys (SMS/WhatsApp/Email)
- [ ] Error tracking DSN (Sentry or similar)
- [ ] Optional: CAPTCHA, VAPID, OAuth secrets

---

## Deployment Execution

### Staging Deployment

1. **Merge** approved PRs to `staging` branch
2. **CI/CD** pipeline runs automatically
3. **Verify** all gates pass (tests, lints, security scans)
4. **Deploy** to staging environment
5. **Smoke Test:**
   - [ ] Auth flows (signup, login, password reset)
   - [ ] Role-based dashboards load correctly
   - [ ] Payment flow (sandbox mode) end-to-end
   - [ ] Messaging (email/SMS) sends successfully
   - [ ] Mobile responsiveness checked
   - [ ] Dark mode toggle works
6. **Load Test** (optional): Simulate expected user load
7. **Security Scan:** Run final vulnerability scan
8. **Stakeholder Review:** Get sign-off from product/security teams

### Production Deployment

1. **Final Review:** Re-check this entire checklist
2. **Backup:** Confirm recent backup exists and is restorable
3. **Maintenance Window** (if needed): Notify users
4. **Merge** `staging` → `main` branch
5. **CI/CD** pipeline deploys to production
6. **Immediate Verification:**
   - [ ] Health endpoint responds 200
   - [ ] Error rate normal (< 1%)
   - [ ] Auth flows work
   - [ ] Payment test transaction succeeds
   - [ ] Email/SMS sends successfully
   - [ ] Mobile app loads correctly
   - [ ] Critical pages load < 3s
7. **Monitor:** Watch dashboards for 30 minutes
8. **Post-Deploy Communication:** Notify team of successful deployment

---

## Post-Deployment Monitoring (First 24 Hours)

### Automated Checks
- [ ] Error rate < 1%
- [ ] P95 response time < 2s
- [ ] No 5xx spikes
- [ ] Auth success rate > 95%
- [ ] Payment success rate normal (baseline comparison)
- [ ] No security alerts

### Manual Checks
- [ ] Sample user flows tested in production
- [ ] Mobile app verified on iOS and Android
- [ ] Support tickets monitored (no critical issues)
- [ ] Payment reconciliation (no duplicates/failures)

---

## Rollback Procedure

If critical issues detected:

1. **Assess Severity:**
   - Data loss? → Immediate rollback
   - Auth broken? → Immediate rollback
   - Payments failing? → Immediate rollback
   - UI glitch? → Monitor, may not need rollback

2. **Execute Rollback:**
   ```bash
   # Revert to previous stable version
   git revert <commit-hash>
   # OR redeploy previous tag
   git checkout <previous-tag>
   # Push to trigger deployment
   git push origin main --force-with-lease
   ```

3. **Verify Rollback:**
   - [ ] Health endpoint responds
   - [ ] Critical flows work
   - [ ] Error rate returns to normal

4. **Post-Incident:**
   - [ ] Document what went wrong
   - [ ] Fix identified issues
   - [ ] Re-test in staging
   - [ ] Plan next deployment

---

## Sign-Off

**Deployment Date:** _______________  
**Deployed By:** _______________  
**Approved By (Engineering):** _______________  
**Approved By (Product):** _______________  
**Approved By (Security):** _______________

---

## GO / NO-GO Decision

Based on the above checklist:

- [ ] ✅ **GO** - All critical items complete, ready for production
- [ ] ⏸️ **HOLD** - Minor items pending, deploy within 48 hours
- [ ] ❌ **NO-GO** - Critical blockers present, do not deploy

**Decision Rationale:**  
_[Document reasoning for GO/NO-GO decision]_

---

**Document Version:** 1.0  
**Last Updated:** 2025-10-23  
**Next Review:** Before each deployment
