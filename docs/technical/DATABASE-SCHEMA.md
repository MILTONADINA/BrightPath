# Database Schema

## Overview

BrightPath uses PostgreSQL (via Supabase) with **146 tables** organized into functional modules.

## Schema Statistics

- **Total Tables:** 146
- **RLS Enabled:** 100% coverage
- **Policies Defined:** 361 policies
- **Migrations:** 40+ migration files
- **Indexes:** 50+ performance indexes

## Core Modules

### Authentication & Users
- `profiles` - User profile information
- `user_roles` - User role assignments
- `invitations` - User invitations
- `sessions` - Active sessions

### Multi-Tenancy
- `tenants` - Tenant/organization records
- `organizations` - Organization hierarchy
- `schools` - School records
- `tenant_subscription` - Subscription management

### Students
- `students` - Student records
- `enrollments` - Student enrollments
- `student_parents` - Parent-student relationships
- `student_guardians` - Guardian information

### Staff
- `staff` - Staff records
- `staff_assignments` - Staff assignments
- `staff_departments` - Department assignments

### Academics
- `courses` - Course catalog
- `classes` - Class records
- `sections` - Class sections
- `grades` - Grade records
- `assessments` - Assessment records
- `attendance` - Attendance records

### Finance
- `fee_profiles` - Fee structure
- `invoices` - Invoice records
- `payments` - Payment records
- `payment_methods` - Payment method configurations

### Communication
- `messages` - Message records
- `announcements` - Announcement records
- `notifications` - Notification records

### System
- `audit_logs` - Audit trail
- `feature_flags` - Feature flags
- `plan_catalog` - Subscription plans
- `plan_features` - Plan features

## Key Design Patterns

### Tenant Isolation
Every table includes `tenant_id` for multi-tenant isolation:
```sql
CREATE TABLE students (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  name TEXT NOT NULL,
  -- ... other columns
);
```

### Row-Level Security
All tables have RLS policies:
```sql
CREATE POLICY "Tenant isolation"
ON students FOR ALL
USING (tenant_id = auth.jwt() -> 'tenant_id');
```

### Audit Trail
Key tables include audit fields:
- `created_at` - Creation timestamp
- `updated_at` - Last update timestamp
- `created_by` - Creator user ID
- `updated_by` - Last updater user ID

## Indexes

Common indexes for performance:
- `tenant_id` - Tenant filtering
- `(tenant_id, status)` - Composite indexes
- `(tenant_id, school_id)` - Multi-level filtering
- `created_at` - Time-based queries

For migration management, see [LOCAL-SETUP.md](LOCAL-SETUP.md).

