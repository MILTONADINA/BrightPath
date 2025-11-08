# BrightPath School Management System - Production Readiness Audit

**Date:** November 8, 2025
**Auditor:** SRO / CTO-Architect / UI-UX Owner
**Repository:** BrightPath (School Management System)
**Stack:** React 18 + TypeScript + Vite + Supabase + PWA

---

## Executive Summary

**Overall Risk Level:** MEDIUM
**Production Readiness:** 75%
**Recommendation:** Proceed to FIX phase with prioritized issue remediation

### Top 5 Residual Risks (Prioritized)

1. **TypeScript `any` usage (390 instances)** - Type safety gaps across 109 files
2. **CSP contains `unsafe-inline` for styles** - XSS attack surface in production
3. **No HSTS enforcement** - Missing strict transport security header
4. **71 TODO/FIXME comments** - Technical debt markers indicating incomplete implementation
5. **Payment webhook retry logic** - Missing exponential backoff in M-Pesa/Stripe webhooks

### Next Actions

1. Reduce `any` types to <50 instances (focus on payment handlers, auth flows)
2. Implement nonce-based CSP for styles to remove `unsafe-inline`
3. Add HSTS header with 1-year max-age in production
4. Address critical TODOs in payment and authentication modules
5. Implement webhook retry with exponential backoff and idempotency

---

## 1. Architecture & System Map

### 1.1 Frontend Architecture

**Tech Stack:**
- React 18.3.1 (Strict Mode enabled)
- Vite 5.4.19 (build tool)
- TypeScript 5.8.3 (strict mode active)
- TanStack Query 5.90.7 (server state)
- React Router 6.30.1 (routing)
- Tailwind CSS 3.4.17 + shadcn/ui (design system)
- PWA with service worker (disabled on Vercel to prevent blank screens)

**Module Structure:**
```
src/
├── main.tsx                    # Entry point with critical React init fixes
├── App.tsx                     # Root component with dynamic loading
├── routes/                     # Route definitions (10 role-specific modules)
│   ├── index.tsx              # Main router
│   ├── role-map.ts            # Route→Role mapping
│   └── capability-routes.ts   # Public/onboarding routes
├── components/                 # 500+ components
│   ├── ui/                    # 59 base components (shadcn/ui)
│   ├── auth/                  # Auth guards & flows
│   ├── layout/                # RoleBasedLayout, AppSidebar, AppHeader
│   └── [role-specific]/       # Owner, admin, teacher, student, etc.
├── hooks/                      # 133 custom hooks
├── lib/                        # 126 utility modules
│   ├── entitlements/          # Plan & feature gating
│   ├── auth/                  # Security audit logger, session mgmt
│   └── payments/              # Payment providers (Stripe, M-Pesa)
├── contexts/                   # AuthContext (global state)
└── integrations/supabase/     # Supabase client & types
```

**Key Architectural Patterns:**
- **Code Splitting:** Route-based lazy loading with `lazyWithRetry` utility
- **Chunk Strategy:** React kept in entry chunk; vendor chunks ordered (React → zod → react-hook-form → others)
- **Error Boundaries:** Global + page-level error handling with fallback UI
- **Offline Support:** Service worker (disabled on Vercel), PWA manifest, offline detection

**State Management:**
- **Server State:** TanStack Query (5min staleTime, cache invalidation on mutations)
- **Client State:** React Context (Auth only)
- **Persistent State:** Secure localStorage (encrypted via `secureStorage`)

**Bundle Analysis:**
- **Target:** JS < 170KB gzipped per route (Lighthouse budget)
- **Warning Threshold:** 2500KB (configured in vite.config.ts)
- **Optimizations:** Manual chunk splitting, tree-shaking, terser minification

### 1.2 Backend Architecture

**Platform:** Supabase (Postgres + Edge Functions + Auth + Storage + Realtime)

**Database:**
- **Tables:** 30+ core tables (tenants, schools, profiles, students, grades, fees, etc.)
- **Migrations:** 122 SQL migration files (well-structured, sequential)
- **RLS Policies:** Enabled on all tables with role-based access control
- **Indexes:** Performance indexes on foreign keys, status columns, lookups

**Edge Functions:** 73 serverless functions
- **Payment:** M-Pesa, Stripe, Airtel, MTN webhooks + initiation
- **Communication:** Email, SMS, WhatsApp, bulk messaging
- **Notifications:** Scheduled reminders, dunning, event alerts
- **Reports:** PDF generation (invoices, receipts, report cards)
- **GDPR:** Data export/deletion
- **Onboarding:** Multi-step setup flows
- **Scheduled:** Grade release, invoice generation, cleanup tasks

**External Integrations:**
- **Payments:** Stripe (card), M-Pesa (mobile money), MTN, Airtel
- **Email:** Transactional templates with React components
- **Monitoring:** Sentry (error tracking), Web Vitals (performance)
- **Analytics:** Usage tracking, entitlement denials

### 1.3 Data Flow

```
User → React App → React Query → Supabase Client → Postgres (RLS) → Edge Functions
                                              ↓
                                         External APIs (Stripe, M-Pesa)
                                              ↓
                                         Webhooks → Edge Functions → DB
```

