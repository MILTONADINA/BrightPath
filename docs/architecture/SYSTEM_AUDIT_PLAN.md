# BrightPath: System Integrity Audit Plan

> Must be completed before Phase 9 (Flutter) begins.
> Every layer of the system must be verified, not assumed correct.
> "Best of best" means no layer is untouched, no assumption is unverified.
> Date: 2026-03-21

---

## System Layer Map

Every production SaaS has these layers. Each must be audited:

```
┌─────────────────────────────────────────────────────────┐
│  L1: DATABASE (396 tables, 36 migrations)               │
│    Schema, RLS, tenant isolation, indexes, integrity     │
├─────────────────────────────────────────────────────────┤
│  L2: BACKEND SERVICES (71 services, 67 controllers)     │
│    Query scoping, business logic, error handling         │
├─────────────────────────────────────────────────────────┤
│  L3: API BOUNDARY (646 endpoints, 60 DTOs)              │
│    Validation, pagination, auth guards, rate limiting    │
├─────────────────────────────────────────────────────────┤
│  L4: EDGE FUNCTIONS (69 Supabase functions)              │
│    Auth, input validation, secrets, tenant scoping       │
├─────────────────────────────────────────────────────────┤
│  L5: FRONTEND (610 components, 506 pages, 302 hooks)    │
│    Build, tests, routing, error handling, a11y           │
├─────────────────────────────────────────────────────────┤
│  L6: OFFLINE/PWA (service worker, IndexedDB, sync)      │
│    Registration, caching, offline render, sync queue     │
├─────────────────────────────────────────────────────────┤
│  L7: AUTH & SECURITY (JWT, guards, MFA, CORS, headers)  │
│    End-to-end auth flow, token refresh, MFA, CSRF        │
├─────────────────────────────────────────────────────────┤
│  L8: CI/CD & INFRASTRUCTURE (12 workflows, Docker)      │
│    Pipelines working, env isolation, deployment config   │
├─────────────────────────────────────────────────────────┤
│  L9: BUSINESS LOGIC (grades, fees, attendance, reports)  │
│    Calculations correct, workflows complete, edge cases  │
├─────────────────────────────────────────────────────────┤
│  L10: PERFORMANCE & MONITORING                           │
│    Query speed, bundle size, memory, error tracking      │
└─────────────────────────────────────────────────────────┘
```

---

## L1: DATABASE AUDIT

### A1.1: RLS Coverage (Critical)
- **Problem:** 49 of 396 tables lack RLS.
- Enable RLS on all 49 tables via migration
- Create appropriate policies per table category:
  - Tables with `tenant_id`: `USING (tenant_id = get_user_tenant_id() OR is_platform_admin())`
  - Tables with FK to tenant-scoped parent: policy via JOIN
  - User-scoped tables (user_id only): `USING (user_id = auth.uid())`
  - Platform/reference tables: `USING (true)` for SELECT, `USING (is_platform_admin())` for INSERT/UPDATE/DELETE
- **Verify:** `SELECT count(*) FROM pg_tables WHERE schemaname='public' AND rowsecurity=false` = 0

### A1.2: tenant_id Gaps (Critical)
- **Problem:** 56 tables lack tenant_id. ~20 are legitimate (platform/reference). ~20 need it added.
- Add tenant_id to transactional tables that get scoping only through FK chains
- Backfill from parent table, add NOT NULL constraint, add index

### A1.3: Index Coverage (High)
- Verify indexes exist for common query patterns:
  - Every `tenant_id` column has an index
  - Every `updated_at` column has an index (for delta sync)
  - Every FK column has an index
  - Composite indexes for frequent query combinations (tenant_id + status, tenant_id + date)
- Query: `SELECT * FROM pg_stat_user_indexes WHERE idx_scan = 0` to find unused indexes
- Query: `SELECT * FROM pg_stat_user_tables WHERE seq_scan > idx_scan` to find tables needing indexes

### A1.4: Migration Consistency (Medium)
- Verify all 36 migrations are applied: `SELECT * FROM supabase_migrations.schema_migrations ORDER BY version`
- Verify migrations are idempotent (re-runnable without error)
- Verify no manual schema changes exist outside migrations

---

## L2: BACKEND SERVICE AUDIT

