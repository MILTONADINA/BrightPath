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

### Staff work, time and leave (feature 43, BPA-WORK-AND-LEAVE)

Migrations `20261018050000_bpa_work_and_leave.sql` (expand and backfill) and
`20261018050100_bpa_staff_employment_status_no_default.sql` (contract step for
the probation default), and
`20261018050200_bpa_time_observation_single_correction.sql` (additive partial
unique index `time_observations_one_correction_uq` on `time_observations
(tenant_id, staff_id, corrects_id) WHERE corrects_id IS NOT NULL`, so the
database refuses a second correction of the same observation even from a
writer that bypasses the API row lock). Every table carries `tenant_id` and the leaf
`organization_id` (ADR-006) with composite same-scope foreign keys, has RLS
enabled with a deny-all policy for `anon` and `authenticated` (all access is
through NestJS as `service_role`), and is behind the server-evaluated
`staff.hr.enabled` flag, which is registered OFF. The database-only guarantees
are exercised in-process on PGlite (PostgreSQL compiled to WASM, not a server
instance) by `supabase/migrations/tests/bpa_work_and_leave.test.mjs` (gate [17]);
that is not evidence of behaviour on a hosted PostgreSQL.

Two further additive migrations harden it. `20261018050300_bpa_work_and_leave_integrity.sql`:
`leave_decisions_days_chk` (a grant is positive, a rejection or cancellation
grants nothing), `leave_balance_ledger_one_entry_per_version_uq` (one entry of
each type per request version) and the payroll source-once indexes.
`20261018050400_bpa_work_and_leave_walls.sql` (round 44): a payroll adjustment
must name an input of the same tenant, leaf, cohort, employee and source kind
(`payroll_time_inputs_adjusts_scope_fk`) and a source version enters payroll
once whether as a base input or an adjustment (the 050300 partial indexes are
replaced by unconditional ones); the current-leaf guard now also covers
`staff_leave_requests`, `leave_evidence` and ledger entries not tied to a
request version; a ledger DEBIT/REFUND carries its request version's leave
type; APPROVED decisions grant the requested days and PARTIAL strictly fewer;
and a payroll cohort changes only by freezing once. Not done and left open: the
`NOT VALID` `staff_leave_requests_status_chk` and `staff_leave_requests_scope_fk`
are not validated, because legacy rows outside the contract exist and
validating them needs an owner-approved data audit; `staff_leave_requests` has
no head-advance guard; `performance_responses.assessment_version` has no foreign
key.

