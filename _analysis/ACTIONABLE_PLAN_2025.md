# BrightPath / SchoolHub Africa - Actionable Production Readiness Plan
**Date:** 2025-01-24
**Status:** Ready for Implementation
**Timeline:** 2-3 weeks to production-ready

---

## Quick Start

This plan addresses all findings from the unified industry readiness audit. Each item includes:
- ✅ Clear acceptance criteria
- ✅ File paths and line numbers
- ✅ Estimated effort
- ✅ Dependencies

---

## P0 - Critical Security (Must Fix - 1-2 days)

### 🔴 P0-1: CSP Tightening for Production
**Status:** Not Started
**Priority:** Critical Security
**Effort:** 2-3 hours
**Assignee:** DevOps/Security

**Tasks:**
1. [ ] Review `nginx.conf` CSP configuration
2. [ ] Remove `*.lovable.dev` allowances from production CSP
3. [ ] Add only actual production domain(s) to CSP
4. [ ] Consider nonce-based script-src if feasible
5. [ ] Test CSP in production environment
6. [ ] Document CSP policy

**Files:**
- `nginx.conf`
- Deployment configs (Vercel, Netlify, Render)

**Acceptance Criteria:**
- ✅ Production CSP allows only production domains
- ✅ No wildcard patterns in production CSP
- ✅ CSP tested and working in production
- ✅ Documentation updated

---

### 🔴 P0-2: Edge Function verify_jwt=false Audit
**Status:** Not Started
**Priority:** Critical Security
**Effort:** 4-6 hours
**Assignee:** Backend Engineer

**Tasks:**
1. [ ] List all edge functions with `verify_jwt=false` in `supabase/config.toml`
2. [ ] For each function, verify:
   - [ ] HMAC verification present
   - [ ] Timestamp max age checked
   - [ ] Per-function secret used
   - [ ] Rate limiting applied
3. [ ] Fix any missing security measures
4. [ ] Document secrets rotation policy
5. [ ] Add security checklist for future webhook functions

**Files:**
- `supabase/config.toml`
- `supabase/functions/**/*.ts`
- `supabase/functions/_shared/hmac-auth.ts`

**Functions to Audit:**
- `mpesa-callback` (verify_jwt=false)
- `stripe-webhook` (verify_jwt=false)
- `subscription-payment-webhook` (verify_jwt=false)
- `process-payment-webhook` (verify_jwt=false)
- `send-email-otp` (verify_jwt=false)
- `send-parent-otp` (verify_jwt=false)
- `verify-email-otp` (verify_jwt=false)
- `verify-parent-otp` (verify_jwt=false)
- `process-notifications` (verify_jwt=false)
- `send-event-reminders` (verify_jwt=false)
- `sync-attendance-alerts` (verify_jwt=false)
- `process-subscription-dunning` (verify_jwt=false)
- `process-subscription-reminders` (verify_jwt=false)
- `cleanup-expired-invitations` (verify_jwt=false)
- `cleanup-expired-data` (verify_jwt=false)
- `cleanup-test-users` (verify_jwt=false)
- `scheduled-grade-release` (verify_jwt=false)
- `scheduled-invoice-generation` (verify_jwt=false)
- `compute-usage-snapshot` (verify_jwt=false)
- `health` (verify_jwt=false)

**Acceptance Criteria:**
- ✅ All verify_jwt=false functions have HMAC verification OR rate limiting
- ✅ Timestamp validation present where applicable
- ✅ Per-function secrets documented
- ✅ Secrets rotation policy documented
- ✅ Security checklist created for future functions

---

### 🔴 P0-3: Environment Hygiene
**Status:** Not Started
**Priority:** Critical Security
**Effort:** 2-3 hours
**Assignee:** DevOps

**Tasks:**
1. [ ] Audit Vercel environment variables
   - [ ] Verify prod and preview envs are separate
   - [ ] Verify no wildcards in `ALLOWED_ORIGIN` for production
   - [ ] Verify `VITE_*` keys expose only safe publishable values
2. [ ] Audit Supabase secrets
   - [ ] Verify production secrets are set
   - [ ] Verify preview secrets are separate
3. [ ] Document environment variable requirements
4. [ ] Create environment variable checklist for deployment

**Files:**
- `.env.example`
- `supabase/.env.example`
- Deployment configs