### A2.1: Tenant Scoping in Every Query (Critical)
- For each of 71 service files, audit every Prisma query:
  - Does `findMany` include `where: { tenant_id }`?
  - Does `findFirst` include tenant_id?
  - Does `$queryRaw` parameterize tenant_id?
  - Is tenant_id derived from the authenticated user (JWT), NOT from request body?
- **Deliverable:** Checklist CSV: service, method, has_tenant_filter (yes/no)
- **Fix:** Add tenant_id WHERE clause to every unscoped query

### A2.2: Error Handling in Services (High)
- Does every service method handle:
  - Record not found → proper 404 with DomainException?
  - Permission denied → proper 403?
  - Validation failure → proper 400?
  - Database constraint violation → proper error (not raw Prisma error)?
- Check for `throw new Error(...)` (should be `throw new DomainException(...)`)

### A2.3: Business Logic Correctness (High)
- **Grade calculation:** Does GradesService.calculateStudentAverage() produce correct weighted averages?
- **Fee computation:** Does FinanceService correctly calculate balances, partial payments, overpayments?
- **Attendance stats:** Do percentages account for excused absences, late arrivals?
- **Report cards:** Does ReportCardsService aggregate correctly across subjects and terms?
- **Entitlements:** Does EntitlementsService correctly enforce plan limits?
- Verify with unit tests or manual calculation against seed data

---

## L3: API BOUNDARY AUDIT

### A3.1: Pagination on All List Endpoints (High)
- For every GET endpoint that returns an array:
  - Add PaginationQueryDto as @Query() parameter
  - Add `take: limit` to Prisma query (max 100)
  - Return paginated response format
- **Verify:** `grep -r 'findMany' backend/src/ --include='*.ts' | grep -v 'take:'` should return 0

### A3.2: DTO Validation Completeness (High)
- For each of 60 DTO files:
  - Does every field have a class-validator decorator?
  - Are string fields length-limited (@MaxLength)?
  - Are numeric fields range-limited (@Min/@Max)?
  - Are UUID fields validated (@IsUUID)?
- Check: no DTO field has only @ApiProperty without validation

### A3.3: Response Format Consistency (Medium)
- Does every endpoint return `{ success, data, meta }` format?
- Does the ResponseInterceptor handle all cases (array, object, null, error)?
- Are error responses consistently structured?

### A3.4: Rate Limiting Verification (Medium)
- Test: send 6 requests to login in 1 minute → 6th should return 429
- Test: send 121 requests to any endpoint in 1 minute → should throttle
- Verify rate limit headers in response (X-RateLimit-Limit, X-RateLimit-Remaining)

---

## L4: EDGE FUNCTION AUDIT

### A4.1: Edge Function Security (Medium)
- For each of 69 functions, check:
  - Does it verify the Authorization header (JWT)?
  - Does it validate input (body parameters)?
  - Does it use service_role_key properly (not exposed)?
  - Does it scope operations by tenant?
  - Does it handle errors (try/catch, proper HTTP status codes)?
- **Deliverable:** Security checklist per function

### A4.2: Payment Webhook Verification (High)
- M-Pesa webhook: does it verify Safaricom callback signature?
- Stripe webhook: does it verify Stripe signature?
- Airtel/MTN webhooks: do they verify signatures?
- Are webhook endpoints rate-limited?
- Do they handle duplicate callbacks (idempotent)?

---

## L5: FRONTEND AUDIT

### A5.1: Test Execution (High)
- Run `npm test` — how many of 104 test files pass after Phases 1-8 changes?
- Fix failures caused by our changes (import paths, API URL changes, etc.)
- **Target:** 100% test pass rate

### A5.2: Build + Bundle Analysis (Medium)
- Frontend bundle size check: is initial JS < 500KB?
- Are all 506 pages lazy-loaded?
- Any duplicate dependencies in the bundle?
- `npx vite-bundle-visualizer` to identify heavy chunks

### A5.3: Route Guard Verification (High)
- Does ProtectedRoute actually redirect unauthenticated users?
- Does RBACRoute actually check roles?
- Are there any routes accessible without authentication that should be protected?
- Test: navigate to /admin/dashboard without auth → should redirect to /auth

### A5.4: Error Boundary Coverage (Medium)
- Does every page have an error boundary?
- Does the global ErrorBoundary catch and display errors gracefully?
- What happens when an API call fails on each page?

### A5.5: Accessibility (Medium)
- Run `npm run test:a11y` — do accessibility tests pass?
- Are all interactive elements keyboard-navigable?
- Do all images have alt text?
- Is color contrast sufficient (WCAG AA minimum)?

