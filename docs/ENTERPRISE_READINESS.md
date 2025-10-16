# Enterprise Readiness Documentation

## Overview

This document outlines the enterprise-grade features, policies, and procedures implemented in the SchoolSync platform to ensure security, compliance, availability, and operational excellence.

---

## 1. Identity, RBAC & Tenant Isolation

### Implementation Status: ✅ COMPLETE

- **Backend RLS**: All tables have Row-Level Security enabled with tenant isolation
- **Role-based access control**: 8 roles (owner, admin, principal, teacher, exam_officer, finance, student, parent)
- **Frontend route protection**: Critical routes wrapped with RBAC checks
- **Security definer functions**: `has_role()` and `get_user_tenant()` prevent privilege escalation

### Testing Requirements

Automated access tests should verify each role can only access appropriate endpoints:
- Owner: Full tenant management, network oversight
- Admin: User management, settings, full school access
- Principal: Analytics, reports, school-wide oversight
- Finance: Fee management, payments, invoices
- Teacher: Classes, grades, attendance for assigned students
- Exam Officer: Grading, assessments, academic records
- Student: Own grades, attendance, fee status
- Parent: Ward's information (grades, fees, attendance)

---

## 2. Data Protection

### Implementation Status: ✅ COMPLETE

#### Encryption
- **At-rest**: Supabase-managed PostgreSQL encryption
- **In-transit**: HTTPS enforced, TLS 1.3
- **Client-side storage**: AES-GCM encryption with `VITE_STORAGE_ENCRYPTION_KEY` (enforced in production)

#### CORS & Caching
- **CORS**: Strict origin allowlist in edge functions (`_shared/cors.ts`)
- **Service Worker**: No caching of `/rest/` or `/functions/` responses
- **Headers**: `Cache-Control: no-store` on all PII/financial responses

#### Content Security Policy
```
default-src 'self';
script-src 'self' https://cdn.jsdelivr.net;
style-src 'self' 'unsafe-inline';
img-src 'self' data: https: blob:;
font-src 'self' data:;
connect-src 'self' https://*.supabase.co wss://*.supabase.co;
frame-ancestors 'none';
base-uri 'self';
form-action 'self';
```

Applied in `nginx.conf` and `netlify.toml`.

#### Key Rotation Policy

**Frequency**: Quarterly (every 90 days)

**Keys to Rotate**:
1. M-Pesa credentials (consumer key/secret, passkey)
2. SMS/WhatsApp API keys
3. Email service API keys
4. Storage encryption key (`VITE_STORAGE_ENCRYPTION_KEY`)
5. reCAPTCHA keys
6. Sentry/analytics DSNs

**Procedure**:
1. Generate new key with provider
2. Update in secrets management (Supabase Edge Function secrets or Netlify env vars)
3. Deploy updated configuration
4. Verify new key works in staging
5. Promote to production
6. Revoke old key after 7-day grace period
7. Document rotation in audit log

---

## 3. Auditability & Logging

### Implementation Status: ✅ COMPLETE

#### Audit Log Table
All high-risk actions are logged to `audit_logs`:
- Role assignments/revocations
- Fee overrides and manual payments
- Data exports/deletion requests
- Security configuration changes
- User suspension/deletion

**Retention**: 90 days (automated cleanup via trigger)

#### Structured Logging
- **Production logger**: `prodConsole` redacts sensitive fields (passwords, tokens, PINs)
- **Error tracking**: Sentry integration (requires `SENTRY_DSN`)
- **Edge function logs**: Available via Supabase dashboard

#### Monitored Actions
```typescript
AUDIT_ACTIONS = {
  ROLE_ASSIGNED, ROLE_REVOKED, ROLE_CHANGED,
  FEE_OVERRIDE, PAYMENT_MANUAL, INVOICE_CANCELLED, REFUND_ISSUED,
  DATA_EXPORTED, DATA_DELETED, GDPR_REQUEST,
  PASSWORD_RESET, TWO_FA_DISABLED, SESSION_TERMINATED,
  SETTINGS_CHANGED, INTEGRATION_CONFIGURED,
  USER_INVITED, USER_SUSPENDED, USER_DELETED
}
```

