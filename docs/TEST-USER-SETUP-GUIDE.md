# Test User Setup Guide

## 🚨 Critical Issue Found: Signup Error

**Error:** `Failed to create tenant: type "institution_level" does not exist`

**Status:** ⚠️ **BLOCKING** - Signup is currently broken

**Fix Required:** Run `supabase/fix-institution-level.sql` in Supabase SQL Editor before creating test users.

---

## Step 1: Fix Database Schema

### Run SQL Fix

1. Open Supabase Dashboard → SQL Editor
2. Create a new query
3. Copy and paste the entire contents of `supabase/fix-institution-level.sql`
4. Click "Run"
5. Verify success (should see "✓ Created institution_level enum type" messages)

This will:
- Create the missing `institution_level` enum type
- Add the column to `tenants` table
- Update the `initialize_tenant_for_signup` function

**File:** `supabase/fix-institution-level.sql`

---

## Step 2: Create Test Users

### Option A: Using Node.js Script (Recommended)

**Prerequisites:**
- Node.js installed
- Supabase service role key

```bash
# Set environment variables
export SUPABASE_URL="your-supabase-url"
export SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"

# Install dependencies if needed
npm install @supabase/supabase-js tsx

# Run the script
npx tsx scripts/create-test-users.ts
```

**File:** `scripts/create-test-users.ts`

This script creates all test users automatically:
- Platform Admin
- Owner
- Principal
- Admin
- Exam Officer
- Finance
- HOD
- Teacher
- Parent
- Student

### Option B: Manual Creation via UI

1. Navigate to https://bright-path-ten.vercel.app/school-admin/signup
2. Fill out the signup form for each role
3. After signup, manually assign additional roles via Supabase Dashboard or SQL

**Note:** This is slow and requires email verification for each user.

### Option C: Using Supabase Admin API

Use the Supabase Admin API to create users programmatically. See `scripts/create-test-users.ts` for reference implementation.

---

## Step 3: Test Credentials

After creating users, all accounts use:

**Password:** `Test@2025!`

**Test Accounts:**

| Role | Email | Access |
|------|-------|--------|
| Platform Admin | `platform.admin@test.schoolhub` | Full platform access |
| Owner | `owner@test.schoolhub` | Multi-school management |
| Principal | `principal@test.schoolhub` | School-wide management |
| Admin | `admin@test.schoolhub` | Administrative functions |
| Exam Officer | `exam.officer@test.schoolhub` | Assessment management |
| Finance | `finance@test.schoolhub` | Fee management |
| HOD | `hod@test.schoolhub` | Department management |
| Teacher | `teacher@test.schoolhub` | Attendance, grades |
| Parent | `parent@test.schoolhub` | View child data |
| Student | `student@test.schoolhub` | View own data |

**Full list:** See `docs/test-credentials.md`

---

## Step 4: Test Authenticated Flows

After creating users, test each role:

### Automated Testing

```bash
npx tsx scripts/test-authenticated-flows.ts
```

**File:** `scripts/test-authenticated-flows.ts`

This will:
- Log in as each role
- Navigate through expected routes
- Test role-specific features
- Report errors

### Manual Testing Checklist

- [ ] **Platform Admin**
  - [ ] Can access `/platform` routes
  - [ ] Can view tenant directory
  - [ ] Can manage platform settings

- [ ] **Principal**
  - [ ] Can access dashboard
  - [ ] Can view students list
  - [ ] Can view staff list
  - [ ] Can access analytics
  - [ ] Can send communications

- [ ] **Teacher**
  - [ ] Can mark attendance
  - [ ] Can enter grades
  - [ ] Can create assessments
  - [ ] Can view timetable
  - [ ] Can view assigned students

- [ ] **Student**
  - [ ] Can view own grades
  - [ ] Can view own attendance
  - [ ] Can view timetable
  - [ ] Cannot access admin features

- [ ] **Parent**
  - [ ] Can view child's grades
  - [ ] Can view child's attendance
  - [ ] Can view fees
  - [ ] Can send messages
  - [ ] Cannot access other students' data

- [ ] **Finance**
  - [ ] Can create invoices
  - [ ] Can record payments
  - [ ] Can view financial reports
  - [ ] Can manage fee structures

- [ ] **Exam Officer**
  - [ ] Can create assessments
  - [ ] Can verify grades
  - [ ] Can view exam analytics

- [ ] **HOD**
  - [ ] Can verify department grades
  - [ ] Can manage department data
  - [ ] Can view department staff

---

## Current Status

### ✅ Completed
- Created test user creation scripts
- Created automated testing scripts
- Documented test credentials
- Identified signup blocking error

### ⚠️ Blocking Issues
1. **Signup Error:** `institution_level` type missing
   - **Fix:** Run `supabase/fix-institution-level.sql`
   - **Impact:** Cannot create new users via signup

### 📋 Next Steps
1. Run SQL fix in Supabase Dashboard
2. Create test users using script or manually
3. Test authenticated flows for each role
4. Fix any errors discovered during testing
5. Document all findings

---

## Files Created

1. **`supabase/fix-institution-level.sql`** - SQL fix for signup error
2. **`scripts/create-test-users.ts`** - Automated user creation script
3. **`scripts/test-authenticated-flows.ts`** - Automated flow testing
4. **`docs/test-credentials.md`** - Test account credentials
5. **`docs/fix-signup-error.md`** - Error fix documentation
6. **`supabase/seed-test-users.sql`** - SQL seed script (reference)

---

## Quick Start

```bash
# 1. Fix database (run in Supabase SQL Editor)
# Copy supabase/fix-institution-level.sql → Supabase Dashboard → SQL Editor → Run

# 2. Create test users
export SUPABASE_URL="your-url"
export SUPABASE_SERVICE_ROLE_KEY="your-key"
npx tsx scripts/create-test-users.ts

# 3. Test flows
npx tsx scripts/test-authenticated-flows.ts
```

---

## Support

If you encounter issues:
1. Check console errors in browser DevTools
2. Check Supabase logs for database errors
3. Verify RLS policies allow the operations
4. Ensure all migrations have been run