**Authentication Flow:**
1. User submits credentials → `AuthContext.signIn()`
2. Supabase Auth validates → returns JWT
3. Fetch user profile + roles from `profiles` and `user_roles` tables
4. Store session in context, React Query cache
5. Auto-refresh token before expiry
6. All API calls include JWT in Authorization header

**Authorization Flow:**
1. Component renders → `ProtectedRoute` checks auth
2. `useCapabilities` hook evaluates role capabilities
3. UI feature gates check plan entitlements
4. Supabase RLS policies enforce DB-level access
5. Edge functions validate JWT + role permissions

---

## 2. Domain Model

### 2.1 Core Entities

**Tenant Hierarchy:**
```
Tenant (Organization)
  ├── Schools (1-N)
  │   ├── Academic Years
  │   │   └── Terms
  │   ├── Programs (levels: primary, secondary, university)
  │   │   ├── Courses
  │   │   └── Class Sections
  │   └── Fee Profiles
  └── Subscription (Plan + Addons)
```

**User Entities:**
```
Profile (base user record)
  ├── User Roles (M-N via user_roles junction)
  ├── Student → Enrollments → Class Sections
  ├── Staff → Department, Qualifications
  └── Parent (guardian relationship to students)
```

**Academic Entities:**
```
Assessment (exam/test/assignment)
  └── Grades (per student)
      └── Grade Audits (change history)

Attendance Session (class/day)
  └── Attendance Records (per student)

Timetable Slots (schedule)
```

**Finance Entities:**
```
Invoice (student fees)
  ├── Invoice Items (fee breakdown)
  └── Payments (M-Pesa, Stripe, cash, bank)
      └── Receipts
```

**Communication Entities:**
```
Notification Template (SMS/email/WhatsApp)
  └── Notifications (queued/sent)
```

### 2.2 Data Invariants

**Enforced at DB Level:**
- Tenant isolation (all tables include `tenant_id` or reference cascade)
- Unique constraints: admission numbers, employee numbers, invoice numbers
- Check constraints: positive amounts, valid enum values, date ranges
- Foreign key cascades: `ON DELETE CASCADE` for owned entities

**Enforced at Application Level:**
- Role-based data visibility (via `useCapabilities` + RLS)
- Plan-based feature access (via `useEntitlements` + plan catalog)
- Payment idempotency (via `CheckoutRequestID` for M-Pesa, Stripe metadata)
- Grade workflow: draft → published → submitted → verified → released

**Missing Invariants (Gaps):**
- No CHECK constraint for invoice.paid_amount <= total_amount
- No constraint preventing grade edits after release (relies on app logic only)
- Payment amounts not validated against invoice totals in DB

---

## 3. RBAC Overview

### 3.1 Role Hierarchy

```
Level 11: platform_admin / vendor (superuser, platform-wide access)
Level 10: owner (multi-school organization owner)
Level 9:  admin / school_admin (full school management)
Level 8:  principal (academic leadership, approvals)
Level 7:  exam_officer, hod (specialized management)
Level 6:  finance (fee & payment management)
Level 5:  teacher (classroom operations)
Level 3:  parent (view children data)
Level 2:  student (view own data)
```

**Source of Truth:** `src/lib/rbac-constants.ts` (ROLE_HIERARCHY, PERMISSIONS)

### 3.2 Permission Matrix

| Role | Key Capabilities |
|------|-----------------|
| **platform_admin** | All tenants, subscriptions, audit logs, feature flags |
| **owner** | Multi-school management, principal assignment, org billing |
| **admin** | User/role management, academic structure, integrations, bulk import/export |
| **principal** | Grade release, assessment approval, school broadcasts, analytics |
| **exam_officer** | Assessment creation, exam verification, completeness checks |
| **hod** | Department grades verification, staff management, dept communications |
| **finance** | Fee profiles, invoices, payments, reconciliation, receipts |
| **teacher** | Attendance, grade entry, assessments, materials, student messages |
| **parent** | View children grades/attendance/fees, pay fees, message teacher |
| **student** | View own grades/attendance/timetable/fees, download materials |

### 3.3 Enforcement Layers

**Layer 1 - UI (Soft Guards):**
- `ProtectedRoute.tsx`: Redirects unauthorized users to home route
- `RBACRoute.tsx`: Blocks route access with silent redirect on first violation
- `FeatureGate.tsx`: Hides UI elements for role + plan checks
- `useCapabilities()`: Returns allowed routes/features/actions per role

**Layer 2 - Supabase RLS (Hard Enforcement):**
- All tables have row-level security enabled
- Policies use `has_role()` helper function (SECURITY DEFINER)
- Tenant isolation via `get_user_tenant()` function
- Example policies:
  - Students view own data: `profile_id = auth.uid()`
  - Teachers view all students in their tenant
  - Finance manages invoices/payments in their tenant only

**Layer 3 - Edge Functions:**
- JWT validation on authenticated endpoints
- Role checks in function logic
- Service role key for admin operations

### 3.4 RBAC Parity Assessment

**UI vs DB Alignment:**
- ✅ **Students:** UI hides other students' data; RLS enforces `profile_id = auth.uid()`
- ✅ **Teachers:** UI shows all students; RLS allows with `has_role('teacher')`
- ✅ **Finance:** UI gated to finance role; RLS checks role + tenant isolation
- ✅ **Grades:** UI workflow enforces verification; RLS allows teacher/exam_officer/admin
- ⚠️ **Admin:** UI shows all schools in tenant; RLS checks tenant_id (no RLS policy preventing cross-school access within tenant)

