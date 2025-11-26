# Phase 0: Repository Internalization Summary

## Stack & Entry Points

### Frontend
- **Framework**: React 18.3 + TypeScript 5.8
- **Build Tool**: Vite 7.2
- **Styling**: Tailwind CSS + shadcn/ui components
- **State Management**:
  - React Query (TanStack Query) for server state
  - React Context API for global client state (AuthContext)
- **Routing**: React Router v6
- **Backend Integration**: Supabase (PostgreSQL + PostgREST API)
- **PWA**: Service Worker for offline support
- **Entry Point**: `src/main.tsx` → `src/App.tsx`

### Backend
- **Database**: PostgreSQL 15 (via Supabase)
- **Tables**: 146 tables with RLS policies
- **Edge Functions**: Deno-based functions in `supabase/functions/`
- **Auth**: Supabase Auth (JWT-based)

## Main Domain Modules

### Core Structure
```
src/
├── components/        # React components organized by domain
│   ├── ui/           # Base shadcn/ui components
│   ├── students/     # Student management
│   ├── staff/        # Staff management
│   ├── fees/         # Payment/fees
│   ├── attendance/   # Attendance tracking
│   ├── grades/       # Grade entry & management
│   ├── communication/ # Messaging & notifications
│   ├── finance/      # Financial operations
│   ├── analytics/    # Reporting & analytics
│   ├── timetable/    # Class scheduling
│   ├── auth/         # Authentication components
│   ├── onboarding/   # Setup wizard
│   └── ...
├── hooks/            # Custom React hooks (142 files)
├── lib/              # Utility libraries
│   ├── entitlements/ # Plan & feature access
│   ├── rbac/         # Role-based access control
│   ├── tenancy/      # Multi-tenant utilities
│   ├── offlineMode.ts # Offline support
│   └── ...
├── pages/            # Route pages (183 files)
├── routes/           # Route definitions
└── contexts/         # React contexts (AuthContext)
```

## Multi-Tenancy & RBAC Implementation

### Multi-Tenancy Architecture
- **Model**: Shared schema with Row-Level Security (RLS)
- **Enforcement**:
  - Database: Every table has `tenant_id` column + RLS policies (361 policies)
  - Application: `TenantResolver.ts` resolves tenant context
  - UI: All queries filtered by `tenant_id` via RLS
- **Current State**: V1 uses shared schema; per-schema isolation architected but not fully implemented

### Role-Based Access Control (RBAC)
- **Roles**: Defined in `src/hooks/useCapabilities.ts`
  - Platform-level: `platform_admin`, `vendor`
  - Organization-level: `owner`, `org_admin`
  - School-level: `principal`, `admin`, `exam_officer`, `hod`, `finance_officer`, `teacher`, `parent`, `student`
- **Capabilities**: Fine-grained permissions (e.g., `attendance.mark`, `grades.enter`, `finance.invoices`)
- **Implementation**:
  - `useCapabilities()` hook checks role capabilities
  - `useFeatureAccess()` checks both role + plan entitlements
  - `FeatureGuard.tsx` and `PlanGate.tsx` components for UI gating
  - `RBACRoute.tsx` for route protection

### Plan-Based Entitlements
- **Plans**: Free, Basic, Pro, Enterprise (plus group/network plans)
- **Implementation**:
  - `useEntitlements()` hook fetches plan features
  - `entitlementsService.ts` checks feature access
  - `quotaService.ts` tracks usage limits
- **Quotas**: Students, SMS, storage, analytics features
- **Enforcement**: UI hides unavailable features; direct URL access shows friendly "Feature not available" message

## Key Architectural Patterns

### Data Flow
1. User Action → Component
2. Component → Hook (useStudents, useFees, etc.)
3. Hook → React Query / Offline Layer
4. React Query → Supabase Client
5. Supabase → PostgreSQL (via RLS)
6. Response → Cache Update → UI Re-render

### Offline Support
- Service Worker caches static assets
- IndexedDB for offline data storage
- `useOfflineQuery.ts` and `useOfflineSync.ts` for offline-aware operations
- Mutation queue for offline actions
- Background sync on reconnection

### Error Handling
- Global error handlers in `src/main.tsx`
- `ErrorBoundary.tsx` for React error boundaries
- `production-logger.ts` for production-safe logging
- User-friendly error messages (no technical jargon)

## Static Analysis Results

### Build Status
✅ **TypeScript**: No type errors
✅ **Build**: Successful (with optimization warnings about dynamic imports)
⚠️ **Lint**: 6 warnings (all `any` types in edge functions - non-critical)

### Code Quality Observations
1. **Tenant Isolation**: Most inserts include `tenant_id` (verified in sample files)
2. **Error Handling**: Graceful fallbacks present (e.g., `useBroadcastLogs.ts` handles missing table)
3. **Type Safety**: Generally good, with some `any` types in edge functions
4. **TODO/FIXME**: 13 files contain TODO/FIXME comments (need review)

## Potential Issues Identified (Requires Runtime Testing)

1. **Missing tenant_id in inserts**: Need systematic audit of all insert operations
2. **Null/undefined property access**: Need runtime testing to catch TypeError issues
3. **Incomplete implementations**: TODO/FIXME comments indicate stubs
4. **Error handling gaps**: Some operations may not have graceful degradation
5. **Plan entitlement checks**: Need verification that all feature gates work correctly

## Next Steps

1. **Phase 1**: Complete static error sweep (check all TODO/FIXME, verify tenant_id in all inserts)
2. **Phase 2**: Runtime testing on deployed site (https://bright-path-ten.vercel.app/)
3. **Phase 3**: Fix identified issues systematically
4. **Phase 4**: Final verification and reporting

