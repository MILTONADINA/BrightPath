# Multi-Tenancy Architecture

## Overview

BrightPath is a multi-tenant SaaS platform where each tenant (organization) owns one or more schools. Complete data isolation is enforced at the database level.

---

## Tenant Model

```
┌─────────────────────────────────────────┐
│              Platform                    │
│  ┌────────────────────────────────────┐ │
│  │         Tenant (Organization)      │ │
│  │  ┌──────────┐    ┌──────────┐     │ │
│  │  │ School A │    │ School B │     │ │
│  │  └──────────┘    └──────────┘     │ │
│  └────────────────────────────────────┘ │
│  ┌────────────────────────────────────┐ │
│  │      Another Tenant                 │ │
│  │  ┌──────────┐                      │ │
│  │  │ School C │                      │ │
│  │  └──────────┘                      │ │
│  └────────────────────────────────────┘ │
└─────────────────────────────────────────┘
```

---

## Key Entities

| Entity | Scope | Description |
|--------|-------|-------------|
| `tenants` | Platform | Top-level organization |
| `schools` | Tenant | Individual school within tenant |
| `profiles` | Tenant | User profiles |
| `students` | School | Student records |
| `staff` | School | Staff records |

---

## Isolation Mechanism

### Database Level (RLS)

Every table with tenant-scoped data has:
1. A `tenant_id` column
2. Row-Level Security policies
3. Helper functions for context

```sql
-- Core isolation function
CREATE FUNCTION get_user_tenant_ids()
RETURNS UUID[] AS $$
  SELECT array_agg(tenant_id)
  FROM profiles
  WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER;

-- Policy example
CREATE POLICY tenant_isolation ON students
FOR ALL TO authenticated
USING (tenant_id IN (SELECT get_user_tenant_ids()));
```

### Application Level

```typescript
// Context provides tenant info without exposing to UI
const { profile } = useAuth();
const tenantId = profile?.tenant_id;

// All queries automatically scoped by RLS
const { data } = await supabase
  .from('students')
  .select('*'); // Returns only current tenant's students
```

---

## School Groups

Some tenants manage multiple schools:

| Scenario | Structure |
|----------|-----------|
| Single School | 1 Tenant → 1 School |
| School Group | 1 Tenant → N Schools |
| Network | 1 Parent Tenant → N Child Tenants |

---

## Tenant Context Propagation

1. **Login**: User authenticates
2. **Profile Load**: `profiles.tenant_id` retrieved
3. **Context Set**: `AuthContext` stores tenant
4. **Queries**: RLS uses `auth.uid()` → `tenant_id`

---

## Cross-Tenant Access

| Role | Access |
|------|--------|
| Regular users | Own tenant only |
| Platform admin | All tenants (bypass RLS) |

```sql
CREATE FUNCTION is_platform_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = auth.uid()
    AND role = 'platform_admin'
  );
$$ LANGUAGE sql SECURITY DEFINER;
```

---

## Testing Tenant Isolation

See [Tenant Isolation Tests](../qa/TEST_DATA.md)
