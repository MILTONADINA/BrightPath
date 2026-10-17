# BrightPath Authorization Model

> **Status:** Current architecture summary; not a permission registry or release
> receipt. Backend contracts and accepted ADRs/specifications take precedence.
>
> **Release-envelope status:**
> [ADR-007](ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md) is **proposed/open**. Its
> operation catalogue, signed profile and runtime enforcement model must not be
> represented as accepted, implemented or active.

BrightPath uses scoped capabilities informed by roles, relationships and live
conditions. It does not use a numeric role ladder in which a higher label
inherits every lower permission.

## Authorization inputs

An allow decision is specific to one operation and current boundary. The
backend evaluates all required inputs; omission never widens authority.

| Input | Meaning |
| --- | --- |
| Canonical principal | Backend-resolved human or machine identity; a provider subject, account, membership and role row are not assumed one-to-one |
| Capability/operation | One named action contract; a route, UI control, role label or feature name is not permission |
| Tenant | SaaS isolation/subscription boundary; every tenant-scoped backend query carries its explicit predicate |
| Scope kind | Closed `SCHOOL`, `TENANT` or separately governed platform/control-plane class; null/absent scope is never a wildcard |
| Leaf school/resource | The exact ADR-006 leaf organization and applicable record/cohort/resource predicates |
| Relationship | Effective-dated assignment, guardian, payer, learner, staff or other purpose-specific association |
| Live conditions | Account/session status, MFA elevation, delegation ceiling, separation of duties, purpose and time/policy constraints |
| Entitlement/quota | Whether the current subscription/profile may offer the operation; it cannot substitute for actor authorization |
| Release profile | Whether the operation may run for the selected cohort/artifact after an accepted release-authority design; ADR-007 remains open |

The backend is the only permitted enforcement and source authority for role and
operation/capability definitions. Any accepted definition must be published
through its canonical contract; this summary does not assert that ADR-007's
catalogue exists. Client copies are generated projections for UX and may hide
unavailable navigation, but a client check never grants access.

## Roles are grouping inputs, not blanket authorization

A role groups candidate capabilities and delegation constraints. Every grant is
effective-dated and scoped; the operation still revalidates the current tenant,
leaf/resource, relationship, conditions, entitlement and applicable profile.

- A school administrator does not automatically receive finance, clinical,
  counseling, safeguarding, grade-publication or sibling-school authority.
- A teacher role does not authorize every cohort, subject, term, learner or
  publication transition; current assignment and resource scope remain
  required.
- A guardian relationship is learner- and purpose-specific. It is not a tenant
  role and may be narrowed or revoked independently.
- A payer/sponsor relationship does not imply guardian, learner, admissions or
  general finance access.
- Approval, preparation, reconciliation, correction and break-glass operations
  are separate capabilities where policy requires separation of duties.

No numeric level, role rank, wildcard permission or “higher than” comparison is
an authorization decision.

## `platform_admin` is never God mode

`platform_admin` is a role label that may group narrowly defined platform
control-plane capabilities. It does not confer ambient tenant-content access,
disable tenant predicates, bypass relationship checks, mint arbitrary release
authority or impersonate a user.

A support or emergency tenant-data operation requires its own capability,
purpose, exact target scope, current operator authority, time bound, approval or
break-glass rule, minimum disclosure, durable audit, user/owner notification
where policy requires it, and containment/recovery path. Platform provisioning,
billing administration, release operation and tenant-content support are
distinct operation classes.

## Tenant and school scope

[ADR-006](ADR/ADR-006-SCHOOL-AUTHORIZATION-SCOPE.md) defines the topology:

1. The tenant is the subscription and isolation boundary.
2. A group root is an administrative container, not an operational school.
3. Each operational school has one same-tenant leaf organization paired with
   one school profile.
4. School-scoped grants and data use that leaf plus every applicable resource
   predicate.
5. Tenant-wide and platform operations require explicit closed scope classes
   and named capabilities. Null `organization_id`, a group-root role or a
   caller-selected tenant is never broad authority.

Cross-tenant operational work is denied unless it is an independently defined
platform/control-plane operation whose target, purpose and authority are
server-validated. It never reuses an ordinary tenant route with omitted scope.

## Enforcement boundaries

These are required architecture boundaries, not claims that every current path
already conforms; current claims require the canonical verification evidence.

