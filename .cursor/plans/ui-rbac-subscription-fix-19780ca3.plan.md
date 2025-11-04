<!-- 19780ca3-7b0f-4b9d-be76-667e6bd5c92e 70d81b39-2fd7-4d76-88d3-3b56c35ace48 -->
# UI RBAC & Subscription Plan Remediation Plan

## Overview

This plan addresses critical UX issues where UI elements show "access denied" messages instead of hiding features based on subscription plans and roles. The goal is to create a seamless user experience where users only see features they can access, with no error messages for missing features.

## Phase 1: Fix Subscription Plan Integration (Critical)

### 1.1 Fix UnifiedFeatureGate Plan Lookup

**File:** `src/components/features/UnifiedFeatureGate.tsx`

- **Issue:** Line 91 hardcodes plan as "standalone-free"
- **Fix:** Replace with actual subscription lookup from `useEntitlements` hook
- **Action:** 
  - Import `useEntitlements` hook
  - Replace hardcoded plan with `subscription?.plan_code` or fetch from tenant subscription
  - Remove TODO comment
- **Priority:** Critical
- **Estimated Time:** 1 hour

### 1.2 Add Subscription Checks to Permission Hooks

**File:** `src/lib/rbac.tsx`

- **Issue:** `usePermission` only checks roles, not subscription plans
- **Fix:** Create unified hook that checks both role AND subscription
- **Action:**
  - Create `usePermissionWithPlan(permission, featureKey?)` hook
  - Check role first, then check subscription plan if featureKey provided
  - Update `ProtectedFeature` to optionally check subscription
- **Priority:** High
- **Estimated Time:** 2 hours

### 1.3 Update Pages to Use Subscription Checks

**Files:**

- `src/pages/admin/Enrollment.tsx`
- `src/pages/Staff.tsx`
- `src/pages/Grades.tsx`
- `src/pages/Fees.tsx`

**Action:**

- Replace page-level permission checks with route-level protection
- Remove Alert components showing access denied
- Ensure pages are protected by `RBACRoute` or route-level guards
- If conditional rendering needed, use `FeatureGate` with `fallback={null}`
- **Priority:** High
- **Estimated Time:** 3 hours

## Phase 2: Remove Access Denied Messages

### 2.1 Remove Page-Level Permission Alerts

**Files:**

- `src/pages/admin/Enrollment.tsx` (lines 18-29, 49-55, 116-122)
- `src/pages/Staff.tsx` (lines 20-29)
- `src/pages/Grades.tsx` (lines 18-27)
- `src/pages/Fees.tsx` (lines 19-28)

**Action:**

- Remove entire permission check blocks that return Alert components
- Remove conditional Alert rendering for tabs/features
- Replace with `FeatureGate` or `ProtectedFeature` components that return `null` when no access
- Ensure routes are protected at route definition level
- **Priority:** High
- **Estimated Time:** 2 hours

### 2.2 Update Route-Level Messages

**File:** `src/components/RBACRoute.tsx`

- **Current:** Shows toast "You don't have access to that page"
- **Action:** Consider making redirect silent for certain cases, or improve toast message
- **Priority:** Medium
- **Estimated Time:** 30 minutes

## Phase 3: Consolidate Feature Gate Components

### 3.1 Standardize on Single Feature Gate Component

**Decision:** Use `src/components/ui/FeatureGate.tsx` as the standard, OR fix `UnifiedFeatureGate` and use that.

**Option A: Use existing FeatureGate.tsx**

- Keep `src/components/ui/FeatureGate.tsx`
- Enhance it to check subscription plans if needed
- Remove all other feature gate components

**Option B: Fix and use UnifiedFeatureGate**

- Fix subscription plan lookup in `UnifiedFeatureGate`
- Make it the standard component
- Remove other feature gates

**Recommended:** Option A (simpler, less risk)

**Action:**

1. Audit all usages of feature gate components
2. Create migration guide for each component type
3. Update all usages to use standard component
4. Remove redundant components

- **Priority:** Medium
- **Estimated Time:** 4 hours

### 3.2 Remove Redundant Components

**Files to Remove/Consolidate:**

- `src/components/shared/FeatureGate.tsx` → Update usages, remove file
- `src/components/plan/PlanGate.tsx` → Update usages, remove file
- `src/components/entitlements/PlanGate.tsx` → Update usages, remove file
- `src/components/features/UnifiedFeatureGate.tsx` → Either fix and use OR remove

**Action:**

- Search codebase for all imports/usages
- Replace with standard component
- Delete files
- **Priority:** Medium
- **Estimated Time:** 2 hours

### 3.3 Keep ProtectedFeature for Simple Cases

**File:** `src/lib/rbac.tsx`

