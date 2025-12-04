# Test Users for Local Development

This document lists test user credentials for local development and testing.

## Creating Test Users

After setting up local Supabase, create test users via:

1. **Supabase Studio** (http://127.0.0.1:54323)
   - Navigate to Authentication → Users
   - Click "Add User"
   - Create users with the emails below
   - Set passwords as listed
   - Note the user IDs

2. **Update Profiles and Roles**
   - After creating auth users, insert profiles and roles using the SQL in `supabase/seed.sql`
   - Or use Supabase Studio SQL Editor to run the INSERT statements

## Test User Credentials

### Tenant 1: Test School District (ID: 00000000-0000-0000-0000-000000000001)
**School: Primary School A** (ID: 00000000-0000-0000-0000-000000000100)

| Role | Email | Password | Notes |
|------|-------|----------|-------|
| Owner | owner@test.com | Test123! | Full tenant access |
| Principal | principal@test.com | Test123! | School management |
| Admin | admin@test.com | Test123! | School administration |
| Finance | finance@test.com | Test123! | Financial operations |
| Teacher | teacher@test.com | Test123! | Teaching staff |
| Exam Officer | exam@test.com | Test123! | Exam management |
| HOD | hod@test.com | Test123! | Department head |
| Parent | parent@test.com | Test123! | Parent access |
| Student | student@test.com | Test123! | Student access |

### Tenant 2: Demo Academy (ID: 00000000-0000-0000-0000-000000000002)
**School: Demo Primary** (ID: 00000000-0000-0000-0000-000000000102)

| Role | Email | Password | Notes |
|------|-------|----------|-------|
| Owner | owner2@demo.com | Test123! | Second tenant |
| Principal | principal2@demo.com | Test123! | Second school |

### Platform Admin
| Role | Email | Password | Notes |
|------|-------|----------|-------|
| Platform Admin | platform@admin.com | Test123! | Platform-wide access |

## Quick Setup SQL

After creating auth users, run this SQL in Supabase Studio SQL Editor (replace `<user-id>` with actual auth user IDs):

```sql
-- Insert Profiles (replace <user-id> placeholders with actual auth user IDs)
INSERT INTO profiles (id, tenant_id, school_id, full_name, email, phone) VALUES
  ('<owner-user-id>', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100', 'Test Owner', 'owner@test.com', '+254712345001'),
  ('<principal-user-id>', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100', 'Test Principal', 'principal@test.com', '+254712345002'),
  ('<admin-user-id>', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100', 'Test Admin', 'admin@test.com', '+254712345003'),
  ('<finance-user-id>', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100', 'Test Finance', 'finance@test.com', '+254712345004'),
  ('<teacher-user-id>', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100', 'Test Teacher', 'teacher@test.com', '+254712345005'),
  ('<parent-user-id>', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100', 'Test Parent', 'parent@test.com', '+254712345006'),
  ('<student-user-id>', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100', 'Test Student', 'student@test.com', '+254712345007');

-- Insert User Roles
INSERT INTO user_roles (user_id, role, tenant_id, school_id) VALUES
  ('<owner-user-id>', 'owner', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100'),
  ('<principal-user-id>', 'principal', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100'),
  ('<admin-user-id>', 'admin', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100'),
  ('<finance-user-id>', 'finance', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100'),
  ('<teacher-user-id>', 'teacher', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100'),
  ('<parent-user-id>', 'parent', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100'),
  ('<student-user-id>', 'student', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100');

-- Insert Student Record
INSERT INTO students (id, tenant_id, profile_id, admission_number, admission_date, status) VALUES
  ('00000000-0000-0000-0000-000000002000', '00000000-0000-0000-0000-000000000001', '<student-user-id>', 'STU2024001', '2024-01-15', 'active');

-- Insert Staff Record
INSERT INTO staff (id, tenant_id, profile_id, employee_number, hire_date) VALUES
  ('00000000-0000-0000-0000-000000002100', '00000000-0000-0000-0000-000000000001', '<teacher-user-id>', 'EMP001', '2024-01-01');

-- Link Student to Parent
INSERT INTO student_parents (id, tenant_id, student_id, parent_id, relationship, is_primary) VALUES
  ('00000000-0000-0000-0000-000000002300', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000002000', '<parent-user-id>', 'parent', true);

-- Enroll Student
INSERT INTO enrollments (id, tenant_id, student_id, class_section_id, academic_year_id, enrollment_date, status) VALUES
  ('00000000-0000-0000-0000-000000002200', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000002000', '00000000-0000-0000-0000-000000000800', '00000000-0000-0000-0000-000000000400', '2024-01-15', 'active');
```

## Testing Different Roles

Use these credentials to test role-specific features:

- **Owner**: Full tenant management, billing, school creation
- **Principal**: School oversight, grade release, approvals
- **Admin**: User management, academic setup, school settings
- **Finance**: Fee management, invoices, payments
- **Teacher**: Attendance, grade entry, class management
- **Parent**: View child's grades, attendance, fees
- **Student**: View own grades, attendance, timetable

## Security Note

These are **test credentials only** for local development. Never use these in production or commit real credentials to version control.

