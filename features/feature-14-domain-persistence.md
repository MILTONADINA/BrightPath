# Feature: Domain Persistence and Lifecycle Integrity

**Feature ID:** 14  
**BrightPath feature:** BPA-DOMAIN-PERSISTENCE  
**Branch pattern:** `feature/14-domain-persistence`  
**Status:** Draft  
**Created:** 2026-10-09  
**Input:** Shared state stays in one authoritative, exactly-scoped PostgreSQL model: schema contracts, tenant and leaf scope, exact money, civil dates, namespaces, JSON limits, migrations with independent RLS, local-data limits, tenant provisioning, archive, configuration versions and learner withdrawal never create competing truth, orphan state or lost history.  
**Graph tasks:** PRODUCT-D1-BPA-DOMAIN-PERSISTENCE (spec) · PRODUCT-D2..D5-BPA-DOMAIN-PERSISTENCE (implementation)  
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-18](feature-18-finance-adjustments.md) `PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS` (before this feature's D4/D5); [feature-26](feature-26-native-session-custody.md) `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Co-delivered cluster (mutual D3 prerequisites, delivered together): 01, 02, 05, 15, 18, 19, 21, 30, 31, 36, 37, 39, 42, 52, 73. Functional context (informative, not graph edges): [Feature 36 — Tenancy Lifecycle](feature-36-tenancy-lifecycle.md); [Feature 37 — Tenant Isolation](feature-37-tenant-isolation.md); [Feature 15 — Durable Process](feature-15-durable-process.md)
**Related:** PRODUCT_SPEC requirements BP-BLUEPRINT-0029-001, 0030, 0031, 0032, 0033, 0036, 0037, BP-JSON-EXTENSION-BOUNDARY-001, BP-TENANT-PROVISION-001 (parent BP-TENANCY-001), BP-TENANT-ARCHIVE-001, BP-TENANT-CONFIG-VERSION-001, BP-PROGRESSION-WITHDRAW-001, BP-NATIVE-DISTRIBUTION-001; BLUEPRINT.md chapter 2 (2.1, 2.2, 2.13, 2.14), 3.1 to 3.7, 7.6, 17.2 to 17.3; ADR-006 (leaf scope), ADR-007; owner decisions LB-06-F07 (standalone topology), LB-06-F10 (restrict and lift), LB-06-F12 (exit terms), LB-06-F01 (existing learners); CLAUDE.md rules 5 and 8 and the recurring correctness invariants

---

## User Stories

### US-14.1: Keep one exact persistence contract
**As a** backend engineer and reviewer  
**I want** every intended entity to be compared with the exact Prisma model, ordered migration and DTO/OpenAPI, every tenant-scoped row to carry exact scope, uniqueness to follow real authority namespaces, JSON to be limited to validated extensions, and every new table to ship with recoverable migration and independent RLS  
**So that** an illustrative field, a foreign UUID, a missing tenant value or an unvalidated JSON blob can never count as implemented behavior or bypass isolation

**Priority:** P1  
**Independent test:** Run the schema-contract check on a fixture entity with an unsupported field, a table without RLS and a JSON column holding a status; each is rejected with a named reason  
**Covers:** `BP-BLUEPRINT-0029-001`, `BP-BLUEPRINT-0031-001`, `BP-BLUEPRINT-0036-001`, `BP-BLUEPRINT-0037-001`, `BP-JSON-EXTENSION-BOUNDARY-001`  
**Acceptance scenarios:** see US-14.1 under Acceptance Criteria

### US-14.2: Preserve exact money and civil dates across every surface
**As a** school finance officer and teacher  
**I want to** amounts to keep their exact value and currency, and attendance and due dates to keep their school civil day on any device and across DST  
**So that** no float rounding, silent currency mixing, country default or device timezone changes a recorded fact

**Priority:** P1  
**Independent test:** Round-trip a Decimal string and a boundary fractional value through API, database and client; read an attendance date from devices at opposite UTC offsets and across a DST change; values and civil day are unchanged  
**Covers:** `BP-BLUEPRINT-0032-001`, `BP-BLUEPRINT-0033-001`  
**Acceptance scenarios:** see US-14.2 under Acceptance Criteria

### US-14.3: Local data and tenant configuration never become authority
**As a** platform engineer  
**I want** cached authorization or settlement state to be ignored as authority on reconnect, and tenant configuration to be versioned without a tenant-null override becoming global  
**So that** offline or cached copies support work but the server revalidates every effect, and a tenant change cannot alter platform data

**Priority:** P1  
**Independent test:** Alter a cached role and a settlement flag offline, reconnect; NestJS state wins and the legitimate intent is preserved; update a tenant override and the platform catalogue row is unchanged  
**Covers:** `BP-BLUEPRINT-0030-001`, `BP-TENANT-CONFIG-VERSION-001`  
**Acceptance scenarios:** see US-14.3 under Acceptance Criteria

### US-14.4: Provision and archive a tenant atomically and recoverably
**As a** platform operator  
**I want to** provision one tenant (root organization that is the leaf, school profile, principal, bootstrap-owner grant and pending entitlement) in one idempotent transition, and to archive an inactive tenant as a reversible access and retention transition  
**So that** concurrent, lost-response or abandoned attempts never leave orphan topology or a half-authorized owner, and archiving stops new effects without erasing history

**Priority:** P1  
**Independent test:** Replay a provisioning request after a lost response and race a duplicate: exactly one aggregate and one owner exist; archive a tenant, confirm jobs and sessions stop, restore and confirm identity and history intact  
**Covers:** `BP-TENANT-PROVISION-001`, `BP-TENANT-ARCHIVE-001`  
**Acceptance scenarios:** see US-14.4 under Acceptance Criteria

### US-14.5: Withdraw a learner without losing history
**As a** school administrator  
**I want to** end an active enrolment at an explicit effective time and reason  
**So that** only active operational memberships close and financial, academic and audit history, corrections and appeals remain intact

**Priority:** P1  
**Independent test:** Withdraw a learner with settled fees and published grades; enrolment, bed and transport memberships end, while invoices, settlements, grades and audit facts are unchanged and linked to the withdrawal  
**Covers:** `BP-PROGRESSION-WITHDRAW-001`  
**Acceptance scenarios:** see US-14.5 under Acceptance Criteria

### US-14.6: Never label a local green artifact as release-ready
**As a** release engineer  
**I want** distribution channels and release labels to depend on evidenced signing, domain, provider, legal and activation receipts  
**So that** a local build or placeholder metadata cannot be called release-ready, production-complete or enabled

**Priority:** P2  
**Independent test:** Label a build that lacks signing, domain, provider, legal and activation receipts as release-ready; the label guard rejects it and lists the missing receipts  
**Covers:** `BP-NATIVE-DISTRIBUTION-001`  
**Acceptance scenarios:** see US-14.6 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (`BP-BLUEPRINT-0029-001`): Semantic requirements MUST NOT create a competing persistence schema: an intended entity MUST be compared with the exact Prisma model, ordered migration and DTO/OpenAPI, and any unsupported illustrative field MUST remain a proposal and MUST NOT count as implemented behavior. Proven by 1 acceptance criterion: `BP-BLUEPRINT-0029-AC-001`.
- **FR-002** (`BP-BLUEPRINT-0030-001`): Local data MUST support work without granting shared authority: cached authorization or settlement state changed offline MUST be ignored as authority on reconnect, NestJS state MUST be revalidated, and the legitimate intent MUST be preserved. Proven by 1 acceptance criterion: `BP-BLUEPRINT-0030-AC-001`.
- **FR-003** (`BP-BLUEPRINT-0031-001`): Identifiers and missing tenant fields MUST NOT bypass isolation: a valid foreign UUID, null scope or forged global class MUST be denied before disclosure by the backend and, independently, by subject-to-RLS paths. Proven by 1 acceptance criterion: `BP-BLUEPRINT-0031-AC-001`.
- **FR-004** (`BP-BLUEPRINT-0032-001`): Money MUST preserve exact amount and currency across surfaces: Decimal JSON strings and fractional boundary values MUST round-trip, combining different currencies without a versioned conversion MUST be rejected, and a country default MUST NOT reinterpret a stored value. Proven by 1 acceptance criterion: `BP-BLUEPRINT-0032-AC-001`.
- **FR-005** (`BP-BLUEPRINT-0033-001`): Civil dates MUST remain stable across device timezones and DST: an attendance or due date read from devices on opposite UTC offsets and across a school DST transition MUST preserve the civil day and versioned school calendar, and instants MUST retain offsets. Proven by 1 acceptance criterion: `BP-BLUEPRINT-0033-AC-001`.
- **FR-006** (`BP-BLUEPRINT-0036-001`): Uniqueness and foreign references MUST respect real authority namespaces: a provider reference reused in another merchant account and a learner id reused in another school MUST remain valid independent namespaces, while wrong-scope foreign links MUST be rejected. Proven by 1 acceptance criterion: `BP-BLUEPRINT-0036-AC-001`.
- **FR-007** (`BP-BLUEPRINT-0037-001`): New tables MUST have recoverable migrations and independent RLS protection: a fixture table lacking RLS, `WITH CHECK`, a required index or a restore path MUST fail migration review, and policies MUST be exercised under actual non-bypass roles. Proven by 1 acceptance criterion: `BP-BLUEPRINT-0037-AC-001`.
- **FR-008** (`BP-JSON-EXTENSION-BOUNDARY-001`): Extensible JSON MUST NOT hide authorization or core relational state: a schema placing amounts, authority, status or queried relationships in unvalidated JSON MUST be rejected, and a versioned extension is allowed only with a validator, an index/query plan and migration cases. Proven by 1 acceptance criterion: `BP-JSON-EXTENSION-BOUNDARY-AC-001`.
- **FR-009** (`BP-NATIVE-DISTRIBUTION-001`): Each Android and iOS market and distribution channel MUST be independently profile-approved with identity, signing and key custody, source and link, privacy disclosures, build policy, update and grace, coexistence, rollout and abort, compromise and revocation, and recovery; no invalid certificate, local-presence result, device-risk signal or distribution metadata MAY manufacture server authority, telemetry permission or availability, and a local green artifact without signing, domain, provider, legal and activation receipts MUST NOT be labelled release-ready or production-complete; an APK, TestFlight, Play Store or App Store mention in an architecture table is not evidence that a channel exists or is safe for a pilot. Proven by 2 acceptance criteria: `BP-NATIVE-SECURITY-AC-001`, `BP-BLUEPRINT-0028-R02-AC-001`.
- **FR-010** (`BP-PROGRESSION-WITHDRAW-001`): The platform MUST end one active enrolment at an explicit effective time and reason such that only active operational memberships close, financial, academic and audit history remains, corrections append links, voluntary withdrawal accepts a minimal optional reason, an allegation never auto-converts it into involuntary exclusion, no score, attendance or balance change progresses a learner automatically (each human progression decision binds policy, evidence, conflict check, notice and appeal), obligations and re-entry paths survive, and a lifecycle mapping that omits the independent standing, probation or deferral decision MUST be reported as a distinct missing requirement rather than declared complete coverage, with none of promotion, repetition, withdrawal, graduation or re-entry implicitly creating probation. Proven by 6 acceptance criteria: `BP-PROGRESSION-WITHDRAW-AC-001`, `BP-BLUEPRINT-0034-R01-AC-001`, `BP-BLUEPRINT-0210-R04-AC-001`, `BP-BLUEPRINT-0213-R01-AC-001`, `BP-BLUEPRINT-0548-R04-AC-001`, `BP-BLUEPRINT-0557-AC-001`.
- **FR-011** (`BP-TENANT-ARCHIVE-001`): The platform MUST archive an inactive tenant as a reversible access and retention transition: active jobs, sessions, providers and local clients MUST NOT continue new effects, authorized restore MUST preserve identity, scope and history, and each allowed or forbidden lifecycle edge MUST be explicit, with a single flag unable to erase pending recovery or audit. Proven by 3 acceptance criteria: `BP-TENANT-ARCHIVE-AC-001`, `BP-BLUEPRINT-0040-R02-AC-001`, `BP-BLUEPRINT-0092-R03-AC-001`.
- **FR-012** (`BP-TENANT-CONFIG-VERSION-001`): Tenant configuration MUST be versioned without tenant-null overrides becoming global: updating a tenant override MUST leave immutable platform catalogue data unchanged, missing tenant scope MUST NOT select an override, and the historical school calendar MUST keep its effective version. Proven by 1 acceptance criterion: `BP-TENANT-CONFIG-VERSION-AC-001`.
- **FR-013** (`BP-TENANT-PROVISION-001`): The platform MUST reconcile one verified provider subject into one tenant, one root organization that is itself the leaf (standalone) or a group root with its leaf schools, one BrightPath principal, one bootstrap-owner grant and a pending entitlement in one idempotent transition; concurrent, replayed, lost-response, abandoned, swapped-subject and invalid-profile requests MUST create neither duplicate or orphan topology nor half-authorized access, and invalid country or institution input MUST NOT produce a guessed curriculum or trial. Under OWNER-INVITE-001 (CTO decision 2026-11-28 under owner delegation), the verified provider subject is required at the acceptance of the one pending bootstrap-owner invitation this transition issues, where the subject is bound together with the BrightPath principal and the bootstrap-owner grant, and not at the provisioning request. Proven by 8 acceptance criteria: `BP-TENANT-PROVISION-AC-001`, `BP-BLUEPRINT-0038-R01-AC-001`, `BP-BLUEPRINT-0040-R01-AC-001`, `BP-BLUEPRINT-0084-R01-AC-001`, `BP-BLUEPRINT-0085-R01-AC-001`, `BP-BLUEPRINT-0103-R01-AC-001`, `BP-BLUEPRINT-0105-R01-AC-001`, `BP-BLUEPRINT-0467-R01-AC-001`.

### Cross-cutting Requirements

- **FR-014**: Every tenant-scoped transactional table MUST carry `tenant_id`, and school or resource rows MUST add the exact leaf organization and domain scope; a global, public, provisioning or control-plane table MUST instead belong to an explicit closed catalogue class with server-derived scope and an independently reviewed authorization contract (CLAUDE.md migrations rule). A fourth closed class, `IDENTITY_CONTROL_PLANE`, covers authentication-ceremony and credential-binding state: written and read only by the backend through the service role, no tenant route, no `tenant_id`, and no access for the `anon` or `authenticated` roles (row level security enabled, no policy admitting a row to `anon`, `authenticated` or `public`, no table privilege for them), and the table is listed with that class in `scripts/migration-rls-control-plane-allowlist.json`; gate [73] checks these facts in the replayed schema (CTO decision 2026-11-27 under owner delegation; independent review: the gate 73 verifier).
- **FR-015**: Mutable business state MUST be versioned and financial, academic, provider, audit and issued-document history MUST be append-only or superseding; soft deletion MUST end only active memberships and visibility where the domain contract says so (student soft-delete cascades only to active memberships).
- **FR-016**: Every cross-surface contract (OpenAPI, generated TypeScript and Dart projections) MUST be regenerated through the pinned scripts after any DTO or schema change and checked for freshness; Prisma `Decimal` serializes as a JSON string and clients MUST NOT parse it as a float.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0029-001`, `BP-BLUEPRINT-0030-001`, `BP-BLUEPRINT-0031-001`, `BP-BLUEPRINT-0032-001`, `BP-BLUEPRINT-0033-001`, `BP-BLUEPRINT-0036-001`, `BP-BLUEPRINT-0037-001`, `BP-JSON-EXTENSION-BOUNDARY-001`, `BP-TENANT-CONFIG-VERSION-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-NATIVE-DISTRIBUTION-001` | CONTROL_PREREQUISITE / PILOT_TEMPLATE_UNAPPROVED | 007, 010..013 | 001..006, 008..009 |
| `BP-PROGRESSION-WITHDRAW-001`, `BP-TENANT-ARCHIVE-001`, `BP-TENANT-PROVISION-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 007..013 | 005..006 |

---

## Assumptions

- This feature specifies the platform persistence guarantees that every domain feature relies on; the domain aggregates themselves are specified in their own features.
- PostgreSQL is authoritative; Drift and IndexedDB are partitioned working copies and never grant shared authorization or settlement (BLUEPRINT.md 2.1). FIRST_SCHOOL_PORTAL_V1 is online-only, so offline behavior here is a contract for later profiles and a negative test now.
- The production topology for the first school is standalone: the tenant's root organization is itself the leaf with one school profile (LB-06-F07). Isolation tests use both a standalone tenant and a group tenant with two sibling leaves.
- Existing learners enter through the onboarding rows decided in LB-06-F01 (typed or pasted, no file); that path is owned by sibling features and is not specified here.
- Tenant restriction and lifting (LB-06-F10) is a separate operator operation; archive here is the inactive-tenant retention transition and deletion/return of data (LB-06-F12) stays disabled.
- The recurring correctness invariants in CLAUDE.md (service-role bypasses RLS; Decimal serializes as string; verify `@db.Date` versus `@db.Timestamptz` on the correct model; soft-delete cascades only to active memberships) are binding inputs to this feature.

## Edge Cases

- A UUID that is valid in tenant B is submitted by tenant A: `404` before any disclosure, with no existence hint.
- A row is written with `tenant_id = null` or a forged global class: rejected by constraint and by service predicate.
- A provider reference collides across two merchant accounts: both allowed; the same reference twice in one account: conflict.
- The same learner number exists in two schools of one tenant: both valid; a foreign link across them is rejected.
- A migration adds a table without `WITH CHECK`, without a needed index, or without a restore path: migration review fails.
- A JSON column stores `{"amount": ...}` or `{"status": ...}`: rejected; a versioned extension with validator and index is accepted.
- Two currencies are summed without a versioned conversion: rejected with a typed error; a Decimal string with 4 fractional digits survives round trip.
- A school crosses a DST change on the due date: civil day unchanged; instants keep their offset.
- Provisioning response is lost, then the same request and a swapped subject arrive concurrently: one aggregate, the swapped subject refused.
- A tenant is archived while a payment reconciliation is in flight: new effects are denied; the narrowly authorized reconciliation of the initiated effect proceeds.
- Archive is attempted on an active tenant: refused (forbidden edge); restore of an archived tenant preserves identities and scope.
- A learner is withdrawn with library, hostel and fee obligations: obligations remain; published academic history stays; re-entry path remains.
- A learner declines an optional exit interview: withdrawal still succeeds.
- A withdrawal reason implies misconduct: the withdrawal does not become exclusion without a separate authorized decision.
- A build with no signing, domain, provider, legal or activation receipt is labelled release-ready: rejected by the label guard.

## Success Criteria

- **SC-001**: The schema-contract check fails on 100% of a fixture set of unsupported fields, missing RLS, missing `WITH CHECK`, missing index and missing restore path, and passes the conforming fixture.
- **SC-002**: For every tenant-scoped query in the touched modules, removing the tenant, school or resource predicate fails at least one isolation anchor (mutation proof).
- **SC-003**: Decimal string, fractional boundary and multi-currency fixtures round-trip byte-identically through database, API and generated clients; mixed-currency sums are rejected 100% of the time.
- **SC-004**: Civil-date fixtures at opposite UTC offsets and across a DST transition yield identical civil days.
- **SC-005**: 50 concurrent replays of one provisioning intent produce exactly one tenant, one owner grant and one entitlement.
- **SC-006**: Withdrawal leaves 100% of financial, academic and audit rows unchanged and closes only the active memberships.

- **SC-007**: All 28 acceptance criteria owned by the five graph tasks (see Test Coverage Map) are reachable from a passing executable anchor, and a mutation that removes the guarded predicate fails that anchor.

---

## Data Ownership & Isolation

This feature defines the isolation substrate itself. The backend uses `service_role`, which bypasses RLS, so every service query contains all applicable predicates; RLS is an independent layer for subject-to-RLS roles and can never repair an unscoped backend query (CLAUDE.md rule 8; BLUEPRINT.md 2.1).

| Rule | Requirement |
|------|-------------|
| **Tenant** | Every tenant-scoped transactional row has `tenant_id`; every query predicates it from the verified principal. |
| **School (leaf)** | School/resource rows add the exact leaf organization and domain scope; sibling schools are isolated (ADR-006). |
| **Resource** | Identifiers are not authorization; foreign UUIDs and null scope are denied before disclosure. |
| **Closed catalogue** | Global, public, provisioning and control-plane tables belong to an explicit closed catalogue class with server-derived scope and independent review; omission is never a wildcard. |
| **Legacy leaf custody** | Under the CTO ruling of 2026-12-09, only `batch_operations_unscoped_legacy` and `exam_timetable_slots_unscoped_legacy` are tenant-bound store-only `CONTROL_PLANE` archives. Unknown legacy rows move atomically with original values and per-tenant count conservation before source leaves become NOT NULL; no school is guessed. Forced RLS, no client policy or privilege, service-role-only reads; any future read requires a separately reviewed tenant-wide operation. Contract and recovery: `docs/architecture/LEAF_SCOPE_LEGACY_ARCHIVES.md`; executable proofs: `scripts/migration-class.postgres.test.mjs`, `scripts/required-leaf-scope.postgres.test.mjs`. |
| **Tenant overrides** | An override is a separate scoped row; a tenant-null platform row is immutable data. |
| **Platform operations** | Provision and archive are operator-only, time-bounded, purpose-bound and audited; ordinary tenant methods cannot call them. |
| **Namespaces** | Uniqueness is scoped to the true authority namespace (tenant, school, provider account, period, operation). |
| **Delegation ceilings** | A grantor can issue only what it holds at the same scope; bootstrap-owner grant is created only by the provisioning aggregate. |
| **Denials** | Logged by operation id and scope class only, without identifiers or payloads. |

---

## Key Entities

- **PersistenceContract**: the comparison of an intended entity with Prisma model, ordered migration and DTO/OpenAPI, with status `IMPLEMENTED` or `PROPOSAL`.
- **ScopeClass**: `TENANT`, `SCHOOL`, `RESOURCE` or a closed catalogue class (`PLATFORM_CATALOGUE`, `PROVISIONING`, `CONTROL_PLANE`).
- **Money / CivilDate / Instant**: value types with exact decimals plus currency, school-local civil day, and offset-bearing instant.
- **Namespace**: authority scope for uniqueness (tenant, school, provider account, period, operation).
- **JsonExtension**: a versioned validated JSON column with validator, index/query plan and migration cases.
- **Migration**: ordered timestamped change with preconditions, backfill, validation query, RLS policies, indexes and a restore or forward-recovery plan.
- **TenantProvisioningIntent**: idempotent provisioning request with state (`PENDING`, `COMMITTED`, `ABANDONED`, `FAILED`) and recovery owner.
- **Tenant / Organization (root, leaf) / SchoolProfile / Principal / BootstrapOwnerGrant / Entitlement**: the provisioned aggregate.
- **TenantLifecycleTransition**: versioned transition (`PENDING`, `ACTIVE`, `RESTRICTED`, `ARCHIVED`, ...) with actor, reason, effective time and dependent behaviors.
- **TenantConfigVersion**: versioned tenant override over an immutable platform catalogue row.
- **EnrolmentExit**: withdrawal transition with effective time, reason code, optional reason text and the list of closed memberships.
- **ReleaseLabel**: a claim (`LOCAL_GREEN`, `RELEASE_READY`, `PRODUCTION_COMPLETE`) bound to required receipts.

---

## API Requirements

Most requirements here are cross-cutting guarantees checked by tests and CI and have no endpoint. The lifecycle operations are NestJS-only, class-validator DTOs, OpenAPI documented, require `Idempotency-Key`/`intent_id`, lists capped at 100 (default 25, keyset), `401`/`403`/`404` per the isolation rules, `409` for state or version conflicts and `422` for invalid profile input.

| Method | Path | DTO | Result | Authorization predicate |
|--------|------|-----|--------|--------------------------|
| `POST` | `/platform/tenants/provision` | `ProvisionTenantDto {provider_subject_proof, country_code, institution_type, legal_ack, topology: STANDALONE\|GROUP, intent_id}` | `201 ProvisionResultDto {tenant_id, organization_ids[], state}` or `200` replay | platform operator capability `tenant.provision` (BFF-verified subject); caller cannot set role or subject |
| `GET` | `/platform/tenants/provision/{intentId}` | none | `200 {state, recovery_hint}` | same operator; or the subject owner during recovery |
| `POST` | `/platform/tenants/{id}/archive` | `ArchiveTenantDto {reason, effective_at, intent_id}` | `200 TenantLifecycleDto` | operator capability `tenant.archive`; forbidden from `ACTIVE` |
| `POST` | `/platform/tenants/{id}/restore` | `RestoreTenantDto {reason, intent_id}` | `200` | operator capability `tenant.restore` |
| `PUT` | `/settings/tenant-config/{key}` | `PutTenantConfigDto {value, base_version, intent_id}` | `200 TenantConfigVersionDto` | tenant+school scope; capability `settings.config.write`; never writes the platform catalogue |
| `POST` | `/enrollments/:id/withdraw` (existing route in `enrollments-mutations.controller.ts`, extended; no second withdrawal route is created) | `WithdrawEnrollmentDto` extended to `{effective_at, reason_code, reason_text?, intent_id}` (today it carries `reason` only) | `200 EnrolmentExitDto {closed_memberships[], retained_history[]}`; replay of the same `intent_id` returns the same body | capability `enrolment.withdraw` at the learner's leaf school; tenant plus leaf plus enrolment resource predicate (today the handler predicates `tenant_id` only and is gated by the `ADMIN` role label, both of which this feature replaces) |
| `GET` | `/enrollments/:id/exit` (new) | none | `200 EnrolmentExitDto` | Existing `enrolment.read` label admission and its scope unchanged; additionally a live `BP-PROGRESSION-WITHDRAW-001` grant admits only its own effect read-back in granted schools (INV-AUTHZ-046), never impersonation; outside-school enrolment answers opaque 404 |
| `POST` | `/enrollments/batch-withdraw` (existing, `enrollments-bulk.controller.ts`) | - | - | Not part of `BP-PROGRESSION-WITHDRAW-001` (one enrolment per transition) and not enabled by FIRST_SCHOOL_PORTAL_V1: it MUST be denied at the server by release admission, absent from navigation and OpenAPI discovery for the profile, and may return only through a later profile that applies this same per-enrolment contract to every item |

Rate limits: provisioning 5/min per operator; archive/restore 5/min; withdraw 60/min per principal; config write 30/min per principal; each is a named `@Throttle` keyed on the verified principal plus tenant with counters in the shared `PostgresThrottlerStorage`, failing closed when the store is unavailable (SECURITY_SPEC 1.2; values provisional until the LB-34 measurement). Cross-cutting checks (schema contract, namespace, JSON boundary, money, civil date, RLS) are exposed as internal verification functions and CI gates, never as HTTP routes. Learner onboarding, grading and finance endpoints are owned by their features and inherit these rules.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal only (React 18 + MUI v7). Operator screens live under `/platform/*`; school screens under `/portal/*`. No native screen in this feature.

- **Provisioning status** (operator): intent state chip (`PENDING`, `COMMITTED`, `ABANDONED`, `FAILED`) with the recovery hint; "Retry" resends the same intent. States: loading, empty, error, denied, offline ("Online required").
- **Tenant lifecycle** (operator): current state, allowed next transitions only (forbidden edges are not shown), reason and effective-time fields, confirmation dialog that restates "no data is deleted".
- **Withdraw learner** (school administrator): effective date picker (school-local civil date), reason code select, optional reason text with a help line that it is optional, list of memberships that will close and a note that fees, grades and records are kept; result screen lists closed memberships and retained history.
- **Money and date display**: amounts always show currency; dates show the school civil date; no screen formats a Decimal string through a float.
- **Accessibility**: WCAG 2.2 AA; confirmation dialogs trap and return focus; status not color-only; the date picker is keyboard operable and labelled with the school timezone.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Every new table is created only by `supabase/migrations/YYYYMMDDHHMMSS_*.sql` with `tenant_id`, RLS enabled, `USING` and `WITH CHECK` policies exercised under a non-bypass role, indexes for each access path, and a backup/restore or forward-recovery plan (BP-BLUEPRINT-0037-AC-001). Unique constraints are scoped to the true namespace.

| Structure | Columns and constraints |
|-----------|-------------------------|
| `tenant_provisioning_intents` (provisioning class) | `intent_id` unique, `provider_subject_hash`, `state`, `tenant_id?`, `expires_at`, `recovery_owner`; unique on subject plus intent; no privileged role column |
| `tenant_lifecycle_transitions` (control-plane class) | `tenant_id`, `from_state`, `to_state`, `actor`, `reason`, `effective_at`, `intent_id`; unique (`tenant_id`, `intent_id`); check constraint on allowed edges; append-only (UPDATE/DELETE refused by trigger) |
| `tenant_config_versions` | `tenant_id`, `organization_id`, `key`, `value jsonb` (validated extension), `version`, `effective_from`; unique `(tenant_id, organization_id, key, version)`; platform catalogue is a separate immutable table without tenant data |
| `enrolment_exits` | `enrolment_id`, `tenant_id`, `organization_id`, `effective_at`, `reason_code`, `reason_text?`, `closed_membership_ids[]`, `intent_id`; unique on `(enrolment_id)` for the active exit; history append-only |
| `membership_end_events` | `tenant_id`, `organization_id`, `exit_id` (FK to the same tenant's `enrolment_exits`), `membership_kind` (enrolment, bed, transport), `membership_id`, `ended_at`, `reason_code`; one row per closed membership; unique (`exit_id`, `membership_kind`, `membership_id`); append-only |
| `release_labels` (build metadata) | claim, required receipt ids, present receipt ids; constraint that `RELEASE_READY` requires all receipts |

Money columns use `Decimal` with an explicit currency column and never `float`; Prisma `Decimal` serializes as a JSON string and every client parses it as a decimal. Civil dates use the `@db.Date` type, instants `@db.Timestamptz`; verify the type on the correct Prisma model (not a same-named column elsewhere) before writing any date predicate. JSON is allowed only for validated versioned extensions (`value jsonb` with a schema and index plan); status, authority, amounts and queried relationships are typed columns. The extensions are named here and nowhere else admits one: `tenant_config_versions.value`, and, for self sign-up and its trial, version 1 of `school_signup_commits.result`, `school_trial_lifecycle.policy`, `signup_safeguard_audit.details`, `signup_safeguard_policies.data`, `signup_safeguard_registrations.checkpoint` and `commercial_policy_drafts.terms`.

---

## Security, Privacy & Offline

| Threat | Control |
|--------|---------|
| IDOR via valid foreign UUID or null tenant | Tenant and leaf predicates in every query; `NOT NULL` and check constraints; subject-to-RLS paths deny independently. |
| Privilege injection at provisioning (caller-selected owner or role) | Role and owner derived server-side; subject proof verified by BFF; no role field in the DTO. |
| Duplicate or half-authorized aggregate | One transaction for tenant, root/leaf, principal, grant and entitlement; unique intent; recovery state. |
| Tenant override contaminating platform data | Separate immutable catalogue; override rows tenant-scoped; null scope cannot select an override. |
| Silent money/currency or date corruption | Decimal strings; mixed-currency rejection; civil-date type separation. |
| Migration without RLS or restore path | Migration review gate with fixtures; policies tested under non-bypass roles. |
| Cached authority offline | Server revalidates every effect; local state never grants. |
| Mislabelled release | Label guard requires receipts. |

**PII classes**: provider subject, principal and owner identity, learner enrolment and withdrawal reasons (may reveal sensitive circumstances; optional and minimal). **Audit events** (atomic with the write): `tenant.provisioned`, `tenant.provision.abandoned`, `tenant.archived`, `tenant.restored`, `tenant.config.changed`, `enrolment.withdrawn`, `isolation.denied`. **Offline**: online-only for the first profile; for later profiles, local copies are partitioned, never authority, and a withdrawal or provisioning is never replayed from a device queue without server revalidation.

---

## Non-Functional Requirements

Provisional targets, frozen from measurement per OWNER-UX-001 (not waivers):

| Area | Requirement |
|------|-------------|
| Latency (p95) | provisioning commit <= 1.5 s; archive/restore transition <= 800 ms (excluding async job drain); withdraw <= 500 ms; config write <= 300 ms. |
| Size | lists <= 100 rows; withdrawal response <= 20 KB. |
| Portal budget (2-3 GB RAM Android, 3G-class link) | operator and withdrawal routes code-split, <= 50 KB gzip each; interactive within the frozen LB-24 budget. |
| Scale | provisioning dozens per day; per school 1,500 enrolments with up to 3 memberships each; withdraw touches only active memberships using indexed predicates; migrations run with bounded locks (statement timeout) on tables up to millions of rows. |
| Concurrency | 50 concurrent replays of one intent: one aggregate; concurrent config writes serialize on `(key, base_version)` with `409`. |
| Availability, RPO/RTO | RTO 4 h and RPO 24 h (OWNER-OPS-001); archive/restore exercised in the staging restore drill; provisioning state is durable before acknowledgement. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | school timezone and calendar are versioned data; names and reasons accept any script; currency is explicit; no client-local midnight. |
| Accessibility | WCAG 2.2 AA. |
| Retention | withdrawal never deletes financial or academic history; archive preserves data; deletion is a separate disabled operation (LB-06-F12). |

---

## Observability & Operations

- **Logs** (redacted): operation id, `intent_id`, tenant, school, state transition, constraint or predicate that denied; never provider subject, names or amounts.
- **Metrics**: `tenant_provision_total{state}`, `tenant_provision_abandoned_age_seconds`, `isolation_denied_total{table}`, `migration_review_failures_total`, `money_currency_mix_rejected_total`, `enrolment_withdrawn_total`, `tenant_archive_blocked_effects_total`.
- **Traces**: provisioning transaction with child spans per write; withdraw with child spans per closed membership.
- **Alerts and SLO**: page on any orphan tenant (no owner or no leaf) older than its provisioning intent's `expires_at` (provisional default 24 h after the intent is created, set per environment and recorded in the profile) and on any cross-scope read detected by canary tests; ticket on abandoned provisioning older than expiry; availability signals inherit the critical-journey definition.
- **Audit**: events listed under Security, atomic with writes; platform-operator operations audited with separate authority review.
- **Runbook**: stuck provisioning; archive/restore; wrong withdrawal (correction appends a linked fact); failed migration; RLS drift.
- **Support tooling**: operator sees ids and states only; no routine access to school content (LB-06-F09 option A).

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation and recovery |
|---------|-----------|------------------------|------------------------------|
| Lost response on provisioning | client timeout | "Not confirmed. Retry resolves the same request." | Same `intent_id` returns the committed aggregate or its state. |
| Failure after provider identity, before application commit | intent state `PENDING` | "Setup is pending and can be resumed." | Retry completes one aggregate; expiry job abandons and cleans safely. |
| Concurrent/duplicate bootstrap or swapped subject | unique intent and subject binding | Refused | No second tenant or owner. |
| Injected failure at any provisioning write | transaction abort | Retryable error | No orphan or privileged caller-selected subject; retry returns one coherent bootstrap. |
| Archive while jobs/sessions run | lifecycle check at effect time | New effects denied | Pending recovery and audit are preserved; initiated reconciliations continue narrowly. |
| Withdraw interrupted | transaction | Retry shows the same outcome | One exit row; memberships closed once; history untouched. |
| Withdrawal reason or date wrong | user report | Correction available | Append a linked correction; prior facts remain. |
| Migration failure mid-way | migration runner | Deployment blocked | Forward-recovery or documented restore; mixed old/new compatible. |
| RLS policy drift | scheduled policy test | Alert | Reapply policy migration; backend predicates already protect the canonical path. |
| Cached offline authority conflicts | reconnect revalidation | Local copy marked stale | Server state wins; intent preserved if still lawful. |
| Worker death during async archive drain | lease expiry | None | Another instance claims the expired generation and completes once. |

---

## Rollout, Migration & Feature Flags

- **Gating**: provisioning, withdraw and tenant-config operations have catalogue operation ids assigned by LB-09; `BP-TENANT-PROVISION-001` and `BP-PROGRESSION-WITHDRAW-001` are list A rows of FIRST_SCHOOL_PORTAL_V1; `BP-TENANT-ARCHIVE-001` is list C (disabled and absent). Cross-cutting checks run in CI for every profile.
- **Migration order (expand/contract)**: (1) add new tables and constraints in expand mode with `NOT VALID` where legacy rows need classification; (2) classify and reconcile invalid legacy rows (tenant-bounded, resumable, idempotent backfill, never guessing currency, timezone, identity, relationship or authorization); (3) validate constraints; (4) switch services; (5) drop old shapes only after proof that no admitted artifact needs them. Each migration lists preconditions, validation query, restore path and bounded lock time.
- **Import**: existing learners and legacy tenants are reconciled by the onboarding path of LB-06-F01 and a tenant-bounded backfill report; no automatic guesses.
- **Flag and kill switch**: per-operation profile flag; emergency disable stops new provisioning and archive effects (`BP-RELEASE-RECOVERY-001`) without destroying data.
- **Rollback**: redeploy the prior compatible artifact; new tables remain (additive); in-flight provisioning intents remain visible and resumable.

---

## Dependencies, Risks & Open Questions

**Upstream/downstream**: every domain feature depends on this substrate. Closest siblings: [Feature 36 — Tenancy Lifecycle](feature-36-tenancy-lifecycle.md), [Feature 37 — Tenant Isolation](feature-37-tenant-isolation.md), [Feature 15 — Durable Process](feature-15-durable-process.md) (audit atomicity, jobs, release activation), [Feature 22 — Learner Membership](feature-22-learner-membership.md) (enrolment and withdrawal), [Feature 11 — Country Profiles](feature-11-country-profiles.md) (country at provisioning, tenant config), [Feature 31 — Record Boundaries](feature-31-record-boundaries.md).

| Risk | Mitigation |
|------|------------|
| Legacy rows violate new constraints | `NOT VALID` then reconcile then validate; tenant-bounded resumable backfill. |
| RLS policy tests pass under a bypass role | Tests run under the exact non-bypass role; mutation removes `WITH CHECK`. |
| Prisma schema and migration history disagree | Production Prisma schema and migration history must agree; the schema-contract check runs in CI. |
| TypeScript client projection is not freshness-gated (BLUEPRINT.md 2.14 says current evidence covers the Dart projections only) | Include TS regeneration in the freshness gate for touched DTOs; verify during D3. |
| Over-broad closed catalogue class | Each class has a named owner and independent review. |

| Open question | Owner | Due |
|---------------|-------|-----|
| Do group tenants appear in the first profile (only standalone is production, LB-06-F07)? | Owner (LB-06-F07 decided: standalone) | decided; group shape tested only |
| Retention windows and deletion plan for archived tenants | Counsel and owner (LB-08, LB-06-F12) | 2026-11-13 matrix |
| Which native distribution channels (if any) are in a later profile? | Owner | after first profile |

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **STRUCT-CLOSED-CLASS** (DECIDED). Approve feature 14's closed catalogue class vocabulary for tables without tenant_id, and classify the control-plane tables proposed by features 35, 40 (ux_evidence_records), 61 (census evidence), 69 (lms_measurement_evidence) and 79 (three header/CSP tables). **Decided value:** Approve exactly three closed classes: PLATFORM_CATALOGUE (global reference data, read-only to tenants), PROVISIONING (tenant creation/activation control records, operator-only) and CONTROL_PLANE (release, evidence and security-operation records, release-tooling or operator write role only, no tenant route). Every such table must declare its class in the migration header and in docs/database-schema.md, name an owner, carry server-derived scope, enable RLS with deny-by-default for tenant roles, and pass an independent authorization review before its first migration; omission of tenant_id without a declared class fails review. Classifications: ux_evidence_records CONTROL_PLANE (release-tooling write only); lms_measurement_evidence CONTROL_PLANE; feature 79 tables CONTROL_PLANE; feature 35 uses signed files for the first profile (no table); feature 61 census evidence stays in the repository as content-addressed files until a later profile needs a table. **Addition (CTO decision 2026-11-27 under owner delegation; independent review: the gate 73 verifier):** a fourth closed class IDENTITY_CONTROL_PLANE: authentication-ceremony and credential-binding state; written and read only by the backend through the service role; no tenant route; no access for the anon or authenticated roles. It is checked, not only named: gate [73] (`scripts/check-migration-review.mjs`) accepts it only when, in the replayed schema, row level security is enabled, no policy admits a row to anon, authenticated or public, no GRANT gives those roles a privilege on the table, and `scripts/migration-rls-control-plane-allowlist.json` lists the table with the same class; otherwise the table fails with IDENTITY_CLASS_EXPOSED or SCOPE_INVALID. Classifications: auth_abuse_budgets, auth_ceremonies, auth_ceremony_effects, auth_ceremony_events, auth_mfa_code_receipts, auth_mfa_elevations (owner: feature 05), bff_ceremony_attempts, bff_ceremony_failures, bff_ceremony_links, mfa_factor_bindings (owner: feature 42).
- **DC-4** (DECIDED). Consistency-pass change 4: CONTROL_PLANE_GLOBAL folded into feature 14's class vocabulary. **Decided value:** Confirmed. CONTROL_PLANE_GLOBAL is retired as a name; every former use is CONTROL_PLANE under STRUCT-CLOSED-CLASS.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-RETENTION** (DECIDED-PENDING-EVIDENCE). Retention and legal-hold periods across 40+ specs (audit facts, operational logs, files, messages, tickets, membership history, reading history, visitor/round/incident evidence, archived tenants, events, receipts, job rows, error reports, signals, outbox payloads, consumed-invitation hashes). **Decided value:** Counsel sets every period in the LB-08 matrix; no retention period is defaulted in code (convention 14) and nothing is collected for real before the matrix exists. Provisional planning targets handed to counsel as the brief: platform audit facts and denial facts referencing restricted domains never shorter than the longest case retention the matrix sets (feature 10); visitor entries and round observations 12 months, incident evidence per matrix with legal hold (feature 33); non-financial provider receipts 13 months, financial receipts kept with the financial record they settle (feature 55); job rows 30 days completed and 90 days failed/blocked/cancelled with payloads nulled at completion (feature 95); backend error reports at most 30 days (LB-26, feature 83); event feed: no promised horizon, full resync beyond the watermark (feature 26); tertiary signal/evidence per feature 85 NFR; archived-tenant deletion after confirmed data return within counsel's period, with backup age-out shorter than the deletion promise or purge-on-request (LB-06-F12, LB-08-RIGHTS-INCIDENT). Every implementation reads the period from a versioned policy row and refuses to purge or to promise retention when the row is absent. Evidence that changes it: counsel's signed matrix (draft 2026-11-13, final 2026-11-27).
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-14-3** (DECIDED). Which native distribution channels are in a later profile? **Decided value:** None in the first profile (portal-only). A native profile names its channels (Play Store first, per mandate D3.6) when scheduled.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

Test pyramid for this feature. Every acceptance criterion has at least one executable anchor (see Test Coverage Map and `features/anchors/BPA-DOMAIN-PERSISTENCE.json`); an anchor is re-pointed to an existing test only when that test is shown to prove the criterion.

| Layer | What is proven here | Where | Canonical check |
|-------|--------------------|-------|-----------------|
| Unit | D2 helpers: persistence-contract comparer, scope-class catalogue validator, JSON-extension validator, release-label guard; Decimal and civil-date helpers; DTO specs for provisioning, archive, config and withdraw bodies. | D2 policy-helper spec; DTO specs; pure helpers | `pnpm --filter backend test -- <file>` |
| Integration (real PostgreSQL) | Real-PostgreSQL cases: RLS policies (`USING` and `WITH CHECK`) under a non-bypass role; unique intent and namespace constraints; check constraints on lifecycle edges; transactional rollback with injected failure at each provisioning write; withdrawal closing only active memberships; migration with `NOT VALID` then validate; Decimal string round trip; DST civil-day cases. | D3 service specs plus the Docker-backed canonical run | `node scripts/canonical-backend-verification.mjs run` |
| Contract (OpenAPI / generated clients) | Every new or changed operation appears in `backend/openapi.json`; the TypeScript and Dart projections regenerate with no unexplained diff; a DTO change without regeneration fails. | `backend/openapi.json`, `packages/shared`, `packages/dart-sdk` | `npm run swagger:export` and the `openapi-freshness` CI gate |
| End-to-end (Playwright) | Playwright (Chromium, staging) for the two enabled rows: operator provisions the one tenant and recovers a lost response; school administrator withdraws a learner and sees retained history. | `apps/portal/e2e` (only when the operation is enabled in a profile) | `pnpm --filter @brightpath/portal exec playwright test --project=chromium <spec>` |
| Device (Flutter integration) | Not applicable in the first profile (online-only, no native screen); cached-authority revalidation is covered by a Dart unit test in the offline features when those profiles are enabled. | `apps/flutter/integration_test` | `cd apps/flutter && flutter test integration_test` |
| Load / performance | k6: 50 concurrent replays of one provisioning intent; 60 concurrent withdrawals on distinct enrolments; migration lock-time measurement on a representative-size table; thresholds from Non-Functional Requirements. | k6 scripts under `k6/` or `load-tests/` | `k6 run <script>`; thresholds frozen from LB-24 measurement |
| Security (authz, IDOR, isolation negatives) | IDOR with foreign UUID, null scope and forged global class; privilege injection at provisioning; override contamination of the catalogue; RLS absence fixture; mixed-currency sum; label-guard bypass attempt. | D5 acceptance spec plus D3/D4 negative cases | canonical backend run; pentest profile on a non-production target only |

**Coverage and mutation expectations**

- Mutation targets: drop the tenant predicate; drop the leaf predicate; remove `WITH CHECK`; allow float parse of a Decimal string; use client-local midnight for a civil date; let an override write the catalogue; let provisioning accept a caller-selected role; let withdrawal delete a settlement. Each must fail a named anchor.
- Coverage: touched files meet 99/99/99/81; migration review fixtures count as tests of the review gate.
- Every authorization predicate (tenant, school, resource, relationship, capability) has a negative test that fails when the predicate is removed; a superset test never clears an adverse module on its own.
- Every status-code and error-code branch named in API Requirements has a test; error codes are registered in `ErrorCode` before use.

**Gates that must pass before the feature is reported done**

1. `docker info` shows a live daemon (a dead daemon makes the backend run exit 0 with an empty log); then `node scripts/canonical-backend-verification.mjs run` followed immediately by `... check`. Coverage gate 99/99/99/81 (lines/statements/functions/branches).
2. `bash scripts/ci-local-gates.sh` including the `tsc` gate (ts-jest is transpile-only, so unit tests do not catch deploy-build type errors) and the structural gates (god-file caps: service <= 200 lines, controller <= 150, portal src <= 300, Flutter lib <= 200).
3. OpenAPI freshness: `cd backend && npm run swagger:export`, then regenerate the TypeScript and Dart projections through the pinned scripts and review the whole diff (CI gate `openapi-freshness`).
4. Semgrep invariants ratchet: `bash scripts/semgrep-invariants-ratchet.sh` (finding count may not exceed `.semgrep-baseline`).
5. Portal (when a portal file changes): `pnpm --filter @brightpath/portal test` and the type check of every touched portal file.
6. Specification contract: `python3 -B features/check_specs.py <repo-root> BPA-DOMAIN-PERSISTENCE` exits 0.
7. Mutation proof recorded per guard (revert the guard, watch the anchor fail, restore, watch it pass) and the round entry in `scripts/masterpiece/state.json` carries the `spec_clauses` the feature satisfies.

---

## DevSecOps & Supply Chain

**STRIDE per operation**

| Operation | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|-----------|----------|-----------|-------------|------------------------|-------------------|------------------------|
| Provision tenant | Forged provider subject: BFF-verified proof bound to the intent | Caller-selected role: no such field; server derives | Operator denies action: audit with intent id | Subject hash only in logs | Provisioning flood: 5/min | Privilege injection: unit and race tests |
| Archive / restore tenant | Operator impersonation: MFA and operator capability (LB-06-F08) | Skipping states: edge check constraint | Disputed archive: audit with reason | Archived data exposure: access suspended | Mass archive: rate limit | Ordinary tenant calls archive: separate purpose-bound capability |
| Write tenant config | Forged tenant: JWT only | Writing the catalogue: separate immutable table | Disputed change: versioned history | Leak across tenants: scope predicate | Config flood: rate limit | Tenant-null override: cannot select |
| Withdraw enrolment | Forged enrolment id: resource predicate | Deleting history: append-only facts | Admin denies withdrawal: audit | Reason text leak: minimal optional, excluded from logs | Bulk withdraw flood: 60/min | Auto-exclusion from allegation: separate authorized decision |

**OWASP mapping**

- ASVS V4 access control (V4.2 operation level), V5 validation (Decimal/date parsing), V8 data protection, V14 configuration (migrations, RLS).
- API Top 10 2023: API1 BOLA, API3 property-level authorization (no role/owner fields), API5 function-level authorization (operator operations), API8 security misconfiguration (RLS/migrations).

**SAST / DAST / Semgrep**

- Semgrep invariants touched: tenant/school predicate rule, unchecked-write rule; add rules against `parseFloat` of Decimal strings, against `new Date()` midnight use for civil dates, and against JSON columns named status/amount/role (ratcheted via `.semgrep-baseline`).
- Migration lint in CI: new `CREATE TABLE` must enable RLS and include `tenant_id` or a declared closed catalogue class.

**Secrets, dependencies and release integrity**

- No secret in code, tests, fixtures, logs or OpenAPI examples; test identities are isolated fixtures (INV-SEC rules). Keys and tokens live only in the matching secret store and rotate on the OPS-KEYS-001 cadence; this feature adds no new secret class unless stated in the feature-specific bullets above.
- No new runtime dependency is expected. If one is proposed it needs a recorded licence check, maintenance status, CVE review against the CVE policy, an exact pinned lockfile entry, and an SBOM line (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`); the portal uses MUI only (no Tailwind), and no WebView or desktop Flutter target is added.
- SBOM and signed release: the change ships inside the exact artifact set bound by the release manifest (ADR-007); it adds no unsigned artifact, and a disabled operation is absent from the artifact (LB-06-F15).
- Least privilege: backend `service_role` is used only through tenant/school/resource-scoped queries; any new database role or grant is listed in the migration and reviewed; browser code receives no provider token (ADR-005).

---

## Code Quality & Consistency

**Layering**: controller (thin; DTO validation by class-validator, capability guard, idempotency interceptor, throttler) -> service (business rules, explicit tenant+school+resource predicates, transaction) -> helper (pure or query helpers, uncapped files named `*-helper.ts` / `*.helper.ts` / `*-guard.ts`). Errors are thrown as `DomainException` with a registered `ErrorCode` (DOMAIN.CATEGORY.SPECIFIC) and rendered through the shared exception filter; no ad-hoc error shapes.

**Reuse (do not re-implement)**

- `common/provisioning-saga.helper.ts`, `common/organization-scope.helper.ts`, `common/organization-tenant-guard.ts`, `common/natural-key-lock.helper.ts`, `common/exact-money.decorator.ts`, `common/canonical-currency.decorator.ts`, `common/utc-calendar-day.ts`, `common/tenant-timezone.util.ts`, `common/applied-schema-contract` helpers, `common/guards/release-admission.guard.ts`, `common/guards/subscription.guard.ts`.
- `student-soft-delete.helper.ts` (active-membership cascade) as the withdrawal cascade seed.
- `common/errors` (`DomainException`, `ErrorCode`), `common/filters`, `common/interceptors/idempotency.interceptor.ts`.

**Conventions**

- Names follow the sibling modules; files stay under the god-file caps (extract rather than grow); generated files (`apps/portal/src/integrations/supabase/*`, `supabase/config.toml`, generated OpenAPI clients) are never hand-edited.
- Migrations: `YYYYMMDDHHMMSS_description.sql`, RLS on, `tenant_id` on tenant-scoped tables; no schema change outside `supabase/migrations/`.
- Web uses MUI v7 with `sx` or `styled()` only; Flutter (if ever added) uses Material 3/Cupertino; no cross-surface code sharing beyond generated contracts.
- Files in `backend/src/common` are shared by every module: changes keep exported signatures backward compatible and add tests in the same file family.

**Consistency with sibling features**

- Same append-only history pattern as [Feature 16 — Employment Protected Decisions](feature-16-employment-protected-decisions.md) and [Feature 10 — Counseling](feature-10-counseling.md).
- Audit atomicity and durable jobs come from [Feature 15](feature-15-durable-process.md); this feature supplies the schema and scope rules that feature relies on.

---

## UX Content, Design System & Accessibility

The two user-visible journeys here (operator provisioning and school withdrawal) are rare and consequential; the interface must make state, retained history and recovery obvious and never imply that data is deleted.

**Design system and information architecture**

- Navigation: operator screens under `Platform > Tenants`; school screen under `Students > Enrolment > Withdraw`.
- Components: MUI `Stepper` for provisioning status, `Dialog` confirmation, date picker labelled with the school timezone, `Alert` for retained-history notice; shared theme tokens.
- Patterns: forbidden transitions are not shown; confirmations restate effect and reversibility.

**Copy and microcopy** (plain language; every error says what happened and what to do next; never blames the user)

| Situation | Copy |
|-----------|------|
| Provisioning pending | "Setup is not finished yet. You can safely try again; it will not create a second school." |
| Withdraw confirm | "This ends the active enrolment on the date you choose. Fees, grades and records are kept." |
| Reason optional | "Reason (optional). Share only what is needed." |
| Archive note | "Archiving pauses access. No data is deleted, and it can be restored." |
| Offline | "You are offline. Nothing was saved." |
| Denied | "You do not have access to this page." |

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

- **Data classes and minimisation**: provider subject, principal and owner identity, tenant and school profile, enrolment and withdrawal records (reason optional and minimal), configuration values. Financial and academic history is retained by design.
- **Lawful basis and consent**: school as controller under the LB-08 matrix; withdrawal reasons are optional and minimized; no consent flow added.
- **Retention and deletion**: withdrawal never deletes history; archive preserves; tenant deletion and data return are separate disabled operations with tombstone ledger (LB-06-F12) pending counsel matrix.
- **Subject access and export**: unaffected; retained history stays exportable under the future export operations.
- **Cross-border transfer**: regions per LB-08 transfer analysis; the provisioning aggregate records the chosen region as configuration, not as a default.
- **Processor obligations**: Supabase (PostgreSQL, Auth) and Vercel under the data-processing addendum; no new subprocessor.
- **Audit trail**: events under Security; operator access to platform operations is audited and reviewed by a separate authority.
- **Links**: LB-08, LB-06-F07, LB-06-F10, LB-06-F12, OWNER-OPS-001-TARGETS (RTO/RPO).

---

## Documentation & Support

Updated in the same change set (a feature is not done while any item is stale):

- `docs/database-schema.md` and `docs/DATABASE_GOVERNANCE.md`: scope classes, RLS and migration checklist.
- `docs/architecture/MULTI_TENANCY.md`: provisioning aggregate and lifecycle edges.
- `docs/architecture/ROUTE_CLASSIFICATION.md`: operator routes under `/platform/*`.
- `docs/admin-guide.md`: withdraw-a-learner guide and what is retained.
- `docs/LAUNCH_RUNBOOK.md`: provisioning recovery and restore drill steps.
- `docs/incident-response.md`: RLS drift and orphan-tenant runbooks.
- `backend/openapi.json` and the Swagger summaries/descriptions for every operation; error codes listed per operation.
- Release notes entry that states the profile status truthfully (disabled/absent versus enabled) and never claims capability the profile does not enable.

---

## Blueprint Reconciliation

BLUEPRINT.md chapter 2 defines semantic boundaries and states that Prisma schema, reviewed migrations, DTOs and generated OpenAPI are the authoritative evidence for storage shape, which "do not by themselves prove handler behavior, product approval, release admission or live deployment". 2.1 lists the persistence invariants, 2.2 the tenant and organization topology, 2.13 migration discipline and 2.14 acceptance evidence; 3.1 to 3.7 define leaf topology, atomic provisioning and tenant lifecycle; 7.6, 17.3, 20.2 and the withdrawal process define exit; 1.9 and the native architecture table define distribution evidence. PRODUCT_SPEC converts these into thirteen rows.

### BLUEPRINT.md spans behind this feature

| Candidate | Requirements | BLUEPRINT.md lines and heading | Reviewed outcome |
|-----------|--------------|--------------------------------|------------------|
| `BP-CAND-0028` | `BP-NATIVE-DISTRIBUTION-001` | L330-334 (1.9 Production evidence and ownership) | Engineering progress never fabricates external authority. |
| `BP-CAND-0029` | `BP-BLUEPRINT-0029-001` | L339-346 (2. Canonical Domain & Persistence Model) | Semantic requirements do not create a competing persistence schema. |
| `BP-CAND-0030` | `BP-BLUEPRINT-0030-001` | L349-351 (2.1 Persistence invariants) | Local data supports work without granting shared authority. |
| `BP-CAND-0031` | `BP-BLUEPRINT-0031-001` | L352-357 (2.1 Persistence invariants) | Identifiers and missing tenant fields never bypass isolation. |
| `BP-CAND-0032` | `BP-BLUEPRINT-0032-001` | L365-366 (2.1 Persistence invariants); L2027-2030 (9.1 Exact-money and ledger invariants); L2633-2635 (12.3 Localization and cultural fit) | Money preserves exact amount and currency across surfaces. |
| `BP-CAND-0033` | `BP-BLUEPRINT-0033-001` | L367-369 (2.1 Persistence invariants); L2631-2632 (12.3 Localization and cultural fit) | Civil dates remain stable across device timezones and DST. |
| `BP-CAND-0034` | `BP-PROGRESSION-WITHDRAW-001` | L370-373 (2.1 Persistence invariants); L2049-2051 (9.1 Exact-money and ledger invariants) | Corrections and soft deletion preserve retained history. |
| `BP-CAND-0035` | `BP-JSON-EXTENSION-BOUNDARY-001` | L374-376 (2.1 Persistence invariants) | Extensible JSON cannot hide authorization or core relational state. |
| `BP-CAND-0036` | `BP-BLUEPRINT-0036-001` | L377-379 (2.1 Persistence invariants) | Uniqueness and foreign references respect real authority namespaces. |
| `BP-CAND-0037` | `BP-BLUEPRINT-0037-001` | L380-383 (2.1 Persistence invariants) | New tables have recoverable migrations and independent RLS protection. |
| `BP-CAND-0038` | `BP-TENANT-PROVISION-001` | L386-390 (2.2 Tenant and organization topology); L648-653 (3.1 Tenant and leaf-school topology) | Each school has one independently authorizable leaf/profile pair. |
| `BP-CAND-0039` | `BP-TENANT-CONFIG-VERSION-001` | L391-396 (2.2 Tenant and organization topology) | Tenant configuration is versioned without tenant-null overrides becoming global. |
| `BP-CAND-0040` | `BP-TENANT-ARCHIVE-001`, `BP-TENANT-PROVISION-001` | L397-401 (2.2 Tenant and organization topology) | Provisioning and support access retain explicit separate authority. |
| `BP-CAND-0084` | `BP-TENANT-PROVISION-001` | L720-725 (3.4 Atomic tenant provisioning); L902-907 (Registration Flow for School Owner (Tenant Creation)) | Tenant bootstrap creates one coherent minimum authority aggregate. |
| `BP-CAND-0085` | `BP-TENANT-PROVISION-001` | L726-731 (3.4 Atomic tenant provisioning); L912-915 (Registration Flow for School Owner (Tenant Creation)) | Provisioning retries and abandoned attempts remain visible and safe. |
| `BP-CAND-0092` | `BP-TENANT-ARCHIVE-001` | L773-777 (3.7 Tenant lifecycle) | Tenant lifecycle is a versioned set of deliberate transitions. |
| `BP-CAND-0103` | `BP-TENANT-PROVISION-001` | L881-888 (4.2 User Registration & Onboarding) | Registration is recoverable server-authorized state, not client write choreography. |
| `BP-CAND-0105` | `BP-TENANT-PROVISION-001` | L898-901 (Registration Flow for School Owner (Tenant Creation)) | Tenant creation validates explicit profile inputs under one intent. |
| `BP-CAND-0210` | `BP-PROGRESSION-WITHDRAW-001` | L1764-1770 (7.6 Progression, completion and exit) | Progression is a reasoned human decision with appeal and retained history. |
| `BP-CAND-0213` | `BP-PROGRESSION-WITHDRAW-001` | L1787-1792 (7.6 Progression, completion and exit) | Withdrawal minimizes disclosure and separates involuntary exclusion. |
| `BP-CAND-0467` | `BP-TENANT-PROVISION-001` | L3782-3788 (17.2 Tenant bootstrap, identity and invitation) | Provision tenant topology and bootstrap grants idempotently after an approved identity ceremony. |
| `BP-CAND-0471` | `BP-PROGRESSION-WITHDRAW-001` | L3809-3815 (17.3 Admission, enrollment, transfer and progression) | Separate scoped enrollment, transfer and human-authorized academic progression. |
| `BP-CAND-0548` | `BP-PROGRESSION-WITHDRAW-001` | L4816-4824 (20.2 Program Progression) | Preserve separate progression mappings and add standing, probation and deferral requirements. |
| `BP-CAND-0557` | `BP-PROGRESSION-WITHDRAW-001` | L4926-4935 (Withdrawal Process) | Withdraw enrollment without silently settling obligations or erasing partial academic history. |

### Contradictions and their resolution

| # | BLUEPRINT.md / prototype says | PRODUCT_SPEC / owner decision / profile says | Resolution |
|---|-------------------------------|-----------------------------------------------|------------|
| C1 | BLUEPRINT.md 3.4 and the `BP-TENANT-PROVISION-001` row text require a "required group root, exactly one leaf organization and school profile". | Owner decision LB-06-F07: production is standalone; the root organization is itself the leaf (ADR-006 decision 4), and the owner decision amends the row to "one tenant root organization that is itself the leaf, with one school profile". | Resolved by the owner decision: this spec reads the row as amended (the PRODUCT_SPEC wording itself is edited through the pending-bound-edits path, not by this spec); FR keeps both shapes, tests use standalone and group tenants. |
| C2 | BLUEPRINT.md 2.14: current evidence covers the Dart projections, not an OpenAPI-generated TypeScript projection. | CLAUDE.md describes `packages/shared` as generated from the same OpenAPI source. | OPEN: engineering lead to confirm TS regeneration is freshness-gated (CI `openapi-freshness` checks `backend/openapi.json`); resolved when D3 adds the TS projection to the gate. Decision owner: engineering lead; no owner decision needed. |
| C3 | BLUEPRINT.md 2.1 says global/public/provisioning rows need a closed catalogue class. | Existing tables such as `country_presets` and platform catalogues have no `tenant_id` and no declared class. | Resolved by this spec: each such table is assigned a class or migrated; the schema-contract check lists unclassified tables. Classification review is a D3 task. |
| C4 | Existing student soft-delete cascades only to active memberships (`student-soft-delete.helper.ts`) while some reports might be read as "withdrawn students should disappear". | `BP-PROGRESSION-WITHDRAW-AC-001` and CLAUDE.md: financial and academic history is retained by design. | Resolved: history retained; any report change that removes withdrawn students from financial or grade exports is a defect. |
| C5 | PRODUCT_SPEC `BP-NATIVE-DISTRIBUTION-001` is a control (parent NONE) with conflict-repair source class, while the first profile is portal-only. | FIRST_SCHOOL_PORTAL_V1 section 3 lists the native controls as `N/A` candidates needing a decision receipt. | OPEN: receipt for `N/A` belongs to LB-06-K11 receipt groups (owner decision pending); this feature keeps the label guard active regardless. The backend anchors for `BP-NATIVE-SECURITY-AC-001` (in `release-admission.guard.spec.ts`) prove only the server-side clauses: no invalid certificate, local-presence result, device-risk signal or distribution metadata manufactures server authority, telemetry permission or availability. The Android and iOS target-artifact tests (hostname and chain, biometric branches, root and jailbreak, store link, update rollback) are device-side, cannot be placed in the declared backend write paths, and are `N/A` for the portal-only profile pending that receipt; a native profile owes them as `DART-CASE` or `DEVICE-CASE` anchors (see [Feature 26 — Native Session Custody](feature-26-native-session-custody.md)). |
| C6 | Several prototype tables mix tenant-null "global" rows with tenant rows without a declared override model. | `BP-TENANT-CONFIG-VERSION-AC-001`. | Resolved: platform catalogue immutable; overrides are separate scoped rows (data model section). |
| C7 | LB-06-F10 describes restrict and lift of a tenant while the PRODUCT_SPEC lists archive. | Archive is list C (disabled). | Resolved: restrict/lift is a separate operator operation; archive here is the reversible retention transition and remains disabled and absent in the first profile. |
| C8 | The declared D3 to D5 write paths are the 114 `backend/src/common` files and specs; none lists `supabase/migrations`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/*`, and the code that actually performs enrolment withdrawal (`backend/src/enrollments/enrollment-update-transition.helper.ts`), student membership release (`backend/src/students/student-soft-delete.helper.ts`) and tenant archive lives outside `common`. | The task catalogue is the graph's authority; D1 cannot rewrite it. | OPEN: write-path reconciliation by the engineering lead (same mechanism as [Feature 15](feature-15-durable-process.md) C1) to add the enrolment, student and tenant-lifecycle files. Until then the anchors for `BP-PROGRESSION-WITHDRAW-001` (in `complete-read.helper.spec.ts`) and `BP-TENANT-ARCHIVE-001` (in the subscription guard specs) are placement in the nearest declared files; they are proven for real by [Feature 22 — Learner Membership](feature-22-learner-membership.md) and [Feature 36 — Tenancy Lifecycle](feature-36-tenancy-lifecycle.md) once those lanes own the code. |

---

## Acceptance Criteria (Gherkin)

**Background** (applies to every scenario below)

*   **Given** tenant A as a standalone school S1, and tenant B with a group root and two sibling leaf schools S2 and S3, exist for isolation tests (ADR-006)
*   **And** a platform operator, a school administrator for S1, a teacher, and a principal of tenant B are authenticated; the test database also has a role that does not bypass RLS
*   **And** fixtures exist for multiple currencies and timezones, DST boundaries, shared and reassigned contacts, concurrent operations and stale offline versions
*   **And** every protected mutation writes its audit fact in the same transaction

### US-14.1 — Keep one exact persistence contract

#### Scenario: BP-BLUEPRINT-0029-AC-001: Compare an intended entity to exact Prisma model, ordered migration
*   **Covers:** `BP-BLUEPRINT-0029-001` / `BP-BLUEPRINT-0029-AC-001`
*   **Given** an intended entity is described in the Blueprint with an illustrative field that the Prisma model, migration and DTO do not contain
*   **When** the verification step is performed: Compare an intended entity to exact Prisma model, ordered migration and DTO/OpenAPI
*   **Then** any unsupported illustrative field stays a proposal and cannot count as implemented behavior

#### Scenario: BP-BLUEPRINT-0031-AC-001: Use a valid foreign UUID, null scope or forged global class
*   **Covers:** `BP-BLUEPRINT-0031-001` / `BP-BLUEPRINT-0031-AC-001`
*   **Given** a request carries a valid UUID from another tenant, a null scope or a forged global class
*   **When** the verification step is performed: Use a valid foreign UUID, null scope or forged global class
*   **Then** backend and subject-to-RLS paths independently deny outside scope before disclosure

#### Scenario: BP-BLUEPRINT-0036-AC-001: Reuse a provider reference in another merchant account
*   **Covers:** `BP-BLUEPRINT-0036-001` / `BP-BLUEPRINT-0036-AC-001`
*   **Given** a provider reference is reused in another merchant account and a learner id in another school
*   **When** the verification step is performed: Reuse a provider reference in another merchant account and a learner ID in another school
*   **Then** preserve valid independent namespaces while rejecting wrong-scope foreign links

#### Scenario: BP-BLUEPRINT-0037-AC-001: Create a table fixture lacking RLS, WITH CHECK, required index
*   **Covers:** `BP-BLUEPRINT-0037-001` / `BP-BLUEPRINT-0037-AC-001`
*   **Given** a new table fixture lacks RLS, `WITH CHECK`, a required index or a restore path
*   **When** the verification step is performed: Create a table fixture lacking RLS, WITH CHECK, required index or restore path and require migration review failure
*   **Then** exercise policies under actual non-bypass roles

#### Scenario: BP-JSON-EXTENSION-BOUNDARY-AC-001: Reject a proposed schema that places amounts, authority, status
*   **Covers:** `BP-JSON-EXTENSION-BOUNDARY-001` / `BP-JSON-EXTENSION-BOUNDARY-AC-001`
*   **Given** a proposed schema places amounts, authority, status or queried relationships in a JSON column
*   **When** the verification step is performed: Reject a proposed schema that places amounts, authority, status or queried relationships in unvalidated JSON
*   **Then** allow a versioned extension only with validator, index/query and migration cases

---

### US-14.2 — Preserve exact money and civil dates across every surface

#### Scenario: BP-BLUEPRINT-0032-AC-001: Round-trip Decimal JSON strings and fractional boundary values
*   **Covers:** `BP-BLUEPRINT-0032-001` / `BP-BLUEPRINT-0032-AC-001`
*   **Given** amounts with fractional boundaries and several currencies are stored and read on different surfaces
*   **When** the verification step is performed: Round-trip Decimal JSON strings and fractional boundary values
*   **Then** combining different currencies without a versioned conversion is rejected, and country defaults cannot reinterpret stored value

#### Scenario: BP-BLUEPRINT-0033-AC-001: Read an attendance/due date from devices on opposite UTC offsets
*   **Covers:** `BP-BLUEPRINT-0033-001` / `BP-BLUEPRINT-0033-AC-001`
*   **Given** an attendance date and a due date are read from devices at opposite UTC offsets and across a school DST transition
*   **When** the verification step is performed: Read an attendance/due date from devices on opposite UTC offsets and across a school DST transition
*   **Then** preserve civil day and versioned school calendar
*   **And** instants retain offsets

---

### US-14.3 — Local data and tenant configuration never become authority

#### Scenario: BP-BLUEPRINT-0030-AC-001: Change cached authorization or settlement state offline
*   **Covers:** `BP-BLUEPRINT-0030-001` / `BP-BLUEPRINT-0030-AC-001`
*   **Given** a client holds cached authorization and settlement state that it changes while offline
*   **When** the verification step is performed: Change cached authorization or settlement state offline
*   **Then** reconnect must ignore it as authority and revalidate NestJS state while preserving legitimate intent

#### Scenario: BP-TENANT-CONFIG-VERSION-AC-001: Updating a tenant override must leave immutable platform catalogue
*   **Covers:** `BP-TENANT-CONFIG-VERSION-001` / `BP-TENANT-CONFIG-VERSION-AC-001`
*   **Given** a tenant override exists over an immutable platform catalogue row and a historical school calendar
*   **When** a tenant override is updated, a request with missing tenant scope asks for an override, and the school calendar is read for a date before the change
*   **Then** updating a tenant override must leave immutable platform catalogue data unchanged
*   **And** missing tenant scope cannot select an override, and historical school calendar keeps its effective version

---

### US-14.4 — Provision and archive a tenant atomically and recoverably

#### Scenario: BP-TENANT-PROVISION-AC-001: Concurrent, replayed, lost-response, abandoned, swapped-subject
*   **Covers:** `BP-TENANT-PROVISION-001` / `BP-TENANT-PROVISION-AC-001`
*   **Given** a verified provider subject starts tenant provisioning
*   **When** provisioning requests run concurrently, are replayed, are interrupted after the provider identity, are abandoned, arrive with a swapped subject and arrive with an invalid profile
*   **Then** concurrent, replayed, lost-response, abandoned, swapped-subject and invalid-profile cases create neither duplicate/orphan topology nor half-authorized access
*   **And** recovery returns the same operation outcome

#### Scenario: BP-BLUEPRINT-0038-R01-AC-001: Reject group-root/cross-tenant/duplicate pair references
*   **Covers:** `BP-TENANT-PROVISION-001` / `BP-BLUEPRINT-0038-R01-AC-001` (owner BP-TENANT-PROVISION-001)
*   **Given** the Background holds and the outcome owned by `BP-TENANT-PROVISION-001` is in scope: reconcile one verified provider subject into one tenant, required group root, one leaf/school pair, one BrightPath principal, one bootstrap-owner grant and pending entitlement in one idempotent transition
*   **When** the verification step is performed: Reject group-root/cross-tenant/duplicate pair references
*   **Then** group listing traverses only direct school leaves, including standalone one-leaf topology

#### Scenario: BP-BLUEPRINT-0040-R01-AC-001: Retry tenant creation and require one aggregate
*   **Covers:** `BP-TENANT-PROVISION-001` / `BP-BLUEPRINT-0040-R01-AC-001` (owner BP-TENANT-PROVISION-001)
*   **Given** the Background holds and the outcome owned by `BP-TENANT-PROVISION-001` is in scope: reconcile one verified provider subject into one tenant, required group root, one leaf/school pair, one BrightPath principal, one bootstrap-owner grant and pending entitlement in one idempotent transition
*   **When** the verification step is performed: Retry tenant creation and require one aggregate
*   **Then** invoke cross-tenant support through an ordinary tenant method and deny unless its separate purpose/time-bound operation is used

#### Scenario: BP-BLUEPRINT-0084-R01-AC-001: Inject failure at each pair/principal/grant/entitlement write
*   **Covers:** `BP-TENANT-PROVISION-001` / `BP-BLUEPRINT-0084-R01-AC-001` (owner BP-TENANT-PROVISION-001)
*   **Given** the Background holds and the outcome owned by `BP-TENANT-PROVISION-001` is in scope: reconcile one verified provider subject into one tenant, required group root, one leaf/school pair, one BrightPath principal, one bootstrap-owner grant and pending entitlement in one idempotent transition
*   **When** the verification step is performed: Inject failure at each pair/principal/grant/entitlement write
*   **Then** no orphan or privileged caller-selected subject remains
*   **And** retry returns one coherent bootstrap

#### Scenario: BP-BLUEPRINT-0085-R01-AC-001: Race duplicate bootstrap, lose response and substitute subject
*   **Covers:** `BP-TENANT-PROVISION-001` / `BP-BLUEPRINT-0085-R01-AC-001` (owner BP-TENANT-PROVISION-001)
*   **Given** the Background holds and the outcome owned by `BP-TENANT-PROVISION-001` is in scope: reconcile one verified provider subject into one tenant, required group root, one leaf/school pair, one BrightPath principal, one bootstrap-owner grant and pending entitlement in one idempotent transition
*   **When** the verification step is performed: Race duplicate bootstrap, lose response and substitute subject
*   **Then** no second tenant/owner appears
*   **And** custom-domain reservation cannot authenticate a tenant

#### Scenario: BP-BLUEPRINT-0103-R01-AC-001: Interrupt registration after provider identity
*   **Covers:** `BP-TENANT-PROVISION-001` / `BP-BLUEPRINT-0103-R01-AC-001` (owner BP-TENANT-PROVISION-001)
*   **Given** the Background holds and the outcome owned by `BP-TENANT-PROVISION-001` is in scope: reconcile one verified provider subject into one tenant, required group root, one leaf/school pair, one BrightPath principal, one bootstrap-owner grant and pending entitlement in one idempotent transition
*   **When** the verification step is performed: Interrupt registration after provider identity but before application commit
*   **Then** expose pending/recoverable state and retry one aggregate without orphan grant or direct database writes

#### Scenario: BP-BLUEPRINT-0105-R01-AC-001: Omit country/institution/legal acknowledgement or submit invalid
*   **Covers:** `BP-TENANT-PROVISION-001` / `BP-BLUEPRINT-0105-R01-AC-001` (owner BP-TENANT-PROVISION-001)
*   **Given** the Background holds and the outcome owned by `BP-TENANT-PROVISION-001` is in scope: reconcile one verified provider subject into one tenant, required group root, one leaf/school pair, one BrightPath principal, one bootstrap-owner grant and pending entitlement in one idempotent transition
*   **When** the verification step is performed: Omit country/institution/legal acknowledgement or submit invalid organization shape
*   **Then** no guessed curriculum/trial is created
*   **And** retry validated input resolves the same provision intent

#### Scenario: BP-BLUEPRINT-0467-R01-AC-001: Race tenant provisioning with lost response and caller-selected
*   **Covers:** `BP-TENANT-PROVISION-001` / `BP-BLUEPRINT-0467-R01-AC-001` (owner BP-TENANT-PROVISION-001)
*   **Given** the Background holds and the outcome owned by `BP-TENANT-PROVISION-001` is in scope: reconcile one verified provider subject into one tenant, required group root, one leaf/school pair, one BrightPath principal, one bootstrap-owner grant and pending entitlement in one idempotent transition
*   **When** the verification step is performed: Race tenant provisioning with lost response and caller-selected owner privilege
*   **Then** one authorized topology/principal/entitlement result is retained and privilege injection fails

#### Scenario: BP-TENANT-ARCHIVE-AC-001: Active jobs/sessions/providers and local clients cannot continue
*   **Covers:** `BP-TENANT-ARCHIVE-001` / `BP-TENANT-ARCHIVE-AC-001`
*   **Given** a tenant with active jobs, sessions, providers and local clients is archived
*   **When** the tenant is archived, its jobs, sessions, providers and local clients each attempt a new effect, and an authorized operator then restores the tenant
*   **Then** active jobs/sessions/providers and local clients cannot continue new effects
*   **And** authorized restore preserves identity, scope and history

#### Scenario: BP-BLUEPRINT-0040-R02-AC-001: Retry tenant creation and require one aggregate
*   **Covers:** `BP-TENANT-ARCHIVE-001` / `BP-BLUEPRINT-0040-R02-AC-001` (owner BP-TENANT-ARCHIVE-001)
*   **Given** the Background holds and the outcome owned by `BP-TENANT-ARCHIVE-001` is in scope: archive an inactive tenant as a reversible access/retention transition
*   **When** the verification step is performed: Retry tenant creation and require one aggregate
*   **Then** invoke cross-tenant support through an ordinary tenant method and deny unless its separate purpose/time-bound operation is used

#### Scenario: BP-BLUEPRINT-0092-R03-AC-001: Exercise each allowed/forbidden edge with effective time, notice
*   **Covers:** `BP-TENANT-ARCHIVE-001` / `BP-BLUEPRINT-0092-R03-AC-001` (owner BP-TENANT-ARCHIVE-001)
*   **Given** the Background holds and the outcome owned by `BP-TENANT-ARCHIVE-001` is in scope: archive an inactive tenant as a reversible access/retention transition
*   **When** the verification step is performed: Exercise each allowed/forbidden edge with effective time, notice and job/provider dependencies
*   **Then** a single flag cannot erase pending recovery or audit

---

### US-14.5 — Withdraw a learner without losing history

#### Scenario: BP-PROGRESSION-WITHDRAW-AC-001: Financial/academic/audit history remains
*   **Covers:** `BP-PROGRESSION-WITHDRAW-001` / `BP-PROGRESSION-WITHDRAW-AC-001`
*   **Given** a learner with active memberships and settled or published financial and academic history is withdrawn
*   **When** the learner is withdrawn at an explicit effective time and reason, a correction is later filed, and the learner's financial, academic and audit records are read
*   **Then** financial/academic/audit history remains
*   **And** only active operational memberships close, with notice/appeal and correction

#### Scenario: BP-BLUEPRINT-0034-R01-AC-001: Withdraw a learner with active memberships and settled/published
*   **Covers:** `BP-PROGRESSION-WITHDRAW-001` / `BP-BLUEPRINT-0034-R01-AC-001` (owner BP-PROGRESSION-WITHDRAW-001)
*   **Given** the Background holds and the outcome owned by `BP-PROGRESSION-WITHDRAW-001` is in scope: end one active enrolment at an explicit effective time/reason
*   **When** the verification step is performed: Withdraw a learner with active memberships and settled/published history
*   **Then** only active operational memberships close
*   **And** corrections append links and prior financial/academic facts remain intact

#### Scenario: BP-BLUEPRINT-0210-R04-AC-001: Change score/attendance/balance and assert no automatic
*   **Covers:** `BP-PROGRESSION-WITHDRAW-001` / `BP-BLUEPRINT-0210-R04-AC-001` (owner BP-PROGRESSION-WITHDRAW-001)
*   **Given** the Background holds and the outcome owned by `BP-PROGRESSION-WITHDRAW-001` is in scope: end one active enrolment at an explicit effective time/reason
*   **When** the verification step is performed: Change score/attendance/balance and assert no automatic progression/streaming
*   **Then** each authorized human decision binds policy, evidence, conflict check, notice and appeal

#### Scenario: BP-BLUEPRINT-0213-R01-AC-001: Voluntary withdrawal accepts minimal optional reason and preserves
*   **Covers:** `BP-PROGRESSION-WITHDRAW-001` / `BP-BLUEPRINT-0213-R01-AC-001` (owner BP-PROGRESSION-WITHDRAW-001)
*   **Given** the Background holds and the outcome owned by `BP-PROGRESSION-WITHDRAW-001` is in scope: end one active enrolment at an explicit effective time/reason
*   **When** a voluntary withdrawal is recorded with a minimal optional reason while finance, refund, property and record workflows are open, and an allegation is then recorded against the learner
*   **Then** voluntary withdrawal accepts minimal optional reason and preserves finance/refund/property/record workflows
*   **And** an allegation cannot auto-convert it into involuntary exclusion

#### Scenario: BP-BLUEPRINT-0548-R04-AC-001: Map promotion/repeat/graduation/withdrawal/re-entry and omit
*   **Covers:** `BP-PROGRESSION-WITHDRAW-001` / `BP-BLUEPRINT-0548-R04-AC-001` (owner BP-PROGRESSION-WITHDRAW-001)
*   **Given** the Background holds and the outcome owned by `BP-PROGRESSION-WITHDRAW-001` is in scope: end one active enrolment at an explicit effective time/reason
*   **When** the verification step is performed: Map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral
*   **Then** reconciliation reports those distinct missing requirements rather than declaring lifecycle coverage complete
*   **And** continuing the step: remove the independent probation/standing decision from a lifecycle proposal while retaining promotion, repetition, withdrawal, graduation and re-entry
*   **And** the proposal cannot claim probation coverage
*   **And** none of those other decisions implicitly creates probation

#### Scenario: BP-BLUEPRINT-0557-AC-001: Withdraw while a learner has library/hostel/financial obligations
*   **Covers:** `BP-PROGRESSION-WITHDRAW-001` / `BP-BLUEPRINT-0557-AC-001` (owner BP-PROGRESSION-WITHDRAW-001)
*   **Given** the Background holds and the outcome owned by `BP-PROGRESSION-WITHDRAW-001` is in scope: end one active enrolment at an explicit effective time/reason
*   **When** the verification step is performed: Withdraw while a learner has library/hostel/financial obligations
*   **Then** retain each obligation and published academic history with a truthful partial transcript and re-entry path
*   **And** a learner may decline an optional exit interview without blocking a permitted withdrawal
*   **And** continuing the step: apply only the approved effective access cutoff, minimum reason disclosure and separately governed refund/obligation effects
*   **And** any transcript issuance/retrieval needs its own current source/recipient authority and cannot be implied by withdrawal

---

### US-14.6 — Never label a local green artifact as release-ready

#### Scenario: BP-NATIVE-SECURITY-AC-001: Android and iOS target-artifact tests exercise valid/invalid
*   **Covers:** `BP-NATIVE-DISTRIBUTION-001` / `BP-NATIVE-SECURITY-AC-001`
*   **Given** a distribution channel and a local green artifact exist without signing, domain, provider, legal or activation receipts
*   **When** the target-artifact test suite is run on the Android and iOS artifacts built without signing, domain, provider, legal or activation receipts
*   **Then** Android and iOS target-artifact tests exercise valid/invalid hostname/chain, expired/rotated/compromised trust material, first-install offline and store outage
*   **And** every biometric unavailable/fail/cancel/ lockout/factor-change branch
*   **And** root/jailbreak false positive/negative and privacy controls
*   **And** wrong signing/channel/store link, update rollback, old-client return, local unsynced data and emergency recovery
*   **And** no invalid certificate, local- presence result, device-risk signal or distribution metadata manufactures server authority, telemetry permission or availability

#### Scenario: BP-BLUEPRINT-0028-R02-AC-001: A local green artifact
*   **Covers:** `BP-NATIVE-DISTRIBUTION-001` / `BP-BLUEPRINT-0028-R02-AC-001` (owner BP-NATIVE-DISTRIBUTION-001)
*   **Given** the Background holds and the outcome owned by `BP-NATIVE-DISTRIBUTION-001` is in scope: each Android/iOS market and distribution channel is independently profile-approved with app/bundle identity, signing/notarization and key custody, store/sideload source and allowlisted link, privacy disclosures, minimum/current build policy, update/deprecation/grace, old-client/offline-data coexistence, rollout/abort, compromise/revocation and user/support recovery
*   **When** a local build that passes its own tests is labelled release-ready or production-complete without signing, domain, provider, legal and activation receipts
*   **Then** a local green artifact without signing/domain/provider/legal/activation receipts cannot be labelled release-ready or production-complete

---

## Test Coverage Map

One row per ac_map entry of every graph task (28 entries x 5 tasks = 140 rows). Anchors are the machine-readable copy in `features/anchors/BPA-DOMAIN-PERSISTENCE.json`. D1 rows are proven by the requirement-trace of this specification; D2 to D5 rows name the Jest or Vitest case that the owning task authors in its declared file. Each name is a target title: the case is added to the existing declared spec (or to a listed new file) and was not matched against titles already in the live repository, so placement in a prototype spec is not evidence that the prototype satisfies the criterion; if the owning task finds an existing test that already proves the criterion it re-titles or re-points to it. New files: `backend/src/common/graph-domain-persistence-policy-helper.spec.ts`, `backend/src/common/graph-domain-persistence-acceptance.spec.ts`.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| BP-BLUEPRINT-0029-AC-001: Compare an intended entity to exact Prisma model, ordered migration | PRODUCT-D1-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0029-001` | `BP-BLUEPRINT-0029-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0030-AC-001: Change cached authorization or settlement state offline | PRODUCT-D1-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0030-001` | `BP-BLUEPRINT-0030-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0031-AC-001: Use a valid foreign UUID, null scope or forged global class | PRODUCT-D1-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0031-001` | `BP-BLUEPRINT-0031-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0032-AC-001: Round-trip Decimal JSON strings and fractional boundary values | PRODUCT-D1-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0032-001` | `BP-BLUEPRINT-0032-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0033-AC-001: Read an attendance/due date from devices on opposite UTC offsets | PRODUCT-D1-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0033-001` | `BP-BLUEPRINT-0033-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0036-AC-001: Reuse a provider reference in another merchant account | PRODUCT-D1-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0036-001` | `BP-BLUEPRINT-0036-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0037-AC-001: Create a table fixture lacking RLS, WITH CHECK, required index | PRODUCT-D1-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0037-001` | `BP-BLUEPRINT-0037-AC-001` | `SPEC-CASE requirement-trace` |
| BP-JSON-EXTENSION-BOUNDARY-AC-001: Reject a proposed schema that places amounts, authority, status | PRODUCT-D1-BPA-DOMAIN-PERSISTENCE | `BP-JSON-EXTENSION-BOUNDARY-001` | `BP-JSON-EXTENSION-BOUNDARY-AC-001` | `SPEC-CASE requirement-trace` |
| BP-NATIVE-SECURITY-AC-001: Android and iOS target-artifact tests exercise valid/invalid | PRODUCT-D1-BPA-DOMAIN-PERSISTENCE | `BP-NATIVE-DISTRIBUTION-001` | `BP-NATIVE-SECURITY-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0028-R02-AC-001: A local green artifact | PRODUCT-D1-BPA-DOMAIN-PERSISTENCE | `BP-NATIVE-DISTRIBUTION-001` | `BP-BLUEPRINT-0028-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-PROGRESSION-WITHDRAW-AC-001: Financial/academic/audit history remains | PRODUCT-D1-BPA-DOMAIN-PERSISTENCE | `BP-PROGRESSION-WITHDRAW-001` | `BP-PROGRESSION-WITHDRAW-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0034-R01-AC-001: Withdraw a learner with active memberships and settled/published | PRODUCT-D1-BPA-DOMAIN-PERSISTENCE | `BP-PROGRESSION-WITHDRAW-001` | `BP-BLUEPRINT-0034-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0210-R04-AC-001: Change score/attendance/balance and assert no automatic | PRODUCT-D1-BPA-DOMAIN-PERSISTENCE | `BP-PROGRESSION-WITHDRAW-001` | `BP-BLUEPRINT-0210-R04-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0213-R01-AC-001: Voluntary withdrawal accepts minimal optional reason and preserves | PRODUCT-D1-BPA-DOMAIN-PERSISTENCE | `BP-PROGRESSION-WITHDRAW-001` | `BP-BLUEPRINT-0213-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0548-R04-AC-001: Map promotion/repeat/graduation/withdrawal/re-entry and omit | PRODUCT-D1-BPA-DOMAIN-PERSISTENCE | `BP-PROGRESSION-WITHDRAW-001` | `BP-BLUEPRINT-0548-R04-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0557-AC-001: Withdraw while a learner has library/hostel/financial obligations | PRODUCT-D1-BPA-DOMAIN-PERSISTENCE | `BP-PROGRESSION-WITHDRAW-001` | `BP-BLUEPRINT-0557-AC-001` | `SPEC-CASE requirement-trace` |
| BP-TENANT-ARCHIVE-AC-001: Active jobs/sessions/providers and local clients cannot continue | PRODUCT-D1-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-ARCHIVE-001` | `BP-TENANT-ARCHIVE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0040-R02-AC-001: Retry tenant creation and require one aggregate | PRODUCT-D1-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-ARCHIVE-001` | `BP-BLUEPRINT-0040-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0092-R03-AC-001: Exercise each allowed/forbidden edge with effective time, notice | PRODUCT-D1-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-ARCHIVE-001` | `BP-BLUEPRINT-0092-R03-AC-001` | `SPEC-CASE requirement-trace` |
| BP-TENANT-CONFIG-VERSION-AC-001: Updating a tenant override must leave immutable platform catalogue | PRODUCT-D1-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-CONFIG-VERSION-001` | `BP-TENANT-CONFIG-VERSION-AC-001` | `SPEC-CASE requirement-trace` |
| BP-TENANT-PROVISION-AC-001: Concurrent, replayed, lost-response, abandoned, swapped-subject | PRODUCT-D1-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-TENANT-PROVISION-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0038-R01-AC-001: Reject group-root/cross-tenant/duplicate pair references | PRODUCT-D1-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0038-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0040-R01-AC-001: Retry tenant creation and require one aggregate | PRODUCT-D1-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0040-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0084-R01-AC-001: Inject failure at each pair/principal/grant/entitlement write | PRODUCT-D1-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0084-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0085-R01-AC-001: Race duplicate bootstrap, lose response and substitute subject | PRODUCT-D1-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0085-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0103-R01-AC-001: Interrupt registration after provider identity | PRODUCT-D1-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0103-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0105-R01-AC-001: Omit country/institution/legal acknowledgement or submit invalid | PRODUCT-D1-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0105-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0467-R01-AC-001: Race tenant provisioning with lost response and caller-selected | PRODUCT-D1-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0467-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0029-AC-001: Compare an intended entity to exact Prisma model, ordered migration | PRODUCT-D2-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0029-001` | `BP-BLUEPRINT-0029-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-policy-helper.spec.ts::graph domain persistence policy helper BP-BLUEPRINT-0029-AC-001: Compare an intended entity to exact Prisma model, ordered migration` |
| BP-BLUEPRINT-0030-AC-001: Change cached authorization or settlement state offline | PRODUCT-D2-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0030-001` | `BP-BLUEPRINT-0030-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-policy-helper.spec.ts::graph domain persistence policy helper BP-BLUEPRINT-0030-AC-001: Change cached authorization or settlement state offline` |
| BP-BLUEPRINT-0031-AC-001: Use a valid foreign UUID, null scope or forged global class | PRODUCT-D2-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0031-001` | `BP-BLUEPRINT-0031-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-policy-helper.spec.ts::graph domain persistence policy helper BP-BLUEPRINT-0031-AC-001: Use a valid foreign UUID, null scope or forged global class` |
| BP-BLUEPRINT-0032-AC-001: Round-trip Decimal JSON strings and fractional boundary values | PRODUCT-D2-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0032-001` | `BP-BLUEPRINT-0032-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-policy-helper.spec.ts::graph domain persistence policy helper BP-BLUEPRINT-0032-AC-001: Round-trip Decimal JSON strings and fractional boundary values` |
| BP-BLUEPRINT-0033-AC-001: Read an attendance/due date from devices on opposite UTC offsets | PRODUCT-D2-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0033-001` | `BP-BLUEPRINT-0033-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-policy-helper.spec.ts::graph domain persistence policy helper BP-BLUEPRINT-0033-AC-001: Read an attendance/due date from devices on opposite UTC offsets` |
| BP-BLUEPRINT-0036-AC-001: Reuse a provider reference in another merchant account | PRODUCT-D2-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0036-001` | `BP-BLUEPRINT-0036-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-policy-helper.spec.ts::graph domain persistence policy helper BP-BLUEPRINT-0036-AC-001: Reuse a provider reference in another merchant account` |
| BP-BLUEPRINT-0037-AC-001: Create a table fixture lacking RLS, WITH CHECK, required index | PRODUCT-D2-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0037-001` | `BP-BLUEPRINT-0037-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-policy-helper.spec.ts::graph domain persistence policy helper BP-BLUEPRINT-0037-AC-001: Create a table fixture lacking RLS, WITH CHECK, required index` |
| BP-JSON-EXTENSION-BOUNDARY-AC-001: Reject a proposed schema that places amounts, authority, status | PRODUCT-D2-BPA-DOMAIN-PERSISTENCE | `BP-JSON-EXTENSION-BOUNDARY-001` | `BP-JSON-EXTENSION-BOUNDARY-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-policy-helper.spec.ts::graph domain persistence policy helper BP-JSON-EXTENSION-BOUNDARY-AC-001: Reject a proposed schema that places amounts, authority, status` |
| BP-NATIVE-SECURITY-AC-001: Android and iOS target-artifact tests exercise valid/invalid | PRODUCT-D2-BPA-DOMAIN-PERSISTENCE | `BP-NATIVE-DISTRIBUTION-001` | `BP-NATIVE-SECURITY-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-policy-helper.spec.ts::graph domain persistence policy helper BP-NATIVE-SECURITY-AC-001: Android and iOS target-artifact tests exercise valid/invalid` |
| BP-BLUEPRINT-0028-R02-AC-001: A local green artifact | PRODUCT-D2-BPA-DOMAIN-PERSISTENCE | `BP-NATIVE-DISTRIBUTION-001` | `BP-BLUEPRINT-0028-R02-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-policy-helper.spec.ts::graph domain persistence policy helper BP-BLUEPRINT-0028-R02-AC-001: A local green artifact` |
| BP-PROGRESSION-WITHDRAW-AC-001: Financial/academic/audit history remains | PRODUCT-D2-BPA-DOMAIN-PERSISTENCE | `BP-PROGRESSION-WITHDRAW-001` | `BP-PROGRESSION-WITHDRAW-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-policy-helper.spec.ts::graph domain persistence policy helper BP-PROGRESSION-WITHDRAW-AC-001: Financial/academic/audit history remains` |
| BP-BLUEPRINT-0034-R01-AC-001: Withdraw a learner with active memberships and settled/published | PRODUCT-D2-BPA-DOMAIN-PERSISTENCE | `BP-PROGRESSION-WITHDRAW-001` | `BP-BLUEPRINT-0034-R01-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-policy-helper.spec.ts::graph domain persistence policy helper BP-BLUEPRINT-0034-R01-AC-001: Withdraw a learner with active memberships and settled/published` |
| BP-BLUEPRINT-0210-R04-AC-001: Change score/attendance/balance and assert no automatic | PRODUCT-D2-BPA-DOMAIN-PERSISTENCE | `BP-PROGRESSION-WITHDRAW-001` | `BP-BLUEPRINT-0210-R04-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-policy-helper.spec.ts::graph domain persistence policy helper BP-BLUEPRINT-0210-R04-AC-001: Change score/attendance/balance and assert no automatic` |
| BP-BLUEPRINT-0213-R01-AC-001: Voluntary withdrawal accepts minimal optional reason and preserves | PRODUCT-D2-BPA-DOMAIN-PERSISTENCE | `BP-PROGRESSION-WITHDRAW-001` | `BP-BLUEPRINT-0213-R01-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-policy-helper.spec.ts::graph domain persistence policy helper BP-BLUEPRINT-0213-R01-AC-001: Voluntary withdrawal accepts minimal optional reason and preserves` |
| BP-BLUEPRINT-0548-R04-AC-001: Map promotion/repeat/graduation/withdrawal/re-entry and omit | PRODUCT-D2-BPA-DOMAIN-PERSISTENCE | `BP-PROGRESSION-WITHDRAW-001` | `BP-BLUEPRINT-0548-R04-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-policy-helper.spec.ts::graph domain persistence policy helper BP-BLUEPRINT-0548-R04-AC-001: Map promotion/repeat/graduation/withdrawal/re-entry and omit` |
| BP-BLUEPRINT-0557-AC-001: Withdraw while a learner has library/hostel/financial obligations | PRODUCT-D2-BPA-DOMAIN-PERSISTENCE | `BP-PROGRESSION-WITHDRAW-001` | `BP-BLUEPRINT-0557-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-policy-helper.spec.ts::graph domain persistence policy helper BP-BLUEPRINT-0557-AC-001: Withdraw while a learner has library/hostel/financial obligations` |
| BP-TENANT-ARCHIVE-AC-001: Active jobs/sessions/providers and local clients cannot continue | PRODUCT-D2-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-ARCHIVE-001` | `BP-TENANT-ARCHIVE-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-policy-helper.spec.ts::graph domain persistence policy helper BP-TENANT-ARCHIVE-AC-001: Active jobs/sessions/providers and local clients cannot continue` |
| BP-BLUEPRINT-0040-R02-AC-001: Retry tenant creation and require one aggregate | PRODUCT-D2-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-ARCHIVE-001` | `BP-BLUEPRINT-0040-R02-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-policy-helper.spec.ts::graph domain persistence policy helper BP-BLUEPRINT-0040-R02-AC-001: Retry tenant creation and require one aggregate` |
| BP-BLUEPRINT-0092-R03-AC-001: Exercise each allowed/forbidden edge with effective time, notice | PRODUCT-D2-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-ARCHIVE-001` | `BP-BLUEPRINT-0092-R03-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-policy-helper.spec.ts::graph domain persistence policy helper BP-BLUEPRINT-0092-R03-AC-001: Exercise each allowed/forbidden edge with effective time, notice` |
| BP-TENANT-CONFIG-VERSION-AC-001: Updating a tenant override must leave immutable platform catalogue | PRODUCT-D2-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-CONFIG-VERSION-001` | `BP-TENANT-CONFIG-VERSION-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-policy-helper.spec.ts::graph domain persistence policy helper BP-TENANT-CONFIG-VERSION-AC-001: Updating a tenant override must leave immutable platform catalogue` |
| BP-TENANT-PROVISION-AC-001: Concurrent, replayed, lost-response, abandoned, swapped-subject | PRODUCT-D2-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-TENANT-PROVISION-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-policy-helper.spec.ts::graph domain persistence policy helper BP-TENANT-PROVISION-AC-001: Concurrent, replayed, lost-response, abandoned, swapped-subject` |
| BP-BLUEPRINT-0038-R01-AC-001: Reject group-root/cross-tenant/duplicate pair references | PRODUCT-D2-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0038-R01-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-policy-helper.spec.ts::graph domain persistence policy helper BP-BLUEPRINT-0038-R01-AC-001: Reject group-root/cross-tenant/duplicate pair references` |
| BP-BLUEPRINT-0040-R01-AC-001: Retry tenant creation and require one aggregate | PRODUCT-D2-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0040-R01-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-policy-helper.spec.ts::graph domain persistence policy helper BP-BLUEPRINT-0040-R01-AC-001: Retry tenant creation and require one aggregate` |
| BP-BLUEPRINT-0084-R01-AC-001: Inject failure at each pair/principal/grant/entitlement write | PRODUCT-D2-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0084-R01-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-policy-helper.spec.ts::graph domain persistence policy helper BP-BLUEPRINT-0084-R01-AC-001: Inject failure at each pair/principal/grant/entitlement write` |
| BP-BLUEPRINT-0085-R01-AC-001: Race duplicate bootstrap, lose response and substitute subject | PRODUCT-D2-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0085-R01-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-policy-helper.spec.ts::graph domain persistence policy helper BP-BLUEPRINT-0085-R01-AC-001: Race duplicate bootstrap, lose response and substitute subject` |
| BP-BLUEPRINT-0103-R01-AC-001: Interrupt registration after provider identity | PRODUCT-D2-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0103-R01-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-policy-helper.spec.ts::graph domain persistence policy helper BP-BLUEPRINT-0103-R01-AC-001: Interrupt registration after provider identity` |
| BP-BLUEPRINT-0105-R01-AC-001: Omit country/institution/legal acknowledgement or submit invalid | PRODUCT-D2-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0105-R01-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-policy-helper.spec.ts::graph domain persistence policy helper BP-BLUEPRINT-0105-R01-AC-001: Omit country/institution/legal acknowledgement or submit invalid` |
| BP-BLUEPRINT-0467-R01-AC-001: Race tenant provisioning with lost response and caller-selected | PRODUCT-D2-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0467-R01-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-policy-helper.spec.ts::graph domain persistence policy helper BP-BLUEPRINT-0467-R01-AC-001: Race tenant provisioning with lost response and caller-selected` |
| BP-BLUEPRINT-0029-AC-001: Compare an intended entity to exact Prisma model, ordered migration | PRODUCT-D3-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0029-001` | `BP-BLUEPRINT-0029-AC-001` | `JEST-CASE backend/src/common/applied-schema-contract.spec.ts::domain persistence server primitives BP-BLUEPRINT-0029-AC-001: Compare an intended entity to exact Prisma model, ordered migration` |
| BP-BLUEPRINT-0030-AC-001: Change cached authorization or settlement state offline | PRODUCT-D3-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0030-001` | `BP-BLUEPRINT-0030-AC-001` | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::domain persistence server primitives BP-BLUEPRINT-0030-AC-001: Change cached authorization or settlement state offline` |
| BP-BLUEPRINT-0031-AC-001: Use a valid foreign UUID, null scope or forged global class | PRODUCT-D3-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0031-001` | `BP-BLUEPRINT-0031-AC-001` | `JEST-CASE backend/src/common/organization-tenant-guard.spec.ts::domain persistence server primitives BP-BLUEPRINT-0031-AC-001: Use a valid foreign UUID, null scope or forged global class` |
| BP-BLUEPRINT-0032-AC-001: Round-trip Decimal JSON strings and fractional boundary values | PRODUCT-D3-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0032-001` | `BP-BLUEPRINT-0032-AC-001` | `JEST-CASE backend/src/common/exact-money.decorator.spec.ts::domain persistence server primitives BP-BLUEPRINT-0032-AC-001: Round-trip Decimal JSON strings and fractional boundary values` |
| BP-BLUEPRINT-0033-AC-001: Read an attendance/due date from devices on opposite UTC offsets | PRODUCT-D3-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0033-001` | `BP-BLUEPRINT-0033-AC-001` | `JEST-CASE backend/src/common/utc-calendar-day.spec.ts::domain persistence server primitives BP-BLUEPRINT-0033-AC-001: Read an attendance/due date from devices on opposite UTC offsets` |
| BP-BLUEPRINT-0036-AC-001: Reuse a provider reference in another merchant account | PRODUCT-D3-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0036-001` | `BP-BLUEPRINT-0036-AC-001` | `JEST-CASE backend/src/common/natural-key-lock.helper.spec.ts::domain persistence server primitives BP-BLUEPRINT-0036-AC-001: Reuse a provider reference in another merchant account` |
| BP-BLUEPRINT-0037-AC-001: Create a table fixture lacking RLS, WITH CHECK, required index | PRODUCT-D3-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0037-001` | `BP-BLUEPRINT-0037-AC-001` | `JEST-CASE backend/src/common/applied-schema-contract.spec.ts::domain persistence server primitives BP-BLUEPRINT-0037-AC-001: Create a table fixture lacking RLS, WITH CHECK, required index` |
| BP-JSON-EXTENSION-BOUNDARY-AC-001: Reject a proposed schema that places amounts, authority, status | PRODUCT-D3-BPA-DOMAIN-PERSISTENCE | `BP-JSON-EXTENSION-BOUNDARY-001` | `BP-JSON-EXTENSION-BOUNDARY-AC-001` | `JEST-CASE backend/src/common/applied-schema-selects.spec.ts::domain persistence server primitives BP-JSON-EXTENSION-BOUNDARY-AC-001: Reject a proposed schema that places amounts, authority, status` |
| BP-NATIVE-SECURITY-AC-001: Android and iOS target-artifact tests exercise valid/invalid | PRODUCT-D3-BPA-DOMAIN-PERSISTENCE | `BP-NATIVE-DISTRIBUTION-001` | `BP-NATIVE-SECURITY-AC-001` | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::domain persistence server primitives BP-NATIVE-SECURITY-AC-001: Android and iOS target-artifact tests exercise valid/invalid` |
| BP-BLUEPRINT-0028-R02-AC-001: A local green artifact | PRODUCT-D3-BPA-DOMAIN-PERSISTENCE | `BP-NATIVE-DISTRIBUTION-001` | `BP-BLUEPRINT-0028-R02-AC-001` | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::domain persistence server primitives BP-BLUEPRINT-0028-R02-AC-001: A local green artifact` |
| BP-PROGRESSION-WITHDRAW-AC-001: Financial/academic/audit history remains | PRODUCT-D3-BPA-DOMAIN-PERSISTENCE | `BP-PROGRESSION-WITHDRAW-001` | `BP-PROGRESSION-WITHDRAW-AC-001` | `JEST-CASE backend/src/common/complete-read.helper.spec.ts::domain persistence server primitives BP-PROGRESSION-WITHDRAW-AC-001: Financial/academic/audit history remains` |
| BP-BLUEPRINT-0034-R01-AC-001: Withdraw a learner with active memberships and settled/published | PRODUCT-D3-BPA-DOMAIN-PERSISTENCE | `BP-PROGRESSION-WITHDRAW-001` | `BP-BLUEPRINT-0034-R01-AC-001` | `JEST-CASE backend/src/common/complete-read.helper.spec.ts::domain persistence server primitives BP-BLUEPRINT-0034-R01-AC-001: Withdraw a learner with active memberships and settled/published` |
| BP-BLUEPRINT-0210-R04-AC-001: Change score/attendance/balance and assert no automatic | PRODUCT-D3-BPA-DOMAIN-PERSISTENCE | `BP-PROGRESSION-WITHDRAW-001` | `BP-BLUEPRINT-0210-R04-AC-001` | `JEST-CASE backend/src/common/complete-read.helper.spec.ts::domain persistence server primitives BP-BLUEPRINT-0210-R04-AC-001: Change score/attendance/balance and assert no automatic` |
| BP-BLUEPRINT-0213-R01-AC-001: Voluntary withdrawal accepts minimal optional reason and preserves | PRODUCT-D3-BPA-DOMAIN-PERSISTENCE | `BP-PROGRESSION-WITHDRAW-001` | `BP-BLUEPRINT-0213-R01-AC-001` | `JEST-CASE backend/src/common/complete-read.helper.spec.ts::domain persistence server primitives BP-BLUEPRINT-0213-R01-AC-001: Voluntary withdrawal accepts minimal optional reason and preserves` |
| BP-BLUEPRINT-0548-R04-AC-001: Map promotion/repeat/graduation/withdrawal/re-entry and omit | PRODUCT-D3-BPA-DOMAIN-PERSISTENCE | `BP-PROGRESSION-WITHDRAW-001` | `BP-BLUEPRINT-0548-R04-AC-001` | `JEST-CASE backend/src/common/complete-read.helper.spec.ts::domain persistence server primitives BP-BLUEPRINT-0548-R04-AC-001: Map promotion/repeat/graduation/withdrawal/re-entry and omit` |
| BP-BLUEPRINT-0557-AC-001: Withdraw while a learner has library/hostel/financial obligations | PRODUCT-D3-BPA-DOMAIN-PERSISTENCE | `BP-PROGRESSION-WITHDRAW-001` | `BP-BLUEPRINT-0557-AC-001` | `JEST-CASE backend/src/common/complete-read.helper.spec.ts::domain persistence server primitives BP-BLUEPRINT-0557-AC-001: Withdraw while a learner has library/hostel/financial obligations` |
| BP-TENANT-ARCHIVE-AC-001: Active jobs/sessions/providers and local clients cannot continue | PRODUCT-D3-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-ARCHIVE-001` | `BP-TENANT-ARCHIVE-AC-001` | `JEST-CASE backend/src/common/guards/subscription.guard.spec.ts::domain persistence server primitives BP-TENANT-ARCHIVE-AC-001: Active jobs/sessions/providers and local clients cannot continue` |
| BP-BLUEPRINT-0040-R02-AC-001: Retry tenant creation and require one aggregate | PRODUCT-D3-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-ARCHIVE-001` | `BP-BLUEPRINT-0040-R02-AC-001` | `JEST-CASE backend/src/common/guards/subscription.guard.spec.ts::domain persistence server primitives BP-BLUEPRINT-0040-R02-AC-001: Retry tenant creation and require one aggregate` |
| BP-BLUEPRINT-0092-R03-AC-001: Exercise each allowed/forbidden edge with effective time, notice | PRODUCT-D3-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-ARCHIVE-001` | `BP-BLUEPRINT-0092-R03-AC-001` | `JEST-CASE backend/src/common/guards/subscription.guard.spec.ts::domain persistence server primitives BP-BLUEPRINT-0092-R03-AC-001: Exercise each allowed/forbidden edge with effective time, notice` |
| BP-TENANT-CONFIG-VERSION-AC-001: Updating a tenant override must leave immutable platform catalogue | PRODUCT-D3-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-CONFIG-VERSION-001` | `BP-TENANT-CONFIG-VERSION-AC-001` | `JEST-CASE backend/src/common/tenant-timezone.util.spec.ts::domain persistence server primitives BP-TENANT-CONFIG-VERSION-AC-001: Updating a tenant override must leave immutable platform catalogue` |
| BP-TENANT-PROVISION-AC-001: Concurrent, replayed, lost-response, abandoned, swapped-subject | PRODUCT-D3-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-TENANT-PROVISION-AC-001` | `JEST-CASE backend/src/common/provisioning-saga.helper.spec.ts::domain persistence server primitives BP-TENANT-PROVISION-AC-001: Concurrent, replayed, lost-response, abandoned, swapped-subject` |
| BP-BLUEPRINT-0038-R01-AC-001: Reject group-root/cross-tenant/duplicate pair references | PRODUCT-D3-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0038-R01-AC-001` | `JEST-CASE backend/src/common/provisioning-saga.helper.spec.ts::domain persistence server primitives BP-BLUEPRINT-0038-R01-AC-001: Reject group-root/cross-tenant/duplicate pair references` |
| BP-BLUEPRINT-0040-R01-AC-001: Retry tenant creation and require one aggregate | PRODUCT-D3-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0040-R01-AC-001` | `JEST-CASE backend/src/common/provisioning-saga.helper.spec.ts::domain persistence server primitives BP-BLUEPRINT-0040-R01-AC-001: Retry tenant creation and require one aggregate` |
| BP-BLUEPRINT-0084-R01-AC-001: Inject failure at each pair/principal/grant/entitlement write | PRODUCT-D3-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0084-R01-AC-001` | `JEST-CASE backend/src/common/provisioning-saga.helper.spec.ts::domain persistence server primitives BP-BLUEPRINT-0084-R01-AC-001: Inject failure at each pair/principal/grant/entitlement write` |
| BP-BLUEPRINT-0085-R01-AC-001: Race duplicate bootstrap, lose response and substitute subject | PRODUCT-D3-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0085-R01-AC-001` | `JEST-CASE backend/src/common/provisioning-saga.helper.spec.ts::domain persistence server primitives BP-BLUEPRINT-0085-R01-AC-001: Race duplicate bootstrap, lose response and substitute subject` |
| BP-BLUEPRINT-0103-R01-AC-001: Interrupt registration after provider identity | PRODUCT-D3-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0103-R01-AC-001` | `JEST-CASE backend/src/common/provisioning-saga.helper.spec.ts::domain persistence server primitives BP-BLUEPRINT-0103-R01-AC-001: Interrupt registration after provider identity` |
| BP-BLUEPRINT-0105-R01-AC-001: Omit country/institution/legal acknowledgement or submit invalid | PRODUCT-D3-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0105-R01-AC-001` | `JEST-CASE backend/src/common/provisioning-saga.helper.spec.ts::domain persistence server primitives BP-BLUEPRINT-0105-R01-AC-001: Omit country/institution/legal acknowledgement or submit invalid` |
| BP-BLUEPRINT-0467-R01-AC-001: Race tenant provisioning with lost response and caller-selected | PRODUCT-D3-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0467-R01-AC-001` | `JEST-CASE backend/src/common/provisioning-saga.helper.spec.ts::domain persistence server primitives BP-BLUEPRINT-0467-R01-AC-001: Race tenant provisioning with lost response and caller-selected` |
| BP-BLUEPRINT-0029-AC-001: Compare an intended entity to exact Prisma model, ordered migration | PRODUCT-D4-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0029-001` | `BP-BLUEPRINT-0029-AC-001` | `JEST-CASE backend/src/common/controller-contract-invariants.spec.ts::domain persistence joined journey BP-BLUEPRINT-0029-AC-001: Compare an intended entity to exact Prisma model, ordered migration` |
| BP-BLUEPRINT-0030-AC-001: Change cached authorization or settlement state offline | PRODUCT-D4-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0030-001` | `BP-BLUEPRINT-0030-AC-001` | `JEST-CASE backend/src/common/controller-contract-invariants.spec.ts::domain persistence joined journey BP-BLUEPRINT-0030-AC-001: Change cached authorization or settlement state offline` |
| BP-BLUEPRINT-0031-AC-001: Use a valid foreign UUID, null scope or forged global class | PRODUCT-D4-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0031-001` | `BP-BLUEPRINT-0031-AC-001` | `JEST-CASE backend/src/common/organization-tenant-guard.actor-scope.spec.ts::domain persistence joined journey BP-BLUEPRINT-0031-AC-001: Use a valid foreign UUID, null scope or forged global class` |
| BP-BLUEPRINT-0032-AC-001: Round-trip Decimal JSON strings and fractional boundary values | PRODUCT-D4-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0032-001` | `BP-BLUEPRINT-0032-AC-001` | `JEST-CASE backend/src/common/canonical-currency.decorator.spec.ts::domain persistence joined journey BP-BLUEPRINT-0032-AC-001: Round-trip Decimal JSON strings and fractional boundary values` |
| BP-BLUEPRINT-0033-AC-001: Read an attendance/due date from devices on opposite UTC offsets | PRODUCT-D4-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0033-001` | `BP-BLUEPRINT-0033-AC-001` | `JEST-CASE backend/src/common/tenant-timezone.util.spec.ts::domain persistence joined journey BP-BLUEPRINT-0033-AC-001: Read an attendance/due date from devices on opposite UTC offsets` |
| BP-BLUEPRINT-0036-AC-001: Reuse a provider reference in another merchant account | PRODUCT-D4-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0036-001` | `BP-BLUEPRINT-0036-AC-001` | `JEST-CASE backend/src/common/natural-key-lock.helper.spec.ts::domain persistence joined journey BP-BLUEPRINT-0036-AC-001: Reuse a provider reference in another merchant account` |
| BP-BLUEPRINT-0037-AC-001: Create a table fixture lacking RLS, WITH CHECK, required index | PRODUCT-D4-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0037-001` | `BP-BLUEPRINT-0037-AC-001` | `JEST-CASE backend/src/common/applied-schema-contract.spec.ts::domain persistence joined journey BP-BLUEPRINT-0037-AC-001: Create a table fixture lacking RLS, WITH CHECK, required index` |
| BP-JSON-EXTENSION-BOUNDARY-AC-001: Reject a proposed schema that places amounts, authority, status | PRODUCT-D4-BPA-DOMAIN-PERSISTENCE | `BP-JSON-EXTENSION-BOUNDARY-001` | `BP-JSON-EXTENSION-BOUNDARY-AC-001` | `JEST-CASE backend/src/common/controller-contract-invariants.spec.ts::domain persistence joined journey BP-JSON-EXTENSION-BOUNDARY-AC-001: Reject a proposed schema that places amounts, authority, status` |
| BP-NATIVE-SECURITY-AC-001: Android and iOS target-artifact tests exercise valid/invalid | PRODUCT-D4-BPA-DOMAIN-PERSISTENCE | `BP-NATIVE-DISTRIBUTION-001` | `BP-NATIVE-SECURITY-AC-001` | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::domain persistence joined journey BP-NATIVE-SECURITY-AC-001: Android and iOS target-artifact tests exercise valid/invalid` |
| BP-BLUEPRINT-0028-R02-AC-001: A local green artifact | PRODUCT-D4-BPA-DOMAIN-PERSISTENCE | `BP-NATIVE-DISTRIBUTION-001` | `BP-BLUEPRINT-0028-R02-AC-001` | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::domain persistence joined journey BP-BLUEPRINT-0028-R02-AC-001: A local green artifact` |
| BP-PROGRESSION-WITHDRAW-AC-001: Financial/academic/audit history remains | PRODUCT-D4-BPA-DOMAIN-PERSISTENCE | `BP-PROGRESSION-WITHDRAW-001` | `BP-PROGRESSION-WITHDRAW-AC-001` | `JEST-CASE backend/src/common/complete-read.helper.spec.ts::domain persistence joined journey BP-PROGRESSION-WITHDRAW-AC-001: Financial/academic/audit history remains` |
| BP-BLUEPRINT-0034-R01-AC-001: Withdraw a learner with active memberships and settled/published | PRODUCT-D4-BPA-DOMAIN-PERSISTENCE | `BP-PROGRESSION-WITHDRAW-001` | `BP-BLUEPRINT-0034-R01-AC-001` | `JEST-CASE backend/src/common/complete-read.helper.spec.ts::domain persistence joined journey BP-BLUEPRINT-0034-R01-AC-001: Withdraw a learner with active memberships and settled/published` |
| BP-BLUEPRINT-0210-R04-AC-001: Change score/attendance/balance and assert no automatic | PRODUCT-D4-BPA-DOMAIN-PERSISTENCE | `BP-PROGRESSION-WITHDRAW-001` | `BP-BLUEPRINT-0210-R04-AC-001` | `JEST-CASE backend/src/common/complete-read.helper.spec.ts::domain persistence joined journey BP-BLUEPRINT-0210-R04-AC-001: Change score/attendance/balance and assert no automatic` |
| BP-BLUEPRINT-0213-R01-AC-001: Voluntary withdrawal accepts minimal optional reason and preserves | PRODUCT-D4-BPA-DOMAIN-PERSISTENCE | `BP-PROGRESSION-WITHDRAW-001` | `BP-BLUEPRINT-0213-R01-AC-001` | `JEST-CASE backend/src/common/complete-read.helper.spec.ts::domain persistence joined journey BP-BLUEPRINT-0213-R01-AC-001: Voluntary withdrawal accepts minimal optional reason and preserves` |
| BP-BLUEPRINT-0548-R04-AC-001: Map promotion/repeat/graduation/withdrawal/re-entry and omit | PRODUCT-D4-BPA-DOMAIN-PERSISTENCE | `BP-PROGRESSION-WITHDRAW-001` | `BP-BLUEPRINT-0548-R04-AC-001` | `JEST-CASE backend/src/common/complete-read.helper.spec.ts::domain persistence joined journey BP-BLUEPRINT-0548-R04-AC-001: Map promotion/repeat/graduation/withdrawal/re-entry and omit` |
| BP-BLUEPRINT-0557-AC-001: Withdraw while a learner has library/hostel/financial obligations | PRODUCT-D4-BPA-DOMAIN-PERSISTENCE | `BP-PROGRESSION-WITHDRAW-001` | `BP-BLUEPRINT-0557-AC-001` | `JEST-CASE backend/src/common/complete-read.helper.spec.ts::domain persistence joined journey BP-BLUEPRINT-0557-AC-001: Withdraw while a learner has library/hostel/financial obligations` |
| BP-TENANT-ARCHIVE-AC-001: Active jobs/sessions/providers and local clients cannot continue | PRODUCT-D4-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-ARCHIVE-001` | `BP-TENANT-ARCHIVE-AC-001` | `JEST-CASE backend/src/common/guards/subscription-tenant-resolver.spec.ts::domain persistence joined journey BP-TENANT-ARCHIVE-AC-001: Active jobs/sessions/providers and local clients cannot continue` |
| BP-BLUEPRINT-0040-R02-AC-001: Retry tenant creation and require one aggregate | PRODUCT-D4-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-ARCHIVE-001` | `BP-BLUEPRINT-0040-R02-AC-001` | `JEST-CASE backend/src/common/guards/subscription-tenant-resolver.spec.ts::domain persistence joined journey BP-BLUEPRINT-0040-R02-AC-001: Retry tenant creation and require one aggregate` |
| BP-BLUEPRINT-0092-R03-AC-001: Exercise each allowed/forbidden edge with effective time, notice | PRODUCT-D4-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-ARCHIVE-001` | `BP-BLUEPRINT-0092-R03-AC-001` | `JEST-CASE backend/src/common/guards/subscription-tenant-resolver.spec.ts::domain persistence joined journey BP-BLUEPRINT-0092-R03-AC-001: Exercise each allowed/forbidden edge with effective time, notice` |
| BP-TENANT-CONFIG-VERSION-AC-001: Updating a tenant override must leave immutable platform catalogue | PRODUCT-D4-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-CONFIG-VERSION-001` | `BP-TENANT-CONFIG-VERSION-AC-001` | `JEST-CASE backend/src/common/organization-scope.helper.spec.ts::domain persistence joined journey BP-TENANT-CONFIG-VERSION-AC-001: Updating a tenant override must leave immutable platform catalogue` |
| BP-TENANT-PROVISION-AC-001: Concurrent, replayed, lost-response, abandoned, swapped-subject | PRODUCT-D4-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-TENANT-PROVISION-AC-001` | `JEST-CASE backend/src/common/provisioning-saga.helper.spec.ts::domain persistence joined journey BP-TENANT-PROVISION-AC-001: Concurrent, replayed, lost-response, abandoned, swapped-subject` |
| BP-BLUEPRINT-0038-R01-AC-001: Reject group-root/cross-tenant/duplicate pair references | PRODUCT-D4-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0038-R01-AC-001` | `JEST-CASE backend/src/common/provisioning-saga.helper.spec.ts::domain persistence joined journey BP-BLUEPRINT-0038-R01-AC-001: Reject group-root/cross-tenant/duplicate pair references` |
| BP-BLUEPRINT-0040-R01-AC-001: Retry tenant creation and require one aggregate | PRODUCT-D4-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0040-R01-AC-001` | `JEST-CASE backend/src/common/provisioning-saga.helper.spec.ts::domain persistence joined journey BP-BLUEPRINT-0040-R01-AC-001: Retry tenant creation and require one aggregate` |
| BP-BLUEPRINT-0084-R01-AC-001: Inject failure at each pair/principal/grant/entitlement write | PRODUCT-D4-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0084-R01-AC-001` | `JEST-CASE backend/src/common/provisioning-saga.helper.spec.ts::domain persistence joined journey BP-BLUEPRINT-0084-R01-AC-001: Inject failure at each pair/principal/grant/entitlement write` |
| BP-BLUEPRINT-0085-R01-AC-001: Race duplicate bootstrap, lose response and substitute subject | PRODUCT-D4-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0085-R01-AC-001` | `JEST-CASE backend/src/common/provisioning-saga.helper.spec.ts::domain persistence joined journey BP-BLUEPRINT-0085-R01-AC-001: Race duplicate bootstrap, lose response and substitute subject` |
| BP-BLUEPRINT-0103-R01-AC-001: Interrupt registration after provider identity | PRODUCT-D4-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0103-R01-AC-001` | `JEST-CASE backend/src/common/provisioning-saga.helper.spec.ts::domain persistence joined journey BP-BLUEPRINT-0103-R01-AC-001: Interrupt registration after provider identity` |
| BP-BLUEPRINT-0105-R01-AC-001: Omit country/institution/legal acknowledgement or submit invalid | PRODUCT-D4-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0105-R01-AC-001` | `JEST-CASE backend/src/common/provisioning-saga.helper.spec.ts::domain persistence joined journey BP-BLUEPRINT-0105-R01-AC-001: Omit country/institution/legal acknowledgement or submit invalid` |
| BP-BLUEPRINT-0467-R01-AC-001: Race tenant provisioning with lost response and caller-selected | PRODUCT-D4-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0467-R01-AC-001` | `JEST-CASE backend/src/common/provisioning-saga.helper.spec.ts::domain persistence joined journey BP-BLUEPRINT-0467-R01-AC-001: Race tenant provisioning with lost response and caller-selected` |
| BP-BLUEPRINT-0029-AC-001: Compare an intended entity to exact Prisma model, ordered migration | PRODUCT-D5-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0029-001` | `BP-BLUEPRINT-0029-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-acceptance.spec.ts::domain persistence acceptance BP-BLUEPRINT-0029-AC-001: Compare an intended entity to exact Prisma model, ordered migration` |
| BP-BLUEPRINT-0030-AC-001: Change cached authorization or settlement state offline | PRODUCT-D5-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0030-001` | `BP-BLUEPRINT-0030-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-acceptance.spec.ts::domain persistence acceptance BP-BLUEPRINT-0030-AC-001: Change cached authorization or settlement state offline` |
| BP-BLUEPRINT-0031-AC-001: Use a valid foreign UUID, null scope or forged global class | PRODUCT-D5-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0031-001` | `BP-BLUEPRINT-0031-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-acceptance.spec.ts::domain persistence acceptance BP-BLUEPRINT-0031-AC-001: Use a valid foreign UUID, null scope or forged global class` |
| BP-BLUEPRINT-0032-AC-001: Round-trip Decimal JSON strings and fractional boundary values | PRODUCT-D5-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0032-001` | `BP-BLUEPRINT-0032-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-acceptance.spec.ts::domain persistence acceptance BP-BLUEPRINT-0032-AC-001: Round-trip Decimal JSON strings and fractional boundary values` |
| BP-BLUEPRINT-0033-AC-001: Read an attendance/due date from devices on opposite UTC offsets | PRODUCT-D5-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0033-001` | `BP-BLUEPRINT-0033-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-acceptance.spec.ts::domain persistence acceptance BP-BLUEPRINT-0033-AC-001: Read an attendance/due date from devices on opposite UTC offsets` |
| BP-BLUEPRINT-0036-AC-001: Reuse a provider reference in another merchant account | PRODUCT-D5-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0036-001` | `BP-BLUEPRINT-0036-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-acceptance.spec.ts::domain persistence acceptance BP-BLUEPRINT-0036-AC-001: Reuse a provider reference in another merchant account` |
| BP-BLUEPRINT-0037-AC-001: Create a table fixture lacking RLS, WITH CHECK, required index | PRODUCT-D5-BPA-DOMAIN-PERSISTENCE | `BP-BLUEPRINT-0037-001` | `BP-BLUEPRINT-0037-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-acceptance.spec.ts::domain persistence acceptance BP-BLUEPRINT-0037-AC-001: Create a table fixture lacking RLS, WITH CHECK, required index` |
| BP-JSON-EXTENSION-BOUNDARY-AC-001: Reject a proposed schema that places amounts, authority, status | PRODUCT-D5-BPA-DOMAIN-PERSISTENCE | `BP-JSON-EXTENSION-BOUNDARY-001` | `BP-JSON-EXTENSION-BOUNDARY-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-acceptance.spec.ts::domain persistence acceptance BP-JSON-EXTENSION-BOUNDARY-AC-001: Reject a proposed schema that places amounts, authority, status` |
| BP-NATIVE-SECURITY-AC-001: Android and iOS target-artifact tests exercise valid/invalid | PRODUCT-D5-BPA-DOMAIN-PERSISTENCE | `BP-NATIVE-DISTRIBUTION-001` | `BP-NATIVE-SECURITY-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-acceptance.spec.ts::domain persistence acceptance BP-NATIVE-SECURITY-AC-001: Android and iOS target-artifact tests exercise valid/invalid` |
| BP-BLUEPRINT-0028-R02-AC-001: A local green artifact | PRODUCT-D5-BPA-DOMAIN-PERSISTENCE | `BP-NATIVE-DISTRIBUTION-001` | `BP-BLUEPRINT-0028-R02-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-acceptance.spec.ts::domain persistence acceptance BP-BLUEPRINT-0028-R02-AC-001: A local green artifact` |
| BP-PROGRESSION-WITHDRAW-AC-001: Financial/academic/audit history remains | PRODUCT-D5-BPA-DOMAIN-PERSISTENCE | `BP-PROGRESSION-WITHDRAW-001` | `BP-PROGRESSION-WITHDRAW-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-acceptance.spec.ts::domain persistence acceptance BP-PROGRESSION-WITHDRAW-AC-001: Financial/academic/audit history remains` |
| BP-BLUEPRINT-0034-R01-AC-001: Withdraw a learner with active memberships and settled/published | PRODUCT-D5-BPA-DOMAIN-PERSISTENCE | `BP-PROGRESSION-WITHDRAW-001` | `BP-BLUEPRINT-0034-R01-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-acceptance.spec.ts::domain persistence acceptance BP-BLUEPRINT-0034-R01-AC-001: Withdraw a learner with active memberships and settled/published` |
| BP-BLUEPRINT-0210-R04-AC-001: Change score/attendance/balance and assert no automatic | PRODUCT-D5-BPA-DOMAIN-PERSISTENCE | `BP-PROGRESSION-WITHDRAW-001` | `BP-BLUEPRINT-0210-R04-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-acceptance.spec.ts::domain persistence acceptance BP-BLUEPRINT-0210-R04-AC-001: Change score/attendance/balance and assert no automatic` |
| BP-BLUEPRINT-0213-R01-AC-001: Voluntary withdrawal accepts minimal optional reason and preserves | PRODUCT-D5-BPA-DOMAIN-PERSISTENCE | `BP-PROGRESSION-WITHDRAW-001` | `BP-BLUEPRINT-0213-R01-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-acceptance.spec.ts::domain persistence acceptance BP-BLUEPRINT-0213-R01-AC-001: Voluntary withdrawal accepts minimal optional reason and preserves` |
| BP-BLUEPRINT-0548-R04-AC-001: Map promotion/repeat/graduation/withdrawal/re-entry and omit | PRODUCT-D5-BPA-DOMAIN-PERSISTENCE | `BP-PROGRESSION-WITHDRAW-001` | `BP-BLUEPRINT-0548-R04-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-acceptance.spec.ts::domain persistence acceptance BP-BLUEPRINT-0548-R04-AC-001: Map promotion/repeat/graduation/withdrawal/re-entry and omit` |
| BP-BLUEPRINT-0557-AC-001: Withdraw while a learner has library/hostel/financial obligations | PRODUCT-D5-BPA-DOMAIN-PERSISTENCE | `BP-PROGRESSION-WITHDRAW-001` | `BP-BLUEPRINT-0557-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-acceptance.spec.ts::domain persistence acceptance BP-BLUEPRINT-0557-AC-001: Withdraw while a learner has library/hostel/financial obligations` |
| BP-TENANT-ARCHIVE-AC-001: Active jobs/sessions/providers and local clients cannot continue | PRODUCT-D5-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-ARCHIVE-001` | `BP-TENANT-ARCHIVE-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-acceptance.spec.ts::domain persistence acceptance BP-TENANT-ARCHIVE-AC-001: Active jobs/sessions/providers and local clients cannot continue` |
| BP-BLUEPRINT-0040-R02-AC-001: Retry tenant creation and require one aggregate | PRODUCT-D5-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-ARCHIVE-001` | `BP-BLUEPRINT-0040-R02-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-acceptance.spec.ts::domain persistence acceptance BP-BLUEPRINT-0040-R02-AC-001: Retry tenant creation and require one aggregate` |
| BP-BLUEPRINT-0092-R03-AC-001: Exercise each allowed/forbidden edge with effective time, notice | PRODUCT-D5-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-ARCHIVE-001` | `BP-BLUEPRINT-0092-R03-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-acceptance.spec.ts::domain persistence acceptance BP-BLUEPRINT-0092-R03-AC-001: Exercise each allowed/forbidden edge with effective time, notice` |
| BP-TENANT-CONFIG-VERSION-AC-001: Updating a tenant override must leave immutable platform catalogue | PRODUCT-D5-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-CONFIG-VERSION-001` | `BP-TENANT-CONFIG-VERSION-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-acceptance.spec.ts::domain persistence acceptance BP-TENANT-CONFIG-VERSION-AC-001: Updating a tenant override must leave immutable platform catalogue` |
| BP-TENANT-PROVISION-AC-001: Concurrent, replayed, lost-response, abandoned, swapped-subject | PRODUCT-D5-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-TENANT-PROVISION-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-acceptance.spec.ts::domain persistence acceptance BP-TENANT-PROVISION-AC-001: Concurrent, replayed, lost-response, abandoned, swapped-subject` |
| BP-BLUEPRINT-0038-R01-AC-001: Reject group-root/cross-tenant/duplicate pair references | PRODUCT-D5-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0038-R01-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-acceptance.spec.ts::domain persistence acceptance BP-BLUEPRINT-0038-R01-AC-001: Reject group-root/cross-tenant/duplicate pair references` |
| BP-BLUEPRINT-0040-R01-AC-001: Retry tenant creation and require one aggregate | PRODUCT-D5-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0040-R01-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-acceptance.spec.ts::domain persistence acceptance BP-BLUEPRINT-0040-R01-AC-001: Retry tenant creation and require one aggregate` |
| BP-BLUEPRINT-0084-R01-AC-001: Inject failure at each pair/principal/grant/entitlement write | PRODUCT-D5-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0084-R01-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-acceptance.spec.ts::domain persistence acceptance BP-BLUEPRINT-0084-R01-AC-001: Inject failure at each pair/principal/grant/entitlement write` |
| BP-BLUEPRINT-0085-R01-AC-001: Race duplicate bootstrap, lose response and substitute subject | PRODUCT-D5-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0085-R01-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-acceptance.spec.ts::domain persistence acceptance BP-BLUEPRINT-0085-R01-AC-001: Race duplicate bootstrap, lose response and substitute subject` |
| BP-BLUEPRINT-0103-R01-AC-001: Interrupt registration after provider identity | PRODUCT-D5-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0103-R01-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-acceptance.spec.ts::domain persistence acceptance BP-BLUEPRINT-0103-R01-AC-001: Interrupt registration after provider identity` |
| BP-BLUEPRINT-0105-R01-AC-001: Omit country/institution/legal acknowledgement or submit invalid | PRODUCT-D5-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0105-R01-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-acceptance.spec.ts::domain persistence acceptance BP-BLUEPRINT-0105-R01-AC-001: Omit country/institution/legal acknowledgement or submit invalid` |
| BP-BLUEPRINT-0467-R01-AC-001: Race tenant provisioning with lost response and caller-selected | PRODUCT-D5-BPA-DOMAIN-PERSISTENCE | `BP-TENANT-PROVISION-001` | `BP-BLUEPRINT-0467-R01-AC-001` | `JEST-CASE backend/src/common/graph-domain-persistence-acceptance.spec.ts::domain persistence acceptance BP-BLUEPRINT-0467-R01-AC-001: Race tenant provisioning with lost response and caller-selected` |

---

## Agent implementation request

Copy when asking Cursor or Claude Code to implement this feature (`@` this file):

```text
Implement Feature 14 from @features/feature-14-domain-persistence.md on branch `feature/14-domain-persistence`.

Graph tasks in order: PRODUCT-D2-BPA-DOMAIN-PERSISTENCE (non-activating policy-input helpers: persistence-contract comparer, scope-class catalogue, release-label guard schema), D3 (server primitives in backend/src/common: schema contract, scope predicates, money/date helpers, provisioning saga, lifecycle, config versions, withdrawal cascade), D4 (joined lifecycle journeys through controllers), D5 (acceptance and adverse cases). Author or re-point each anchor of @features/anchors/BPA-DOMAIN-PERSISTENCE.json in its declared file; new files are listed in the Test Coverage Map.
Layer order: migrations (RLS with WITH CHECK, indexes, restore path, tenant_id, closed catalogue class) -> Prisma -> DTOs with class-validator and Swagger -> services with tenant + school + resource predicates -> controllers -> swagger export -> TS and Dart projections -> tests.
Verify @db.Date vs @db.Timestamptz on the correct Prisma model before any date predicate; Decimal serializes as a JSON string; soft-delete cascades only to active memberships; never extend a god-file (extract helpers). Run the canonical backend verification and prove each guard by mutation (revert, fail, restore, pass). Do not implement behavior not in this spec.
```

**Reference updates for this feature:** `docs/database-schema.md`, `docs/DATABASE_GOVERNANCE.md`, `docs/architecture/MULTI_TENANCY.md`, `backend/openapi.json`.

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-DOMAIN-PERSISTENCE.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- None: every file this feature edits is already a declared write path, and its new tests are listed under `new_paths`.

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] every table in the touched modules is classified (tenant, school, resource or closed catalogue class) and has RLS verified under a non-bypass role
- [ ] the schema-contract check runs in CI and rejects the fixture violations
- [ ] withdrawal leaves financial, academic and audit rows byte-identical (verified by snapshot comparison)
- [ ] the label guard blocks any release-ready claim lacking receipts
- [ ] the existing `POST /enrollments/:id/withdraw` carries the extended DTO, the leaf-school and enrolment predicates and the idempotency contract (no parallel `/enrolments/*` route exists), and a direct call to `POST /enrollments/batch-withdraw` under FIRST_SCHOOL_PORTAL_V1 is denied at the server (denial proof retained)
- [ ] the OPEN write-path reconciliation recorded in Blueprint Reconciliation (C8) is closed by the engineering lead before D3 starts, or the affected anchors stay labelled as placement in declared files

---

## Out of Scope

- Tenant restrict and lift, entitlement activation and plans: [Feature 36 — Tenancy Lifecycle](feature-36-tenancy-lifecycle.md).
- Tenant isolation proof across execution paths and sibling schools: [Feature 37 — Tenant Isolation](feature-37-tenant-isolation.md).
- Learner onboarding, enrolment creation and cohort membership: [Feature 22 — Learner Membership](feature-22-learner-membership.md).
- Audit atomicity, durable jobs, idempotency, files and release activation: [Feature 15 — Durable Process](feature-15-durable-process.md).
- Country and locale profiles: [Feature 11 — Country Profiles](feature-11-country-profiles.md); locale policy values: [Feature 24 — Locale Policy](feature-24-locale-policy.md).
- Native distribution channels, signing and store listings themselves: [Feature 26 — Native Session Custody](feature-26-native-session-custody.md) and the native app features; this feature only guards labels.
- Offline datasets and operation queue design: [Feature 27 — Offline Boundaries](feature-27-offline-boundaries.md) and [Feature 28 — Offline Recovery](feature-28-offline-recovery.md).
- Tenant deletion and data return operations (disabled; LB-06-F12).
- Standing, probation and deferral decisions that BP-CAND-0548 asks to add: the progression reconciliation reports them as distinct missing requirements (see [Feature 22 — Learner Membership](feature-22-learner-membership.md)); this feature only guarantees that withdrawal and the other progression decisions never imply them.

---

## Release Status

| Row | Status in FIRST_SCHOOL_PORTAL_V1 | Notes |
|-----|----------------------------------|-------|
| `BP-TENANT-PROVISION-001` | **Proposed ENABLED (list A row 1 of the DRAFT, unapproved profile; activation only through PROFILE-R1 approval and the ADR-007 envelope)** | Standalone topology (LB-06-F07); operator provisions the one tenant. |
| `BP-PROGRESSION-WITHDRAW-001` | **Proposed ENABLED (list A row 22 of the DRAFT, unapproved profile; activation only through PROFILE-R1 approval and the ADR-007 envelope)** | Ends an enrolment so attendance rosters stay correct; history retained. |
| `BP-TENANT-ARCHIVE-001` | Disabled and absent (list C) | Restrict/lift (LB-06-F10) is the enabled containment operation. |
| `BP-BLUEPRINT-0029/0030/0031/0032/0033/0036/0037`, `BP-JSON-EXTENSION-BOUNDARY-001`, `BP-TENANT-CONFIG-VERSION-001` | Full-scope proposal controls (`FULL_SCOPE_PROPOSAL_UNAPPROVED`); not in list A, B or C and not named in the profile's referenced-controls list; nothing is enabled | Evidence is CI and test gates over every enabled row. |
| `BP-NATIVE-DISTRIBUTION-001` | Control prerequisite; `N/A` candidate for the portal-only profile | Needs a decision receipt (LB-06-K11); the label guard remains active. |
| Waiting on owner decisions | LB-04-FACTS (school facts), LB-08 (retention, deletion), LB-06-K11 (N/A receipts), LB-10 (ADR-007 acceptance) | |
| Post-launch | Archive/restore, tenant deletion/return (LB-06-F12), native channels | Separate profile increments. |

**Activation blockers from the register (generated).** 13 of the 13 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer for this feature: **only for the scope the release profile enables**; every other row ends at `VERIFIED` or `FIXED-NOT-LIVE` with a named owner action, and nothing below manufactures approval, deployment or production evidence.

### 1. Specification integrity

**Evidence that this spec is the correct, current, complete-enough expression of the intended outcome** (read on 2026-10-09 from the working copy):

- PRODUCT_SPEC rows for the thirteen requirements and 28 acceptance criteria, the register applicability cells, and FIRST_SCHOOL_PORTAL_V1 list A rows 1 and 22 (provisioning and withdrawal) were read.
- BLUEPRINT.md chapter 2 (lines 337 to 640), 3.1 to 3.7, 7.6, 17.2 to 17.3, 20.2 and the withdrawal process, with 24 reconciled candidates (BP-CAND-0028 to 0040, 0084, 0085, 0092, 0103, 0105, 0210, 0213, 0467, 0471, 0548, 0557), were read.
- Owner decisions LB-04, LB-06-F07 (standalone), LB-06-F10, LB-06-F12, LB-06-F01, LB-08 and OWNER-OPS-001-TARGETS were read.
- Observed implementation: `backend/src/common` (provisioning saga, scope helpers, money/date helpers, release admission and subscription guards), `prisma/schema.prisma` models (`departments`, `country_presets`), and CLAUDE.md recurring invariants were inspected.
- Trace completeness: 13 PRODUCT_SPEC requirements, 28 acceptance criteria and 24 reviewed Blueprint candidates are all reachable from a story, a functional requirement, a Gherkin scenario and five anchor rows (the checker `features/check_specs.py` verifies ids, anchors and write-path membership).
- Status honesty: `canonical_blueprint_admission` is false for every requirement decision and `independent_review` is null in `BLUEPRINT_RECONCILIATION.json`, so this spec is `Draft`; it does not approve the requirements it traces.

**Falsifiers** (evidence that would prove this specification wrong, each with the action it triggers)

- If a real table in the touched modules cannot be classified into tenant, school, resource or a closed catalogue class, the class vocabulary is incomplete and the contract changes.
- If production restore drills show RPO above 24 h for provisioning state, the durability claim in Non-Functional Requirements is wrong. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- If a school's real withdrawal workflow needs to hide a learner from some reports, the "history retained by design" rule conflicts with a policy and goes to the owner and counsel.
- If measured migration lock times exceed the bounded limit on representative tables, the expand/contract plan is wrong for that table.
- Any contradiction row marked OPEN in Blueprint Reconciliation that is resolved against this text returns the work to the earliest affected phase (specification) before any anchor is made green.

### 2. Implementation conformance

Requirement to recovery chain (decision ids from `BLUEPRINT_REQUIREMENT_DECISIONS.json`; signals and recovery controls from the source scenarios in `PRODUCT_DEVELOPMENT_PLAN.md`):

| Requirement | ACs | Decision | Implementation boundary (D3/D4) | Independent evidence (D5 anchor file) | Production signal | Recovery control |
|-------------|-----|----------|----------------------------------|----------------------------------------|-------------------|------------------|
| `BP-BLUEPRINT-0029-001` | 1 | `DECISION::BP-BLUEPRINT-0029-001` | `backend/src/common/applied-schema-contract.spec.ts` | `backend/src/common/graph-domain-persistence-acceptance.spec.ts` | schema/contract mismatch | Return model change to migration/design review |
| `BP-BLUEPRINT-0030-001` | 1 | `DECISION::BP-BLUEPRINT-0030-001` | `backend/src/common/interceptors/idempotency.interceptor.ts` | `backend/src/common/graph-domain-persistence-acceptance.spec.ts` | local/server authority disagreement | Quarantine partition and refetch |
| `BP-BLUEPRINT-0031-001` | 1 | `DECISION::BP-BLUEPRINT-0031-001` | `backend/src/common/organization-tenant-guard.ts` | `backend/src/common/graph-domain-persistence-acceptance.spec.ts` | scope-class omissions | Disable affected operation and classify legacy rows |
| `BP-BLUEPRINT-0032-001` | 1 | `DECISION::BP-BLUEPRINT-0032-001` | `backend/src/common/exact-money.decorator.ts` | `backend/src/common/graph-domain-persistence-acceptance.spec.ts` | currency/ledger discrepancy | Stop affected calculation and append correction |
| `BP-BLUEPRINT-0033-001` | 1 | `DECISION::BP-BLUEPRINT-0033-001` | `backend/src/common/utc-calendar-day.ts` | `backend/src/common/graph-domain-persistence-acceptance.spec.ts` | school-day mismatch | Suspend affected projection and rederive from authoritative date type |
| `BP-BLUEPRINT-0036-001` | 1 | `DECISION::BP-BLUEPRINT-0036-001` | `backend/src/common/natural-key-lock.helper.ts` | `backend/src/common/graph-domain-persistence-acceptance.spec.ts` | namespace collision or foreign-scope reference | Reconcile affected records without global deduplication |
| `BP-BLUEPRINT-0037-001` | 1 | `DECISION::BP-BLUEPRINT-0037-001` | `backend/src/common/applied-schema-contract.spec.ts` | `backend/src/common/graph-domain-persistence-acceptance.spec.ts` | migration/policy drift | Stop deployment and use rehearsed recovery |
| `BP-JSON-EXTENSION-BOUNDARY-001` | 1 | `DECISION::BP-JSON-EXTENSION-BOUNDARY-001` | `backend/src/common/applied-schema-selects.ts` | `backend/src/common/graph-domain-persistence-acceptance.spec.ts` | unversioned JSON or failed migration | Quarantine invalid legacy values before tightening constraints |
| `BP-NATIVE-DISTRIBUTION-001` | 2 | `DECISION::BP-NATIVE-DISTRIBUTION-001` | `backend/src/common/guards/release-admission.guard.ts` | `backend/src/common/graph-domain-persistence-acceptance.spec.ts` | missing external decision receipt | Retain bounded engineering work and keep dependent activation disabled |
| `BP-PROGRESSION-WITHDRAW-001` | 6 | `DECISION::BP-PROGRESSION-WITHDRAW-001` | `backend/src/common/complete-read.helper.ts` | `backend/src/common/graph-domain-persistence-acceptance.spec.ts` | missing history or orphan correction; unapproved automatic transition | Stop destructive work and restore retained lineage; Suspend batch and restore reviewable prior state |
| `BP-TENANT-ARCHIVE-001` | 3 | `DECISION::BP-TENANT-ARCHIVE-001` | `backend/src/common/guards/subscription.guard.ts` | `backend/src/common/graph-domain-persistence-acceptance.spec.ts` | duplicate bootstrap or exceptional access; contradictory tenant/job lifecycle | Contain provisioning/support path and reconcile original intent; Reconcile version and retain reason/history |
| `BP-TENANT-CONFIG-VERSION-001` | 1 | `DECISION::BP-TENANT-CONFIG-VERSION-001` | `backend/src/common/tenant-timezone.util.ts` | `backend/src/common/graph-domain-persistence-acceptance.spec.ts` | null override or config-version mismatch | Restore scoped prior version |
| `BP-TENANT-PROVISION-001` | 8 | `DECISION::BP-TENANT-PROVISION-001` | `backend/src/common/provisioning-saga.helper.ts` | `backend/src/common/graph-domain-persistence-acceptance.spec.ts` | invalid/unpaired scope counts; duplicate bootstrap or exceptional access | Stop new provisioning and reconcile only unambiguous mappings; Contain provisioning/support path and reconcile original intent |

**Detect, contain, reverse if wrong**

- **Detect**: `isolation_denied_total`, orphan-tenant age, `migration_review_failures_total`, scheduled RLS policy test, currency-mix rejections, canary cross-scope read.
- **Contain**: profile gate for provisioning/withdraw; emergency disable; archive suspends new effects; backend predicates remain even when RLS drifts.
- **Reverse**: forward-recovery or documented restore per migration; withdrawal corrections append linked facts; roll back the artifact; tables additive.
- Mutation proof per guard (revert, watch the anchor fail, restore, watch it pass) is recorded in the round entry of `scripts/masterpiece/state.json` with its `spec_clauses`; a superset check never clears an adverse module on its own.
- Convergence follows the workflow: the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H: ledger integrity, a current Tier A receipt bound to H, and zero open critical-category hypotheses. Repeat counts and zero-finding sweeps are not stopping conditions; learning may change this contract only before the frozen zero anchor.

### 3. Completion path

| State | What makes it true for this feature |
|-------|--------------------------------------|
| IMPLEMENTED | D2 to D5 merged; migrations applied to staging; constraints validated after backfill reconciliation. |
| VERIFIED | All 140 anchors green on the exact tree through the canonical backend battery; RLS tests under the non-bypass role; mutation proofs recorded. |
| CODE-CONVERGED | Frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H with no finding in common persistence code. |
| RELEASE-READY | Exact artifact and migrations ready, restore drill passed on staging, receipts for list A rows 1 and 22, LB-31 Supabase cutover plan, LB-32 backup/restore evidence. |
| PRODUCTION-COMPLETE | Deployed for the first school; provisioning and withdrawal journeys healthy through the 28-day observation window; isolation and orphan-tenant signals owned by the on-call role. |

**Owned follow-ups (nothing is `FIXED-NOT-LIVE` without a named owner action)**

- Owner: Supabase cutover and live project policy (LB-31, G-18) before production migrations run; no live Supabase until development and testing are done.
- Owner/counsel: retention, deletion and return terms (LB-06-F12, LB-08).
- Owner: decision receipts for `N/A` native controls in the portal-only profile (LB-06-K11).
- Release-authority lane: catalogue operation ids for provisioning, withdraw and tenant config (LB-09).

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
