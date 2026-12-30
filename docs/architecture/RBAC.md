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

## LMS assignment model capabilities (feature 65)

The versioned assignment operations are guarded by exact capabilities, not roles
(`backend/src/common/capabilities/lms-assignment-model.capabilities.ts`):
`lms.assignment.publish`, `lms.assignment.extend`, `lms.assignment.attempt.create`,
`lms.assignment.attempt.withdraw`, `lms.assignment.attempt.audit.read`,
`lms.assignment.lateness.read` and `lms.assignment.lateness.decide`.

Grants are deny-by-default: the only shipped grant source grants nothing until the owner
decides the grant model (OWNER-GRANT-001), so every route annotated with one of them answers
`LMS_CAPABILITY_DENIED` (403). A role label, rank or title never creates authority. The
routes also need an authoring (or, for learners, student) role row that covers the
assignment's school; a school the caller holds no role in answers 404, not 403.

## Privacy rights capabilities (feature 83)

Rights-case, correction, restriction and telemetry-health routes are guarded
by exact capabilities in
`backend/src/common/capabilities/privacy-rights.capabilities.ts`, including
`privacy.rights_case.open`, `privacy.rights_case.export.issue`,
`privacy.rights_case.export.redeem` and `privacy.correction.append`.

Every grant list is empty until OWNER-GRANT-001 and LB-08-RIGHTS-MANUAL.
`RolesGuard` fails closed on an empty list, so these routes deny by default.
A role label does not create authority.

## Legacy grade review routes (feature 01 Write scope, FR-014)

The uncatalogued legacy grade review transitions are authorized by one path,
`backend/src/hod/hod-grade-verify-capability.helper.ts` plus
`backend/src/hod/grade-review-target.helper.ts`, never by a role label:

| Route | Capability in the school of the target's subject department |
| --- | --- |
| `POST /hod/grades/verify` | `BP-GRADE-APPROVE-001` |
| `POST /grades/assessments/:id/verify-hod`, `POST /grades/assessments/:id/reject` | `BP-GRADE-APPROVE-001` |
| `PATCH /assessments/:id/status`, `PATCH /grades/assessments/:id/status`, `PATCH /assessments/:id` entering `verified` or leaving it other than by release | `BP-GRADE-APPROVE-001` |
| `POST /grades/:id/publish`, `POST /grades/publish-bulk` (stamp `verified_by`/`verified_at`) | `BP-GRADE-APPROVE-001` and `BP-GRADE-PUBLISH-001` |
| `POST /grades/assessments/:id/release`, `POST /grades/assessments/:id/verify-exam-officer` (approve or decline), `PATCH /grades/assessments/publish` | `BP-GRADE-APPROVE-001` and `BP-GRADE-PUBLISH-001` |
| `PATCH /assessments/:id/status`, `PATCH /grades/assessments/:id/status`, `PATCH /assessments/:id` entering `released` | `BP-GRADE-APPROVE-001` and `BP-GRADE-PUBLISH-001` |
| `POST /grades`, `POST /grades/upsert`, `POST /grades/bulk`, `POST /grades/bulk-upsert` (every row), `PATCH /grades/:id`, `POST /grades/assessments/:id/import` | `BP-GRADE-DRAFT-001` (FR-004; the author may act) |
| `POST /grades/:id/revisions` | `BP-GRADE-CORRECT-001` for `CORRECT`, `BP-GRADE-WITHDRAW-001` for `WITHDRAW` (FR-010, FR-011) |
| `POST /grades/:id/revisions/:revisionId/decision` | `BP-GRADE-APPROVE-001` (FR-008; the grade's author is refused, FR-014) |
| `DELETE /grades/:id` | none named: refused for everyone (deny by default) |

Release, exam-officer verify, the assessment-batch publish and the status edge
into `released` stamp `verified_by`/`verified_at` on every not-yet-verified
grade of the assessment and make the grades the published value, so they are
the same approve-and-publish act as the legacy grade publish (feature 01
FR-009: "The platform MUST publish one approved grade version to its exact
authorized audience"; FR-008: "omitting a stage MUST never auto-approve it";
Write scope: "none implies another"). The self-approval rule of FR-014 applies
to them because they write the approval evidence.

The grant is decided before the target is read, and the target is read with
the granted schools in the query, so a missing target, a sibling-school
target, another tenant's target and a target with no department give the same
404. A caller with no grant gets `OPERATION.NOT_PERMITTED`. Impersonated
requests are refused, and whoever entered a target grade may not approve it
(FR-014). Headship, delegations and role rows can only narrow which
department's targets a holder may act on. The generic status routes are the
one ordering exception: they must read the row's current status to know
whether the edge needs a grant at all, so a missing id there is answered 404
before the grant is consulted (as it already is for a non-review edge such as
`draft` -> `submitted`).

`GET /hod/capabilities` follows the grant through the write's own decision:
`verifyGrades` lists exactly the departments `POST /hod/grades/verify` would
admit, i.e. every department of a school where the caller holds a current
`BP-GRADE-APPROVE-001` grant, kept only when the write's narrowing predicate
(`departmentNarrowingAdmits` in `backend/src/hod/hod-headship.ts`: a
route-authorizing role row covering the school, then a privileged role row
there, headship or a live delegation) admits it. A holder narrowed only by a
privileged role row is therefore offered Verify, as the write admits them. And
`GET /hod/department/:id/grades/pending` needs that same grant in the
department's school (a sibling-school department is the same 404 as a missing
one) and omits grades the caller entered. A head of department without the
grant sees `verifyGrades: false`, no Verify action in the portal, and a 403 on
the pending queue. Both reads refuse impersonated requests.

## Communication dispatch (feature 09 FR-023 / FR-024)

`POST /communication/dispatches` is catalogued as
`communication.dispatch.accept`, scope `TENANT_SCHOOL_RESOURCE`. Its request is
`{message_ref, audience_ref, channels, intent_id}`. A backend-held immutable
audience definition supplies the exact leaf school, conversation, purpose,
locale and relationship selectors; no request supplies a recipient list,
school, purpose or contact address.

`CommDispatchCapabilityGuard` checks the current explicit
`communication.dispatch` capability before the idempotency response cache.
Acceptance repeats that check inside its transaction and also checks sender
ownership, current conversation participation, tenant/school/resource and
purpose-specific recipient relationships. The worker repeats current authority
before each new effect. Impersonated requests are refused. The legacy
`communication_role_permissions` matrix is not consulted on this path.

The shipped communication grant source still grants nothing, and feature 09
O-09-1 admits no communication channel in FIRST_SCHOOL_PORTAL_V1. Registration
does not activate this operation or create a first-school role grant. Missing,
foreign, restricted or unauthorized selectors disclose no failed recipient.
Blocked/departed/opted-out recipients are excluded by the server; response
references are opaque and exclusions are aggregate only.

## Canonical references

- [Product Specification](../product/PRODUCT_SPEC.md)
- [Product requirement register](../product/PRODUCT_REQUIREMENT_REGISTER.csv)
- [ADR-005 — web session BFF](ADR/ADR-005-WEB-SESSION-BFF.md)
- [ADR-006 — school authorization scope](ADR/ADR-006-SCHOOL-AUTHORIZATION-SCOPE.md)
- [ADR-007 — proposed signed release authority](ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md)
- [Platform invariants specification](specs/PLATFORM_INVARIANTS_SPEC.md)
- [Security specification](specs/SECURITY_SPEC.md)
