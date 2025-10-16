# SchoolHub User Roles & Permissions Guide

## Role Hierarchy Overview

SchoolHub uses a hierarchical role-based access control (RBAC) system. Higher-level roles have access to all features available to lower-level roles.

### Hierarchy (Highest to Lowest)

1. **Platform Admin (Vendor)** - Level 11
2. **Owner** - Level 10
3. **Admin** - Level 9
4. **Principal** - Level 8
5. **Exam Officer / HOD** - Level 7
6. **Finance Officer** - Level 6
7. **Teacher** - Level 5
8. **Parent** - Level 3
9. **Student** - Level 2

---

## Detailed Role Descriptions

### 1. Platform Admin (Vendor)
**Who:** SchoolHub platform administrators
**Access Level:** System-wide

**Responsibilities:**
- Manage all tenants across the platform
- Approve principal transfer requests between schools
- View and manage all tenant subscriptions
- Configure country presets and system-wide settings
- Handle deployment and platform updates
- Access all tenant data for support purposes

**Key Permissions:**
- `manage_all_tenants`
- `approve_principal_transfers`
- `view_all_tenant_requests`
- Full system administration

---

### 2. Owner (Tenant Owner)
**Who:** Organization or school group owners
**Access Level:** Organization-wide

**Responsibilities:**
- Manage multiple schools within their organization/network
- Configure tenant-level settings and subscriptions
- Request principal transfers across their schools
- Manage organization-level billing and plans
- Oversee all schools in their network

**Key Permissions:**
- `manage_tenants`
- `view_tenant_settings`
- `request_principal_transfer`
- `manage_system_settings`

**Special Note for Standalone Schools:**
When a principal signs up for a standalone school (no organization/group), they automatically receive:
- **Admin role** - Full school management capabilities
- **Principal role** - Academic and operational leadership
- They function as the tenant owner for their single school

---

### 3. Admin (School Administrator)
**Who:** School-level IT administrators or administrative staff
**Access Level:** School-wide

**Responsibilities:**
- Manage users and roles within the school
- Configure school settings and system preferences
- Manage academic years, programs, and class sections
- Handle student and staff enrollment
- Configure communication permissions
- Manage integrations and API access

**Key Permissions:**
- `manage_schools`
- `manage_academic_years`
- `manage_programs`
- `manage_students`
- `manage_staff`
- `manage_system_settings`
- `manage_notification_settings`

---

### 4. Principal
**Who:** School principal or headmaster
**Access Level:** School-wide (academic focus)

**Responsibilities:**
- Oversee academic operations and performance
- Review and release student grades
- View comprehensive analytics and reports
- Approve assessments and academic decisions
- Manage school-wide communications
- Monitor teacher and student performance

**Key Permissions:**
- `view_schools`
- `manage_academic_years`
- `manage_programs`
- `view_students`
- `release_grades`
- `view_analytics`
- `send_communications`

---

### 5. Exam Officer
**Who:** Academic assessment coordinator
**Access Level:** School-wide (assessments focus)

**Responsibilities:**
- Create and manage assessments across all classes
- Verify grade completeness and accuracy
- Ensure assessment coverage for all subjects
- Generate academic reports
- Coordinate exam schedules
- Monitor assessment workflows

**Key Permissions:**
- `manage_assessments`
- `verify_grades_exam`
- `view_grades`
- `view_students`
- `view_academic_setup`
- `view_analytics`

---

### 5. HOD (Head of Department)
**Who:** Department heads for specific subject areas
**Access Level:** Department-wide

**Responsibilities:**
- Manage department staff and resources
- Verify grades for department subjects
- Ensure data quality for department courses
- Monitor department assessment coverage
- Communicate with department teachers
- Review department performance

**Key Permissions:**
- `verify_grades_hod`
- `manage_department_data`
- `view_staff`
- `view_grades`
- `view_academic_setup`
- Department-scoped communication

---

### 6. Finance Officer
**Who:** School finance and accounting staff
**Access Level:** Financial data across school

**Responsibilities:**
- Manage fee profiles and structures
- Create and send invoices to students/parents
- Record and track payments
- Generate financial reports
- Handle payment reconciliation
- Monitor overdue accounts

**Key Permissions:**
- `manage_fee_profiles`
- `create_invoices`
- `record_payments`
- `view_financial_data`
- `view_students` (for billing)

