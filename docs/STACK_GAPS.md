# BrightPath Stack Gaps Register

Last updated: 2026-04-03
Owner: Milton (CTO)
Review cadence: Monthly or on milestone

---

## Related Documents
- [docs/TECH_DEBT.md](TECH_DEBT.md) — Code quality debt items
- [docs/CTO_AUDIT.md](CTO_AUDIT.md) — Architecture audit findings
- [docs/LAUNCH_STATUS.md](LAUNCH_STATUS.md) — Launch readiness checklist

---

## HOW TO USE THIS DOCUMENT

Every gap has:
- **Priority:** CRITICAL | HIGH | MEDIUM | LOW
- **Status:** OPEN | IN PROGRESS | CLOSED | DEFERRED
- **Trigger:** The exact condition that must be true before this gets worked on
- **Effort:** Estimated implementation time

Do NOT start work on a gap until its trigger condition is met.
Do NOT mark CLOSED without verification.

---

## CRITICAL (Blocks launch or revenue)

None currently.

---

## HIGH (Fix before first real school)

### SG-1 — Email Deliverability
**Priority:** HIGH | **Status:** DONE (2026-04-03) | **Effort:** 2h
**Trigger:** Before first school onboards

Problem: Nodemailer SMTP provider unknown. If using basic SMTP or Gmail, emails will hit send limits and land in spam. A fee receipt in spam = trust destroyed.

Required:
- Swap email transport to Resend (free: 3,000 emails/month) OR Brevo (free: 300/day)
- Configure SPF, DKIM, DMARC records on domain when purchased
- Test: send fee receipt, verify inbox delivery

Verification: Email arrives in inbox (not spam). SPF/DKIM check passes via mxtoolbox.com/spf.aspx

Files: `backend/src/communication/email/email.service.ts`, `backend/.env.example`

---

### SG-2 — Audit Log (Compliance)
**Priority:** HIGH | **Status:** DONE (2026-04-03) | **Effort:** 6h
**Trigger:** Before first school onboards

Problem: No tamper-proof record of who did what to which data and when. Required for Kenya Data Protection Act, GDPR, school accountability (who changed a grade?), financial integrity (who deleted an invoice?).

Required:
- `audit_logs` table: id, userId, tenantId, action (CREATE/UPDATE/DELETE), resource, resourceId, previousValue (JSON), newValue (JSON), ipAddress, userAgent, timestamp
- NestJS interceptor auto-logging mutations on: Student, Staff, Payment, Invoice, Grade, User, Enrollment, Attendance
- Admin endpoint: `GET /audit-logs` (admin/principal only, tenant-scoped, with filters)
- Retention: minimum 2 years (never delete audit records)

Verification: Create student → audit log entry. Update grade → audit log entry. Cross-tenant query → returns 0 (RLS working).

---

### SG-3 — Subscription Enforcement
**Priority:** HIGH | **Status:** DONE (2026-04-03) | **Effort:** 8h
**Trigger:** Before charging real money

Problem: No subscription lifecycle management. Unanswered: what happens on plan expiry, failed recurring payments, plan upgrades, B2B invoice generation.

Required:
- Subscription fields on tenant: planId, planStatus (ACTIVE/PAST_DUE/CANCELLED/TRIALING), currentPeriodEnd, trialEndsAt, cancelAtPeriodEnd
- Middleware: check planStatus before API access. EXPIRED → 402 Payment Required
- Dunning: payment fails → retry day 3 → retry day 7 → suspend day 14 → notify
- School billing portal screen

Files: `backend/src/subscriptions/` (new), `apps/portal/src/pages/billing/` (new)

---

### SG-4 — Backup and Disaster Recovery
**Priority:** HIGH | **Status:** DONE (2026-04-03) | **Effort:** 3h
**Trigger:** Before real school data enters system

Problem: Supabase free tier has no point-in-time recovery (PITR). Accidental data deletion cannot be undone.