---

## L6: OFFLINE/PWA AUDIT

### A6.1: Service Worker Functionality (Medium)
- Build production bundle, serve locally
- Test: does SW register successfully?
- Test: go offline → does cached page render?
- Test: perform action offline → does it queue?
- Test: go online → does queued action sync?

### A6.2: IndexedDB Stores (Medium)
- Are the 3 IndexedDB implementations consolidated? (Phase 5 deferred this)
- Do the stores have correct schemas?
- Is data cleared on logout (tenant isolation)?

---

## L7: AUTH & SECURITY AUDIT

### A7.1: Real MFA Implementation (High)
- Replace MOCK_SECRET with otplib TOTP
- QR code generation for setup
- Backup codes (10, hashed)
- Test full flow: setup → login with code → backup code → disable

### A7.2: End-to-End Auth Flow Test (Critical)
- Test: signup → email verification → login → JWT issued → API call succeeds
- Test: JWT expires → refresh → new JWT → API call succeeds
- Test: invalid JWT → 401
- Test: valid JWT, wrong role → 403
- Test: valid JWT, wrong tenant → 403
- Test: impersonation start → logs created → impersonation end

### A7.3: CORS Verification (Medium)
- Test: request from allowed origin → succeeds
- Test: request from disallowed origin → blocked
- Test: does the Flutter app's origin work? (will need `*` or specific mobile origin)

### A7.4: Secrets in Git History (Critical)
- `git log --all -p | grep -i "secret\|password\|api_key\|private_key"` — any real secrets ever committed?
- Check if .env files were ever committed (should be in .gitignore)
- Check .env.example doesn't contain real values

### A7.5: Dependency Vulnerabilities (High)
- `npm audit` — any critical/high vulnerabilities?
- `cd backend && npm audit`
- Are outdated packages with known CVEs in use?

---

## L8: CI/CD & INFRASTRUCTURE AUDIT

### A8.1: CI Pipeline Verification (Medium)
- Do all 12 GitHub workflows still work after our changes?
- Does `ci-comprehensive.yml` pass with current code?
- Does `ci-simple.yml` pass?
- Does the security scan workflow find issues?

### A8.2: Docker Configuration (Medium)
- Does the Dockerfile build successfully?
- Does docker-compose.yml start all services?
- Is the Docker image size reasonable?
- Are environment variables properly injected at runtime?

### A8.3: Environment Isolation (High)
- Are dev/staging/production environments properly separated?
- Can a frontend build accidentally point to production Supabase?
- Are backend secrets properly scoped per environment?

---

## L9: BUSINESS LOGIC AUDIT

### A9.1: Grade Calculation Verification (High)
- Test: create assessment with weight 30%, enter grades, verify weighted average
- Test: multiple assessments per term, verify term average is correct
- Test: GPA calculation against expected values
- Test: report card generation produces correct data

### A9.2: Financial Calculation Verification (High)
- Test: create fee structure → generate invoices → verify amounts
- Test: partial payment → verify remaining balance
- Test: overpayment → verify credit handling
- Test: M-Pesa STK push → callback → payment recorded correctly
- Test: payment plan installments sum to total

### A9.3: Attendance Logic (Medium)
- Test: mark all present → attendance rate = 100%
- Test: mark 5 absent out of 50 → rate = 90%
- Test: excused absence handling
- Test: late arrival handling

### A9.4: Entitlements & Quotas (High)
- Test: tenant on "Basic" plan → cannot exceed student limit
- Test: upgrade plan → limits increase
- Test: usage counter increments correctly
- Test: quota exceeded → proper error returned

---

## L10: PERFORMANCE AUDIT

### A10.1: Database Query Performance (Medium)
- Enable query logging, run common operations, check for:
  - Sequential scans on large tables (should use indexes)
  - N+1 queries (missing includes/joins)
  - Queries taking > 100ms
- Fix with indexes or query optimization

### A10.2: API Response Time Baseline (Medium)
- For each critical endpoint, measure response time:
  - GET /attendance/records (should be < 200ms)
  - GET /grades/student/:id (should be < 200ms)
  - POST /attendance/records/bulk (should be < 500ms)
- Document baselines for future comparison

### A10.3: Frontend Performance (Medium)
- Lighthouse Performance score on key pages
- Initial JS bundle size (target: < 500KB)
- LCP on dashboard page (target: < 2.5s)
- Memory usage over time (no leaks)

