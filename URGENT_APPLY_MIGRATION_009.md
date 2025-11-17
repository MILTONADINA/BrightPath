# 🚨 URGENT: Apply Migration 009

## Problem
Migrations 006-008 didn't fix the role issue. User still has no roles.

## Solution
Ultra-simple migration that directly inserts roles for the test user.

## Apply This Now

Tell Lovable:
```
Apply migration file: 20250117000009_force_insert_roles_for_test_user.sql

This migration will:
1. Show diagnostic info about the test user
2. Delete any existing broken roles
3. Force-insert principal and admin roles
4. Verify insertion succeeded

Please share ALL output messages (NOTICE, WARNING, EXCEPTION).
```

## Expected Output
```
NOTICE: ================================================
NOTICE: DIAGNOSTIC FOR USER: 1e3723b8-cb54-41e8-9d19-40d5b268fcd1
NOTICE: ================================================
NOTICE: ✓ Profile exists:
NOTICE:   - Email: jane.principal@greenvalley.edu
NOTICE:   - Tenant ID: a9b60e01-688d-458e-af46-034ddca4dc24
NOTICE:   - School ID: 269fee16-b19c-4cf4-bcd7-c9acb9132408
NOTICE:   - Existing roles count: 0
NOTICE:   ❌ NO ROLES FOUND!
NOTICE: Deleted existing roles, starting fresh...
NOTICE: ✓ Inserted principal role
NOTICE: ✓ Inserted admin role
NOTICE: ================================================
NOTICE: VERIFICATION:
NOTICE: ================================================
NOTICE: Total roles for user: 2
NOTICE: ✅ SUCCESS! Roles inserted.
NOTICE:   ✓ Role: principal
NOTICE:   ✓ Role: admin
```

## If This Fails
If you see an EXCEPTION, share the exact error message. It will tell us exactly what's preventing role insertion (RLS policy, constraint, etc.).

## After Applying
1. Hard refresh browser (Ctrl+Shift+R)
2. Login again
3. Tell me: "Applied migration 009, here's the output: [paste]"

