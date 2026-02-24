# Issue Log

**Last Updated:** 2026-02-06

---

## Summary

| Severity | Open | Resolved |
|----------|------|----------|
| P0 - Critical | 0 | 1 |
| P1 - Major | 1 | 2 |
| P2 - Moderate | 1 | 2 |
| P3 - Minor | 0 | 1 |

---

## Severity Definitions

- **P0 - Critical:** Crash, data loss, security breach, can't login, can't proceed
- **P1 - Major:** Major feature broken for a role/module
- **P2 - Moderate:** Partial failure or bad UX but workable
- **P3 - Minor:** Cosmetic or minor warning


---

## Open Issues

### ISSUE-004: Supabase RLS Blocks Profile/Role Creation

**Severity:** P1 - Major
**Status:** Open (Database Configuration)
**Role:** All
**Module:** Authentication / Onboarding

**Repro Steps:**
1. Create account via School Admin Signup
2. Login with new credentials
3. Observe redirect to /setup-required

**Expected:** User completes onboarding flow
**Actual:** User stuck on "Account Setup Required" page

**Evidence:**
- Console: `403 permission denied for table profiles`
- Console: `403 permission denied for table user_roles`
- Console: `403 permission denied for table onboarding_state`

**Root Cause:**
- File: Supabase RLS policies
- Issue: New users cannot write to profiles/user_roles/onboarding_state tables

**Fix:**
- [ ] Review and fix RLS policies for new user signup flow
- [ ] Ensure `initialize_tenant_for_signup` RPC has proper permissions

---

### ISSUE-007: Login Redirects to /setup-required Before Dashboard

**Severity:** P2 - Moderate
**Status:** Open
**Role:** All
**Module:** Authentication

**Repro Steps:**
1. Login with valid credentials (e.g., verify.final.01@brightpath.app / TestAdmin2026!)
2. Observe initial redirect to /setup-required
3. Manually navigate to /dashboard - works correctly

**Expected:** Direct redirect to appropriate dashboard after login
**Actual:** Initial redirect to /setup-required, then works when manually navigating

**Root Cause:**
- File: src/pages/Auth.tsx or AuthContext
- Issue: Race condition in role loading logic before navigation

**Fix:**
- [ ] Investigate auth redirect logic timing
- [ ] Fix role-based routing decision

---

## Resolved Issues

### ISSUE-006: Test Account Password Mismatch (RESOLVED)

**Severity:** P1 - Major
**Fix:** Used Supabase Admin API to reset passwords for test accounts: `verify.final.01@brightpath.app`, `student@test.schoolhub`. New password: `TestAdmin2026!`
**Resolved:** 2026-02-06

### ISSUE-001: Test Accounts Missing from Production (RESOLVED)
**Fix:** Created test account `qa.test.admin@brightpath.app` / `TestAdmin2026!`
**Resolved:** 2026-01-18

### ISSUE-002: Dynamic Import Error for SchoolAdminSignup (RESOLVED)
**Fix:** Applied `lazyWithRetry` wrapper in `routes/index.tsx` for auto-recovery
**Resolved:** 2026-01-18

### ISSUE-003: Debug Console Output in Auth.tsx (RESOLVED)
**Fix:** Removed 6 console.error debug statements from `pages/Auth.tsx`
**Resolved:** 2026-01-18

### ISSUE-005: Transient React Crash on SetupRequired (RESOLVED)
**Root Cause:** Race condition during Vite HMR, not reproducible on page reload
**Resolved:** 2026-01-18 (non-issue after reload)

### ISSUE-008: Settings Page Crash - Missing Export (RESOLVED)

**Severity:** P0 - Critical
**Fix:** Added missing `getDefaultSecuritySettings` export to `src/lib/api/sessions.ts`. The function was re-exported from `useSecuritySettings.ts` but didn't exist, causing a SyntaxError that crashed the entire Settings page.
**Resolved:** 2026-02-06

---

## Issue Template

```markdown
### ISSUE-XXX: [Title]

**Severity:** P0/P1/P2/P3
**Status:** Open / In Progress / Resolved
**Role:** [affected role]
**Module:** [affected module]

**Repro Steps:**
1. Navigate to...
2. Click...
3. Observe...

**Expected:** [what should happen]
**Actual:** [what actually happens]

**Evidence:**
- Console: [errors]
- Network: [failed requests]

**Root Cause:**
- File: [path/to/file.ts]
- Line: [line number]
- Issue: [description]

**Fix:**
- [ ] [describe fix]

**Verification:**
- [ ] [steps to verify]
```
