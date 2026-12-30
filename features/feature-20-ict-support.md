# Feature: ICT Support, Device and Service Inventory

**Feature ID:** 20
**BrightPath feature:** BPA-ICT-SUPPORT
**Branch pattern:** `feature/20-ict-support`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Give school ICT staff a scoped, minimized support desk (tickets, device inventory, service/integration dependency records) that resolves incidents without ever acquiring secret, identity-recovery, impersonation, production or release authority.
**Graph tasks:** PRODUCT-D1-BPA-ICT-SUPPORT (spec) · PRODUCT-D2..D5-BPA-ICT-SUPPORT (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [Feature 21 — Identity relationships](feature-21-identity-relationships.md) (principal binding and grants that scope the ICT support role); platform prerequisites BP-AUTHORITY, BP-RELEASE-ACTIVATION-001 and ADR-007 catalogue entries, none of which this feature supplies.
**Related:** PRODUCT_SPEC requirements BP-ICT-SUPPORT-AUTHORITY-001, BP-ICT-DEVICE-INVENTORY-001, BP-ICT-SERVICE-INVENTORY-001, BP-ICT-SUPPORT-TICKET-001, BP-ICT-INTEGRATION-ADMIN-001 (candidate BP-CAND-0165, department outcome BP-DEPT-ICT-001); ADR-005 (web session BFF), ADR-006 (school authorization scope), ADR-007 (signed release authority); SECURITY_SPEC, API_DESIGN_SPEC, UX_SPEC; owner packets OWNER-PROVIDER-001 and OWNER-IDENTITY-001 for the provider and identity boundaries this feature must never cross.

---

## User Stories

### US-20.1: ICT support reads a minimized support surface without acquiring secret authority
**As a** ICT support technician at one school  
**I want to** see only the tickets and device inventory I am authorized for, in minimized form  
**So that** I can resolve incidents without being able to read provider secrets, impersonate users, recover identities or activate production

**Priority:** P1  
**Independent test:** As a technician with the ICT support capability, list tickets and devices: only authorized, minimized fields return; every secret/impersonation/recovery/production call is denied with the same non-leaking error.  
**Owned requirements:** BP-ICT-SUPPORT-AUTHORITY-001  
**Acceptance scenarios:** see US-20.1 under Acceptance Criteria

### US-20.2: Register and correct ICT devices with custody history
**As a** ICT support technician  
**I want to** register a device and correct its custody and user association  
**So that** the school has an accurate inventory and every change of custody keeps its history

**Priority:** P2  
**Independent test:** Register a device, then change its custodian: the earlier custody remains readable in history, the current predicate is the new custodian, and no credential or private device content is stored or returned.  
**Owned requirements:** BP-ICT-DEVICE-INVENTORY-001  
**Acceptance scenarios:** see US-20.2 under Acceptance Criteria

### US-20.3: Raise, assign and close a scoped support ticket
**As a** school staff member and ICT technician  
**I want to** raise a ticket, have it assigned and close it with a truthful outcome  
**So that** incidents are tracked with minimum diagnostics and no ticket becomes a route to identity recovery, impersonation or production access

**Priority:** P1  
**Independent test:** Create a ticket as a requester, assign and close it as a technician: the requester sees only their own tickets, unsafe diagnostics are refused, and closure never asserts a provider effect without evidence.  
**Owned requirements:** BP-ICT-SUPPORT-TICKET-001  
**Acceptance scenarios:** see US-20.3 under Acceptance Criteria

### US-20.4: Record service and integration dependencies without activating anything
**As a** ICT administrator  
**I want to** record which services and integrations the school depends on, with owner and status  
**So that** dependencies are visible while provider credentials and activation stay under their own separate authority

**Priority:** P3  
**Independent test:** Register a service record: only approved references and owner/status metadata persist; no credential is stored and no integration changes state.  
**Owned requirements:** BP-ICT-SERVICE-INVENTORY-001  
**Acceptance scenarios:** see US-20.4 under Acceptance Criteria

### US-20.5: Apply an approved integration configuration change only under exact authority
**As a** ICT administrator holding a separately granted integration capability  
**I want to** apply an approved integration configuration change for the exact provider account and environment  
**So that** an ordinary helpdesk role can never change provider credentials or activate a service

**Priority:** P3  
**Independent test:** With only the helpdesk capability the change is refused; with the separate capability, a stale account/environment or missing reviewer evidence still refuses the effect.  
**Owned requirements:** BP-ICT-INTEGRATION-ADMIN-001  
**Acceptance scenarios:** see US-20.5 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-GLOBAL-AC-003): Every operation in this feature MUST derive tenant, school (ADR-006 leaf) and actor from the verified server-side principal and MUST predicate every applicable tenant, organization/school and resource scope in the NestJS query path; client-supplied scope is never authority, RLS never repairs an unscoped service-role query, and a cross-scope or direct-object-reference attempt is denied with a non-leaking error and a redacted denial log.
- **FR-002** (BP-GLOBAL-AC-002): Every endpoint MUST have a class-validator DTO with bounded lengths, closed vocabularies and `whitelist`/`forbidNonWhitelisted` behaviour; invalid, oversized or malicious input is rejected with no partial effect and no sensitive leakage, and every list endpoint is paginated (max 100 per page) with declared completeness.
- **FR-003** (BP-GLOBAL-AC-004): Every effectful mutation MUST declare its durable idempotency contract (`NONE`, `ZERO_OR_ONE` or a finite effect graph) bound to catalogue operation, intent, actor/scope and semantic digest; retries reproduce the same server-issued effect and an unknown outcome stays visibly indeterminate, never converted to success.
- **FR-004** (BP-AUDIT-WRITE-001): Every protected mutation MUST write its audit fact atomically with the effect (BP-AUDIT-ATOMICITY-001); the audit and operational signals carry opaque identifiers only, never credentials, diagnostic payloads or personal data (BP-GLOBAL-AC-007).
- **FR-005** (BP-RELEASE-AC-001): A requirement not named by an approved release profile MUST have no reachable success path: its routes, navigation and jobs are absent or denied at the server, and an installed route, role label or client flag never enables it. This feature's rows are NOT enabled by FIRST_SCHOOL_PORTAL_V1 unless the Release Status table says so.
- **FR-006** (BP-GLOBAL-AC-005): This feature is online-only in every admitted profile until a release profile names an offline-capable portion with allowlisted generated operation records; the portal queues, caches and replays nothing for it, and a lost response retries online under the same intent.
- **FR-007** (BP-GLOBAL-AC-008): Every screen of this feature MUST meet WCAG 2.2 AA with loading, empty, error, offline and denied states, keyboard operation and screen-reader names, built with MUI v7 (`sx`/`styled()`), and MUST use plain, locale-neutral wording without Western-format assumptions (BP-GLOBAL-AC-009).
- **FR-008** (BP-GLOBAL-AC-013): Every requirement carries exactly one explicit applicability entry per global criterion and profile; `PENDING` blocks activation, and the operation/capability vocabulary is defined in backend DTOs and OpenAPI and consumed unchanged by the generated TypeScript and Dart projections (CLAUDE.md rule 10).
- **FR-009** (BP-ICT-SUPPORT-AUTHORITY-001): The ICT support capability MUST be its own operation capability set (read minimized ticket/device inventory, create/assign/close ticket, register/correct device, register/update service record). It MUST NOT imply, include or be convertible to secret inspection, impersonation, identity recovery, provider activation, production access or release authority; those remain independently granted, independently reviewed capabilities.
- **FR-010** (BP-ICT-SUPPORT-TICKET-001): Ticket diagnostics MUST be minimum-necessary: free text is length-bounded and screened so credentials, tokens, session handles, personal identifiers and device-private content are excluded or redacted before persistence, logging or display.
- **FR-011** (BP-ICT-DEVICE-INVENTORY-001): the system MUST ensure that register or correct an ICT device record with minimum custody and user-association data. Acceptance obligations: [BP-ICT-DEVICE-INVENTORY-AC-001] Inventory visibility reveals no credentials, private device content or implied impersonation grant; changed custody preserves history and current tenant/resource predicates.
- **FR-012** (BP-ICT-INTEGRATION-ADMIN-001): the system MUST ensure that apply a separately approved integration configuration change under exact provider/account and custody authority. Acceptance obligations: [BP-ICT-INTEGRATION-ADMIN-AC-001] Ordinary helpdesk access cannot change provider credentials or activate a service; stale account/environment and missing reviewer evidence refuse the configuration effect.
- **FR-013** (BP-ICT-SERVICE-INVENTORY-001): the system MUST ensure that register or update an ICT service/integration dependency without granting provider activation or secret access. Acceptance obligations: [BP-ICT-SERVICE-INVENTORY-AC-001] A service record cannot authorize production credentials or enable an integration; it stores only approved references and owner/status metadata with explicit separate authority dependencies.
- **FR-014** (BP-ICT-SUPPORT-AUTHORITY-001): Control prerequisite (never an operation by itself): the system MUST ensure that ICT support can resolve incidents without acquiring secret or release authority. Acceptance obligations: [BP-ICT-SUPPORT-AUTHORITY-AC-001] An ICT support role reads an authorized minimized ticket/device inventory but cannot inspect provider secrets, impersonate users, recover identity or activate production via that role.
- **FR-015** (BP-ICT-SUPPORT-TICKET-001): the system MUST ensure that create, assign and close a scoped support ticket using the minimum diagnostics and actual support authority. Acceptance obligations: [BP-ICT-SUPPORT-TICKET-AC-001] A ticket cannot escalate to identity recovery, impersonation or production access; unsafe diagnostic content is excluded and closure does not claim a provider effect without evidence.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-ICT-DEVICE-INVENTORY-001`, `BP-ICT-INTEGRATION-ADMIN-001`, `BP-ICT-SERVICE-INVENTORY-001`, `BP-ICT-SUPPORT-TICKET-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-ICT-SUPPORT-AUTHORITY-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- No ICT row is in list A of FIRST_SCHOOL_PORTAL_V1; all five requirement rows are FULL_SCOPE_PROPOSAL_UNAPPROVED and therefore disabled for the first school. This spec is the future specification, not an enablement.
- The live `it-support` module exists and stores tickets and devices as `tenant_settings` JSON rows keyed `it_ticket_*` / `it_device_*`; it is current-state evidence to reconcile, not an approved design.
- The ICT role today is the role label `UserRole.TECHNICIAN`; this spec requires replacing role-label authority with an operation capability resolved from the canonical principal and grant model (owned by Feature 21 and OWNER-GRANT-001).
- Provider credential custody, release activation and identity recovery are owned by other requirements (BP-INT-PROVIDER-001, BP-RELEASE-ACTIVATION-001, BP-IDENTITY-RECOVERY-001); this feature only refuses to cross into them.
- Native apps are not part of this feature; the portal (MUI, same-origin `/api` BFF) is the only surface. A phone-first helpdesk surface would be a later profile decision.

## Edge Cases

