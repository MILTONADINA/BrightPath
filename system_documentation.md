# BrightPath School Management System

## Complete System Documentation

**Version:** 1.0.0  
**Last Updated:** 2025-12-08

---

# Table of Contents

1. [System Overview](#system-overview)
2. [User Roles & Personas](#user-roles--personas)
3. [Feature Epics](#feature-epics)
4. [Screen-by-Screen UX Descriptions](#screen-by-screen-ux-descriptions)
5. [Data Model Summary](#data-model-summary)
6. [Integration Points](#integration-points)

---

# System Overview

BrightPath is a comprehensive, multi-tenant School Management System (SMS) designed for educational institutions in Kenya and East Africa. The platform supports the full lifecycle of school operations including student management, academic tracking, fee collection, communication, and analytics.

## Key Characteristics

| Aspect                        | Description                                                              |
| ----------------------------- | ------------------------------------------------------------------------ |
| **Multi-Tenant Architecture** | Organizations → Tenants → Schools hierarchy with complete data isolation |
| **Role-Based Access Control** | 8 distinct user roles with granular permissions                          |
| **Mobile-First Design**       | Responsive UI optimized for low-bandwidth environments                   |
| **Offline Capability**        | PWA with service worker for offline data access                          |
| **Payment Integration**       | M-Pesa, Stripe, PayPal, Flutterwave, Paystack                            |
| **Localization**              | Multi-language support (English, Swahili)                                |
| **Currency Support**          | KES (Kenya Shilling) as primary, multi-currency capable                  |

---

# User Roles & Personas

## 1. Platform Owner (Super Admin)

**Description:** Manages the entire network of schools, handles billing, platform-wide settings, and organization-level analytics.

**Primary Goals:**

- Monitor health of all schools in the network
- Manage subscription billing
- Assign principals to schools
- View cross-organization analytics

---

## 2. School Owner/Director

**Description:** Owns one or more schools within an organization. Responsible for high-level school management and financial oversight.

**Primary Goals:**

- View consolidated dashboards across owned schools
- Manage school-level settings and policies
- Monitor financial health
- Assign administrative staff

---

## 3. Principal/Head Teacher

**Description:** Day-to-day administrator of a single school. Manages staff, students, and academic operations.

**Primary Goals:**

- Oversee all school operations
- Approve grades before release
- Manage staff and departments
- Handle student discipline
- Monitor attendance and performance

---

## 4. Head of Department (HOD)

**Description:** Leads a specific academic department (e.g., Mathematics, Languages). Manages teachers and curriculum within their department.

**Primary Goals:**

- Assign teachers to courses
- Review and approve department grades
- Monitor department performance
- Manage curriculum resources

---

## 5. Teacher

**Description:** Classroom instructor responsible for teaching, grading, and attendance.

**Primary Goals:**

- Mark attendance
- Enter and submit grades
- Communicate with parents
- Access teaching resources
- View class timetables

---

## 6. Parent/Guardian

**Description:** Parent or legal guardian of students. Views academic progress and manages fee payments.

**Primary Goals:**

- Track child's grades and attendance
- Pay school fees
- Communicate with teachers
- View school announcements
- Access report cards

---

## 7. Student

**Description:** Enrolled learner who accesses their academic records.

**Primary Goals:**

- View grades and report cards
- Check timetable
- View fee balance
- Access learning resources
- Receive notifications

---

## 8. Accountant/Bursar

**Description:** Financial administrator handling fee collection, invoicing, and financial reports.

**Primary Goals:**

- Generate invoices
- Record payments
- Reconcile M-Pesa transactions
- Generate financial reports
- Manage fee structures

---

# Feature Epics

## Epic 1: Authentication & Onboarding

### User Stories

| ID      | As a...          | I want to...                               | So that...                          |
| ------- | ---------------- | ------------------------------------------ | ----------------------------------- |
| AUTH-01 | New school owner | Sign up with my email and set up my school | I can start managing my institution |
| AUTH-02 | Existing user    | Log in securely with MFA                   | My account is protected             |
| AUTH-03 | Admin            | Invite staff via email                     | They can access the system          |
| AUTH-04 | Invited user     | Accept my invitation and set a password    | I can start using the system        |
| AUTH-05 | User             | Reset my forgotten password                | I can regain access                 |
| AUTH-06 | Owner            | Choose between standalone or group setup   | I can configure for my needs        |

### Screens

**School Admin Signup (`/school-admin/signup`)**

- Step 1: Choose setup type (Standalone School vs Group of Schools)
- Step 2: Enter personal details (Name, Email, Password)
- Step 3: Enter school details (School Name, Type, Country)
- Step 4: Confirmation and redirect to onboarding

**Login (`/auth`)**

- Email/password form
- Social login buttons (Google, Microsoft, Facebook, Twitter)
- "Forgot Password" link
- "Sign Up" navigation

**Owner Onboarding (`/onboarding/school-admin`)**

- Academic year setup
- Currency/locale configuration
- Initial staff invitation
- Branding upload (logo, colors)

---

## Epic 2: Student Management

### User Stories

| ID     | As a... | I want to...                                 | So that...                      |
| ------ | ------- | -------------------------------------------- | ------------------------------- |
| STU-01 | Admin   | Add a new student with profile details       | They are enrolled in the system |
| STU-02 | Admin   | Search students by name or ID                | I can find specific records     |
| STU-03 | Admin   | Update student status (active/suspended)     | I can manage enrollment         |
| STU-04 | Admin   | View student details including guardian info | I have complete information     |
| STU-05 | Admin   | Enroll student in a class section            | They can attend classes         |
| STU-06 | Admin   | Export student list to CSV                   | I can share data externally     |
| STU-07 | Admin   | Bulk import students via CSV                 | I can onboard many at once      |

### Screens

**Student List (`/students`)**

- Header with "Student Management" title and stats cards
- Stats: Total Students, Active, Suspended, New This Term
- Search bar with filter button
- Table: Student ID, Name, Class, Guardian, Contact, Status, Actions
- Actions dropdown: View Details, Edit, Enroll in Class, View Grades, Fee History, Suspend/Activate
- Add Student button → opens dialog

**Add Student Dialog**

- Tab 1: Personal Details (Full Name, Email, Phone, DOB, Gender)
- Tab 2: Academic Details (Admission Number, Admission Date, Class Section)
- Tab 3: Guardian Details (Name, Phone, Email, Relationship)
- Tab 4: Medical Information (allergies, conditions)
- Submit button

**Student Profile (Detail View)**

- Header with avatar, name, admission number, status badge
- Tabs: Overview, Academics, Fees, Attendance, Communications
- Overview: Guardian info, medical notes, enrollment history
- Academics: Current classes, grades summary
- Fees: Balance, payment history, pending invoices
- Attendance: Calendar view, statistics

---

## Epic 3: Fee Management & Payments

### User Stories

| ID     | As a... | I want to...                                   | So that...                |
| ------ | ------- | ---------------------------------------------- | ------------------------- |
| FEE-01 | Bursar  | Create fee structures (tuition, library, etc.) | Fees are standardized     |
| FEE-02 | Bursar  | Generate invoices for students                 | Parents know what to pay  |
| FEE-03 | Bursar  | Record manual payments (cash/bank)             | All payments are tracked  |
| FEE-04 | Parent  | Pay fees via M-Pesa from my phone              | Payment is convenient     |
| FEE-05 | Parent  | View my payment history                        | I have records            |
| FEE-06 | Bursar  | Reconcile M-Pesa transactions                  | Payments match invoices   |
| FEE-07 | Bursar  | Generate fee reports by term/class             | I can analyze collections |
| FEE-08 | Parent  | Set up a payment plan for large balances       | I can pay in installments |
| FEE-09 | Admin   | Configure payment gateway (M-Pesa, Stripe)     | Online payments work      |

### Screens

**Fee Dashboard (`/fees`)**

- Summary cards: Total Collected, Outstanding, This Term Revenue
- Quick actions: Record Payment, Generate Invoice, View Reports
- Tabs: Overview, Invoices, Payments, Payment Plans, Settings

**Invoice Management (`/finance/invoices`)**

- Table: Invoice #, Student, Amount, Due Date, Paid Amount, Status, Actions
- Create Invoice button
- Bulk invoice generation (by class/term)
- Invoice detail modal with line items

**Invoice Detail (`/finance/invoices/:id`)**

- Invoice header with school branding
- Student and guardian details
- Line items table (fee type, quantity, amount)
- Payment history for this invoice
- Record Payment button
- Print/Download PDF buttons

**Payment Recording Dialog**

- Amount input with remaining balance shown
- Payment method selector: Cash, Bank Transfer, M-Pesa, Card
- For M-Pesa: Phone number input, STK Push trigger
- Reference number input
- Notes field

**M-Pesa Payment Dialog (`MpesaPaymentDialog`)**

- Phone number input (validated for Kenyan format)
- Amount display
- "Send STK Push" button
- Real-time status updates (Pending → Processing → Completed)
- Timeout handling with retry option

**M-Pesa Reconciliation (`/finance/payments`)**

- Split view: Pending Transactions | Recently Reconciled
- Input field for M-Pesa receipt number
- Match button to link payment to invoice
- Auto-update invoice status on reconciliation

**Payment Plans (`/payment-plans`)**

- Create plan: Select student, total amount, number of installments
- Installment schedule with due dates
- Progress tracker for each plan
- Automated reminders configuration

---

## Epic 4: Grading & Assessments

### User Stories

| ID     | As a...   | I want to...                                | So that...                    |
| ------ | --------- | ------------------------------------------- | ----------------------------- |
| GRD-01 | Teacher   | Create an assessment (quiz, exam)           | I can grade students          |
| GRD-02 | Teacher   | Enter grades for my class                   | Academic records are complete |
| GRD-03 | Teacher   | Submit grades for approval                  | HOD can review them           |
| GRD-04 | HOD       | Review and approve department grades        | Quality is maintained         |
| GRD-05 | Principal | Release approved grades to parents          | They can view results         |
| GRD-06 | Parent    | View my child's grades per subject          | I track academic progress     |
| GRD-07 | Student   | View my report card                         | I know my performance         |
| GRD-08 | Admin     | Configure grading scales (A-F, percentages) | Grades are consistent         |
| GRD-09 | Teacher   | Bulk import grades via spreadsheet          | Data entry is faster          |

### Screens

**Grade Entry (`/teacher/grade-entry` or `/grade-entry`)**

- Class and assessment selector
- Student list with score input fields
- Total marks display
- Real-time validation (score <= max marks)
- Save Draft / Submit for Approval buttons
- Bulk entry mode toggle

**Bulk Grade Import Dialog**

- Template download link
- File upload zone (CSV/Excel)
- Preview table with validation errors highlighted
- Import confirmation

**HOD Grade Review (`/hod/grades`)**

- Pending submissions list
- Assessment details with statistics
- Approve / Reject buttons
- Rejection reason input

**Principal Grade Release (`/principal/grade-release`)**

- Term/class filter
- Batch select for mass release
- Preview of grades distribution
- Release to Parents button
- Notification configuration

**Parent Grades View (`/parent/grades`)**

- Child selector (for parents with multiple children)
- Term/year filter
- Subject-by-subject grade display
- Trend chart showing progress over terms
- Download report card button

**Student Grades View (`/student/grades`)**

- Similar to parent view but self-focused
- Progress indicators
- Class rank (if enabled)
- Teacher comments

---

## Epic 5: Attendance Management

### User Stories

| ID     | As a... | I want to...                                                    | So that...                |
| ------ | ------- | --------------------------------------------------------------- | ------------------------- |
| ATT-01 | Teacher | Mark daily attendance for my class                              | Records are maintained    |
| ATT-02 | Teacher | Mark students as Present/Absent/Late/Excused                    | Statuses are accurate     |
| ATT-03 | Admin   | View attendance reports by class/date                           | I can identify issues     |
| ATT-04 | Parent  | Receive notifications when my child is absent                   | I am informed immediately |
| ATT-05 | Admin   | Configure attendance rules (e.g., auto-notify after 2 absences) | Workflows are automated   |
| ATT-06 | Parent  | View my child's attendance history                              | I have complete records   |

### Screens

**Mark Attendance (`/mark-attendance` or `/teacher/attendance`)**

- Date picker (defaults to today)
- Class section selector
- Student list with attendance toggles
- Status options: Present, Absent, Late, Excused
- Notes field for each student
- Submit button with confirmation

**Attendance Dashboard (`/attendance`)**

- Summary cards: Present Today, Absent Today, Late Today
- Class-by-class breakdown chart
- Attendance trends over time
- Students with concerning patterns (highlighted)

**Attendance Reports (`/reports/attendance`)**

- Date range selector
- Class/student filter
- Export to CSV/PDF
- Visual calendar heatmap of attendance

---

## Epic 6: Communication Hub

### User Stories

| ID     | As a... | I want to...                      | So that...                |
| ------ | ------- | --------------------------------- | ------------------------- |
| COM-01 | Admin   | Send announcements to all parents | Everyone is informed      |
| COM-02 | Teacher | Message a specific parent         | I can discuss their child |
| COM-03 | Parent  | Reply to teacher messages         | Communication is two-way  |
| COM-04 | Admin   | Schedule broadcast messages       | Timing is controlled      |
| COM-05 | User    | Receive push notifications        | I don't miss updates      |
| COM-06 | Admin   | View message delivery statistics  | I know reach              |
| COM-07 | Parent  | Manage notification preferences   | I control my inbox        |

### Screens

**Broadcast Center (`/broadcast-center`)**

- New Broadcast button
- Recipient selector: All Parents, By Class, By Grade Level, Individual
- Message composer with rich text
- Schedule or Send Now options
- Delivery channel: SMS, Email, Push, In-App
- Sent broadcasts history with stats

**Teacher Messages (`/teacher/messages`)**

- Inbox/Sent tabs
- Contact list (parents of current students)
- Conversation thread view
- Message composer
- Attachment support (images, files)

**Parent Messages (`/parent/messages`)**

- List of teachers who teach their children
- Conversation threads
- Reply functionality
- School announcements section

**Notification Preferences (`/settings/notifications`)**

- Toggle for each notification type
- Channel preferences (email vs push)
- Quiet hours configuration
- Language preference for messages

---

## Epic 7: Academic Calendar & Timetable

### User Stories

| ID     | As a... | I want to...                        | So that...              |
| ------ | ------- | ----------------------------------- | ----------------------- |
| CAL-01 | Admin   | Define academic years and terms     | Structure is clear      |
| CAL-02 | Admin   | Add school events (holidays, exams) | Everyone knows dates    |
| CAL-03 | Admin   | Create class timetables             | Schedules are organized |
| CAL-04 | Teacher | View my teaching schedule           | I know where to be      |
| CAL-05 | Student | View my class timetable             | I know my schedule      |
| CAL-06 | Parent  | See upcoming school events          | I can plan accordingly  |

### Screens

**Calendar (`/calendar`)**

- Month/week/day view toggle
- Color-coded event types (Exam, Holiday, Meeting, etc.)
- Add Event button with form
- Event detail modal

**Timetable Management (`/scheduling/timetable`)**

- Grid view: Days × Time slots
- Drag-and-drop lesson placement
- Class section selector
- Conflict detection (teacher double-booked)
- Export to PDF/image

**Teacher Timetable (`/teacher/timetable`)**

- Weekly view of assigned lessons
- Room assignments
- Free periods highlighted

---

## Epic 8: Analytics & Reports

### User Stories

| ID     | As a...   | I want to...                                  | So that...                      |
| ------ | --------- | --------------------------------------------- | ------------------------------- |
| ANA-01 | Principal | View school-wide performance dashboard        | I see the big picture           |
| ANA-02 | HOD       | See department performance compared to others | I identify strengths/weaknesses |
| ANA-03 | Owner     | Compare performance across my schools         | I allocate resources            |
| ANA-04 | Admin     | Generate report cards in bulk                 | Distribution is efficient       |
| ANA-05 | Admin     | Export reports to PDF/Excel                   | I share with stakeholders       |
| ANA-06 | Admin     | Schedule automated report delivery            | Reports arrive on time          |

### Screens

**Dashboard (Role-Based)**

_Principal Dashboard:_

- Enrollment summary with trend
- Revenue collection gauge
- Attendance rate widget
- Top performing classes chart
- Recent activity feed
- Quick actions (Add Student, Record Payment)

_Owner Dashboard:_

- Multi-school performance comparison
- Total enrollment across network
- Revenue by school
- Recent alerts

_Teacher Dashboard:_

- Today's classes
- Pending grade submissions
- Recent messages
- Upcoming deadlines

_Parent Dashboard:_

- Child's summary (grades, attendance, fees)
- Recent communications
- Upcoming events
- Pay Now button for outstanding balance

**Advanced Analytics (`/analytics` or `/analytics/advanced`)**

- Custom date range selector
- Metrics: Enrollment trends, Revenue, Attendance, Performance
- Comparison mode (Year-over-Year, Term-over-Term)
- Download report button

**Reports Hub (`/reports`)**

- Pre-built report templates: Enrollment, Financial, Academic, Attendance
- Report builder for custom reports
- Scheduled reports list
- Recent exports

---

## Epic 9: Staff Management

### User Stories

| ID     | As a... | I want to...                           | So that...                     |
| ------ | ------- | -------------------------------------- | ------------------------------ |
| STF-01 | Admin   | Add staff with their role              | They have system access        |
| STF-02 | Admin   | Assign teachers to classes             | Teaching assignments are clear |
| STF-03 | Admin   | Manage departments and HOD assignments | Structure is defined           |
| STF-04 | Admin   | Deactivate staff who leave             | Access is revoked              |
| STF-05 | Staff   | Update my profile information          | Records are current            |

### Screens

**Staff Directory (`/staff`)**

- Search and filter by role/department
- Table: Name, Role, Department, Email, Status, Actions
- Add Staff button
- Bulk invite option

**Add Staff Form**

- Personal details (Name, Email, Phone)
- Role selection with permission explanation
- Department assignment (for teachers)
- Class assignments (for teachers)
- Send invitation email toggle

**Staff Profile**

- Contact information
- Role and permissions summary
- Assigned classes/courses
- Activity log

---

## Epic 10: System Administration & Settings

### User Stories

| ID     | As a...     | I want to...                             | So that...                       |
| ------ | ----------- | ---------------------------------------- | -------------------------------- |
| SET-01 | Owner       | Configure school branding (logo, colors) | The system reflects our identity |
| SET-02 | Owner       | Manage subscription billing              | Services continue uninterrupted  |
| SET-03 | Admin       | Configure grading scales                 | Grades are calculated correctly  |
| SET-04 | Admin       | Set up fee structures                    | Billing is consistent            |
| SET-05 | Admin       | Configure notification rules             | Automation works as expected     |
| SET-06 | Admin       | Manage academic years and terms          | Calendar is accurate             |
| SET-07 | Owner       | Configure payment gateways               | Online payments are accepted     |
| SET-08 | Super Admin | Manage tenant subscriptions              | Billing is enforced              |

### Screens

**General Settings (`/settings`)**

- Tabs: School, Academic, Fees, Notifications, Integrations, Security
- School: Name, address, phone, logo upload
- Academic: Current term, grading scale, class structures
- Fees: Fee types, due date rules, late penalty configuration
- Notifications: Template editing, trigger rules
- Integrations: Payment gateways, SMS providers, calendar sync
- Security: Password policies, session timeout, MFA enforcement

**Subscription & Billing (`/owner/billing`)**

- Current plan display with features
- Usage metrics (students, storage)
- Payment method management
- Invoice history
- Upgrade/downgrade options

**Tenant Management (`/tenant-management` - Super Admin only)**

- List of all tenants
- Subscription status and tier
- Usage statistics
- Actions: Upgrade, Suspend, Contact

---

## Epic 11: Library Management

### User Stories

| ID     | As a...   | I want to...             | So that...            |
| ------ | --------- | ------------------------ | --------------------- |
| LIB-01 | Librarian | Add books to the catalog | Inventory is tracked  |
| LIB-02 | Librarian | Issue books to students  | Borrowing is recorded |
| LIB-03 | Librarian | Track overdue books      | I can follow up       |
| LIB-04 | Student   | Search available books   | I find what I need    |
| LIB-05 | Student   | View my borrowed books   | I know my dues        |

### Screens

**Library Catalog (`/library`)**

- Search by title, author, ISBN
- Filter by category, availability
- Book cards with cover image, details
- Issue Book button (for librarian)

**Issue Book Dialog**

- Student search
- Book selection confirmation
- Due date setting
- Issue button

---

## Epic 12: Transport Management

### User Stories

| ID     | As a... | I want to...                    | So that...             |
| ------ | ------- | ------------------------------- | ---------------------- |
| TRN-01 | Admin   | Define bus routes               | Transport is organized |
| TRN-02 | Admin   | Assign students to routes       | Pick-ups are planned   |
| TRN-03 | Parent  | View my child's bus route       | I know the schedule    |
| TRN-04 | Driver  | View today's route and students | I know who to pick up  |

### Screens

**Transport Management (`/transport`)**

- Route list with vehicle assignments
- Map integration showing stops
- Student assignment interface
- Schedule configuration

---

# Data Model Summary

## Core Entities

| Entity           | Description                                          |
| ---------------- | ---------------------------------------------------- |
| `organizations`  | Top-level legal entity (e.g., Nairobi Schools Group) |
| `tenants`        | A billable unit within an organization               |
| `schools`        | Physical school within a tenant                      |
| `profiles`       | User profile linked to auth.users                    |
| `user_roles`     | Many-to-many for role assignments                    |
| `students`       | Student record linked to profile                     |
| `staff`          | Staff record with employment details                 |
| `teachers`       | Teacher-specific data                                |
| `class_sections` | A class/section (e.g., Grade 3A)                     |
| `courses`        | Academic courses/subjects                            |
| `enrollments`    | Student-to-class enrollment                          |
| `assessments`    | Exams, quizzes, assignments                          |
| `grades`         | Individual student grades                            |
| `invoices`       | Fee invoices                                         |
| `payments`       | Payment transactions                                 |
| `attendance`     | Daily attendance records                             |
| `messages`       | Communication records                                |

---

# Integration Points

| Integration             | Purpose                                  | Status          |
| ----------------------- | ---------------------------------------- | --------------- |
| **Supabase Auth**       | User authentication, OAuth, passwordless | ✅ Implemented  |
| **M-Pesa (Daraja API)** | Mobile money payments                    | ✅ Implemented  |
| **Stripe**              | Card payments                            | ✅ Implemented  |
| **PayPal**              | International payments                   | ✅ Implemented  |
| **Flutterwave**         | Pan-African payments                     | ✅ Configured   |
| **Paystack**            | Nigerian payments                        | ✅ Configured   |
| **Sentry**              | Error monitoring                         | ✅ Configured   |
| **SMS Providers**       | Parent notifications                     | 🔧 Configurable |
| **Google Calendar**     | Event sync                               | 🔧 Planned      |
| **Excel/CSV**           | Data import/export                       | ✅ Implemented  |

---

# Appendix: Screen Index

| Category          | Screen               | Route                      | Role Access               |
| ----------------- | -------------------- | -------------------------- | ------------------------- |
| **Public**        | Home                 | `/`                        | All                       |
| **Public**        | Login                | `/auth`                    | All                       |
| **Public**        | Signup               | `/school-admin/signup`     | All                       |
| **Onboarding**    | Owner Onboarding     | `/onboarding/school-admin` | Owner                     |
| **Dashboard**     | Main Dashboard       | `/dashboard`               | All authenticated         |
| **Students**      | Student List         | `/students`                | Admin, Principal, Teacher |
| **Students**      | Student Details      | `/students/:id`            | Admin, Principal, Teacher |
| **Fees**          | Fee Dashboard        | `/fees`                    | Admin, Bursar, Parent     |
| **Fees**          | Student Fees         | `/student-fees/:id`        | Admin, Bursar             |
| **Finance**       | Invoices             | `/finance/invoices`        | Admin, Bursar             |
| **Finance**       | Payments             | `/finance/payments`        | Admin, Bursar             |
| **Grades**        | Grade Entry          | `/grade-entry`             | Teacher                   |
| **Grades**        | Grade Review         | `/hod/grades`              | HOD                       |
| **Grades**        | Grade Release        | `/principal/grade-release` | Principal                 |
| **Grades**        | Parent Grades        | `/parent/grades`           | Parent                    |
| **Grades**        | Student Grades       | `/student/grades`          | Student                   |
| **Attendance**    | Mark Attendance      | `/mark-attendance`         | Teacher                   |
| **Attendance**    | Attendance Reports   | `/attendance`              | Admin, Principal          |
| **Calendar**      | School Calendar      | `/calendar`                | All authenticated         |
| **Communication** | Broadcast Center     | `/broadcast-center`        | Admin, Principal          |
| **Communication** | Teacher Messages     | `/teacher/messages`        | Teacher                   |
| **Communication** | Parent Messages      | `/parent/messages`         | Parent                    |
| **Analytics**     | Analytics Dashboard  | `/analytics`               | Admin, Principal, HOD     |
| **Analytics**     | Advanced Analytics   | `/analytics/advanced`      | Owner, Principal          |
| **Staff**         | Staff Directory      | `/staff`                   | Admin, Principal          |
| **Settings**      | School Settings      | `/settings`                | Admin, Owner              |
| **Settings**      | Profile              | `/profile`                 | All authenticated         |
| **Owner**         | Owner Dashboard      | `/owner/dashboard`         | Owner                     |
| **Owner**         | Schools Directory    | `/owner/schools`           | Owner                     |
| **Owner**         | Network Analytics    | `/owner/analytics`         | Owner                     |
| **Teacher**       | Teacher Home         | `/teacher/home`            | Teacher                   |
| **Teacher**       | My Classes           | `/teacher/classes`         | Teacher                   |
| **Parent**        | Parent Home          | `/parent/home`             | Parent                    |
| **Parent**        | Child Fees           | `/parent/fees`             | Parent                    |
| **Student**       | Student Dashboard    | `/student/dashboard`       | Student                   |
| **Library**       | Library Catalog      | `/library`                 | All authenticated         |
| **Transport**     | Transport Management | `/transport`               | Admin                     |

---

_End of System Documentation_