**Acceptance Criteria:**
- ✅ Production and preview envs are separate
- ✅ No wildcards in production `ALLOWED_ORIGIN`
- ✅ `VITE_*` keys verified safe
- ✅ Environment variable documentation complete
- ✅ Deployment checklist includes env verification

---

## P1 - High Value / Low Effort (3-5 days)

### ⚠️ P1-1: Skip Link Component
**Status:** Not Started
**Priority:** Accessibility
**Effort:** 2-3 hours
**Assignee:** Frontend Engineer

**Tasks:**
1. [ ] Create `<SkipToContent>` component
   ```tsx
   // src/components/accessibility/SkipToContent.tsx
   export function SkipToContent() {
     return (
       <a
         href="#main-content"
         className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-primary focus:text-primary-foreground focus:rounded-md focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-ring"
       >
         Skip to main content
       </a>
     );
   }
   ```
2. [ ] Add to all layouts:
   - [ ] `src/components/layout/RoleBasedLayout.tsx`
   - [ ] `src/components/layout/DashboardLayout.tsx`
   - [ ] Any other layout components
3. [ ] Test with keyboard navigation (Tab key)
4. [ ] Verify focus styles visible

**Files:**
- `src/components/accessibility/SkipToContent.tsx` (new)
- `src/components/layout/RoleBasedLayout.tsx`
- `src/components/layout/DashboardLayout.tsx`

**Acceptance Criteria:**
- ✅ Skip link component created
- ✅ Added to all layouts
- ✅ Keyboard navigation works (Tab → Enter)
- ✅ Focus styles visible and accessible

---

### ⚠️ P1-2: A11y Test Expansion
**Status:** Not Started
**Priority:** Accessibility
**Effort:** 1 day
**Assignee:** QA Engineer

**Tasks:**
1. [ ] Add axe test suites for core routes:
   - [ ] `/auth` (login, signup, password reset)
   - [ ] `/dashboard` (role-specific dashboards)
   - [ ] `/finance/invoices` (invoice list, payment dialogs)
   - [ ] Onboarding steps (owner, end-user)
   - [ ] Payment dialogs (M-Pesa, Stripe)
2. [ ] Create test files:
   - `src/tests/a11y/auth.test.tsx`
   - `src/tests/a11y/dashboard.test.tsx`
   - `src/tests/a11y/finance.test.tsx`
   - `src/tests/a11y/onboarding.test.tsx`
   - `src/tests/a11y/payments.test.tsx`
3. [ ] Wire to CI pipeline
   - [ ] Add `test:a11y` to CI workflow
   - [ ] Fail builds on a11y regressions
4. [ ] Run tests and fix any issues found

**Files:**
- `src/tests/a11y/**/*.test.tsx` (new files)
- `.github/workflows/ci.yml` (or CI config)

**Acceptance Criteria:**
- ✅ A11y tests for all core routes
- ✅ Tests run in CI pipeline
- ✅ Builds fail on a11y regressions
- ✅ All tests passing

---

### ⚠️ P1-3: Icon Button aria-label Fixes
**Status:** Not Started
**Priority:** Accessibility
**Effort:** 2-3 hours
**Assignee:** Frontend Engineer

**Tasks:**
1. [ ] Fix icon-only buttons in:
   - [ ] `src/components/timetable/ManageSlotsTab.tsx` (Lines 157, 164)
   - [ ] `src/components/staff/TeacherAssignmentsTab.tsx` (Line 123)
   - [ ] `src/components/staff/StaffDirectoryTab.tsx` (Line 259)
   - [ ] `src/components/ui/sidebar.tsx` (Line 229)
2. [ ] Add `aria-label` to each button
3. [ ] Add `aria-hidden="true"` to icon children
4. [ ] Add ESLint rule to enforce aria-label on icon buttons
   ```json
   // .eslintrc.json
   {
     "rules": {
       "jsx-a11y/control-has-associated-label": "error"
     }
   }
   ```

**Files:**
- `src/components/timetable/ManageSlotsTab.tsx`
- `src/components/staff/TeacherAssignmentsTab.tsx`
- `src/components/staff/StaffDirectoryTab.tsx`
- `src/components/ui/sidebar.tsx`
- `.eslintrc.json`

**Acceptance Criteria:**
- ✅ All icon-only buttons have aria-label
- ✅ Icons have aria-hidden="true"
- ✅ ESLint rule added and passing
- ✅ Screen reader tests pass

---