- A technician scoped to leaf S1 requests a ticket or device belonging to S2 of the same tenant: the response is the same not-found as for a non-existent id.
- A ticket body contains something that looks like a password, bearer token, API key or recovery link: the unsafe content is excluded or redacted and the ticket is not rejected silently; the requester is told what was removed.
- A ticket category or text asks for password reset, account takeover, "log in as" or production deploy: the ticket is accepted only as an incident record and cannot be routed into identity recovery, impersonation or production access.
- Closing a ticket as "resolved" for a provider-side fault without provider evidence: closure records "resolved locally, no provider effect evidenced"; it never states that the provider acted.
- Concurrent assign and close of the same ticket: one ordered outcome by compare-and-set on the ticket version; the loser receives a conflict, not a lost update.
- A device is re-assigned twice in quick succession: both custody transitions are retained in order; the current custodian is the last committed transition.
- A service record references a provider account that is no longer current or an environment that differs from the one reviewed: the configuration effect is refused as stale.
- The client sends `status: on_hold` (present in the portal type but not in the backend vocabulary): rejected by DTO validation; the vocabulary is defined once in the backend and generated into clients.

## Success Criteria

- **SC-001**: Every one of the 5 requirements and 5 acceptance criteria has a Gherkin scenario, a row in each of the five task blocks of the Test Coverage Map (25 rows) and an anchor that fails when the guarantee is removed (mutation proof, BP-GLOBAL-AC-012).
- **SC-002**: A technician holding only the ICT support capability cannot reach any secret-read, impersonation, identity-recovery, provider-activation or production endpoint; each attempt returns the same denial and emits a redacted denial log (verified per endpoint family).
- **SC-003**: Cross-tenant and cross-school probes against every ticket, device and service identifier return the uniform not-found response and reveal no existence signal.
- **SC-004**: Device custody changes keep every earlier custody row; replaying the same change intent produces exactly one new custody row.
- **SC-005**: No ticket, device or service response or log line contains a credential, token, session handle or private device content (verified by schema-level response allowlists and a log-scrub test).

---

## Data Ownership & Isolation

Authority is never inferred from a role label, rank or wildcard (`docs/architecture/RBAC.md`). The authoritative boundary is NestJS authorization plus explicit tenant and school/resource predicates; client navigation and guards are presentation only. Backend Prisma runs as `service_role` and bypasses RLS, so RLS independently protects non-bypassing roles but can never repair an unscoped backend query. The ADR-006 topology applies: one group root, one school per leaf, with sibling leaves isolated from each other.

| Rule | Requirement |
|---|---|
| Tenant scope | Every read and write carries the verified `tenant_id`; no ICT table or JSON row is read without it. |
| School scope | Tickets, devices and service records belong to exactly one leaf school (`organization_id`); a technician sees only leaves named by their ICT-support grant rows; tenant-wide visibility requires an explicit tenant-wide grant, never an inferred one. |
| Requester scope | A requester sees only tickets they raised (`requested_by` = verified actor) plus none other; the requester id is server-set, never client-supplied. |
| Resource scope | Ticket/device/service ids in paths are untrusted; the lookup predicates id AND tenant AND school scope in the same query, and a miss returns the uniform not-found (no 403-versus-404 oracle). |
| Capability separation | `ict.support.*` capabilities never include secrets, impersonation, identity recovery, provider activation, production or release authority; integration administration is a separate capability triple (`ict.integration.propose`, `ict.integration.review`, `ict.integration.apply`) with reviewer separation (reviewer differs from proposer). |
| Delegation ceiling | An ICT grant can only be issued by an actor whose own grant covers it (OWNER-GRANT-001); an ICT role can never mint or widen grants. |
| Audit | Ticket create/assign/close, device register/custody change, service change and every integration-admin effect write an atomic audit fact; denials are logged without protected identifiers or payloads. |

---

## Key Entities

- **SupportTicket**: scoped incident record (title, bounded description, category, priority, status, requester, assignee, resolution note, evidence reference). Status vocabulary is closed and defined once in the backend.
- **IctDevice**: inventory record with asset tag, type, custodian association and location; no credential and no private device content.
- **DeviceCustodyEvent**: append-only custody transition (from, to, effective time, reason, actor) so history survives correction.
- **IctServiceRecord**: service/integration dependency with owner, status and approved references only; explicit separate-authority dependencies listed, never the secret.
- **IntegrationConfigChangeRequest**: proposed configuration change bound to an exact provider/account/environment, reviewer evidence and a separate apply authority; refused when any binding is stale.
- **IctSupportCapability**: operation capability set, distinct from the secret, impersonation, recovery, provider-activation and release capabilities it must never include.

---

## API Requirements

Paths below are relative to the global `/api/v1` prefix set in `backend/src/app-setup.ts` (the portal reaches them through the same-origin `/api` BFF of ADR-005).

NestJS is the only business API (CLAUDE.md rule 3). All operations are tenant- and school-scoped, return minimized projections, use cursor pagination (limit 1..100) on lists and carry the standard error contract with a request id.

| Operation | Method and path (proposed) | Purpose | Authorization predicate | Idempotency |
|---|---|---|---|---|
| List tickets | `GET /it-support/tickets?after=&limit=` | Requester-own or ICT-scoped tickets | tenant AND (requester = actor OR leaf in ICT grant) | read-only |
| Create ticket | `POST /it-support/tickets` | Open a ticket (title, bounded description, category, priority) | any enabled staff principal; requester = actor, leaf = actor's leaf | `ZERO_OR_ONE` by intent id |
| Assign ticket | `POST /it-support/tickets/:ticketId/assignment` | Assign to a technician in the same leaf | `ict.ticket.assign` for the ticket's leaf; assignee must hold ICT grant for that leaf | `ZERO_OR_ONE` |
| Change ticket status | `PATCH /it-support/tickets/:ticketId` | Move through the closed status vocabulary; closure stores evidence class | `ict.ticket.close` for the ticket's leaf; compare-and-set on version | `ZERO_OR_ONE` |
| List devices | `GET /it-support/devices?after=&limit=` | Minimized inventory | `ict.inventory.read` for the leaf | read-only |
| Register / correct device | `POST /it-support/devices`, `PATCH /it-support/devices/:deviceId` | Register; correct custody (appends a custody event) | `ict.inventory.write` for the leaf | `ZERO_OR_ONE` |
| Register / update service record | `POST /it-support/services`, `PATCH /it-support/services/:serviceId` | Dependency metadata only | `ict.service.write` | `ZERO_OR_ONE` |
| Dashboard counts | `GET /it-support/stats` | Open, resolved today, active devices, critical: computed DB-side over the full scoped set (never over a capped page) | `ict.inventory.read` or `ict.ticket.read` for the leaf; counts only, no row data | read-only |
| Ticket detail | `GET /it-support/tickets/:ticketId` | One minimized ticket | tenant AND school AND (requester = actor OR leaf in ICT grant); uniform `404` otherwise | read-only |
| Device custody history | `GET /it-support/devices/:deviceId/custody-events?after=&limit=` | Ordered custody transitions | `ict.inventory.read` for the device's leaf | read-only |
| List service records | `GET /it-support/services?after=&limit=` | Owner/status metadata only | `ict.service.read` for the leaf | read-only |
| List / review integration change | `GET /it-support/integration-changes?after=&limit=`, `POST /it-support/integration-changes/:id/review` | Reviewer records evidence reference and approve/reject | `ict.integration.review`; reviewer <> proposer; review binds the exact provider account and environment it saw | `ZERO_OR_ONE` |
| Propose / apply integration change | `POST /it-support/integration-changes`, `POST /it-support/integration-changes/:id/apply` | Configuration effect under exact provider account and reviewer evidence | separate `ict.integration.propose` and `ict.integration.apply`, apply requires a different reviewer than proposer | `ZERO_OR_ONE`, refused when stale |

Error codes: `400` validation (DTO), `401` no session, `403` capability missing for an enabled route (no resource detail), `404` unknown or out-of-scope resource (uniform), `409` version/assignment conflict, `422` stale provider account or environment or missing reviewer evidence, `429` throttled. Responses never include credentials, tokens, session handles or private device content. All paths are subject to OpenAPI regeneration (`swagger:export`) and the openapi-freshness gate. Rate limits: every route inherits the `AppThrottlerGuard` defaults from `backend/src/app.module.ts` (per authenticated user, falling back to IP: 5 per 1 s, 30 per 10 s, 120 per 60 s; env `THROTTLE_SHORT|MEDIUM|LONG`), which FIRST_SCHOOL_PORTAL_V1 section 9 calls provisional until LB-34 calibrates them for a shared NAT; tighter route limits: ticket create 10 per 60 s per principal, device/service writes 30 per 60 s, integration propose/review/apply 5 per 60 s. A throttled call returns `429` with `Retry-After` and creates no effect.

Idempotency transport: every mutation requires the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`; Postgres `idempotency_keys`, 24 h dedup horizon, tenant-bound) plus a body `intent_id`; the per-table unique `(tenant_id, intent_id)` index is the database backstop beyond the 24 h horizon, and the same key with a different semantic digest returns `409`.

DTO bounds (engineering limits, enforced by class-validator and mirrored by DB CHECKs): ticket `title` 1..120 characters, `description` 0..4,000, `resolution_note` 0..2,000, `category`/`priority`/`status` closed enums from the backend; device `asset_tag` 1..64 `[A-Za-z0-9._-]`, `location` 0..120; service `name` 1..120, `approved_reference` per the OPEN format decision. Error codes are registered in `backend/src/common/errors/error-codes.ts` before use (none exists for ICT today), as `ErrorCode` enum members with `DOMAIN.CATEGORY.SPECIFIC` values, for example `ICT.RESOURCE.NOT_FOUND`, `ICT.VERSION.CONFLICT`, `ICT.INTEGRATION.STALE_BINDING`, `ICT.INTEGRATION.REVIEWER_REQUIRED`, `ICT.CONTENT.REDACTED` (informational, returned with `201`).

### Stored named grants on devices, services and integration changes (FR-007, FR-011, FR-012, FR-013; feature 30 FR-073)

PROVISIONAL (cloud build b1229, owner to confirm): the device, service-inventory and integration-change modules read the
same stored named school grants as the ticket desk, each for its own capability ids, at the grant's school only. A
capability that the school catalogue marks as needing a second factor is held only by a session that proved one, and an
impersonated session holds none. Binding a source admits nobody to a disabled route: the release guard of each of these
controllers still answers first (FR-005, BP-RELEASE-AC-001).

### Stored named grants on the ticket desk (FR-014, FR-015; feature 30 FR-073)

The ICT grant source of the ticket desk reads stored named school grants (role NULL, `operations` = [capability id],
SCHOOL scope, not delegable), and only the one reader of feature 30 decides them: the holder is a live staff member of
that school; an ended or revoked grant, a grant at another school or of another tenant, and a role label confer
nothing; an administrator without the named grant holds none; an impersonated session is refused before any read. No
ticket-desk capability needs a second factor. A release runtime still refuses every route (FR-005). Devices, service
records and integration changes keep the deny-all source.

| Route | Stored grant that admits | Without it |
|---|---|---|
| `GET /it-support/capabilities` | answers the ticket-desk capabilities held, per the grants | an empty list |
| `GET /it-support/stats` | `ict.ticket.read` or `ict.inventory.read` | `403 ICT` capability denied |
| `GET /it-support/tickets` | `ict.ticket.read` adds the tickets of that school | only the caller's own tickets |
| `GET /it-support/tickets/:ticketId` | `ict.ticket.read` for the ticket's school | own ticket only; otherwise the uniform `404` |
| `POST /it-support/tickets` | none: any enabled staff principal, at their own school: the school of their staff record, or without one the single school where they hold a live staff role grant (PROVISIONAL: CTO ruling 2026-12-23, owner confirms before main) | unchanged; with role grants at two schools and no staff record, `403` |
| `POST /it-support/tickets/:ticketId/assignment` | `ict.ticket.assign` for the ticket's school; the assignee holds `ict.ticket.read` there | the uniform `404`; `409` for the assignee |
| `PATCH /it-support/tickets/:ticketId` | `ict.ticket.close` for the ticket's school | the uniform `404` |

### Existing operations in the live repository (current-state inventory, read-only evidence; not approval)

| Method | Path | Handler | Controller | Declared role/capability guard |
|---|---|---|---|---|
| `GET` | `/it-support/stats` | `getStats` | `it-support.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TECHNICIAN |
| `GET` | `/it-support/tickets` | `findTickets` | `it-support.controller.ts` | skipRoles |
| `POST` | `/it-support/tickets` | `createTicket` | `it-support.controller.ts` | skipRoles |
| `PATCH` | `/it-support/tickets/:ticketId` | `updateTicketStatus` | `it-support.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TECHNICIAN |
| `GET` | `/it-support/devices` | `findDevices` | `it-support.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TECHNICIAN |

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal only, MUI v7, built from the existing support area `apps/portal/src/pages/support/it/` (`Dashboard.tsx`, `ITTabContent.tsx`, `TicketDialog.tsx`) and `components/common/HelpReportFAB.tsx`, routed from `routes/support.routes.tsx`. The client reaches the API only through `lib/api/itSupport.ts` over the same-origin `/api` BFF.

