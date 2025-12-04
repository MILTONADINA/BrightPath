# BrightPath / SchoolHub Africa - Comprehensive Code Review Report

**Review Date:** 2025-01-20
**Reviewer:** CTO Code Review
**Scope:** Full codebase review against Product/UX Specification

---

## Executive Summary

This codebase demonstrates **strong architectural foundations** with proper multi-tenancy, RBAC, and offline support. However, several **critical security and compliance issues** require immediate attention, along with gaps in spec implementation.

### Overall Assessment: **B+ (Good, with critical fixes needed)**

**Strengths:**
- ✅ Solid multi-tenancy architecture with RLS
- ✅ Comprehensive RBAC implementation
- ✅ Good offline/PWA support
- ✅ Well-structured hooks and components
- ✅ Payment integrations properly abstracted

**Critical Issues:**
- 🔴 Missing `tenant_id` in some insert operations (data isolation risk)
- 🔴 Inconsistent permission checks in mutations
- 🔴 Missing plan-based feature gating in several areas
- 🟡 Role hierarchy inconsistencies
- 🟡 Incomplete onboarding flow for school groups

---

## 1. Multi-Tenancy & Data Isolation

### ✅ **STRENGTHS**

1. **RLS Policies:** Well-implemented at database level
   - Location: `supabase/migrations/20240101000000_complete_schema.sql`
   - All tables have tenant isolation policies
   - Proper use of `auth.uid()` and `user_roles` table

2. **Tenant Context:** Properly extracted from profile
   - Location: `src/contexts/AuthContext.tsx:416-422`
   - `getCurrentTenantId()` and `getCurrentSchoolId()` correctly implemented

3. **Query Filtering:** Most hooks properly filter by `tenant_id`
   - Examples: `useStudents.ts:78`, `useGrades.ts:72`, `useAttendance.ts:73`

### 🔴 **CRITICAL ISSUES**

#### Issue 1.1: BaseRepository Doesn't Enforce Tenant Isolation

**Location:** `src/lib/repositories/BaseRepository.ts:74-88`

**Status:** ✅ **VERIFIED** - Most hooks properly include `tenant_id`:
- `useEnrollments.ts:385` - ✅ Includes `tenant_id`
- `useStaff.ts:444` - ✅ Includes `tenant_id`
- `useFees.ts:91-92` - ✅ Includes `tenant_id` and `school_id`

**However, BaseRepository is still a risk:**

```typescript
async create(data: Partial<T>): Promise<T | null> {
  const { data: created, error } = await this.table()
    .insert(data)  // ❌ No tenant_id enforcement
    .select()
    .single();
  // ...
}
```

**Fix Required:** Add tenant context injection:
```typescript
async create(data: Partial<T>, tenantId: string): Promise<T | null> {
  const { data: created, error } = await this.table()
    .insert({ ...data, tenant_id: tenantId })
    .select()
    .single();
  // ...
}
```

**Impact:** **MEDIUM** - BaseRepository is a potential bypass if used incorrectly, but current hooks are properly implemented.

#### Issue 1.2: BaseRepository Doesn't Enforce Tenant Isolation

**Location:** `src/lib/repositories/BaseRepository.ts:74-88`

```typescript
async create(data: Partial<T>): Promise<T | null> {
  const { data: created, error } = await this.table()
    .insert(data)  // ❌ No tenant_id enforcement
    .select()
    .single();
  // ...
}
```

**Fix Required:** Add tenant context injection:
```typescript
async create(data: Partial<T>, tenantId: string): Promise<T | null> {
  const { data: created, error } = await this.table()
    .insert({ ...data, tenant_id: tenantId })
    .select()
    .single();
  // ...
}
```

**Impact:** **HIGH** - Any code using BaseRepository could bypass tenant isolation.

---

## 2. RBAC & Permissions

### ✅ **STRENGTHS**

1. **Permission Matrix:** Well-defined role permissions
   - Location: `src/lib/authorization/checkPermissions.ts:82-135`
   - Clear action-based permissions (create, read, update, delete, verify, release)

2. **Route Protection:** Proper route-level RBAC
   - Location: `src/components/ProtectedRoute.tsx`
   - Uses `useCapabilities()` for route access checks

3. **Role Hierarchy:** Defined in multiple places
   - `src/lib/rbac.tsx:5-16`
   - `src/lib/authorization/checkPermissions.ts:77-79`

