# Integration Testing Guide

## Overview
This guide provides comprehensive testing procedures for all system integrations and features.

## Testing Environment Setup

### Prerequisites
1. Admin account created and verified
2. At least one tenant/school configured
3. Test data available (students, classes, courses)
4. Integration credentials configured (sandbox mode)

### Test Accounts Required
- **Admin**: Full system access
- **Teacher**: Grade entry, attendance
- **Finance**: Invoice management, payments
- **Student**: View grades and fees
- **Parent**: View child's data, make payments

## Phase 1: Authentication & Setup Testing

### 1.1 User Registration & Onboarding
**Test Cases**:
```
✓ New user can register with email
✓ Setup wizard appears for first-time users
✓ Country selection works
✓ Plan selection works (or skip)
✓ School details can be entered
✓ Tenant and school created successfully
✓ User assigned owner & admin roles
✓ Redirected to dashboard after setup
```

**How to Test**:
1. Open `/auth` in incognito mode
2. Click "Sign Up"
3. Enter valid email and strong password
4. Complete setup wizard
5. Verify dashboard loads

**Expected Results**:
- User account created
- Tenant created with selected country preset
- School created and linked to tenant
- Admin role assigned
- Grade scales auto-populated from country preset

### 1.2 Country Preset Application
**Test Cases**:
```
✓ Country preset fetched correctly
✓ Currency set from preset
✓ Grade scales populated
✓ Education levels available
✓ Date/phone formats applied
```

**How to Test**:
1. Complete setup wizard with country selection
2. Navigate to Settings → School
3. Check Country Settings card
4. Verify currency, formats, and grade scales

**Expected Results**:
- Currency matches country
- Grade scales populated (e.g., A, B, C for Kenya)
- Formats displayed correctly

## Phase 2: Academic Setup Testing

### 2.1 Academic Structure
**Test Cases**:
```
✓ Create academic year
✓ Mark academic year as current
✓ Create terms for academic year
✓ Create programs (e.g., Primary, Secondary)
✓ Create class sections
✓ Create courses/subjects
✓ Assign courses to programs
```

**How to Test**:
1. Navigate to Academic Setup
2. Create academic year: "2025"
3. Create terms: Term 1, Term 2, Term 3
4. Create program: "Grade 8"
5. Create class: "Grade 8A"
6. Create courses: "Mathematics", "English", "Science"

**Expected Results**:
- All entities created successfully
- Relationships established
- Data visible across the system

### 2.2 Staff & Assignments
**Test Cases**:
```
✓ Create departments
✓ Assign HODs to departments
✓ Create teacher staff records
✓ Assign teachers to courses
✓ View teacher timetables
```

**How to Test**:
1. Navigate to Staff
2. Create department: "Science"
3. Create teacher profile
4. Assign teacher to Mathematics course
5. Verify in Teacher Assignments tab

## Phase 3: Student Management Testing

### 3.1 Student Enrollment
**Test Cases**:
```
✓ Add individual student
✓ Student profile created
✓ Admission number generated
✓ Guardian details saved
✓ Enroll student in class
✓ Enrollment record created
```

**How to Test**:
1. Navigate to Students
2. Click "Add Student"
3. Fill in all required fields:
   - Full name
   - Email (optional)
   - Phone
   - Date of birth
   - Gender
   - Guardian details
4. Save student
5. Enroll in class section

**Expected Results**:
- Student profile created
- Appears in students list
- Enrollment active for current academic year

### 3.2 Bulk Operations
**Test Cases**:
```
✓ Bulk enroll students
✓ Promote students to next class
✓ Export student data
```

## Phase 4: Grades & Assessment Testing

### 4.1 Assessment Creation
**Test Cases**:
```
✓ Create assessment
✓ Set total marks
✓ Set passing marks
✓ Link to course and class
✓ Link to term
```

**How to Test**:
1. Navigate to Grades & Exams
2. Assessments tab
3. Click "Create Assessment"
4. Fill details:
   - Name: "Mid-Term Math Exam"
   - Type: "exam"
   - Term: Term 1
   - Course: Mathematics
   - Class: Grade 8A
   - Total marks: 100
   - Passing marks: 50

**Expected Results**:
- Assessment created
- Appears in assessments list
- Ready for grade entry

### 4.2 Grade Entry
**Test Cases**:
```
✓ Enter grades for assessment
✓ Grade auto-calculated from scale
✓ Save grades successfully
✓ View entered grades
✓ Edit grades (with audit trail)
```

**How to Test**:
1. Click "Enter Grades" on assessment
2. Enter scores for each student
3. Save grades
4. Verify in student transcript

**Expected Results**:
- Scores saved
- Grades calculated (A, B, C, etc.)
- Visible in student grades view

