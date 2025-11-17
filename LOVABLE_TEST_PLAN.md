# Lovable Deployment Test Plan
**Date:** January 17, 2025  
**Target:** https://school-zone.lovable.app

---

## Overview

This test plan provides a systematic approach to testing the Lovable deployment for all user flows and roles.

---

## Prerequisites

1. **Test Accounts Needed:**
   - Standalone school admin (admin + principal roles)
   - Group owner (owner role)
   - Teacher account
   - Student account
   - Parent account

2. **Test Environment:**
   - Browser: Chrome/Firefox (latest)
   - Network: Stable connection
   - Tools: Browser DevTools (Console, Network tabs)

---

## Test Categories

### 1. Authentication & Signup ✅

#### 1.1 Standalone School Signup
- [ ] Navigate to `/school-admin/signup`
- [ ] Select "Standalone School" option
- [ ] Complete all 11 onboarding steps:
  - [ ] Step 1: Organization Basics
  - [ ] Step 2: School Information
  - [ ] Step 3: Branding
  - [ ] Step 4: Academic Structure
  - [ ] Step 5: Policies & Defaults
  - [ ] Step 6: Group Configuration (skip for standalone)
  - [ ] Step 7: Plan Selection
  - [ ] Step 8: Student Import (optional)
  - [ ] Step 9: Staff Import (optional)
  - [ ] Step 10: Review
  - [ ] Step 11: Success
- [ ] Verify user is assigned `admin` + `principal` roles (NOT `owner`)
- [ ] Verify redirect to `/admin/dashboard` after completion
- [ ] Verify user stays logged in

#### 1.2 Group of Schools Signup
- [ ] Navigate to `/school-admin/signup`
- [ ] Select "Group of Schools" option
- [ ] Complete onboarding flow
- [ ] Verify user is assigned `owner` role
- [ ] Verify redirect to `/owner/dashboard`

#### 1.3 Login Flow
- [ ] Navigate to `/auth`
- [ ] Login with existing credentials
- [ ] Verify redirect to appropriate dashboard based on roles
- [ ] Verify session persists on page refresh

---

### 2. Admin Role Testing ✅

#### 2.1 Admin Dashboard
- [ ] Navigate to `/admin/dashboard`
- [ ] Verify page loads without errors
- [ ] Check console for 404/400 errors
- [ ] Verify stats display correctly

#### 2.2 User & Role Management
- [ ] Navigate to `/admin/users-roles`
- [ ] Verify user list loads
- [ ] Verify roles are displayed correctly
- [ ] Test role assignment (if permissions allow)
- [ ] Test user invitation flow

#### 2.3 School Settings
- [ ] Navigate to `/admin/school-settings`
- [ ] Verify settings page loads
- [ ] Test updating school information
- [ ] Verify changes persist

#### 2.4 Academic Structure
- [ ] Navigate to `/admin/academic-structure`
- [ ] Verify page loads (check for chunk loading errors)
- [ ] Test creating/editing:
  - [ ] Academic years
  - [ ] Terms
  - [ ] Classes
  - [ ] Courses
  - [ ] Departments

#### 2.5 Student Management
- [ ] Navigate to `/admin/students`
- [ ] Verify student list loads
- [ ] Test student creation
- [ ] Test student import
- [ ] Test student search/filter

#### 2.6 Staff Management
- [ ] Navigate to `/admin/staff`
- [ ] Verify staff list loads
- [ ] Test staff creation
- [ ] Test staff invitation
- [ ] Test role assignment

---

### 3. Principal Role Testing ✅

#### 3.1 Principal Dashboard
- [ ] Navigate to `/principal/dashboard`
- [ ] Verify page loads without errors
- [ ] Check for 404 errors (payment_gateway_settings, expense_approvals, leave_requests)
- [ ] Verify error handling is graceful (no crashes)
- [ ] Verify stats display correctly

#### 3.2 Academic Oversight
- [ ] Navigate to `/principal/academic`
- [ ] Verify academic reports load
- [ ] Test grade approval workflow
- [ ] Test term reports

#### 3.3 Financial Oversight
- [ ] Navigate to `/principal/finance`
- [ ] Verify financial reports load
- [ ] Test invoice approval (if applicable)
- [ ] Test expense approval (if applicable)

---

### 4. Teacher Role Testing ✅

#### 4.1 Teacher Dashboard
- [ ] Navigate to `/teacher/home`
- [ ] Verify page loads
- [ ] Verify teacher-specific features are accessible

#### 4.2 Grade Management
- [ ] Navigate to `/teacher/grades`
- [ ] Test creating assessments
- [ ] Test entering grades
- [ ] Test grade submission workflow

