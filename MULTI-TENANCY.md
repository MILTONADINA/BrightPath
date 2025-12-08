# Multi-Tenancy

## Overview

BrightPath implements **Row-Level Security (RLS)** based multi-tenancy where all tenants share the same database but data is isolated at the row level.

## Tenant Hierarchy

```
Organization (Group of schools)
    └── Tenant (Billing/subscription unit)
            └── School (Actual school)
                    └── Users, Students, Data
```

## Data Isolation

### Tenant ID Propagation

Every data table includes:

```sql
tenant_id UUID NOT NULL REFERENCES tenants(id)
school_id UUID NOT NULL REFERENCES schools(id)
```

### RLS Policies

```sql
-- Automatic tenant filtering on all queries
CREATE POLICY "tenant_isolation" ON students
  FOR ALL
  USING (tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()));
```

### Policy Count

- **361 RLS policies** across 146 tables
- Covers SELECT, INSERT, UPDATE, DELETE operations

## User Context

When a user authenticates:

1. JWT token contains user_id
2. Profile lookup provides tenant_id
3. Every query filtered by tenant_id automatically
4. Cross-tenant access is impossible

## Tenant Roles

| Role           | Scope        | Permissions          |
| -------------- | ------------ | -------------------- |
| platform_admin | All tenants  | Full access          |
| owner          | Organization | Manage all schools   |
| principal      | School       | Full school access   |
| admin          | School       | Administrative tasks |
| teacher        | School       | Teaching functions   |
| finance        | School       | Financial operations |
| parent         | School       | View child data      |
| student        | School       | View own data        |

## Tenant Provisioning

1. Create organization record
2. Create tenant with subscription tier
3. Create school(s) within tenant
4. Create admin user
5. RLS automatically applies

## Cross-Tenant Operations

Only `platform_admin` can:

- View all tenants
- Manage subscriptions
- Access audit logs
- Override RLS (carefully controlled)
