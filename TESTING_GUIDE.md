# SchoolHub Testing Guide

## Quick Start - Load Demo Data

Your system now includes **comprehensive demo data** ready for testing all features. Follow these steps to get started:

### Step 1: Access Your Backend

<lov-actions>
<lov-open-backend>Open Backend</lov-open-backend>
</lov-actions>

### Step 2: Load the Seed Data

1. In the backend interface, navigate to **SQL Editor**
2. Copy the entire contents of `supabase/seed.sql`
3. Paste it into the SQL Editor
4. Click **Run** to execute

### Step 3: Create Demo User Accounts

The seed data creates profile records for various roles. You need to create corresponding auth accounts through the **Sign Up** interface. Use these credentials:

#### Demo Account Credentials

| Role | Email | Purpose |
|------|-------|---------|
| **Principal** | `principal@demo.schoolhub.test` | Full system access, release results |
| **HOD Math** | `hod.math@demo.schoolhub.test` | Department oversight, verify grades |
| **Finance Officer** | `finance@demo.schoolhub.test` | Invoices, payments, receipts |
| **Exam Officer** | `exam@demo.schoolhub.test` | Assessment management, grade verification |
| **Teacher (Math)** | `teacher.math@demo.schoolhub.test` | Grade entry, attendance |
| **Teacher (English)** | `teacher.english@demo.schoolhub.test` | Grade entry, attendance |
| **Teacher (Biology)** | `teacher.bio@demo.schoolhub.test` | Grade entry, attendance |
| **Teacher (Chemistry)** | `teacher.chem@demo.schoolhub.test` | Grade entry, attendance |
| **Student 1** | `student1@demo.schoolhub.test` | View grades & fees |
| **Parent 1** | `guardian1@demo.schoolhub.test` | Parent portal access |

**Password for all demo accounts**: `Demo@2025` (or create your own during signup)

**Note**: Email verification is auto-confirmed for testing. You can log in immediately after signing up.

---

## What's Included in Demo Data

### 🏫 School Structure
- **Tenant**: Green Valley Academy (Kenya)
- **Currency**: KES (Kenyan Shilling)
- **Academic Year**: 2025 (3 Terms)
- **Programs**: Form 1-4 (Kenyan Secondary System)
- **Departments**: Mathematics, Sciences, Languages, Humanities
- **Courses**: 15+ subjects across all forms

### 👥 Users & Staff
- **8 Staff Members** with roles (Principal, HOD, Finance, Exam Officer, 4 Teachers)
- **20 Students** distributed across:
  - 8 in Form 1 East
  - 6 in Form 1 West
  - 3 in Form 4 Science
  - 3 in Form 4 Arts

### 📚 Academic Records
- **16 Assessments** (CATs & Mid-Terms)
  - Mathematics, English, Biology, Chemistry
  - Across 2 class sections
- **100+ Grade Entries** (all verified and released)
- **14 Days of Attendance** (morning & afternoon sessions)
- **30 Timetable Slots** for Form 1 classes

### 💰 Financial Records
- **4 Fee Profiles**: Tuition (KES 15,000), Activity (KES 2,000), Exam (KES 1,500), Transport (KES 5,000 optional)
- **20 Student Invoices**:
  - 12 fully paid (KES 18,500 each)
  - 4 partially paid (KES 3,000 - 13,000)
  - 4 unpaid
- **16 Payment Records** with M-Pesa transaction details
- **16 Receipt Records** with proper numbering

### 📬 Communication
- **2 Notification Templates**: Fee reminders, Grade release notifications

---

## Comprehensive Testing Checklist

### 1. Authentication & Setup ✅
- [x] Sign up with demo email addresses
- [x] Login with created accounts
- [x] Verify email auto-confirmation works
- [x] Test "Forgot Password" link appears
- [x] Logout and re-login to confirm session persistence

### 2. Role-Based Access 🔐
Test each role can only see their authorized data:

**Principal**
- Full dashboard with all KPIs
- Can view all students, staff, grades, fees
- Can release grades
- Access to analytics and reports

**HOD (Mathematics)**
- Department dashboard with mean scores
- View department teachers and their classes
- Verify department assessments
- Track subject performance