| Boundary | Responsibility |
| --- | --- |
| Web/Flutter UI | Present only currently discovered options and handle denial; provides no security authority |
| NestJS authentication | Resolve one canonical principal from the ADR-005 BFF session, approved native Bearer path or exact machine-principal contract; reject credential confusion |
| NestJS authorization | Revalidate operation, role/grant, tenant, scope, relationship, live conditions, entitlement and purpose before reads, effects and byte capabilities |
| Service/data access | Carry explicit tenant and applicable organization/resource predicates into every service-role Prisma query |
| PostgreSQL/RLS | Enforce constraints and independently protect roles subject to RLS; backend service-role Prisma bypasses RLS, so RLS cannot repair an unscoped backend query |
| Provider/storage/worker | Accept only the minimum server-issued or authenticated operation context and revalidate current authority at the specified boundary |

Authorization denials are recorded without exposing protected existence,
identifiers, credentials or payloads. List/count/search/export/event and audit
operations require the same scope discipline as mutations.

## Grant, session and revocation lifecycle

- Invitation delivery or contact-address possession is not identity proof.
  Acceptance cannot exceed the inviter's current delegation ceiling.
- Grants have explicit issue, narrow, revoke and, where approved, restore
  transitions. History is retained; rows are not silently rewritten into a new
  authority.
- Account, provider identity, principal, tenant membership, grant and session
  lifecycles are distinct. Closing one does not fabricate the state of another.
- Role, relationship, subscription, session, MFA or profile revocation blocks
  new reads/disclosures and new effects at the next protected boundary. Queued
  offline intent and workers revalidate before execution.
- Revocation cannot erase a provider action already initiated or recall bytes
  already delivered/buffered/in flight. New work stops while only the minimum
  independently authorized reconciliation, containment, correction, rights,
  safety and recovery paths remain.

## Changing authorization safely

An authorization change requires all of the following, not merely a new enum or
client route guard:

1. an approved atomic product requirement and explicit applicability row in the
   [product requirement register](../product/PRODUCT_REQUIREMENT_REGISTER.csv);
2. a backend-owned operation/capability, principal and scope contract published
   through the canonical API artifacts;
3. explicit grantor ceiling, separation-of-duties, relationship, revocation,
   audit and recovery semantics;
4. explicit tenant and applicable leaf/resource predicates in every read,
   mutation, job, event, export and provider path; and
5. independent positive, denial, cross-tenant, sibling-school, stale-authority,
   direct-object-reference, concurrency, retry and recovery evidence under the
   [verification battery](../audit/VERIFICATION.md).

Until ADR-007 is accepted and evidenced, catalogue/profile metadata is a
proposed runtime contract. Existing role maps, guards, routes and feature flags
remain implementation inputs; none proves a capability is release-enabled.

## Canonical references

- [Product Specification](../product/PRODUCT_SPEC.md)
- [Product requirement register](../product/PRODUCT_REQUIREMENT_REGISTER.csv)
- [ADR-005 — web session BFF](ADR/ADR-005-WEB-SESSION-BFF.md)
- [ADR-006 — school authorization scope](ADR/ADR-006-SCHOOL-AUTHORIZATION-SCOPE.md)
- [ADR-007 — proposed signed release authority](ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md)
- [Platform invariants specification](specs/PLATFORM_INVARIANTS_SPEC.md)
- [Security specification](specs/SECURITY_SPEC.md)

---

## Retained feature 43 authorization and legacy presentation context

The source-branch role matrix and examples below are retained as presentation
context, subject to the canonical authorization boundaries above: role rank,
client guards and plan labels do not create authority. The feature 43 interim
leaf grants, separation of duties and confidential evidence rules remain
additional restrictions on its admitted staff operations.

### Role-Based Access Control (RBAC)

## Overview

BrightPath implements hierarchical RBAC with 12+ roles, granular permissions, and plan-based entitlements.

---

## Role Hierarchy

```
Level 100: platform_admin (God mode)
    │
Level 90:  owner (School group owner)
    │
Level 80:  school_admin / admin
    │
Level 70:  principal
    │
Level 60:  hod (Head of Department)
    │
Level 50:  exam_officer
    │
Level 40:  finance
    │
Level 30:  teacher / librarian
    │
Level 20:  student
    │
Level 10:  parent
```

---

## Roles & Permissions Matrix

