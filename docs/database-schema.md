# BrightPath Database Schema Documentation

## Overview

BrightPath uses a PostgreSQL database with comprehensive Row-Level Security (RLS) policies for multi-tenancy. The schema is designed to support multiple education levels (primary, secondary, tertiary, TVET) across African educational contexts.

---

## Schema Diagram

```mermaid
erDiagram
    TENANTS ||--o{ ORGANIZATIONS : contains
    ORGANIZATIONS ||--o{ USERS : has
    ORGANIZATIONS ||--o{ STUDENTS : has
    ORGANIZATIONS ||--o{ STAFF : has
    ORGANIZATIONS ||--o{ CLASSES : has
    ORGANIZATIONS ||--o{ SUBJECTS : has
    
    USERS ||--o{ USER_ROLES : has
    ROLES ||--o{ USER_ROLES : assigned
    ROLES ||--o{ ROLE_PERMISSIONS : has
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : granted
    
    STUDENTS ||--o{ ENROLLMENTS : has
    CLASSES ||--o{ ENROLLMENTS : contains
    STUDENTS ||--o{ GRADES : receives
    SUBJECTS ||--o{ GRADES : for
    
    STUDENTS ||--o{ INVOICES : billed
    INVOICES ||--o{ PAYMENTS : paid_by
    
    STUDENTS ||--o{ ATTENDANCE_ENTRIES : marked
    CLASSES ||--o{ ATTENDANCE_RECORDS : has
    
    TENANTS {
        uuid id PK
        string name
        string type "standalone|network"
        jsonb settings
        timestamp created_at
    }
    
    ORGANIZATIONS {
        uuid id PK
        uuid tenant_id FK
        string name
        string slug
        string type "primary|secondary|tertiary|tvet"
    }
    
    USERS {
        uuid id PK
        string email
        string full_name
        timestamp email_verified_at
    }
    
    STUDENTS {
        uuid id PK
        uuid organization_id FK
        string admission_number
        string full_name
        date date_of_birth
        string gender
        string current_class
    }
    
    STAFF {
        uuid id PK
        uuid organization_id FK
        string employee_number
        string full_name
        string position
    }
    
    CLASSES {
        uuid id PK
        uuid organization_id FK
        string name
        string section
        integer capacity
    }
    
    SUBJECTS {
        uuid id PK
        uuid organization_id FK
        string name
        string code
    }
    
    ROLES {
        uuid id PK
        string name
        integer level
    }
    
    PERMISSIONS {
        uuid id PK
        string name
        string resource
        string action
    }
```

---

## Core Tables

### Authentication & Authorization

#### users
Primary user authentication table.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PK | User identifier |
| email | TEXT | UNIQUE, NOT NULL | Email address |
| full_name | TEXT | NOT NULL | Display name |
| email_verified_at | TIMESTAMPTZ | | Email verification timestamp |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Created timestamp |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() | Last updated |

**Indexes:**
- `idx_users_email` on (email)
- `idx_users_organization` on (organization_id)

**RLS:** Users can read own profile only

---

#### roles
Pre-defined system roles with hierarchy.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PK | Role identifier |
| name | TEXT | UNIQUE | Role name (e.g., 'teacher') |
| display_name | TEXT | | Human-readable name |
| level | INTEGER | | Hierarchy level (0-100) |

**Hierarchy Levels:**
- 0: platform_admin
- 10: school_owner
- 20: principal
- 30: admin, bursar
- 40: teacher, class_teacher
- 80: parent
- 100: student

---

#### permissions
Granular permissions following resource.action pattern.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PK | Permission identifier |
| name | TEXT | UNIQUE | Permission name |
| resource | TEXT | | Resource type (e.g., 'students') |
| action | TEXT | | Action (view, create, update, delete, manage) |

**Examples:**
- students.view
- grades.create
- fees.manage
- users.delete

---

### Multi-Tenancy

#### tenants
Top-level tenant isolation.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PK | Tenant identifier |
| name | TEXT | NOT NULL | Tenant name |
| type | TEXT | | 'standalone' or 'network' |
| settings | JSONB | | Tenant-specific settings |
| currency | TEXT | DEFAULT 'KES' | Default currency |
| timezone | TEXT | | Tenant timezone |

**Usage:**
- **Standalone:** Single school (1 tenant = 1 organization)
- **Network:** School group (1 tenant = multiple organizations)