**Finance Officer**
- Invoice management (create, view, edit)
- Payment recording (Cash, M-Pesa, Bank)
- Receipt generation
- Fee arrears reports

**Exam Officer**
- Assessment creation and management
- Grade verification workflow
- Bulk operations (import/export grades)
- Analytics by subject

**Teachers**
- Class dashboard with upcoming sessions
- Grade entry for their subjects
- Attendance marking (morning/afternoon)
- View their timetable

**Students**
- View own grades (released only)
- View fee statement and payments
- View timetable
- Cannot access other students' data

**Parents**
- View child's grades (after verification)
- View child's attendance
- View fee statements
- Make payments (if configured)

### 3. Student Management 👨‍🎓
- [ ] View student list (20 students loaded)
- [ ] Search by name or admission number
- [ ] Filter by class, status, gender
- [ ] View student profile with full details
- [ ] Check guardian information is displayed
- [ ] View student's enrollments
- [ ] Add a new student (test form validation)
- [ ] Bulk import students via CSV

### 4. Academic Management 📖
- [ ] View Academic Year (2025) with 3 terms
- [ ] Check Term 1 is marked as "current"
- [ ] View Programs (Form 1-4)
- [ ] View Courses with departments linked
- [ ] View Class Sections with capacity
- [ ] Create a new class section
- [ ] Archive academic year
- [ ] Copy academic structure to new year

### 5. Grade Management 📊
- [ ] View Assessments tab (16 assessments)
- [ ] Filter by class, subject, term
- [ ] Create a new assessment
- [ ] Open grade entry grid
- [ ] Verify keyboard navigation (Tab, Arrow keys)
- [ ] Enter grades and save
- [ ] Check optimistic UI updates
- [ ] Submit grades for verification
- [ ] **HOD**: Verify department grades
- [ ] **Exam Officer**: Verify all grades
- [ ] **Principal**: Release results
- [ ] Student can now see released grades
- [ ] Export grades to CSV/PDF
- [ ] Generate report cards with QR codes

### 6. Attendance Tracking 📅
- [ ] View 14 days of attendance records
- [ ] Check morning and afternoon sessions
- [ ] Filter by class, date range, status
- [ ] Mark attendance for today
- [ ] Bulk mark present/absent
- [ ] Test offline mode (disconnect WiFi → mark → reconnect)
- [ ] Verify sync works without duplicates
- [ ] View attendance heatmap
- [ ] Generate attendance reports
- [ ] Check absence alerts (if threshold exceeded)

### 7. Fee Management 💳
- [ ] View 20 invoices (paid, partial, pending)
- [ ] Filter by status, student, term
- [ ] View invoice details with line items
- [ ] Record Cash payment
- [ ] Record M-Pesa payment (sandbox)
- [ ] Check receipt auto-generation
- [ ] Verify balance updates
- [ ] Test duplicate payment prevention
- [ ] Send payment reminders (Email/SMS)
- [ ] View dunning schedule
- [ ] Export fee reports (aging, collections)

### 8. Timetable Management 🗓️
- [ ] View 30 time slots for Form 1
- [ ] Check class view (by section)
- [ ] Check teacher view (by teacher)
- [ ] Detect conflicts (same teacher, same time)
- [ ] Add new time slot
- [ ] Edit existing slot (drag-and-drop if available)
- [ ] Publish timetable
- [ ] Print/export timetable
- [ ] Verify teachers can see their schedule

### 9. Staff Management 👔
- [ ] View 8 staff members
- [ ] Check departments assigned correctly
- [ ] View HOD assignment (HOD Math)
- [ ] Add new staff member
- [ ] Edit staff qualifications
- [ ] View staff assignments (courses taught)
- [ ] Deactivate/archive staff

### 10. Communication 📧
- [ ] View 2 notification templates
- [ ] Create custom template with variables
- [ ] Preview template with sample data
- [ ] Send message to single student/parent
- [ ] Send to a class (bulk)
- [ ] Send to all parents
- [ ] Schedule a message for later
- [ ] Check delivery logs
- [ ] Verify status tracking (pending/sent/failed)

