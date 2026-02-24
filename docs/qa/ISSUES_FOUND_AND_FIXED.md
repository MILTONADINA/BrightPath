# Issues Found and Fixed

## Summary

| Severity | Found | Fixed | Pending |
|----------|-------|-------|---------|
| P0 (Critical) | 0 | 0 | 0 |
| P1 (High) | 3 | 2 | 1 |
| P2 (Medium) | 2 | 1 | 1 |
| P3 (Low) | 1 | 0 | 1 |

---

## Issues Log

### Template

```markdown
### ISSUE-XXX: [Title]

**Severity**: P0/P1/P2/P3  
**Status**: 🔴 Found / 🟡 In Progress / 🟢 Fixed  
**Found In**: Phase X - [Module/Feature]

#### Steps to Reproduce
1. ...
2. ...

#### Expected Behavior
...

#### Actual Behavior
...

#### Evidence
- Console error: ...
- Network: ...
- Backend logs: ...

#### Root Cause Analysis
- Layer: UI / API / Auth / Tenancy / DB / RLS / Migration / Config
- File(s): ...
- Issue: ...

#### Fix Applied
- File(s) modified: ...
- Changes: ...

#### Verification
- [ ] Reproduction steps now pass
- [ ] No regression in related flows
```

---

## Active Issues

### ISSUE-002: Analytics endpoint returns 404

**Severity**: P3 (Low)  
**Status**: 🔴 Found  
**Found In**: Phase 2 - Auth Testing

#### Root Cause Analysis
- `functions/v1/track-analytics-event` edge function not deployed

---

### ISSUE-003: Missing Rocket/GitBranch icon imports

**Severity**: P1 (High)  
**Status**: 🟢 Fixed  
**Found In**: Phase 3 - Product Crawl

#### Issue
`Rocket is not defined` error crashed Deployments, Audit Logs, and Payment Settings pages

#### Fix Applied
- Added `import { Rocket, GitBranch } from "lucide-react"` to `PlatformDeployments.tsx`
- Added `import { Rocket } from "lucide-react"` to `ProductionReadinessPanel.tsx`

---

### ISSUE-004: Feature Flags table missing

**Severity**: P2 (Medium)  
**Status**: 🟢 Fixed  
**Found In**: Phase 3 - Product Crawl

#### Issue
Database error: "Could not find the table 'public.feature_flags'"

#### Fix Applied
Migration `20260207000007_create_feature_flags_and_fix_platform_rls.sql` created the `public.feature_flags` table with Phase 1-3 feature flags seeded.

---

### ISSUE-005: Platform Dashboard infinite loading

**Severity**: P1 (High)  
**Status**: 🟢 Fixed  
**Found In**: Phase 3 - Product Crawl

#### Issue
Platform Dashboard showed infinite loading spinner due to 400/403 errors on tenants and tenant_subscription endpoints

#### Fix Applied
- Migration `20260207000007_create_feature_flags_and_fix_platform_rls.sql` - Created feature_flags table and fixed RLS for platform admin access
- Migration `20260207000008_fix_rls_circular_dependency.sql` - Fixed SECURITY DEFINER on helper functions to bypass RLS when checking roles

#### Verification
Dashboard now loads with 483 Tenants, 11 Users, 100% System Health

---

## Resolved Issues

### ISSUE-001: RLS function queries wrong table causing 403 errors

**Severity**: P1 (High)  
**Status**: 🟢 Fixed  
**Found In**: Phase 2 - Auth Testing

#### Steps to Reproduce
1. Login with test.dashboard@brightpath.local
2. Navigate to dashboard
3. Check console for 403 errors on notifications endpoint

#### Expected Behavior
User should be able to query notifications for their recipient_id

#### Actual Behavior
403 Forbidden on `/rest/v1/notifications`

#### Evidence
- Console error: 403 Forbidden
- Request URL: `/rest/v1/notifications?select=id&recipient_id=eq.498f71d5-4b67-4791-84f3-8b353eb882ac`

#### Root Cause Analysis
- Layer: DB / RLS
- File(s): `supabase/migrations/20260117000008_comprehensive_rls.sql`
- Issue: The `get_user_tenant_id()` function queries `public.users` table but user data is stored in `public.profiles`. Also, notifications policy didn't allow access by recipient_id.

#### Fix Applied
- File(s) modified: `supabase/migrations/20260207000006_fix_get_user_tenant_id.sql`
- Changes:
  1. Updated `get_user_tenant_id()` to query `profiles` table
  2. Updated `notifications_select` policy to also allow access by `recipient_id`

#### Verification
- [x] Reproduction steps now pass
- [x] Dashboard loads without blocking errors
- [x] Navigation through Tenants, Subscriptions, Transfers pages works
