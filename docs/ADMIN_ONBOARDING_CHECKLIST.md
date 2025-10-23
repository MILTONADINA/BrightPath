# Admin Onboarding Checklist

**Purpose:** End-to-end guide for onboarding a new school to SchoolHub Africa

---

## Overview

This checklist walks through setting up a new school from initial signup through to first day of classes. Expected time: **2-4 hours** (depending on school size).

---

## Phase 1: Initial Setup (30 minutes)

### Account Creation

- [ ] **Sign Up:** Navigate to signup page
- [ ] **School Details:**
  - School name
  - Country/Region (determines currency, phone format, locale)
  - School type (Primary, Secondary, Higher Education)
  - Contact email and phone
- [ ] **Admin Account:**
  - Full name
  - Email address
  - Strong password (min 8 chars, uppercase, number, symbol)
  - Verify email (click link in inbox)
- [ ] **Login:** Use credentials to access dashboard

### Platform Configuration

- [ ] **Localization:** Verify/adjust (Settings → Localization)
  - Currency (e.g., KES, UGX, TZS, NGN)
  - Phone format
  - Date/time format
  - Grading system
- [ ] **School Logo:** Upload logo (Settings → Branding)
  - Recommended: 500×500px PNG with transparent background
  - Max file size: 2MB
- [ ] **School Information:** Complete profile (Settings → School Info)
  - Physical address
  - Registration number
  - Website (if applicable)
  - Social media links

---

## Phase 2: Academic Structure (45 minutes)

### Academic Year Setup

- [ ] **Create Academic Year:**
  - Navigate to: Settings → Academic Years
  - Click "Add Academic Year"
  - Enter: Name (e.g., "2024/2025"), Start date, End date
  - Mark as "Current" if active
- [ ] **Define Terms/Semesters:**
  - Term 1: Start and end dates
  - Term 2: Start and end dates
  - Term 3: Start and end dates (if applicable)
  - Add exam periods, holidays, breaks

### Departments

- [ ] **Create Departments:**
  - Navigate to: Staff → Departments
  - Common departments:
    - [ ] Mathematics
    - [ ] Sciences
    - [ ] Languages
    - [ ] Humanities
    - [ ] Arts
    - [ ] Physical Education
    - [ ] Administration
- [ ] **Add Department Descriptions:** Help staff understand scope

### Classes/Grade Levels

- [ ] **Create Classes:**
  - Navigate to: Students → Classes
  - Add each grade/form (e.g., Form 1, Form 2, Form 3, Form 4)
  - If multiple streams, add sections (e.g., Form 1A, Form 1B)
  - Set capacity per class
- [ ] **Assign Class Teachers:** (Can be done after staff invite)

### Subjects/Courses

- [ ] **Add Core Subjects:** For each grade level
  - Navigate to: Curriculum → Subjects
  - Examples: Mathematics, English, Science, History, etc.
  - Assign to appropriate department
  - Set credit hours/periods per week
- [ ] **Add Elective Subjects:** (If applicable)
- [ ] **Subject-Grade Associations:** Link subjects to relevant grades

---

## Phase 3: Staff Onboarding (60 minutes)

### Role Planning

- [ ] **Identify Key Roles:**
  - [ ] Principal (1)
  - [ ] Deputy Principal(s)
  - [ ] HODs (one per major department)
  - [ ] Class Teachers
  - [ ] Subject Teachers
  - [ ] Administrative Staff
  - [ ] Finance Officer
  - [ ] IT Administrator

### Invite Principal

- [ ] Navigate to: Staff → Invite Staff
- [ ] Enter principal details:
  - Full name
  - Email
  - Phone number
  - Role: **Principal**
  - Department: (Usually "Administration" or leave blank)
- [ ] Send invitation
- [ ] **Follow up:** Ensure principal receives email and accepts invite

### Invite HODs

- [ ] For each major department:
  - [ ] Navigate to: Staff → Invite Staff
  - [ ] Enter HOD details
  - [ ] Role: **HOD** (Head of Department)
  - [ ] **Select department** (critical!)
  - [ ] Send invitation
- [ ] Verify HODs accept invitations

### Invite Teachers

- [ ] **Bulk Import Option:** If you have 10+ staff:
  - Download CSV template (Staff → Import → Download Template)
  - Fill in: Full name, Email, Phone, Role, Department, Hire date
  - Upload CSV (Staff → Import → Upload)
  - Review and confirm
- [ ] **Manual Invite:** For smaller schools:
  - Repeat invitation process per teacher
  - Assign to correct department
  - Assign subject specializations (if known)

### Invite Administrative Staff

