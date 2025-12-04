# Multi-Tenancy Architecture

## Overview

BrightPath implements **Row-Level Security (RLS) based multi-tenancy** using a **Shared Schema Model**. All tenants share the same database schema, with data isolation enforced at the database level.

## Architecture Pattern

### Shared Schema Model

- **Single Database** - All tenants use the same PostgreSQL database
- **Shared Tables** - All tenants share the same table structures
- **Tenant ID Column** - Every table includes `tenant_id` for isolation
- **RLS Policies** - Database-level policies enforce tenant isolation

### Data Isolation

```typescript
// Every query automatically filtered by tenant
const { data } = await supabase
  .from('students')
  .select('*');
// RLS automatically adds: WHERE tenant_id = current_user_tenant
```

## Implementation

### Tenant Resolution

The system determines the current tenant from:
1. User's profile (`profiles.tenant_id`)
2. JWT token claims (`auth.jwt() -> 'tenant_id'`)
3. Organization hierarchy (for multi-school tenants)

### Row-Level Security (RLS)

Every table has RLS policies that:
- Filter queries by `tenant_id`
- Prevent cross-tenant data access
- Enforce tenant isolation at database level

Example policy:
```sql
CREATE POLICY "Tenant isolation for students"
ON students FOR ALL
USING (
  tenant_id = auth.jwt() -> 'tenant_id'
);
```

### Tenant Hierarchy

```
Organization (tenant)
  └── School 1
  └── School 2
  └── School 3
```

- **Tenant** - Top-level organization
- **School** - Individual schools within tenant
- **Users** - Belong to tenant and optionally to specific school

## Future Scalability

The system is architected to support:
- **Per-Schema Isolation** - Separate schemas per tenant (enterprise)
- **Per-Database Isolation** - Separate databases per tenant (premium)

Currently implemented: **Shared Schema Model** (cost-effective, scalable)

For database schema details, see [DATABASE-SCHEMA.md](DATABASE-SCHEMA.md).