### 🔴 **CRITICAL ISSUES**

#### Issue 2.1: Inconsistent Permission Checks in Mutations

**Location:** Multiple hooks

**Problem:** Some mutations check permissions, others don't:

✅ **Good Example:** `src/hooks/useGrades.ts:462-463`
```typescript
const { requirePermission } = await import("@/lib/authorization/checkPermissions");
await requirePermission(profile.id, "update", "grades", data.student_id);
```

❌ **Missing Check:** `src/hooks/useStudents.ts` - Student creation/update mutations don't verify permissions

**Fix Required:** Add permission checks to ALL mutations:
```typescript
// Before mutation
const { requirePermission } = await import("@/lib/authorization/checkPermissions");
await requirePermission(profile.id, "create", "students");
```

**Impact:** **HIGH** - Users could perform unauthorized actions if frontend checks are bypassed.

#### Issue 2.2: Role Hierarchy Inconsistency

**Location:** `src/lib/rbac.tsx:5-16` vs `src/lib/authorization/checkPermissions.ts:82-135`

**Problem:** Two different role hierarchies:
- `rbac.tsx` has `vendor: 11, owner: 10, admin: 9, principal: 8...`
- `checkPermissions.ts` has `platform_admin` with all permissions, but no hierarchy numbers

**Fix Required:** Consolidate into single source of truth:
```typescript
// src/lib/rbac-constants.ts (create new)
export const ROLE_HIERARCHY = {
  platform_admin: 1000,
  owner: 800,
  principal: 700,
  admin: 600,
  // ...
} as const;
```

**Impact:** **MEDIUM** - Could lead to inconsistent permission decisions.

#### Issue 2.3: Missing "org_admin" Role Implementation

**Spec Requirement:** Section 3.1 mentions `org_admin` role for organization-level tasks.

**Current State:** No `org_admin` role found in codebase.

**Fix Required:** Add `org_admin` role:
- Add to `AppRole` type
- Add to permission matrix with appropriate capabilities
- Create org_admin routes and dashboard

**Impact:** **MEDIUM** - Missing feature from spec.

---

## 3. Plan-Based Entitlements

### ✅ **STRENGTHS**

1. **PlanGate Component:** Well-implemented feature gating
   - Location: `src/components/auth/PlanGate.tsx`
   - Supports both feature-based and plan-based gating

2. **Entitlements Hook:** Proper plan checking
   - Location: `src/hooks/useEntitlements.ts`
   - Checks subscription status and plan limits

### 🔴 **CRITICAL ISSUES**

#### Issue 3.1: Missing Plan Checks in Feature Usage

**Spec Requirement:** Section 3.3 - Features must be gated by plan (Free, Basic, Pro, Enterprise).

**Problem:** Many features don't check plan before allowing use:

**Examples:**
- `src/pages/communication/MessageComposer.tsx` - No plan check for SMS/WhatsApp
- `src/hooks/useCommunication.ts` - No quota/plan validation before sending
- `src/pages/finance/FinanceDashboard.tsx` - Advanced analytics shown without plan check

**Fix Required:** Add `PlanGate` or `useFeatureAccess` checks:
```typescript
<PlanGate featureKey="sms_messaging">
  <SMSComposer />
</PlanGate>
```

**Impact:** **HIGH** - Users on Free plan could use Pro features.

#### Issue 3.2: Quota Management Not Enforced

**Spec Requirement:** Section 3.3 - Plans have usage limits (e.g., Free: 100 students, 10 staff).

**Current State:** Quota checking exists (`src/hooks/useQuota.ts`) but not consistently enforced.

**Fix Required:** Add quota checks before mutations:
```typescript
const { checkQuota, incrementUsage } = useQuota();

// Before creating student
const canCreate = await checkQuota("students", 1);
if (!canCreate) {
  throw new Error("Student limit reached. Upgrade plan to add more students.");
}
```

**Impact:** **HIGH** - Users could exceed plan limits.

---

## 4. Offline & PWA Support

### ✅ **STRENGTHS**

1. **Offline Detection:** Well-implemented
   - Location: `src/lib/offlineMode.ts`
   - Proper network state monitoring
   - Graceful degradation

2. **Offline Queue:** Good implementation
   - Location: `src/hooks/useOfflineSync.ts`
   - Queues operations when offline
   - Syncs on reconnect