### 4.3 Grade Workflow
**Test Cases**:
```
✓ Teacher submits grades
✓ HOD reviews and verifies
✓ Exam officer approves
✓ Principal releases grades
✓ Students can view released grades
```

## Phase 5: Fee Management Testing

### 5.1 Fee Structure Setup
**Test Cases**:
```
✓ Create fee profile
✓ Set amount and description
✓ Link to term and class
✓ Mark as mandatory/optional
```

**How to Test**:
1. Navigate to Fee Management
2. Fee Profiles tab
3. Create profile:
   - Name: "Tuition Fee Term 1"
   - Amount: 15000
   - Term: Term 1
   - Class: Grade 8A

**Expected Results**:
- Fee profile created
- Available for invoice generation

### 5.2 Invoice Generation
**Test Cases**:
```
✓ Generate individual invoice
✓ Generate bulk invoices
✓ Invoice number auto-generated
✓ Invoice items from fee profiles
✓ Due date set correctly
```

**How to Test**:
1. Invoices tab
2. Click "Create Invoice"
3. Select student
4. Select fee profiles
5. Set due date
6. Generate invoice

**Expected Results**:
- Invoice created with unique number
- Items listed correctly
- Total calculated
- Status: "Pending"

### 5.3 Payment Recording
**Test Cases**:
```
✓ Record manual payment (cash/bank)
✓ Payment reduces invoice balance
✓ Invoice status updates to paid
✓ Receipt generated
✓ Payment history visible
```

**How to Test**:
1. Open invoice
2. Click "Record Payment"
3. Select payment method: "cash"
4. Enter amount
5. Save payment

**Expected Results**:
- Payment recorded
- Balance updated
- If fully paid, status: "Paid"

## Phase 6: M-Pesa Integration Testing

### 6.1 M-Pesa Setup
**Test Cases**:
```
✓ Configure M-Pesa credentials
✓ Enable sandbox mode
✓ Save configuration
✓ Toggle integration on
```

**How to Test**:
1. Navigate to Integrations
2. M-Pesa Integration card
3. Enter sandbox credentials:
   - Shortcode: 174379 (sandbox)
   - Consumer Key: (from Daraja portal)
   - Consumer Secret: (from Daraja portal)
   - Passkey: (from Daraja portal)
4. Enable sandbox
5. Save and enable integration

**Expected Results**:
- Credentials saved securely
- Integration shows "Configured" badge
- Toggle enabled

### 6.2 M-Pesa Payment Flow
**Test Cases**:
```
✓ Initiate M-Pesa payment
✓ STK push sent to phone
✓ User enters PIN
✓ Payment confirmed
✓ Invoice updated
✓ Receipt generated
```

**How to Test**:
1. Navigate to Student Fees view
2. Select invoice with balance
3. Click "Pay with M-Pesa"
4. Enter test phone: +254708374149 (sandbox)
5. Enter amount
6. Confirm payment
7. In phone, enter PIN: 1234 (sandbox)

**Expected Results**:
- STK push received on phone
- After PIN entry, payment processes
- Invoice balance reduced
- Payment record created
- Status updated if fully paid

### 6.3 M-Pesa Error Handling
**Test Cases**:
```
✓ Invalid phone number rejected
✓ Insufficient balance handled
✓ User cancels payment
✓ Timeout handled gracefully
✓ Clear error messages shown
```

## Phase 7: SMS Integration Testing

### 7.1 SMS Setup
**Test Cases**:
```
✓ Configure Africa's Talking credentials
✓ Set sender ID
✓ Enable sandbox mode
✓ Save and enable integration
```