| Permission | platform_admin | owner | admin | principal | finance | teacher | student | parent |
|------------|:--------------:|:-----:|:-----:|:---------:|:-------:|:-------:|:-------:|:------:|
| **Users** |
| manage_users | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| view_users | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| **Students** |
| manage_students | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| view_students | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ✅* |
| **Grades** |
| manage_grades | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ |
| view_grades | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ | ✅* | ✅* |
| **Finance** |
| manage_invoices | ✅ | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ |
| process_payments | ✅ | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ | ✅ |
| view_finances | ✅ | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ | ✅* |
| **Settings** |
| manage_settings | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| manage_billing | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |

*Limited to own records

---

## Staff work, time and leave: interim authority model (feature 43)

The operations of `BPA-WORK-AND-LEAVE` are behind the server-evaluated
`staff.hr.enabled` flag (absent while off) and decide authority in NestJS with
explicit tenant and leaf predicates. This is an **interim** model: authority is a
role label plus leaf scope, until the capability and relationship model of
`BPA-PRINCIPAL-CAPABILITIES` exists. The spec names the target capabilities
(`employment.terms.change`, `employment.schedule.publish`, `employment.clock.manual`,
`employment.timesheet.approve`, `employment.leave.decide`, `employment.leave.read`,
`employment.assessment.record`, `payroll.input.admit`); each role set below maps
onto one of them when that model lands.

| Role set | Roles | Operations |
|----------|-------|------------|
| HR | admin, school_admin, principal, owner, school_owner, org_admin | employment terms, capture settings, assessment criteria, leave policy, ledger postings, emergency records |
| MANAGER | HR plus deputy_principal, hod, hod_tvet, department_chair, dean | schedules, timesheets, assessments, leave queue and decisions |
| PAYROLL | HR plus bursar, finance | payroll time inputs |

Rules that hold today:

- **Scope is a non-null leaf grant.** A caller manages exactly the leaves named
  by their own `user_roles` rows with a role in the set. A row with a NULL
  `organization_id` is legacy migration debt and grants nothing (ADR-006
  section 5): it is never a tenant-wide wildcard, so an admin whose only row is
  NULL-scoped is told "not found" everywhere until given an explicit leaf grant.
  Out-of-scope records answer exactly like missing ones (404).
- **Interim limit.** Any manager of the leaf may act on any employee of that
  leaf, and any manager of the leaf may decide a leave request that names no
  designated decider. A relationship check (line manager, HOD of the department)
  needs the capability model and is not claimed today.
- **Separation of duties, no exception** (O-16-2, O-43-1d): nobody approves or
  corrects their own timesheet, decides their own leave, assesses themselves,
  changes their own employment terms or posts to their own leave balance; a
  second principal does it.
- **Designated decider.** A leave request that names a decider is decided, or
  cancelled for the school, only by that person; an HR role of the leaf may
  stand in, audited with who was stood in for (`fallback_for`); anyone else
  gets 403 `LEAVE.DECISION.NOT_DESIGNATED`.
- **Confidential evidence** is readable only by the requester, the designated
  decider or someone who actually decided the request (a cancellation is not a
  decision); the read is audited. Every other manager, and payroll, sees the
  leave category and dates only.
- **Compensation** is an effective-dated version. For a tenant that admits the
  family, the generic staff PATCH refuses `salary`
  (`EMPLOYMENT.COMPENSATION.USE_TERMS_ROUTE`).

---

## Implementation

### Frontend Route Protection

```tsx
<ProtectedRoute 
  allowedRoles={['admin', 'principal', 'finance']}
>
  <FinanceDashboard />
</ProtectedRoute>
```

### Hook Usage

```typescript
const { hasRole, hasPermission } = useAuth();

if (hasRole('finance')) {
  // Show finance features
}

if (hasPermission('manage_students')) {
  // Show student management
}
```

### Backend RLS

```sql
CREATE POLICY staff_view ON staff
FOR SELECT TO authenticated
USING (
  id = auth.uid()  -- Own record
  OR is_platform_admin()
  OR has_role_in_tenant('admin', tenant_id)
);
```

---

## Plan Entitlements

Features can be gated by subscription plan:

| Feature | Starter | Professional | Enterprise |
|---------|:-------:|:------------:|:----------:|
| Students | 100 | 500 | Unlimited |
| SMS | ❌ | 1000/mo | Unlimited |
| Multiple Schools | ❌ | ✅ | ✅ |
| API Access | ❌ | ❌ | ✅ |
| White-labeling | ❌ | ❌ | ✅ |

---

## Adding New Roles

1. Add to `user_roles` enum
2. Update `ROLE_HIERARCHY` in `rbac-constants.ts`
3. Add permissions mapping
4. Update RLS policies if needed