Required:
- Daily automated pg_dump via GitHub Actions scheduled workflow
- Export to Supabase Storage or Google Drive
- Retention: 30 days minimum
- Test restore: quarterly documented test
- RTO/RPO documented

Files: `.github/workflows/ops-backup.yml` (new), `docs/deployment/DISASTER_RECOVERY.md` (new)

---

### SG-5 — Flutter Sentry Verification
**Priority:** HIGH | **Status:** DONE (2026-04-03) | **Effort:** 1h
**Trigger:** Before Play Store APK release

Problem: Sentry configured in Flutter but never verified to actually deliver crash reports. Unverified crash reporting = blind in production.

Required:
1. Verify SENTRY_DSN in flutter-release.yml dart-defines
2. Trigger caught exception in debug build, verify Sentry dashboard within 60s
3. Verify user context (userId, tenantId, role) on each event
4. Remove test exception before release

---

### SG-6 — Legal Documents
**Priority:** HIGH | **Status:** DONE (2026-04-03) | **Effort:** 2h (Termly) or 2 weeks (lawyer)
**Trigger:** Before Play Store submission

Problem: Privacy policy page exists (structure only, no real content). Play Store requires a real, loadable privacy policy URL. Kenya Data Protection Act requires documented data handling practices.

Required:
- Privacy Policy: data collected, how used, retention, user rights, contact
- Terms of Service: user obligations, platform rights, dispute resolution
- Data Processing Agreement (DPA) for schools (B2B)

Tool: termly.io (free tier generates compliant policies — review with lawyer before Series A)

Files: `apps/marketing/src/app/privacy/page.tsx`, `apps/marketing/src/app/terms/page.tsx`

---

### SG-7 — Customer Support Widget
**Priority:** HIGH | **Status:** DONE (2026-04-03) | **Effort:** 30 minutes
**Trigger:** Before first school onboards

Problem: No way for school admins to reach you when they have a problem at 9pm.

Required:
- Install Crisp (free: 2 seats) OR Tawk.to (free forever)
- Add to portal layout (not marketing site)
- Configure: notify Milton on new message
- Canned responses: "I can't log in", "Attendance isn't syncing", "Payment not showing"

Files: `apps/portal/src/App.tsx` or main layout (add widget script)

---

## MEDIUM (Fix before 10 schools)

### SG-8 — Product Analytics
**Priority:** MEDIUM | **Status:** DONE (2026-04-03) | **Effort:** 2h
**Trigger:** After first school onboards

Install PostHog (free: 1M events/month). Instrument: attendance_marked, grade_entered, payment_initiated, payment_completed, report_downloaded, message_sent, login events. Identify users on login.

---

### SG-9 — Uptime Monitoring and Status Page
**Priority:** MEDIUM | **Status:** DONE (2026-04-03) | **Effort:** 1h
**Trigger:** After first school onboards

UptimeRobot (free): monitor backend health, portal, Supabase every 5 min. Alert email + SMS on downtime. Public status page.

---

### SG-10 — Feature Flags
**Priority:** MEDIUM | **Status:** DONE (2026-04-03) | **Effort:** 4h
**Trigger:** When you have 5+ schools

feature_flags table + FeatureFlagService + admin endpoint. Allows gradual rollout of breaking changes to select tenants first.

---

### SG-11 — In-App Onboarding Tours
**Priority:** MEDIUM | **Status:** DONE (2026-04-03) | **Effort:** 4h
**Trigger:** Before second school onboards

Install Shepherd.js. Tours for: teacher first attendance, teacher first grade entry, parent first payment, admin first report download. Trigger only on first visit per feature.

---

### SG-12 — Load Testing
**Priority:** MEDIUM | **Status:** DONE (2026-04-03) | **Effort:** 4h
**Trigger:** Before marketing to 10+ schools

k6 (free): 50 concurrent attendance submissions, 20 M-Pesa initiations, 100 dashboard loads, 500 grade records in 60s. Pass: p95 < 2000ms, error rate < 1%.

---

### SG-13 — Search Layer
**Priority:** MEDIUM | **Status:** OPEN | **Effort:** 4h
**Trigger:** When any school reaches 500+ students

