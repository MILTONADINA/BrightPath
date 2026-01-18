# Database Object Inventory

## Overview

| Category | Count |
|----------|-------|
| **Tables** | 340 |
| **RLS Enabled** | 2 (current) |
| **Functions** | 2 (current) |
| **Triggers** | 2 (current) |
| **Indexes** | 345+ FK indexes |

---

## Tables (340 total)

Source: `supabase/migrations/20260117000000_baseline.sql`

### Core Tables (Priority 1 - Need RLS)

| Table | Purpose |
|-------|---------|
| `profiles` | User profiles |
| `students` | Student records |
| `staff` | Staff records |
| `tenants` | Multi-tenant root |
| `organizations` | Schools/institutions |
| `user_roles` | User role assignments |
| `invoices` | Billing invoices |
| `payments` | Payment records |
| `grades` | Academic grades |
| `attendance` | Attendance records |
| `classes` | Class definitions |
| `courses` | Course catalog |
| `assessments` | Assessment records |

### Supporting Tables (Priority 2)

| Table | Purpose |
|-------|---------|
| `academic_years` | Academic periods |
| `terms` | Academic terms |
| `subjects` | Subject catalog |
| `fee_structures` | Fee definitions |
| `messages` | Messaging |
| `notifications` | User notifications |
| `audit_logs` | Audit trail |

---

## RLS Policies (Current)

Source: `supabase/migrations/20260117000004_consolidated_policies.sql`, `20260117000006_optimized_policies.sql`

| Table | Policies |
|-------|----------|
| `contract_overrides` | 4 policies (CRUD split) |
| `policy_templates` | 4 policies (CRUD split) |

---

## Functions

Source: `20260117000004_consolidated_policies.sql`

| Function | Purpose |
|----------|---------|
| `update_contract_overrides_updated_at()` | Auto-update timestamp |
| `update_policy_templates_updated_at()` | Auto-update timestamp |

---

## Triggers

| Trigger | Table | Function |
|---------|-------|----------|
| `trigger_update_contract_overrides_updated_at` | `contract_overrides` | `update_contract_overrides_updated_at` |
| `trigger_update_policy_templates_updated_at` | `policy_templates` | `update_policy_templates_updated_at` |

---

## Indexes

Source: `20260117000007_add_fk_indexes.sql`

- 345 FK indexes created for performance optimization
- All indexed on foreign key columns