### 11. Analytics & Reports 📈
- [ ] Dashboard KPIs load correctly
- [ ] View grade distribution charts
- [ ] View performance trends by term
- [ ] Class comparison analytics
- [ ] Student ranking (top performers)
- [ ] Attendance analytics
- [ ] Fee collection summaries
- [ ] Export analytics to PDF/CSV
- [ ] Custom date range filters work

### 12. Multi-Tenancy & Security 🔒
- [ ] Create a 2nd tenant (different school)
- [ ] Verify data isolation (cannot see other tenant)
- [ ] Try accessing another tenant's invoice by URL
- [ ] Should get 403 Forbidden
- [ ] Share a PDF link to user in different tenant
- [ ] Verify they cannot access it
- [ ] Test RLS policies for each role
- [ ] Check session timeout (idle 30 min)
- [ ] Test login lockout (5 failed attempts)

### 13. Performance & Mobile 📱
- [ ] Test with 1,000+ student records
- [ ] Pagination works smoothly
- [ ] Search is fast (<300ms)
- [ ] Lists scroll smoothly
- [ ] Test on mobile (iPhone Safari)
- [ ] Test on mobile (Android Chrome)
- [ ] Check touch targets (min 44x44px)
- [ ] Verify responsive layouts
- [ ] Test offline mode (PWA)

### 14. Integration Testing 🔌
- [ ] **M-Pesa Sandbox**:
  - Initiate payment
  - Simulate webhook callback
  - Check payment completes
  - Test duplicate callback (idempotency)
- [ ] **SMS Gateway** (if configured):
  - Send test SMS
  - Check delivery status
  - Verify rate limiting
- [ ] **Email** (if configured):
  - Send test email
  - Check template rendering
  - Verify links work
- [ ] **WhatsApp** (if configured):
  - Send test message
  - Check formatting

### 15. Edge Cases & Error Handling ⚠️
- [ ] Try to submit grades twice (should prevent duplicate)
- [ ] Try to pay invoice twice (idempotency check)
- [ ] Try to enroll student in two classes at once
- [ ] Try to create overlapping academic years
- [ ] Try to delete a student with existing grades (should block or cascade)
- [ ] Disconnect internet mid-operation (offline resilience)
- [ ] Enter invalid data in forms (validation)
- [ ] SQL injection attempts (should be sanitized)
- [ ] XSS attempts (should be escaped)

---

## Reporting Issues

When you find a bug, please report using this template:

**Title**: Short, specific description

**Role & Tenant**: (e.g., Teacher, Green Valley Academy)

**URL/Screen**: (paste link or screenshot)

**Steps to Reproduce**:
1. Go to...
2. Click...
3. See error...

**Expected**: What should happen

**Actual**: What happened (include error text)

**Impact**: Blocker / High / Medium / Low

**Evidence**: Screenshot, screen recording, console errors

---

## Common Issues & Solutions

### Issue: "No data found"
**Solution**: Make sure you ran the entire `seed.sql` file in the SQL Editor.

### Issue: "Cannot access this resource" (403)
**Solution**: Verify your user has the correct role assigned in the database.

### Issue: "Email already exists"
**Solution**: User account was already created. Try logging in instead.

### Issue: "Session expired"
**Solution**: Normal behavior after 30 minutes of inactivity. Log in again.

### Issue: M-Pesa payment stuck in "pending"
**Solution**: In sandbox mode, you must manually trigger the webhook callback.

---

## Next Steps

After testing with demo data:

1. ✅ **Report all bugs** using the issue template above
2. ✅ **Suggest improvements** for UX, performance, features
3. ✅ **Verify security** - especially RLS policies and data isolation
4. ✅ **Test integrations** - M-Pesa, SMS, Email with real credentials
5. ✅ **Load test** - import 1,000+ students and assess performance
6. ✅ **Documentation review** - ensure all features are documented

---

## Support

Need help with testing? Contact the development team or refer to:
- [System Documentation](./README.md)
- [Data Setup Guide](./DATA_SETUP_GUIDE.md)
- [Feature Status Reports](./FEATURE_TESTING_REPORT.md)

Happy Testing! 🚀