### ⚠️ P1-4: Data Import/Export Fixes
**Status:** Not Started
**Priority:** Feature Completeness
**Effort:** 1-2 days
**Assignee:** Frontend Engineer

**Tasks:**
1. [ ] Fix CSV template downloads
   - [ ] Connect download buttons to template generation
   - [ ] Test each template (Students, Staff, Classes, Fees)
2. [ ] Connect bulk import drop zone
   - [ ] Add file handling to drop zone
   - [ ] Connect to import validation
   - [ ] Connect to import execution
3. [ ] Fix error export download
   - [ ] Implement actual CSV download (use xlsx library)
   - [ ] Test error export functionality
4. [ ] Complete import validation connection
   - [ ] Ensure validation runs before import
   - [ ] Show validation errors clearly
   - [ ] Allow user to fix errors and retry

**Files:**
- `src/pages/admin/DataTools.tsx`
- `src/components/import/ImportWizard.tsx`
- `src/lib/csvParser.ts`

**Acceptance Criteria:**
- ✅ CSV template downloads work for all templates
- ✅ Bulk import drop zone accepts files
- ✅ Import validation runs and shows errors
- ✅ Error export downloads CSV file
- ✅ Import execution works after validation

---

### ⚠️ P1-5: Enrollment Page Fixes
**Status:** Not Started
**Priority:** Feature Completeness
**Effort:** 4-6 hours
**Assignee:** Frontend Engineer

**Tasks:**
1. [ ] Connect "Add Student" button
   - [ ] Navigate to student creation page or open dialog
2. [ ] Connect "Import CSV" buttons
   - [ ] Navigate to data import page
   - [ ] Pre-select appropriate import type
3. [ ] Connect "Add Staff" button
   - [ ] Navigate to staff creation page or open dialog
4. [ ] Link navigation to directories
   - [ ] Ensure all navigation links work
   - [ ] Test navigation flow

**Files:**
- `src/pages/admin/Enrollment.tsx`

**Acceptance Criteria:**
- ✅ "Add Student" button works
- ✅ "Import CSV" buttons work
- ✅ "Add Staff" button works
- ✅ Navigation links work correctly
- ✅ User flow is intuitive

---

### ⚠️ P1-6: RLS Coverage Sanity Pass
**Status:** Not Started
**Priority:** Security Verification
**Effort:** 2-3 hours
**Assignee:** Backend Engineer

**Tasks:**
1. [ ] Spot-check finance tables:
   - [ ] `payments` - Verify all SELECT/INSERT/UPDATE use tenant scoping
   - [ ] `invoices` - Verify all SELECT/INSERT/UPDATE use tenant scoping
   - [ ] `receipts` - Verify all SELECT/INSERT/UPDATE use tenant scoping
2. [ ] Verify all paths use `get_user_tenant(auth.uid())`
3. [ ] Document any findings
4. [ ] Fix any issues found

**Files:**
- `supabase/migrations/**/*.sql` (RLS policies)
- Edge functions that access finance tables

**Acceptance Criteria:**
- ✅ All finance table queries verified tenant-scoped
- ✅ All paths use `get_user_tenant(auth.uid())`
- ✅ Documentation updated with findings
- ✅ No security issues found

---

### ⚠️ P1-7: Runbook Conversion
**Status:** Not Started
**Priority:** Operational Readiness
**Effort:** 4-6 hours
**Assignee:** DevOps

**Tasks:**
1. [ ] Convert "Security Fixes Applied" to ops runbook
   - [ ] Format as checklist
   - [ ] Add verification steps
2. [ ] Convert "Enterprise Readiness" to deployment checklist
   - [ ] Format as pre-deployment checklist
   - [ ] Add verification steps
3. [ ] Create deployment runbook template
4. [ ] Add to deployment process

**Files:**
- `docs/SECURITY_FIXES_APPLIED.md`
- `docs/ENTERPRISE_READINESS.md`
- `docs/operations/DEPLOYMENT_RUNBOOK.md` (new)

**Acceptance Criteria:**
- ✅ Runbooks created and formatted
- ✅ Checklists actionable
- ✅ Integrated into deployment process
- ✅ Team trained on runbooks

---

### ⚠️ P1-8: Config Assertions
**Status:** Not Started
**Priority:** Operational Readiness
**Effort:** 2-3 hours
**Assignee:** Frontend Engineer

