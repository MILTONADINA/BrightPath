# Role-Based End-to-End UX + Data Integrity Test Execution Log
## SchoolHub Production Readiness Audit

**Test Date**: 2025-01-18  
**Tester**: AI Agent  
**Version**: Production Candidate  
**Priority**: Adding users (single & bulk) + RLS/policies + data integrity

---

## Pre-Flight Answers

### 1. Access URLs
- **Development**: http://localhost:5173
- **Auth Page**: /auth
- **Owner Console**: /owner/console (accessible via /owner routes)
- **Platform Console**: /platform (platform_admin only)

### 2. Seed/Flags
- **Seed Command**: Navigate to Owner Console → Test Accounts tab
  - **Smoke Seed**: 10 students per school (fast)
  - **Full Seed**: ~200 students per school (comprehensive)
- **Feature Flags**: Available at /platform/feature-flags (platform_admin only)
- **Default Password**: `Test@2024!` for all seeded accounts

### 3. CSV Templates
**Investigation Required** - Searching for bulk import templates for:
- Staff bulk CSV
- Student bulk CSV  
- Required columns for each

### 4. Grade Workflow Source of Truth
**Tables**: `assessments`, `grades`, `grade_workflow_events`  
**Status Field**: `assessments.workflow_status`  
**Expected Flow**: draft → submitted → hod_verified → exam_verified → released

### 5. Parent Login Model
**Model**: Parents have separate accounts created via guardian info  
**Access**: View-only via guardian credentials  
**Testing**: parent1@a1.test / Test@2024! (from seed data)

### 6. Org vs Standalone Paths
- **Owner Creating Schools**: Owner Console → Add School → Assign Principal
- **Standalone Principal Signup**: /school-admin/signup → Auto-assigns Admin + Principal roles
- **Expected Behavior**: 
  - Standalone gets both `admin` and `principal` roles
  - Owner-created principals get `principal` role only

---

## Test Execution Log

### Current System State (Pre-Test)

#### Console Logs Review
```
Status: No console logs found at test start
```

#### Network Requests Review
```
Status: No network requests found at test start
```

#### Known Issues from Codebase
1. **RESOLVED** - RLS recursion issues fixed via `SECURITY DEFINER` functions
2. **RESOLVED** - signup_intents table RLS policies secured
3. **TEST REQUIRED** - Bulk import functionality validation pending

---

## Role Test Results

### 1. Platform Admin (Vendor) - Level 11

**Access Method**: Direct login at /platform  
**Test Account**: `platform@admin.local / Test@2024!` (from seed)

#### Tests Pending
- [ ] Access /platform console
- [ ] View tenant directory
- [ ] View subscription overview
- [ ] Manage country presets
- [ ] Approve/deny principal transfer request
- [ ] Verify audit trail creation
- [ ] Test read-only support mode (no data modification)

#### Findings
*Pending execution - awaiting seed data*

---

### 2. Owner (Organization/Group) - Level 10

**Access Method**: Owner signup flow or seed account  
**Test Account**: `owner@vendor.test / Test@2024!` (from seed, TOTP enabled)

#### Tests Pending
- [ ] Access owner dashboard
- [ ] View multi-school management
- [ ] Add new school to organization
- [ ] Assign principal to school
- [ ] Request principal transfer
- [ ] View cross-school roll-up analytics
- [ ] Manage billing/plan at org level

#### Findings
*Pending execution - awaiting seed data*

---

### 3. Admin (School IT) - Level 9

**Access Method**: Invite acceptance  
**Test Account**: `admin@a1.test / Test@2024!` (from seed)

#### Priority Tests: User & Related Info Management

##### 3A. Add Staff (Single)
- [ ] Navigate to Staff Management
- [ ] Click "Add Staff"
- [ ] Fill form: Name, Email, Phone, Department, Hire Date, Role
- [ ] Submit and verify success
- [ ] **DB Validation**: Check rows created in:
  - `profiles` (id, tenant_id, school_id, full_name, email, phone)
  - `staff` (profile_id, employee_number, department_id, hire_date)
  - `user_roles` (user_id, tenant_id, school_id, role)
  - `staff_departments` (staff_id, department_id, is_primary)
- [ ] **RLS Check**: Admin can view; other schools can't

**Expected**:  
- Single transaction creates all related records
- Employee number auto-generated (format: EMP-YYYYMMDD-XXX)
- RLS allows school-wide view for Admin
- UI shows success toast with employee number

**Actual**:  
*Pending execution*

**DB Effect**:  
*Pending execution*

