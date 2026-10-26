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

### Library (BPA-LIBRARY, feature 23)

Copy-level custody, derived availability, licences, reservations, loans, losses,
policy-versioned fines and appeals. The migration chain is:

- `supabase/migrations/20261018030000_bpa_library.sql`: base schema, legacy
  backfill and restricted write grants.
- `supabase/migrations/20261018040000_library_fine_appeal_reversal_ref_check.sql`:
  a reversed decision requires a non-blank correction ledger reference.
- `supabase/migrations/20261018120000_library_fine_decided_freeze.sql`: freezes
  decided appeals and the fine's amount, currency, policy version and ledger reference.
- `supabase/migrations/20261019120000_library_integrity_hardening.sql`: also
  freezes the assessor, adds the scoped loan/quarantine foreign keys and records
  the base migration's rollback restoration steps.
- `supabase/migrations/20261019130000_library_intent_school_scope.sql`: scopes
  intent keys and effect-table uniqueness to `(tenant_id, organization_id, intent_id)`.
- `supabase/migrations/20261019140000_library_legacy_fine_loan_link.sql`: repairs
  legacy obligations to name their new loan when one exists.
- `supabase/migrations/20261019150000_library_legacy_select_closed.sql`: drops the
  tenant-only SELECT policies on the four legacy library tables and revokes
  `anon` / `authenticated` access, so browser roles cannot read them.

These files are queued, not deployment evidence. Library access uses
`requireAppliedSchema` to report a missing base schema as a 503 naming the base
migration; the intent-key probe separately detects the missing school-scope
migration on an unexplained unique violation. The legacy `library_books`,
`library_borrowings` and `library_fines` data remain for the dual-read period;
the base migration removes their tenant-only write policies, the select-closed
migration removes the tenant-only reads, and `library_reservations` is extended in place.

**Scope and access (every table below).** Each row carries `tenant_id` and the
ADR-006 leaf `organization_id`, both `NOT NULL` (the one exception is the legacy
hold row in `library_reservations`, see below), with composite same-scope foreign
keys `(tenant_id, organization_id) -> organizations` and, where a child names a
parent, `(tenant_id, organization_id, parent_id) -> parent`. A NULL school is never
a wildcard. RLS is enabled and the browser roles (`anon`, `authenticated`) have no
ACL at all; the backend `service_role` is granted exactly the verbs each table
needs (`SELECT, INSERT, UPDATE` on mutable tables, `SELECT, INSERT` on append-only
ones, no `DELETE` or `TRUNCATE` anywhere) and is REVOKEd first so a platform default
ACL cannot widen the grant. Prisma runs as `service_role` and bypasses RLS, so the
backend adds its own tenant and school predicate to every query.