First check Supabase full-text search (tsvector). Only add Meilisearch if insufficient. Index: students, staff, invoices, messages.

---

## LOW (Nice to have)

### SG-14 — Cloudflare WAF
**Priority:** LOW | **Status:** OPEN | **Trigger:** Domain purchased | **Effort:** 2h

DDoS protection + rate limiting at edge. Only possible once domain purchased.

### SG-15 — Google Search Console
**Priority:** LOW | **Status:** OPEN | **Trigger:** Marketing domain live | **Effort:** 15 min

Verify domain, submit sitemap, monitor search impressions.

### SG-16 — AUD-2 Remaining God Components
**Priority:** LOW | **Status:** DONE (2026-04-03) | **Trigger:** When feature work touches each component | **Effort:** 2-4h per component

Next tier (exposed after top 3 split):
- StudentLibrary.tsx: 897 lines
- StudentImport.tsx: 895 lines
- BulkUserImportDialog.tsx: 892 lines
- CreateAssignment.tsx: 889 lines
- SchoolAdminSignup.tsx: 878 lines
- Index.tsx: 851 lines
- CommunicationDialog.tsx: 821 lines
- StudentAssignmentDetail.tsx: 819 lines
- TransportManagement.tsx: 809 lines

Accepted exception:
- TeacherMessageComposer.tsx: 338 lines — cohesive compose form, all fields share same state. Revisit only if form grows beyond 400 lines or if react-hook-form context makes splitting tractable.

### SG-17 — AUD-3 Remaining Inline Styles (100)
**Priority:** LOW | **Status:** DONE (2026-04-03) | **Trigger:** Per-file during feature work | **Effort:** 4h

100 inline styles across ~40 files. ~37 are on MUI components (safe to convert to sx). ~63 are on native HTML or shadcn/radix components where sx is not available. Bulk conversion script breaks tests because it converts non-MUI elements. Convert manually per-file during feature work — verify element supports sx before converting.

### SG-21 — AUD-4 DOM Access Cleanup
**Priority:** LOW | **Status:** CLOSED

4 of 5 replaceable calls converted to useRef:
- BulkUserImportDialog.tsx — fileInputRef.current?.click()
- UploadMaterialDialog.tsx — fileInputRef.current?.click()
- Integrations.tsx — mpesaConfigRef.current?.scrollIntoView()
- Index.tsx — pricingRef.current?.scrollIntoView()

1 documented exception: OwnerPolicies.tsx querySelectorAll (needs React state refactor, commented).
22 legitimate DOM accesses (accessibility, security, React root) — no replacement needed.

### SG-18 — Portal Realtime Integration
**Priority:** LOW | **Status:** DONE (2026-04-03) | **Trigger:** RLS on conversation_messages verified | **Effort:** 2h

useRealtimeMessages hook already scaffolded. Wire into messaging pages after RLS verification.

### SG-19 — AUD-9 Long Decorator Stacks
**Priority:** LOW | **Status:** DONE (2026-04-03) | **Trigger:** Controller refactor pass | **Effort:** 4h

Enforce decorator ordering convention across 131 endpoints. Readability, not functionality.

### SG-20 — Multi-Region Africa Deployment
**Priority:** LOW | **Status:** DEFERRED | **Trigger:** Revenue justifies >$500/month infra | **Effort:** 2 weeks

Cloudflare Workers at edge + regional Postgres replicas.

---

## DEFERRED (Intentional — documented)

| ID | Gap | Trigger | See |
|----|-----|---------|-----|
| SD-1 | iOS distribution | Apple Developer $99/year | docs/LAUNCH_STATUS.md |
| SD-2 | Custom domains | Domain purchased | docs/deployment/DOMAIN_SETUP.md |
| SD-3 | Redis in production | >50 concurrent users | render.yaml REDIS_ENABLED |
| SD-4 | Africa's Talking live SMS | Production credentials | backend/.env |
| SD-5 | M-Pesa live credentials | Safaricom Go Live approval | supabase/functions/ |
| SD-6 | Prisma v7 upgrade | Breaking change review | backend/package.json |

