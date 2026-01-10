# Domain Model Map

> Core domain modules and their responsibilities in BrightPath backend

---

## Core Infrastructure

### Auth (`src/auth/`)
- **Responsibility:** Authentication and authorization
- **Entities:** `user_roles`, `profiles`
- **Guards:** `SupabaseGuard`, `RolesGuard`
- **Tenant Scope:** Cross-cutting (enforces tenant isolation)

### Users (`src/users/`)
- **Responsibility:** User profile management
- **Entities:** `public_users`, `profiles`
- **Tenant Scope:** Yes

### Prisma (`src/prisma/`)
- **Responsibility:** Database access layer
- **Pattern:** Single PrismaService for all modules

---

## Academic Domain

### Students (`src/students/`)
- **Responsibility:** Student lifecycle (enroll, update, graduate)
- **Entities:** `students`, `student_enrollments`, `student_guardians`, `student_medical_records`
- **Key Operations:** create, findAll (paginated), findOne, update, updateStatus, remove (soft delete)
- **Tenant Scope:** Yes

### Classes (`src/classes/`)
- **Responsibility:** Class sections and subjects
- **Entities:** `classes`, `class_sections`, `class_subjects`
- **Tenant Scope:** Yes

### Grades (`src/grades/`)
- **Responsibility:** Student grade management
- **Entities:** `grades`, `grade_configs`
- **Tenant Scope:** Yes

### Attendance (`src/attendance/`)
- **Responsibility:** Daily attendance tracking
- **Entities:** `attendance_records`
- **Tenant Scope:** Yes

### Exams (`src/exams/`)
- **Responsibility:** Exam scheduling and results
- **Entities:** `exams`, `exam_results`
- **Tenant Scope:** Yes

---

## Institution-Level Modules

### Pre-Primary (`src/institution/services/pre-primary.service.ts`)
- **Responsibility:** ECDE-specific features (milestones, feeding, naps, toilet training)
- **Tenant Scope:** Yes

### Primary (`src/institution/services/primary.service.ts`)
- **Responsibility:** KCPE prep, reading levels
- **Tenant Scope:** Yes

### JSS (`src/institution/services/jss.service.ts`)
- **Responsibility:** Clubs, practical assessments, career exploration
- **Tenant Scope:** Yes

### Secondary (`src/institution/services/secondary.service.ts`)
- **Responsibility:** Forms, streams, university applications, KCSE
- **Tenant Scope:** Yes

### TVET (`src/tvet/`)
- **Responsibility:** Competency units, assessments, attachments
- **Tenant Scope:** Yes

### University (`src/university/`)
- **Responsibility:** Course registration, GPA, transcripts
- **Tenant Scope:** Yes

---

## Operations Domain

### Finance (`src/finance/`, `src/financial/`)
- **Responsibility:** Fees, invoices, payments, reconciliation
- **Entities:** `invoices`, `payments`, `fee_structures`
- **Tenant Scope:** Yes

### Communication (`src/communication/`)
- **Responsibility:** Email, SMS, announcements
- **Sub-modules:** `email`, `sms`, `whatsapp`
- **Tenant Scope:** Yes

### Transport (`src/transport/`)
- **Responsibility:** Routes, vehicles, trips
- **Entities:** `transport_routes`, `transport_vehicles`
- **Tenant Scope:** Yes

### Library (`src/library/`)
- **Responsibility:** Books, loans, fines
- **Entities:** `library_books`, `book_loans`
- **Tenant Scope:** Yes

---

## Platform Domain

### Organization (`src/organization/`)
- **Responsibility:** School groups/networks
- **Entities:** `organizations`, `org_members`
- **Tenant Scope:** Multi-org capable

### Platform (`src/platform/`)
- **Responsibility:** Platform-wide admin features
- **Entities:** `tenants`, `feature_flags`
- **Tenant Scope:** Platform-level (cross-tenant)

### Onboarding (`src/onboarding/`)
- **Responsibility:** Tenant and user onboarding wizard
- **Tenant Scope:** Yes

---

## Multi-Tenancy Pattern

All tenant-scoped modules:
1. Services accept `userId` parameter
2. Lookup user's `tenant_id` from `public_users`
3. Add `tenant_id` to all WHERE clauses
4. Never trust client-provided tenant_id without verification
