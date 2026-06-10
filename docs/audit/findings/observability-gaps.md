# Phase 6 findings — observability & stack-gaps register walk

> Schema per item: id, title, documented_status, measured_status,
> evidence_command, evidence_output (decisive lines), what_remains.
> Measured statuses: CLOSED-since | STILL-OPEN | PARTIALLY-DONE | EXTERNAL-OWNER-STEP.
> Statuses move only via /verify. STACK_GAPS.md is NOT edited here (docs-reconciler does that).

MEASURED 2026-06-10 on `main` (register last updated 2026-04-03 — 31 items walked:
SG-1…SG-25 + SD-1…SD-6). Methods: code reads, repo greps, GitHub API (`gh`),
GitHub Actions run logs, `vercel env ls` (names only), PostHog MCP probe, live
HTTPS probes of backend/marketing. READ-ONLY audit; no source files modified.

---

## HEADLINE (read these first)

1. **SG-4 BACKUPS ARE EMPTY (CRITICAL).** Every "successful" daily backup since
   the workflow was created is a 20-byte empty gzip. `DATABASE_URL` is not a
   GitHub Actions secret (it lives only in Vercel env), `pg_dump` fails on every
   run, and the `| gzip` pipeline without `pipefail` swallows the failure. The
   verify step's `[ -s file ]` passes on the 20-byte gzip header. Supabase free
   tier has no PITR → **the platform currently has zero usable backups.**
2. **SG-8 PostHog has never ingested a single event.** Portal code is fully
   instrumented, but `VITE_POSTHOG_KEY` is absent from the portal's Vercel prod
   env, and the PostHog org's only project reports `ingested_event: false`.
3. **SG-7 support widget does not exist** despite register status DONE.
4. **SG-5 release APKs ship with crash reporting OFF** — `SENTRY_DSN` is not a
   GitHub Actions secret, so `flutter-release.yml` injects an empty DSN.
5. **SG-25 fee reminders never send** — rules CRUD exists but no dispatch engine.

---

## Register walk — HIGH items

### SG-1 — Email Deliverability
- documented_status: DONE (2026-04-03)
- measured_status: **PARTIALLY-DONE** (code + prod key CLOSED; DNS auth + inbox test remain, blocked on domain)
- evidence_command: `Read backend/src/communication/email/email-sender.service.ts` + `cd backend && vercel env ls production`
- evidence_output: `import { Resend } from 'resend'` (L2); `this.resend = new Resend(apiKey)` keyed on `RESEND_API_KEY` (L21-23); Vercel prod env lists `RESEND_API_KEY` (7d ago) and `FROM_EMAIL` (7d ago). Graceful simulate-mode when key absent.
- what_remains: SPF/DKIM/DMARC records (EXTERNAL — requires purchased domain, SD-2); no recorded inbox-delivery test (register's own verification step). Default from `noreply@brightpath.app` is on an unowned domain — Resend will not authenticate it until DNS is configured.

### SG-2 — Audit Log (Compliance)
- documented_status: DONE (2026-04-03)
- measured_status: **PARTIALLY-DONE** (infrastructure + 6/8 required resources CLOSED; Invoice + User mutations not audit-logged)
- evidence_command: `Read backend/src/audit/audit.service.ts`; `rg "auditService\.log\(|audit\.log\(" backend/src -c`; `rg -o "resourceType: '[A-Za-z_]+'" | sort -u`; `rg "audit-logs" backend/src/security/security.controller.ts`
- evidence_output: AuditService persists to `audit_logs` (baseline migration `20260117000000_baseline.sql`; RLS migrations follow), fire-and-forget, no delete path anywhere (`audit_logs.deleteMany` → 0 hits ⇒ retention satisfied). 25 call sites across 18 files. Logged resource types: `BulkAttendance, ClinicVisit, Enrollment, Grade, Immunization, MedicalRecord, Payment, Refund, ScheduledJob, SecurityRound, Staff, Student, SubscriptionPlan, SupportTicket, Tenant`. Endpoint: `@Get('audit-logs')` in security.controller.ts L141, `@Roles(ADMIN, PRINCIPAL, OWNER)`, tenant-scoped via `req.user.tenant_id`.
- what_remains: **Invoice** mutations (`invoices.create/update` in `financial-fees.service.ts`, `finance-invoice-ops.service.ts` — `grep -c auditService.log` → 0) and **User** mutations are not audit-logged; both are in the register's required list ("who deleted an invoice?"). Design uses explicit service calls instead of the specified interceptor (acceptable variance, but new endpoints won't be auto-covered).