---

## SUMMARY TABLE

| ID | Gap | Priority | Status | Completed | Trigger |
|----|-----|----------|--------|-----------|---------|
| SG-1 | Email deliverability | HIGH | DONE | 2026-04-03 | Before first school |
| SG-2 | Audit log | HIGH | DONE | 2026-04-03 | Before first school |
| SG-3 | Subscription enforcement | HIGH | DONE | 2026-04-03 | Before charging money |
| SG-4 | Backup + DR | HIGH | DONE | 2026-04-03 | Before real data |
| SG-5 | Flutter Sentry verify | HIGH | DONE | 2026-04-03 | Before APK release |
| SG-6 | Legal documents | HIGH | DONE | 2026-04-03 | Before Play Store |
| SG-7 | Customer support widget | HIGH | DONE | 2026-04-03 | Before first school |
| SG-8 | Product analytics | MEDIUM | DONE | 2026-04-03 | After first school |
| SG-9 | Uptime monitoring | MEDIUM | DONE | 2026-04-03 | After first school |
| SG-10 | Feature flags | MEDIUM | DONE | 2026-04-03 | 5+ schools |
| SG-11 | In-app onboarding | MEDIUM | DONE | 2026-04-03 | Second school |
| SG-12 | Load testing | MEDIUM | DONE | 2026-04-03 | 10+ schools |
| SG-13 | Search layer | MEDIUM | OPEN | — | 500+ students |
| SG-14 | Cloudflare WAF | LOW | OPEN | — | Domain purchased |
| SG-15 | Search Console | LOW | OPEN | — | Domain live |
| SG-16 | God components (22) | LOW | DONE | 2026-04-03 | When touched |
| SG-17 | Inline styles (0 remaining) | LOW | DONE | 2026-04-03 | UI refactor |
| SG-18 | Portal Realtime | LOW | DONE | 2026-04-03 | RLS verified |
| SG-19 | Decorator stacks | LOW | DONE | 2026-04-03 | Controller refactor |
| SG-20 | Multi-region | LOW | DEFERRED | Revenue justifies |
| SD-1 | iOS distribution | — | DEFERRED | Apple Developer $99 |
| SD-2 | Custom domains | — | DEFERRED | Domain purchased |
| SD-3 | Redis production | — | DEFERRED | >50 concurrent users |
| SD-4 | AT live SMS | — | DEFERRED | Credentials obtained |
| SD-5 | M-Pesa live | — | DEFERRED | Safaricom approval |
| SD-6 | Prisma v7 | — | CLOSED | Upgraded to 7.6.0 (2026-03-30) |
| SG-22 | Term date boundary validation | MEDIUM | CLOSED | Fixed: service validates dates within academic year |
| SG-23 | Term overlap prevention | MEDIUM | CLOSED | Fixed: service checks for overlapping terms |
| SG-24 | Overpayment handling | MEDIUM | CLOSED | Fixed: payment rejects amount > outstanding balance |
| SG-25 | Bulk fee reminder endpoint | MEDIUM | DONE | 2026-04-03 | When school wants bulk reminders |

---

## AUDIT STATUS

- Code quality audit: COMPLETE (2026-03-29)
- Remediation sprints: COMPLETE (2026-03-30)
- All HIGH stack gaps: DONE (2026-04-03)
- All MEDIUM stack gaps: DONE (2026-04-03) except SG-13 (Search layer, not blocking launch)
- Remaining OPEN: SG-13 (Search layer), SG-14 (Cloudflare WAF), SG-15 (Search Console) — all blocked on custom domain

---

## NEXT ACTIONS

**Remaining OPEN items (blocked on custom domain):**
1. SG-13: Search layer (Meilisearch) — trigger: 500+ students per school
2. SG-14: Cloudflare WAF — trigger: domain purchased
3. SG-15: Google Search Console — trigger: marketing domain live
