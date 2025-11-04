# Feature Gate Migration Guide

## Overview

This guide helps migrate from deprecated feature gate components to the standard `FeatureGate` component.

## Standard Component

**Use:** `FeatureGate` from `@/components/ui/FeatureGate`

This is the single source of truth for all feature and action-based access control. It:
- Checks both role capabilities and subscription plan entitlements
- Hides elements by default (no upgrade CTAs in UI)
- Supports multiple check types (feature, action, permission)

## Migration Paths

### 1. UnifiedFeatureGate → FeatureGate

**Old:**
```tsx
import { UnifiedFeatureGate } from "@/components/features/UnifiedFeatureGate";

<UnifiedFeatureGate featureId="student_management" showUpgradeCTA={true}>
  <StudentList />
</UnifiedFeatureGate>
```

**New:**
```tsx
import { FeatureGate } from "@/components/ui/FeatureGate";

<FeatureGate featureKey="student_management" fallback={null}>
  <StudentList />
</FeatureGate>
```

**Changes:**
- `featureId` → `featureKey`
- Remove `showUpgradeCTA` (always hides if no access)
- Explicitly set `fallback={null}` to hide element

---

### 2. PlanGate → FeatureGate

**Old:**
```tsx
import { PlanGate } from "@/components/entitlements/PlanGate";

<PlanGate featureKey="student_management" showUpgradeCTA={true}>
  <StudentList />
</PlanGate>
```

**New:**
```tsx
import { FeatureGate } from "@/components/ui/FeatureGate";

<FeatureGate featureKey="student_management" fallback={null}>
  <StudentList />
</FeatureGate>
```

**Changes:**
- Remove `showUpgradeCTA` prop
- Explicitly set `fallback={null}` to hide element

---

### 3. FeatureGuard → FeatureGate

**Old:**
```tsx
import { FeatureGuard } from "@/components/entitlements/FeatureGuard";

<FeatureGuard featureKey="student_management">
  <StudentList />
</FeatureGuard>
```

**New:**
```tsx
import { FeatureGate } from "@/components/ui/FeatureGate";

<FeatureGate featureKey="student_management" fallback={null}>
  <StudentList />
</FeatureGate>
```

**Changes:**
- Same API, just import from different location
- Explicitly set `fallback={null}` to hide element

---

### 4. ProtectedFeature → FeatureGate

**Old:**
```tsx
import { ProtectedFeature } from "@/lib/rbac";

<ProtectedFeature permission="manage_students">
  <StudentManagement />
</ProtectedFeature>
```

**New:**
```tsx
import { FeatureGate } from "@/components/ui/FeatureGate";

<FeatureGate permission="manage_students" fallback={null}>
  <StudentManagement />
</FeatureGate>
```

**Changes:**
- Use `permission` prop (same as before)
- Import from different location
- Explicitly set `fallback={null}` to hide element

**Note:** `ProtectedFeature` only checks role permissions, not subscription plans. The new `FeatureGate` with `permission` prop also only checks role permissions for backward compatibility. To add plan checks, migrate to `featureKey` instead.

---

## FeatureGate API

### Props

| Prop | Type | Description |
|------|------|-------------|
| `featureKey` | `string?` | Feature key to check (role + plan) |
| `action` | `string?` | Action to check (role only) |
| `permission` | `keyof FEATURE_PERMISSIONS?` | Permission key (role only, legacy) |
| `children` | `ReactNode` | Content to render if access granted |
| `fallback` | `ReactNode?` | Content to render if access denied (default: `null`) |
| `loading` | `ReactNode?` | Loading state UI (default: spinner) |

### Usage Examples

**Feature Check (Role + Plan):**
```tsx
<FeatureGate featureKey="student_management" fallback={null}>
  <StudentList />
</FeatureGate>
```

**Action Check (Role Only):**
```tsx
<FeatureGate action="create_invoices" fallback={null}>
  <Button>Create Invoice</Button>
</FeatureGate>
```

**Permission Check (Role Only, Legacy):**
```tsx
<FeatureGate permission="manage_students" fallback={null}>
  <StudentManagement />
</FeatureGate>
```

**With Custom Fallback:**
```tsx
<FeatureGate featureKey="advanced_analytics" fallback={<UpgradePrompt />}>
  <AdvancedAnalytics />
</FeatureGate>
```

**With Custom Loading:**
```tsx
<FeatureGate
  featureKey="student_management"
  loading={<Skeleton className="h-20 w-full" />}
>
  <StudentList />
</FeatureGate>
```

---

## Design Principles

1. **Hide, Don't Show**: Elements unavailable to users should be hidden, not shown with "upgrade required" messages
2. **Route-Level Protection**: Pages should be protected at route level, not component level
3. **Consistent API**: All feature gating uses the same component
4. **Plan + Role**: Always check both subscription plan and role capabilities

---

## Checklist

When migrating a component:

- [ ] Replace deprecated component import with `FeatureGate`
- [ ] Update prop names if needed (`featureId` → `featureKey`)
- [ ] Remove `showUpgradeCTA` / `showUpgrade` props
- [ ] Set `fallback={null}` explicitly to hide element
- [ ] Test with different roles and subscription plans
- [ ] Verify element is hidden (not shown with upgrade message)

---

## Questions?

If you're unsure which prop to use:
- **`featureKey`**: For features that depend on subscription plan
- **`action`**: For role-based actions (create, edit, delete)
- **`permission`**: For legacy FEATURE_PERMISSIONS checks (migrate to `featureKey` when possible)