| View | Content | States |
|---|---|---|
| ICT dashboard | Counts (open, resolved today, active devices, critical) computed server-side over the full scoped set | loading skeleton; empty "No open tickets"; error alert with retry and request id; offline banner with no queued write; denied view with no hint of other schools' data |
| Ticket list and dialog | Cursor-paged list; create dialog with bounded text and a visible "do not paste passwords or codes" notice; assign and close actions only if the capability is present (presentation only, server enforces) | same set; validation messages tied to fields; conflict message on stale version |
| Device inventory | Minimized rows; register and correct-custody dialog; custody history drawer | same set; history empty state |
| Service dependencies | Owner/status table; read-only references; clear statement that records grant no activation or secret access | same set |
| Integration change | Propose and review panels, shown only to holders of the separate capability; stale account/environment shown as a refusal reason | same set |

The service picker of the propose panel offers every service record the caller may read: while the list has a further page, a control beside the picker loads it (FR-007, INV-TRUTH-004).

Accessibility: WCAG 2.2 AA, keyboard-complete dialogs with focus return, status conveyed by text not colour alone, 48 x 48 CSS px minimum touch targets (UX_SPEC section 7), reduced-motion respected. Content is plain English for the first profile (OWNER-UX-001) with no layout assumption that blocks later locales.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Current state: tickets and devices live as JSON in `public.tenant_settings` (`setting_category` prefixes `it_ticket_`, `it_device_`; unique on tenant and category; `organization_id` inside the JSON). This is queryable only through JSON path filters, has no foreign key to the leaf school, no version column and no custody history.

Required target (via `supabase/migrations/YYYYMMDDHHMMSS_*.sql`; RLS enabled on every table; `tenant_id` on every row; reversible):

| Table | Key columns | Constraints |
|---|---|---|
| `ict_support_tickets` | `id`, `tenant_id`, `organization_id` (leaf), `requested_by`, `assigned_to`, `title`, `description`, `category`, `priority`, `status`, `resolution_evidence_class`, `version`, timestamps | FK tenant and leaf; status/priority CHECK against the closed vocabulary; index (tenant_id, organization_id, created_at, id) for keyset paging |
| `ict_devices` | `id`, `tenant_id`, `organization_id`, `asset_tag`, `type`, `status`, `current_custodian_id`, `location` | unique (tenant_id, asset_tag); no credential or content columns |
| `ict_device_custody_events` | `id`, `tenant_id`, `organization_id`, `device_id`, `from_custodian`, `to_custodian`, `effective_at`, `reason`, `actor_id` | append-only (no UPDATE/DELETE grant) |
| `ict_service_records` | `id`, `tenant_id`, `organization_id`, `name`, `owner_id`, `status`, `approved_reference` | stores references only; CHECK forbids secret-shaped values |
| `ict_integration_changes` | `id`, `tenant_id`, `organization_id`, `service_id`, `provider_account_ref`, `environment`, `proposed_by`, `reviewed_by`, `reviewer_evidence_ref`, `state` | proposer <> reviewer; apply requires matching current account/environment |

Migration backfills the existing `tenant_settings` JSON rows, keeps the old rows read-only until the cut-over is proven, and defines the rollback path. No generated Supabase types or client files are hand-edited.

---

## Security, Privacy & Offline

**PII and sensitive classes:** staff names and device custody are personal data (BP-GLOBAL-AC-007, minimized, purpose-bound); ticket free text is untrusted and may contain secrets, so it is screened and never copied to telemetry. **Secret-bearing classes are out of this feature entirely:** provider credentials, session material, recovery tokens.

**Audit events:** `ict.ticket.created|assigned|closed`, `ict.device.registered|custody_changed`, `ict.service.recorded`, `ict.integration.proposed|applied|refused`, and `ict.access.denied` (identifier-free).

**Refusals that are themselves requirements:** impersonation, identity recovery, secret inspection, provider activation and production access are not merely unauthorized for the ICT role, they are absent from its capability set and independently denied if invoked (BP-ICT-SUPPORT-AUTHORITY-AC-001).

**Threats considered (STRIDE-level, per `SECURITY_SPEC.md`):** spoofing of the acting principal (actor always from the verified session, never from a body field); tampering with scope (tenant/school/resource ids in paths and bodies are untrusted); repudiation (append-only audit facts with actor, scope, operation id and request id); information disclosure (minimized projections, redacted logs and telemetry, uniform not-found for foreign resources); denial of service (pagination caps, per-route throttling, bounded payloads); elevation of privilege (no role-label authority, no operation reachable through a sibling capability).

**Offline (rule 6 of `CLAUDE.md`):** online-only. The portal's generic offline queue is disabled for the first-school profile (FIRST_SCHOOL_PORTAL_V1 section 6); this feature adds no service-worker cache, IndexedDB or localStorage business data and no replayable write. Recovery point: every server-acknowledged commit is durable; unsaved form input on a lost device or tab is lost and the UI says so.

---

## Non-Functional Requirements

No numeric latency, byte, memory, battery or frame threshold is approved by `UX_SPEC.md` section 9 or any owner decision; this spec therefore invents none. Each threshold below is a profile-evidence item that stays OPEN until a release profile records it from measurement (decision owner: the release-profile approver at PROFILE-R1, 2026-11-06 latest).

Fixed constraints that do not wait for measurement:
- Every list endpoint is cursor-paginated with at most 100 rows per page and declares completeness (BP-PAGE-COMPLETENESS-001); no unbounded result set.
- Web surfaces meet WCAG 2.2 AA (BP-GLOBAL-AC-008); the supported-browser and device matrix is the one named by FIRST_SCHOOL_PORTAL_V1 section 7 (current Chrome or Edge on Windows laptops; current Chrome on a current, obtainable low-end Android phone, measured).
- Money uses exact decimal/minor units and one currency per amount; dates use the authoritative school timezone and calendar (BP-GLOBAL-AC-006).
- Sensitive data is minimized, purpose-bound, redacted from telemetry and retained or deleted under the approved data-class policy (BP-GLOBAL-AC-007); retention periods are planning values for counsel (LB-08), not set here.

Evidence the release profile must record per critical journey of this feature: representative device/OS and adverse network, warm/cold/cache states, percentile task time, error rate, transferred bytes and memory, the measurement method and raw trace, the abort threshold and its owner (`UX_SPEC.md` section 9, UX-BUDGET-AC-001).

Feature-specific constraints:
- **Scale (planning only, FIRST_SCHOOL_PORTAL_V1 section 9; LB-33 and LB-34 calibrate):** up to 150 staff accounts and 1,500 learners at one school implies tickets and devices in the low thousands per tenant; list and count queries must stay index-backed (tenant, school, created_at, id) and the dashboard counts are computed DB-side over the full scoped set, never over a capped page.
- **Availability and RPO/RTO:** the support desk is not a safety-critical path; it follows the platform backup/restore targets (LB-32). A ticket acknowledged by the server is durable; a ticket typed but not submitted is lost with the tab, and the UI says so. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- **Localisation:** English only for the first profile (OWNER-UX-001 question 1); ticket text is stored as UTF-8 untouched, never case-folded or transliterated; timestamps display in the school timezone (BP-GLOBAL-AC-006).
- **Data retention:** tickets, custody events and audit facts are retained under the approved data-class policy; custody history is never purged to hide a transition. Retention periods are OPEN (LB-08 sets them).
- **Concurrency:** assignment and closure use compare-and-set on a ticket version; custody changes append in order.

---

## Observability & Operations

Every operation emits a redacted structured log line (operation id, request id, tenant and school as opaque ids, outcome class, latency; never request bodies, credentials, tokens or personal data), a counter and latency histogram by outcome, and an audit fact for protected mutations (BP-AUDIT-WRITE-001). Authorization denials are counted and logged without protected identifiers or payloads. Production signals follow BP-GLOBAL-AC-011: user-outcome success, failures, latency, traffic, saturation, queue and reconciliation age, and denials, without high-cardinality or personal-data labels. The alert owner is decided (the platform owner as solo on-call in school hours, OWNER-OPS-001-ONCALL) and alerts route through the OPS-ALERTING-001 provider; numeric alert thresholds and runbooks are profile evidence (LB-26) that stay OPEN until the owner sets them, and any recommended default in this file is a planning value; product analytics and session replay stay off for the first school (LB-26).

