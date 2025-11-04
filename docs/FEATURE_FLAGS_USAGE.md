# Feature Flags Usage Guide

## Overview

Feature flags provide runtime toggles for controlling feature availability across the platform. They are used in addition to entitlement checks (role + plan) to enable gradual rollouts and quick rollbacks for risky features.

## Architecture

### Two-Level Gating System

1. **Feature Flags** (Platform-level): Global on/off switches for risky features
   - Managed by platform admins
   - Stored in `feature_flags` table
   - Cached in-memory with 60s TTL
   - Can be overridden via environment variables

2. **Entitlements** (Tenant-level): Role + plan-based access control
   - Managed by subscription plans
   - Checked via `FeatureGate` component
   - Always checked in addition to feature flags

### When to Use Feature Flags

✅ **Use feature flags for:**
- New experimental features (beta/alpha)
- Risky UI changes that need quick rollback
- Features that may cause performance issues
- A/B testing scenarios
- Gradual rollout control

❌ **Don't use feature flags for:**
- Standard subscription plan features (use entitlements)
- Role-based permissions (use RBAC)
- User preferences (use settings)

## Usage Patterns

### Pattern 1: Feature Flag + Entitlement Check

For risky features that also require plan/role access:

```tsx
import { useFeatureFlag } from "@/lib/featureFlags";
import { FeatureGate } from "@/components/ui/FeatureGate";

function RiskyFeature() {
  const { data: isFlagEnabled, isLoading } = useFeatureFlag("payments_webhooks");

  if (isLoading) return <Loader />;

  // First check: Feature flag (platform-level)
  if (!isFlagEnabled) return null;

  // Second check: Entitlements (role + plan)
  return (
    <FeatureGate featureKey="advanced_payments">
      <AdvancedPaymentsFeature />
    </FeatureGate>
  );
}
```

### Pattern 2: Conditional Rendering with Hook

```tsx
import { useFeatureFlag } from "@/lib/featureFlags";

function MyComponent() {
  const { data: isEnabled } = useFeatureFlag("analytics_kpis");

  return (
    <div>
      <BasicAnalytics />
      {isEnabled && (
        <FeatureGate featureKey="advanced_analytics">
          <AdvancedAnalytics />
        </FeatureGate>
      )}
    </div>
  );
}
```

### Pattern 3: Combined Guard Component

For reusable risky feature guards:

```tsx
import { useFeatureFlag } from "@/lib/featureFlags";
import { FeatureGate } from "@/components/ui/FeatureGate";

interface RiskyFeatureGuardProps {
  flagKey: string;
  featureKey: string;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

function RiskyFeatureGuard({
  flagKey,
  featureKey,
  children,
  fallback = null
}: RiskyFeatureGuardProps) {
  const { data: isFlagEnabled, isLoading } = useFeatureFlag(flagKey as any);

  if (isLoading) return <Loader2 className="h-4 w-4 animate-spin" />;
  if (!isFlagEnabled) return <>{fallback}</>;

  return (
    <FeatureGate featureKey={featureKey} fallback={fallback}>
      {children}
    </FeatureGate>
  );
}

// Usage:
<RiskyFeatureGuard flagKey="payments_webhooks" featureKey="advanced_payments">
  <PaymentWebhooksUI />
</RiskyFeatureGuard>
```

## Available Feature Flags

### Phase 1 Flags
- `per_schema_isolation` - Per-tenant schema isolation
- `entitlements_v1` - Entitlements system v1
- `otp_signup` - OTP-based signup flow
- `platform_console` - Platform admin console
- `networks_flow` - Network/multi-school flow
- `payments_skeleton` - Payment infrastructure skeleton
- `consents_enforcement` - Consent management enforcement

### Phase 2 Flags
- `payments_webhooks` - Payment webhook processing
- `offline_packs` - Offline functionality packages

### Phase 3 Flags
- `analytics_kpis` - Advanced analytics and KPIs
- `multilingual_packs` - Multilingual support packages

## Platform Admin Management

### Accessing Feature Flags UI

Navigate to: `/platform-admin/feature-flags`

**Required Role:** `platform_admin` or `vendor`

