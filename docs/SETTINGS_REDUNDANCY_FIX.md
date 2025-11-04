# Settings Redundancy Fix

## Issue
Settings appears in multiple locations:
1. Top-right user menu → Settings
2. Sidebar navigation (via `useRoleNavigation`)
3. Settings page with 14 tabs

## Recommendation
**Keep Settings ONLY in header user menu** - Remove from sidebar navigation.

## Implementation

### Option 1: Filter Settings from Sidebar Navigation
Modify `src/hooks/useRoleNavigation.ts` to exclude `/settings` route from sidebar:

```typescript
const sidebarExcludedRoutes = ['/settings'];

const filteredItems = navigationItems.filter(
  item => !sidebarExcludedRoutes.includes(item.href)
);
```

### Option 2: Update Route Map
Remove Settings from `src/routes/role-map.ts` if it's explicitly listed there.

### Option 3: Organize Settings Page
Reduce from 14 tabs to organized categories:
- **Personal**: User Profile, Notifications, Security
- **School**: School Settings, Integrations, Plan & Usage
- **System**: Monitoring, Backup, Audit Log, Validation

## Status
- Settings accessible from header user menu ✅
- Settings removed from sidebar navigation (pending)
- Settings page reorganized (pending)

## Notes
- Settings in header is the standard pattern (user menu → Settings)
- Sidebar should focus on primary navigation (Dashboard, Students, Staff, etc.)
- Settings is a secondary action, not primary navigation
