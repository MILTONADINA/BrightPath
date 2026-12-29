# Feature: Department Policy Boundary

**Feature ID:** 13  
**BrightPath feature:** BPA-DEPARTMENT-POLICY  
**Branch pattern:** `feature/13-department-policy`  
**Status:** Draft  
**Created:** 2026-10-09  
**Input:** A department record, screen, plan string or job title never enables a specialist operation; each future department outcome is admitted only through an atomic actor and outcome mapping, and direct invocation is denied until then.  
**Graph tasks:** PRODUCT-D1-BPA-DEPARTMENT-POLICY (spec) · PRODUCT-D2..D5-BPA-DEPARTMENT-POLICY (implementation)  
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [Feature 14 — Domain Persistence](feature-14-domain-persistence.md); [Feature 15 — Durable Process](feature-15-durable-process.md); [Feature 30 — Principal Capabilities](feature-30-principal-capabilities.md)
**Related:** PRODUCT_SPEC requirement BP-BLUEPRINT-0160-001 (source candidate BP-CAND-0160); BLUEPRINT.md chapter 5 and 5.1; ADR-006 (school authorization scope), ADR-007 (operation catalogue and release profile); RBAC.md; owner decisions LB-06-F15, OWNER-GRANT-001; sibling [Feature 12 — Department Acceptance](feature-12-department-acceptance.md)

---

## User Stories

### US-13.1: Department labels and titles never grant an operation
**As a** platform engineer and security reviewer  
**I want** every specialist department outcome to be reachable only through an admitted atomic actor and outcome mapping  
**So that** a department screen, table row, plan string or job title such as head of department cannot enable counseling, health, library, ICT, transport, security, boarding or activity effects

**Priority:** P1  
**Independent test:** Invoke a family operation directly with a valid HOD token for a real department id; the response is `404` (absent from the artifact) or a typed denial, and no row changes  
**Covers:** `BP-BLUEPRINT-0160-001`  
**Acceptance scenarios:** see US-13.1 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (`BP-BLUEPRINT-0160-001`): The platform MUST keep specialist department families inside their scope by requiring, for every department outcome, an atomic actor and outcome mapping in the operation catalogue; an existing department screen, table or job title MUST NOT enable any operation, and direct invocation MUST be denied until that mapping is admitted. Proven by 1 acceptance criterion: `BP-BLUEPRINT-0160-AC-001`.

### Cross-cutting Requirements