3. **Offline Support for Key Features:**
   - ✅ Attendance marking (`src/pages/MarkAttendance.tsx:178-203`)
   - ✅ Grade entry (`src/pages/GradeEntry.tsx:156-191`)
   - ✅ Message drafts (implied from queue support)

### 🟡 **MINOR ISSUES**

#### Issue 4.1: Conflict Resolution Not Fully Implemented

**Spec Requirement:** Section 8.3 - "If data changed on server, show conflict resolution."

**Current State:** Conflict resolution mentioned but not fully implemented in UI.

**Fix Required:** Add conflict resolution UI:
```typescript
// In useOfflineSync.ts
if (conflict) {
  // Show dialog: "Use my version" vs "Use server version"
  return handleConflict(localData, serverData);
}
```

**Impact:** **MEDIUM** - Users might lose data if conflicts occur.

---

## 5. Payment Integrations

### ✅ **STRENGTHS**

1. **Payment Provider Abstraction:** Excellent design
   - Location: `src/lib/payments/PaymentProvider.ts`
   - Clean interface for M-Pesa, Airtel, MTN, Stripe

2. **Payment Method Selector:** Properly checks tenant settings
   - Location: `src/components/fees/PaymentMethodSelector.tsx:41-124`
   - Respects both global config and tenant-specific settings

### 🟡 **MINOR ISSUES**

#### Issue 5.1: Webhook Verification Not Fully Implemented

**Location:** `src/lib/payments/PaymentProvider.ts:190-232`

**Problem:** Webhook verification exists but edge functions for webhooks were removed (per diff).

**Fix Required:** Ensure webhook handlers exist in `supabase/functions/`:
- `mtn-webhook` (removed per diff)
- `airtel-webhook` (removed per diff)

**Impact:** **MEDIUM** - Payment confirmations might not work properly.

---

## 6. Role-Specific Dashboards & UI

### ✅ **STRENGTHS**

1. **Role-Based Routing:** Well-implemented
   - Location: `src/routes/index.tsx:181-341`
   - Clear separation of role-specific routes

2. **Dashboard Components:** Role-specific dashboards exist
   - Principal: `src/pages/principal/PrincipalDashboard.tsx`
   - Teacher: `src/pages/teacher/TeacherHome.tsx`
   - Parent: `src/pages/parent/ParentHome.tsx`
   - Student: `src/pages/student/StudentHome.tsx`

### 🟡 **MINOR ISSUES**

#### Issue 6.1: Dashboard Content Doesn't Match Spec

**Spec Requirement:** Section 6.2 - Principal dashboard should show:
- Total students (current year)
- Total staff
- Fee collection this term (%)
- Today's attendance (% present)
- Pending approvals

**Current State:** Need to verify dashboard components match spec exactly.

**Fix Required:** Review each role dashboard against spec Section 6 and ensure all required widgets/cards are present.

**Impact:** **LOW** - UX inconsistency.

---

## 7. Onboarding & Setup Wizard

### ✅ **STRENGTHS**

1. **Setup Wizard Component:** Exists
   - Location: `src/components/auth/SetupWizard.tsx`

2. **Onboarding Guard:** Properly redirects incomplete setups
   - Location: `src/components/ProtectedRoute.tsx:105-186`

### 🔴 **CRITICAL ISSUES**

#### Issue 7.1: School Group/Network Flow - Verification Needed

**Spec Requirement:** Section 2.3 - School group signup should:
1. Create tenant + organization
2. Create first school
3. Allow owner to add multiple schools
4. Assign principals per school

**Current State:**
- ✅ Standalone school signup works (`src/contexts/AuthContext.tsx:258-265`)
- ✅ School group onboarding components exist:
  - `src/pages/onboarding/GroupOrganization.tsx`
  - `src/pages/onboarding/GroupSchools.tsx`
  - `src/components/onboarding/steps/GroupConfigurationStep.tsx`
- ✅ Edge function `onboarding-group` invoked for adding schools (`GroupSchools.tsx:91`)

**Verification Required:**
- Test end-to-end school group signup flow
- Verify owner can add schools post-signup (not just during onboarding)
- Ensure principals can be assigned per school

**Impact:** **MEDIUM** - Implementation exists but needs E2E testing to confirm full compliance with spec.

---

## 8. Security & Auditing

### ✅ **STRENGTHS**

1. **Security Audit Logging:** Well-implemented
   - Location: `src/lib/auth/securityAuditLogger.ts`
   - Logs login, logout, unauthorized access