- [ ] Finance Officer (role: **Finance**)
- [ ] Librarian (role: **Staff**)
- [ ] IT Administrator (role: **Admin** or **IT Support**)
- [ ] Secretary/Reception (role: **Staff**)

### Staff Onboarding Email

- [ ] Send welcome email to all staff with:
  - [ ] Login instructions
  - [ ] First-time password reset instructions
  - [ ] Link to staff handbook/user guide
  - [ ] Support contact information

---

## Phase 4: Student Enrollment (60 minutes)

### Prepare Student Data

- [ ] Collect student information:
  - Full name
  - Date of birth
  - Gender
  - Admission number/Student ID
  - Class/Grade assignment
  - Guardian name, phone, email
  - Address (optional)
  - Medical information (allergies, conditions)
  - Photo (optional, can be added later)

### Bulk Student Import

- [ ] Navigate to: Students → Import Students
- [ ] Download CSV template
- [ ] Fill template with student data
  - One row per student
  - Required: Name, DOB, Gender, Admission number, Class
  - Guardian info highly recommended
- [ ] Upload CSV
- [ ] **Review:** Check for errors/warnings
  - Duplicate admission numbers
  - Invalid dates
  - Missing required fields
- [ ] **Confirm Import:** Click "Import All"
- [ ] Verify students appear in Students list

### Manual Student Entry (for small batches)

- [ ] Navigate to: Students → Add Student
- [ ] Fill in form:
  - Personal information
  - Guardian information
  - Class assignment
  - Medical notes
- [ ] Save and repeat

### Class Assignments

- [ ] Navigate to: Classes → [Class Name] → Students
- [ ] Verify all students assigned to correct classes
- [ ] Check class capacities not exceeded
- [ ] Assign students to sections/streams if needed

---

## Phase 5: Fee Structure Setup (45 minutes)

### Define Fee Profiles

- [ ] Navigate to: Fees → Fee Profiles
- [ ] **Create Common Fee Types:**
  - [ ] Tuition Fee (per term)
  - [ ] Admission Fee (one-time)
  - [ ] Exam Fee (per term/per exam)
  - [ ] Library Fee
  - [ ] Sports/Activities Fee
  - [ ] Transport Fee (if applicable)
  - [ ] Lunch/Meal Fee (if applicable)
  - [ ] Uniform (one-time)
- [ ] **For Each Fee Profile:**
  - Name and description
  - Amount (in local currency)
  - Billing frequency (one-time, per-term, annual)
  - Applicable grades (all or specific)

### Fee Structures per Class

- [ ] **Create Fee Structures:** Fees → Fee Structures
- [ ] **Per Grade/Class:** Define which fees apply
  - Example: Form 1 → Tuition + Exam + Library
  - Example: New students → Add Admission fee
- [ ] **Set Due Dates:** 
  - Tuition: Start of each term
  - Exam fees: Before exam period
- [ ] **Payment Plans:** (Optional)
  - Allow installment payments
  - Set installment schedule

### Generate Initial Invoices

- [ ] Navigate to: Fees → Invoices → Bulk Generate
- [ ] **Select:**
  - Term (e.g., Term 1)
  - Classes (select all or specific)
  - Fee profiles to include
  - Due date
- [ ] Preview invoice totals
- [ ] Generate invoices
- [ ] Verify invoices created for all students

---

## Phase 6: Payment Integration (30 minutes)

### M-Pesa Setup (Kenya)

- [ ] Navigate to: Settings → Payment Gateways → M-Pesa
- [ ] Enter credentials (from Safaricom Daraja):
  - Consumer Key
  - Consumer Secret
  - Passkey
  - Business Shortcode
- [ ] **Test Mode:** Enable for initial testing
- [ ] **Test Transaction:**
  - Create test invoice
  - Initiate payment
  - Verify callback received
  - Check payment marked as complete
- [ ] **Production:** Disable test mode when ready

### Stripe Setup (International/Credit Cards)

- [ ] Navigate to: Settings → Payment Gateways → Stripe
- [ ] Enter Stripe keys:
  - Publishable Key
  - Secret Key
  - Webhook Secret
- [ ] Configure webhook URL in Stripe Dashboard
- [ ] Test transaction in sandbox
- [ ] Enable for production

### Bank Transfer Instructions

- [ ] Navigate to: Settings → Payment Gateways → Bank Transfer
- [ ] Enter bank details:
  - Bank name
  - Account name
  - Account number
  - Branch
  - Swift/IBAN (if applicable)
- [ ] Instructions will appear on invoices

---

## Phase 7: Communication Setup (30 minutes)

### SMS Configuration

