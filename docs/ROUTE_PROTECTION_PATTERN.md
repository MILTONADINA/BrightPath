# Route Protection Pattern

## Overview

This document describes the standardized route protection pattern used throughout the BrightPath application. All routes must follow this pattern to ensure consistent security and user experience.

## Architecture

### Two-Layer Protection

1. **ProtectedRoute** - Authentication & Onboarding Layer
   - Handles user authentication
   - Checks email verification
   - Manages password change requirements
   - Handles onboarding flow
   - Uses React Router `Outlet` pattern

2. **RBACRoute** - Role-Based Access Control Layer
   - Checks role-based capabilities
   - Redirects unauthorized users
   - Logs unauthorized access attempts
   - Wraps route children directly

## Pattern Structure

```tsx
// Main route configuration (src/routes/index.tsx)
{
  path: "/",
  element: <ProtectedRoute />,  // Layer 1: Auth & Onboarding
  children: [
    {
      path: "/dashboard",
      element: <RoleBasedLayout />,  // Layout wrapper
      children: [
        {
          index: true,
          element: <DashboardPage />
        },
        // More routes...
      ],
    },
  ],
}

// Role-specific routes (src/routes/*.routes.tsx)
<Route
  path="/admin/dashboard"
  element={
    <RBACRoute path="/admin/dashboard">  // Layer 2: RBAC
      <AdminDashboard />
    </RBACRoute>
  }
/>
```

## When to Use Each Component

### Use ProtectedRoute When:
- ✅ Wrapping a group of protected routes
- ✅ Need to handle authentication, onboarding, email verification
- ✅ Using React Router nested routes with `Outlet`

### Use RBACRoute When:
- ✅ Protecting individual role-specific routes
- ✅ Need role-based access control
- ✅ Route is already inside ProtectedRoute wrapper

## Example: Complete Route Setup

```tsx
// src/routes/index.tsx
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { RoleBasedLayout } from "@/components/layout/RoleBasedLayout";

export function AppRoutes() {
  const routesConfig: RouteObject[] = [
    // Public routes
    { path: "/", element: <PublicPageLayout><Index /></PublicPageLayout> },
    { path: "/auth", element: <PublicPageLayout><Auth /></PublicPageLayout> },

    // Protected routes
    {
      path: "/",
      element: <ProtectedRoute />,  // Auth & onboarding check
      children: [
        {
          path: "/dashboard",
          element: <RoleBasedLayout />,
          children: [
            { index: true, element: <DashboardPage /> },
          ],
        },
      ],
    },
  ];

  return useRoutes(routesConfig);
}
```

```tsx
// src/routes/admin.routes.tsx
import { RBACRoute } from "@/components/RBACRoute";

export const adminRoutes: RouteObject[] = [
  {
    path: "/admin/dashboard",
    element: (
      <RBACRoute path="/admin/dashboard">
        <AdminDashboard />
      </RBACRoute>
    ),
  },
];
```

## Capabilities System

Route access is determined by the `useCapabilities` hook, which:
- Merges capabilities from all user roles
- Checks route access via `canAccessRoute(path)`
- Provides `getHomeRoute()` for redirects

**Source of Truth:** `src/hooks/useCapabilities.ts`

**DO NOT** use `src/routes/role-map.ts` for route protection - it's for testing only.

## Best Practices

1. ✅ Always wrap protected routes with `ProtectedRoute`
2. ✅ Use `RBACRoute` for role-specific routes
3. ✅ Use `useCapabilities().canAccessRoute()` for programmatic checks
4. ✅ Never bypass route protection
5. ✅ Test unauthorized access scenarios

## Migration Guide

If you have routes using the old pattern:

**Before:**
```tsx
<Route path="/admin" element={<AdminPage />} />
```

**After:**
```tsx
<Route
  path="/admin"
  element={
    <RBACRoute path="/admin">
      <AdminPage />
    </RBACRoute>
  }
/>
```

## Testing

Route protection is tested in:
- `src/tests/lib/rbac-routes.test.ts`
- `e2e/navigation.spec.ts`
- `e2e/auth.spec.ts`

## Security Notes

- Route protection is enforced at multiple layers (defense in depth)
- Database RLS policies back up UI checks
- Unauthorized access attempts are logged
- Users are redirected to their home route if unauthorized

