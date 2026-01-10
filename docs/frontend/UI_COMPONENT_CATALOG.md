# UI Component Catalog

> **Last Updated:** 2026-01-08

---

## Navigation Components ✅

| Component | Location | Features |
|-----------|----------|----------|
| `AppSidebar` | `components/layout/` | RBAC-driven via `useRoleNavigation`, mobile Sheet, desktop icon-only |
| `Breadcrumbs` | `components/layout/` | Auto-generated from pathname, accessible |
| `IconSidebar` | `components/` | Alternative minimal sidebar |

---

## Shared Components (41 total) ✅

### Error Handling
| Component | Purpose |
|-----------|---------|
| `ErrorState` | Base error display with retry |
| `ErrorBoundary` | React error boundary |
| `NetworkErrorState` | Network-specific preset |
| `PermissionErrorState` | RBAC-specific preset |

### Loading States
| Component | Purpose |
|-----------|---------|
| `LoadingSpinner` | Simple spinner |
| `Loading` | Full-page loading |
| `LoadingSkeleton` | Content placeholder |
| `SkeletonLoader` | Advanced skeleton |

### Empty States
| Component | Purpose |
|-----------|---------|
| `EmptyState` | Base empty with CTA |
| `NoDataEmptyState` | "No X found" preset |
| `SearchEmptyState` | No search results |
| `PermissionEmptyState` | Access restricted |

### Forms & Wizards
| Component | Purpose |
|-----------|---------|
| `EntityForm` | Standardized entity form |
| `EntityDialog` | Form in dialog |
| `FormPage` | Full-page form layout |
| `SecureForm` | Form with validation |
| `Wizard` | Multi-step with progress |

### RBAC & Entitlements
| Component | Purpose |
|-----------|---------|
| `LockedFeature` | Plan upgrade CTA |
| `UsageGate` | Usage limit gating |
| `QuotaWarning` | Quota alerts |

### Accessibility
| Component | Purpose |
|-----------|---------|
| `AccessibleButton` | ARIA-compliant button |
| All buttons | `touch-manipulation`, `min-h-[44px]` |

---

## Mobile Responsiveness Patterns ✅

- Sheet sidebar on mobile, icon-only on desktop
- `touch-manipulation` on interactive elements
- `min-h-[44px]` touch targets (WCAG AA)
- `sm:` breakpoint responsive classes
- `useIsMobile()` hook for conditional rendering

---

## RBAC Enforcement ✅

1. **Route level**: `RBACRoute`, `ProtectedRoute` components
2. **Navigation**: `useRoleNavigation()` filters by capabilities
3. **Feature level**: `LockedFeature`, `UsageGate` components
4. **API level**: Backend RLS policies

---

## Quality Assessment

| Category | Status | Notes |
|----------|--------|-------|
| Navigation | ✅ Complete | RBAC-driven, mobile-first |
| Breadcrumbs | ✅ Complete | Auto-generated |
| Loading | ✅ Complete | 4 components |
| Errors | ✅ Complete | 4+ presets |
| Empty States | ✅ Complete | 4 presets |
| Forms/Wizards | ✅ Complete | 5 components |
| RBAC | ✅ Complete | Multi-layer |
| Mobile | ✅ Complete | Touch-optimized |
| Accessibility | ✅ Basics | aria-labels, touch targets |