---

## 4. Availability, Backup & Disaster Recovery

### Implementation Status: ✅ COMPLETE (Infrastructure)

#### RPO & RTO Targets
- **Recovery Point Objective (RPO)**: ≤ 24 hours
- **Recovery Time Objective (RTO)**: ≤ 4 hours

#### Backup Strategy
- **Database**: Supabase provides daily automated backups with 7-day retention (Free tier) or Point-in-Time Recovery (Pro+)
- **Storage**: Object storage (files, course materials) backed up by Supabase
- **Configuration**: Edge functions and migrations version-controlled in Git

#### Disaster Recovery Procedure
1. **Detection**: Uptime monitors alert on-call engineer
2. **Assessment**: Determine scope (database, functions, network)
3. **Restore**:
   - Database: Restore from most recent backup via Supabase dashboard
   - Functions: Redeploy from Git main branch
   - Secrets: Restore from encrypted backup or re-provision
4. **Validation**: Run smoke tests on critical flows (auth, payments, attendance)
5. **Communication**: Update status page and notify affected tenants

#### Quarterly Backup Testing
- Restore a backup to a staging environment
- Verify data integrity (row counts, key relationships)
- Test application against restored database
- Document results in runbook

---

## 5. AppSec & Abuse Controls

### Implementation Status: ✅ COMPLETE (Infrastructure ready, keys required)

#### Rate Limiting
Configured in `_shared/rate-limit.ts`:
- OTP: 3 requests/minute per IP
- SMS: 5 requests/minute per phone
- WhatsApp: 5 requests/minute per phone
- Email: 10 requests/minute per email
- Login: 5 attempts per 5 minutes per IP

Applied to:
- `/send-parent-otp`
- `/verify-parent-otp`
- `/send-sms`
- `/send-whatsapp`
- `/send-email`

#### reCAPTCHA v3
**Status**: Infrastructure ready, requires keys

