# Production Readiness Fixes - Tracking Document

**Status:** In Progress  
**Started:** 2025-10-23  
**Target Completion:** ASAP

---

## Summary Statistics

| Category | Total Found | Fixed | Remaining | Priority |
|----------|-------------|-------|-----------|----------|
| SELECT * queries | 154 | 5 | 149 | 🔴 CRITICAL |
| console.log statements | 44 | 0 | 44 | 🔴 CRITICAL |
| Hard-coded KES | 240+ | 0 | 240+ | 🔴 CRITICAL |
| Hard-coded white/black colors | 13 | 0 | 13 | 🟡 HIGH |
| Supabase linter warnings | 3 | 0 | 3 | 🟡 HIGH |
| JWT-disabled functions | 5 | 0 | 5 | 🟡 HIGH |
| Edge functions CORS | 51 | 48 | 3 | 🟡 HIGH |

---

## 1. SELECT * Replacements

### ✅ Fixed (5/154)

1. **src/components/DashboardLayout.tsx** (line 43-46)
   - Before: `.select("*", { count: "exact", head: true })`
   - After: `.select("id", { count: "exact", head: true })`
   - Table: `notifications`
   - Reason: Only counting, no data needed

2. **src/components/NotificationsPanel.tsx** (line 35-40)
   - Before: `.select("*")`
   - After: `.select("id, subject, body, channel, status, created_at, metadata, notification_type, action_url")`
   - Table: `notifications`
   - Reason: Explicit columns for UI display, prevents PII leaks

3. **src/hooks/useAPIKeys.ts** (line 25-28)
   - Before: `.select("*")`
   - After: `.select("id, tenant_id, name, key_prefix, permissions, rate_limit, expires_at, last_used_at, is_active, created_at")`
   - Table: `api_keys`
   - Reason: API keys are sensitive, explicit selection

4. **src/hooks/useAnalytics.ts** (line 19-23)
   - Before: `.select("*", { count: "exact", head: true })`
   - After: `.select("id", { count: "exact", head: true })`
   - Table: `students`
   - Reason: Only counting active students

5. **src/hooks/useAnalytics.ts** (line 67-69)
   - Before: `.select("*", { count: "exact", head: true })`
   - After: `.select("id", { count: "exact", head: true })`
   - Table: `assessments`
   - Reason: Only counting assessments

### 🔴 High Priority Remaining (PII/Sensitive Data)

Files with student/staff/financial data that need immediate attention:

- **src/hooks/useDepartments.ts** (line 30) - departments
- **src/hooks/useCalendarEvents.ts** (lines 51, 80) - calendar_events, country_calendar_settings
- **src/hooks/useStaff.ts** (line 80) - timetable_slots count
- **src/components/calendar/EventCalendar.tsx** - Multiple SELECT *
- **src/components/staff/DepartmentsTab.tsx** - Multiple SELECT * with counts
- **src/hooks/useStudents.ts** - Student data SELECT *
- **src/hooks/useInvoices.ts** - Financial data SELECT *
- **src/hooks/useGrades.ts** - Academic records SELECT *

### 🟡 Medium Priority (System/Config Data)

- **src/hooks/useAuditLogs.ts** - audit_logs
- **src/hooks/useSystemHealth.ts** - system health metrics
- **src/hooks/useFeatureFlags.ts** - feature flags
- **src/hooks/useLocale.ts** - locale settings

### 🟢 Low Priority (Public/Non-sensitive)

- **src/components/onboarding/PlanSelectionStep.tsx** - plan templates (public data)
- **src/hooks/useReportTemplates.ts** - report templates

---

## 2. console.log Replacements

### 🔴 Critical Files (Data Logging)

**src/lib/csvParser.ts** - 23 instances
- Lines: 151, 161, 184, 202, 238, 243, 254, 261, 265, 283, 310, 385, 453, 459, 484
- **Risk:** Logging student/staff PII during import
- **Action:** Replace with `prodConsole.debug()` and add redaction

