# BrightPath Stack Gaps Register

Last updated: 2026-06-10 (full register walk: all 31 items SG-1…SG-25 + SD-1…SD-6 re-measured —
per-item evidence in `docs/audit/findings/observability-gaps.md`, measured inventory in
`docs/audit/GROUND_TRUTH.md`; statuses below changed ONLY with cited evidence)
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

The 2026-06-10 audit walk uses four measured statuses (mapped onto the above):
- **CLOSED-since** — verified done with evidence (= CLOSED)
- **PARTIALLY-DONE** — material work shipped, named remainder open (= IN PROGRESS)
- **STILL-OPEN** — the documented claim did not survive measurement (= OPEN)
- **EXTERNAL-OWNER-STEP** — blocked on an owner action outside the repo (= DEFERRED)

Do NOT start work on a gap until its trigger condition is met.
Do NOT mark CLOSED without verification.

---

## CRITICAL (Blocks launch or revenue)

- **SG-4 — Backup + DR** re-measured CRITICAL on 2026-06-10: every "successful" daily backup
  since the workflow was created is a 20-byte empty gzip — the platform currently has zero
  usable backups. Workflow hardening is code-fixed (commit `6189ba5b`: pipefail, min-size gate,
  fail-loud), but the owner must add `DATABASE_URL` as a GitHub Actions secret and one verified
  multi-MB artifact must exist before this leaves CRITICAL.
  MEASURED 2026-06-10, evidence: docs/audit/findings/observability-gaps.md §SG-4 + §OBS-1.

---

## HIGH (Fix before first real school)

### SG-1 — Email Deliverability
**Priority:** HIGH | **Status:** PARTIALLY-DONE | **Effort:** 2h
**Trigger:** Before first school onboards

> MEASURED 2026-06-10, evidence: docs/audit/findings/observability-gaps.md §SG-1 —
> Resend wired (`email-sender.service.ts`) and `RESEND_API_KEY`/`FROM_EMAIL` present in Vercel
> prod env. Remaining: SPF/DKIM/DMARC (blocked on domain purchase, SD-2) and the recorded
> inbox-delivery test; default from-address `noreply@brightpath.app` is on an unowned domain.

Problem: Nodemailer SMTP provider unknown. If using basic SMTP or Gmail, emails will hit send limits and land in spam. A fee receipt in spam = trust destroyed.

Required:
- Swap email transport to Resend (free: 3,000 emails/month) OR Brevo (free: 300/day)
- Configure SPF, DKIM, DMARC records on domain when purchased
- Test: send fee receipt, verify inbox delivery

Verification: Email arrives in inbox (not spam). SPF/DKIM check passes via mxtoolbox.com/spf.aspx

Files: `backend/src/communication/email/email.service.ts`, `backend/.env.example`

---

### SG-2 — Audit Log (Compliance)
**Priority:** HIGH | **Status:** PARTIALLY-DONE | **Effort:** 6h
**Trigger:** Before first school onboards

