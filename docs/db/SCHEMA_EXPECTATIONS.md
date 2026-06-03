# Schema Expectations

## Backend Model Expectations

This document describes what the NestJS backend (`backend/`) expects from the database schema.

### Prisma Schema

**Location:** `backend/prisma/schema.prisma`
**Size:** 738KB (auto-generated from DB)
**Generation:** `npx prisma db pull`

### Key Tables Expected by Backend

| Table | Controller | Required Columns |
|-------|------------|------------------|
| `profiles` | UsersController | `id`, `tenant_id`, `email`, `full_name` |
| `students` | StudentsController | `id`, `tenant_id`, `profile_id`, `admission_number` |
| `staff` | StaffController | `id`, `tenant_id`, `profile_id`, `employee_number` |
| `invoices` | FinanceController | `id`, `tenant_id`, `student_id`, `total_amount`, `status` |
| `payments` | FinanceController | `id`, `tenant_id`, `invoice_id`, `amount`, `status` |
| `grades` | GradesController | `id`, `tenant_id`, `student_id`, `assessment_id`, `score` |
| `user_roles` | RolesController | `id`, `user_id`, `tenant_id`, `role` |
| `subjects` | SubjectsController | `id`, `tenant_id`, `name`, `code` |

### Required RLS Functions

| Function | Purpose | Used By |
|----------|---------|---------|
| `get_user_tenant_id()` | Get current user's tenant | RLS policies |
| `is_platform_admin()` | Check platform admin status | RLS policies |
| `is_org_admin()` | Check org admin status | RLS policies |

### Multi-Tenant Access Pattern

All tenant-scoped tables must:
1. Have RLS enabled
2. Have a `tenant_id` column
3. Have SELECT policy checking `tenant_id = get_user_tenant_id()`
4. Have MODIFY policies with appropriate role checks

### Verification Commands

```bash
# Verify types generation
npm run db:types

# Verify backend build
cd backend && npm run build

# Verify Prisma schema sync
cd backend && npx prisma db pull --print
```