**src/components/csv/CSVImportWizard.tsx** - 6 instances
- Lines: 66, 73, 75, 84, 97
- **Risk:** Logging import data
- **Action:** Replace with `prodConsole.debug()`

**src/components/staff/AddStaffDialog.tsx** - 1 instance
- Line: 121
- **Risk:** Logging staff creation data
- **Action:** Replace with `prodConsole.debug()`

**src/lib/payments/PaymentProvider.ts** - 6 instances
- Lines: 77, 86, 115, 149, 176, 204
- **Risk:** Logging payment details
- **Action:** Replace with `prodConsole.warn()` with redaction

### 🟡 Medium Priority (Operational Logging)

**src/components/common/HelpReportFAB.tsx** - 1 instance
- Line: 55
- **Action:** Replace with `prodConsole.debug()`

**src/components/onboarding/steps/OnboardingSuccessStep.tsx** - 1 instance
- Line: 17
- **Action:** Already using prodConsole, verify

**src/components/pwa/InstallPrompt.tsx** - 1 instance
- Line: 41
- **Action:** Replace with `prodConsole.info()`

**src/components/settings/MonitoringSettings.tsx** - 1 instance
- Line: 32
- **Note:** Already using prodConsole.log (good!)

**src/hooks/useDeliveryTracking.ts** - 1 instance
- Line: 37
- **Action:** Replace with `prodConsole.debug()`

### 🟢 Low Priority (Development/Debug)

**src/lib/analytics.ts** - 1 instance (line 62)
- Already wrapped in dev-only check

**src/lib/axe-init.ts** - 1 instance (line 17)
- Dev-only accessibility tool

**src/lib/csp.ts** - 1 instance (line 101)
- Dev-only CSP logging

**src/lib/security-headers.ts** - 1 instance (line 46)
- Dev-only security headers logging

**src/pages/ResourceLibrary.tsx** - 1 instance (line 30)
- Resource download logging