> MEASURED 2026-06-10, evidence: docs/audit/findings/observability-gaps.md §SG-2 —
> `audit_logs` append-only (no delete path), 25 call sites / 15 resource types, tenant-scoped
> `GET /security/audit-logs`. Remaining: **Invoice** and **User** mutations are not audit-logged
> (both in this item's required list); design uses explicit service calls, not the specified
> interceptor (accepted variance — new endpoints are not auto-covered).

Problem: No tamper-proof record of who did what to which data and when. Required for Kenya Data Protection Act, GDPR, school accountability (who changed a grade?), financial integrity (who deleted an invoice?).

Required:
- `audit_logs` table: id, userId, tenantId, action (CREATE/UPDATE/DELETE), resource, resourceId, previousValue (JSON), newValue (JSON), ipAddress, userAgent, timestamp
- NestJS interceptor auto-logging mutations on: Student, Staff, Payment, Invoice, Grade, User, Enrollment, Attendance
- Admin endpoint: `GET /audit-logs` (admin/principal only, tenant-scoped, with filters)
- Retention: minimum 2 years (never delete audit records)

Verification: Create student → audit log entry. Update grade → audit log entry. Cross-tenant query → returns 0 (RLS working).

---

### SG-3 — Subscription Enforcement
**Priority:** HIGH | **Status:** CLOSED-since | **Effort:** 8h
**Trigger:** Before charging real money

> MEASURED 2026-06-10, evidence: docs/audit/findings/observability-gaps.md §SG-3 —
> SubscriptionGuard returns 402 for expired/cancelled/suspended; dunning 3/7/14-day lifecycle
> with hourly Vercel cron; portal billing screens exist; 402 verified firing on demo tenant.

Problem: No subscription lifecycle management. Unanswered: what happens on plan expiry, failed recurring payments, plan upgrades, B2B invoice generation.

Required:
- Subscription fields on tenant: planId, planStatus (ACTIVE/PAST_DUE/CANCELLED/TRIALING), currentPeriodEnd, trialEndsAt, cancelAtPeriodEnd
- Middleware: check planStatus before API access. EXPIRED → 402 Payment Required
- Dunning: payment fails → retry day 3 → retry day 7 → suspend day 14 → notify
- School billing portal screen

Files: `backend/src/subscriptions/` (new), `apps/portal/src/pages/billing/` (new)

---

### SG-4 — Backup and Disaster Recovery
**Priority:** CRITICAL | **Status:** STILL-OPEN | **Effort:** 3h
**Trigger:** Before real school data enters system

> MEASURED 2026-06-10, evidence: docs/audit/findings/observability-gaps.md §SG-4 + §OBS-1 —
> the prior DONE claim was false: `DATABASE_URL` was never a GitHub Actions secret, `pg_dump`
> failed on every scheduled run, and `| gzip` without pipefail masked it — every stored backup
> is a 20-byte empty gzip (run 27250555810: "Backup size: 20 bytes", still reported success).
> Workflow now fails loudly (commit `6189ba5b` per docs/audit/findings/code-quality.md closure
> log). Remaining: OWNER adds the `DATABASE_URL` repo secret; verify one multi-MB artifact;
> run + record a restore test; add RTO/RPO to docs/deployment/DISASTER_RECOVERY.md.

Problem: Supabase free tier has no point-in-time recovery (PITR). Accidental data deletion cannot be undone.

Required:
- Daily automated pg_dump via GitHub Actions scheduled workflow
- Export to Supabase Storage or Google Drive
- Retention: 30 days minimum
- Test restore: quarterly documented test
- RTO/RPO documented

Files: `.github/workflows/backup-database.yml` (hardened: `set -euo pipefail` at L41, `MIN_BYTES=102400` empty-backup floor at L63 — commit `6189ba5b`), `docs/deployment/DISASTER_RECOVERY.md`

---

### SG-5 — Flutter Sentry Verification
**Priority:** HIGH | **Status:** STILL-OPEN | **Effort:** 1h
**Trigger:** Before Play Store APK release

> MEASURED 2026-06-10, evidence: docs/audit/findings/observability-gaps.md §SG-5 + §OBS-3 —
> code is complete, but `SENTRY_DSN` is not a GitHub Actions secret, so every CI-built release
> APK ships with crash reporting OFF (empty DSN → init skipped). User context lacks `role`
> (flutter.md FLT-9). The 60-second dashboard delivery test this item names never happened.
> Remaining: OWNER adds the `SENTRY_DSN` Actions secret (DSN already exists in Vercel backend
> env); add role to `SentryService.setUser`; run the delivery test.

Problem: Sentry configured in Flutter but never verified to actually deliver crash reports. Unverified crash reporting = blind in production.

Required:
1. Verify SENTRY_DSN in flutter-release.yml dart-defines
2. Trigger caught exception in debug build, verify Sentry dashboard within 60s
3. Verify user context (userId, tenantId, role) on each event
4. Remove test exception before release

---

### SG-6 — Legal Documents
**Priority:** HIGH | **Status:** CLOSED-since | **Effort:** 2h (Termly) or 2 weeks (lawyer)
**Trigger:** Before Play Store submission

> MEASURED 2026-06-10, evidence: docs/audit/findings/observability-gaps.md §SG-6 —
> privacy (303 ln) + terms (288 ln) are real content (Kenya DPA 2019, POPIA, children's data),
> live 200s on marketing; DPA exists (`docs/legal/DATA_PROCESSING_ADDENDUM.md`). Lawyer review
> remains deferred to Series A per this item's own note.

Problem: Privacy policy page exists (structure only, no real content). Play Store requires a real, loadable privacy policy URL. Kenya Data Protection Act requires documented data handling practices.

Required:
- Privacy Policy: data collected, how used, retention, user rights, contact
- Terms of Service: user obligations, platform rights, dispute resolution
- Data Processing Agreement (DPA) for schools (B2B)

Tool: termly.io (free tier generates compliant policies — review with lawyer before Series A)

Files: `apps/marketing/src/app/privacy/page.tsx`, `apps/marketing/src/app/terms/page.tsx`

---

### SG-7 — Customer Support Widget
**Priority:** HIGH | **Status:** STILL-OPEN | **Effort:** 30 minutes
**Trigger:** Before first school onboards

> MEASURED 2026-06-10, evidence: docs/audit/findings/observability-gaps.md §SG-7 —
> the prior DONE claim is false: zero hits for crisp/tawk/intercom/chatwoot or any
> SupportWidget/ReportIssue component anywhere in the portal. No support channel exists.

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
**Priority:** MEDIUM | **Status:** PARTIALLY-DONE | **Effort:** 2h
**Trigger:** After first school onboards

Install PostHog (free: 1M events/month). Instrument: attendance_marked, grade_entered, payment_initiated, payment_completed, report_downloaded, message_sent, login events. Identify users on login.

> MEASURED 2026-06-10, evidence: docs/audit/findings/observability-gaps.md §SG-8 + §OBS-3 —
> portal code is fully instrumented (10 events, identify + tenant group on login), but
> `VITE_POSTHOG_KEY` is absent from the portal's Vercel prod env and the PostHog project
> reports `ingested_event: false` — **zero production events have ever arrived**. Remaining:
> OWNER sets `VITE_POSTHOG_KEY` + redeploy; add `payment_completed`/`message_sent` events and
> reconcile event names with this list.

---

### SG-9 — Uptime Monitoring and Status Page
**Priority:** MEDIUM | **Status:** PARTIALLY-DONE | **Effort:** 1h
**Trigger:** After first school onboards

UptimeRobot (free): monitor backend health, portal, Supabase every 5 min. Alert email + SMS on downtime. Public status page.

> MEASURED 2026-06-10, evidence: docs/audit/findings/observability-gaps.md §SG-9 —
> health endpoints live (liveness/readiness split, `/api/v1/health` → 200), UptimeRobot setup
> guide + `scripts/setup-monitoring.sh` exist, but **no evidence any monitor or status page was
> ever created** (no recorded status-page URL). Remaining: OWNER creates the account, runs the
> script, publishes the status page, and records its URL here as the closing evidence.

---

### SG-10 — Feature Flags
**Priority:** MEDIUM | **Status:** CLOSED-since | **Effort:** 4h
**Trigger:** When you have 5+ schools

feature_flags table + FeatureFlagService + admin endpoint. Allows gradual rollout of breaking changes to select tenants first.

> MEASURED 2026-06-10, evidence: docs/audit/findings/observability-gaps.md §SG-10 —
> migration + full module (service, guard, decorator, controller) with per-tenant override
> endpoints gated to PLATFORM_ADMIN/ADMIN/OWNER. Nothing remains.

---

### SG-11 — In-App Onboarding Tours
**Priority:** MEDIUM | **Status:** PARTIALLY-DONE | **Effort:** 4h
**Trigger:** Before second school onboards

Install Shepherd.js. Tours for: teacher first attendance, teacher first grade entry, parent first payment, admin first report download. Trigger only on first visit per feature.

> MEASURED 2026-06-10, evidence: docs/audit/findings/observability-gaps.md §SG-11 —
> custom tour framework (TourProvider/Overlay/Step — functionally equivalent to Shepherd.js)
> with 3 shipped tours (attendance, dashboard, grades). Remaining: the admin
> first-report-download tour. The parent-payment tour is descoped to the native app (parent fee
> payment is a native surface per CLAUDE.md route ownership).

---

### SG-12 — Load Testing
**Priority:** MEDIUM | **Status:** PARTIALLY-DONE | **Effort:** 4h
**Trigger:** Before marketing to 10+ schools

k6 (free): 50 concurrent attendance submissions, 20 M-Pesa initiations, 100 dashboard loads, 500 grade records in 60s. Pass: p95 < 2000ms, error rate < 1%.

> MEASURED 2026-06-10, evidence: docs/audit/findings/observability-gaps.md §SG-12 —
> 6 k6 scenarios exist with thresholds, but `k6/results/` is empty (no run ever recorded), no
> M-Pesa scenario exists, and the full-load p95 budget (3000ms) exceeds this item's 2000ms.
> Trigger not yet met, so non-blocking. Remaining: one recorded staging run, M-Pesa scenario,
> budget alignment.

---

### SG-13 — Search Layer
**Priority:** MEDIUM | **Status:** PARTIALLY-DONE | **Effort:** 4h
**Trigger:** When any school reaches 500+ students

First check Supabase full-text search (tsvector). Only add Meilisearch if insufficient. Index: students, staff, invoices, messages.

> MEASURED 2026-06-10, evidence: docs/audit/findings/observability-gaps.md §SG-13 —
> register was stale in the opposite direction: a full Meilisearch module shipped after
> 2026-04-03 (`backend/src/search/` controller + indexing service, dep `meilisearch ^0.56.0`).
> But no `MEILISEARCH_*` env exists in Vercel prod (host defaults to localhost) → endpoints are
> non-functional in production, and only students are indexed (staff/invoices/messages absent).
> Remaining (when trigger fires): provision an instance, set env, run initial index.

---

## LOW (Nice to have)

### SG-14 — Cloudflare WAF
**Priority:** LOW | **Status:** EXTERNAL-OWNER-STEP | **Trigger:** Domain purchased | **Effort:** 2h

DDoS protection + rate limiting at edge. Only possible once domain purchased.

> MEASURED 2026-06-10, evidence: docs/audit/findings/observability-gaps.md §SG-14 —
> trigger unmet (all surfaces still on `*.vercel.app`). Interim mitigation: Vercel platform
> DDoS protection + backend rate limiting are active.

### SG-15 — Google Search Console
**Priority:** LOW | **Status:** EXTERNAL-OWNER-STEP | **Trigger:** Marketing domain live | **Effort:** 15 min

Verify domain, submit sitemap, monitor search impressions.

> MEASURED 2026-06-10, evidence: docs/audit/findings/observability-gaps.md §SG-15 —
> trigger unmet (no custom marketing domain → GSC domain-property verification impossible).

### SG-16 — AUD-2 Remaining God Components
**Priority:** LOW | **Status:** CLOSED-since | **Trigger:** When feature work touches each component | **Effort:** 2-4h per component

> MEASURED 2026-06-11 (`audit/launch-final` @ c0de1682), evidence: docs/audit/findings/observability-gaps.md §SG-16 +
> docs/audit/GROUND_TRUTH.md §4 — every god-COMPONENT listed below now measures 79–279 lines (all under
> the 300-line portal limit), including the former TeacherMessageComposer exception (279).
> **Zero NON-EXEMPT portal files >500 lines** (exempt = the CI gate `skip_list` in
> `code-quality-gates.yml`: generated types, data constants, role maps). A literal
> `find apps/portal/src -name '*.ts*' | grep -vE 'test|spec' | xargs wc -l | awk '$1>500'`
> still returns 7 files (502–25,673 lines) — `types/database.types.ts`, `integrations/supabase/types.ts`,
> `lib/rbac/roles.ts`, `types/database.ts`, `lib/constants/countries.ts`, `types/common.ts`,
> `types/models/index.ts` — but every one is in the gate's documented exempt set, so the
> god-COMPONENT closure holds. Verify: the same find with the exempt paths filtered out → 0.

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

### SG-17 — AUD-3 Remaining Inline Styles (11)
**Priority:** LOW | **Status:** PARTIALLY-DONE | **Trigger:** Per-file during feature work | **Effort:** 4h

100 inline styles across ~40 files. ~37 are on MUI components (safe to convert to sx). ~63 are on native HTML or shadcn/radix components where sx is not available. Bulk conversion script breaks tests because it converts non-MUI elements. Convert manually per-file during feature work — verify element supports sx before converting.

> MEASURED 2026-06-11 (`audit/launch-final` @ c0de1682), evidence: docs/audit/findings/observability-gaps.md §SG-17 —
> `grep -rn 'style={{' apps/portal/src --include='*.tsx' | grep -vE '\.test\.|tests/|__tests__'`
> → **11 across 8 files**: AssetList (2), InvoiceExportFilters (2), PrivacyDataSections (2),
> CompletenessTable (1), AdvancedScheduling (1), ReportBuilderDialog (1), **RecipientsTab (1)**,
> **BackupRestoreConsole (1)** — the last two added by commit 0f5b3297. BackupRestoreConsole:177
> is `style={{ display: 'none' }}` on a hidden file-input (legitimate native-element category);
> RecipientsTab:181 styles a native `<textarea>` and is an sx-conversion candidate. The summary
> table's prior "0 remaining"/"9" claims were both inaccurate. Remaining: triage the 11 per this
> item's own sx-support rule.

### SG-21 — AUD-4 DOM Access Cleanup
**Priority:** LOW | **Status:** CLOSED-since

4 of 5 replaceable calls converted to useRef:
- BulkUserImportDialog.tsx — fileInputRef.current?.click()
- UploadMaterialDialog.tsx — fileInputRef.current?.click()
- Integrations.tsx — mpesaConfigRef.current?.scrollIntoView()
- Index.tsx — pricingRef.current?.scrollIntoView()

1 documented exception: OwnerPolicies.tsx querySelectorAll (needs React state refactor, commented).
22 legitimate DOM accesses (accessibility, security, React root) — no replacement needed.

> MEASURED 2026-06-10, evidence: docs/audit/findings/observability-gaps.md §SG-21 —
> re-verified: `fileInputRef` in place; remaining `querySelectorAll` calls live only in lib
> utilities (the legitimate-exception category); the OwnerPolicies.tsx exception no longer
> contains `querySelectorAll` (refactored since). Closed stands.

### SG-18 — Portal Realtime Integration
**Priority:** LOW | **Status:** STILL-OPEN | **Trigger:** RLS on conversation_messages verified | **Effort:** 2h

useRealtimeMessages hook already scaffolded. Wire into messaging pages after RLS verification.

> MEASURED 2026-06-10, evidence: docs/audit/findings/observability-gaps.md §SG-18 —
> the only non-test reference to `useRealtimeMessages` is its own definition; no messaging page
> imports it. Remaining: wire it in after the RLS precondition, and confirm the transport
> complies with "Supabase for auth only".

### SG-19 — AUD-9 Long Decorator Stacks
**Priority:** LOW | **Status:** PARTIALLY-DONE | **Trigger:** Controller refactor pass | **Effort:** 4h

Enforce decorator ordering convention across 131 endpoints. Readability, not functionality.

> MEASURED 2026-06-10, evidence: docs/audit/findings/observability-gaps.md §SG-19 —
> the one-time manual pass is unverifiable and there is zero enforcement (no lint rule, no
> convention doc); the platform now has ~1,154 endpoint decorators. Remaining: codify the
> convention (doc + eslint rule) or re-mark as cosmetic. Readability-only; non-blocking.

### SG-20 — Multi-Region Africa Deployment
**Priority:** LOW | **Status:** DEFERRED (STILL-OPEN, deferral valid) | **Trigger:** Revenue justifies >$500/month infra | **Effort:** 2 weeks

Cloudflare Workers at edge + regional Postgres replicas.

> MEASURED 2026-06-10, evidence: docs/audit/findings/observability-gaps.md §SG-20 —
> no multi-region configuration anywhere; revenue trigger not met. Nothing to do until it fires.

---

## NEW — registered 2026-06-10 (pre-launch audit)

### SG-26 — Flutter l10n Adoption Zero
**Priority:** MEDIUM | **Status:** OPEN | **Trigger:** Post-launch i18n sprint | **Effort:** product-scale (multi-day)

All 7 locale catalogs (en/fr/sw/ar/ha/yo/am, 40 keys each, materially translated, RTL wired)
exist, but **0 feature screens consume `AppLocalizations`** — a Swahili/French device still
renders an all-English app. CLAUDE.md Rule 7's "7+ languages" currently holds only for an
unconsumed catalog.
> MEASURED 2026-06-10, evidence: docs/audit/findings/flutter.md FLT-4 +
> docs/audit/findings/code-quality.md closure log ("FLT-4 OPEN — register entry").

### SG-27 — Payment-Journey E2E Test Missing
**Priority:** HIGH | **Status:** OPEN | **Trigger:** Before M-Pesa Go-Live (SD-5) | **Effort:** 1-2 days

The parent fee-payment chain (fee-balance → initiate → pending → result, including the
`extra:` invoice hand-offs) has **no flow-level test** — the highest-risk untested journey
(it moves money). Per-screen widget tests exist; the journey is never exercised end-to-end.
> MEASURED 2026-06-10, evidence: docs/audit/findings/flutter.md Journey×Coverage map row 6 +
> docs/audit/findings/code-quality.md closure log ("Payment-journey E2E gap OPEN").

### SG-28 — Git-History Secret Purge (filter-repo)
**Priority:** MEDIUM | **Status:** OPEN | **Trigger:** Owner go-ahead (destructive history rewrite — requires force-push coordination and re-clone) | **Effort:** 2h

Previously leaked keys (e.g. the Supabase service_role key found in the 2026-06-03 security
audit) were **rotated**, so live risk is closed — but the old values remain readable in git
history. Purging requires `git filter-repo` (history rewrite), which is destructive and an
explicit owner decision; do not run as part of routine work.
> MEASURED 2026-06-10, evidence: docs/audit/GROUND_TRUTH.md (rotation recorded) +
> handoff_security_audit_2026-06-03 (leak finding); current source tree is clean
> (docs/audit/findings/security.md §C6: zero credential literals).

### SG-29 — Response-Envelope Consistency Sweep (M6)
**Priority:** LOW | **Status:** OPEN | **Trigger:** Next backend API-hygiene pass (before Dart SDK consumers start branching on status codes) | **Effort:** 4h

Measured: **63** `{ success: false }` returns shipped with HTTP 200 (should throw and let the
exception filter shape the envelope) + **16** query-style POST endpoints returning 201
(missing `@HttpCode(OK)`). Cross-ref: TECH_DEBT.md M6 (this entry is its measured successor).
> MEASURED 2026-06-10, evidence: docs/audit/findings/backend-db.md BDB-12 + BDB-13 +
> docs/audit/findings/code-quality.md closure log ("M6 register" row).

---

## DEFERRED (Intentional — documented)

| ID | Gap | Trigger | See |
|----|-----|---------|-----|
| SD-1 | iOS distribution | Apple Developer $99/year | docs/LAUNCH_STATUS.md |
| SD-2 | Custom domains | Domain purchased | docs/deployment/DOMAIN_SETUP.md |
| SD-3 | Serverless cache at scale (was "Redis on Render" — obsolete) | >50 concurrent users | backend/src/cache/cache.service.ts |
| SD-4 | Africa's Talking live SMS | Live-vs-sandbox confirmation + test SMS | backend/.env |
| SD-5 | M-Pesa live credentials | Safaricom Go Live approval | supabase/functions/ |
| SD-6 | Prisma v7 upgrade | Breaking change review | backend/package.json |

> MEASURED 2026-06-10, evidence: docs/audit/findings/observability-gaps.md §SD-1…SD-6:
> - **SD-1 EXTERNAL-OWNER-STEP** — CI builds `--no-codesign`; no Apple signing secrets among the
>   repo's 6 Actions secrets. Owner: distribution cert + provisioning profile + upload lane.
> - **SD-2 EXTERNAL-OWNER-STEP** — all surfaces still on `*.vercel.app`; DOMAIN_SETUP.md runbook
>   ready. This single purchase also unblocks SG-1 (DNS auth), SG-14, SG-15.
> - **SD-3 CLOSED-since (OBSOLETE)** — `render.yaml` was deleted in the Render→Vercel migration
>   and no redis dependency exists; `cache.service.ts` is the in-process drop-in. The open
>   question is now "is per-instance in-process cache acceptable on serverless at scale" (e.g.
>   Upstash via Vercel Marketplace when >50 concurrent users). Deferral itself remains valid.
> - **SD-4 EXTERNAL-OWNER-STEP** — credentials ARE now configured in Vercel prod
>   (`AFRICASTALKING_API_KEY`/`USERNAME`/`SENDER_ID`) — register was stale; owner must confirm
>   non-sandbox username + carrier-approved sender ID and record one live test SMS.
> - **SD-5 EXTERNAL-OWNER-STEP** — edge functions (`initiate-mpesa-payment`, `mpesa-webhook`,
>   `test-mpesa-connection`) deployable; awaiting Safaricom Go Live + live secrets.
> - **SD-6 CLOSED-since** — `@prisma/client`/`prisma` at **^7.8.0** (the old "7.6.0" string was
>   merely stale).

---

## SUMMARY TABLE

All statuses below MEASURED 2026-06-10 — per-item evidence in
`docs/audit/findings/observability-gaps.md` (§ matching the ID) unless otherwise cited.

| ID | Gap | Priority | Status (MEASURED 2026-06-10) | Trigger / remainder |
|----|-----|----------|------------------------------|---------------------|
| SG-1 | Email deliverability | HIGH | PARTIALLY-DONE | DNS auth + inbox test (blocked on SD-2) |
| SG-2 | Audit log | HIGH | PARTIALLY-DONE | Invoice + User mutations un-logged |
| SG-3 | Subscription enforcement | HIGH | CLOSED-since | — |
| SG-4 | Backup + DR | **CRITICAL** | STILL-OPEN | Owner `DATABASE_URL` secret + verified artifact (code fix `6189ba5b`) |
| SG-5 | Flutter Sentry verify | HIGH | STILL-OPEN | Owner `SENTRY_DSN` secret + role context + delivery test |
| SG-6 | Legal documents | HIGH | CLOSED-since | Lawyer review at Series A |
| SG-7 | Customer support widget | HIGH | STILL-OPEN | Widget does not exist (prior DONE false) |
| SG-8 | Product analytics | MEDIUM | PARTIALLY-DONE | Owner `VITE_POSTHOG_KEY`; 0 events ever ingested |
| SG-9 | Uptime monitoring | MEDIUM | PARTIALLY-DONE | Owner creates monitors + status page, records URL |
| SG-10 | Feature flags | MEDIUM | CLOSED-since | — |
| SG-11 | In-app onboarding | MEDIUM | PARTIALLY-DONE | Admin report tour missing |
| SG-12 | Load testing | MEDIUM | PARTIALLY-DONE | No recorded run; no M-Pesa scenario (trigger unmet) |
| SG-13 | Search layer | MEDIUM | PARTIALLY-DONE | Built, unprovisioned in prod (trigger: 500+ students) |
| SG-14 | Cloudflare WAF | LOW | EXTERNAL-OWNER-STEP | Domain purchased |
| SG-15 | Search Console | LOW | EXTERNAL-OWNER-STEP | Domain live |
| SG-16 | God components | LOW | CLOSED-since | — (all god-COMPONENTS ≤300; 7 exempt generated/constant/role-map files remain >500 by design) |
| SG-17 | Inline styles (11 remaining) | LOW | PARTIALLY-DONE | Triage the 11 across 8 files |
| SG-18 | Portal Realtime | LOW | STILL-OPEN | Hook wired into nothing |
| SG-19 | Decorator stacks | LOW | PARTIALLY-DONE | No enforcement; codify or re-mark cosmetic |
| SG-20 | Multi-region | LOW | STILL-OPEN (DEFERRED — valid) | Revenue >$500/month infra |
| SG-22 | Term date boundary validation | MEDIUM | CLOSED-since | — |
| SG-23 | Term overlap prevention | MEDIUM | CLOSED-since | — |
| SG-24 | Overpayment handling | MEDIUM | CLOSED-since | — |
| SG-25 | Bulk fee reminder endpoint | MEDIUM | PARTIALLY-DONE | Rules CRUD only — **no dispatch engine; reminders never send** |
| SG-26 | Flutter l10n adoption zero | MEDIUM | OPEN (new) | Post-launch i18n sprint (flutter.md FLT-4) |
| SG-27 | Payment-journey E2E missing | HIGH | OPEN (new) | Before M-Pesa Go-Live (flutter.md journey #6) |
| SG-28 | Git-history secret purge | MEDIUM | OPEN (new) | Owner go-ahead — destructive rewrite |
| SG-29 | Envelope sweep (63×200-false + 16×POST-201) | LOW | OPEN (new) | Next API-hygiene pass (backend-db.md BDB-12/13) |
| SD-1 | iOS distribution | — | EXTERNAL-OWNER-STEP | Apple Developer signing + upload lane |
| SD-2 | Custom domains | — | EXTERNAL-OWNER-STEP | Domain purchased (unblocks SG-1/14/15) |
| SD-3 | Redis production | — | CLOSED-since (OBSOLETE) | Superseded by serverless cache question (see DEFERRED note) |
| SD-4 | AT live SMS | — | EXTERNAL-OWNER-STEP | Confirm non-sandbox + live test SMS (creds now set) |
| SD-5 | M-Pesa live | — | EXTERNAL-OWNER-STEP | Safaricom approval |
| SD-6 | Prisma v7 | — | CLOSED-since | At 7.8.0 (`backend/package.json`) |

---

## AUDIT STATUS

- Code quality audit: COMPLETE (2026-03-29); remediation sprints COMPLETE (2026-03-30)
- **Full register re-measurement: 2026-06-10** (`docs/audit/findings/observability-gaps.md`,
  31 items walked): **CLOSED-since 10 · PARTIALLY-DONE 10 · STILL-OPEN 5 · EXTERNAL-OWNER-STEP 6**
- Register accuracy check: of 22 items previously documented DONE/CLOSED, only 10 measured
  CLOSED-since; 3 documented-DONE items were materially false (SG-4 backups empty, SG-7 widget
  absent, SG-18 unwired); SG-13 was stale in the opposite direction (documented OPEN, mostly built)
- New entries from the audit: SG-26, SG-27, SG-28, SG-29

---

## NEXT ACTIONS

**Single highest-leverage owner action: add `DATABASE_URL` as a GitHub Actions secret (SG-4 — the platform has zero usable backups until then).**

Owner key-drops (minutes each, all keys already exist):
1. SG-4: `DATABASE_URL` → GitHub Actions secret, then verify one multi-MB backup artifact
2. SG-5: `SENTRY_DSN` → GitHub Actions secret (release APKs currently ship with crash reporting OFF)
3. SG-8: `VITE_POSTHOG_KEY` → portal Vercel env + redeploy (zero analytics events ever ingested)
4. OBS-2 (hygiene): delete stale `RENDER_DEPLOY_HOOK_URL` Actions secret (Render removed)

Code work next:
5. SG-7: install Crisp/Tawk.to support widget in the portal layout (30 min)
6. SG-25: build the fee-reminder dispatch engine (rules are currently dead configuration)
7. SG-2: audit-log Invoice + User mutations
8. SG-27: payment-journey E2E before M-Pesa Go-Live

Blocked on domain purchase (SD-2): SG-1 DNS auth, SG-14 WAF, SG-15 Search Console.

---
## SG-28 / SG-30 dispositions (2026-06-10, owner-action session)

### SG-28 — git-history secret purge — **RISK-ACCEPTED (decision: do NOT purge)**
The 186 history findings are residue of secrets that were ALREADY ROTATED
(Supabase secrets rotated 2026-03-25 and again 2026-06-03 per the incident log);
the working tree is clean. A `git filter-repo` rewrite would change every commit
SHA, break all existing clones/forks/open PRs, and require a force-push to main
— high operational cost and collaboration breakage for ~zero residual exploit
value (the exposed secrets are inert). This mirrors GitHub's own guidance to
prefer rotation over history rewriting. **Decision: accept the residual,
maintain the gitleaks allowlist, do not rewrite history.** Re-open only if a
secret in history is found to be un-rotated/still-valid.

### SG-30 — migration set does not cleanly replay (NEW, MEDIUM) — OPEN
`supabase start` aborts on `idx_notification_preferences_tenant_id` because no
repo migration adds `notification_preferences.tenant_id`, yet PROD HAS the column
(verified via MCP) — i.e. prod was modified out-of-band and the migrations have
drifted. Impact: a clean local-dev stack and a "rebuild-from-migrations" path are
broken. NOT a DR blocker — disaster recovery uses pg_dump restore (the backup
workflow now produces a real 4.4MB/450-table dump), which restores the actual
schema, not a migration replay. **Trigger: reconcile the migration history to
faithfully reproduce prod (a `supabase db pull` baseline-rebaseline pass) before
relying on local-stack-dependent testing (ZAP-active / k6).**