**Network Evidence**:  
*Pending execution*

**Console/Stack**:  
*Pending execution*

**Severity**: N/A  
**Fix Hint**: N/A

---

##### 3B. Add Staff (Bulk CSV)
- [ ] Download CSV template
- [ ] Prepare test CSV with multiple departments
- [ ] Include bad rows (missing email, invalid phone)
- [ ] Upload CSV
- [ ] Review preview/validation errors
- [ ] Fix errors and retry
- [ ] Confirm bulk insert success

**Expected**:  
- Template shows required columns
- Validation errors surface before commit
- Partial success allowed with error report
- Same DB shape as single-add for each row

**Actual**:  
*Pending execution*

**DB Effect**:  
*Pending execution*

**Network Evidence**:  
*Pending execution*

**Console/Stack**:  
*Pending execution*

**Severity**: N/A  
**Fix Hint**: N/A

---

##### 3C. Add Students (Single)
- [ ] Navigate to Students
- [ ] Click "Add Student"
- [ ] Fill complete form including guardian info
- [ ] Submit and verify success
- [ ] **DB Validation**: Check rows in:
  - `profiles` (student profile)
  - `students` (admission_number, guardian_name, guardian_phone, guardian_email)
- [ ] Verify admission number uniqueness
- [ ] Check enrollment record created

**Expected**:  
- Admission number auto-generated per format
- Guardian info stored correctly
- Student status = 'active'

**Actual**:  
*Pending execution*

**DB Effect**:  
*Pending execution*

**Network Evidence**:  
*Pending execution*

**Console/Stack**:  
*Pending execution*

**Severity**: N/A  
**Fix Hint**: N/A

---

##### 3D. Add Students (Bulk CSV)
- [ ] Download student CSV template
- [ ] Prepare CSV with 100+ rows
- [ ] Include bad rows (duplicate admission numbers)
- [ ] Upload and validate
- [ ] Verify error handling
- [ ] Retry with corrections
- [ ] Confirm all 100+ inserted

**Expected**:  
- Same DB shape as single-add
- Duplicate admission numbers rejected
- Row-level errors shown
- Successful rows committed

**Actual**:  
*Pending execution*

**DB Effect**:  
*Pending execution*

**Network Evidence**:  
*Pending execution*

**Console/Stack**:  
*Pending execution*

**Severity**: N/A  
**Fix Hint**: N/A

---

##### 3E. Invite Users
- [ ] Navigate to User Management → Invite
- [ ] Create invite for teacher role
- [ ] Verify email sent (check logs)
- [ ] Accept invite in new session
- [ ] Set password
- [ ] Verify role assigned correctly
- [ ] Check `user_invitations` table marked as used

**Expected**:  
- Invite link contains token
- Acceptance creates profile + assigns role
- Invitation marked used, can't reuse

**Actual**:  
*Pending execution*

**DB Effect**:  
*Pending execution*

**Network Evidence**:  
*Pending execution*

**Console/Stack**:  
*Pending execution*

**Severity**: N/A  
**Fix Hint**: N/A

---

##### 3F. RLS Boundary Tests
- [ ] Login as admin@a1.test
- [ ] Attempt to view school A2's staff (should fail)
- [ ] Verify 403 or filtered results
- [ ] Check network request for proper filtering
- [ ] Attempt org-level queries (should fail unless Owner)

**Expected**:  
- RLS blocks cross-school access
- No org-wide view without Owner role
- Clean error messages (not 500)

**Actual**:  
*Pending execution*

**DB Effect**:  
*Pending execution*

**Network Evidence**:  
*Pending execution*

**Console/Stack**:  
*Pending execution*

**Severity**: N/A  
**Fix Hint**: N/A

---

### 4. Principal - Level 8

**Access Method**: Invited/assigned  
**Test Account**: `principal@a1.test / Test@2024!`

#### Tests Pending
- [ ] Access analytics dashboard
- [ ] View grade release approvals
- [ ] Verify cannot release until HOD + Exam verified
- [ ] Release grades workflow
- [ ] Verify students/parents see grades post-release
- [ ] Broadcast communication to all staff
- [ ] View school-wide reports

#### Findings
*Pending execution*

---

### 5. Exam Officer - Level 7

**Access Method**: Invited  
**Test Account**: `exam_officer@a1.test / Test@2024!` (if seeded)

#### Tests Pending
- [ ] Create assessment
- [ ] Verify assessment completeness
- [ ] Mark "Exam Verified" status
- [ ] Block verification if HOD not done
- [ ] Generate exam schedule reports