**src/tests/** - Multiple instances
- Test files, acceptable

---

## 3. Hard-coded KES Values

### Files Affected (96 total, 240+ instances)

**High Priority - UI Components:**
- src/components/fees/*.tsx - All fee-related components
- src/components/finance/*.tsx - Financial dashboards
- src/components/owner/billing/*.tsx - Billing interfaces
- src/components/payments/*.tsx - Payment flows

**Strategy:**
1. Import `useTenantConfig` hook in each file
2. Replace `"KES"` with `currency.code`
3. Replace `"KSh"` with `currency.symbol`
4. Replace manual formatting with `formatCurrency(amount)`
5. Update validation to use `currency.decimals`

**Example Replacement Pattern:**
```typescript
// BEFORE
const amount = `KSh ${value.toLocaleString()}`;

// AFTER
import { useTenantConfig } from '@/hooks/useTenantConfig';
const { formatCurrency } = useTenantConfig();
const amount = formatCurrency(value);
```

---

## 4. Hard-coded Colors

### Files to Fix:

1. **src/components/calendar/CalendarEventDialog.tsx** (line 507)
   - `className="text-white"`
   - Fix: `className="text-primary-foreground"`

2. **src/components/grades/GradeWorkflowActions.tsx** (line 234)
   - `className={`${config.color} text-white`}`
   - Fix: Remove text-white, use badge variants

3. **src/components/mfa/MFASetup.tsx** (line 156)
   - `className="bg-white"`
   - Fix: `className="bg-background"`

4. **src/components/onboarding/steps/BrandingStep.tsx** (lines 195, 203, 211)
   - Multiple `text-white` on color preview
   - Fix: `text-primary-foreground` or conditional based on color lightness

5. **src/components/owner/billing/InvoicePreviewDialog.tsx** (line 33)
   - `className="bg-white text-black"`
   - Fix: `className="bg-background text-foreground"`

6. **src/components/reports/PDFVerification.tsx** (line 59)
   - `className="bg-white"`
   - Fix: `className="bg-background"`

7. **src/components/ui/alert-dialog.tsx** (line 19)
   - `bg-black/80`
   - Fix: `bg-background/80`

8. **src/components/ui/dialog.tsx** (line 22)
   - `bg-black/80`
   - Fix: `bg-background/80`

9. **src/components/ui/drawer.tsx** (line 21)
   - `bg-black/80`
   - Fix: `bg-background/80`

10. **src/components/ui/sheet.tsx** (line 22)
    - `bg-black/80`
    - Fix: `bg-background/80`

---

## 5. Supabase Linter Warnings

### Warning 1: Function search_path
**Issue:** Security definer functions missing explicit `SET search_path`  
**Risk:** Search path attacks  
**Action:** Add `SET search_path TO 'public'` to all security definer functions

### Warning 2: Extensions in public schema
**Issue:** Extensions like `uuid-ossp` in public schema  
**Status:** Documented as acceptable (standard practice)  
**Action:** Document waiver in SECURITY_HARDENING.md

### Warning 3: Leaked password protection
**Issue:** Not enabled in Supabase auth settings  
**Action:** Enable via dashboard or document if plan limitation

---

## 6. JWT-Disabled Edge Functions

Functions requiring alternate auth validation:

1. **mpesa-callback** (line 4 in config.toml)
   - Has HMAC webhook signature verification ✅
   - File: supabase/functions/mpesa-callback/index.ts

2. **process-notifications** (line 19)
   - Scheduled function, needs service role check
   - **Action:** Add service role validation

3. **cleanup-expired-data** (line 31)
   - Scheduled function
   - **Action:** Add service role validation

4. **send-event-reminders** (line 34)
   - Scheduled function
   - **Action:** Add service role validation

5. **stripe-webhook** (line 49)
   - Has Stripe signature verification ✅
   - File: supabase/functions/stripe-webhook/index.ts

---

## 7. Edge Functions CORS Status

### ✅ Hardened (48/51)

All functions now using `withCors` wrapper from `_shared/cors-guard.ts`

### 🔴 Remaining (3/51)

1. **send-scheduled-reminder** - Not in config.toml, may not exist
2. **sync-calendar-events** - Not in config.toml, may not exist
3. **Unknown function** - To be identified

---

## Implementation Plan

### Phase 1: Critical Data Security (Today)
- [ ] Complete all SELECT * in student/staff/financial queries
- [ ] Replace all console.log in csvParser.ts and payment files
- [ ] Create utility wrapper for safe logging

### Phase 2: Localization (Today)
- [ ] Create currency/phone formatting helper functions
- [ ] Update all fee/payment components to use useTenantConfig
- [ ] Update validation schemas to accept multiple currencies

### Phase 3: UI/UX (Tomorrow)
- [ ] Fix all hard-coded colors
- [ ] Test dark mode across all components
- [ ] Verify touch targets on mobile

### Phase 4: Security Hardening (Tomorrow)
- [ ] Add search_path to DB functions
- [ ] Add service role validation to scheduled functions
- [ ] Enable leaked password protection
- [ ] Complete remaining CORS hardening

### Phase 5: Testing & Documentation (Day 3)
- [ ] Write E2E tests for critical flows
- [ ] Update evidence pack
- [ ] Final security audit
- [ ] Generate before/after metrics

---

## Evidence Collection

### Before Metrics
- SELECT *: 154 instances across 92 files
- console.log: 44 instances across 18 files
- Hard-coded KES: 240+ instances across 96 files
- Hard-coded colors: 13 instances across 10 files
- Supabase warnings: 3 active warnings
- JWT-disabled functions: 5 functions, 2 without alt auth

### After Metrics
- TBD after completion

---

**Next Update:** After Phase 1 completion (SELECT * + console.log fixes)
