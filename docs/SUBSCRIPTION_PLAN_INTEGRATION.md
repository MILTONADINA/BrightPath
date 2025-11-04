# Subscription Plan Integration Guide

## Overview

This guide explains how subscription plan-based feature gating is implemented across the application. The key principle is: **hide unavailable features, never show "upgrade required" messages**.

## Architecture

### Access Control Flow

```
User Role → Role Capabilities → Feature Registry → Plan Entitlements → UI Visibility
```

1. **Role Check**: User's role determines available routes/features (from `useCapabilities`)
2. **Plan Check**: Subscription plan determines if feature is enabled (from `useEntitlements`)
3. **UI Filtering**: Features are hidden if not available (not shown with upgrade messages)

### Key Components

1. **`useCapabilities` Hook** (`src/hooks/useCapabilities.ts`)
   - Maps roles to routes, features, and actions
   - `canUseFeature()` checks both role AND plan entitlements
   - `canAccessRoute()` checks role-based route access

2. **`useEntitlements` Hook** (`src/hooks/useEntitlements.ts`)
   - Fetches tenant subscription and entitlements
   - `hasFeature()` checks if feature is enabled in plan
   - `getLimit()` returns feature limits (quotas)

3. **`FeatureGate` Component** (`src/components/ui/FeatureGate.tsx`)
   - Standard component for feature gating
   - Hides elements by default (`fallback={null}`)
   - Never shows upgrade CTAs

## Implementation Patterns

### Navigation Filtering

Navigation items are automatically filtered by route access:

```tsx
// AppSidebar.tsx
const { canAccessRoute } = useCapabilities();

const visibleMenuItems = menuItems.filter((item) => {
  if (item.isLogout) return true;
  return canAccessRoute(item.url); // Checks role capabilities
});
```

**Note**: Routes are filtered by role, not subscription plan. Plan-gated features within routes should be wrapped with `FeatureGate`.

### Page-Level Feature Gating

Wrap subscription-dependent features with `FeatureGate`:

```tsx
import { FeatureGate } from "@/components/ui/FeatureGate";

function AnalyticsPage() {
  return (
    <div>
      <h1>Analytics</h1>

      {/* Basic analytics - all plans */}
      <BasicAnalytics />

      {/* Advanced analytics - premium plans only */}
      <FeatureGate featureKey="advanced_analytics" fallback={null}>
        <AdvancedAnalytics />
      </FeatureGate>

      {/* Custom reports - enterprise plans only */}
      <FeatureGate featureKey="custom_reports" fallback={null}>
        <CustomReportsBuilder />
      </FeatureGate>
    </div>
  );
}
```

### Button/Action Gating

Conditionally render buttons based on feature access:

```tsx
import { FeatureGate } from "@/components/ui/FeatureGate";
import { useCapabilities } from "@/hooks/useCapabilities";

function StudentManagement() {
  const { canUseFeature } = useCapabilities();
  const [hasBulkImport, setHasBulkImport] = useState(false);

  useEffect(() => {
    canUseFeature("bulk_import").then(setHasBulkImport);
  }, [canUseFeature]);

  return (
    <div>
      <Button>Add Student</Button>

      {hasBulkImport && (
        <Button variant="outline">Bulk Import</Button>
      )}

      {/* Or use FeatureGate */}
      <FeatureGate action="bulk_import" fallback={null}>
        <Button variant="outline">Bulk Import</Button>
      </FeatureGate>
    </div>
  );
}
```

### Tab/Section Gating

Hide entire tabs or sections based on subscription:

```tsx
import { FeatureGate } from "@/components/ui/FeatureGate";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

function SettingsPage() {
  return (
    <Tabs>
      <TabsList>
        <TabsTrigger value="general">General</TabsTrigger>
        <TabsTrigger value="integrations">Integrations</TabsTrigger>
        <FeatureGate featureKey="advanced_settings" fallback={null}>
          <TabsTrigger value="advanced">Advanced</TabsTrigger>
        </FeatureGate>
      </TabsList>

      <TabsContent value="general">...</TabsContent>
      <TabsContent value="integrations">...</TabsContent>
      <FeatureGate featureKey="advanced_settings" fallback={null}>
        <TabsContent value="advanced">...</TabsContent>
      </FeatureGate>
    </Tabs>
  );
}
```

## Feature Keys Reference

### Core Features
- `student_management` - Student CRUD operations
- `staff_management` - Staff CRUD operations
- `attendance_tracking` - Attendance module
- `grade_management` - Grade entry and management

### Analytics & Reports
- `analytics_dashboard` - Basic analytics (Standard+)
- `advanced_analytics` - Advanced analytics with trends (Pro+)
- `custom_reports` - Custom report builder (Enterprise+)
- `export_reports` - Report export functionality

### Communication
- `sms_messaging` - SMS notifications (Basic+)
- `whatsapp_messaging` - WhatsApp messaging (Standard+)
- `email_messaging` - Email notifications (all plans)
- `bulk_communications` - Bulk messaging (Pro+)