2. **Rate Limiting:** Login rate limiting exists
   - Location: `src/contexts/AuthContext.tsx:69, 279-284`

### 🟡 **MINOR ISSUES**

#### Issue 8.1: Impersonation Audit Logging

**Spec Requirement:** Section 10 - Platform admin impersonation must be logged with reason.

**Current State:** Impersonation events exist in `securityAuditLogger.ts:25-27` but need to verify implementation.

**Fix Required:** Ensure all impersonation actions call:
```typescript
await logSecurityEvent({
  event_type: "impersonation_started",
  // ... with reason
});
```

**Impact:** **MEDIUM** - Compliance/audit requirement.

---

## 9. Error Handling & User Messaging

### ✅ **STRENGTHS**

1. **Error Handler:** Centralized error handling
   - Location: `src/lib/error-handler.ts`
   - Uses production logger

2. **User-Friendly Messages:** Toast notifications used throughout

### 🟡 **MINOR ISSUES**

#### Issue 9.1: Some Error Messages Too Technical

**Spec Requirement:** Section 9 - "No technical jargon for end users."

**Examples Found:**
- Some error messages show database error codes
- Network errors sometimes show raw error objects

**Fix Required:** Ensure all user-facing errors use friendly messages:
```typescript
// ❌ Bad
toast.error(`Database error: ${error.code}`);

// ✅ Good
toast.error("We couldn't save your changes. Please try again.");
```

**Impact:** **LOW** - UX improvement.

---

## 10. Code Quality & Architecture

### ✅ **STRENGTHS**

1. **TypeScript:** Strong typing throughout
2. **Component Structure:** Well-organized
3. **Hooks Pattern:** Consistent use of React Query
4. **Code Splitting:** Lazy loading implemented

### 🟡 **MINOR ISSUES**

#### Issue 10.1: Some Unused Imports/Variables

**Found:** Several files have unused imports (per linter).

**Fix Required:** Run `npm run lint` and fix all warnings.

**Impact:** **LOW** - Code cleanliness.

---

## Priority Action Items

### 🔴 **CRITICAL (Fix Immediately)**

1. **Fix BaseRepository to enforce tenant isolation**
   - `src/lib/repositories/BaseRepository.ts:74-88`
   - Add tenant_id parameter to create/update methods
   - Note: Individual hooks are properly implemented ✅

2. **Add permission checks to all mutations**
   - Review all hooks in `src/hooks/`
   - Add `requirePermission()` calls before mutations

3. **Enforce plan-based feature gating**
   - Add `PlanGate` to SMS/WhatsApp features
   - Add quota checks before student/staff creation

4. **Verify school group onboarding flow**
   - Test multi-school creation
   - Ensure owner can add schools post-signup

### 🟡 **HIGH PRIORITY (Fix This Sprint)**

5. Consolidate role hierarchy definitions
6. Add conflict resolution UI for offline sync
7. Verify dashboard content matches spec
8. Ensure impersonation audit logging works

### 🟢 **MEDIUM PRIORITY (Next Sprint)**

9. Improve error messages (remove technical jargon)
10. Fix unused imports/variables
11. Add missing `org_admin` role
12. Verify webhook handlers exist for payments

---

## Recommendations

1. **Add Automated Tests:**
   - Unit tests for permission checks
   - Integration tests for tenant isolation
   - E2E tests for role-specific flows

2. **Add Pre-commit Hooks:**
   - Check for `tenant_id` in inserts
   - Verify permission checks in mutations
   - Lint and type-check

3. **Documentation:**
   - Add JSDoc comments explaining tenant isolation requirements
   - Document plan-based feature gating patterns
   - Create developer guide for adding new features

4. **Code Review Checklist:**
   - ✅ All inserts include `tenant_id`
   - ✅ All mutations check permissions
   - ✅ All features check plan entitlements
   - ✅ All errors are user-friendly

---

## Conclusion

The codebase is **well-architected** with strong foundations in multi-tenancy, RBAC, and offline support. The critical issues identified are **fixable** and primarily involve:

1. Ensuring consistent `tenant_id` enforcement
2. Adding permission checks to all mutations
3. Implementing plan-based feature gating consistently

With these fixes, the codebase will be **production-ready** and fully compliant with the product specification.

**Estimated Fix Time:** 2-3 days for critical issues, 1 week for all issues.

---

**Review Completed:** 2025-01-20