| Table | Purpose | Key constraints |
|-------|---------|-----------------|
| `library_titles` | Bibliographic record only (no stock, availability or rights column) | `version >= 1`; unique `(tenant_id, legacy_book_id)` where set; keyset index `(tenant_id, organization_id, created_at DESC, id)` |
| `library_copies` | One individually identified physical copy; `custody_state` + `version` are the compare-and-set pair | unique `(tenant_id, organization_id, copy_identifier)` (upper-case `A-Z0-9._/-`); state in `AVAILABLE, RESERVED, ON_LOAN, LOST, RETIRED`; `retired_at` set iff `RETIRED` |
| `library_licences` | A digital entitlement (never implied by a title or a copy) | `concurrency_limit` 1..100000; `expires_at` timestamptz; non-blank `entitlement_ref` |
| `library_custody_transitions` | Append-only custody history; a losing claim is kept as `CONFLICTED` with its reason | unique `(tenant_id, organization_id, intent_id)`; unique `(tenant_id, target_kind, target_id, resulting_version)` where `COMMITTED`; event in `REGISTER, RESERVE, RELEASE, LOAN, RETURN, LOSS, CORRECTION, RETIRE`; UPDATE rejected by trigger |
| `library_reservations` | Extended in place: a claim row (`target_kind` set) reuses `status`, `expiry_date`, `student_id`/`staff_id` and adds `organization_id`, `target_kind`, `target_id`, `intent_id` | `organization_id` is NULLABLE only because legacy hold rows predate it; a claim row must name its school (shape check); unique active claim per copy; unique `(tenant_id, organization_id, intent_id)` |
| `library_loans` | A committed borrower/copy custody | partial unique `(tenant_id, organization_id, copy_id)` where `returned_at IS NULL` (at most one open loan per copy); unique `(tenant_id, organization_id, intent_id)` and `(tenant_id, organization_id, return_intent_id)` |
| `library_losses`, `library_loss_versions` | A loss is a versioned custody fact; a correction appends a version that keeps the prior custody evidence | `reviewed_by <> recorded_by`; version chain `supersedes_version = version - 1`; `library_loss_versions` UPDATE rejected by trigger |
| `library_fine_policy_versions` | School-signed (LB-07), immutable policy versions; BrightPath ships no default | unique `(tenant_id, organization_id, policy_version)`; UPDATE rejected by trigger |
| `library_fine_obligations` | One exact-money obligation: `amount_minor` (integer minor units) + `currency` + `policy_version` + `ledger_ref` | `amount_minor` 1..2000000000; state in `ASSESSED, DISPUTED, REVERSED`; unique `(tenant_id, organization_id, intent_id)`; `amount_minor`, `currency`, `policy_version`, `ledger_ref` and `assessed_by` are frozen by trigger; `(tenant_id, organization_id, loan_id)` references `library_loans` |
| `library_fine_appeals` | A dispute and its reasoned decision; the disputed value is preserved verbatim | one `OPEN` appeal per fine; a trigger rejects a decider who is the assessor; a `DECIDED` appeal is immutable; a reversed decision requires a non-blank correction ledger reference |
| `library_intents` | The durable intent ledger: a retry reproduces the first effect, the same intent for a different request is a conflict | primary key `(tenant_id, organization_id, intent_id)`; `digest` is a SHA-256 hex |
| `library_backfill_quarantine` | A legacy row whose school or currency could not be resolved, recorded for review and never defaulted (`organization_id` NULL only here, meaning "unresolved") | unique `(source_table, source_id)`; `(tenant_id, organization_id)` references `organizations` |

**Backfill (rollout step 2).** One title per legacy book (keeping the book id as
`legacy_book_id`), one generated copy per counted copy (flagged `generated`, identifier
`LEGACY-<book8>-<n>`), open borrowings as open loans on those copies, and pending
legacy fines as obligations in the tenant currency using the exponent-aware ISO 4217
table (KES 12.50 -> 1250, UGX 5000 -> 5000). A pending fine whose tenant currency is
not a three-letter code is quarantined.

**Fine source identity.** For a `LOAN` obligation with `loan_id IS NOT NULL`,
`source_id = loan_id = library_loans.id`; this includes repaired legacy fines
whose open borrowing became a loan. A legacy `LOAN` obligation with
`loan_id IS NULL` and `legacy_fine_id IS NOT NULL` belongs to an already-returned
borrowing: no new loan exists, so `source_id` remains the legacy
`library_borrowings.id`, never a new loan id. A `LOSS` obligation instead names
`library_losses.id` in `source_id`.

**Legacy fine disposition.** A backfilled legacy fine is an `ASSESSED` obligation
under the marker policy `legacy_policy`, which has no `library_fine_policy_versions`
row. That is deliberate: an appeal takes its window and late-appeal rule from the
policy row, and BrightPath invents no policy value (LB-07), so a legacy fine cannot
be appealed (`422 LIBRARY.FINE.NO_APPROVED_POLICY_VERSION`) until the school signs a
policy version. The legacy pay and waive routes are removed (FR-021): payment is
recorded only in the finance ledger (features 18/19) and a waiver is an appeal
decision by `library.fine.decide-appeal`. The legacy fines remain readable through
`GET /library/fines` and the obligation list.