### Integrations
- `api_access` - REST API access (Enterprise+)
- `webhook_integrations` - Webhook support (Pro+)
- `sso_integration` - SSO/SAML integration (Enterprise+)
- `csv_import_export` - CSV import/export (Standard+)

### Advanced Features
- `bulk_operations` - Bulk create/update operations (Pro+)
- `advanced_scheduling` - Advanced timetable features (Pro+)
- `custom_fields` - Custom field support (Enterprise+)
- `multi_language` - Multi-language support (Pro+)

### Limits (Quotas)
- `max_students` - Student limit (varies by plan)
- `max_staff` - Staff limit (varies by plan)
- `max_storage_gb` - Storage limit (varies by plan)
- `max_payment_rails` - Payment gateway limit (varies by plan)

## Best Practices

### 1. Always Use FeatureGate

**Don't:**
```tsx
// ❌ Don't check plans manually
const { subscription } = useEntitlements();
if (subscription?.plan === 'enterprise') {
  return <AdvancedFeature />;
}
```

**Do:**
```tsx
// ✅ Use FeatureGate
<FeatureGate featureKey="advanced_feature" fallback={null}>
  <AdvancedFeature />
</FeatureGate>
```

### 2. Hide, Don't Show

**Don't:**
```tsx
// ❌ Don't show upgrade messages
<FeatureGate featureKey="feature" showUpgradeCTA={true}>
  <Feature />
</FeatureGate>
```

**Do:**
```tsx
// ✅ Hide unavailable features
<FeatureGate featureKey="feature" fallback={null}>
  <Feature />
</FeatureGate>
```

### 3. Route-Level Protection

Protect entire pages at route level, not component level:

```tsx
// routes/analytics.routes.tsx
<Route
  path="/analytics"
  element={
    <RBACRoute path="/analytics">
      <AnalyticsPage />
    </RBACRoute>
  }
/>
```

### 4. Feature-Level Protection

Protect specific features within pages:

```tsx
// pages/Analytics.tsx
function AnalyticsPage() {
  return (
    <div>
      <BasicCharts /> {/* Always visible */}

      <FeatureGate featureKey="advanced_analytics" fallback={null}>
        <AdvancedCharts /> {/* Hidden if not in plan */}
      </FeatureGate>
    </div>
  );
}
```

## Testing Subscription Gating

### Manual Testing Checklist

1. **Test with Different Plans:**
   - [ ] Free plan: Verify premium features are hidden
   - [ ] Basic plan: Verify Standard+ features are hidden
   - [ ] Standard plan: Verify Pro+ features are hidden
   - [ ] Pro plan: Verify Enterprise+ features are hidden
   - [ ] Enterprise plan: Verify all features are visible

2. **Test with Different Roles:**
   - [ ] Admin: Can access admin features
   - [ ] Teacher: Can access teacher features
   - [ ] Student: Can access student features
   - [ ] Verify role-gated features are hidden for other roles

3. **Test Navigation:**
   - [ ] Verify menu items are filtered correctly
   - [ ] Verify inaccessible routes redirect appropriately
   - [ ] Verify no "access denied" messages appear

### Automated Testing

```tsx
// Example test
describe('Subscription Gating', () => {
  it('hides advanced analytics for free plan', async () => {
    const { getByText, queryByText } = render(
      <FeatureGate featureKey="advanced_analytics" fallback={null}>
        <AdvancedAnalytics />
      </FeatureGate>
    );

    // Mock free plan
    mockEntitlements({ plan: 'free' });

    // Should not render AdvancedAnalytics
    expect(queryByText('Advanced Analytics')).not.toBeInTheDocument();
  });
});
```

## Migration Checklist

When adding subscription gating to a feature:

- [ ] Identify feature key in feature registry
- [ ] Add feature key to plan matrix (which plans include it)
- [ ] Wrap feature UI with `FeatureGate` component
- [ ] Set `fallback={null}` to hide when unavailable
- [ ] Test with different subscription plans
- [ ] Verify feature is hidden (not shown with upgrade message)
- [ ] Update navigation if feature has dedicated route
- [ ] Document feature key in this guide

## Troubleshooting

### Feature Not Hiding

**Problem**: Feature is visible even when not in plan.

**Solution**:
1. Verify feature key is correct in `FeatureGate`
2. Check plan matrix includes feature for current plan
3. Verify `useEntitlements` is returning correct entitlements
4. Check browser console for errors

### Navigation Item Still Visible

**Problem**: Navigation item shows even when feature is not available.

**Solution**:
1. Navigation filters by route access, not feature access
2. If route is accessible but feature isn't, wrap feature in page with `FeatureGate`
3. Or add route to `ROLE_CAPABILITIES` with feature requirement

### Performance Issues

**Problem**: Multiple `FeatureGate` checks causing performance issues.

**Solution**:
1. Use `useCapabilities` hook for programmatic checks
2. Batch feature checks where possible
3. Cache entitlements (already done via React Query)

## Related Documentation

- [Feature Gate Migration Guide](./FEATURE_GATE_MIGRATION.md)
- [Capability-Based RBAC](./CAPABILITY_BASED_RBAC.md)
- [Plan Gating Guide](./PLAN_GATING_GUIDE.md)