Feature-specific signals: counters for `ict.ticket.created|assigned|closed`, `ict.device.custody_changed`, `ict.integration.refused` (reason class only: stale_account, stale_environment, missing_reviewer, helpdesk_only), and `ict.access.denied` by operation family. Age of the oldest open critical ticket is the user-outcome signal (no ticket id or title as a label). A rising count of `ict.integration.refused` or of denials on secret/impersonation/recovery/production routes is a security signal with a named on-call (the platform owner as solo on-call in school hours, OWNER-OPS-001-ONCALL, decided). Two signals are zero-tolerance and need no calibration: any `2xx` returned by a secret, impersonation, recovery, provider-activation or production route to an actor whose only grant is `ict.support.*` pages immediately, and any persisted ticket row that a nightly re-scan by the content-screen helper still matches raises a security ticket (`ict_content_screen_miss_total` > 0). Runbook entries: contain a leaked credential found in a ticket (redact the row, rotate through the provider custody process owned by BP-INT-PROVIDER-001, record an incident under BP-INCIDENT-MANAGE-001); revoke an ICT grant and sessions; disable the module by kill switch. Support tooling: an operator audit search by ticket id and actor (BP-AUDIT-SEARCH-001) that never exposes ticket text beyond what the ICT capability already shows.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation | Recovery |
|---|---|---|---|---|
| Network loss during a write | Client request timeout or transport error; no response | Explicit offline/failed state; nothing is saved locally; message says unsaved input is lost if the tab or device is lost | Retry online with the same `intent_id`; the server returns the first outcome (zero-or-one effect) | User retries; if the outcome is indeterminate the UI shows status and reconciles on next load |
| Duplicate or replayed request | Idempotency key collides with an existing intent bound to the same operation, actor, scope and digest | Original result returned; no second record | `idempotency_key` bound to operation + intent + actor/scope + semantic digest; a different digest under the same key is a conflict | None needed; the duplicate is observable in the audit trail |
| Concurrent edit of one record | Version or compare-and-set mismatch | Conflict message naming the changed fields; the user's draft is kept on screen | One ordered outcome; the loser is never silently overwritten | User reloads and reapplies; history preserved |
| Lost response after commit | Client sees timeout though the server committed | Status lookup by intent id shows committed | Reconcile by `intent_id`; uncertainty never converts to a second effect | Read the committed state; no retry-driven duplication |
| Access revoked mid-flow | Authorization re-evaluated at each protected boundary; grant or session revoked | Next call returns the standard denial; screen shows the denied state and keeps no protected data | A revoked actor's in-flight intent is refused at commit, not honoured from a stale check | Re-grant through the grant workflow; sessions re-established through the BFF |
| Sibling-school or foreign-tenant identifier supplied | Scope predicate returns no row | Uniform not-found; no existence signal | No state change | None; denial counted and logged without identifiers |
| Ticket text contains a secret | Content screen flags secret-shaped values on create/update | Ticket saved with the secret replaced by a marker; requester told what was removed and to rotate it | Redaction happens before persistence, so a retry cannot store the original | Rotate the exposed secret through provider custody; audit fact `ict.ticket.redacted` |
| Provider outage while a ticket is open | Technician cannot reproduce; provider status unknown | Ticket stays open or is closed as `resolved locally, no provider effect evidenced` | Closure evidence class is recorded; no provider effect is claimed (BP-ICT-SUPPORT-TICKET-AC-001) | Reopen when provider evidence arrives; correction is a new version, not an overwrite |
| Custody change races with a second change | Version mismatch on the device row | Conflict shown with the latest custodian | Custody events are append-only and ordered; the loser retries against the new current custodian | Reapply the intended change; history shows both attempts' outcomes |
| Integration change applied against a stale account or environment | Apply compares the bound account/environment to the current service record | Refusal naming the stale binding class; no configuration effect | `apply` is `ZERO_OR_ONE`; a refused apply creates no effect and is repeatable only after re-review | Propose a new change bound to the current account and a fresh reviewer |
| ICT grant revoked while a ticket dialog is open | Capability re-checked at each protected call | Dialog actions return the denied state; the draft text remains on screen but is not saved | Revoked intent is refused at commit | Re-grant or hand the ticket to another technician |

---

## Rollout, Migration & Feature Flags

Release-profile gating comes first: a requirement not named by an approved profile has no reachable success path (BP-RELEASE-AC-001), so this feature ships dark. Nothing is activated by deploying code; activation is the ADR-007 runtime envelope plus the owner's trust decisions (TRUST-R1 by 2026-10-30, TRUST-R2 by 2026-11-16, PROFILE-R1 by 2026-11-06), and no live Supabase action happens before development and testing are complete (owner policy 2026-09-29). Schema changes follow expand/contract: add nullable or new tables and backfill first, dual-read behind the flag, switch reads, then contract in a later release; every migration has a rehearsed rollback or forward-recovery path (BP-GLOBAL-AC-010). A kill switch disables the feature's routes server-side and leaves data intact.

Feature-specific order: (1) migrations creating the five `ict_*` tables with RLS and `tenant_id`, no reads switched; (2) backfill from `tenant_settings` rows prefixed `it_ticket_` / `it_device_` mapping `organization_id` to the leaf school, rows without a resolvable leaf are quarantined for review, never defaulted to tenant-wide; (3) dual-read comparison in a non-production environment; (4) capability introduction (`ict.*`) with grant mapping decided in Feature 21; (5) switch reads, leave the old rows read-only for one release; (6) contract later. The service/integration-change endpoints (the only ones that can touch a provider) ship last and stay behind a separate flag that is off until an owner decision names the provider accounts (OPEN, `DECISION::BP-ICT-INTEGRATION-ADMIN-001`). Kill switch: `ict-support` module routes answer the standard disabled response; data and audit stay intact. Rollback: expand-phase migrations are additive; the old JSON rows remain authoritative until step 5.

---

## Dependencies, Risks & Open Questions

**Upstream:** [Feature 21 — Identity relationships](feature-21-identity-relationships.md) (principal binding, grants, delegation ceilings); platform controls BP-AUTHORITY, BP-AUDIT-ATOMICITY-001, BP-REVOCATION-001, BP-ERROR-CONTRACT-001 and the ADR-007 catalogue (release-authority lane); provider custody BP-INT-PROVIDER-001 (BPB-PROVIDER-CUSTODY). **Downstream:** none depends on this feature; support-desk views in later department features reuse its capability set.

| Risk | Mitigation |
|---|---|
| Existing role-label authority (`TECHNICIAN`) is mistaken for a capability model and silently widens | D3 replaces role-label checks with the `ict.*` capability set and adds a negative test per excluded authority |
| Ticket text becomes a secret store or an identity-recovery channel | Server-side content screen, closed category vocabulary, explicit refusal to route tickets into recovery, impersonation or production |
| JSON-in-`tenant_settings` rows cannot express leaf scope or history | Dedicated tables with FK to the leaf school and append-only custody events (Data Model) |
| Client and backend status vocabularies drift (`on_hold` exists only in the portal type) | One backend-defined vocabulary generated into clients; DTO rejects unknown values |

| Open question | Owner | Due |
|---|---|---|
| Which provider accounts and environments may be configured through the product, if any (`DECISION::BP-ICT-INTEGRATION-ADMIN-001`) | Owner (OWNER-PROVIDER-001 extension) | Before D3 for integration admin; PROFILE-R1 2026-11-06 for the profile decision |
| Approved-reference format for a service record (`DECISION::BP-ICT-SERVICE-INVENTORY-001`) | Architecture lane | Before D3 starts |
| Does the ICT capability set fit the OWNER-GRANT-001 grant model unchanged (`DECISION::BP-ICT-SUPPORT-AUTHORITY-001`) | Feature 21 lane with owner | TRUST-R1 2026-10-30 |
| Retention period for tickets and custody history | Counsel via LB-08 | PROFILE-R1 2026-11-06 |

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-RETENTION** (DECIDED-PENDING-EVIDENCE). Retention and legal-hold periods across 40+ specs (audit facts, operational logs, files, messages, tickets, membership history, reading history, visitor/round/incident evidence, archived tenants, events, receipts, job rows, error reports, signals, outbox payloads, consumed-invitation hashes). **Decided value:** Counsel sets every period in the LB-08 matrix; no retention period is defaulted in code (convention 14) and nothing is collected for real before the matrix exists. Provisional planning targets handed to counsel as the brief: platform audit facts and denial facts referencing restricted domains never shorter than the longest case retention the matrix sets (feature 10); visitor entries and round observations 12 months, incident evidence per matrix with legal hold (feature 33); non-financial provider receipts 13 months, financial receipts kept with the financial record they settle (feature 55); job rows 30 days completed and 90 days failed/blocked/cancelled with payloads nulled at completion (feature 95); backend error reports at most 30 days (LB-26, feature 83); event feed: no promised horizon, full resync beyond the watermark (feature 26); tertiary signal/evidence per feature 85 NFR; archived-tenant deletion after confirmed data return within counsel's period, with backup age-out shorter than the deletion promise or purge-on-request (LB-06-F12, LB-08-RIGHTS-INCIDENT). Every implementation reads the period from a versioned policy row and refuses to purge or to promise retention when the row is absent. Evidence that changes it: counsel's signed matrix (draft 2026-11-13, final 2026-11-27).
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **CAPABILITY-NAMES** (DECIDED). Capability, event and metric names (13 department.read/manage, convention 20, 20 ICT capabilities, 26 native session paths, 57 catalogue ids per journey). **Decided value:** Names in specs are working labels. The target shape domain.resource.action is assigned together with catalogue_operation_id by LB-09 at the 2026-10-24 row freeze for list A, and at admission for anything later; metrics are snake_case with unit suffix and no tenant, learner or free-text label values. No name creates authority. The ICT capability set fits the OWNER-GRANT-001 grant model unchanged as catalogued per-operation capabilities (feature 20 stays disabled in release 1).
- **O-20-1** (DECIDED). Which provider accounts may be configured through the product (ICT integration admin)? **Decided value:** None: provider accounts and secrets are configured only through the deployment secret stores by the owner; no product route configures a provider.
- **O-20-2** (DECIDED). Approved-reference format for an ICT service record. **Decided value:** A closed typed reference {kind from a versioned vocabulary, opaque identifier, optional display label}; validated by DTO; never a URL with credentials, a secret or free text used for routing.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

Every executable anchor of this feature is a Jest case in the backend. The acceptance criteria are server-boundary invariants (scope refusal, idempotency, concurrency, append-only history, no automatic consequence), and under CLAUDE.md rule 8 and ADR-006 client guards and screens are presentation controls only, so NestJS is the authoritative surface that must prove them; the graph also declares no `.test.tsx`, Playwright or Flutter test path for these tasks. A portal state or accessibility anchor would need a UI-provable criterion plus a Vitest file under `new_paths` in `features/anchors/BPA-ICT-SUPPORT.json`; none is invented here, and the screen states in the Screen Requirements section are verified by the accessibility checks below and the D4/D5 review rather than by an anchor. Pyramid and ownership by graph task:

| Layer | Graph task | What it proves | Anchor files (count of cases) |
|---|---|---|---|
| Specification trace | PRODUCT-D1-BPA-ICT-SUPPORT | every requirement and AC of this file is traceable to PRODUCT_SPEC (SPEC-CASE requirement-trace) | `requirement-trace` (5) |
| Unit: policy helper | PRODUCT-D2-BPA-ICT-SUPPORT | the nonactivating, versioned policy-input and target-contract boundary behaves per the AC without enabling any operation | `backend/src/common/graph-ict-support-policy-helper.spec.ts` (5) |
| Unit and contract: server trust/data primitives | PRODUCT-D3-BPA-ICT-SUPPORT | DTO validation, explicit tenant/school/resource predicates, idempotency and OpenAPI contract of the server primitives | `backend/src/it-support/dto/create-ticket.dto.spec.ts` (1); `backend/src/it-support/it-support.controller.spec.ts` (3); `backend/src/it-support/it-support.service.spec.ts` (1) |
| Integration: joined journey | PRODUCT-D4-BPA-ICT-SUPPORT | primitives compose into the admitted portal journeys with the right states and no direct provider access | `backend/src/it-support/dto/create-ticket.dto.spec.ts` (1); `backend/src/it-support/it-support.service.spec.ts` (4) |
| Acceptance, adverse and mutation | PRODUCT-D5-BPA-ICT-SUPPORT | the AC holds in the target environment, adverse cases are refused, and each controlling check fails when mutated | `backend/src/common/graph-ict-support-acceptance.spec.ts` (5) |

Gates that must pass before any anchor is claimed (CLAUDE.md verification battery; no result is claimed by this spec):
- Backend authoritative run: verify `docker info` first (a dead daemon gives a false green), then `node scripts/canonical-backend-verification.mjs run` and, immediately before reporting, `node scripts/canonical-backend-verification.mjs check`; coverage gate 99/99/99/81 (lines/statements/functions/branches).
- Fast mirror `bash scripts/ci-local-gates.sh`, including the `tsc` gate (ts-jest is transpile-only, so type errors do not fail unit tests), lint, the god-file caps and the semgrep invariants ratchet (`bash scripts/semgrep-invariants-ratchet.sh`; the finding count may never exceed `.semgrep-baseline`).
- OpenAPI freshness: `cd backend && npm run swagger:export`; the `openapi-freshness` gate fails a PR that changes controllers or DTOs without the regenerated `backend/openapi.json`; the TypeScript and Dart projections are regenerated only by the pinned scripts.
- Portal pages touched by D4: `pnpm --filter @brightpath/portal test` (Vitest), MUI only, no direct Supabase business-data calls.
- Mutation proof for every controlling check (BP-GLOBAL-AC-012): revert the guard, watch the anchor fail, restore, watch it pass; the receipt is retained with the anchor, and no skip, mask or implementation-authored assertion is sole proof.
- Real database: migrations and RLS are exercised against a disposable PostgreSQL through the canonical runner, with the non-bypassing role used for RLS negatives and the service role used to prove the backend adds its own predicates; where the runner cannot supply it the item stays OPEN rather than being mocked.
- Load, device and network budgets: profile evidence (UX_SPEC section 9), OPEN until measured; Flutter and device tests are not applicable to the first-school profile.

Feature-specific negative and adversarial cases that D3 to D5 must contain: (1) a capability-matrix test asserting that the ICT support capability set contains none of secret read, impersonation, identity recovery, provider activation, production access or release authority, and that each such route returns the same denial; (2) a sibling-school test (S1 technician against S2 tickets, devices, services, integration changes); (3) a secret-shaped-content fixture set (passwords, bearer tokens, recovery links, API keys) proving redaction before persistence and before logging; (4) a stale-binding matrix for integration changes (stale account, stale environment, missing reviewer, proposer equals reviewer, helpdesk-only actor); (5) a custody race with replayed intents; (6) a closure test proving no provider-effect claim without evidence. Load: the dashboard counts query is exercised at the planning scale and its plan checked for index use; no latency figure is asserted (OPEN).

---

## DevSecOps & Supply Chain

STRIDE per operation family (mitigations name the control that the anchors prove):

| Operation family | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|---|---|---|---|---|---|---|
| Tickets (create, assign, close) | Requester is the verified actor; assignee must hold an ICT grant for the same leaf | Closed status vocabulary; compare-and-set on version; DTO whitelist | Atomic audit fact with actor and intent id | Requester sees own tickets only; secrets screened from text and logs | Pagination cap, bounded text, per-route throttle | No route from a ticket to recovery, impersonation or production; capability set excludes them |
| Device inventory and custody | Technician identity from session | Append-only custody events; unique asset tag per leaf | Custody event records actor and reason | No credentials or device content stored; minimized projection | List capped at 100; keyset paging | Inventory read does not imply any user-association or impersonation grant |
| Service records | Owner id verified | References validated against an approved format; CHECK forbids secret-shaped values | Audit of every change | Stores references and owner/status only | Bounded record count per leaf | A record never enables a provider or yields a credential |
| Integration changes | Proposer and reviewer are distinct verified principals | Apply compares bound account/environment to current; stale is refused | Propose, review and apply each audited with evidence ref | No secret value in the request, response or log | Throttled; at most one pending change per service | Separate propose/review/apply capabilities; helpdesk role cannot reach any of them |

OWASP API Security Top 10 (2023) mapping: API1 broken object-level authorization and API5 broken function-level authorization are answered by the explicit tenant/school/resource predicate plus capability per operation and the uniform not-found; API2 broken authentication by the ADR-005 BFF session (opaque HttpOnly cookie, CSRF contract, no provider token in browser JavaScript); API3 broken object property-level authorization by per-partition response allowlists and DTO whitelisting; API4 unrestricted resource consumption by pagination (max 100), bounded payloads and per-route throttling (limits are provisional until LB-34); API6 unrestricted access to sensitive business flows by idempotent, reviewed workflows; API7 SSRF is not applicable (no server-side fetch of caller URLs in this feature); API8 security misconfiguration by Helmet and the SECURITY_SPEC header policy; API9 improper inventory management by OpenAPI as the single operation inventory and release-profile discovery (LB-12); API10 unsafe consumption of APIs by treating any provider data as untrusted and unverified until reconciled.