- [ ] Navigate to: Settings → Communication → SMS
- [ ] Choose provider (Twilio, Africa's Talking, etc.)
- [ ] Enter API credentials
- [ ] Set sender name/number
- [ ] **Test:** Send test SMS to your number
- [ ] Define SMS templates:
  - [ ] Fee reminder
  - [ ] Payment confirmation
  - [ ] Attendance alert
  - [ ] Exam notification

### Email Configuration

- [ ] Navigate to: Settings → Communication → Email
- [ ] Verify default "From" address
- [ ] Customize email templates:
  - [ ] Welcome email
  - [ ] Invoice notification
  - [ ] Payment receipt
  - [ ] Report card notification
- [ ] **Test:** Send test email to yourself

### WhatsApp (Optional)

- [ ] Set up WhatsApp Business API
- [ ] Enter credentials in Settings → Communication → WhatsApp
- [ ] Test message delivery
- [ ] Configure opt-in consent flow

### Communication Permissions

- [ ] Navigate to: Settings → Communication → Permissions
- [ ] Review default permissions (who can message whom)
- [ ] Adjust if needed:
  - Teachers → Students in their classes
  - HODs → Teachers in their department
  - Principal → Everyone
- [ ] Enable parent-to-teacher messaging if desired

---

## Phase 8: Timetable & Attendance (45 minutes)

### Timetable Setup

- [ ] Navigate to: Timetable → Create Timetable
- [ ] **Define Periods:**
  - Period 1: 8:00 AM - 8:40 AM
  - Break: 10:20 AM - 10:40 AM
  - Lunch: 12:40 PM - 1:20 PM
  - (Adjust to your school schedule)
- [ ] **Assign Subjects:**
  - Per class, per period, per day
  - Assign teacher to each period
  - Set room/venue if applicable
- [ ] **Publish Timetable:** Make visible to staff and students

### Attendance Configuration

- [ ] Navigate to: Attendance → Settings
- [ ] **Attendance Policies:**
  - How many absences before alert?
  - Tardiness rules
  - Excused vs. unexcused absences
- [ ] **Parent Notifications:**
  - [ ] Enable SMS for absences
  - [ ] Set notification threshold (e.g., after 3 absences)
- [ ] **Train Teachers:**
  - How to mark attendance (web or mobile app)
  - How to add notes for absences

---

## Phase 9: Grading & Reports (30 minutes)

### Grading Scale Configuration

- [ ] Navigate to: Settings → Grading
- [ ] **Verify/Configure Grading Scale:**
  - A: 80-100
  - B: 70-79
  - C: 60-69
  - D: 50-59
  - E: 0-49 (or adjust to your system)
- [ ] **Set Passing Grade:** (e.g., 50%)
- [ ] **GPA Calculation:** (if applicable)

### Assessment Types

- [ ] Navigate to: Grading → Assessment Types
- [ ] **Create Assessment Types:**
  - [ ] Continuous Assessment (CA)
  - [ ] Mid-Term Exam
  - [ ] End of Term Exam
  - [ ] Projects/Assignments
  - [ ] Class Participation
- [ ] **Set Weights:** (e.g., CA 30%, Exam 70%)

### Report Card Template

- [ ] Navigate to: Reports → Templates
- [ ] **Select Template:** Choose from presets or customize
- [ ] **School Logo:** Ensure logo appears correctly
- [ ] **Report Structure:**
  - Student info header
  - Subject grades table
  - Teacher comments section
  - Principal signature area
- [ ] **Preview:** Generate sample report to verify formatting

---

## Phase 10: Testing & Training (60 minutes)

### Staff Training Session

- [ ] **Schedule training:** Best done in-person or via video call
- [ ] **Agenda:**
  - [ ] Login and dashboard overview (10 min)
  - [ ] Marking attendance (10 min)
  - [ ] Entering grades (15 min)
  - [ ] Communicating with parents (10 min)
  - [ ] Viewing timetable and class lists (5 min)
  - [ ] Q&A and troubleshooting (10 min)
- [ ] **Provide Resources:**
  - [ ] User guide PDF/link
  - [ ] Video tutorials
  - [ ] Support contact info

### Parent Portal Introduction

- [ ] **Prepare Welcome Message:** For parents
- [ ] **Send Credentials:** Via SMS/email
  - Username or email
  - Temporary password
  - Instructions to reset password
- [ ] **Parent Portal Features:**
  - View child's attendance
  - View grades and report cards
  - View and pay invoices
  - Message teachers
- [ ] **FAQ Document:** Common parent questions

### Student Portal (if applicable)

- [ ] **Distribute Credentials:** To students
- [ ] **Student Features:**
  - View timetable
  - View grades
  - Access learning materials
  - Submit assignments (if enabled)

### End-to-End Test

- [ ] **Simulate Real Workflows:**
  - [ ] Teacher logs in, marks attendance
  - [ ] Teacher enters test grades
  - [ ] Finance generates invoice
  - [ ] Parent receives invoice notification
  - [ ] Parent makes payment (test mode)
  - [ ] Finance confirms payment received
  - [ ] Principal generates report card
  - [ ] Parent receives report card notification
- [ ] **Verify:** All steps work without errors

---

## Phase 11: Go-Live Preparation (30 minutes)

### Data Verification

- [ ] **Audit Checklist:**
  - [ ] All staff accounts active and roles correct
  - [ ] All students enrolled in correct classes
  - [ ] Fee structures accurate and invoices generated
  - [ ] Timetable complete and published
  - [ ] Payment gateways tested and functional
  - [ ] Communication channels working (SMS/Email)
  - [ ] Reports generating correctly

### Communication Plan

- [ ] **Announce Launch:**
  - [ ] Email to all staff
  - [ ] SMS to all parents
  - [ ] Notice on school website/social media
- [ ] **Include:**
  - [ ] Launch date
  - [ ] Key features and benefits
  - [ ] How to access (URLs, app links)
  - [ ] Support contact information
  - [ ] Training session schedule (if ongoing)

### Support Readiness

- [ ] **Support Channels:**
  - [ ] Email: support@yourschool.com
  - [ ] Phone: +XXX XXX XXX XXX
  - [ ] WhatsApp: +XXX XXX XXX XXX (if available)
  - [ ] In-app help/chat (if enabled)
- [ ] **Staff Support:**
  - [ ] Designate internal IT support person
  - [ ] Train them on common issues
  - [ ] Provide escalation path to vendor

### Backup & Contingency

- [ ] **Verify Backups:** Confirm automated backups running
- [ ] **Rollback Plan:** Document how to revert if issues arise
- [ ] **Emergency Contacts:** Platform vendor support team

---

## Phase 12: First Week Monitoring (ongoing)

### Daily Checks (First 3 Days)

- [ ] **Monitor Usage:**
  - Staff login rates
  - Attendance submission rates
  - Parent portal access
- [ ] **Review Errors:**
  - Check error logs
  - Respond to support tickets promptly
- [ ] **Collect Feedback:**
  - Quick surveys to staff
  - Note common questions/issues

### Week 1 Review

- [ ] **Metrics to Track:**
  - % of staff actively using system
  - % of attendance records submitted
  - Payment transaction success rate
  - Support ticket volume and resolution time
- [ ] **Adjust as Needed:**
  - Additional training sessions
  - Process improvements
  - Configuration tweaks

### Ongoing Optimization

- [ ] **Monthly Review:**
  - Feature utilization
  - User satisfaction
  - Performance metrics
- [ ] **Continuous Training:**
  - New staff onboarding
  - Refresher sessions
  - Advanced features training

---

## Success Criteria

✅ **School is Ready for Daily Use When:**

- All staff can log in and access their dashboards
- Attendance is being marked daily
- Grades can be entered and viewed
- Invoices are generated and parents can pay
- Communication channels are active (SMS/Email working)
- Reports generate without errors
- Support channels are responsive

---

## Troubleshooting Common Issues

### Staff Can't Log In
- Verify email is correct in invitation
- Check spam/junk folder for invitation email
- Reset password via "Forgot Password" link
- Ensure invitation hasn't expired (resend if needed)

### Students Not Showing in Class Lists
- Check class assignment in Students list
- Verify student status is "Active"
- Refresh page/clear cache
- Contact support if issue persists

### Payments Not Reflecting
- Check payment gateway configuration (test vs live mode)
- Verify webhook URL is correct
- Check payment status in gateway dashboard
- Allow 5-10 minutes for callback processing
- Contact payment provider support if needed

### SMS/Email Not Sending
- Verify API credentials are correct
- Check account balance (some providers require prepayment)
- Test with a single recipient first
- Check provider status page for outages
- Review message templates for errors

---

## Support & Resources

- **User Guide:** [Link to comprehensive user guide]
- **Video Tutorials:** [Link to video library]
- **FAQ:** [Link to FAQ document]
- **Support Email:** support@schoolhub.africa
- **Support Phone:** +XXX XXX XXX XXX
- **Community Forum:** [Link if available]

---

**Document Version:** 1.0  
**Last Updated:** 2025-10-23  
**Estimated Completion Time:** 4-6 hours (depending on school size)