### SG-3 — Subscription Enforcement
- documented_status: DONE (2026-04-03)
- measured_status: **CLOSED-since**
- evidence_command: `Read backend/src/common/guards/subscription.guard.ts` + `Read backend/src/subscriptions/subscription-lifecycle.service.ts` + `cat backend/vercel.json`
- evidence_output: Guard throws `HttpStatus.PAYMENT_REQUIRED` (402) for expired/cancelled/suspended/missing (L104-112), allows active/trial/trialing/past_due, 60s cache; lifecycle service implements dunning `REMINDER_DAYS: 3, WARNING_DAYS: 7, SUSPEND_DAYS: 14` with notifications + suspension; `vercel.json` cron `/api/v1/internal/cron/subscription-lifecycle` hourly. Portal billing screens exist (`pages/settings/SubscriptionSettings.tsx`, `pages/finance/BillingDashboard.tsx`). Ground fact: demo tenant has seeded subscription and the 402 fires.
- what_remains: none material.

### SG-4 — Backup and Disaster Recovery
- documented_status: DONE (2026-04-03)
- measured_status: **STILL-OPEN — CRITICAL (silent total backup failure)**
- evidence_command: `gh run view 27250555810 --log | grep -iE "error|Backup size"` + `gh api repos/:owner/:repo/actions/secrets --jq '.total_count,(.secrets[].name)'` + `gh api .../runs/27250555810/artifacts`
- evidence_output:
  - `pg_dump: error: connection to server on socket "/var/run/postgresql/.s.PGSQL.5432" failed: No such file or directory`
  - `Backup size: 20 bytes` → run still reported **success**; artifact `db-backup-2026-06-10` = **196 bytes**
  - Repo Actions secrets (6 total): `PROD_SUPABASE_KEY, PROD_SUPABASE_URL, RENDER_DEPLOY_HOOK_URL, VERCEL_ORG_ID, VERCEL_PROJECT_ID, VERCEL_PROJECT_ID_MARKETING` — **no `DATABASE_URL`** (it exists only in Vercel backend env). Last 6 scheduled runs (2026-06-05→06-10) all "success" with the same failure inside.
  - `grep -niE "RTO|RPO" docs/deployment/DISASTER_RECOVERY.md` → exit 1 (RTO/RPO not documented; quarterly-restore-test procedure documented but never executed).
- what_remains: (1) OWNER: add `DATABASE_URL` as a GitHub Actions repo secret. (2) Harden workflow: `set -o pipefail` (or `shell: bash`), fail when archive < ~1 KB, alert on failure. (3) Run + record one restore test per DR doc. (4) Add RTO/RPO section. Until (1)+(2) land and one green run produces a multi-MB artifact, the platform has no backups.

### SG-5 — Flutter Sentry Verification
- documented_status: DONE (2026-04-03)
- measured_status: **STILL-OPEN** (code complete; the *verification* this item names never happened and cannot currently pass)
- evidence_command: `gh api repos/:owner/:repo/actions/secrets` + `grep -n SENTRY .github/workflows/flutter-release.yml` + `Read apps/flutter/lib/core/monitoring/sentry_service.dart` + `sed -n '55,85p' apps/flutter/lib/core/auth/auth_service.dart`
- evidence_output: `flutter-release.yml` L76/L85 passes `--dart-define=SENTRY_DSN=${{ secrets.SENTRY_DSN }}` but **`SENTRY_DSN` is not among the repo's 6 Actions secrets** → empty DSN → `sentry_service.dart` L39-46 logs "crash reporting disabled" and skips init in every CI-built release artifact. `android-build.yml` has no SENTRY wiring at all. `SentryService.setUser(id, email, tenantId)` is called on auth change (auth_service.dart L69) — **role is not included** (register requires userId, tenantId, role). Backend Sentry is fine (`SENTRY_DSN` present in Vercel backend prod env).
- what_remains: OWNER: add `SENTRY_DSN` GitHub Actions secret (DSN exists — it is already in Vercel backend env). Add `role` to `SentryService.setUser` and the auth call site. Then perform the documented 60-second dashboard delivery test (orchestrator Sentry MCP can confirm event arrival) and remove the test exception.