**How to Test**:
1. Navigate to Integrations
2. SMS Integration card
3. Enter credentials:
   - Username: (Africa's Talking)
   - API Key: (from dashboard)
   - Sender ID: "SCHOOL"
4. Enable sandbox
5. Save and enable

**Expected Results**:
- Credentials saved
- Integration configured
- Ready to send SMS

### 7.2 SMS Sending
**Test Cases**:
```
✓ Send test SMS
✓ Send payment confirmation SMS
✓ Send grade notification SMS
✓ Bulk SMS sending
✓ Delivery status tracked
```

**How to Test**:
1. From Communication page
2. Create new message
3. Select SMS channel
4. Choose recipients
5. Compose message
6. Send

**Sandbox Test Numbers**:
- +254711082306
- +254711082307

**Expected Results**:
- SMS queued for delivery
- Status: "sent" (sandbox simulates)
- Notification record created

## Phase 8: WhatsApp Integration Testing

### 8.1 WhatsApp Setup
**Test Cases**:
```
✓ Configure WhatsApp Business API
✓ Enter phone number ID
✓ Enter access token
✓ Save and enable integration
```

**How to Test**:
1. Navigate to Integrations
2. WhatsApp Integration card
3. Enter credentials from Meta Business Manager
4. Save and enable

### 8.2 WhatsApp Messaging
**Test Cases**:
```
✓ Send text message
✓ Send message with image
✓ Send to multiple recipients
✓ Delivery status tracked
```

## Phase 9: Attendance Testing

### 9.1 Attendance Recording
**Test Cases**:
```
✓ Create attendance session
✓ Mark students present/absent/late
✓ Add notes for absences
✓ Save attendance
✓ View attendance reports
```

**How to Test**:
1. Navigate to Attendance
2. Click "Mark Attendance"
3. Select class and date
4. Mark each student
5. Save session

**Expected Results**:
- Session created
- Records saved for each student
- Statistics updated
- Reports show data

### 9.2 Attendance Analytics
**Test Cases**:
```
✓ View class attendance rate
✓ View student attendance history
✓ Identify at-risk students
✓ Generate attendance reports
```

## Phase 10: Reports & Analytics Testing

### 10.1 Report Generation
**Test Cases**:
```
✓ Generate student report card
✓ Generate class performance report
✓ Generate attendance report
✓ Generate financial report
✓ Export reports as PDF
```

**How to Test**:
1. Navigate to Reports
2. Select report type
3. Choose parameters (term, class, student)
4. Generate report
5. Download PDF

**Expected Results**:
- Report generated with correct data
- PDF formatted properly
- All information accurate

### 10.2 Analytics Dashboard
**Test Cases**:
```
✓ View academic analytics
✓ View financial analytics
✓ View attendance analytics
✓ Charts and graphs display correctly
✓ Export analytics data
```

## Phase 11: Parent Portal Testing

### 11.1 Parent Access
**Test Cases**:
```
✓ Parent receives OTP via SMS/email
✓ Parent verifies with OTP
✓ Parent can view child's data
✓ Parent can make fee payments
✓ Parent can communicate with school
```

**How to Test**:
1. Navigate to Students
2. Find student
3. Click "Verify Parent"
4. Send OTP to guardian phone
5. Parent enters OTP
6. Access granted

**Expected Results**:
- OTP sent successfully
- Verification succeeds
- Parent dashboard accessible
- Student data visible

## Phase 12: System Administration Testing

### 12.1 User Management
**Test Cases**:
```
✓ Create user accounts
✓ Assign roles
✓ Modify permissions
✓ Deactivate users
✓ View audit logs
```

### 12.2 Settings & Configuration
**Test Cases**:
```
✓ Update school settings
✓ Configure grade scales
✓ Manage academic years
✓ Set notification preferences
✓ View system logs
```

## Performance Testing

### Load Testing Scenarios
```
✓ 100 concurrent users
✓ 1000 students in database
✓ 50 assessments per term
✓ 200 invoices generated
✓ Bulk operations performance
```

## Security Testing

### Security Checks
```
✓ RLS policies enforced
✓ Unauthorized access blocked
✓ Tenant data isolation verified
✓ API endpoints protected
✓ Credentials never exposed
```

## Known Issues & Limitations

### Current Limitations
1. **M-Pesa**: Sandbox only accepts test phone numbers
2. **SMS**: Sandbox limits to 100 messages/day
3. **WhatsApp**: Business verification required for production
4. **Email**: Resend domain verification required

### Workarounds
1. Use sandbox mode for testing
2. Switch to production credentials when ready
3. Verify accounts with providers
4. Monitor usage limits

## Test Data Cleanup

After testing, you may want to:
```sql
-- Delete test students
DELETE FROM students WHERE admission_number LIKE 'TEST%';

-- Delete test invoices
DELETE FROM invoices WHERE notes LIKE '%TEST%';

-- Delete test grades
DELETE FROM grades WHERE assessment_id IN (
  SELECT id FROM assessments WHERE name LIKE '%TEST%'
);
```

## Success Criteria

The system is ready for production when:
- ✅ All authentication flows work
- ✅ Academic structure can be created
- ✅ Students can be enrolled
- ✅ Grades can be entered and viewed
- ✅ Invoices can be generated
- ✅ Payments can be recorded (manual)
- ✅ M-Pesa integration works in sandbox
- ✅ SMS integration works in sandbox
- ✅ WhatsApp integration works in sandbox
- ✅ Attendance can be tracked
- ✅ Reports can be generated
- ✅ Parent portal is accessible
- ✅ No security warnings (except noted exceptions)
- ✅ Performance is acceptable

## Next Steps After Testing

1. Switch integrations to production mode
2. Configure production credentials
3. Enable real payment processing
4. Set up monitoring and alerts
5. Train users
6. Go live!
