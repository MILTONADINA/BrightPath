# Test Accounts Creation Guide

## Overview

This guide explains how to create test accounts for E2E testing of BrightPath / SchoolHub Africa.

## Signup Flow

### Standalone School Signup

1. Navigate to: `https://bright-path-ten.vercel.app/school-admin/signup`
2. Select "Standalone School" option
3. Fill in the form:
   - First Name
   - Last Name
   - Email (must be unique)
   - Password (min 8 characters)
   - Confirm Password
   - School Name
4. Click "Create Account"
5. System will:
   - Create auth user
   - Create tenant
   - Create school
   - Assign user as Principal
   - Redirect to onboarding

### Group/Network Signup

1. Navigate to: `https://bright-path-ten.vercel.app/school-admin/signup`
2. Select "Group of Schools" option
3. Fill in the form (similar to standalone)
4. System will:
   - Create organization
   - Assign user as Owner
   - Redirect to organization setup

## Test Accounts Needed

### 1. Principal (Standalone School)
- **Email**: `principal.test@brightpath.test`
- **Password**: `TestPassword123!`
- **School**: "Test Academy"
- **Role**: Principal

### 2. Teacher
- **Email**: `teacher.test@brightpath.test`
- **Password**: `TestPassword123!`
- **Role**: Teacher
- **Created by**: Principal (via staff invitation)

### 3. Finance Officer
- **Email**: `finance.test@brightpath.test`
- **Password**: `TestPassword123!`
- **Role**: Finance Officer
- **Created by**: Principal (via staff invitation)

### 4. Parent
- **Email**: `parent.test@brightpath.test`
- **Password**: `TestPassword123!`
- **Role**: Parent
- **Created by**: System (via student enrollment)

### 5. Student
- **Email**: `student.test@brightpath.test`
- **Password**: `TestPassword123!`
- **Role**: Student
- **Created by**: Principal (via student enrollment)

### 6. Owner (Network Admin)
- **Email**: `owner.test@brightpath.test`
- **Password**: `TestPassword123!`
- **Role**: Owner
- **Created by**: Group signup flow

### 7. Platform Admin
- **Email**: `platform.admin@brightpath.test`
- **Password**: `TestPassword123!`
- **Role**: Platform Admin
- **Created by**: Direct database insert or Supabase dashboard

## Manual Account Creation Steps

### Via UI (Recommended)

1. **Principal Account**:
   - Go to signup page
   - Select "Standalone School"
   - Fill form with principal.test@brightpath.test
   - Complete onboarding

2. **Staff Accounts (Teacher, Finance)**:
   - Login as Principal
   - Navigate to Staff Management
   - Click "Invite Staff Member"
   - Enter email and select role
   - Staff receives invitation email
   - Staff clicks link and sets password

3. **Parent Account**:
   - Login as Principal
   - Add student with parent email
   - Parent receives invitation
   - Parent sets password

4. **Student Account**:
   - Login as Principal
   - Add student with student email
   - Student receives credentials
   - Student logs in

### Via Supabase Dashboard (For Platform Admin)

1. Go to Supabase Dashboard → Authentication → Users
2. Click "Add User"
3. Enter email and password
4. Go to Database → profiles table
5. Insert profile record with platform_admin role

## Testing Checklist

### Principal Flow
- [ ] Signup works
- [ ] Onboarding wizard works
- [ ] Dashboard loads
- [ ] Can invite staff
- [ ] Can add students
- [ ] Can create invoices
- [ ] Can view reports

### Teacher Flow
- [ ] Can accept invitation
- [ ] Dashboard loads
- [ ] Can mark attendance
- [ ] Can enter grades
- [ ] Can send messages

### Finance Flow
- [ ] Can accept invitation
- [ ] Dashboard loads
- [ ] Can create invoices
- [ ] Can record payments
- [ ] Can view financial reports

### Parent Flow
- [ ] Can accept invitation
- [ ] Dashboard loads
- [ ] Can view child's grades
- [ ] Can view child's attendance
- [ ] Can pay fees
- [ ] Can send messages

### Student Flow
- [ ] Can log in
- [ ] Dashboard loads
- [ ] Can view own grades
- [ ] Can view own attendance
- [ ] Can view timetable

## Notes

- All test accounts should use `.test` domain to avoid conflicts
- Passwords should meet security requirements (min 8 chars)
- Test accounts can be cleaned up using the `CleanupTestUsers` component (visible in dev mode)
- Email verification may be disabled in test environment