### Managing Flags

1. **View All Flags**: See all feature flags with their current status
2. **Toggle Flag**: Use the switch to enable/disable a flag
3. **Monitor Impact**: Changes take effect immediately (60s cache TTL)

### Emergency Rollback

Feature flags can be overridden via environment variables for emergency rollbacks:

```bash
# Disable a flag globally
VITE_FF_PAYMENTS_WEBHOOKS=false

# Enable a flag globally
VITE_FF_PAYMENTS_WEBHOOKS=true
```

Environment variable overrides take precedence over database values.

## Best Practices

### 1. Always Combine with Entitlements

✅ **Do:**
```tsx
const { data: isFlagEnabled } = useFeatureFlag("risky_feature");
if (!isFlagEnabled) return null;
return <FeatureGate featureKey="feature">...</FeatureGate>;
```

❌ **Don't:**
```tsx
// Don't rely on feature flag alone
const { data: isEnabled } = useFeatureFlag("risky_feature");
if (isEnabled) return <Feature />; // Missing entitlement check!
```

### 2. Fail Closed

Feature flags fail closed (return `false` on error) to prevent unintended access:

```tsx
// If flag check fails, feature is disabled
const { data: isEnabled } = useFeatureFlag("risky_feature");
// isEnabled will be false if check fails
```

### 3. Cache Considerations

- Feature flags are cached for 60 seconds
- Cache is invalidated when flags are toggled via admin UI
- For immediate effect, use environment variable override

### 4. Testing

```tsx
// In tests, mock feature flags:
vi.mock("@/lib/featureFlags", () => ({
  featureFlags: {
    isEnabled: vi.fn().mockResolvedValue(true),
  },
}));
```

## API Reference

### `useFeatureFlag(key: FeatureFlagKey)`

Hook to check if a feature flag is enabled.

**Returns:**
```typescript
{
  data: boolean | undefined;
  isLoading: boolean;
  error: Error | null;
}
```

**Example:**
```tsx
const { data: isEnabled, isLoading } = useFeatureFlag("payments_webhooks");
```

### `featureFlags.isEnabled(key: FeatureFlagKey): Promise<boolean>`

Direct service method to check flag status.

**Example:**
```tsx
const isEnabled = await featureFlags.isEnabled("payments_webhooks");
```

### `featureFlags.getAll(): Promise<FeatureFlag[]>`

Get all feature flags (platform admin only).

**Example:**
```tsx
const flags = await featureFlags.getAll();
```

### `featureFlags.toggle(key: FeatureFlagKey, value: boolean): Promise<void>`

Toggle a feature flag (platform admin only).

**Example:**
```tsx
await featureFlags.toggle("payments_webhooks", true);
```

## Migration Guide

### Adding a New Feature Flag

1. **Add to Type Definition:**
```typescript
// src/lib/featureFlags.ts
type FeatureFlagKey =
  | "existing_flags"
  | "new_risky_feature"; // Add here
```

2. **Create Database Entry:**
```sql
INSERT INTO feature_flags (key, value, description)
VALUES ('new_risky_feature', false, 'Description of the feature');
```

3. **Use in Component:**
```tsx
const { data: isEnabled } = useFeatureFlag("new_risky_feature");
if (!isEnabled) return null;
```

4. **Add to Platform Admin UI:**
The `FeatureFlagsManager` component automatically displays all flags from the database.

## Troubleshooting

### Flag Not Working

1. **Check Cache**: Wait 60 seconds or clear cache programmatically
2. **Check Environment**: Verify no env var override
3. **Check Database**: Confirm flag exists and has correct value
4. **Check Permissions**: Ensure user has platform_admin role

### Flag Changes Not Reflecting

- Cache TTL is 60 seconds - wait or refresh
- Check browser console for errors
- Verify database update succeeded

## Related Documentation

- [Feature Gate Migration](./FEATURE_GATE_MIGRATION.md) - Migrating to FeatureGate component
- [Subscription Plans](./SUBSCRIPTION_PLAN_INTEGRATION.md) - Plan-based entitlements
- [RBAC Guide](./CAPABILITY_BASED_RBAC.md) - Role-based access control

