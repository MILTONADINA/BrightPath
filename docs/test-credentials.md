# Test User Credentials

This document contains test credentials for all user roles in the BrightPath/SchoolHub system.

## ⚠️ Important Notes

- **These are test accounts only** - Do not use in production
- All passwords: `Test@2025!`
- These accounts should be created using the `scripts/create-test-users.ts` script
- Or manually via Supabase Admin API

## Test Accounts

### Platform Admin
- **Email:** `platform.admin@test.schoolhub`
- **Password:** `Test@2025!`
- **Role:** `platform_admin`
- **Access:** Full platform access, tenant management

### Owner (Multi-School Organization)
- **Email:** `owner@test.schoolhub`
- **Password:** `Test@2025!`
- **Role:** `owner`
- **Access:** Organization management, multiple schools

### Principal
- **Email:** `principal@test.schoolhub`
- **Password:** `Test@2025!`
- **Role:** `principal`
- **Access:** School-wide management, analytics, staff/student oversight

### Admin
- **Email:** `admin@test.schoolhub`
- **Password:** `Test@2025!`
- **Role:** `admin`
- **Access:** Administrative functions, user management

### Exam Officer
- **Email:** `exam.officer@test.schoolhub`
- **Password:** `Test@2025!`
- **Role:** `exam_officer`
- **Access:** Assessment management, grade verification

### Finance Officer
- **Email:** `finance@test.schoolhub`
- **Password:** `Test@2025!`
- **Role:** `finance`
- **Access:** Fee management, invoices, payments

### HOD (Head of Department)
- **Email:** `hod@test.schoolhub`
- **Password:** `Test@2025!`
- **Role:** `hod`
- **Access:** Department management, grade verification

### Teacher
- **Email:** `teacher@test.schoolhub`
- **Password:** `Test@2025!`
- **Role:** `teacher`
- **Access:** Attendance, grade entry, timetable, student view

### Parent
- **Email:** `parent@test.schoolhub`
- **Password:** `Test@2025!`
- **Role:** `parent`
- **Access:** View child's grades, attendance, fees, communications

### Student
- **Email:** `student@test.schoolhub`
- **Password:** `Test@2025!`
- **Role:** `student`
- **Access:** View own grades, attendance, timetable, fees

## Creating Test Users

### Option 1: Using Node.js Script

```bash
# Set environment variables
export SUPABASE_URL="your-supabase-url"
export SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"

# Run the script
npx tsx scripts/create-test-users.ts
```

### Option 2: Using Supabase Admin API

You can use the Supabase Admin API to create users programmatically. See `scripts/create-test-users.ts` for reference.

### Option 3: Manual Creation via Supabase Dashboard

1. Go to Supabase Dashboard → Authentication → Users
2. Create users manually with the emails above
3. Set password to `Test@2025!`
4. Then run SQL to create profiles and assign roles (see `supabase/seed-test-users.sql`)

## Testing Flows

After creating test users, you can test authenticated flows using:

```bash
npx tsx scripts/test-authenticated-flows.ts
```

This will:
- Log in as each role
- Navigate through expected routes
- Test role-specific features
- Report any errors or access issues

## Quick Test Checklist

- [ ] Platform Admin can access `/platform` routes
- [ ] Principal can access dashboard, students, staff, analytics
- [ ] Teacher can mark attendance and enter grades
- [ ] Student can view own grades and attendance
- [ ] Parent can view child's data
- [ ] Finance can manage invoices and payments
- [ ] Exam Officer can manage assessments
- [ ] HOD can verify grades
- [ ] Admin can manage users

## Security Notes

- These test accounts should **never** be deployed to production
- Consider using environment-specific test accounts
- Rotate test passwords regularly
- Use separate test database for development/testing

