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

## Library capabilities (BPA-LIBRARY, working labels)

Feature 23 (library custody, loans, losses, fines and appeals) names ten
operations. The dotted names are **working labels** (cross-spec convention 20), not
entries in a permission registry: no label creates authority by itself, none is
release-enabled, and the final names are assigned with the catalogue operation ids
(LB-09). Until capability grants exist (feature 30), the only grant store is the
caller's school-scoped `user_roles` row, resolved through the same ADR-006 primitive
every module uses (`resolveActorCapabilityOrganizationScope`), so a role row for one
school never authorizes another.

| Working label | Role rows that currently hold it | Separation of duties |
| --- | --- | --- |
| `library.catalogue.write` | administrator, librarian | independent of copy and licence writes |
| `library.copy.write` | administrator, librarian | retirement refused while a loan or hold is open |
| `library.licence.write` | administrator, librarian | a title or copy never implies a digital right |
| `library.reserve` | administrator, librarian, teacher, student | a borrower reserves only for themselves; a desk role may act for another borrower of the same school |
| `library.loan.commit` | administrator, librarian | borrower, copy and reservation all in the caller's school |
| `library.return.record` | administrator, librarian | a return never reads a fine or any debt |
| `library.loss.record` | administrator, librarian | an explicit human act; no job or date creates a loss |
| `library.loss.review` | administrator, principal, school owner, owner, org admin | the reviewer is not the recorder |
| `library.fine.assess` | administrator, librarian | only under an approved, school-signed policy version |
| `library.fine.decide-appeal` | principal, school owner, owner, org admin (no desk role) | the decider is not the assessor; a role label alone never decides |

Appealing a fine needs no capability: standing is being the borrower of that fine, in
its school. A caller outside the tenant, the school or the standing is answered with
the same uniform not-found as a missing record and the denial is counted
(`library.access.denied`, with the operation and an opaque tenant, never a request
id). The `library.custody` rollout flag is server-evaluated per tenant and can only
narrow what the active release profile admits.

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
