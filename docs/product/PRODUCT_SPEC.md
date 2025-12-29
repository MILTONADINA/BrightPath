# Product Specification

## Overview

BrightPath is a comprehensive school management platform designed for African educational institutions.

---

## User Roles

| Role | Description | Primary Actions |
|------|-------------|-----------------|
| Platform Admin | System administrator | All system access |
| Owner | School group owner | Billing, multi-school |
| Admin | School administrator | Full school access |
| Principal | School principal | Academic oversight |
| Finance | Finance officer | Invoices, payments |
| Teacher | Classroom teacher | Grades, attendance |
| HOD | Head of Department | Department oversight |
| Exam Officer | Examination coordinator | Exams, transcripts |
| Librarian | Library manager | Library system |
| Student | Enrolled student | View grades, profile |
| Parent | Parent/guardian | View child info |

---

## Core Modules

### 1. User Management
- User registration and profiles
- Role assignment
- Account status (active/suspended)
- Password reset, 2FA

### 2. Academic Management
- Class and section setup
- Subject catalog
- Student enrollment
- Teacher assignment

### 3. Attendance
- Daily attendance marking
- Absence tracking
- Parent notifications
- Reports

### 4. Grades & Assessments
- Assessment creation
- Grade entry
- Grade books
- Transcripts

### 5. Finance
- Fee structure setup
- Invoice generation
- Payment collection (M-Pesa, Stripe)
- Payment plans
- Receipts

### 6. Communication
- In-app messaging
- SMS notifications
- Email notifications
- Announcements

---

## User Flows

### Teacher Daily Flow
1. Login → Dashboard
2. View class schedule
3. Mark attendance
4. Enter grades
5. Send parent messages

### Parent Flow
1. Login → Dashboard
2. View child's attendance
3. View grades
4. Make fee payment
5. Message teachers

---

## Screen Reference

See `/src/pages/` for full screen list. Key screens:

- `/dashboard` - Role-based dashboard
- `/students` - Student management
- `/attendance` - Attendance marking
- `/grades` - Grade entry/viewing
- `/fees` - Invoice management
- `/messages` - Communication
