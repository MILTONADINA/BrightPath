# Plan Gating & Entitlements Guide

## Overview

The plan gating system enforces feature access based on a tenant's active subscription plan. It supports 8 plan tiers with granular feature controls and custom overrides.

## Plan Tiers

### Standalone Schools
- **Free**: Setup & pilots (200 students max, 1 admin)
- **Basic**: Essential K-12 management (attendance, parent portal, 1 payment rail)
- **Standard**: Advanced features (analytics, 2 payment rails, WhatsApp)
- **Advanced**: Enterprise features (API access, SSO, custom reports)

### Group Networks
- **Starter**: Up to 5 institutions with cross-school dashboards
- **Growth**: Up to 20 institutions with bulk onboarding
- **Enterprise**: Unlimited institutions with custom integrations
- **Custom**: Tailored plans with contract overrides

## Database Schema

### Tables

**plan_definitions**: Catalog of available plans
- tier (enum), name, description, is_group_plan
- monthly_price, yearly_price, metadata

**plan_entitlements**: Feature flags per plan
- plan_tier, feature_key, limit_value, is_enabled
- Example: `('free', 'max_students', 200, true)`

**tenant_plans**: Active subscriptions
- tenant_id, plan_tier, status, billing_cycle
- started_at, expires_at

**contract_overrides**: Custom modifications
- tenant_id, feature_key, override_value, is_enabled
- reason, expires_at, created_by

### Function

```sql
get_tenant_entitlements(p_tenant_id UUID)
```
Returns merged entitlements (base plan + overrides) for a tenant.

## React Hooks

### useTenantPlan()
```typescript
const { data: plan } = useTenantPlan();
// Returns: { plan_tier, status, billing_cycle, expires_at }
```

### useEntitlements()
```typescript
const { data: entitlements } = useEntitlements();
// Returns: [{ feature_key, limit_value, is_enabled }]
```

### useFeatureAccess(featureKey)
```typescript
const { isEnabled, hasAccess, limit } = useFeatureAccess('attendance');
```

### useFeatureLimit(featureKey, currentUsage)
```typescript
const { canUse, limit, used, remaining, percentUsed } = 
  useFeatureLimit('max_students', 150);
```

## Components

### PlanGate
Conditionally renders content based on feature access:
```tsx
<PlanGate featureKey="attendance">
  <AttendanceModule />
</PlanGate>
```

Props:
- `featureKey`: Feature to check
- `fallback`: Custom UI when not available
- `showUpgrade`: Show upgrade CTA (default: true)

### UpgradeCTA
Shows upgrade prompt for locked features:
```tsx
<UpgradeCTA featureKey="whatsapp_connector" compact={false} />
```

### UsageMeter
Displays usage progress for limited features:
```tsx
<UsageMeter 
  featureKey="max_students"
  currentUsage={studentCount}
  label="Students"
/>
```

## Feature Keys

### Core Features
- `departments`, `classes`, `announcements`, `assignments`
- `csv_import`, `offline_packs`, `language_packs`

### Attendance & Portal
- `attendance` (lesson + homeroom tracking)
- `parent_portal` (parent access to grades/fees)

### Finance
- `fee_invoices` (automated invoice generation)
- `payment_rails` (M-Pesa, card gateways)

### Communication
- `sms_notifications`, `whatsapp_connector`

### Analytics & Reports
- `analytics` (basic dashboards)
- `advanced_analytics` (trends, predictions)
- `custom_reports` (export, custom queries)

### Integrations
- `sis_integration` (CSV/SFTP imports)
- `api_access` (REST API)
- `lti_integration` (LTI 1.3)
- `sso` (SAML/OIDC)

### Group Features
- `cross_school_dashboards`, `policy_templates`
- `centralized_billing`, `delegated_admins`
- `bulk_onboarding`, `multi_country`

## Usage Examples

### Protecting a Route
```tsx
import { useFeatureAccess } from "@/hooks/usePlanGating";

function AttendancePage() {
  const { hasAccess } = useFeatureAccess('attendance');
  
  if (!hasAccess) {
    return <UpgradeCTA featureKey="attendance" />;
  }
  
  return <AttendanceModule />;
}
```

### Checking Limits
```tsx
function AddStudentButton() {
  const { data: students } = useStudents();
  const { canUse, limit, remaining } = useFeatureLimit(
    'max_students', 
    students?.length
  );
  
  return (
    <>
      <Button disabled={!canUse}>
        Add Student {limit && `(${remaining} slots left)`}
      </Button>
      {!canUse && <UpgradeCTA featureKey="max_students" compact />}
    </>
  );
}
```

### Conditional Feature Display
```tsx
<PlanGate featureKey="analytics">
  <AnalyticsDashboard />
</PlanGate>

<PlanGate featureKey="whatsapp_connector" showUpgrade={false}>
  <WhatsAppSettings />
</PlanGate>
```

### Usage Meter in Settings
```tsx
<UsageMeter 
  featureKey="max_students"
  currentUsage={studentCount}
  label="Students enrolled"
  showUpgrade={true}
/>
```

## Contract Overrides (Owner/Vendor Only)

Owners can create custom modifications:
```sql
INSERT INTO contract_overrides (
  tenant_id,
  feature_key,
  override_value,
  is_enabled,
  reason,
  created_by
) VALUES (
  'tenant-uuid',
  'max_students',
  500,
  true,
  'Pilot program extension',
  'owner-uuid'
);
```

Overrides take precedence over base plan entitlements.

## Plan Upgrade Flow

1. User navigates to `/plans` or `/settings/subscription`
2. PlanSelection page shows available plans
3. User selects billing cycle (monthly/yearly)
4. On upgrade:
   - Current plan status → 'inactive'
   - New tenant_plan record created
   - Entitlements cache invalidated
5. Feature access immediately reflects new plan

## Best Practices

1. **Always check entitlements server-side**: Client checks are for UX only
2. **Use PlanGate for conditional rendering**: Cleaner than manual checks
3. **Show usage meters near limits**: Proactive upgrade prompts
4. **Cache entitlements**: 5-minute stale time prevents excessive queries
5. **Graceful degradation**: Provide fallbacks for locked features
6. **Clear upgrade paths**: Always show why and how to upgrade

## Security

- RLS policies enforce tenant isolation
- Only owners can create contract_overrides
- Plan changes are audited (tenant_plans.updated_at)
- Expired overrides are automatically filtered out
- Server-side validation in edge functions/RPCs

## Next Steps

- [ ] Add payment gateway integration (Phase 2.1)
- [ ] Implement plan change proration
- [ ] Add usage tracking per feature
- [ ] Create admin dashboard for plan analytics
- [ ] Add webhook notifications for plan expiry