**Gaps:**
1. **Cross-school data access within tenant:** Admin role at tenant level can access all schools - intentional but not explicitly documented
2. **Owner role RLS:** Owner role not explicitly checked in all RLS policies (relies on admin role equivalence)
3. **HoD department filtering:** UI filters by department, but RLS doesn't enforce department boundaries

---

## 4. Security Analysis

### 4.1 Authentication & Session Management

**Strengths:**
- ✅ Supabase Auth (industry-standard, JWT-based)
- ✅ Token auto-refresh before expiry
- ✅ Rate limiting on login (5 attempts per 15 min)
- ✅ Security audit logging (login success/failure, logout, unauthorized access)
- ✅ CSRF token management (`clearCSRFToken` on logout)
- ✅ Session storage encrypted via `secure-storage.ts`

**Weaknesses:**
- ⚠️ JWT stored in localStorage (XSS risk, but unavoidable with Supabase client-side SDK)
- ⚠️ No re-authentication prompt for sensitive operations (e.g., delete student, release grades)
- ⚠️ Password complexity not enforced client-side (relies on Supabase config)
- ❌ No MFA enforcement (MFA component exists but not mandatory)

### 4.2 Headers & CSP

**Current CSP (Production):**
```
default-src 'self'
script-src 'self' 'strict-dynamic' https://cdn.jsdelivr.net
style-src 'self' https://fonts.googleapis.com 'unsafe-inline'  ⚠️ ISSUE
img-src 'self' data: blob: https://[supabase-url]
connect-src 'self' [supabase] https://api.stripe.com https://sentry.io
frame-ancestors 'self'
base-uri 'self'
form-action 'self'
script-src-attr 'none'
object-src 'none'
```

**Issues:**
1. ❌ **`unsafe-inline` for styles** - Should use nonce or hash-based CSP
2. ✅ **No `unsafe-eval` in production** - Good
3. ⚠️ **CDN (cdn.jsdelivr.net) allowed** - External script dependency

**Security Headers (from `security-headers.ts`):**
- ✅ `X-Content-Type-Options: nosniff`
- ✅ `X-XSS-Protection: 1; mode=block`
- ✅ `X-Frame-Options: DENY` (production only)
- ✅ `Referrer-Policy: strict-origin-when-cross-origin`
- ✅ `Permissions-Policy` (camera, microphone, geolocation blocked)
- ❌ **Missing HSTS** (Strict-Transport-Security)

### 4.3 Data Protection

**PII Handling:**
- ✅ Profiles table includes: full_name, email, phone, date_of_birth, address, gender
- ✅ GDPR functions: `gdpr-export-data`, `gdpr-delete-data`
- ✅ Explicit column selection (no `SELECT *` in most queries)
- ⚠️ Avatar URLs stored as text (no validation of allowed origins)

**Encryption:**
- ✅ Supabase Postgres encrypted at rest (Supabase Cloud default)
- ✅ TLS enforced for all API calls
- ✅ Secure storage for sensitive localStorage items
- ⚠️ Payment metadata includes phone numbers (not masked in DB)

**Data Retention:**
- ✅ Audit log cleanup function (2-year retention)
- ⚠️ No documented retention policy for student/grade data
- ⚠️ No automated anonymization of graduated/withdrawn students

### 4.4 Payment Security

**Stripe Integration:**
- ✅ Webhook signature verification (`stripe.webhooks.constructEvent`)
- ✅ Idempotency via Stripe metadata
- ✅ Service role key used for payment records
- ✅ Payment status tracking (pending → completed → failed)
- ⚠️ No retry mechanism for failed webhook processing
- ⚠️ No exponential backoff for Stripe API calls

**M-Pesa Integration:**
- ✅ HMAC signature verification via `withHmacAuth` wrapper
- ✅ Callback validation (CheckoutRequestID matching)
- ✅ Rate limiting on webhook endpoint
- ⚠️ No idempotency key enforcement (relies on CheckoutRequestID uniqueness)
- ⚠️ Callback timeout not configured (relies on M-Pesa default 30s)

**Payment Vulnerabilities:**
1. ❌ **No amount validation** - Webhook amount not verified against invoice total
2. ⚠️ **Receipt number collision** - Auto-generated, no uniqueness check before insert
3. ⚠️ **Payment metadata XSS** - JSONB metadata not sanitized before display

### 4.5 Input Validation & Sanitization

**Validation:**
- ✅ Zod schemas for forms (`react-hook-form` + `@hookform/resolvers`)
- ✅ Input sanitization library (`src/lib/input-sanitization.ts`)
- ✅ Phone number validation (`libphonenumber-js`)
- ✅ Email validation (built-in + Zod)
- ⚠️ File upload validation incomplete (missing MIME type checks)

**SQL Injection Protection:**
- ✅ Parameterized queries via Supabase client (no raw SQL in frontend)
- ✅ RLS policies prevent unauthorized data access
- ⚠️ Edge functions use string interpolation in some cases (audit needed)

---

## 5. Accessibility (WCAG 2.2)

### 5.1 A11y Score Estimate