---

## L11: CROSS-CUTTING CONCERNS (found during blind spot check)

### A11.1: Data Integrity Checks (High)
- Check for orphaned records (FK references to deleted parents)
- Check for NULL tenant_id on records that should have it
- Check for duplicate entries (same student enrolled twice in same class)
- Check for users with roles in tenants they don't belong to
- Check for invoices with negative amounts or impossible dates

### A11.2: Cross-Tenant Data Leakage Test (Critical)
- Create two test tenants with test data
- Authenticate as user in tenant A
- Attempt to access tenant B's data via:
  - Direct API calls with tenant B's record IDs
  - Manipulating tenant_id in request body
  - SQL injection attempts in query parameters
- **Must return 403 or empty result — never tenant B's data**

### A11.3: Log Sanitization (High)
- Check that error logs don't contain:
  - Passwords or tokens
  - PII (student names, parent phone numbers, medical records)
  - Full stack traces in production mode
- Check that audit logs redact sensitive fields

### A11.4: API Documentation Accuracy (Medium)
- For 10 critical endpoints, compare Swagger spec vs actual behavior:
  - Does the endpoint accept the documented parameters?
  - Does it return the documented response shape?
  - Are error codes documented?
- Fix any mismatches

### A11.5: Concurrent Request Handling (Medium)
- Test: two teachers mark attendance for same class simultaneously → no data corruption
- Test: two admins update same student record → last-write-wins, no crash
- Test: payment callback arrives while user is also checking status → consistent state

### A11.6: i18n/Localization Verification (Medium)
- Are all 7 language files present (en, fr, sw, ar, ha, yo, am)?
- Do key screens render correctly in each language?
- Does RTL layout work for Arabic?
- Are date/currency formats locale-aware?

### A11.7: Backup & Recovery (High)
- Is Supabase automatic backup configured?
- Can a point-in-time recovery be performed?
- Is there a documented disaster recovery procedure?
- Has a restore ever been tested?

---

## Execution Order

```
CRITICAL (must complete first — blocks Flutter):
  A1.1 → A1.2 → A2.1 → A7.2 → A7.4 → A11.2

HIGH (complete before Flutter release):
  A3.1 → A3.2 → A7.1 → A7.5 → A4.2 → A5.1 → A2.2 → A2.3
  → A9.1 → A9.2 → A9.4 → A8.3 → A11.1 → A11.3 → A11.7

MEDIUM (complete in parallel with early Flutter):
  A1.3 → A1.4 → A3.3 → A3.4 → A4.1 → A5.2 → A5.3 → A5.4 → A5.5
  → A6.1 → A6.2 → A7.3 → A8.1 → A8.2 → A9.3 → A10.1 → A10.2 → A10.3
  → A11.4 → A11.5 → A11.6
```

---

## Summary

| Layer | Audits | Batches | Effort | Priority |
|-------|--------|---------|--------|----------|
| L1: Database | A1.1-A1.4 | 4 | 3-4 days | Critical+High |
| L2: Backend Services | A2.1-A2.3 | 3 | 4-5 days | Critical+High |
| L3: API Boundary | A3.1-A3.4 | 4 | 3-4 days | High+Medium |
| L4: Edge Functions | A4.1-A4.2 | 2 | 2-3 days | Medium+High |
| L5: Frontend | A5.1-A5.5 | 5 | 3-4 days | High+Medium |
| L6: Offline/PWA | A6.1-A6.2 | 2 | 1 day | Medium |
| L7: Auth & Security | A7.1-A7.5 | 5 | 3-4 days | Critical+High |
| L8: CI/CD & Infra | A8.1-A8.3 | 3 | 2 days | Medium+High |
| L9: Business Logic | A9.1-A9.4 | 4 | 3-4 days | High |
| L10: Performance | A10.1-A10.3 | 3 | 2-3 days | Medium |
| L11: Cross-Cutting | A11.1-A11.7 | 7 | 4-5 days | Critical+High+Medium |
| **Total** | | **42** | **~31-42 days** | |

### Critical Path (blocks Flutter): A1.1, A1.2, A2.1, A7.2, A7.4, A11.2 = ~8 days
### High Priority (before Flutter release): +18 batches = ~17 days
### Medium (parallel with Flutter): +16 batches = ~12 days
### Medium (can parallel with Flutter dev): +13 batches = ~10 days
