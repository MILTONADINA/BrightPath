# Multi-Tenancy Architecture

## Overview

BrightPath is a multi-tenant SaaS platform where each tenant (organization)
owns one or more schools. Isolation is enforced at three independent
boundaries: client route/capability guards, explicit NestJS tenant and
organization predicates, and PostgreSQL RLS/privileges where the database role
is subject to them. No one layer is described as sufficient by itself.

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

### Database Level (RLS and Privileges)

Transactional tables require `tenant_id`, RLS, and least-privilege grants in
versioned migrations. Policies are evaluated against the actual database role;
the NestJS Prisma connection uses `service_role` and therefore bypasses RLS.
Consequently every backend query must carry an explicit `tenant_id` predicate,
and school-scoped operations must also carry the authorized organization
predicate. The migration tests—not an illustrative SQL snippet here—are the
authority for the deployed policies and grants.

### Application Level

```typescript
// The browser sends no tenant selector for a tenant-local student list.
// NestJS derives tenant and organization authority from the validated session.
const { data } = await backendApi.get('/students', {
  params: { limit: 25 },
});
```

Browser and native clients must not query application tables through
PostgREST. Supabase client usage is limited to authentication; a
backend-authorized, path-bound Storage capability may carry approved bytes but
does not grant database or bucket-query access.

---

## School Groups

Some tenants manage multiple schools:

| Scenario | Structure |
|----------|-----------|
| Single School | 1 Tenant → 1 non-group root organization ↔ 1 school profile |
| School Group | 1 Tenant → 1 group root → N leaf organizations ↔ N school profiles |
| Network | 1 Parent Tenant → N Child Tenants |

---

## Tenant Context Propagation

1. **Login**: User authenticates
2. **Authority Load**: NestJS resolves the principal's live profile, role rows,
   tenant, and organization scope
3. **Context Set**: the client stores display/navigation context, never a
   server authorization decision
4. **Queries**: NestJS binds the resolved tenant and organization scope to every
   business query; applicable RLS remains defense in depth

---

## Cross-Tenant Access

| Role | Access |
|------|--------|
| Regular users | Own tenant only |
| Platform admin | Explicit platform-admin backend routes only; target tenant is derived from the addressed resource |

Platform authority is never implemented as a general-purpose browser RLS
bypass and never inferred from a client-supplied `tenant_id`.

---

## Testing Tenant Isolation

See [Tenant Isolation Tests](../qa/TEST_DATA.md)