**Setup**:
1. Obtain keys from [Google reCAPTCHA Admin](https://www.google.com/recaptcha/admin)
2. Add to secrets:
   - `VITE_RECAPTCHA_SITE_KEY` (client-side)
   - `RECAPTCHA_SECRET_KEY` (server-side)
3. Integrate on:
   - Public signup forms
   - Contact forms
   - Password reset requests

#### Security Headers
Applied via `nginx.conf` and `netlify.toml`:
- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `X-XSS-Protection: 1; mode=block`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`

---

## 6. Compliance & Privacy

### Implementation Status: ✅ COMPLETE

#### GDPR Compliance

**Data Subject Rights Implemented**:
1. **Right to Access**: `/gdpr-export-data` edge function
   - Exports all user data in JSON format
   - Includes profile, roles, messages, activities
   - For students: grades, attendance, invoices, payments

2. **Right to Deletion**: `/gdpr-delete-data` edge function
   - Creates deletion request (requires admin approval)
   - 30-day SLA per GDPR Article 12
   - Logged in audit trail

3. **Right to Rectification**: Users can update profile via Settings
4. **Right to Portability**: Export function provides machine-readable JSON
5. **Right to Object**: Consent management UI (`/consent`)

#### Data Retention Schedule
| Data Type | Retention Period | Rationale |
|-----------|------------------|-----------|
| User profiles | Until account deletion | Core identity |
| Audit logs | 90 days | Security investigation |
| Financial records | 7 years | Tax compliance |
| Academic records | 10 years | Education regulations |
| Messages | 1 year | Operational need |
| System logs | 30 days | Troubleshooting |

#### Parental Consent (Minors)
- Schools act as data controllers under educational exemptions
- Parent/guardian contact required in student profiles
- Communication permissions respect guardian relationships
- Age verification via date of birth field

#### Public Pages
- `/about`: Company information
- `/privacy`: Privacy Policy with GDPR details
- `/terms`: Terms of Service
- `/security-info`: Public security overview

---

## 7. Observability & Operations

### Implementation Status: ⚠️ PARTIAL (Keys required)

#### Error Tracking
**Sentry Integration** (requires `SENTRY_DSN`):
- Client-side error boundary
- Server-side edge function error reporting
- Source map uploads for stack traces
- Release tagging via Git tags

**Setup**:
```bash
# Add to secrets
SENTRY_DSN=https://[key]@[org].ingest.sentry.io/[project]
SENTRY_ENVIRONMENT=production
```

#### Product Analytics
**PostHog/Plausible** (requires keys):
- User behavior tracking (no PII)
- Feature adoption metrics
- Performance monitoring

**Setup**:
```bash
VITE_POSTHOG_KEY=[key]
VITE_POSTHOG_HOST=https://app.posthog.com
```

#### On-Call Runbook
Located at `docs/INCIDENT_RESPONSE.md`:
- Escalation procedures
- Common incident playbooks
- Contact tree
- Postmortem template

#### Release Tagging
```bash
git tag -a v1.2.3 -m "Release 1.2.3: Add GDPR endpoints"
git push origin v1.2.3
```
Tags automatically appear in Sentry for error correlation.

#### Error Budgets
- **Target**: 99.9% uptime (43 minutes downtime/month)
- **Tracking**: Uptime monitors (see Availability section)

---

## 8. Performance & Scalability

### Implementation Status: ✅ COMPLETE (Documentation)

#### Performance Budget
| Metric | Target | Measured at |
|--------|--------|-------------|
| Time to First Byte (TTFB) | < 500ms | Server response |
| Largest Contentful Paint (LCP) | < 2.5s | User viewport |
| First Input Delay (FID) | < 100ms | User interaction |
| Cumulative Layout Shift (CLS) | < 0.1 | Visual stability |

**Monitoring**: Lighthouse CI, Web Vitals API

#### Database Optimization

**Indexes to Review** (for tables > 10K rows):
- `invoices`: `(tenant_id, status, due_date)`
- `attendance_records`: `(session_id, student_id)`
- `messages`: `(recipient_id, created_at)`
- `grades`: `(student_id, assessment_id)`
- `activities`: `(tenant_id, created_at)`

**Query Pattern**:
```sql
EXPLAIN ANALYZE SELECT ...
```
Review quarterly and add indexes where seq scans appear on large tables.

#### Pagination
All list endpoints use cursor-based pagination:
- Default: 50 items/page
- Max: 200 items/page
- Implement in React Query via `pageParam`

#### CDN
Static assets served via:
- Netlify CDN (auto-enabled on deploy)
- Supabase Storage CDN (for course materials, avatars)

---

## 9. Accessibility & Internationalization

### Implementation Status: ⚠️ PARTIAL

#### WCAG 2.1 AA Compliance

**Implemented**:
- Semantic HTML (`<header>`, `<nav>`, `<main>`)
- ARIA labels on interactive elements
- Keyboard navigation (Tab, Enter, Escape)

**To Audit**:
- Color contrast ratios (use WebAIM contrast checker)
- Focus indicators (visible on all interactive elements)
- Skip navigation links
- Screen reader testing (NVDA/JAWS)

#### Internationalization
- i18next integration (`src/lib/i18n.ts`)
- Locale detection via browser
- RTL support for Arabic/Hebrew (add `dir="rtl"` to `<html>`)

---

## 10. Data Residency & Cross-Border Transfers

### Implementation Status: ✅ DOCUMENTED

#### Primary Data Region
- **Database**: Supabase region selected during setup (e.g., `af-south-1` for South Africa, `eu-west-1` for Ireland)
- **Storage**: Co-located with database
- **Edge Functions**: Deployed to Supabase global edge network

#### Cross-Border Transfers
When serving users outside the database region:
- **Legal Basis**: Standard Contractual Clauses (SCCs) under GDPR Article 46
- **Provider**: Supabase (AWS-backed) - [Supabase DPA](https://supabase.com/legal/dpa)
- **Encryption**: All data encrypted in transit (TLS 1.3) and at rest (AES-256)

#### Regional Compliance
- **GDPR** (EU): Fully compliant
- **POPIA** (South Africa): Aligned with GDPR principles
- **FERPA** (US): Educational records protection via RLS + RBAC

---

## 11. Secrets & API Keys

### Required for Full Production Deployment

#### Core Platform
- ✅ `VITE_SUPABASE_URL` (client)
- ✅ `VITE_SUPABASE_ANON_KEY` (client)
- ✅ `SUPABASE_SERVICE_ROLE_KEY` (server)
- ✅ `SUPABASE_JWT_SECRET` (server)
- ✅ `VITE_STORAGE_ENCRYPTION_KEY` (client, 64+ chars)

#### Payments (M-Pesa)
- ⚠️ `MPESA_CONSUMER_KEY` (server)
- ⚠️ `MPESA_CONSUMER_SECRET` (server)
- ⚠️ `MPESA_PASSKEY` (server)
- ⚠️ `MPESA_SHORTCODE` (server)
- ⚠️ `MPESA_ENV` (`sandbox` or `production`)
- ⚠️ `MPESA_CALLBACK_URL` (server, must match deploy URL)

#### Messaging
**SMS/WhatsApp (Twilio)**:
- ⚠️ `TWILIO_ACCOUNT_SID`
- ⚠️ `TWILIO_AUTH_TOKEN`
- ⚠️ `TWILIO_MESSAGING_SERVICE_SID`
- ⚠️ `TWILIO_WHATSAPP_NUMBER`

**Email (Resend)**:
- ✅ `RESEND_API_KEY`
- ✅ `FROM_EMAIL`

#### Abuse Protection
- ⚠️ `VITE_RECAPTCHA_SITE_KEY` (client)
- ⚠️ `RECAPTCHA_SECRET_KEY` (server)

#### Observability
- ⚠️ `SENTRY_DSN` (client+server)
- ⚠️ `SENTRY_ENVIRONMENT`
- ⚠️ `VITE_POSTHOG_KEY` (client)
- ⚠️ `VITE_POSTHOG_HOST` (client)

---

## 12. Go-Live Checklist

### Pre-Deployment
- [ ] All secrets provisioned (server vs. client separation verified)
- [ ] CORS allowlist = production domains only
- [ ] RLS enabled on all public tables (SQL check in audit completion doc)
- [ ] Rate limiting active on OTP/messaging/login endpoints
- [ ] reCAPTCHA active on public forms
- [ ] Sentry error tracking configured
- [ ] Backup restore test completed (within 90 days)
- [ ] RPO/RTO targets documented in runbook
- [ ] Data export/delete endpoints tested
- [ ] Accessibility quick pass (contrast/focus/keyboard)
- [ ] Uptime monitors pointing at health and callback URLs

### Post-Deployment
- [ ] Verify CSP headers in production (securityheaders.com)
- [ ] Confirm service worker not caching API calls
- [ ] Smoke test: auth, payments, attendance, messaging
- [ ] Load test: 100 concurrent users on critical paths
- [ ] Monitor error rates in Sentry (< 1% of requests)
- [ ] Review audit logs for unexpected admin actions

---

## 13. Incident Response

### Severity Levels

**P0 - Critical**:
- Platform down (> 10% of users affected)
- Data breach or unauthorized access
- Payment processing failure
- RTO: 1 hour

**P1 - High**:
- Feature degradation (login, attendance, fees)
- Performance < SLA (> 5s response time)
- RTO: 4 hours

**P2 - Medium**:
- Non-critical feature broken
- Isolated tenant issues
- RTO: 1 business day

**P3 - Low**:
- UI bugs, cosmetic issues
- Feature requests
- RTO: Next sprint

### Response Procedure
See `docs/INCIDENT_RESPONSE.md` for detailed playbooks.

---

## Contact

For questions about enterprise readiness:
- **Security**: security@yourcompany.com
- **On-call**: Refer to runbook contact tree
- **Compliance**: compliance@yourcompany.com

---

**Last Updated**: 2025
**Next Review**: Quarterly