**Derived availability.** Availability is counted from `library_copies.custody_state`
(a RESERVED copy whose only active reservation has lapsed counts as available until
the sweep records its release); no counter exists. The legacy `available_copies` is
written only by the legacy borrow/return routes, which are refused for a tenant that
has switched on the `library.custody` flag; the custody loan/return routes
(`POST /library/loans`, `POST /library/loans/:id/return`) are refused until it is
switched on, so exactly one circulation system is writable per tenant.

**Cutover step (required before the flag flips).** The first backfill copied the legacy
borrowings once, so anything lent or returned through the legacy routes afterwards has
no matching `library_loans` row. Immediately before switching `library.custody` on for
a tenant, run `SELECT * FROM public.library_cutover_delta_backfill('<tenant uuid>')`
as `service_role` (migration `20261023120000_library_review_r38_hardening.sql`, which
replaces the r37 function). It is idempotent and returns five counters:
`loans_closed` (loans whose legacy borrowing was returned; the system actor is
recorded as returner and a `RETURN` transition is written), `loans_opened` (open
legacy borrowings that had no loan; a free generated copy is marked `ON_LOAN` and a
`LOAN` transition is written), `copies_created` (the title and generated copies of a
book added or enlarged through the legacy routes after the first backfill, at most
10,000 per title per run; each gets a `REGISTER` transition), `unresolved` (the LIVE
number of open legacy borrowings that still have no loan, for example an unsupported
`borrower_type`) and `fines_diverged` (legacy fines paid or waived after the backfill
whose obligation is still `ASSESSED`; the obligation is never changed here, because
payment is recorded only in the finance ledger and a waiver is an appeal decision, so
the school must decide). Borrowings quarantined earlier as `no_available_copy` are
placed once a copy exists and their quarantine row is removed. Re-run until
`loans_closed`, `loans_opened` and `copies_created` are `0`, review every row of
`library_backfill_quarantine`, resolve `unresolved` and `fines_diverged`, then flip
the flag.

**Loss correction and custody.** A loss review changes custody only through the same
compare-and-set every transition uses. A `LOST` report corrected to `DAMAGED` with no
open loan appends a `CORRECTION` transition `LOST -> AVAILABLE` (a mistaken report on a
shelf copy is not a dead end); with an open loan nothing moves there and the
borrower's return releases the copy (`RETURN` permits `LOST -> AVAILABLE`). A
`DAMAGED` report corrected to `LOST` marks the copy lost by the `LOSS` transition, and
refuses for a copy that is reserved, retired or already moved. A review never creates a
fine or an obligation. A copy that is genuinely gone leaves the shelf by `RETIRE`.

**Hold length (activation blocker, LB-07).** The end of a hold is stated by the caller
and bounded by provisional safety ceilings in `LIBRARY_HOLD_CEILING_DAYS` (14 days for
a borrower reserving for themselves, 366 for a desk role; beyond them the answer is
`422 LIBRARY.RESERVATION.EXPIRY_TOO_FAR`). The ceilings are a floor against hoarding,
not policy: the school's maximum hold length and any per-borrower limit on concurrent
holds are policy values the school signs (LB-07), and BrightPath invents neither. There
is no per-borrower limit yet, so no release profile may enable self-service
reservations until a signed value replaces the ceilings and a limit exists.

**Rollback.** The base file's commented rollback block removes its added schema;
it is not a complete rollback of this feature. Each follow-up file records its
own reversal. The integrity-hardening file additionally documents restoration of
the legacy write policies removed by the base file and cleanup of the follow-up
triggers/functions. Restoring tenant-only intent keys is valid only while no two
schools in a tenant share an intent id. The legacy fine-link repair has a separate
data reversal. Review the entire chain and its data prerequisites before any
rollback; the base block alone does not undo all six migrations.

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