**Tasks:**
1. [ ] Add boot-time check for critical envs
   ```typescript
   // src/lib/env-validation.ts
   export function validateCriticalEnvs() {
     const required = [
       'VITE_SUPABASE_URL',
       'VITE_SUPABASE_PUBLISHABLE_KEY',
     ];
     const missing = required.filter(key => !import.meta.env[key]);
     if (missing.length > 0) {
       console.error('Missing critical envs:', missing);
       // In production, fail fast
       if (import.meta.env.PROD) {
         throw new Error(`Missing critical envs: ${missing.join(', ')}`);
       }
     }
   }
   ```
2. [ ] Call validation in `src/main.tsx` before app mount
3. [ ] Log explicitly when envs are missing
4. [ ] Test in preview and production

**Files:**
- `src/lib/env-validation.ts` (new)
- `src/main.tsx`

**Acceptance Criteria:**
- ✅ Boot-time validation exists
- ✅ Logs explicit messages for missing envs
- ✅ Fails fast in production
- ✅ Tested in preview and production

---

### ⚠️ P1-9: Quota Enforcement Expansion
**Status:** Not Started
**Priority:** Business Logic
**Effort:** 2-3 days
**Assignee:** Backend/Frontend Engineer

**Tasks:**
1. [ ] Audit all quota-limited operations:
   - [ ] SMS sending (if implemented)
   - [ ] Storage uploads (if implemented)
   - [ ] Bulk operations
   - [ ] API calls
2. [ ] Add quota checks to each operation:
   ```typescript
   const quotaCheck = await checkQuotaAvailable(
     profile.tenant_id,
     "max_sms",
     1
   );
   if (!quotaCheck.allowed) {
     toast.error("Quota exceeded. Upgrade your plan.");
     return; // Block action
   }
   ```
3. [ ] Ensure upgrade prompts show when quota exceeded
4. [ ] Test quota enforcement in each area

**Files:**
- All hooks/components that perform quota-limited operations
- `src/hooks/useQuotaCheck.ts` (enhance if needed)

**Acceptance Criteria:**
- ✅ All quota-limited operations have quota checks
- ✅ Upgrade prompts show when quota exceeded
- ✅ Actions are blocked when quota exceeded
- ✅ Tests added for quota enforcement

---

## P2 - Polish / Scalability (1-2 weeks)

### 🔵 P2-1: Feature Flag Surface
**Status:** Not Started
**Priority:** Scalability
**Effort:** 2-3 days
**Assignee:** Frontend Engineer

**Tasks:**
1. [ ] Wire feature flag client to guard risky UI rollouts
2. [ ] Use in addition to entitlement checks
3. [ ] Add feature flag UI for platform admins
4. [ ] Document feature flag usage

**Files:**
- `src/lib/features/featureFlags.ts` (new or enhance)
- Platform admin feature flag UI

**Acceptance Criteria:**
- ✅ Feature flag client integrated
- ✅ Can toggle features for risky rollouts
- ✅ Platform admin UI exists
- ✅ Documentation complete

---

### 🔵 P2-2: Reports Completion
**Status:** Not Started
**Priority:** Feature Completeness
**Effort:** 1 week
**Assignee:** Frontend Engineer

**Tasks:**
1. [ ] Complete class reports
   - [ ] Class performance reports
   - [ ] Class attendance reports
2. [ ] Complete financial reports
   - [ ] Revenue reports
   - [ ] Outstanding fees reports
   - [ ] Payment trends
3. [ ] Complete attendance reports
   - [ ] Attendance trends
   - [ ] Absentee reports
   - [ ] Attendance by class/department

**Files:**
- `src/pages/Reports.tsx`
- `src/components/reports/**/*.tsx` (new components)

**Acceptance Criteria:**
- ✅ Class reports functional
- ✅ Financial reports functional
- ✅ Attendance reports functional
- ✅ All reports exportable

---

### 🔵 P2-3: User Management Actions
**Status:** Not Started
**Priority:** Feature Completeness
**Effort:** 2-3 days
**Assignee:** Frontend Engineer

**Tasks:**
1. [ ] Connect invitation form
   - [ ] Form submits to invitation API
   - [ ] Success/error handling
2. [ ] Connect user edit functionality
   - [ ] Edit button opens edit dialog
   - [ ] Form updates user data
   - [ ] Role editing (if allowed)

**Files:**
- `src/pages/admin/UsersRoles.tsx`
- `src/components/admin/InvitationDialog.tsx` (if exists)

