# Phase 1 Integration Guide

Quick reference for integrating Phase 1 features into your app.

## Entitlements (Plan Gating)

### Option 1: PlanGate Component (Recommended for Full Sections)
```tsx
import { PlanGate } from "@/components/entitlements/PlanGate";

<PlanGate featureKey="analytics_dashboard">
  <YourAnalyticsComponent />
</PlanGate>
```
- Shows upgrade CTA automatically if feature not available
- Good for entire pages or major sections

### Option 2: FeatureGuard (For UI Elements)
```tsx
import { FeatureGuard } from "@/components/entitlements/FeatureGuard";

<FeatureGuard 
  featureKey="whatsapp_messaging"
  fallback={<p>WhatsApp not available</p>}
>
  <Button>Send WhatsApp</Button>
</FeatureGuard>
```
- Lighter weight, no upgrade CTA
- Good for buttons, menu items, conditional features

### Option 3: useEntitlements Hook (Programmatic)
```tsx
import { useEntitlements } from "@/hooks/useEntitlements";

const { planInfo, hasFeature, canPerformAction } = useEntitlements();

// Check feature
const hasWhatsApp = await hasFeature("whatsapp_messaging");

// Check limit
const result = await canPerformAction("max_students", currentCount + 10);
if (!result.allowed) {
  toast({ title: result.reason, variant: "destructive" });
}
```

## Feature Keys Reference

### Messaging
- `in_app_messaging` - In-app notifications (all plans)
- `email_messaging` - Email notifications (all plans)
- `sms_messaging` - SMS messages (Basic+)
- `whatsapp_messaging` - WhatsApp messages (Standard+)

### Core Features
- `attendance_tracking` - Attendance module (Basic+)
- `parent_portal` - Parent portal access (Basic+)
- `analytics_dashboard` - Analytics & reports (Standard+)
- `custom_reports` - Custom report builder (Advanced)
- `api_access` - REST API access (Advanced)

### Parameters (Limits)
- `max_students` - Student limit (200/500/2000/unlimited)
- `max_storage_gb` - File storage limit (1/5/20/100)
- `max_payment_rails` - Payment providers (0/1/2/unlimited)

## Step-Up Verification

### When to Use
- Plan upgrades/downgrades
- Payment connector configuration
- Creating network institutions (Group Owners)
- Any sensitive financial action

### Implementation
```tsx
import { useStepUpVerification } from "@/hooks/useStepUpVerification";
import { StepUpVerification } from "@/components/guards/StepUpVerification";

const {
  isVerifying,
  pendingAction,
  requireVerification,
  handleVerified,
  handleCancel,
} = useStepUpVerification();

const handleSensitiveAction = () => {
  requireVerification("Update payment settings", () => {
    // Action executes after phone verification
    updatePaymentSettings();
  });
};

// In JSX
<StepUpVerification
  action={pendingAction?.name || ""}
  onVerified={handleVerified}
  onCancel={handleCancel}
  open={isVerifying}
/>
```

## Consent-Based Messaging

### Single Message with Consent Check
```tsx
import { MessageComposer } from "@/components/messaging/MessageComposer";

<MessageComposer
  recipientId={parent.id}
  recipientName={parent.name}
  onSent={() => toast({ title: "Message sent" })}
/>
```
- Automatically checks consent
- Falls back to alternate channels
- Shows status to sender

### Bulk Messaging with Consent
```tsx
import { consentService } from "@/lib/consents/consentService";

const recipientIds = ["user1", "user2", "user3"];
const channel = "whatsapp";

// Bulk check
const consentMap = await consentService.bulkCheckConsent(recipientIds, channel);

// Filter to consented users only
const consentedUsers = recipientIds.filter(id => consentMap.get(id) === true);

// Send to consented users
await sendBulkMessage(consentedUsers, message, channel);
```

### Consent Management UI
Link users to `/settings/communication-preferences` to manage their channel consents.

## Navigation with Entitlements

### Filter Menu Items by Plan
```tsx
import { useNavigation } from "@/hooks/useNavigation";

const menuItems = [
  { title: "Dashboard", href: "/dashboard" },
  { title: "Attendance", href: "/attendance", featureKey: "attendance_tracking" },
  { title: "Analytics", href: "/analytics", featureKey: "analytics_dashboard" },
];

const { items, planInfo } = useNavigation(menuItems);

// items now filtered by available features
```

## API Middleware (Backend)

### Edge Function with Entitlement Check
```typescript
import { EntitlementsMiddleware } from "@/lib/middleware/entitlementsMiddleware";

// Check feature access
await EntitlementsMiddleware.requireFeature(tenantId, "api_access");

// Check usage limit
await EntitlementsMiddleware.requireWithinLimit(
  tenantId,
  "max_students",
  currentStudentCount + 1
);

// Catch EntitlementError
try {
  await EntitlementsMiddleware.requireFeature(tenantId, "custom_reports");
} catch (error) {
  if (error.code === "ENTITLEMENT_REQUIRED") {
    return Response.json({
      error: error.message,
      featureKey: error.featureKey,
      currentPlan: error.currentPlan,
    }, { status: 403 });
  }
}
```

## Feature Flags

### Check Flag Before Using Feature
```tsx
import { featureFlags } from "@/lib/featureFlags";

// In component
const isEnabled = await featureFlags.isEnabled("entitlements_v1");

if (!isEnabled) {
  // Fallback to legacy behavior
  return <LegacyComponent />;
}

return <NewEntitlementsComponent />;
```

### Available Flags
- `entitlements_v1` - Enable plan gating
- `otp_signup` - Phone OTP signup
- `networks_flow` - Group Owner features
- `platform_console` - Platform admin UI
- `payments_skeleton` - Payment providers
- `consents_enforcement` - Consent checks

## Testing

### Test Accounts
After running `seed-phase1-data`:
- **Platform Admin**: platform@admin.local / admin123456
- **Demo Network**: "Demo Network" with 2 schools
- **Mock M-Pesa**: Configured on first school

### Quick Tests
1. **Entitlements**: Downgrade to Free → verify features hidden
2. **OTP**: Go to `/school-admin/signup` → enter phone → verify
3. **Step-up**: Try payment settings → should require phone verification
4. **Consents**: Toggle channels at `/settings/communication-preferences`
5. **Platform**: Login as platform admin → access `/platform/flags`

## Examples

Visit `/examples` for live demonstrations of all integration patterns.

## Common Issues

### "Feature not working"
- Check feature flag is enabled via Platform Console
- Verify plan has the feature in `platform.plan_catalog`
- Check for overrides in `tenant_feature_overrides`

### "Can't send messages"
- Check recipient has consented to channel
- Use `MessageComposer` to see fallback channels
- Check feature flag `consents_enforcement` is enabled

### "Phone verification not working"
- Ensure `otp_signup` flag is enabled
- Check `profiles.phone` is set
- Verify OTP provider credentials (when using real providers)

---

**See also:**
- `docs/ROLLOUT.md` - Progressive rollout plan
- `docs/PHASE1_IMPLEMENTATION.md` - Technical architecture
- `/examples` - Live code examples
