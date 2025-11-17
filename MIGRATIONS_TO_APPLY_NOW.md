# 🚀 Migrations Ready to Apply to Lovable Cloud

## Status: 3 New Migrations Created & Ready

---

## ✅ Already Applied (Confirmed by User)
1. ✅ `20251117024132` - org_users unique constraint
2. ✅ `20251117025419` - user_roles unique constraint + role backfill

---

## 🆕 NEW MIGRATIONS TO APPLY (in order):

### 1. `20250117000006_create_missing_tables.sql`
**Purpose:** Create 3 missing tables causing 404 errors

**Creates:**
- `user_accessibility_preferences` (high_contrast, text_size, reduced_motion)
- `user_locale_preferences` (locale_code, date_format, time_format, timezone)
- `supported_locales` (with 7 default global locales: English US/GB, Swahili KE/TZ, French, Portuguese, Arabic)

**Impact:** Eliminates 3× 404 errors in console

---

### 2. `20250117000007_diagnose_and_fix_roles.sql`
**Purpose:** Diagnostic + additional role fix

**Does:**
- Outputs detailed diagnostic info about profiles and roles
- Lists all users and their current roles
- Force-assigns principal + admin roles using alternative query logic
- Verifies assignment succeeded

**Impact:** Should fix "User has no roles assigned" issue

---

### 3. `20250117000008_fix_security_audit_log_insert_policy.sql`
**Purpose:** Fix 403 errors when logging security events

**Does:**
- Adds missing INSERT policy for authenticated users
- Allows users to log their own audit events
- Prevents unauthorized logging of other users' events

**Impact:** Eliminates 403 errors on security_audit_log

---

## 📋 How to Apply (via Lovable AI)

Tell Lovable AI:

```
Please apply these 3 SQL migrations to the database in order:

1. First, run migration 20250117000006_create_missing_tables.sql
2. Then, run migration 20250117000007_diagnose_and_fix_roles.sql
3. Finally, run migration 20250117000008_fix_security_audit_log_insert_policy.sql

The diagnostic migration (007) will output detailed info about the database state.
Please share any NOTICE or WARNING messages it produces.
```

---

## 🎯 Expected Results After Applying

### Console Should Show:
- ✅ No 404 errors for user_accessibility_preferences
- ✅ No 404 errors for user_locale_preferences
- ✅ No 404 errors for supported_locales
- ✅ No 403 errors for security_audit_log
- ✅ No "User has no roles assigned" warnings

### Dashboard Should:
- ✅ Load correctly (not 404)
- ✅ Show navigation sidebar with menu items
- ✅ Display role-appropriate features

---

## 🔍 If Roles Still Don't Work

The diagnostic migration (007) will output information like:
```
NOTICE: User: jane.principal@greenvalley.edu (uuid) - Roles: [principal, admin]
```

If you see this message but frontend still shows "no roles", then it's an RLS policy issue preventing the frontend from querying the roles back.

In that case, we'll need to investigate the RLS policies on `user_roles` table further.

---

*Ready to apply? Apply these 3 migrations, then let me know the results so I can continue the audit!*