- **FR-002** (`BP-BLUEPRINT-0160-001`): The departments module (`/departments`) MUST authorize by explicit capability plus tenant and school (leaf) predicates, not by a class-level role list; `HOD` is an assignment fact, not an authority (`docs/architecture/RBAC.md`).
- **FR-003** (`BP-BLUEPRINT-0160-001`): A department-family operation id that is absent from the active release profile MUST be absent from the router, OpenAPI and navigation (LB-06-F15) and MUST still be denied by the guard if it is compiled in. In the release catalogue: (a) every catalogued HTTP operation that any release list or profile can admit MUST exist in the release build; (b) every catalogued HTTP operation of a department family that the release build excludes MUST be disabled and unrouted as an operation, so that no entry carrying its `catalogue_operation_id` anywhere in the catalogue has a route in the release build, a boot route, a boot rule other than manifest admission, or a control-plane or scheduled declaration; it MUST carry no requirement id that any release list admits, and MUST be on no release list or profile, directly or as a dependency of an operation that is; an excluded-family operation that is enabled, routed, admissible or listed fails the check. A catalogued HTTP operation that is not of an excluded family MUST exist in the release build. The same exception, and no other, holds at startup: in a release-restricted runtime with no build allow-list set, the startup catalogue check (feature 39 FR-008) MUST accept an unrouted entry only if it is an excluded-family operation that meets every condition of (b), and MUST refuse to start on any other unrouted entry.
  - Amended 2026-12-23 (CTO under the owner's delegation): (a) and (b) replace the reading "every catalogued route exists in the release build", which cannot hold once every operation is catalogued while the release build leaves the department families out; after independent review the same day, "disabled" is judged per operation id and the sentences are bounded to HTTP operations and release-restricted runtimes.
- **FR-004** (`BP-BLUEPRINT-0160-001`): Department-family tables, jobs, exports and SDK operations MUST NOT be reachable through department ids, `department_delegations` or `staff_departments` memberships.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0160-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- The word "department" has two meanings in the repository: the school academic/administrative department record (`departments`, `hod_assignments`, `staff_departments`) and the eight specialist families of BLUEPRINT.md chapter 5. This feature governs the boundary between them; it does not design the families themselves.
- No specialist family is enabled in FIRST_SCHOOL_PORTAL_V1; the first release has no department-family success path to protect, only denial and absence to prove.
- The operation catalogue and signed release profile (ADR-007) are proposed, not accepted; this feature produces the non-activating policy input and the denial tests that the later enforcer will consume.
- Existing adjacent tests (cross-tenant FK rejection `R15-02`, delete-guard `409`s, the 100-row cap) are seeds for the matrix of [Feature 12](feature-12-department-acceptance.md) and do not by themselves prove this requirement.

## Edge Cases

- A principal holds `HOD` for department X and calls a family operation scoped to department Y: denied; HOD of X grants nothing for Y.
- A plan or subscription string lists a family name: no operation becomes callable (`BP-BLUEPRINT-0170` is owned by the release-activation control).
- A department row is created with the name "Health", "Counselling" or "Security": the name has no authority effect.
- A department id from a sibling school or another tenant is passed: `404` with no existence signal.
- A department-delegation row exists and has expired or been revoked: it is ignored as authority.
- A bulk preset wizard creates many departments in one call: all-or-nothing, each FK checked in the caller's tenant and school, no operation side effect.
- A direct route, background job, export or SDK method for a family is invoked: denied or absent; no queue, schedule or sync entry is created.
- List endpoints return at most 100 rows per page with a stable cursor.

## Success Criteria

- **SC-001**: Every department-family operation id has exactly one of two states in the catalogue input: admitted with an atomic actor and outcome mapping, or `NOT_LISTED`; zero ambiguous states.
- **SC-002**: Direct invocation of every `NOT_LISTED` family operation by a principal holding HOD, ADMIN or PRINCIPAL labels yields no state change in 100% of tested cases.
- **SC-003**: The departments module has no class-level `@Roles` list authorizing family effects; verified by a structural test.
- **SC-004**: A removal of the capability predicate in any department route fails at least one anchor (mutation proof).

- **SC-005**: All 1 acceptance criteria owned by the five graph tasks (see Test Coverage Map) are reachable from a passing executable anchor, and a mutation that removes the guarded predicate fails that anchor.

---

## Data Ownership & Isolation

Department records are tenant data inside a school leaf. The backend is `service_role` and bypasses RLS, so every predicate must be explicit in the query (CLAUDE.md rule 8).

| Rule | Requirement |
|------|-------------|
| **Tenant** | Every department query and write predicates `tenant_id` from the verified principal. |
| **School (leaf)** | Every query also predicates the school/organization scope (`organization_id`) covered by the caller's `ActorOrganizationScope`; a tenant-only predicate is not sufficient for sibling leaves (ADR-006). |
| **Resource** | A department id is a resource id, not a scope; foreign or sibling ids return `404`. |
| **Authority** | Capabilities such as `department.read` and `department.manage` are issued as grants (OWNER-GRANT-001) with delegation ceilings; a grantor cannot grant a department capability it does not hold at the same scope. |
| **Titles** | `HOD`, `PRINCIPAL`, `ADMIN` labels and `hod_assignments` rows are descriptive facts; they never widen scope. |
| **Family effects** | None of the department module's routes can create, enable or invoke a specialist family effect. |
| **Denials** | Logged with operation id and scope class only. |

---

## Key Entities

- **Department**: school-level organizational unit (`departments`): name, code, head reference, school/organization scope, activity flag.
- **HodAssignment / StaffDepartment / DepartmentDelegation**: descriptive membership and delegated-duty facts; not authority.
- **DepartmentFamily**: one of the eight BLUEPRINT.md families (activities, counseling, health, library, ICT, transport, security, boarding), identified by its candidate id (`BP-DEPT-*-001`).
- **FamilyOperation**: an atomic outcome of a family with a stable `catalogue_operation_id`, actor, scope, purpose and state (`ADMITTED` or `NOT_LISTED`).
- **AdmissionMapping**: the reviewed link `{operation, actor capability, scope predicate, release-profile row}` that is the only way an operation becomes callable.

---

## API Requirements

No new public endpoint is introduced. The existing `/departments` contract is tightened; every response is DTO-validated and documented in OpenAPI; mutations are idempotent through `Idempotency-Key`; lists are paginated (default 25, max 100, keyset).

| Method | Path | Change | Authorization predicate | Errors |
|--------|------|--------|--------------------------|--------|
| `GET` | `/departments` | page cap 100; school-scope predicate | `department.read` at the caller's leaf scope | `401`, `403` capability missing, `404` foreign scope |
| `GET` | `/departments/{id}` | scope predicate | `department.read` plus resource in scope | `404` |
| `POST` | `/departments`, `/departments/bulk` | FK checks stay; capability instead of class-level role list | `department.manage` at leaf scope | `400`, `403`, `409` duplicate code |
| `PATCH` | `/departments/{id}` | same | `department.manage` | `404`, `409` |
| `DELETE` | `/departments/{id}` | delete guards stay (`409` on dependents) | `department.manage` | `404`, `409` |
| `GET` | `/departments/{id}/stats` | read-only aggregates of own-school data | `department.read` | `404` |

Rate limits: per-principal buckets on the application throttler with atomic shared counters (SECURITY_SPEC 1.2); planning values reads 120/min and writes 30/min per principal are provisional, not approved capacity evidence, and are calibrated for a shared-NAT school by LB-34 before any profile enables the route. There is no route for any family operation until its `catalogue_operation_id` is admitted; calling a family path returns `404` (route absent in the artifact).

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal only (React 18 + MUI v7). This feature adds no screen and removes none. The existing departments administration screen must: show only departments in the principal's school scope; render loading, empty ("No departments yet"), error and denied states; offer no control that implies a specialist family (no "enable counseling" toggle, no plan matrix of families). Navigation items for families are absent unless their operation is admitted (LB-06-F15). Accessibility: WCAG 2.2 AA; table headers and row actions have accessible names; no color-only state. No native screen.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

No new table is required by this requirement. Required changes to existing structures:

- `departments.organization_id` is the canonical school (leaf) scope (ADR-006 decision 5). A legacy `school_id` column still exists as a compatibility mirror (migration `20260728084000_restore_school_id_until_contract_cutover.sql` restored it from `organization_id` until the contract cutover); it is never a scope predicate and no new table adds it. Every read and write predicates `organization_id` together with `tenant_id`, and writes keep the mirror consistent until the contract migration drops it.
- Any future family table must follow the closed-catalogue rule (CLAUDE.md migration rule): `tenant_id` and the leaf `organization_id` not null, RLS with `WITH CHECK`, and an admission mapping row before any route exists.
- A catalogue-input document (non-activating) lists each family operation with state `NOT_LISTED` until admitted; it is data under version control, validated by the D2 helper, not a mutable boolean.

---

## Security, Privacy & Offline

| Threat | Control |
|--------|---------|
| Title-based escalation (HOD or ADMIN label calls a family effect) | Capability plus scope predicates; no class-level role list; family routes absent. |
| Plan-string or screen-presence enablement | Operation admission only through the catalogue and signed profile (ADR-007); tests assert presence of a plan string changes nothing. |
| Cross-school disclosure through a department id | Tenant plus leaf predicates; `404` for foreign ids. |
| Stale or revoked delegation | Delegation rows are checked for validity window and revocation at effect time. |
| Enumeration of family operations | Absent routes answer like unknown routes (`404`). |

**Portal answer for a path the release build does not serve.** The portal MUST decide the answer from the version-controlled route state, never from a role label or a client flag, and in this order:

1. A screen on the `ABSENT` list (`release-profile-routes.ts`), and a path that names no screen, MUST answer the not-found page on the typed path, to a signed-in and a signed-out visitor alike, with no redirect and without waiting for the session.
2. A screen that needs a session and is mounted in the portal but not open in this build MUST send a signed-out visitor to sign-in. The not-found page for it is shown only to a signed-in person. While the session is still being read, neither MUST be shown.
3. The closed sign-up aliases (`/signup`, `/school-admin/signup`, `/resume-signup`) MUST redirect to sign-in (`/auth`). Whether self-service sign-up is open stays with OWNER-IDENTITY-001.

A public screen that is closed in this build answers the not-found page. None of these answers opens a screen or grants an operation; server authorization is unchanged. Proof: `apps/portal/src/release/closed-screen-order.test.tsx` and the signed-out browser journeys under `apps/portal/e2e/`.

**PII**: department records hold staff references and budget figures (financial and identity columns stay out of general projections; the department detail read already uses a narrow staff projection). **Audit events**: `department.created|updated|deleted`, `department.access.denied`, each atomic with the write (`BP-AUDIT-WRITE-001`). **Offline**: online-only; department administration is a portal workflow with no offline portion and no local copy.

---

## Non-Functional Requirements

Provisional targets (frozen from measurement per OWNER-UX-001; not waivers):

| Area | Requirement |
|------|-------------|
| Latency (p95) | list <= 300 ms, detail <= 250 ms, create/update <= 400 ms, stats <= 600 ms at 100 departments per school. |
| Page size and payload | <= 100 rows per page; list payload <= 25 KB gzip. |
| Scale | up to 100 departments per school and 10 schools per tenant for the first group topology; indexes on `(tenant_id, organization_id)`. |
| Phone browser budget | the departments screen adds no new bundle weight (no new screen); the table virtualizes beyond 100 rows. |
| Concurrency | concurrent rename or delete of one department serializes; delete-with-dependents race returns `409` using the existing locked-parent delete helper. |
| Availability | inherits OWNER-OPS-001 proposed targets (RTO 4 h, RPO 24 h, 99.5% in school hours), to be calibrated in staging; not guarantees. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | department names accept any Unicode script; sorting uses locale-neutral stable order; no first/last assumptions. |
| Accessibility | WCAG 2.2 AA. |
| Retention | department deletion is blocked while active memberships, HOD assignments or delegations exist; history is retained. |

---

## Observability & Operations

- **Logs** (redacted): operation id, tenant, school, outcome, denial reason category; no budget figures or staff names.
- **Metrics**: `department_access_denied_total{reason}`, `department_family_invocation_denied_total{operation}` (any increase is a security signal), request latency histograms.
- **Alerts**: ticket on any non-zero `department_family_invocation_denied_total` from an authenticated principal in production (probe of an absent operation); page on any family effect row without an admission mapping (invariant: the count MUST be 0; a single occurrence is a P1 containment incident handled by the "department label used as authority" runbook).
- **Audit**: events listed under Security; search restricted to school administrator and operator without payloads.
- **Runbook**: "department label used as authority" investigation; rollback of a mistaken department delete (restore from retained history); catalogue-input correction.
- **Support tooling**: support sees outcomes and ids only.

---

## Failure Modes & Recovery

| Failure | Detection | Behaviour | Recovery |
|---------|-----------|-----------|----------|
| Lost response on create | client timeout | Retry with same `Idempotency-Key` returns the created department | One row; no duplicate code. |
| Concurrent delete and member add | locked-parent helper | `409` with reason | Retry after membership change. |
| Revoked HOD or capability mid-flow | per-request check | Denied | No partial write. |
| Catalogue input drift (family operation marked admitted without mapping) | D2 helper validation in CI | Build fails | Correct the mapping or return the operation to `NOT_LISTED`. |
| Compiled-but-not-enabled operation reachable | guard test | Denied by guard (defense in depth) | Remove from artifact via the profile build (LB-06-F15). |
| Network loss in portal | fetch failure | Offline banner; nothing saved locally | User retries online. |

---

## Rollout, Migration & Feature Flags

- **Gating**: this feature ships as tightening of existing behavior plus denial tests; no family operation is listed. Admission of any family operation later is a separate catalogue change with its own tasks.
- **Migration order**: (1) add capability grants for existing administrators equivalent to today's access (expand); (2) switch department routes from class-level roles to capability guards; (3) remove the class-level role list (contract). Reversible by redeploying the prior artifact; grants are additive.
- **Import**: none.
- **Flag and kill switch**: the capability check has no bypass flag; rollback is an artifact rollback.
- **Rollback**: prior artifact plus additive grants; no data change.

---

## Dependencies, Risks & Open Questions

**Upstream/downstream**: depends on [Feature 14](feature-14-domain-persistence.md) (schema, RLS, leaf scope), [Feature 15](feature-15-durable-process.md) (audit atomicity, release activation), [Feature 30](feature-30-principal-capabilities.md) (capability issuance). Feeds the specialist family features: [Feature 3 — activities](feature-03-activities.md), [Feature 6 — boarding](feature-06-boarding.md), [Feature 7 — clinical](feature-07-clinical.md), [Feature 10 — counseling](feature-10-counseling.md), [Feature 20 — ICT support](feature-20-ict-support.md), [Feature 23 — library](feature-23-library.md), [Feature 38 — transport](feature-38-transport.md).

| Risk | Mitigation |
|------|------------|
| Existing admins lose access when class-level roles are removed | Seed equivalent capability grants in the same migration; verify with the matrix before the contract step. |
| Ambiguity of "department" leads to over-blocking academic departments | Entities section separates the two meanings; only family operations are governed. |
| Catalogue (ADR-007) not yet accepted | D2 helper is non-activating and schema-validated; no runtime dependence on the signer. |

| Open question | Owner | Due |
|---------------|-------|-----|
| DECIDED (O-13-1): the existing `/departments` admin CRUD is not enabled in FIRST_SCHOOL_PORTAL_V1; it maps to no list A row, so it is absent from the release build | Reviewer of LB-06 subset and release-authority lane (LB-12 discovery) | closed by O-13-1 |
| Names of capability identifiers (`department.read/manage`) | Principal-capabilities feature owner | with OWNER-GRANT-001 catalogue |
| DECIDED (O-13-3): no HOD-specific authority; an HOD gets `department.read` only through an explicit grant at leaf scope, never from the `hod_assignments` row | Product owner with OWNER-GRANT-001 | closed by O-13-3 |

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-13-1** (DECIDED). Is the existing /departments admin CRUD enabled in FIRST_SCHOOL_PORTAL_V1? **Decided value:** No. It maps to no list A row, so it is absent from the release build.
- **O-13-3** (DECIDED). May an HOD read their own department data? **Decided value:** No HOD-specific authority: an HOD gets department.read only through an explicit grant at leaf scope, never from the hod_assignments row.
- **CAPABILITY-NAMES** (DECIDED). Capability, event and metric names (13 department.read/manage, convention 20, 20 ICT capabilities, 26 native session paths, 57 catalogue ids per journey). **Decided value:** Names in specs are working labels. The target shape domain.resource.action is assigned together with catalogue_operation_id by LB-09 at the 2026-10-24 row freeze for list A, and at admission for anything later; metrics are snake_case with unit suffix and no tenant, learner or free-text label values. No name creates authority. The ICT capability set fits the OWNER-GRANT-001 grant model unchanged as catalogued per-operation capabilities (feature 20 stays disabled in release 1).
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

Test pyramid for this feature. Every acceptance criterion has at least one executable anchor (see Test Coverage Map and `features/anchors/BPA-DEPARTMENT-POLICY.json`); an anchor is re-pointed to an existing test only when that test is shown to prove the criterion.

| Layer | What is proven here | Where | Canonical check |
|-------|--------------------|-------|-----------------|
| Unit | D2 helper validates the family-operation catalogue input (state `NOT_LISTED` or `ADMITTED` with an atomic actor and outcome mapping); DTO specs for department create, bulk and query bodies; capability-guard unit tests. | D2 policy-helper spec; DTO specs; pure helpers | `pnpm --filter backend test -- <file>` |
| Integration (real PostgreSQL) | Real-PostgreSQL cases: tenant+leaf predicates on list/detail; cross-tenant FK rejection for `head_of_department_id` and school; locked-parent delete races; 100-row stable pagination; RLS under a non-bypass role. | D3 service specs plus the Docker-backed canonical run | `node scripts/canonical-backend-verification.mjs run` |
| Contract (OpenAPI / generated clients) | Every new or changed operation appears in `backend/openapi.json`; the TypeScript and Dart projections regenerate with no unexplained diff; a DTO change without regeneration fails. | `backend/openapi.json`, `packages/shared`, `packages/dart-sdk` | `npm run swagger:export` and the `openapi-freshness` CI gate |
| End-to-end (Playwright) | No new Playwright journey; the existing departments screen smoke continues. When a family is later admitted, its own feature adds the journey. | `apps/portal/e2e` (only when the operation is enabled in a profile) | `pnpm --filter @brightpath/portal exec playwright test --project=chromium <spec>` |
| Device (Flutter integration) | Not applicable: no native screen. | `apps/flutter/integration_test` | `cd apps/flutter && flutter test integration_test` |
| Load / performance | k6 read mix against 100 departments per school; p95 per Non-Functional section after LB-24 freeze. | k6 scripts under `k6/` or `load-tests/` | `k6 run <script>`; thresholds frozen from LB-24 measurement |
| Security (authz, IDOR, isolation negatives) | HOD/ADMIN/PRINCIPAL label holders invoking every `NOT_LISTED` family operation (denied/absent, no state change); sibling-school and foreign-tenant ids return `404`; expired/revoked delegation ignored; plan-string enablement has no effect. | D5 acceptance spec plus D3/D4 negative cases | canonical backend run; pentest profile on a non-production target only |

**Coverage and mutation expectations**

- Mutation targets: restore a class-level role list; drop the leaf predicate; mark a family operation `ADMITTED` without a mapping; treat a delegation row as authority. Each must fail a named anchor.
- Coverage: touched files meet 99/99/99/81.
- Every authorization predicate (tenant, school, resource, relationship, capability) has a negative test that fails when the predicate is removed; a superset test never clears an adverse module on its own.
- Every status-code and error-code branch named in API Requirements has a test; error codes are registered in `ErrorCode` before use.

**Gates that must pass before the feature is reported done**

1. `docker info` shows a live daemon (a dead daemon makes the backend run exit 0 with an empty log); then `node scripts/canonical-backend-verification.mjs run` followed immediately by `... check`. Coverage gate 99/99/99/81 (lines/statements/functions/branches).
2. `bash scripts/ci-local-gates.sh` including the `tsc` gate (ts-jest is transpile-only, so unit tests do not catch deploy-build type errors) and the structural gates (god-file caps: service <= 200 lines, controller <= 150, portal src <= 300, Flutter lib <= 200).
3. OpenAPI freshness: `cd backend && npm run swagger:export`, then regenerate the TypeScript and Dart projections through the pinned scripts and review the whole diff (CI gate `openapi-freshness`).
4. Semgrep invariants ratchet: `bash scripts/semgrep-invariants-ratchet.sh` (finding count may not exceed `.semgrep-baseline`).
5. Portal (when a portal file changes): `pnpm --filter @brightpath/portal test` and the type check of every touched portal file.
6. Specification contract: `python3 -B features/check_specs.py <repo-root> BPA-DEPARTMENT-POLICY` exits 0.
7. Mutation proof recorded per guard (revert the guard, watch the anchor fail, restore, watch it pass) and the round entry in `scripts/masterpiece/state.json` carries the `spec_clauses` the feature satisfies.

---

## DevSecOps & Supply Chain

**STRIDE per operation**

| Operation | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|-----------|----------|-----------|-------------|------------------------|-------------------|------------------------|
| List / read department | Token with HOD label of another department: capability + scope | Query parameter tampering: DTO validation | Disputed access: denial audit | Cross-school leak: leaf predicate, narrow projection | Unbounded list: 100-row cap | Title as authority: capability required |
| Create / bulk create / update / delete | Forged head id: FK checked in tenant | Bulk partial write: all-or-nothing | Disputed delete: audit | Existence probing: `404` | Bulk flood: size bound + rate limit | Role list bypass: structural test |
| Invoke family operation (absent) | n/a | n/a | Probe attempts audited as denials | Route absent: `404` indistinguishable | Scan flood: throttler | Compiled-but-not-enabled: guard denies |

**OWASP mapping**

- ASVS V4 access control; V13 API; V7 logging.
- API Top 10 2023: API1 BOLA (department ids), API5 function-level authorization (capability per route), API9 improper inventory management (absent routes, no stale family endpoints).

**SAST / DAST / Semgrep**

- Semgrep: tenant/leaf-predicate rule for `departments` queries; add a structural rule forbidding class-level `@Roles` on department controllers (ratcheted).
- Route-inventory gate: registered route set equals the release allowlist (LB-06-F15) in the profile build.

**Secrets, dependencies and release integrity**

- No secret in code, tests, fixtures, logs or OpenAPI examples; test identities are isolated fixtures (INV-SEC rules). Keys and tokens live only in the matching secret store and rotate on the OPS-KEYS-001 cadence; this feature adds no new secret class unless stated in the feature-specific bullets above.
- No new runtime dependency is expected. If one is proposed it needs a recorded licence check, maintenance status, CVE review against the CVE policy, an exact pinned lockfile entry, and an SBOM line (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`); the portal uses MUI only (no Tailwind), and no WebView or desktop Flutter target is added.
- SBOM and signed release: the change ships inside the exact artifact set bound by the release manifest (ADR-007); it adds no unsigned artifact, and a disabled operation is absent from the artifact (LB-06-F15).
- Least privilege: backend `service_role` is used only through tenant/school/resource-scoped queries; any new database role or grant is listed in the migration and reviewed; browser code receives no provider token (ADR-005).

---

## Code Quality & Consistency

**Layering**: controller (thin; DTO validation by class-validator, capability guard, idempotency interceptor, throttler) -> service (business rules, explicit tenant+school+resource predicates, transaction) -> helper (pure or query helpers, uncapped files named `*-helper.ts` / `*.helper.ts` / `*-guard.ts`). Errors are thrown as `DomainException` with a registered `ErrorCode` (DOMAIN.CATEGORY.SPECIFIC) and rendered through the shared exception filter; no ad-hoc error shapes.

**Reuse (do not re-implement)**

- `departments.service.ts`, `department-fk-guard.ts`, `department-delete-guard.ts`, `departments-page.helper.ts`, `departments-stats.helper.ts` (existing helpers).
- `common/locked-parent-delete.helper.ts`, `common/organization-scope.helper.ts`, `common/guards/release-admission.guard.ts`, `common/interceptors/idempotency.interceptor.ts`.
- `common/errors` (`DomainException`, `ErrorCode`).

**Conventions**

- Names follow the sibling modules; files stay under the god-file caps (extract rather than grow); generated files (`apps/portal/src/integrations/supabase/*`, `supabase/config.toml`, generated OpenAPI clients) are never hand-edited.
- Migrations: `YYYYMMDDHHMMSS_description.sql`, RLS on, `tenant_id` on tenant-scoped tables; no schema change outside `supabase/migrations/`.
- Web uses MUI v7 with `sx` or `styled()` only; Flutter (if ever added) uses Material 3/Cupertino; no cross-surface code sharing beyond generated contracts.
- The departments service is near the 200-line cap: new predicate logic goes into helpers, not into `departments.service.ts`.

**Consistency with sibling features**

- Boundary rules reused by every family feature ([Feature 10](feature-10-counseling.md), [Feature 7](feature-07-clinical.md), [Feature 23](feature-23-library.md), [Feature 38](feature-38-transport.md)).
- Evidence gate owned by [Feature 12](feature-12-department-acceptance.md).

---

## UX Content, Design System & Accessibility

The departments administration screen is a plain data-management view for school administrators; the only UX obligation here is that it implies no specialist capability.

**Design system and information architecture**

- Navigation: the existing Settings or Academic > Departments entry stays; no family navigation items are rendered unless admitted.
- Components: MUI `Table` with pagination, `Dialog` for create/edit, `Alert` for errors; shared theme tokens.
- Patterns: delete shows the reason when dependents exist (409 text) and offers no override.

**Copy and microcopy** (plain language; every error says what happened and what to do next; never blames the user)

| Situation | Copy |
|-----------|------|
| Delete blocked | "This department still has people or duties assigned. Move them first, then delete it." |
| Empty | "No departments yet. Add your first department." |
| Denied | "You do not have access to this page." |
| Offline | "You are offline. Nothing was saved." |

**Localisation, responsive and low-bandwidth**

- English is the only enabled UI language in the first profile (OWNER-UX-001); strings live in translation keys so that additional locales (including right-to-left Arabic with mirrored layout, Ethiopic and Latin font coverage, plural/number/date formats) are added only with human review (BLUEPRINT.md 12.3). Text expansion of 40% must not clip.
- Responsive from a 360 px phone width to desktop; route-level code splitting; no image or font beyond the shell; list views paginate at 25; the service worker is off for the first profile so no content is cached on the device.

**WCAG 2.2 AA verification** (how each is tested)

| Check | How |
|-------|-----|
| Keyboard operability and visible focus | Vitest + Testing Library keyboard walk; Playwright tab order when e2e exists |
| Screen reader names, roles, live regions | axe checks in Vitest; manual NVDA and TalkBack pass on the main flow |
| Contrast and non-color meaning | token contrast table check; status always has text or icon |
| Touch targets >= 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception) | component spec assertion; manual check on the selected low-end Android phone |
| Text scaling to 200% and reflow at 320 px | Playwright viewport tests |
| Error identification and recovery | scenario tests assert message text and focus placement |

---

## Compliance & Data Governance

- **Data classes and minimisation**: department name/code, head reference, budget figure. No learner, health or counseling data. The budget field is financial data and stays out of broad projections.
- **Lawful basis and consent**: staff administration data under the school as controller; no consent flow.
- **Retention and deletion**: departments are retained with history; deletion blocked while dependents exist; archive rather than hard delete where history matters.
- **Subject access and export**: not applicable beyond staff-record access in the staff features.
- **Cross-border transfer**: none beyond the platform regions selected under LB-08.
- **Processor obligations**: unchanged (Supabase, Vercel under the data-processing addendum).
- **Audit trail**: `department.*` events atomic with the write.
- **Links**: LB-08, LB-06-F15.

---

## Documentation & Support

Updated in the same change set (a feature is not done while any item is stale):

- `docs/architecture/RBAC.md`: department capabilities replace the role list.
- `docs/architecture/ROUTE_CLASSIFICATION.md`: confirm department routes classification and family routes absent.
- `docs/admin-guide.md`: departments section states what a department does and does not authorize.
- Release notes: no family operation is enabled by creating a department.
- `backend/openapi.json` and the Swagger summaries/descriptions for every operation; error codes listed per operation.
- Release notes entry that states the profile status truthfully (disabled/absent versus enabled) and never claims capability the profile does not enable.

---

## Blueprint Reconciliation

BLUEPRINT.md chapter 5 states that the eight department families are discovery inputs: "A familiar department or job title never creates authority", and 5.1 forbids a plan string, route, table, mock, installed provider SDK or legacy screen from satisfying a family's gates. `BP-BLUEPRINT-0160-001` is the control prerequisite that turns that into a testable rule. It is a `CONTROL_PREREQUISITE`, not an activation of any family.

### BLUEPRINT.md spans behind this feature

| Candidate | Requirements | BLUEPRINT.md lines and heading | Reviewed outcome |
|-----------|--------------|--------------------------------|------------------|
| `BP-CAND-0160` | `BP-BLUEPRINT-0160-001` | L1410-1415 (5. Candidate Department Outcomes) | Specialist department families retain scope without title-based access. |

### Contradictions and their resolution

| # | BLUEPRINT.md / prototype says | PRODUCT_SPEC / owner decision / profile says | Resolution |
|---|-------------------------------|-----------------------------------------------|------------|
| C1 | Prototype `DepartmentsController` is gated by a class-level `@Roles(ADMIN, PRINCIPAL, HOD)` and a tenant-only predicate. | `BP-BLUEPRINT-0160-AC-001` and BLUEPRINT.md chapter 5: a job title cannot enable an operation; ADR-006 requires leaf scope. | Resolved by this spec (FR-002): capability plus tenant and leaf predicates replace the role list. |
| C2 | BLUEPRINT.md chapter 5: "Checked-in prototypes do exist; presence is inventory, not approval". | The `/departments` CRUD is shipped code that maps to no list A row of FIRST_SCHOOL_PORTAL_V1. | Resolved by O-13-1 (DECIDED): `/departments` is not part of the V1 operation set; it maps to no list A row and is absent from the release build (FR-003), and it is not claimed as enabled. |
| C3 | Several documents describe "department-based" plans or entitlements (plan string lists a family). | `BP-BLUEPRINT-0170-AC-001` (release activation): enabling a plan string or route does not admit the operation. | Resolved: out of scope here; owned by [Feature 15](feature-15-durable-process.md) (`BP-RELEASE-ACTIVATION-001`). This feature only asserts the department module honors the denial. |
| C4 | Legacy `departments` carries both `school_id` and `organization_id`; migration `20260728084000_restore_school_id_until_contract_cutover.sql` re-added `school_id` as a compatibility column after an earlier drop. | ADR-006 decision 5: school-scoped data uses the leaf `organization_id`. | Resolved: `organization_id` is the only scope predicate; `school_id` is a mirror kept consistent until the contract migration drops it; no new table adds `school_id` (data model section). |
| C5 | This spec requires a version-controlled catalogue-input document listing every family operation as `ADMITTED` or `NOT_LISTED`; the declared D2 write paths contain only the pure helper and its spec, and D3 to D5 only the `departments` module files and specs. | The task catalogue is the graph's authority; D1 cannot rewrite it. | OPEN: write-path reconciliation by the engineering lead to add the catalogue-input document (its operation ids are assigned by LB-09). Until then the helper is proven by the D2 and D5 anchors and the `departments.*.spec.ts` anchors prove only the capability-plus-scope change to the existing module. |

---

## Acceptance Criteria (Gherkin)

**Background** (applies to every scenario below)

*   **Given** tenant A with school leaf S1, and tenant B with a group root and sibling leaves S2 and S3, exist (ADR-006)
*   **And** a principal with the HOD label for department X, an administrator, and a principal without any department capability are authenticated
*   **And** the operation catalogue input lists every specialist family operation as `NOT_LISTED`
*   **And** every protected mutation writes its audit fact in the same transaction

### US-13.1 — Department labels and titles never grant an operation

#### Scenario: BP-BLUEPRINT-0160-AC-001: An existing department screen/table or job title cannot enable
*   **Covers:** `BP-BLUEPRINT-0160-001` / `BP-BLUEPRINT-0160-AC-001`
*   **Given** a department screen, a department table row and a job title exist for a specialist family, but no atomic actor and outcome mapping has been admitted
*   **When** a principal holding the HOD label for a real department id invokes a specialist-family operation directly by route, job, export and SDK method
*   **Then** an existing department screen/table or job title cannot enable an operation
*   **And** require atomic actor/outcome mapping and deny direct invocation until admitted

---

## Test Coverage Map

One row per ac_map entry of every graph task (1 entry x 5 tasks = 5 rows). Anchors are the machine-readable copy in `features/anchors/BPA-DEPARTMENT-POLICY.json`. D1 rows are proven by the requirement-trace of this specification; D2 to D5 rows name the Jest or Vitest case that the owning task authors in its declared file. Each name is a target title: the case is added to the existing declared spec (or to a listed new file) and was not matched against titles already in the live repository, so placement in a prototype spec is not evidence that the prototype satisfies the criterion; if the owning task finds an existing test that already proves the criterion it re-titles or re-points to it. New files: `backend/src/common/graph-department-policy-policy-helper.spec.ts`, `backend/src/common/graph-department-policy-acceptance.spec.ts`.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| BP-BLUEPRINT-0160-AC-001: An existing department screen/table or job title cannot enable | PRODUCT-D1-BPA-DEPARTMENT-POLICY | `BP-BLUEPRINT-0160-001` | `BP-BLUEPRINT-0160-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0160-AC-001: An existing department screen/table or job title cannot enable | PRODUCT-D2-BPA-DEPARTMENT-POLICY | `BP-BLUEPRINT-0160-001` | `BP-BLUEPRINT-0160-AC-001` | `JEST-CASE backend/src/common/graph-department-policy-policy-helper.spec.ts::graph department policy policy helper BP-BLUEPRINT-0160-AC-001: An existing department screen/table or job title cannot enable` |
| BP-BLUEPRINT-0160-AC-001: An existing department screen/table or job title cannot enable | PRODUCT-D3-BPA-DEPARTMENT-POLICY | `BP-BLUEPRINT-0160-001` | `BP-BLUEPRINT-0160-AC-001` | `JEST-CASE backend/src/departments/departments.service.spec.ts::department policy server primitives BP-BLUEPRINT-0160-AC-001: An existing department screen/table or job title cannot enable` |
| BP-BLUEPRINT-0160-AC-001: An existing department screen/table or job title cannot enable | PRODUCT-D4-BPA-DEPARTMENT-POLICY | `BP-BLUEPRINT-0160-001` | `BP-BLUEPRINT-0160-AC-001` | `JEST-CASE backend/src/departments/departments.controller.spec.ts::department policy joined journey BP-BLUEPRINT-0160-AC-001: An existing department screen/table or job title cannot enable` |
| BP-BLUEPRINT-0160-AC-001: An existing department screen/table or job title cannot enable | PRODUCT-D5-BPA-DEPARTMENT-POLICY | `BP-BLUEPRINT-0160-001` | `BP-BLUEPRINT-0160-AC-001` | `JEST-CASE backend/src/common/graph-department-policy-acceptance.spec.ts::department policy acceptance BP-BLUEPRINT-0160-AC-001: An existing department screen/table or job title cannot enable` |

---

## Agent implementation request

Copy when asking Cursor or Claude Code to implement this feature (`@` this file):

```text
Implement Feature 13 from @features/feature-13-department-policy.md on branch `feature/13-department-policy`.

Graph tasks in order: PRODUCT-D2-BPA-DEPARTMENT-POLICY (non-activating catalogue-input helper with state NOT_LISTED / ADMITTED validation), D3 (departments service/controller changes: capability guards, tenant + leaf predicates), D4 (end-to-end denial journey through the controller), D5 (acceptance and mutation proofs). Author or re-point every anchor of @features/anchors/BPA-DEPARTMENT-POLICY.json in its declared file.
Layer order: capability grants -> services with explicit tenant + organization predicates -> controllers -> OpenAPI regeneration -> tests. Keep services <= 200 lines and controllers <= 150 (extract helpers).
Do not add any family operation, route, table or navigation item. Run the canonical backend verification and prove each guard by mutation. Do not implement behavior not in this spec.
```

**Reference updates for this feature:** `docs/architecture/RBAC.md` (department capabilities), `docs/architecture/ROUTE_CLASSIFICATION.md`, `backend/openapi.json`.

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-DEPARTMENT-POLICY.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- None: every file this feature edits is already a declared write path, and its new tests are listed under `new_paths`.

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] the departments module contains no class-level role list that authorizes family effects (structural test)
- [ ] every family operation id in the catalogue input is `NOT_LISTED` or has a reviewed admission mapping
- [ ] the OPEN write-path reconciliation recorded in Blueprint Reconciliation (C5) is closed by the engineering lead before D3 starts, or the affected anchors stay labelled as placement in declared files

---

## Out of Scope

- The department families themselves: [Feature 3 — activities](feature-03-activities.md), [Feature 6 — boarding](feature-06-boarding.md), [Feature 7 — clinical](feature-07-clinical.md), [Feature 10 — counseling](feature-10-counseling.md), [Feature 20 — ICT support](feature-20-ict-support.md), [Feature 23 — library](feature-23-library.md), [Feature 38 — transport](feature-38-transport.md).
- Acceptance-evidence matrix and adverse-case catalogue for each future family row: [Feature 12 — Department Acceptance](feature-12-department-acceptance.md).
- Operation catalogue, signed release profile and activation state machine: [Feature 15 — Durable Process](feature-15-durable-process.md) (`BP-RELEASE-ACTIVATION-001`).
- Capability and grant issuance mechanics: [Feature 30 — Principal Capabilities](feature-30-principal-capabilities.md).
- Academic subject and cohort structure that references departments: [Feature 2 — Academic Structure](feature-02-academic-structure.md).
- Department budget and finance reporting.

---

## Release Status

| Row | Status in FIRST_SCHOOL_PORTAL_V1 | Notes |
|-----|----------------------------------|-------|
| `BP-BLUEPRINT-0160-001` | Control prerequisite in the full-scope proposal class (`FULL_SCOPE_PROPOSAL_UNAPPROVED`); not in list A, B or C and not named in the profile's referenced-controls list | Evidence is denial and absence of every family operation; it enables nothing. |
| `/departments` CRUD | Absent (O-13-1, DECIDED): maps to no list A row | Not registered in a release-restricted runtime (no route, no OpenAPI path); not claimed as enabled. |
| Family operations (activities, counseling, health, library, ICT, transport, security, boarding) | Disabled and absent (full-scope proposal rows) | LB-04 chose a staff-only school without these departments; LB-06-F15 requires absence from the artifact. |
| Post-launch | Each family enters through its own profile increment | Requires ADR-007 acceptance and per-row acceptance evidence ([Feature 12](feature-12-department-acceptance.md)). |

**Global-criterion applicability (BP-GLOBAL-AC-013).** Register cells read on 2026-10-09 from `PRODUCT_REQUIREMENT_REGISTER.csv`: `BP-BLUEPRINT-0160-001` (FULL_SCOPE_PROPOSAL_UNAPPROVED): PENDING cells BP-GLOBAL-AC-001, 002, 003, 004, 005, 006, 007, 008, 009, 010, 011, 012. A `PENDING` cell blocks activation of its row in any profile. Before a profile may enable a row of this feature, every PENDING cell of that row MUST be resolved to `APPLIES` with the evidence named in this spec or to `N/A:<decision-receipt-ref>` (for example an RG-* receipt group of OWNER_DECISIONS_2026-10-07, effective only once TRUST-R2 has landed); a bare `N/A`, a family-level inheritance or an omitted cell is not acceptable. This spec does not resolve any cell; the register changes only through the governed rebind.

**Activation blockers from the register (generated).** 1 of the 1 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer for this feature: **only for the scope the release profile enables**; every other row ends at `VERIFIED` or `FIXED-NOT-LIVE` with a named owner action, and nothing below manufactures approval, deployment or production evidence.

### 1. Specification integrity

**Evidence that this spec is the correct, current, complete-enough expression of the intended outcome** (read on 2026-10-09 from the working copy):

- PRODUCT_SPEC row `BP-BLUEPRINT-0160-001` / `BP-BLUEPRINT-0160-AC-001`, FIRST_SCHOOL_PORTAL_V1 sections 2 and 3, and owner decisions LB-04, LB-06-F15 and OWNER-GRANT-001 were read.
- BLUEPRINT.md chapter 5 and 5.1 (lines 1410 to 1415 and following), reconciled candidate `BP-CAND-0160` and its normative span were read.
- Observed implementation: `DepartmentsController` (class-level `@Roles(ADMIN, PRINCIPAL, HOD)`), `DepartmentsService`, delete/FK guards and tests, and the Prisma `departments` model (`organization_id` canonical) were inspected.
- Trace completeness: 1 PRODUCT_SPEC requirements, 1 acceptance criteria and 1 reviewed Blueprint candidate are all reachable from a story, a functional requirement, a Gherkin scenario and five anchor rows (the checker `features/check_specs.py` verifies ids, anchors and write-path membership).
- Status honesty: `canonical_blueprint_admission` is false for every requirement decision and `independent_review` is null in `BLUEPRINT_RECONCILIATION.json`, so this spec is `Draft`; it does not approve the requirements it traces.

**Falsifiers** (evidence that would prove this specification wrong, each with the action it triggers)

- If the LB-06 subset review decides `/departments` is an enabled V1 operation, its capability names and scope must be added to list A before the capability switch ships.
- If a school's real workflow needs an HOD to see only their own department's data, the capability model needs a department-scoped grant (not a title), which is a design change.
- If a family operation is found reachable through a department id in the existing code, the denial anchor was incomplete and the inventory is extended.
- Any contradiction row marked OPEN in Blueprint Reconciliation that is resolved against this text returns the work to the earliest affected phase (specification) before any anchor is made green.

### 2. Implementation conformance

Requirement to recovery chain (decision ids from `BLUEPRINT_REQUIREMENT_DECISIONS.json`; signals and recovery controls from the source scenarios in `PRODUCT_DEVELOPMENT_PLAN.md`):

| Requirement | ACs | Decision | Implementation boundary (D3/D4) | Independent evidence (D5 anchor file) | Production signal | Recovery control |
|-------------|-----|----------|----------------------------------|----------------------------------------|-------------------|------------------|
| `BP-BLUEPRINT-0160-001` | 1 | `DECISION::BP-BLUEPRINT-0160-001` | `backend/src/departments/departments.service.ts` | `backend/src/common/graph-department-policy-acceptance.spec.ts` | prototype advertised as available | Remove claim/control and preserve family backlog |

**Detect, contain, reverse if wrong**

- **Detect**: `department_family_invocation_denied_total`, route-inventory gate (registered routes equal the release allowlist), structural test for class-level role lists.
- **Contain**: profile gate; guard denies compiled-but-not-enabled operations as defense in depth; capabilities are revocable immediately.
- **Reverse**: roll back the artifact; the capability grants are additive; contract step (role list removal) is the last and reversible change.
- Mutation proof per guard (revert, watch the anchor fail, restore, watch it pass) is recorded in the round entry of `scripts/masterpiece/state.json` with its `spec_clauses`; a superset check never clears an adverse module on its own.
- Convergence follows the workflow: the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H: ledger integrity, a current Tier A receipt bound to H, and zero open critical-category hypotheses. Repeat counts and zero-finding sweeps are not stopping conditions; learning may change this contract only before the frozen zero anchor.

### 3. Completion path

| State | What makes it true for this feature |
|-------|--------------------------------------|
| IMPLEMENTED | D2 catalogue-input helper, D3 capability switch in the departments module, D4 controller journey merged. |
| VERIFIED | All 5 anchors green on the exact tree; mutation proofs for removal of the leaf predicate and restoration of a role list. |
| CODE-CONVERGED | Frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H; no finding in departments authorization. |
| RELEASE-READY | Decision on `/departments` membership in the V1 operation set recorded; capability grants seeded; route-inventory gate green in the profile build. |
| PRODUCTION-COMPLETE | Deployed with the first profile; denial signals quiet through the observation window; any admitted family has its own feature evidence. |

**Owned follow-ups (nothing is `FIXED-NOT-LIVE` without a named owner action)**

- Reviewer of the LB-06 subset and LB-12 discovery lane: decide whether the departments CRUD is part of the V1 operation set.
- Product owner: capability naming and grant catalogue (OWNER-GRANT-001) for department administration.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