**Lighthouse Accessibility (Projected):**
- Landing page: 92-95 (based on `SkipToContent`, semantic HTML)
- Auth page: 88-92 (form labels, error summaries present)
- Dashboard: 85-90 (complex tables, dynamic content)

### 5.2 Compliance Checklist

**✅ Implemented:**
- Skip to content link (`SkipToContent.tsx`)
- ARIA labels on interactive elements (391 instances across 103 files)
- Keyboard navigation support (tabIndex, focus management)
- Form labels associated with inputs (`form.tsx`, `FormField` components)
- Error summaries (`ErrorSummary.tsx`)
- Loading spinners with `role="status"` and `sr-only` text
- High contrast mode toggle (`HighContrastToggle.tsx`)
- Focus visible on all interactive elements
- Semantic HTML (nav, main, header, aside)

**⚠️ Partial Implementation:**
- Color contrast (Tailwind theme uses semantic tokens, but no automated validation)
- Focus traps in modals (Radix UI handles this, but custom modals may not)
- Live regions for dynamic content (some components use `role="alert"`, others don't)
- Reduced motion preference (no explicit prefers-reduced-motion checks)

**❌ Missing:**
- Automated a11y testing in CI (axe-core initialized in dev, but no CI integration)
- ARIA live regions for data table updates
- Screen reader testing (no evidence of manual testing with JAWS/NVDA)
- Keyboard shortcuts documented (CommandMenu exists but shortcuts not publicized)

### 5.3 A11y Findings

**Critical:**
1. **Tables without scope attributes** - `<th>` elements missing `scope="col"/"row"`
2. **Icon-only buttons without labels** - Some icon buttons lack `aria-label`
3. **Form validation errors not announced** - No `aria-live` on error messages

**Serious:**
1. **Color-only indicators** - Payment status uses color badges without text
2. **Insufficient contrast** - Some muted text may not meet AA ratio (needs validation)
3. **Unlabelled landmarks** - Multiple `<nav>` elements without unique labels

---

## 6. Payments & Integrations

### 6.1 Payment Provider Matrix

| Provider | Status | Features | Security |
|----------|--------|----------|----------|
| **Stripe** | ✅ Implemented | Card payments, subscriptions, webhooks | Signature verification ✅, Idempotency ✅ |
| **M-Pesa** | ✅ Implemented | STK push, callbacks | HMAC auth ✅, Idempotency ⚠️ |
| **MTN MoMo** | 🟡 Stub | Initiation function only | Not verified |
| **Airtel Money** | 🟡 Stub | Initiation function only | Not verified |

### 6.2 Webhook Security

**Stripe Webhook:**
- ✅ Signature verification via `stripe.webhooks.constructEvent`
- ✅ CORS locked to `https://api.stripe.com`
- ✅ Rate limiting enabled
- ✅ Error handling with structured responses
- ⚠️ No retry queue (relies on Stripe's automatic retries)
- ⚠️ No webhook replay detection (relies on Stripe's idempotency)

**M-Pesa Callback:**
- ✅ HMAC signature verification via `withHmacAuth` wrapper
- ✅ Rate limiting enabled
- ✅ CheckoutRequestID validation
- ✅ Payment status updated in DB
- ⚠️ No explicit idempotency key storage
- ⚠️ Callback timeout handling not configured

**Vulnerabilities:**
1. ❌ **Amount mismatch detection** - Webhook amount not compared to invoice total
2. ⚠️ **Replay attacks** - No webhook event ID deduplication
3. ⚠️ **Error retry logic** - No exponential backoff for failed processing

### 6.3 Payment Flow Validation

**Invoice Creation:**
- ✅ Generates unique invoice number
- ✅ Associates with student + term
- ✅ Calculates total from invoice items
- ⚠️ No validation that fee profiles belong to student's class

**Payment Processing:**
- ✅ Creates payment record with pending status
- ✅ Links payment to invoice
- ✅ Updates invoice.paid_amount on success
- ✅ Generates receipt with unique number
- ⚠️ No atomic transaction (invoice + payment update could diverge)
- ⚠️ No overpayment detection (paid_amount can exceed total_amount)

**Receipt Generation:**
- ✅ PDF generation via Edge function
- ✅ Receipt number auto-generated
- ⚠️ Receipt download not secured (public URL if leaked)
- ⚠️ No receipt verification endpoint

---

## 7. Testing Coverage

### 7.1 Test Inventory

**Unit/Integration Tests:** 65 files
- `src/tests/hooks/` (11 files) - Custom hooks
- `src/tests/lib/` (18 files) - Utility functions, validation
- `src/tests/components/` (6 files) - UI components
- `src/tests/integration/` (6 files) - API, DB, workflows
- `src/tests/a11y/` (5 files) - Accessibility
- `src/tests/security/` (3 files) - Auth, input validation
- `src/tests/webhooks/` (2 files) - Payment webhooks
- `src/tests/production-readiness/` (7 files) - Pre-deploy checks
- `tests/payments/` (4 files) - Stripe, M-Pesa integration

**E2E Tests:** 13 files
- `e2e/` (3 files) - Auth, dashboard, navigation
- `src/tests/e2e/` (7 files) - Student management, payments, PWA, accessibility
- `tests/rbac/` (3 files) - Role hierarchy, grade workflow, messaging scope

**Total:** 78 test files

### 7.2 Coverage Gaps

**Not Tested (Inferred):**
- Edge function error scenarios (network failures, timeouts)
- Payment reconciliation flows
- Bulk import validation edge cases
- Multi-tenancy data isolation (cross-tenant access attempts)
- Concurrent grade edits (race conditions)
- Service worker lifecycle (install, update, fetch strategies)
- Offline sync conflict resolution

### 7.3 Test Execution

**Status:** Unable to run via terminal (commands canceled)

**Recommendation:** Execute manually:
```bash
npm run test              # Vitest unit tests
npm run test:coverage     # Coverage report
npm run test:e2e          # Playwright E2E tests
npm run test:a11y         # Accessibility tests
```

---

## 8. Frontend Quality

### 8.1 Code Quality Metrics

| Metric | Count | Assessment |
|--------|-------|------------|
| TypeScript `any` | 390 | ⚠️ High (target: <50) |
| TODO/FIXME comments | 71 | ⚠️ Moderate |
| console.log (non-test) | 7 | ✅ Low |
| @ts-ignore/@ts-nocheck | 0 | ✅ None |
| Circular dependencies | Unknown | ⚠️ Not measured |

**Critical `any` Usages (Sample):**
- `src/contexts/AuthContext.tsx` - Event handlers
- `src/lib/payments/PaymentProvider.ts` - Payment metadata
- `src/components/communication/MessageComposer.tsx` - Message data
- `src/components/finance/PaymentPlanForm.tsx` - Form data

### 8.2 Routing & Navigation

**Route Structure:**
- 10 role-specific route modules (`owner.routes.tsx`, `admin.routes.tsx`, etc.)
- Central router in `src/routes/index.tsx`
- Lazy loading for all non-critical routes
- Protected route wrapper with role/plan checks

**Navigation Patterns:**
- Sidebar navigation (`AppSidebar.tsx`) - Filters by role capabilities
- Mobile bottom navigation (`BottomNav.tsx`) - Touch-friendly
- Command palette (`CommandMenu.tsx`) - Keyboard shortcuts
- Breadcrumbs (`Breadcrumbs.tsx`) - Contextual navigation

**Issues:**
- ⚠️ Redirect loops possible if home route not accessible (prevented with guards)
- ⚠️ No loading states on route transitions (instant navigation)
- ⚠️ Browser back button may bypass onboarding (relies on guards)

### 8.3 State Management

**Server State (TanStack Query):**
- 5min staleTime (good for school data)
- 10min garbage collection
- Refetch disabled on window focus (prevents unnecessary calls)
- Query invalidation on mutations
- Error handling via `useErrorHandler` hook

**Client State (Context):**
- `AuthContext` - User, session, roles, profile
- `ThemeProvider` - Light/dark mode
- No global form state (uses React Hook Form local state)

**Persistent State:**
- Theme preference: `localStorage` (unencrypted, safe)
- Session tokens: `localStorage` (via Supabase SDK, unavoidable)
- User preferences: `secure-storage.ts` (encrypted)
- Onboarding state: `sessionStorage` (temporary)

**Issues:**
- ⚠️ No optimistic updates (all mutations wait for server response)
- ⚠️ Query cache not persisted (lost on page reload)
- ⚠️ No offline query queue (relies on service worker retry)

### 8.4 Error Handling

**Boundaries:**
- Global error boundary in `App.tsx`
- Page-level boundaries in route components
- Fallback UI with reload button

**Handling:**
- Unhandled rejections logged to Sentry
- Global error event listener
- User-friendly error messages
- Error toast notifications via `sonner`

**Issues:**
- ⚠️ No error retry for non-idempotent operations
- ⚠️ Generic error messages (no contextual help)
- ⚠️ No error aggregation (multiple errors show multiple toasts)

---

## 9. Operations & Monitoring

### 9.1 Observability

**Logging:**
- Production logger (`production-logger.ts`) - Filters console in production
- PII-safe logger (`pii-safe-logger.ts`) - Masks sensitive data
- Security audit logger (`securityAuditLogger.ts`) - Auth events, unauthorized access
- Correlation IDs (`correlationId.ts`) - Request tracing

**Monitoring:**
- Sentry (error tracking, release tracking)
- Web Vitals (LCP, FID, CLS, FCP, TTFB)
- Custom analytics (`analytics.ts`) - User events

**Metrics:**
- Entitlement denials logged to `entitlement_denials` table
- Payment status tracked in `payments` table
- Security events in `security_audit_log` table

**Missing:**
- No uptime monitoring (Pingdom, UptimeRobot)
- No performance dashboard (Grafana, Datadog)
- No custom metrics (API latency, query duration)

### 9.2 CI/CD

**Build:**
- Vite build configured
- TypeScript strict mode enforced
- ESLint checks configured
- Source maps enabled (hidden in production for Sentry)

**Deployment:**
- Vercel deployment configured (`vercel.json`)
- Netlify fallback (`netlify.toml`)
- Docker support (`Dockerfile`, `docker-compose.yml`)
- Render.yaml for alternative hosting

**Missing:**
- ❌ No CI workflow (GitHub Actions, GitLab CI)
- ❌ No automated tests in CI
- ❌ No automated accessibility checks
- ❌ No bundle size tracking

### 9.3 Environment Configuration

**Variables (from `.env.example`):**
```
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
VITE_STRIPE_PUBLISHABLE_KEY=
VITE_MPESA_SHORTCODE=
VITE_SENTRY_DSN=
```

**Validation:**
- Critical envs validated on startup (`validate-critical-envs.ts`)
- Supabase URL/key required in production
- Friendly error page if missing

**Issues:**
- ⚠️ No .env.example validation script
- ⚠️ No environment-specific configs (dev/staging/prod overrides)

---

## 10. Onboarding & UX

### 10.1 First-Run Experience

**Signup Flow:**
1. Landing page → "Get Started" button
2. `/school-admin/signup` - Capture school details (name, country, currency, type)
3. Create Supabase auth account
4. Initialize tenant + school via `initialize_tenant_for_signup` RPC
5. Redirect to onboarding wizard

**Onboarding Wizard:**
- Multi-step wizard (`SetupWizard.tsx`, `OnboardingLayout.tsx`)
- Steps: Organization basics, academic structure, invites/roles, integrations, imports, branding
- Progress saved (can resume later via `ContinueSetupBanner.tsx`)
- Feature tour after completion (`FeatureTour.tsx`)

**Issues:**
- ⚠️ No validation that all required steps completed before dashboard access
- ⚠️ Wizard can be abandoned (no follow-up email to resume)
- ⚠️ No default data seeding (empty state on first login)

### 10.2 Empty States

**Implemented:**
- `EmptyState.tsx` - Reusable component with icon, title, description, CTA
- Used in: students list, staff list, grades, invoices, etc.

**Issues:**
- ⚠️ Some empty states lack helpful CTAs (e.g., "No attendance records" has no "Take Attendance" button)
- ⚠️ Empty states not accessible (missing ARIA live regions)

### 10.3 Progressive Disclosure

**Role-Based UI:**
- Owner sees network-level controls
- Admin sees school management tools
- Teacher sees classroom operations
- Student sees read-only views

**Plan-Based UI:**
- Features gated with `FeatureGate.tsx`
- Hidden affordances (no "Upgrade to access" noise)
- Upgrade prompts contextual (e.g., "Unlock advanced analytics" in analytics page)

**Issues:**
- ✅ Good: UI hides ineligible features (per mission requirement)
- ⚠️ No inline hints for disabled features (user must discover limitations)

---

## 11. Data Health & Redundancy

### 11.1 Duplicate Detection

**Database Constraints:**
- Unique constraints on admission_number, employee_number, invoice_number
- Composite unique on (student_id, assessment_id) for grades
- Composite unique on (user_id, role, school_id) for user_roles

**Application Logic:**
- No duplicate detection in bulk import (relies on DB uniqueness rejection)
- No fuzzy matching for similar names (e.g., "John Doe" vs "John  Doe")

### 11.2 Dead Code

**Potential Dead Code (Not Verified):**
- `src/utils/lazyWithRetry.tsx` - If all components use dynamic imports
- Deprecated components (e.g., `PlanGate`, `UnifiedFeatureGate` mentioned in `FeatureGate.tsx` JSDoc)
- Unused utility functions (requires analysis tool)

**Recommendation:** Run `npx depcheck` and `npx madge --circular` to identify unused deps and circular dependencies.

### 11.3 TODO Hotspots

**Critical TODOs (Sample from grep results):**
- `src/contexts/AuthContext.tsx` - TODO on role normalization logic
- `src/lib/monitoring.ts` - 24 TODOs/FIXMEs (highest concentration)
- `src/lib/csrf.ts` - CSRF token implementation notes
- `src/components/forms/PhoneField.tsx` - 5 TODOs on validation edge cases

**Recommendation:** Create GitHub issues for all 71 TODOs with priority labels.

---

## 12. Plans & Entitlements

### 12.1 Plan Tiers

**Catalog (from `feature_flags` table):**
- **Free:** exams, fees
- **Silver:** + mobile payments (M-Pesa/MTN/Airtel), timetable
- **Gold:** + assignments, library, offline PWA
- **Platinum:** + advanced analytics, digital certificates, WhatsApp messaging
- **Diamond:** + admissions, alumni, multi-school, integrations hub, white-label

### 12.2 Enforcement Points

**Layer 1 - UI:**
- `FeatureGate.tsx` - Checks `canUseFeature(featureKey)` → role + plan
- `useCapabilities()` - Returns feature list per role
- `useEntitlements()` - Fetches tenant subscription + addons

**Layer 2 - API:**
- `checkFeatureAccess()` - Validates before Edge function execution
- Logs denials to `entitlement_denials` table

**Layer 3 - DB:**
- No DB-level enforcement (features controlled by app logic only)
- RPC `get_tenant_entitlements_v2` returns merged plan + addon features

**Issues:**
- ⚠️ No DB constraint preventing use of premium features (relies on app enforcement)
- ⚠️ Entitlement cache can be stale (5min staleTime)
- ⚠️ No real-time updates on plan change (requires manual refresh)

### 12.3 Upgrade/Downgrade Flows

**Upgrade:**
- Owner navigates to `/owner/billing`
- Selects new plan from `PlanTemplatesTab.tsx`
- Initiates payment via `SubscriptionUpgradeDialog.tsx`
- Webhook updates `tenant_subscription` table

**Downgrade:**
- Cancel subscription via `cancelSubscription()`
- Subscription remains active until period end
- Features disabled after grace period

**Issues:**
- ⚠️ No data migration on downgrade (e.g., offline data from Gold plan)
- ⚠️ No grace period communication (no email before feature loss)
- ⚠️ Immediate plan changes not supported (must wait for period end)

---

## 13. Deployment Readiness

### 13.1 Build Validation

**TypeScript:** ✅ PASS (exit code 0)
**Linter:** ⚠️ UNABLE TO RUN (command timeout)
**Tests:** ⚠️ NOT EXECUTED
**Bundle Analysis:** ⚠️ NOT EXECUTED

**Build Configuration:**
- Source maps: hidden (production), enabled (dev)
- Minification: esbuild (fast, production-safe)
- Target: ES2020 (modern browsers)
- Chunk size limit: 2500KB (warning threshold)

### 13.2 Environment Parity

**Development:**
- Local Supabase (via `supabase start`)
- Vite dev server on port 8080
- Hot module replacement enabled
- CSP relaxed (`unsafe-inline`, `unsafe-eval`)

**Production:**
- Vercel/Netlify/Render deployment
- Static file serving
- CSP strict (no `unsafe-eval`, minimal `unsafe-inline`)
- Service worker disabled on Vercel (blank screen prevention)

**Gaps:**
- ⚠️ No staging environment documented
- ⚠️ No blue-green deployment strategy
- ⚠️ No canary releases

### 13.3 Runbooks

**Missing:**
- Incident response playbook
- Rollback procedure
- Database migration rollback
- Payment dispute resolution
- Data breach response

**Recommendation:** Create runbooks for:
1. Failed payment webhook → manual reconciliation steps
2. User locked out → admin unlock procedure
3. Grade release error → rollback steps
4. Service outage → status page update + communication template

---

## 14. Risk Register

### 14.1 Security Risks

| Risk | Severity | Likelihood | Impact | Mitigation |
|------|----------|------------|--------|------------|
| XSS via `unsafe-inline` CSP | High | Medium | Critical | Implement nonce-based CSP |
| Missing HSTS | Medium | High | Medium | Add Strict-Transport-Security header |
| Payment amount mismatch | High | Low | Critical | Validate webhook amounts vs invoice |
| No MFA enforcement | Medium | Low | High | Make MFA mandatory for admin/finance roles |
| JWT in localStorage | Medium | High | Medium | No viable alternative with Supabase client SDK |
| Type safety gaps (390 `any`) | Medium | Medium | Medium | Incremental type tightening |

### 14.2 Availability Risks

| Risk | Severity | Likelihood | Impact | Mitigation |
|------|----------|------------|--------|------------|
| Supabase downtime | Critical | Low | Critical | Implement edge caching, offline mode |
| Stripe/M-Pesa outage | High | Low | High | Queue payments, retry with backoff |
| Rate limit exhaustion | Medium | Medium | Medium | Implement client-side throttling |
| Database query timeout | Medium | Low | Medium | Add query optimization, connection pooling |

### 14.3 Data Integrity Risks

| Risk | Severity | Likelihood | Impact | Mitigation |
|------|----------|------------|--------|------------|
| Concurrent grade edits | Medium | Medium | Medium | Implement optimistic locking |
| Invoice overpayment | Low | Low | Low | Add DB constraint: paid_amount <= total_amount |
| Duplicate receipts | Low | Low | Low | Add uniqueness check before insert |
| Orphaned student records | Low | Medium | Low | Add cascade delete validation |

---

## 15. Gap Analysis

### 15.1 Missing Features

**Core Features:**
- ❌ Bulk grade entry (individual entry only)
- ❌ Report card templates (PDF generation exists, no template editor)
- ❌ Parent-teacher messaging (infrastructure exists, UI not built)
- ❌ Exam timetable conflict detection

**Admin Features:**
- ❌ Audit log viewer UI (table exists, no frontend)
- ❌ User activity dashboard
- ❌ Data export to Excel/CSV (imports exist, no exports)

**Integrations:**
- ❌ Calendar sync (Google Calendar, Outlook)
- ❌ SMS provider (infrastructure exists, no Twilio/Africa's Talking integration)
- ❌ LMS integration (Moodle, Canvas)

### 15.2 Incomplete Implementations

**Partial Features:**
- 🟡 Offline mode (service worker disabled on Vercel, offline detection exists)
- 🟡 PWA install (prompt exists, not optimized for iOS)
- 🟡 Library management (basic CRUD, no due date tracking)
- 🟡 Timetable generation (manual only, no auto-generation despite Gold plan feature)
- 🟡 Attendance alerts (sync function exists, no real-time notifications)

### 15.3 Unwired Components

**Components Without Routes:**
- `DepartmentHeadDashboard.tsx` (file exists, not in `hod.routes.tsx`)
- `VendorManagement.tsx` (not linked to owner routes)
- Several analytics cards not integrated into dashboards

**Recommendation:** Audit all components in `src/components/` against route definitions.

---

## 16. Recommendations (Prioritized)

### 16.1 Critical (Must Fix Before Production)

1. **Remove `unsafe-inline` from CSP** - Implement nonce-based style injection
2. **Add HSTS header** - `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`
3. **Validate webhook payment amounts** - Compare against invoice totals
4. **Implement payment retry with backoff** - Handle transient failures gracefully
5. **Fix type safety gaps** - Reduce `any` count to <50, focus on payment/auth code

### 16.2 High (Should Fix Soon)

6. **Add re-authentication for sensitive ops** - Require password before delete/release
7. **Implement MFA enforcement** - Mandatory for admin, finance, owner roles
8. **Add DB constraints** - `paid_amount <= total_amount`, `score <= total_marks`
9. **Implement optimistic locking** - Prevent concurrent grade edit conflicts
10. **Create incident runbooks** - Payment disputes, data breaches, outages

### 16.3 Medium (Improve Quality)

11. **Address 71 TODOs** - Create GitHub issues, prioritize auth/payment TODOs
12. **Add CI/CD pipeline** - GitHub Actions with automated tests + deployment
13. **Implement offline sync** - Queue mutations, replay on reconnect
14. **Add bundle size tracking** - Fail build if exceeds 170KB per route
15. **Improve empty states** - Add helpful CTAs and ARIA live regions

### 16.4 Low (Nice to Have)

16. **Implement table sorting** - Client-side sort for cached data
17. **Add export to CSV** - Complement existing import functionality
18. **Create design system docs** - Storybook for shadcn/ui components
19. **Add keyboard shortcuts guide** - Document CommandMenu shortcuts
20. **Implement data anonymization** - Auto-anonymize graduated students after 7 years

---

## 17. Readiness Decision Matrix

### 17.1 Gates

| Gate | Requirement | Status |
|------|-------------|--------|
| **Build** | TypeScript + lint + tests pass | 🟡 Partial (lint/tests not run) |
| **Type Safety** | <50 `any` instances | ❌ 390 instances |
| **Security** | No critical vulnerabilities | 🟡 3 high-priority issues |
| **A11y** | Lighthouse ≥95 on key pages | ⚠️ Not measured |
| **RLS** | All tables protected | ✅ Enabled on all tables |
| **Payments** | Webhooks verified + idempotent | 🟡 Verified, idempotency partial |
| **Tests** | E2E critical flows pass | ⚠️ Not executed |
| **Mobile** | No horizontal scroll | ⚠️ Not verified |
| **Preview Deploy** | Vercel build succeeds | ⚠️ Not attempted |

### 17.2 Recommendation

**Decision:** CONDITIONAL GO

**Conditions:**
1. Fix 5 critical issues (CSP, HSTS, payment validation, retry, types)
2. Run and pass lint + tests
3. Verify Lighthouse A11y score ≥90
4. Execute Vercel preview deploy
5. Create incident runbooks

**Timeline Estimate:** 3-5 days (assuming focused effort)

---

## 18. Evidence Artifacts

### 18.1 Static Analysis Results

- **TypeScript Check:** ✅ PASS (exit code 0)
- **ESLint:** ⚠️ UNABLE TO COMPLETE (command timeout)
- **Grep Patterns:**
  - TODO/FIXME: 71 matches across 30 files
  - `console.log`: 20 matches (mostly in tests/loggers)
  - `any` type: 390 matches across 109 files
  - ARIA attributes: 391 matches across 103 files
  - localStorage usage: 67 matches across 16 files
  - `SELECT *` patterns: 12 matches (mostly tests/comments)

### 18.2 Test Files

- **Unit/Integration:** 65 test files
- **E2E:** 13 spec files
- **Coverage:** Not measured (no test execution)

### 18.3 Database Migrations

- **Total Migrations:** 122 SQL files
- **Recent Migrations (Last 5):**
  - `20251108000001_create_security_audit_log.sql`
  - `20251108000000_create_pwa_installations.sql`
  - `20251107120000_performance_indexes.sql`
  - `20251104120000_add_explicit_tenant_checks_finance_policies.sql`
  - `20251103193550_create_data_deletion_requests.sql`
- **RLS Coverage:** All 30+ tables have RLS enabled

### 18.4 Edge Functions

- **Total Functions:** 73 TypeScript files
- **Categories:**
  - Payments: 12 functions (M-Pesa, Stripe, MTN, Airtel, webhooks)
  - Communication: 11 functions (email, SMS, WhatsApp, bulk)
  - Notifications: 5 functions (reminders, dunning, alerts)
  - Reports: 7 functions (PDF generation, invoices, report cards)
  - GDPR: 2 functions (export, delete)
  - Onboarding: 5 functions (signup, group, standalone, confirm)
  - Scheduled: 6 functions (grade release, invoices, cleanup)
  - Utilities: 25 functions (health, validation, seed data, etc.)

---

## Conclusion

BrightPath is a **well-architected school management system** with strong foundations in:
- Role-based access control (UI + DB layers)
- Plan-based feature gating
- Multi-tenant data isolation
- Comprehensive academic workflows

**Key Strengths:**
- Strict TypeScript configuration
- Supabase RLS on all tables
- Payment webhook signature verification
- Accessibility primitives in place
- PWA architecture with offline support

**Critical Gaps:**
- Type safety (390 `any` instances)
- CSP `unsafe-inline` for styles
- Missing HSTS header
- Payment amount validation
- Webhook retry mechanisms

**Next Step:** Proceed to **FIX PHASE** with prioritized remediation of 5 critical issues, followed by verification suite execution and re-gating.

---

**Audit Completed:** November 8, 2025
**Auditor Signature:** SRO / CTO-Architect / UI-UX Owner

