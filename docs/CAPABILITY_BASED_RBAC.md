# Capability-Based RBAC Implementation

## Overview

This system implements strict role-based UI enforcement where users only see features they can access. No "Access Denied" pages - instead, soft redirects with friendly toast messages.

## Key Components

### 1. useCapabilities Hook (`src/hooks/useCapabilities.ts`)

Central hook that maps roles to allowed routes, features, and actions.

```typescript
const { canAccessRoute, canUseFeature, canPerformAction, getHomeRoute } = useCapabilities();
```

**Functions:**
- `canAccessRoute(route)`: Check if user can access a specific route
- `canUseFeature(featureKey)`: Async check for feature access (role + plan)
- `canPerformAction(action)`: Check if user can perform an action
- `getHomeRoute()`: Get user's appropriate landing page

### 2. RBACRoute Component (`src/components/RBACRoute.tsx`)

Route guard that:
- Blocks unauthorized access at route level
- Prevents network requests for forbidden routes
- Soft redirects with toast notification
- Returns null to prevent component render

### 3. ProtectedRoute Component (`src/components/ProtectedRoute.tsx`)

Enhanced protected route that:
- Handles authentication
- Enforces email verification
- Checks password change requirements
- Uses capabilities for route access
- Soft redirects unauthorized access

### 4. FeatureGate Component (`src/components/ui/FeatureGate.tsx`)

Conditional rendering based on features/actions:

```tsx
<FeatureGate featureKey="student_management" fallback={<UpgradePrompt />}>
  <StudentList />
</FeatureGate>

<FeatureGate action="create_invoices">
  <Button>Create Invoice</Button>
</FeatureGate>
```

### 5. Navigation Components

All navigation components (FloatingMenu, IconSidebar, AppSidebar) filter items based on:
1. Role match
2. Route access capability

## Role Capabilities Map

Each role has explicitly defined:
- **routes**: Array of allowed route paths
- **features**: Array of feature keys
- **actions**: Array of permitted actions

### Owner
- Routes: `/owner/*`
- Features: Organization management, network overview, billing
- Actions: Manage schools, assign principals
- **Cannot see**: Students, staff, grades, attendance, teacher tools

### Platform Admin (Vendor)
- Routes: `/platform-admin/*`
- Features: Tenant management, subscription management
- Actions: Manage tenants, approve transfers

### Admin (School IT)
- Routes: Most school management routes
- Features: User management, school settings, academic setup
- Actions: Manage users, staff, students, bulk import

### Principal
- Routes: Analytics, reports, students, staff
- Features: School analytics, grade release, broadcast comms
- Actions: View analytics, release grades, send broadcasts

### Other Roles
See `ROLE_CAPABILITIES` in `useCapabilities.ts` for complete mapping.

## Implementation Checklist

### Routes
- [x] Route guards prevent access
- [x] Soft redirects with toast (no 403)
- [x] No network requests for forbidden routes
- [x] Deep links redirect to home dashboard

### Navigation
- [x] Sidebar items filtered by capabilities
- [x] Mobile menu filtered
- [x] Top nav filtered
- [x] Only logout visible for unauthorized features

### UI Elements
- [ ] Dashboard tiles gated by capabilities
- [ ] Action buttons (Add, Import, Export) gated
- [ ] Tabs gated by capabilities
- [ ] Context menus filtered
- [ ] Search results filtered
- [ ] Empty state CTAs gated

## Testing Per Role

Test each role with:
1. **Visual scan**: Only allowed items in sidebar, dashboard, menus
2. **Action scan**: No forbidden buttons visible
3. **Deep-link test**: Enter 3-5 forbidden URLs → soft redirect
4. **Network test**: No requests to forbidden endpoints
5. **Plan toggle**: Feature removal removes UI instantly

### Test Format

```
Role: [ROLE_NAME]
✅ Allowed UI visible: [list features]
✅ Hidden as expected: [list hidden features]
✅ Deep-link tests: /forbidden-route → soft redirect (no requests)
✅ Action controls: No forbidden buttons
✅ Network: No calls to forbidden endpoints
```

## Security Layers

1. **Client-side** (UX): Capabilities-based UI hiding + soft redirects
2. **Route guards**: RBACRoute and ProtectedRoute
3. **Server-side** (Backstop): RLS policies on Supabase

## Migration from Old System

### Before (role-map.ts)
```typescript
const routeRoles: Record<string, string | undefined> = {
  "/students": "teacher",
  // ...
}
```

### After (useCapabilities.ts)
```typescript
const ROLE_CAPABILITIES: Record<string, RoleCapabilities> = {
  teacher: {
    routes: ["/students", "/attendance", ...],
    features: ["student_management", ...],
    actions: ["view_students", ...]
  }
}
```

## Best Practices

1. **Default Deny**: If not explicitly allowed, don't show it
2. **Soft Redirect**: Never show 403 pages
3. **Prevent Network**: Block render before component mounts
4. **Toast Feedback**: Friendly messages for denied access
5. **Capability First**: Check capabilities before role checks
6. **Plan Integration**: Features require both role AND plan entitlement

## Common Patterns

### Gating a Button
```tsx
import { useCapabilities } from "@/hooks/useCapabilities";

const { canPerformAction } = useCapabilities();

{canPerformAction("create_student") && (
  <Button>Add Student</Button>
)}
```

### Gating a Page Section
```tsx
import { FeatureGate } from "@/components/ui/FeatureGate";

<FeatureGate featureKey="financial_reports">
  <FinancialReportsSection />
</FeatureGate>
```

### Checking Route Access
```tsx
const { canAccessRoute } = useCapabilities();

if (!canAccessRoute("/admin/settings")) {
  // Don't render link
  return null;
}
```

## Troubleshooting

### User sees features they shouldn't
1. Check `ROLE_CAPABILITIES` mapping
2. Verify navigation component uses `canAccessRoute`
3. Check FeatureGate wraps the component

### Soft redirect not working
1. Verify `useCapabilities` in route guard
2. Check toast import (`sonner`)
3. Ensure `getHomeRoute()` returns correct path

### Network requests still happening
1. Ensure route guard returns `null` for no access
2. Check component doesn't mount before guard
3. Use `useEffect` for capability-dependent data fetching

## Future Enhancements

- [ ] Audit log for denied access attempts
- [ ] A/B testing for feature visibility
- [ ] Dynamic capability updates without reload
- [ ] Capability-based search filtering
- [ ] Usage analytics per capability