| Table | Purpose | Key constraints |
|-------|---------|-----------------|
| `employment_term_versions` | Effective-dated terms: schedule, location, compensation and benefits *references* (no amounts), reason, prior and corrected version, notice | EXCLUDE: no overlapping effective ranges per (leaf, staff) among live versions; unique per (tenant, leaf, staff, version), so a transfer starts version 1 at the new leaf, and the new school cannot read the old school's history (consistent with ADR-006 AC-008, which has no staff-transfer clause; cross-leaf visibility of a transferred employee's terms, schedules, ledger or intents is an owner decision that is NOT granted; making it visible needs a separate ADR, and until then an intent replay that resolves to another leaf is answered with the same 404 as a missing record); append-only (only the end date may close, once; only `superseded_by_id` may be set, once); `wl_is_reference` on every `*_ref` |
| `employment_notice_acknowledgements` | The employee notice or acceptance bound to one exact version | unique per (version, kind); append-only |
| `work_schedule_versions` | Planned work only; no column references an observation, timesheet, leave decision or payroll input | EXCLUDE on published ranges; a published row must carry its notice and the publish intent and digest; append-only except closing the end date |
| `capture_capabilities` | Per leaf and channel (MANUAL, QR, CARD, LOCATION, BIOMETRIC), default OFF | CHECK: LOCATION and BIOMETRIC can be enabled only with both approval ids |
| `time_observations` | Observed capture events with source, uncertainty, state (ACCEPTED, DISPUTED, GAP) and correction link; there is no "absent" state | closed source enum; trigger: LOCATION and BIOMETRIC rows need an enabled capability of that channel with both approvals; append-only |
| `timesheets`, `timesheet_versions` | A timesheet and its versions; events and totals propose, a human approves or corrects as a NEW version | approver differs from subject; approval columns match the APPROVED state; append-only |
| `leave_policy_versions` | Employer-supplied leave types and rules (no code defaults) | EXCLUDE on effective ranges per leaf; closable only |
| `leave_request_versions`, `leave_decisions` | A snapshot per request version and one decision per version | one decision per version; decider differs from requester except a cancellation; append-only |
| `leave_balance_ledger` | The balance is the exact SUM of this append-only ledger (`numeric(6,2)`, never floating point) | trigger: a debit that would take the SUM below zero is refused (advisory lock and SUM per tenant, leaf, staff and type, the key Prisma `balance()` uses); unique per (tenant, staff, intent); sign and request-link CHECKs |
| `leave_evidence` | Restricted partition: category plus a typed reference, no URL column | `wl_is_reference`; one row per category per request |
| `manual_emergency_leave_records` | The paper procedure during an outage, minimum identity, reconciled exactly once | reconcile-once trigger; `wl_is_reference` on `paper_ref` |
| `performance_criteria_versions`, `performance_assessments`, `performance_assessment_versions`, `performance_responses` | Published criteria, assessments with the exact criteria and source versions (each marked `verified` or not), the employee response and appeal | no foreign key to pay, promotion, discipline or termination tables; health, protected-trait and opaque-analytic sources refused; assessor differs from subject |
| `payroll_cohorts` | The authoritative, tenant- and leaf-scoped target of a payroll input; payroll (BPA-PAYROLL) creates and freezes it | status OPEN/FROZEN with a `frozen_at` CHECK; no client access |
| `payroll_time_inputs` | Approved, versioned time admitted into a frozen cohort; later corrections are adjustments | foreign key to `payroll_cohorts` on (tenant, leaf, cohort) and a guard that the cohort is FROZEN; trigger: the source must be APPROVED and CURRENT (the head's current timesheet version, or the leave decision the request still stands on: no later decision or cancellation); one input per cohort, staff and kind unless it adjusts another |

Changed legacy tables (expand only; nothing is dropped or rewritten):

- `staff_leave_requests` becomes the request head: it gains `organization_id`
  (backfilled from the staff row), `version`, `requested_days`, `decided_days`,
  `reason_category`, `designated_decider_user_id` and the intent columns. The
  free-text `reason` stays and is returned only to the requester and the
  designated decider; the legacy `supporting_document_url` column is no longer
  written or returned (it stays until the contract step).
- `staff_leave_balances` is legacy: its latest year per staff and type with days
  left becomes a `LEGACY` opening ledger entry, shown as "not confirmed by policy".
- Both legacy tables previously kept tenant-wide permissive policies with no role
  condition (`20260404000002_close_rls_gaps.sql`), so any tenant member could
  read every request reason and approve one through the REST roles. The feature
  migration drops every policy on them and applies the same deny-all policy and
  client privilege revoke as the new tables.
- `staff.employment_status` loses its `DEFAULT 'probation'` (second migration);
  the column stays NOT NULL. The NestJS writers (`staff-core-create.helper.ts`
  and `misc-staff-import-write.service.ts`) write `'active'` explicitly; the
  `bulk-import-execute` edge function no longer inserts into `public.staff`, so
  the migration needs no deploy ordering. Any other writer that omits
  `employment_status` now fails with a NOT NULL violation.

**Typed references.** `wl_is_reference(text)` is the one rule for every typed
reference column (`*_ref`, `evidence_ref`, `paper_ref`, capability ids): no
scheme prefix (`http:`, `data:`, `javascript:`, `mailto:`), no protocol-relative
`//host`, no control characters, no surrounding whitespace. The DTO layer applies
the same rule.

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