#### 4.3 Attendance
- [ ] Navigate to `/teacher/attendance`
- [ ] Test marking attendance
- [ ] Test attendance reports

#### 4.4 Communication
- [ ] Navigate to `/teacher/messages`
- [ ] Test sending messages to students/parents
- [ ] Test message templates

---

### 5. Student Role Testing ✅

#### 5.1 Student Dashboard
- [ ] Navigate to `/student/home`
- [ ] Verify page loads
- [ ] Verify student-specific features are accessible

#### 5.2 Grades View
- [ ] Navigate to `/student/grades`
- [ ] Verify grades are displayed (only released grades)
- [ ] Test grade filtering by term/course

#### 5.3 Fees View
- [ ] Navigate to `/student/fees`
- [ ] Verify invoices are displayed
- [ ] Test payment flow (if applicable)

#### 5.4 Attendance View
- [ ] Navigate to `/student/attendance`
- [ ] Verify attendance records are displayed

---

### 6. Parent Role Testing ✅

#### 6.1 Parent Dashboard
- [ ] Navigate to `/parent/home`
- [ ] Verify page loads
- [ ] Verify parent-specific features are accessible

#### 6.2 Child Management
- [ ] Navigate to `/parent/children`
- [ ] Verify children list loads
- [ ] Test switching between children

#### 6.3 Child Grades
- [ ] Navigate to `/parent/grades`
- [ ] Verify grades are displayed (only released grades)

#### 6.4 Fees & Payments
- [ ] Navigate to `/parent/fees`
- [ ] Verify invoices are displayed
- [ ] Test payment flow

#### 6.5 Communication
- [ ] Navigate to `/parent/messages`
- [ ] Test receiving messages from teachers
- [ ] Test replying to messages

---

### 7. Finance Dashboard Testing ✅

#### 7.1 Finance Dashboard
- [ ] Navigate to `/finance/dashboard`
- [ ] Verify page loads without errors
- [ ] Verify overdue invoices query works correctly
- [ ] Verify stats display correctly
- [ ] Test invoice creation
- [ ] Test payment recording

---

### 8. Error Handling Testing ✅

#### 8.1 Network Errors
- [ ] Test offline behavior
- [ ] Test 404 error handling (missing tables)
- [ ] Test 400 error handling (bad queries)
- [ ] Test 403 error handling (permission denied)
- [ ] Verify graceful fallbacks

#### 8.2 Chunk Loading Errors
- [ ] Test navigation to all lazy-loaded routes
- [ ] Verify `lazyWithRetry` handles chunk failures
- [ ] Test page refresh on chunk load failure

#### 8.3 Form Validation
- [ ] Test required field validation
- [ ] Test format validation (email, phone, etc.)
- [ ] Test error messages display correctly

---

### 9. Performance Testing ✅

#### 9.1 Page Load Times
- [ ] Measure initial page load
- [ ] Measure route transition times
- [ ] Verify lazy loading works correctly

#### 9.2 Bundle Size
- [ ] Verify bundle size is within limits (< 20MB)
- [ ] Check for large chunks that could be split further

#### 9.3 Query Performance
- [ ] Test queries with large datasets
- [ ] Verify indexes are being used
- [ ] Check for N+1 query problems

---

### 10. Security Testing ✅

#### 10.1 RLS Policies
- [ ] Verify users can only see their tenant's data
- [ ] Verify role-based access control works
- [ ] Test unauthorized access attempts

#### 10.2 Authentication
- [ ] Test session expiration
- [ ] Test logout functionality
- [ ] Test protected route access

---

## Test Execution Log

### Test Date: _______________
### Tester: _______________
### Environment: Lovable (https://school-zone.lovable.app)

#### Results:
- [ ] All tests passed
- [ ] Issues found (document below)

#### Issues Found:
1. **Issue:** _______________
   - **Severity:** High/Medium/Low
   - **Steps to Reproduce:** _______________
   - **Expected:** _______________
   - **Actual:** _______________

2. **Issue:** _______________
   - **Severity:** High/Medium/Low
   - **Steps to Reproduce:** _______________
   - **Expected:** _______________
   - **Actual:** _______________

---

## Comparison with Vercel Deployment

After testing Lovable, compare findings with Vercel deployment:
- [ ] Signup flow differences
- [ ] Role assignment differences
- [ ] Dashboard behavior differences
- [ ] Performance differences
- [ ] Error handling differences

---

## Notes

- All tests should be performed in a clean browser session
- Clear browser cache between test runs if needed
- Document any console errors or warnings
- Take screenshots of critical issues
- Test on multiple browsers if possible

---

**Test Plan Version:** 1.0  
**Last Updated:** January 17, 2025