- **Status:** Keep `ProtectedFeature` component
- **Enhancement:** Add optional subscription check parameter
- **Action:** Add optional `featureKey` prop to check subscription plan
- **Priority:** Low
- **Estimated Time:** 1 hour

## Phase 4: Update Component Patterns

### 4.1 Standardize Feature Gate Usage

**Pattern to Use:**

```tsx
// Hide feature completely (no access)
<FeatureGate featureKey="bulk_import" fallback={null}>
  <BulkImportButton />
</FeatureGate>

// Or use ProtectedFeature for simple role checks
<ProtectedFeature permission="manage_staff">
  <Button>Add Staff</Button>
</ProtectedFeature>
```

**Action:**

- Create documentation/guide for developers
- Update all components to use standard pattern
- Remove any "showUpgradeCTA" or "showUpgradePrompt" patterns that display alerts
- **Priority:** Medium
- **Estimated Time:** 3 hours

### 4.2 Update Navigation Components

**Files:** Already correct ✅

- `src/components/AppSidebar.tsx`
- `src/components/IconSidebar.tsx`
- `src/components/FloatingMenu.tsx`

**Action:** No changes needed, but verify all routes are in capabilities map

- **Priority:** Low
- **Estimated Time:** 30 minutes

## Phase 5: Testing & Validation

### 5.1 Test Subscription Plan Integration

**Test Cases:**

1. Free plan user should not see premium features
2. Premium plan user should see all features
3. Role + plan combination should work correctly
4. Plan upgrade should immediately reflect in UI
5. Plan downgrade should hide features

**Action:**

- Create test cases for each subscription tier
- Test role + plan combinations
- Verify no access denied messages appear
- **Priority:** High
- **Estimated Time:** 3 hours

### 5.2 Test Feature Visibility

**Test Cases:**

1. User without access should not see feature at all
2. Navigation should not show inaccessible routes
3. Pages should not show error messages
4. Features should be hidden, not disabled

**Action:**

- Manual testing for each role
- Automated tests for feature gates
- **Priority:** High
- **Estimated Time:** 2 hours

### 5.3 Accessibility Testing

**Action:**

- Verify hidden features don't appear in screen readers
- Ensure focus management when features are hidden
- Test keyboard navigation
- **Priority:** Medium
- **Estimated Time:** 1 hour

## Phase 6: Documentation & Guidelines

### 6.1 Create Developer Guidelines

**Document:**

- When to use `FeatureGate` vs `ProtectedFeature`
- How to check subscription plans
- How to hide features (never show errors)
- Pattern examples

**File:** `docs/UI_RBAC_GUIDELINES.md`

- **Priority:** Medium
- **Estimated Time:** 2 hours

### 6.2 Update Existing Documentation

**Files:**

- `docs/CAPABILITY_BASED_RBAC.md` - Update with subscription plan info
- `docs/PLAN_GATING_GUIDE.md` - Update patterns
- Remove references to redundant components

**Priority:** Low

**Estimated Time:** 1 hour

## Implementation Order

### Sprint 1 (Critical - Week 1)

1. Fix subscription plan lookup in UnifiedFeatureGate (1h)
2. Remove access denied alerts from 4 pages (2h)
3. Test subscription integration (3h)

**Total: 6 hours**

### Sprint 2 (High Priority - Week 2)

4. Add subscription checks to permission hooks (2h)
5. Update pages to use subscription checks (3h)
6. Test feature visibility (2h)

**Total: 7 hours**

### Sprint 3 (Medium Priority - Week 3)

7. Consolidate feature gate components (4h)
8. Remove redundant components (2h)
9. Standardize component patterns (3h)

**Total: 9 hours**

### Sprint 4 (Polish - Week 4)

10. Create developer guidelines (2h)
11. Update documentation (1h)
12. Final testing and validation (2h)

**Total: 5 hours**

## Success Criteria

1. ✅ No "access denied" messages in UI
2. ✅ Features hidden based on subscription plan + role
3. ✅ Single standardized feature gate component
4. ✅ All subscription plans properly checked
5. ✅ Navigation correctly filters items
6. ✅ Smooth, seamless user experience
7. ✅ Industry-ready UX standards met

## Risk Mitigation

- **Risk:** Breaking existing functionality during consolidation
  - **Mitigation:** Comprehensive testing, gradual rollout
- **Risk:** Missing subscription checks in some components
  - **Mitigation:** Systematic audit, code review checklist
- **Risk:** Performance impact from additional checks
  - **Mitigation:** Use React Query caching, memoization

## Estimated Total Time

**27 hours** across 4 weeks

## Dependencies

- Subscription plan data available in `useEntitlements` hook
- Route definitions in `src/routes/` directory
- Capability mappings in `src/hooks/useCapabilities.ts`