#### Findings
*Pending execution*

---

### 6. HOD (Department) - Level 7

**Access Method**: Teacher + HOD role  
**Test Account**: `hod@a1.test / Test@2024!` (Mathematics dept)

#### Tests Pending
- [ ] View department-scoped data only
- [ ] Verify department grades (HOD step)
- [ ] Attempt to verify other department (should fail)
- [ ] Communicate with department staff
- [ ] View department analytics

#### Findings
*Pending execution*

---

### 7. Finance Officer - Level 6

**Access Method**: Invited  
**Test Account**: `finance@a1.test / Test@2024!`

#### Priority Tests: Finance Workflow

##### 7A. Create Invoice (Single)
- [ ] Navigate to Invoices → Create
- [ ] Select student
- [ ] Add invoice items
- [ ] Set due date
- [ ] Submit and verify
- [ ] **DB Validation**: Check `invoices` table:
  - invoice_number unique
  - total_amount = sum of items
  - status = 'pending'
  - paid_amount = 0
- [ ] Verify `invoice_items` rows created

**Expected**:  
- Invoice number auto-generated
- Status starts as 'pending'
- Student can view own invoice

**Actual**:  
*Pending execution*

---

##### 7B. Record Payment
- [ ] Open invoice
- [ ] Record partial payment
- [ ] Verify status changes to 'partial'
- [ ] Record remaining payment
- [ ] Verify status changes to 'paid'
- [ ] **DB Validation**: Check `payments` table:
  - payment_reference unique
  - amount > 0
  - status valid
  - invoice linked correctly

**Expected**:  
- Status transitions: pending → partial → paid
- Duplicate receipt numbers blocked
- Atomic update (race condition safe)

**Actual**:  
*Pending execution*

---

##### 7C. RLS: Student View Own Fees Only
- [ ] Login as student1@a1.test
- [ ] Navigate to Fees
- [ ] Verify only own invoices visible
- [ ] Attempt to access another student's invoice (should fail)
- [ ] Verify teacher cannot see finance data

**Expected**:  
- Students see only their invoices
- Teachers have no finance access
- RLS blocks cross-student view

**Actual**:  
*Pending execution*

---

### 8. Teacher - Level 5

**Access Method**: Invited, assigned classes  
**Test Account**: `teacher1@a1.test / Test@2024!`

#### Tests Pending
- [ ] Mark attendance for own classes
- [ ] Enter grades for own students
- [ ] Create assessment
- [ ] Upload course materials
- [ ] View timetable
- [ ] Message own students/parents
- [ ] Verify no access to other classes
- [ ] Check network requests filtered by class_section_id

#### Findings
*Pending execution*

---

### 9. Parent/Guardian - Level 3

**Access Method**: Guardian credentials  
**Test Account**: `parent1@a1.test / Test@2024!`

#### Tests Pending
- [ ] View own child only
- [ ] View grades (post-release)
- [ ] View attendance
- [ ] View fees + payment
- [ ] Message class teacher
- [ ] Message principal
- [ ] Verify no bulk messaging
- [ ] Attempt to access another student (should fail at UI + API)

#### Findings
*Pending execution*

---

### 10. Student - Level 2

**Access Method**: Student credentials/PIN  
**Test Account**: `student1@a1.test / Test@2024!`

#### Tests Pending
- [ ] View own timetable
- [ ] View grades (only after release)
- [ ] View attendance
- [ ] View fees
- [ ] View materials
- [ ] Receive communications
- [ ] Verify no messaging (if disabled)

#### Findings
*Pending execution*

---

## Deep-Dive Data Integrity Checks

### Single vs Bulk Parity
*Pending execution*

### RLS Correctness
*Pending execution*

### Grade State Machine
*Pending execution*

### Messaging Scope
*Pending execution*

### Finance Rules
*Pending execution*

---

## Issue Summary

### Blockers
*None found yet*

### High Severity
*None found yet*

### Medium Severity
*None found yet*

### Low Severity
*None found yet*

---

## Next Steps

1. ✅ Document created
2. **TODO**: Execute seed data generation
3. **TODO**: Begin role-by-role testing
4. **TODO**: Document all findings
5. **TODO**: Create fix recommendations

---

## Test Environment

**Browser**: Chrome/Firefox  
**Screen Recording**: Recommended for blocker documentation  
**Network Inspection**: DevTools open for all tests  
**Console Logging**: Monitor for errors from all user types

---

*Last Updated: 2025-01-18*
*Status: Test infrastructure documented, execution pending*