---

### 7. Teacher
**Who:** Classroom instructors
**Access Level:** Assigned classes and courses

**Responsibilities:**
- Mark attendance for assigned classes
- Enter grades for assessments
- Create assessments for their courses
- Upload and manage course materials
- View their class timetables
- Communicate with students and parents of their classes
- Monitor student performance in their subjects

**Key Permissions:**
- `mark_attendance`
- `enter_grades`
- `create_assessments`
- `manage_courses`
- `view_students` (own classes)
- `view_timetable`
- `send_communications` (to own students/parents)
- `view_limited_analytics`

---

### 8. Parent/Guardian
**Who:** Student parents or legal guardians
**Access Level:** Own child's data only

**Responsibilities:**
- View child's academic performance and grades
- View child's attendance records
- Receive communications from school
- View and pay fee invoices
- Update guardian contact information
- Communicate with class teacher and principal

**Key Permissions:**
- `view_own_student_data`
- `view_own_grades`
- `view_own_attendance`
- `view_own_fees`
- `view_communications`
- Limited communication to teachers/principal

---

### 9. Student
**Who:** Enrolled students
**Access Level:** Own data only

**Responsibilities:**
- View personal academic records
- View own grades and progress
- View own attendance
- View class timetable
- Access course materials
- View fee statements
- Receive school communications

**Key Permissions:**
- `view_own_student_data`
- `view_own_grades`
- `view_own_attendance`
- `view_own_fees`
- `view_timetable`
- `view_communications`

---

## Multi-Role Users

Some users may have multiple roles simultaneously:

### Standalone School Principal
- **Roles:** Admin + Principal
- **Reasoning:** Acts as both tenant owner and academic leader
- **Full Access:** Complete school management and academic oversight

### Teacher + HOD
- **Roles:** Teacher + HOD
- **Access:** Regular teaching duties plus department management
- **Additional Permissions:** Department-wide grade verification and staff management

### Admin + Principal
- **Roles:** Admin + Principal
- **Common In:** Small schools or standalone institutions
- **Combined Access:** Technical administration + academic leadership

---

## Special Workflows

### Grade Release Workflow (Multi-Layer Verification)
1. **Teacher** enters grades → Status: Draft
2. **HOD** verifies department grades → Status: HOD Verified
3. **Exam Officer** verifies completeness → Status: Exam Verified
4. **Principal** releases grades to students/parents → Status: Released

### Communication Permissions
- **Principal/Admin:** Can send to anyone, bulk messaging enabled
- **Teachers:** Can only message their own students/parents
- **HOD:** Can message department teachers + own students/parents
- **Parents:** Can message class teacher and principal (no bulk)
- **Students:** No messaging (configurable by school)

---

## Role Assignment Process

### For Standalone Schools:
1. Principal signs up → Automatically assigned Admin + Principal roles
2. School created and linked to their account
3. They can then invite other users with specific roles

### For School Networks:
1. Owner creates organization
2. Owner adds schools to network
3. Owner assigns principals to each school
4. Principals invite other staff members

### For Staff/Teachers:
1. Admin or Principal creates invitation with specified role
2. User receives email with temporary password
3. User sets permanent password on first login
4. User assigned to relevant classes/departments

### For Students/Parents:
1. Admin or Principal imports/creates student records
2. Guardian information added during enrollment
3. System can generate PIN for student self-service access
4. Parents access via guardian credentials linked to student

---

## Security Notes

- All roles are stored in a separate `user_roles` table (not on profile)
- Users can have multiple roles simultaneously
- Role checks use server-side validation (RLS policies)
- Higher-level roles inherit permissions from lower levels
- Feature access controlled by both role AND plan entitlements

---

## Getting Started by Role

### I'm a Principal (Standalone School)
You have full access! Start by:
1. Setting up academic years and terms
2. Creating programs and class sections
3. Inviting teachers and staff
4. Importing student records

### I'm a Teacher
Start by:
1. Viewing your assigned classes
2. Reviewing your course schedule
3. Marking attendance
4. Uploading course materials

### I'm a Parent
You can:
1. View your child's grades
2. Check attendance records
3. Pay fees online
4. Contact your child's teachers

### I'm a Student
You can:
1. View your timetable
2. Check your grades (when released)
3. Access course materials
4. View your attendance

---

*Last Updated: January 2025*