---

#### organizations
Schools within tenants.

| Column | Type | Constraints | Description  |
|--------|------|-------------|-------------|
| id | UUID | PK | Organization identifier |
| tenant_id | UUID | FK → tenants | Parent tenant |
| name | TEXT | NOT NULL | School name |
| slug | TEXT | UNIQUE | URL-friendly identifier |
| type | TEXT | | 'primary', 'secondary', 'tertiary', 'tvet' |
| established_year | INTEGER | | Year established |

**Check Constraints:**
- `established_year >= 1800 AND <= CURRENT YEAR`

---

### Academic Management

#### students
Student records with multi-level support.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PK | Student identifier |
| organization_id | UUID | FK → organizations | School |
| admission_number | TEXT | UNIQUE per org | Student ID |
| full_name | TEXT | NOT NULL | Full name |
| date_of_birth | DATE | | Birth date |
| gender | TEXT | | 'male', 'female', 'other' |
| current_class | TEXT | | Current class/grade |
| deleted_at | TIMESTAMPTZ | | Soft delete timestamp |

**Indexes:**
- `idx_students_org` on (organization_id)
- `idx_students_admission` on (organization_id, admission_number)

**RLS:** Tenant isolation enforced

---

#### grades
Academic performance tracking.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PK | Grade identifier |
| student_id | UUID | FK → students | Student |
| subject_id | UUID | FK → subjects | Subject |
| assessment_id | UUID | FK → assessments | Assessment |
| score | NUMERIC(5,2) | | Raw score |
| letter_grade | TEXT | | A, B, C, etc. |
| points | NUMERIC(3,1) | | GPA points |

**Check Constraints:**
- `score >= 0 AND score <= 100`

---

## Security Architecture

### Row-Level Security (RLS)

All tables implement RLS policies for tenant isolation:

```sql
-- Example policy pattern
CREATE POLICY "tenant_isolation_select"
ON students FOR SELECT
TO authenticated
USING (
  organization_id IN (
    SELECT organization_id 
    FROM user_organizations 
    WHERE user_id = auth.uid()
  )
);
```

### Audit Logging

#### audit_logs
Comprehensive audit trail for compliance.

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Audit log identifier |
| action | TEXT | Action performed |
| resource_type | TEXT | Table/entity affected |
| resource_id | UUID | Record identifier |
| user_id | UUID | User who performed action |
| changes | JSONB | Before/after values |
| ip_address | TEXT | Source IP |
| created_at | TIMESTAMPTZ | When |

---

## Performance Optimization

### Indexes Strategy

1. **Foreign Keys:** All FK columns indexed
2. **Tenant Isolation:** (organization_id) for filtering
3. **Composite:** (organization_id, admission_number) for uniqueness
4. **Temporal:** (created_at) for time-based queries
5. **Text Search:** GIN indexes on JSONB columns

### Query Patterns

```sql
-- Optimized student lookup
SELECT * FROM students
WHERE organization_id = $1
  AND admission_number = $2;
-- Uses: idx_students_admission

-- Grade retrieval
SELECT * FROM grades
WHERE student_id = $1
  AND term_id = $2;
-- Uses: idx_grades_student_term
```

---

## Compliance Features

### GDPR/African Data Protection

1. **Soft Deletes:** `deleted_at` columns
2. **PII Encryption:** Sensitive fields encrypted
3. **Consent Tracking:** `data_processing_consents` table
4. **Data Export:** Automated export functionality
5. **Right to Erasure:** Hard delete workflows

---

## Migration Strategy

Migrations are sequential and idempotent:

```bash
supabase/migrations/
├── 20250101000001_initial_schema.sql
├── 20250101000002_student_management.sql
├── 20250101000013_rls_policies.sql
└── ...
```

**Best Practices:**
- One logical change per migration
- Include rollback SQL in comments
- Test in staging before production
- Never modify existing migrations

---

## Maintenance

### Regular Tasks

1. **Vacuum:** Weekly VACUUM ANALYZE
2. **Reindex:** Monthly for heavily updated tables
3. **Statistics:** Update statistics after bulk imports
4. **Backups:** Daily automated backups
5. **Monitoring:** Query performance tracking

---

## References

