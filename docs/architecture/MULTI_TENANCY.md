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
| `country_profile_versions` | Platform catalogue (`PLATFORM_CATALOGUE`) | Feature 11 versioned country profiles; no tenant data |
| `tenant_country_profile_selections` | School (tenant + leaf organization) | The exact profile version a school uses |

---

## Catalogue Versus Tenant Selection (Feature 11)

Country profiles mix a platform-owned catalogue with tenant-owned
selections. Feature 11 (`features/feature-11-country-profiles.md`, Data
Ownership & Isolation) defines the two classes:

| | `country_profile_versions` | `tenant_country_profile_selections` |
|---|---|---|
| Class | Closed catalogue class `PLATFORM_CATALOGUE` (control plane) | Tenant transactional, school-scoped |
| Scope columns | None: no `tenant_id`, and no tenant data is ever stored | `tenant_id` and the ADR-006 leaf `organization_id`, with same-scope foreign keys |
| Key | Unique `(country_code, version)`; ISO 3166-1 alpha-2 from the closed African catalogue | Unique `(tenant_id, organization_id, effective_from)`; history retained |
| Who writes | The platform operator only, through a reviewed operation with server-derived scope (`PUT /platform/country-profiles/{code}`). Evidence refs are required. | A principal holding `settings.country_profile.select` at the leaf (`PUT /settings/country-profile`). `ADMIN`/`PRINCIPAL` labels grant nothing alone. |
| Who reads | Any authenticated caller, tenant-agnostic. Tenants see only `EVIDENCED` rows. | Only the caller's own tenant and school, both predicated from the verified principal. |
| Mutability | Immutable once `EVIDENCED`; a change is a new version. `ENABLED` is not a catalogue state. | Each change is a new row bound to `intent_id`, with an audit fact in the same transaction. |
| RLS | Enabled with deny-direct policies. Tenants never write it. | Enabled with deny-direct policies. The backend still predicates both scopes explicitly because Prisma `service_role` bypasses RLS. |

Rules that follow:

- A null or forged tenant scope can never select a catalogue override. The
  catalogue class is never an implicit wildcard for tenant data.
- A tenant override of a rule set is versioned tenant-scoped data. Updating it
  leaves the immutable catalogue unchanged.
- Free-form `tenants.settings` may not carry phone, address or name rules or
  regular expressions. Rule sets live only in catalogue versions (FR-004,
  contradiction C3).
- Research, journey-study and device-envelope evidence are repository
  documents under `docs/product/country-evidence/`, not tenant rows.
- The legacy `country_presets` table is global seed inventory. It is never
  treated as an evidenced profile.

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