### SG-6 — Legal Documents
- documented_status: DONE (2026-04-03)
- measured_status: **CLOSED-since**
- evidence_command: `wc -l` legal files + `curl -w "%{http_code}" https://marketing-plum-sigma.vercel.app/privacy /terms` + `rg -li "data processing agreement" docs/`
- evidence_output: privacy page 303 lines / terms 288 lines of real content (Kenya Data Protection Act 2019, POPIA, children's-data sections — not placeholders); live probes: `privacy: 200`, `terms: 200`; portal `public/legal/privacy-policy.md` (203 ln) + `terms-of-service.md` (260 ln); DPA exists: `docs/legal/DATA_PROCESSING_ADDENDUM.md` (+ `docs/legal/CHILD_DATA_GUIDANCE.md`).
- what_remains: lawyer review before Series A (register's own deferral). Play-Store-loadable privacy URL requirement is met.

### SG-7 — Customer Support Widget
- documented_status: DONE (2026-04-03)
- measured_status: **STILL-OPEN** (register claim is false)
- evidence_command: `rg -i "crisp|tawk|intercom|chatwoot" apps/portal/` + `rg -li "SupportWidget|HelpButton|SupportChat|FeedbackWidget|ReportIssue" apps/portal/src`
- evidence_output: zero hits in `index.html`, `App.tsx`, `main.tsx`, or any component (sole "crisp" match is a font-rendering word in `theme/muiTheme/typography.ts`). No support-chat widget, no "Report Issue" feedback mechanism, of any vendor, anywhere in the portal.
- what_remains: install Crisp or Tawk.to in the portal layout (30-min item per register), configure notify-on-message, add the three canned responses. Until then a school admin with a 9pm problem has no channel.

## Register walk — MEDIUM items

### SG-8 — Product Analytics (PostHog)
- documented_status: DONE (2026-04-03)
- measured_status: **PARTIALLY-DONE** (code instrumented; ZERO production ingestion)
- evidence_command: `cd apps/portal && vercel env ls production` + PostHog MCP `call projects-get {}` + `rg -o "trackEvent\('...'\)" apps/portal/src`
- evidence_output: portal Vercel prod env has `VITE_SENTRY_DSN`, `VITE_ENABLE_ANALYTICS`… but **no `VITE_POSTHOG_KEY`** → `posthog.ts` L29 returns before init. PostHog org "Flourish" has exactly one project ("Default project", id 418139) with **`ingested_event: false`** — no BrightPath event has ever arrived. Instrumented in code: `attendance_marked, grade_entry, payment_created, report_generated, login, user_login, signup, user_signup, onboarding_completed, page_view`; `identify()` + `posthog.group('tenant', …)` wired on login (`usePostHogAnalytics.ts` L42-49).
- what_remains: OWNER: set `VITE_POSTHOG_KEY` (token of project 418139: `phc_<redacted — publishable key; see PostHog project 418139 settings>` is a publishable client key) in the bright-path Vercel project + redeploy. Code: add missing register events `payment_completed`, `message_sent` (only non-PostHog look-alikes exist) and reconcile names (`grade_entry`→`grade_entered`, `report_generated`→`report_downloaded`) or update the register's list.

### SG-9 — Uptime Monitoring and Status Page
- documented_status: DONE (2026-04-03)
- measured_status: **PARTIALLY-DONE** (in-repo half done + live health verified; monitor/status-page creation unevidenced)
- evidence_command: `curl https://brightpath-backend-delta.vercel.app/api/v1/health` + `rg "@Get" backend/src/common/health*.controller.ts` + `head docs/deployment/MONITORING.md` + `ls scripts/setup-monitoring.sh`
- evidence_output: live probe `{"success":true,"data":{"status":"ok"...}} HTTP 200`; `health.controller.ts`: `@SkipSubscription() @Controller('health')` with `@Get()`, `@Get('detailed')`, `@Get('database/connectivity')`, `@Get('database')` (liveness + readiness split exists); `health-admin.controller.ts` adds `rls-check`, `data-integrity`, `performance`; `docs/deployment/MONITORING.md` is an UptimeRobot **setup guide** and `scripts/setup-monitoring.sh` automates monitor creation — but no concrete status-page URL or account artifact exists anywhere in the repo, so there is no evidence monitors were ever created.
- what_remains: OWNER: create UptimeRobot account, run `UPTIMEROBOT_API_KEY=... ./scripts/setup-monitoring.sh`, publish the public status page, and record the status-page URL in docs (that recorded URL becomes the verifiable evidence).

### SG-10 — Feature Flags
- documented_status: DONE (2026-04-03)
- measured_status: **CLOSED-since**
- evidence_command: `ls backend/src/feature-flags/` + `rg feature_flags supabase/migrations -l` + `grep "@(Get|Post|Patch|Delete)" feature-flags.controller.ts`
- evidence_output: migration `20260207000007_create_feature_flags_and_fix_platform_rls.sql`; full module (service, core/admin services, guard, decorator, controller); `@Controller('feature-flags')` with GET/POST/PATCH/`:key/override` endpoints gated `@Roles(PLATFORM_ADMIN[, ADMIN, OWNER])` — per-tenant override = gradual rollout capability as specified.
- what_remains: none.

### SG-11 — In-App Onboarding Tours
- documented_status: DONE (2026-04-03)
- measured_status: **PARTIALLY-DONE**
- evidence_command: `ls apps/portal/src/tours/` + `head apps/portal/src/components/onboarding/TourProvider.tsx`
- evidence_output: custom tour framework (TourProvider + TourOverlay + TourStep — not Shepherd.js, functionally equivalent), per-user localStorage completion tracking, auto-start on first matching route visit. Tours shipped: `attendanceTour, dashboardTour, gradesTour` (3).
- what_remains: register's "parent first payment" and "admin first report download" tours absent. Note: parent fee payment is a native-app surface per CLAUDE.md route ownership, so the portal-side payment tour may be reasonably descoped — the admin report tour is not. Reconcile scope with docs-reconciler.

### SG-12 — Load Testing
- documented_status: DONE (2026-04-03)
- measured_status: **PARTIALLY-DONE** (suite exists; no evidence of execution; trigger unmet)
- evidence_command: `ls k6/scenarios k6/results` + `rg "thresholds|p\(95\)" k6/scenarios/*.js`
- evidence_output: 6 scenarios (`attendance-marking, auth-flow, finance-dashboard, full-load, grade-entry, health`) with thresholds (`http_req_duration: ['p(95)<3000']`, `attendance_classes_duration: ['p(95)<2000']`); `k6/results/` is **empty** — no run output ever stored; no M-Pesa-initiation scenario (register requires "20 M-Pesa initiations"); full-load p95 budget is 3000ms vs register's 2000ms.
- what_remains: execute the suite once against staging and store the summary in `k6/results/`; add an M-Pesa scenario; align p95 budgets with the register (or update the register). Trigger ("before marketing to 10+ schools") is not yet met, so this is non-blocking.

### SG-13 — Search Layer
- documented_status: OPEN
- measured_status: **PARTIALLY-DONE** (register stale in the *opposite* direction — code shipped after 2026-04-03)
- evidence_command: `ls backend/src/search/` + `grep meilisearch backend/package.json` + `grep MEILI backend/src/search/search.service.ts` + `vercel env ls production` (backend)
- evidence_output: full search module exists — `search.controller.ts` (`@Controller('search')`: GET /, /students, /stats, /health), `search-indexing.service.ts`, `indexers/student.indexer.ts`; dep `"meilisearch": "^0.56.0"`. BUT `MEILISEARCH_HOST` defaults to `http://localhost:7700` (search.service.ts L51-54) and **no MEILISEARCH_* var exists in backend Vercel prod env** → endpoints are non-functional in production.
- what_remains: when trigger fires (any school ≥500 students): provision a Meilisearch instance, set `MEILISEARCH_HOST`/`MEILISEARCH_API_KEY` in Vercel, run initial index. Indexes only cover students today (staff/invoices/messages from the register list not yet indexed).

## Register walk — LOW items

### SG-14 — Cloudflare WAF
- documented_status: OPEN (trigger: domain purchased)
- measured_status: **EXTERNAL-OWNER-STEP** (trigger unmet; unchanged)
- evidence_command: `ls docs/deployment/DOMAIN_SETUP.md` + live URLs audit
- evidence_output: all surfaces still on `*.vercel.app`; no custom domain exists. Mitigation in the interim: Vercel platform DDoS protection + backend rate limiting (SECURITY_SPEC) are active.
- what_remains: OWNER: purchase domain (SD-2), then put it behind Cloudflare and enable WAF/edge rate limits (2h per register).

### SG-15 — Google Search Console
- documented_status: OPEN (trigger: marketing domain live)
- measured_status: **EXTERNAL-OWNER-STEP** (trigger unmet; unchanged)
- evidence_command: live URL audit (marketing on `marketing-plum-sigma.vercel.app`)
- evidence_output: no custom marketing domain → GSC domain-property verification impossible as scoped.
- what_remains: OWNER: after domain purchase — verify domain in GSC, submit sitemap.

### SG-16 — AUD-2 Remaining God Components
- documented_status: DONE (2026-04-03)
- measured_status: **CLOSED-since**
- evidence_command: `Get-ChildItem -Recurse -Include <10 named files> | Measure-Object -Line`
- evidence_output: every file the register lists at 800-900 lines now measures: StudentLibrary 139, StudentImport 112, BulkUserImportDialog 83, CreateAssignment 79, SchoolAdminSignup 268, Index 173, CommunicationDialog 160, StudentAssignmentDetail 163, TransportManagement 96/195 (two variants), TeacherMessageComposer 279 (was the 338-line accepted exception — now under it). All ≤ 300-line portal limit.
- what_remains: none.

### SG-17 — AUD-3 Remaining Inline Styles
- documented_status: DONE (2026-04-03); summary table claims "0 remaining"
- measured_status: **PARTIALLY-DONE** (9 remain; summary-table claim inaccurate)
- evidence_command: `rg -o 'style=\{\{' apps/portal/src --glob '!**/tests/**' | wc -l`
- evidence_output: `9` — in AssetList.tsx (2), InvoiceExportFilters.tsx (2), CompletenessTable.tsx (1), AdvancedScheduling.tsx (1), PrivacyDataSections.tsx (2), ReportBuilderDialog.tsx (1).
- what_remains: triage the 9 per the register's own rule (convert only if the element supports `sx`); correct the summary table from "0 remaining" to the measured count.

### SG-18 — Portal Realtime Integration
- documented_status: DONE (2026-04-03)
- measured_status: **STILL-OPEN** (hook scaffolded, wired into nothing)
- evidence_command: `rg "useRealtimeMessages" apps/portal/src --glob '!**/tests/**'`
- evidence_output: the only non-test hit is the hook's own definition (`hooks/useRealtimeMessages.ts:23`). No messaging page imports it; no page-level realtime channel usage found.
- what_remains: wire `useRealtimeMessages` into the messaging pages (after confirming RLS on `conversation_messages`, the register's own precondition), or re-document as OPEN. Also confirm the hook's transport complies with "Supabase for auth only" — flag for portal auditor.

### SG-19 — AUD-9 Long Decorator Stacks
- documented_status: DONE (2026-04-03)
- measured_status: **PARTIALLY-DONE** (one-time manual pass unverifiable; zero enforcement)
- evidence_command: `rg "decorator-order|sort-decorators" backend/.eslintrc* backend/eslint.config*` + docs grep for a convention doc
- evidence_output: no lint rule, no written convention document found. The claimed pass covered 131 endpoints; the platform now has ~1,154 endpoint decorators with nothing keeping ordering consistent.
- what_remains: either codify the convention (doc + eslint rule) or re-mark the register entry as cosmetic/working-as-intended. Readability-only; non-blocking.

### SG-20 — Multi-Region Africa Deployment
- documented_status: DEFERRED (trigger: revenue > $500/month infra)
- measured_status: **STILL-OPEN (DEFERRED — trigger unmet, deferral valid)**
- evidence_command: `cat backend/vercel.json` (single-region serverless; no edge/replica config)
- evidence_output: no multi-region configuration anywhere; revenue trigger not met.
- what_remains: nothing until trigger fires.

### SG-21 — AUD-4 DOM Access Cleanup
- documented_status: CLOSED
- measured_status: **CLOSED-since**
- evidence_command: `rg "fileInputRef" BulkUserImportDialog.tsx` + `rg "querySelectorAll" apps/portal/src --glob '!**/tests/**'`
- evidence_output: `fileInputRef` present in BulkUserImportDialog (L25, L57); remaining `querySelectorAll` calls live only in lib utilities (securityScanner, image-optimization, productionValidation client-checks) — the legitimate-exception category; the documented OwnerPolicies.tsx exception no longer contains `querySelectorAll` (refactored since).
- what_remains: none.

### SG-22 — Term Date Boundary Validation
- documented_status: CLOSED
- measured_status: **CLOSED-since**
- evidence_command: `rg -n "within|overlap" backend/src/academic/terms.service.ts`
- evidence_output: L23-40 validates term start/end inside the academic year, throwing `Term dates must be within academic year (…)`.
- what_remains: none.

### SG-23 — Term Overlap Prevention
- documented_status: CLOSED
- measured_status: **CLOSED-since**
- evidence_command: same file
- evidence_output: L42-57 `findFirst` on `start_date <= termEnd AND end_date >= termStart` → throws `Term overlaps with existing term: <name>`; update path re-validates excluding self (L101+).
- what_remains: none.

### SG-24 — Overpayment Handling
- documented_status: CLOSED
- measured_status: **CLOSED-since**
- evidence_command: `rg -n "outstanding|exceeds" backend/src/finance/payments-write.service.ts`
- evidence_output: L46-52 rejects when amount > outstanding: `Payment amount (…) exceeds outstanding balance (…). Maximum payable: …`.
- what_remains: none.

### SG-25 — Bulk Fee Reminder Endpoint
- documented_status: DONE (2026-04-03)
- measured_status: **PARTIALLY-DONE** (rules CRUD exists; reminders never actually dispatch)
- evidence_command: `grep "@(Get|Post|Patch|Delete)" finance-fee-reminders.controller.ts` + `rg "notifyFeeReminder\(" backend/src --glob '!**/notifications/**'` + `cat backend/vercel.json` (crons)
- evidence_output: `@Controller('finance/fee-reminders')` exposes rules CRUD + `GET logs` + `GET stats` only. `fee_reminder_rules` is referenced by no code outside the CRUD service; `notifyFeeReminder()` has **zero callers**; the only crons are `jobs/drain`, `payment-cleanup`, `subscription-lifecycle` — nothing evaluates reminder rules or sends. The rules are dead configuration.
- what_remains: add either (a) a bulk-send endpoint (`POST /finance/fee-reminders/send`) and/or (b) a cron-driven rule executor that writes to `fee_reminder_logs` it already reads from. Without one of these the feature is a UI illusion.

## Register walk — DEFERRED (SD) items

### SD-1 — iOS Distribution
- documented_status: DEFERRED (Apple Developer $99/year)
- measured_status: **EXTERNAL-OWNER-STEP**
- evidence_command: `grep -i "no-codesign|certificate" .github/workflows/ios-build.yml` + `gh api repos/:owner/:repo/actions/secrets`
- evidence_output: `flutter build ios --release --no-codesign` (L70) — unsigned builds only; no Apple signing secrets exist among the 6 repo secrets.
- what_remains: OWNER (account already owned per records — miltonadina@gmail.com): create distribution certificate + provisioning profile, add signing secrets, add App Store Connect upload lane.

### SD-2 — Custom Domains
- documented_status: DEFERRED (domain purchased)
- measured_status: **EXTERNAL-OWNER-STEP**
- evidence_command: live URL audit + `ls docs/deployment/DOMAIN_SETUP.md`
- evidence_output: all three surfaces still on `*.vercel.app`; DOMAIN_SETUP.md runbook ready.
- what_remains: OWNER: purchase domain. Note this single step also unblocks SG-1 (SPF/DKIM/DMARC), SG-14, SG-15.

### SD-3 — Redis in Production
- documented_status: DEFERRED (trigger: >50 concurrent users; "render.yaml REDIS_ENABLED")
- measured_status: **CLOSED-since (OBSOLETE — architecture superseded the gap)**
- evidence_command: `ls render.yaml` + `grep -i redis backend/package.json backend/src/cache/cache.service.ts`
- evidence_output: `render.yaml: No such file or directory` (deleted in the Render→Vercel migration); no redis dependency in package.json; cache.service.ts L51: "CacheService is a drop-in for the former async Redis facade". The register's trigger references a file that no longer exists.
- what_remains: docs-reconciler should rewrite the entry: the open question is no longer "enable Redis on Render" but "is per-instance in-process cache acceptable on serverless at scale" (e.g. Upstash via Vercel Marketplace if/when >50 concurrent users). Deferral itself remains valid.

### SD-4 — Africa's Talking Live SMS
- documented_status: DEFERRED (production credentials)
- measured_status: **EXTERNAL-OWNER-STEP** (credentials now configured — register stale; live-vs-sandbox unconfirmed)
- evidence_command: `rg "AFRICASTALKING" backend/src/communication/sms/sms-sender.service.ts` + `cd backend && vercel env ls production`
- evidence_output: sender initializes the AT client from `AFRICASTALKING_API_KEY`/`AFRICASTALKING_USERNAME` (L29-37); Vercel backend prod env contains `AFRICASTALKING_API_KEY`, `AFRICASTALKING_USERNAME`, `AFRICASTALKING_SENDER_ID` (all set 12d ago). Values are encrypted — cannot distinguish sandbox vs live from here.
- what_remains: OWNER: confirm the configured username is not `sandbox` and the sender ID is carrier-approved; send one live test SMS and record the result.

### SD-5 — M-Pesa Live Credentials
- documented_status: DEFERRED (Safaricom Go Live approval)
- measured_status: **EXTERNAL-OWNER-STEP** (unchanged)
- evidence_command: `ls supabase/functions | grep -i mpesa`
- evidence_output: `initiate-mpesa-payment`, `mpesa-webhook`, `test-mpesa-connection` edge functions exist and are deployable.
- what_remains: OWNER: Safaricom Go Live approval → set live consumer key/secret/shortcode as Supabase function secrets → run `test-mpesa-connection` against live.

### SD-6 — Prisma v7 Upgrade
- documented_status: CLOSED (7.6.0, 2026-03-30)
- measured_status: **CLOSED-since**
- evidence_command: `grep '"prisma"\|"@prisma/client"' backend/package.json`
- evidence_output: `"@prisma/client": "^7.8.0"` (L41), `"prisma": "^7.8.0"` (L67).
- what_remains: none (register's "7.6.0" version string is merely stale).

---

## New findings (not register line-items)

### OBS-1 — Backup workflow reports success on total failure — CRITICAL (ops)
- **Evidence:** see SG-4. Run 27250555810: `pg_dump: error: connection … failed` →
  step green; `Backup size: 20 bytes` → verify green; artifact 196 bytes.
- **Root cause:** (a) `secrets.DATABASE_URL` undefined → empty env var;
  (b) `pg_dump … | gzip` without `pipefail` masks the dump's exit code
  (GitHub's default `bash -e {0}` shell does NOT enable pipefail);
  (c) `[ ! -s "$FILE" ]` passes on a 20-byte empty-gzip header.
- **Proposed fix:** add repo secret; `shell: bash` (or explicit
  `set -o pipefail`); minimum-size gate (e.g. fail < 100 KB); failure
  notification. Then one verified multi-MB artifact = evidence to close SG-4.
- **Regression guard:** post-run size assertion + a VERIFICATION.md line that
  checks the latest `db-backup-*` artifact exceeds the floor.

### OBS-2 — Stale Render-era GitHub secret — LOW (hygiene)
- **Evidence:** `gh secret list` → `RENDER_DEPLOY_HOOK_URL` (2026-03-28) still
  present; platform migrated to Vercel and Render was removed.
- **Proposed fix:** OWNER deletes the secret (cannot be done read-only here).

### OBS-3 — Release observability secrets absent from CI — HIGH (covered under SG-5/SG-8)
- **Evidence:** repo Actions secrets lack `SENTRY_DSN` (Flutter release) ;
  portal Vercel env lacks `VITE_POSTHOG_KEY`. Net effect: zero crash reports
  from shipped APKs, zero product analytics from the portal.
- **Proposed fix:** two owner key-drops, both keys already exist (Sentry DSN is
  in Vercel backend env; PostHog project token is `phc_…YcK` on project 418139).

---

## Status counts (31 register items)

| measured_status | count | ids |
|---|---|---|
| CLOSED-since | 10 | SG-3, SG-6, SG-10, SG-16, SG-21, SG-22, SG-23, SG-24, SD-3, SD-6 |
| PARTIALLY-DONE | 10 | SG-1, SG-2, SG-8, SG-9, SG-11, SG-12, SG-13, SG-17, SG-19, SG-25 |
| STILL-OPEN | 5 | **SG-4 (CRITICAL)**, SG-5, SG-7, SG-18, SG-20 (valid deferral) |
| EXTERNAL-OWNER-STEP | 6 | SG-14, SG-15, SD-1, SD-2, SD-4, SD-5 |

Register accuracy: of the 22 items documented DONE/CLOSED, only 10 measure
CLOSED-since; 3 documented-DONE items are materially false (SG-4 backups empty,
SG-7 widget absent, SG-18 unwired); SG-13 is stale in the opposite direction
(documented OPEN, mostly built). Single highest-leverage owner action: add
`DATABASE_URL` to GitHub Actions secrets today.