Tooling and supply chain: the semgrep rules live in `.claude/semgrep/brightpath-invariants.yml` and run as a ratchet; new invariants for this feature are added there, never as one-off scripts. Secrets are never in code, fixtures or logs; provider credentials stay in custody outside this feature and rotate through the provider-custody process. This feature introduces no new third-party dependency by design; if D3 needs one, record licence, maintenance status, known CVEs and a pinned lockfile entry first, and regenerate the SBOM (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`). Service roles are least-privilege: the backend `service_role` is used only through the Prisma service with explicit predicates, and no client receives a service key. A signed-release impact exists only through ADR-007: this feature adds catalogue operations that stay unlisted until the owner's trust decisions.

Dependencies: none new. Secrets handling specific to this feature: a ticket body is treated as hostile input and a likely accidental secret store, so it is scanned server-side by the new `it-support-content-screen.helper.ts` before persistence, logging and telemetry (no shared secret-redaction helper exists today: `common/pii-mask.util.ts` exports only `maskPhone` and `scrubPhoneNumbers` and is reused for that class). The screen's minimum closed pattern set, each with a positive and negative fixture: JWT-shaped strings (`eyJ...` three dot-separated base64url parts), `Bearer`/`Basic` authorization values, PEM private-key blocks, provider-key prefixes (`sk_live_`, `sk_test_`, `AKIA`, `ghp_`, `xox`), `password`/`passcode`/`pin` followed by a value, URLs whose query carries `token`, `code`, `access_token` or `refresh_token`, and phone numbers via `scrubPhoneNumbers`; a match is replaced by a typed marker and counted by class; if a secret is found, the exposure is an incident (BP-INCIDENT-MANAGE-001) and rotation goes through provider custody, not through this module. Semgrep: add a rule that fails any `it-support` code path importing a provider-secret reader, an impersonation helper or a recovery service, and a rule that fails role-label authority (`UserRole.TECHNICIAN`) in the new capability checks.

---

## Code Quality & Consistency

Layering is controller -> service -> helper: controllers validate DTOs and delegate (cap 150 lines), services orchestrate (cap 200 lines), and scope predicates, transitions and policy rules live in extracted `-helper.ts` / `-guard.ts` files (uncapped); portal sources stay under 300 lines per file by extracting components and hooks. The god-files guard denies growing an over-limit file, so plan edits under the caps. Errors use the registered error envelope and codes (BP-ERROR-CONTRACT-001); ids follow BP-IDENTIFIER-CONTRACT-001. Never hand-edit generated files (`apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml`, generated OpenAPI clients); regenerate through the pinned scripts and review the whole diff. Naming follows the existing module conventions (`<module>.controller.ts`, `<module>-<concern>.helper.ts`, DTOs under `dto/` with `*.dto.spec.ts`).

Existing modules to reuse and extend (from the D3 write paths): `backend/src/it-support`, `backend/src/it-support/dto`. Reuse `common/organization-scope.helper`, `common/keyset-pagination.helper` and `common/tenant-timezone.util` rather than re-implementing scope, paging or timezone logic.

Concrete reuse: keep `it-support-ticket-scope.helper.ts` (organization scope predicates, atomic status update) and `it-support-stats.helper.ts` as the pattern for new helpers; add `it-support-device-custody.helper.ts`, `it-support-integration-change.helper.ts` and `it-support-content-screen.helper.ts` rather than growing `it-support.service.ts` (currently 198 of 200 lines). Replace the role-label guard in `it-support-ticket-scope.helper.ts` (`MANAGER_ROLES`) with capability resolution from the canonical principal model once Feature 21 supplies it. Align the portal status type in `apps/portal/src/lib/api/itSupport.ts` (`on_hold` present, absent from the backend `TICKET_STATUSES`) by generating the type from OpenAPI.

---

## UX Content, Design System & Accessibility

Web uses MUI v7 only (`sx` or `styled()`, no Tailwind in new code) with the portal theme tokens; native Material 3 is not in scope for the first-school profile. Information architecture follows ROUTE_CLASSIFICATION.md (admin workflows under `/portal/*`); navigation and discovery show only operations the active release profile lists, and a deep link to a disabled operation is denied by the server. Copy is plain language: every error says what happened and what to do next, never blames the user and never exposes internal ids or provider text (UX_SPEC). Required screen states for every view: loading, empty, partial, error, offline, stale, denied, conflict, success. Localisation and RTL readiness: strings externalised, no concatenated sentences, plural and gender formatting through the message system, long and multi-part names and non-Latin scripts supported, dates and numbers formatted by locale in the school timezone; the first profile ships English only (OWNER-UX-001). Responsive and low-bandwidth: usable at phone width on a current low-end Android in Chrome, no unbounded lists or images, skeletons instead of spinners that hide layout, and no feature depends on a service worker.

Accessibility checks (WCAG 2.2 AA, BP-GLOBAL-AC-008) and how they are tested: keyboard-only completion of each journey (Vitest plus manual script), accessible names, roles and live regions for status and conflict messages (testing-library queries by role), colour contrast of tokens (design token check), target size at least 48 x 48 CSS px (UX_SPEC section 7; the 24 px WCAG floor only as a recorded exception), focus order and focus return for dialogs, reduced motion, screen-reader pass on the primary journeys (NVDA with Chrome) recorded as profile evidence, and error identification in text rather than colour alone.

Copy examples: ticket dialog hint "Do not paste passwords, codes or recovery links. We remove anything that looks like one."; denial "You do not have access to this. Ask your school administrator if you need it."; stale integration change "This change was prepared for a different account or environment, so it was not applied. Ask for it to be reviewed again." Closure dialog offers "Resolved here" and "Needs the provider" and never "Fixed by provider" without an evidence attachment reference.

---

## Compliance & Data Governance

Governing decisions are LB-08 (legal and privacy matrix, retention, lawful basis, rights handling) and the planning default of a standalone, staff-only, English-medium day school whose country is the owner's one outstanding fact (LB-04-FACTS). No legal period, lawful basis or cross-border conclusion is asserted here; each is a planning value for counsel. The platform principles that apply to every data class below: minimise at collection, bind to a purpose, redact from telemetry, encrypt as required, retain and delete under the approved data-class policy, and keep an audit trail of protected mutations (BP-GLOBAL-AC-007).

| Data class | Treatment |
|---|---|
| Staff name and work email (requester, technician) | Minimised; purpose: support operation; visible only to the requester, assignee and scoped ICT staff; retention by LB-08 (OPEN) |
| Device custody (who holds which device) | Personal data of staff and learners; purpose: asset accountability; history retained, never silently purged; learner-held devices only if a profile names them (not in V1) |
| Ticket free text | Untrusted, may contain accidental secrets or personal data; screened; never copied to telemetry; deletable on rights request after the retention class allows |
| Service/integration references | Business metadata, no secrets; owner and status only |
| Audit facts | Opaque ids and operation names; retained under the audit class; rights handling follows LB-08 |

Lawful basis and consent: school-as-controller handles ICT support under its legitimate interest in operating its systems; this is a planning assumption for counsel, not a conclusion. Subject access and export: handled manually through the school in V1 (list B recommendation for the rights rows); the data model keeps requester and custodian ids queryable so a manual export is possible. Cross-border transfer: hosting is Vercel and Supabase (LB-28, LB-08); the processing region is OPEN until the country fact (LB-04-FACTS) and the legal matrix settle. Processor obligations: the hosting providers are processors under the agreement LB-08 covers; no ICT-specific processor is added.

---

## Documentation & Support

API documentation is the generated OpenAPI/Swagger from DTO and decorator metadata (`backend/openapi.json`); every new endpoint carries summary, DTO schemas, error responses and an example. Docs to update in the same change as the code: `docs/architecture/ROUTE_CLASSIFICATION.md` for new portal routes, `docs/architecture/RBAC.md` for the capability additions, `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` only through the governed graph process, and the living reference for the feature. Release notes name the profile row and state plainly whether the operation is enabled. Training material and support routes are written only for operations the active profile enables; for the first school, nothing in this feature is enabled, so no end-user guide ships with it.

Add an operator runbook page "Contain a secret found in a support ticket" and an ICT administrator guide only when the profile enables the module; until then keep the capability matrix and the refusal list in `docs/architecture/RBAC.md` so reviewers can see what the ICT capability set excludes.

---

## Blueprint Reconciliation

BLUEPRINT.md chapter 5 (candidate department outcome `BP-DEPT-ICT-001`) and section 5.2 (ICT family boundary) are the only normative spans behind this feature; the independent review record is `docs/architecture/blueprint-reviews/2026-09-13/a-independent.json`.

**Resolved points**
- The Blueprint states the outcome as "support visibility does not grant secrets, provider activation, identity recovery, impersonation, production access or release authority." PRODUCT_SPEC turns this into five requirements; nothing in FIRST_SCHOOL_PORTAL_V1 or the owner decisions contradicts it.
- The Blueprint names no ICT role, endpoint or storage model. The live `it-support` module (role-label `TECHNICIAN` authority; JSON rows in `tenant_settings`) therefore satisfies no requirement by existing: it is a gap to close, recorded under Assumptions and Data Model, not a conforming implementation.

**OPEN items**
- OPEN (decision id `DECISION::BP-ICT-INTEGRATION-ADMIN-001`): which provider accounts and environments may ever be configured through the product is undecided; no provider is named by the owner for ICT administration (OWNER-PROVIDER-001 covers only transactional email). Until decided, `apply` stays absent.
- OPEN (decision id `DECISION::BP-ICT-SERVICE-INVENTORY-001`): the approved-reference format for a service record is not defined by any accepted spec; no value is invented here.
- OPEN (decision id `DECISION::BP-ICT-SUPPORT-AUTHORITY-001`): whether the ICT capability set maps onto the OWNER-GRANT-001 grant model unchanged or needs a new grant class is a Feature 21 decision.

### Source candidates and spans (from BLUEPRINT_RECONCILIATION.json)

| Candidate | Outcome | Disposition | Carried by |
|---|---|---|---|
| `BP-CAND-0165` | ICT support can resolve incidents without acquiring secret or release authority. | ACCEPTED | BP-ICT-DEVICE-INVENTORY-001 (FR-011), BP-ICT-INTEGRATION-ADMIN-001 (FR-012), BP-ICT-SERVICE-INVENTORY-001 (FR-013), BP-ICT-SUPPORT-AUTHORITY-001 (FR-014), BP-ICT-SUPPORT-TICKET-001 (FR-015) |

| Span | BLUEPRINT.md location | Classification | Excerpt | Candidate |
|---|---|---|---|---|
| `BP-SPAN-0265` | ## 4.10 Authentication Security Controls > # 5. Candidate Department Outcomes | NORMATIVE | \| `BP-DEPT-ICT-001` \| Device/service inventory, support and integration administration \| Credential separation, support impersonation, device/user privacy and provider authority \| | `BP-CAND-0165` |
| `BP-SPAN-0277` | ## 5.1 Shared candidate contract > ## 5.2 Family-specific safety boundaries | NORMATIVE | - **ICT:** support visibility does not grant secrets, provider activation, identity recovery, impersonation, production access or release authority. | `BP-CAND-0165` |

### Requirement decisions (from BLUEPRINT_REQUIREMENT_DECISIONS.json)

| Requirement | Decision id | Disposition | Register parent | Source refs | Candidates |
|---|---|---|---|---|---|
| `BP-ICT-DEVICE-INVENTORY-001` | `DECISION::BP-ICT-DEVICE-INVENTORY-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§5\|BLUEPRINT.md#BP-CAND-0165 | BP-CAND-0165 |
| `BP-ICT-INTEGRATION-ADMIN-001` | `DECISION::BP-ICT-INTEGRATION-ADMIN-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§5\|BLUEPRINT.md#BP-CAND-0165 | BP-CAND-0165 |
| `BP-ICT-SERVICE-INVENTORY-001` | `DECISION::BP-ICT-SERVICE-INVENTORY-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§5\|BLUEPRINT.md#BP-CAND-0165 | BP-CAND-0165 |
| `BP-ICT-SUPPORT-AUTHORITY-001` | `DECISION::BP-ICT-SUPPORT-AUTHORITY-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§5\|BLUEPRINT.md#BP-CAND-0165 | BP-CAND-0165 |
| `BP-ICT-SUPPORT-TICKET-001` | `DECISION::BP-ICT-SUPPORT-TICKET-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§5\|BLUEPRINT.md#BP-CAND-0165 | BP-CAND-0165 |

Every decision above carries `implementation_approval: false`, `activation_approval: false` and `canonical_blueprint_admission: false`; none selects a policy value, provider, threshold or profile. Draft status of this file follows from that.

---

## Acceptance Criteria (Gherkin)

### US-20.1 — ICT support reads a minimized support surface without acquiring secret authority

#### Scenario: An ICT support role reads an authorized minimized ticket/device inventory but cannot inspect provider secrets (BP-ICT-SUPPORT-AUTHORITY-AC-001)
*   **Given** tenant A has leaf schools S1 and S2, and a technician holding the ICT support capability for S1 only
*   **And** the operation or boundary of `BP-ICT-SUPPORT-AUTHORITY-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the controlled boundary is exercised, including by operations outside the granted capability set (outcome under test: ICT support can resolve incidents without acquiring secret or release authority)
*   **Then** an ICT support role reads an authorized minimized ticket/device inventory but cannot inspect provider secrets, impersonate users, recover identity or activate production via that role

---

### US-20.2 — Register and correct ICT devices with custody history

#### Scenario: Inventory visibility reveals no credentials, private device content or implied impersonation grant (BP-ICT-DEVICE-INVENTORY-AC-001)
*   **Given** an ICT technician scoped to leaf school S1 and an unregistered laptop with an asset tag
*   **And** the operation or boundary of `BP-ICT-DEVICE-INVENTORY-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: register or correct an ICT device record with minimum custody and user-association data
*   **Then** inventory visibility reveals no credentials, private device content or implied impersonation grant
*   **And** changed custody preserves history and current tenant/resource predicates

---

### US-20.3 — Raise, assign and close a scoped support ticket

#### Scenario: A ticket cannot escalate to identity recovery, impersonation or production access (BP-ICT-SUPPORT-TICKET-AC-001)
*   **Given** a staff requester at S1 and a technician with the ICT support capability for S1
*   **And** the operation or boundary of `BP-ICT-SUPPORT-TICKET-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: create, assign and close a scoped support ticket using the minimum diagnostics and actual support authority
*   **Then** A ticket cannot escalate to identity recovery, impersonation or production access
*   **And** unsafe diagnostic content is excluded and closure does not claim a provider effect without evidence

---

### US-20.4 — Record service and integration dependencies without activating anything

#### Scenario: A service record cannot authorize production credentials or enable an integration (BP-ICT-SERVICE-INVENTORY-AC-001)
*   **Given** an ICT administrator at S1 and a named service dependency with an approved provider reference
*   **And** the operation or boundary of `BP-ICT-SERVICE-INVENTORY-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: register or update an ICT service/integration dependency without granting provider activation or secret access
*   **Then** A service record cannot authorize production credentials or enable an integration
*   **And** it stores only approved references and owner/status metadata with explicit separate authority dependencies

---

### US-20.5 — Apply an approved integration configuration change only under exact authority

#### Scenario: Ordinary helpdesk access cannot change provider credentials or activate a service (BP-ICT-INTEGRATION-ADMIN-AC-001)
*   **Given** a service record at S1 with a reviewed configuration change request naming an exact provider account and environment
*   **And** the operation or boundary of `BP-ICT-INTEGRATION-ADMIN-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: apply a separately approved integration configuration change under exact provider/account and custody authority
*   **Then** ordinary helpdesk access cannot change provider credentials or activate a service
*   **And** stale account/environment and missing reviewer evidence refuse the configuration effect

---

## Test Coverage Map

One row per `ac_map` entry of every graph task; machine-readable twin: `features/anchors/BPA-ICT-SUPPORT.json`. D1 rows prove the specification trace; D2 the nonactivating policy-input and target-contract boundary; D3 the server trust/data primitive; D4 the joined journey across admitted surfaces; D5 target acceptance, adverse cases, mutation and recovery evidence.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| US-20.2 Inventory visibility reveals no credentials, private device content or implied impersonation grant | PRODUCT-D1-BPA-ICT-SUPPORT | BP-ICT-DEVICE-INVENTORY-001 | BP-ICT-DEVICE-INVENTORY-AC-001 | `SPEC-CASE requirement-trace` |
| US-20.5 Ordinary helpdesk access cannot change provider credentials or activate a service | PRODUCT-D1-BPA-ICT-SUPPORT | BP-ICT-INTEGRATION-ADMIN-001 | BP-ICT-INTEGRATION-ADMIN-AC-001 | `SPEC-CASE requirement-trace` |
| US-20.4 A service record cannot authorize production credentials or enable an integration | PRODUCT-D1-BPA-ICT-SUPPORT | BP-ICT-SERVICE-INVENTORY-001 | BP-ICT-SERVICE-INVENTORY-AC-001 | `SPEC-CASE requirement-trace` |
| US-20.1 An ICT support role reads an authorized minimized ticket/device inventory but cannot inspect provider secrets | PRODUCT-D1-BPA-ICT-SUPPORT | BP-ICT-SUPPORT-AUTHORITY-001 | BP-ICT-SUPPORT-AUTHORITY-AC-001 | `SPEC-CASE requirement-trace` |
| US-20.3 A ticket cannot escalate to identity recovery, impersonation or production access | PRODUCT-D1-BPA-ICT-SUPPORT | BP-ICT-SUPPORT-TICKET-001 | BP-ICT-SUPPORT-TICKET-AC-001 | `SPEC-CASE requirement-trace` |
| US-20.2 Inventory visibility reveals no credentials, private device content or implied impersonation grant | PRODUCT-D2-BPA-ICT-SUPPORT | BP-ICT-DEVICE-INVENTORY-001 | BP-ICT-DEVICE-INVENTORY-AC-001 | `JEST-CASE backend/src/common/graph-ict-support-policy-helper.spec.ts::IctSupport policy helper BP-ICT-DEVICE-INVENTORY-AC-001 inventory visibility reveals no credentials` |
| US-20.5 Ordinary helpdesk access cannot change provider credentials or activate a service | PRODUCT-D2-BPA-ICT-SUPPORT | BP-ICT-INTEGRATION-ADMIN-001 | BP-ICT-INTEGRATION-ADMIN-AC-001 | `JEST-CASE backend/src/common/graph-ict-support-policy-helper.spec.ts::IctSupport policy helper BP-ICT-INTEGRATION-ADMIN-AC-001 ordinary helpdesk access cannot change provider credentials` |
| US-20.4 A service record cannot authorize production credentials or enable an integration | PRODUCT-D2-BPA-ICT-SUPPORT | BP-ICT-SERVICE-INVENTORY-001 | BP-ICT-SERVICE-INVENTORY-AC-001 | `JEST-CASE backend/src/common/graph-ict-support-policy-helper.spec.ts::IctSupport policy helper BP-ICT-SERVICE-INVENTORY-AC-001 a service record cannot authorize production credentials` |
| US-20.1 An ICT support role reads an authorized minimized ticket/device inventory but cannot inspect provider secrets | PRODUCT-D2-BPA-ICT-SUPPORT | BP-ICT-SUPPORT-AUTHORITY-001 | BP-ICT-SUPPORT-AUTHORITY-AC-001 | `JEST-CASE backend/src/common/graph-ict-support-policy-helper.spec.ts::IctSupport policy helper BP-ICT-SUPPORT-AUTHORITY-AC-001 an ict support role reads an authorized minimized ticket/device` |
| US-20.3 A ticket cannot escalate to identity recovery, impersonation or production access | PRODUCT-D2-BPA-ICT-SUPPORT | BP-ICT-SUPPORT-TICKET-001 | BP-ICT-SUPPORT-TICKET-AC-001 | `JEST-CASE backend/src/common/graph-ict-support-policy-helper.spec.ts::IctSupport policy helper BP-ICT-SUPPORT-TICKET-AC-001 a ticket cannot escalate to identity recovery, impersonation` |
| US-20.2 Inventory visibility reveals no credentials, private device content or implied impersonation grant | PRODUCT-D3-BPA-ICT-SUPPORT | BP-ICT-DEVICE-INVENTORY-001 | BP-ICT-DEVICE-INVENTORY-AC-001 | `JEST-CASE backend/src/it-support/it-support.controller.spec.ts::IctSupport D3 server primitive BP-ICT-DEVICE-INVENTORY-AC-001 inventory visibility reveals no credentials` |
| US-20.5 Ordinary helpdesk access cannot change provider credentials or activate a service | PRODUCT-D3-BPA-ICT-SUPPORT | BP-ICT-INTEGRATION-ADMIN-001 | BP-ICT-INTEGRATION-ADMIN-AC-001 | `JEST-CASE backend/src/it-support/it-support.controller.spec.ts::IctSupport D3 server primitive BP-ICT-INTEGRATION-ADMIN-AC-001 ordinary helpdesk access cannot change provider credentials` |
| US-20.4 A service record cannot authorize production credentials or enable an integration | PRODUCT-D3-BPA-ICT-SUPPORT | BP-ICT-SERVICE-INVENTORY-001 | BP-ICT-SERVICE-INVENTORY-AC-001 | `JEST-CASE backend/src/it-support/it-support.service.spec.ts::IctSupport D3 server primitive BP-ICT-SERVICE-INVENTORY-AC-001 a service record cannot authorize production credentials` |
| US-20.1 An ICT support role reads an authorized minimized ticket/device inventory but cannot inspect provider secrets | PRODUCT-D3-BPA-ICT-SUPPORT | BP-ICT-SUPPORT-AUTHORITY-001 | BP-ICT-SUPPORT-AUTHORITY-AC-001 | `JEST-CASE backend/src/it-support/it-support.controller.spec.ts::IctSupport D3 server primitive BP-ICT-SUPPORT-AUTHORITY-AC-001 an ict support role reads an authorized minimized ticket/device` |
| US-20.3 A ticket cannot escalate to identity recovery, impersonation or production access | PRODUCT-D3-BPA-ICT-SUPPORT | BP-ICT-SUPPORT-TICKET-001 | BP-ICT-SUPPORT-TICKET-AC-001 | `JEST-CASE backend/src/it-support/dto/create-ticket.dto.spec.ts::IctSupport D3 server primitive BP-ICT-SUPPORT-TICKET-AC-001 a ticket cannot escalate to identity recovery, impersonation` |
| US-20.2 Inventory visibility reveals no credentials, private device content or implied impersonation grant | PRODUCT-D4-BPA-ICT-SUPPORT | BP-ICT-DEVICE-INVENTORY-001 | BP-ICT-DEVICE-INVENTORY-AC-001 | `JEST-CASE backend/src/it-support/it-support.service.spec.ts::IctSupport D4 joined journey BP-ICT-DEVICE-INVENTORY-AC-001 inventory visibility reveals no credentials` |
| US-20.5 Ordinary helpdesk access cannot change provider credentials or activate a service | PRODUCT-D4-BPA-ICT-SUPPORT | BP-ICT-INTEGRATION-ADMIN-001 | BP-ICT-INTEGRATION-ADMIN-AC-001 | `JEST-CASE backend/src/it-support/it-support.service.spec.ts::IctSupport D4 joined journey BP-ICT-INTEGRATION-ADMIN-AC-001 ordinary helpdesk access cannot change provider credentials` |
| US-20.4 A service record cannot authorize production credentials or enable an integration | PRODUCT-D4-BPA-ICT-SUPPORT | BP-ICT-SERVICE-INVENTORY-001 | BP-ICT-SERVICE-INVENTORY-AC-001 | `JEST-CASE backend/src/it-support/it-support.service.spec.ts::IctSupport D4 joined journey BP-ICT-SERVICE-INVENTORY-AC-001 a service record cannot authorize production credentials` |
| US-20.1 An ICT support role reads an authorized minimized ticket/device inventory but cannot inspect provider secrets | PRODUCT-D4-BPA-ICT-SUPPORT | BP-ICT-SUPPORT-AUTHORITY-001 | BP-ICT-SUPPORT-AUTHORITY-AC-001 | `JEST-CASE backend/src/it-support/it-support.service.spec.ts::IctSupport D4 joined journey BP-ICT-SUPPORT-AUTHORITY-AC-001 an ict support role reads an authorized minimized ticket/device` |
| US-20.3 A ticket cannot escalate to identity recovery, impersonation or production access | PRODUCT-D4-BPA-ICT-SUPPORT | BP-ICT-SUPPORT-TICKET-001 | BP-ICT-SUPPORT-TICKET-AC-001 | `JEST-CASE backend/src/it-support/dto/create-ticket.dto.spec.ts::IctSupport D4 joined journey BP-ICT-SUPPORT-TICKET-AC-001 a ticket cannot escalate to identity recovery, impersonation` |
| US-20.2 Inventory visibility reveals no credentials, private device content or implied impersonation grant | PRODUCT-D5-BPA-ICT-SUPPORT | BP-ICT-DEVICE-INVENTORY-001 | BP-ICT-DEVICE-INVENTORY-AC-001 | `JEST-CASE backend/src/common/graph-ict-support-acceptance.spec.ts::IctSupport acceptance BP-ICT-DEVICE-INVENTORY-AC-001 inventory visibility reveals no credentials` |
| US-20.5 Ordinary helpdesk access cannot change provider credentials or activate a service | PRODUCT-D5-BPA-ICT-SUPPORT | BP-ICT-INTEGRATION-ADMIN-001 | BP-ICT-INTEGRATION-ADMIN-AC-001 | `JEST-CASE backend/src/common/graph-ict-support-acceptance.spec.ts::IctSupport acceptance BP-ICT-INTEGRATION-ADMIN-AC-001 ordinary helpdesk access cannot change provider credentials` |
| US-20.4 A service record cannot authorize production credentials or enable an integration | PRODUCT-D5-BPA-ICT-SUPPORT | BP-ICT-SERVICE-INVENTORY-001 | BP-ICT-SERVICE-INVENTORY-AC-001 | `JEST-CASE backend/src/common/graph-ict-support-acceptance.spec.ts::IctSupport acceptance BP-ICT-SERVICE-INVENTORY-AC-001 a service record cannot authorize production credentials` |
| US-20.1 An ICT support role reads an authorized minimized ticket/device inventory but cannot inspect provider secrets | PRODUCT-D5-BPA-ICT-SUPPORT | BP-ICT-SUPPORT-AUTHORITY-001 | BP-ICT-SUPPORT-AUTHORITY-AC-001 | `JEST-CASE backend/src/common/graph-ict-support-acceptance.spec.ts::IctSupport acceptance BP-ICT-SUPPORT-AUTHORITY-AC-001 an ict support role reads an authorized minimized ticket/device` |
| US-20.3 A ticket cannot escalate to identity recovery, impersonation or production access | PRODUCT-D5-BPA-ICT-SUPPORT | BP-ICT-SUPPORT-TICKET-001 | BP-ICT-SUPPORT-TICKET-AC-001 | `JEST-CASE backend/src/common/graph-ict-support-acceptance.spec.ts::IctSupport acceptance BP-ICT-SUPPORT-TICKET-AC-001 a ticket cannot escalate to identity recovery, impersonation` |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement feature 20 (BPA-ICT-SUPPORT) from @features/feature-20-ict-support.md on branch `feature/20-ict-support`.
Work strictly layer by layer, one graph task at a time, and only after the previous task's evidence is retained:
  D1 PRODUCT-D1-BPA-ICT-SUPPORT: keep the requirement trace (SPEC-CASE requirement-trace) true; do not edit requirements to fit code.
  D2 PRODUCT-D2-BPA-ICT-SUPPORT: add the nonactivating policy helper and its spec at backend/src/common/graph-ict-support-policy-helper.spec.ts; it enables no operation and carries no secret, provider or tenant value.
  D3 PRODUCT-D3-BPA-ICT-SUPPORT: implement the server-side trust/data primitives behind NestJS DTOs with explicit tenant plus school/resource predicates; regenerate OpenAPI and the TypeScript and Dart client projections through the pinned scripts only.
  D4 PRODUCT-D4-BPA-ICT-SUPPORT: compose the D3 primitives into the portal journeys named under Screen Requirements (MUI, same-origin /api BFF); no direct Supabase business-data calls.
  D5 PRODUCT-D5-BPA-ICT-SUPPORT: write the acceptance, adverse-case and mutation proofs at backend/src/common/graph-ict-support-acceptance.spec.ts and retain environment evidence; infer no deployment or production success.
Map every Gherkin scenario to its Test Coverage Map anchor and make each anchor a real, passing case in its canonical check (backend: node scripts/canonical-backend-verification.mjs run, then check, with the Docker daemon verified first).
Respect the god-file caps (service <= 200 lines, controller <= 150) by extracting -helper.ts files; never hand-edit generated files; every schema change is a migration with RLS and tenant_id.
Do not implement behavior not in this spec. Where this spec says OPEN, stop and record the owner decision instead of choosing a value.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-ICT-SUPPORT.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-ICT-SUPPORT`: `backend/src/it-support/ict-support.controller.ts`, `backend/src/it-support/ict-support.helper.ts`, `backend/src/it-support/dto/ict-support.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] all 15 functional requirements (FR-001..FR-015) and Success Criteria SC-001..SC-005 satisfied
- [ ] Test Coverage Map complete: 25 anchors across the five graph tasks in `features/anchors/BPA-ICT-SUPPORT.json`, none renamed or weakened to pass
- [ ] a capability-matrix test proves the ICT support capability set contains no secret read, impersonation, identity recovery, provider activation, production access or release authority, with the same denial for each route
- [ ] secret-shaped content is redacted before persistence and before logging (fixture set plus log-scrub test), and device custody changes keep every earlier row
- [ ] all five rows are absent from navigation, OpenAPI discovery and the SDK under FIRST_SCHOOL_PORTAL_V1 with a denial proof, and legacy `tenant_settings` ticket/device rows are migrated or quarantined without data loss

---

## Out of Scope

- Secret and credential management, provider key rotation and any inspection of provider secrets (BP-INT-PROVIDER-001 and the release-trust rows).
- Impersonation or "act as user" of any kind, and identity recovery (see [Feature 21 — Identity relationships](feature-21-identity-relationships.md) and BP-IDENTITY-RECOVERY-001).
- Production deployment, release activation, feature flags and the ADR-007 catalogue (release-authority lane).
- Remote device management, MDM, device content access or endpoint monitoring: this feature stores inventory metadata only.
- Native-app helpdesk surface, push notifications and offline ticket capture (no admitted profile).
- Procurement, maintenance and facilities tickets (separate department features).

---

## Release Status

Profile positions come from `PRODUCT_REQUIREMENT_REGISTER.csv` and `FIRST_SCHOOL_PORTAL_V1.md` (itself a DRAFT, unapproved proposal). Nothing in this table enables an operation; enabling needs the ADR-007 envelope and the owner's trust decisions.

| Requirement | Register profile | Record kind | FIRST_SCHOOL_PORTAL_V1 position |
|---|---|---|---|
| `BP-ICT-DEVICE-INVENTORY-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | ATOMIC_REQUIREMENT | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |
| `BP-ICT-INTEGRATION-ADMIN-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | ATOMIC_REQUIREMENT | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |
| `BP-ICT-SERVICE-INVENTORY-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | ATOMIC_REQUIREMENT | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |
| `BP-ICT-SUPPORT-AUTHORITY-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | CONTROL_PREREQUISITE | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |
| `BP-ICT-SUPPORT-TICKET-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | ATOMIC_REQUIREMENT | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |

**FIRST_SCHOOL_PORTAL_V1:** none of the five ICT rows is in list A, B or C; all are disabled and unreachable for the first school (staff-only, standalone day school). The first school's IT problems are handled outside the product during the controlled release.

**Waiting on owner decisions:** ICT staff roles and grant mapping (OWNER-GRANT-001), provider custody for any integration administration (OWNER-PROVIDER-001), and the telemetry stance for support diagnostics (LB-26).

**Post-launch rows:** all five, in the order authority (control) then ticket, device, service, integration administration (last, because it is the only row that can touch a provider).

**Activation blockers from the register (generated).** 5 of the 5 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only for the rows a release profile enables, and only after the evidence below exists; this file is a Draft control hypothesis, not an approval (every governing decision carries `implementation_approval: false`).

### 1. Specification integrity

Evidence that this file is the correct, current, complete-enough expression of the outcome: it traces 5 PRODUCT_SPEC requirements and 5 acceptance criteria (each cited by id in Functional Requirements, Gherkin and the Test Coverage Map) to 1 accepted Blueprint candidates and 2 normative Blueprint spans (Blueprint Reconciliation), to the release-profile position of every row (Release Status) and to the owner decisions named under Related. Facts cite their source; assumptions are labelled under Assumptions; every material unknown is an OPEN item with a decision id or an owner and due date (Dependencies, Risks & Open Questions), and none is resolved by invention.

Evidence that would prove this specification wrong (falsifiers; any one returns the work to the earliest affected phase and repairs the clause before code or tests are made green against it):

1. An observed school helpdesk workflow shows technicians genuinely need to reset a user's access to resolve incidents: that would force a separately authorized, reviewed recovery operation (Feature 21), not a widened ICT role; this spec would be repaired to name that dependency.
2. The owner names a provider account that the product must configure (not just reference): the integration-admin requirement would then need a provider-specific custody ADR before D3.
3. Counsel or the school finds that device custody by named person is not lawful or proportionate for learners: the custody association would be reduced to role or location.
4. A live-code review finds secrets already stored in `it_ticket_*` or `it_device_*` rows: the backfill step must quarantine and rotate, and the content-screen requirement gains a historical-data clause.
5. The grant model (OWNER-GRANT-001) cannot express a per-leaf ICT capability: the capability set in this spec would need a new grant class.

### 2. Implementation conformance

Chain per requirement: requirement -> acceptance criteria -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control. Detection is the anchor set plus the production signals; containment is the release-profile gate (no row is reachable unless a profile names it), the per-feature flag and the server-side kill switch; reversal is the expand/contract rollback or forward-recovery path in Rollout, Migration & Feature Flags.

| Requirement | ACs | Decision | Implementation boundary (graph tasks) | Independent evidence (D5 acceptance anchors) | Production signal | Recovery control |
|---|---|---|---|---|---|---|
| `BP-ICT-DEVICE-INVENTORY-001` | 1 | `DECISION::BP-ICT-DEVICE-INVENTORY-001` | PRODUCT-D2..D5-BPA-ICT-SUPPORT | `backend/src/common/graph-ict-support-acceptance.spec.ts` | `ict.device.custody_changed` counter | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-ICT-INTEGRATION-ADMIN-001` | 1 | `DECISION::BP-ICT-INTEGRATION-ADMIN-001` | PRODUCT-D2..D5-BPA-ICT-SUPPORT | `backend/src/common/graph-ict-support-acceptance.spec.ts` | `ict.integration.refused` by reason class | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-ICT-SERVICE-INVENTORY-001` | 1 | `DECISION::BP-ICT-SERVICE-INVENTORY-001` | PRODUCT-D2..D5-BPA-ICT-SUPPORT | `backend/src/common/graph-ict-support-acceptance.spec.ts` | `ict.service.recorded` counter | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-ICT-SUPPORT-AUTHORITY-001` | 1 | `DECISION::BP-ICT-SUPPORT-AUTHORITY-001` | PRODUCT-D2..D5-BPA-ICT-SUPPORT | `backend/src/common/graph-ict-support-acceptance.spec.ts` | `ict.access.denied` by operation family (secret, impersonation, recovery, production) | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-ICT-SUPPORT-TICKET-001` | 1 | `DECISION::BP-ICT-SUPPORT-TICKET-001` | PRODUCT-D2..D5-BPA-ICT-SUPPORT | `backend/src/common/graph-ict-support-acceptance.spec.ts` | age of oldest open critical ticket; `ict.ticket.*` counters | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |

A check counts as evidence only if it exercises the authoritative NestJS boundary, can fail (mutation proof, BP-GLOBAL-AC-012), and is bound to the exact tree and environment claimed; a green unit test, a contained release guard or a dormant route is not conformance evidence for the code behind it.

### 3. Completion path

- **IMPLEMENTED**: code written for D2 to D4; verification may still be open.
- **VERIFIED**: every anchor in the Test Coverage Map is green on the exact tree through the canonical backend battery.
- **CODE-CONVERGED**: the frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H; this proves repository convergence only.
- **RELEASE-READY**: exact artifact, migration, configuration, recovery, security and operational evidence ready for promotion under a named profile.
- **PRODUCTION-COMPLETE**: deployed, the critical journeys below and their SLO signals healthy through the observation window, follow-ups owned.
- **FIXED-NOT-LIVE**: repository work verified but a declared owner action (profile approval, counsel matrix, provider decision, deployment) remains; it is never called deployed or closed, and each such item has a named owner in Open Questions.

Critical journeys that define completion for this feature:

- Requester raises a ticket and sees only their own tickets; technician assigns and closes it within the technician's leaf.
- Technician registers a device and changes its custodian; the full custody history remains.
- Every excluded authority (secret read, impersonation, identity recovery, provider activation, production access) is refused for an ICT-only actor.
- An integration change is refused when stale or unreviewed (only once its provider decision exists).

Observation window, SLO thresholds and the on-call owner are profile evidence and stay OPEN until the owner sets them (OWNER-OPS-001); no number is claimed here.

Reachability: no ICT row is in FIRST_SCHOOL_PORTAL_V1 list A, so for that profile the module stays dark: it may reach VERIFIED and CODE-CONVERGED as contained code, and it cannot be called PRODUCTION-COMPLETE or RELEASE-READY for the first school. The contained live `it-support` module remains in audit scope (dormant admitted code is not conformance evidence). FIXED-NOT-LIVE items and their owners: grant-model mapping (Feature 21 lane, TRUST-R1 2026-10-30), provider decision for integration administration (owner, OWNER-PROVIDER-001 extension), retention (counsel, LB-08).

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