**Acceptance Criteria:**
- ✅ Invitation form works
- ✅ User edit works
- ✅ Role editing works (if applicable)
- ✅ Success/error handling complete

---

### 🔵 P2-4: Color Contrast Audit
**Status:** Not Started
**Priority:** Accessibility Polish
**Effort:** 2-3 days
**Assignee:** Frontend Engineer

**Tasks:**
1. [ ] Add runtime contrast validation for custom colors
2. [ ] Ensure WCAG 2.1 AA compliance at runtime
3. [ ] Add warning if custom colors violate contrast
4. [ ] Provide contrast suggestions

**Files:**
- `src/lib/accessibility/contrast-validator.ts` (new)
- Settings UI for custom colors

**Acceptance Criteria:**
- ✅ Runtime contrast validation exists
- ✅ WCAG 2.1 AA compliance verified
- ✅ Warnings shown for violations
- ✅ Suggestions provided

---

### 🔵 P2-5: E2E Payment Tests
**Status:** Not Started
**Priority:** Testing
**Effort:** 2-3 days
**Assignee:** QA Engineer

**Tasks:**
1. [ ] Add mock payment E2E tests in CI
2. [ ] Use mock modes (already supported)
3. [ ] Test M-Pesa flow end-to-end
4. [ ] Test Stripe flow end-to-end
5. [ ] Persist Playwright HTML reports

**Files:**
- `e2e/payments.spec.ts` (new)
- CI config for Playwright reports

**Acceptance Criteria:**
- ✅ E2E payment tests exist
- ✅ Tests run in CI
- ✅ Mock modes used
- ✅ HTML reports persisted

---

### 🔵 P2-6: Observability Enhancement
**Status:** Not Started
**Priority:** Monitoring
**Effort:** 3-5 days
**Assignee:** DevOps

**Tasks:**
1. [ ] Add Playwright trace viewing in CI artifacts
2. [ ] Consider lightweight Frontend error budget dashboard
3. [ ] Web-vitals + Sentry release health
4. [ ] Document observability setup

**Files:**
- CI config
- Observability dashboard (new)

**Acceptance Criteria:**
- ✅ Playwright traces in CI artifacts
- ✅ Error budget dashboard exists (if applicable)
- ✅ Web-vitals + Sentry integrated
- ✅ Documentation complete

---

## Implementation Timeline

### Week 1: Critical Fixes (P0)
- **Day 1:** P0-1 (CSP), P0-3 (Environment Hygiene)
- **Day 2:** P0-2 (Edge Function Audit)
- **Result:** Security hardening complete

### Week 2: High-Value Fixes (P1)
- **Day 1:** P1-1 (Skip Link), P1-3 (Icon Buttons)
- **Day 2:** P1-2 (A11y Tests)
- **Day 3-4:** P1-4 (Data Import/Export), P1-5 (Enrollment)
- **Day 5:** P1-6 (RLS), P1-7 (Runbooks), P1-8 (Config), P1-9 (Quota)
- **Result:** Accessibility and feature completeness improved

### Week 3: Polish (P2)
- **Day 1-3:** P2-2 (Reports)
- **Day 4-5:** P2-3 (User Management), P2-1 (Feature Flags)
- **Result:** Full feature set complete

### Week 4: Testing & Monitoring (P2)
- **Day 1-2:** P2-5 (E2E Tests)
- **Day 3-5:** P2-6 (Observability), P2-4 (Contrast)
- **Result:** Testing and monitoring complete

**Total Timeline:** 3-4 weeks to fully production-ready state

---

## Tracking Progress

Use this checklist to track implementation:

- [ ] P0-1: CSP Tightening
- [ ] P0-2: Edge Function Audit
- [ ] P0-3: Environment Hygiene
- [ ] P1-1: Skip Link Component
- [ ] P1-2: A11y Test Expansion
- [ ] P1-3: Icon Button Fixes
- [ ] P1-4: Data Import/Export
- [ ] P1-5: Enrollment Page
- [ ] P1-6: RLS Coverage
- [ ] P1-7: Runbook Conversion
- [ ] P1-8: Config Assertions
- [ ] P1-9: Quota Enforcement
- [ ] P2-1: Feature Flags
- [ ] P2-2: Reports Completion
- [ ] P2-3: User Management
- [ ] P2-4: Color Contrast
- [ ] P2-5: E2E Payment Tests
- [ ] P2-6: Observability

---

**Last Updated:** 2025-01-24
**Next Review:** Weekly during implementation