- [Supabase RLS Documentation](https://supabase.com/docs/guides/auth/row-level-security)
- [PostgreSQL Constraints](https://www.postgresql.org/docs/current/ddl-constraints.html)
- [Database Normalization](https://en.wikipedia.org/wiki/Database_normalization)

---

**Last Updated:** January 19, 2025  
**Schema Version:** 2.0

## LMS assignment model (feature 65)

Migration `20261110124338_lms_assignment_model.sql`. `lms_assignments` gains `organization_id`
(leaf school), `anchor_kind` (`legacy` | `course_offering` | `class_subject`) with an
exactly-one-anchor CHECK and a same-school trigger, `creator_assignment_version`,
`assignment_version`, `policy_version`, `lifecycle_state` and `submission_format`. Legacy rows
keep `anchor_kind = 'legacy'` until repaired; `is_published`, `allow_late_submission` and
`late_penalty_percent` are no longer read or written on the enabled path.

New tables (all `tenant_id`, RLS on with a deny-direct policy, school copied from the assignment
by trigger, append-only except the attempt state projection):
`lms_assignment_policy_versions`, `lms_assignment_transitions`, `lms_assignment_attempts`,
`lms_attempt_versions` (exactly-one-payload CHECK), `lms_submission_receipts`,
`lms_lateness_facts` (no penalty column) and `lms_lateness_consequences`.


## Closed catalogue class CONTROL_PLANE: `lms_measurement_evidence` (feature 69)

Migration `20261110124430_69_lms_offline_experience.sql`. `lms_measurement_evidence` has no
`tenant_id` or `organization_id`: it is the closed catalogue class `CONTROL_PLANE`
(STRUCT-CLOSED-CLASS, decided 2026-10-09). Owner: release tooling. Scope is server-derived from
`profile_id` (the release profile); no tenant route writes it; RLS is on and deny-by-default for
tenant roles; rows are append-only and never contain learner or principal data.

The LMS migration admission gate (`backend/src/lms/lms-migration-admission.helper.ts`, FR-004)
exempts this table from the scope columns only while (a) its name is in the gate's closed
CONTROL_PLANE list, (b) the creating migration's header declares
`lms_measurement_evidence … closed catalogue class CONTROL_PLANE`, and (c) it carries no learner or
principal column (`learner_*`, `student_*`, `principal_*`, `user_*`, `guardian_*`, `parent_*`,
`enrolment_*`, `member_*`). RLS, a policy and provenance (a row version plus an operation column)
are still required; the table currently lacks provenance, so the gate still refuses it.


## Closed catalogue class PLATFORM_CATALOGUE: schema variant lifecycle (feature 24)

Migration `20261223224700_24_schema_variant_lifecycle.sql`. `institution_schema_variant_drafts` and
`institution_schema_variant_publications` have no `tenant_id` or `organization_id`: they are the
closed catalogue class `PLATFORM_CATALOGUE` (STRUCT-CLOSED-CLASS). Owner: platform operations
(feature 24). They hold the unpublished proposals and the publication record of the global schema
variant catalogue. Scope is server-derived: actor ids come from the authenticated operator and no
caller-supplied tenant or school decides a row; no tenant route writes them. RLS is on and
deny-by-default for `anon` and `authenticated`, both revoked; rows are append-only (triggers).
Independent review: `docs/evidence/review-wave-a2-closed-classes-1739dcc14c.md`. Review again when a
real control-plane authority is bound.


## Closed catalogue class CONTROL_PLANE: `locale_policy_control_intents` (feature 24)

Migration `20261223224700_24_schema_variant_lifecycle.sql`. `locale_policy_control_intents` has no
`tenant_id` or `organization_id`: it is the closed catalogue class `CONTROL_PLANE`
(STRUCT-CLOSED-CLASS). Owner: platform operations (feature 24). It is the operator idempotency record
of platform-wide schema-variant writes only: a CHECK refuses every other operation, and writes that
are about one tenant use `locale_policy_jurisdiction_intents`, which carries `tenant_id`. Actor ids
come from the authenticated operator; no tenant route reads or writes it. RLS is on and
deny-by-default for `anon` and `authenticated`, both revoked; rows are append-only (triggers).
Independent review: `docs/evidence/review-wave-a2-closed-classes-1739dcc14c.md` (second look on
commit 358f7d1766). Review again when a real control-plane authority is bound.
