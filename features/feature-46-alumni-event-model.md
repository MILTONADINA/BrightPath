# Feature: Alumni Event Model

**Feature ID:** 46
**BrightPath feature:** BPB-ALUMNI-EVENT-MODEL
**Branch pattern:** `feature/46-alumni-event-model`
**Status:** Draft
**Created:** 2026-10-09
**Input:** An alumni event is a versioned record with an unambiguous school-local time and a validated place; its audience is derived on the server, its capacity is held per participant with idempotent reservations that keep history, check-in and attendance are separate from registration, and fees and accommodations come from their own authorities.
**Graph tasks:** PRODUCT-D1-BPB-ALUMNI-EVENT-MODEL (spec) · PRODUCT-D2..D5-BPB-ALUMNI-EVENT-MODEL (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): BPB-ALUMNI-PROFILE-CONSENT (alumni identity, consent per purpose and channel); BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION (event publication, invitations, media, survey and thank-you authority built on this model); finance operations BP-FIN-MANUAL-SETTLEMENT-001 and BP-FIN-CORRECTION-001 (exact-money obligation and waiver; BPA-FINANCE-COLLECTION); BPA-LOCALE-POLICY (school timezone and calendar); BPA-TENANT-ISOLATION; BPA-DURABLE-PROCESS (hold expiry jobs).
**Related:** PRODUCT_SPEC requirements BP-BLUEPRINT-0700-001 to BP-BLUEPRINT-0707-001 (BLUEPRINT.md sections 24.2 `alumni_events` and `alumni_event_registrations`, 24.3 Alumni Event Workflow; candidates BP-CAND-0700 to BP-CAND-0707 and BP-CAND-0712); ADR-003 (durable events), ADR-005, ADR-006, ADR-007; owner decisions LB-04, LB-05, LB-07-COMMS (OWNER-EVENT-001: events and the event feed stay disabled in V1), OWNER-PROVIDER-001, LB-08; release profile FIRST_SCHOOL_PORTAL_V1 (BP-EVENT-FEED-READ-001 in list C; no alumni row in list A).

---

## User Stories

### US-46.1: Create an event with an unambiguous local interval and validated location
**As a** authorized event creator  
**I want to** an event to carry an exact school-local interval, timezone and calendar version, and a validated venue or external location  
**So that** an ambiguous time or an unchecked external place can never be published

**Priority:** P1  
**Independent test:** Save an event with a date only (no time or timezone) or a free-text location: publication is refused with the missing contract named.  
**Acceptance scenarios:** see ### US-46.1 under Acceptance Criteria

### US-46.2: Audience is derived on the server and provider sessions are separate
**As a** event creator  
**I want to** the eligible audience to be derived at NestJS from authorized academic and consent facts, with any virtual-meeting session kept as a separate provider reference  
**So that** a client-supplied all-alumni audience or a pasted meeting URL grants nothing

**Priority:** P1  
**Independent test:** POST an event with `audience: "all"` and a meeting URL: the server ignores/denies the audience and stores no URL or password in the event.  
**Acceptance scenarios:** see ### US-46.2 under Acceptance Criteria

### US-46.3: Capacity, windows and fees follow versioned policy
**As a** event creator and finance preparer  
**I want to** registration windows and capacity to come from a versioned reservation policy and any fee to be a separate exact-money obligation  
**So that** a payment flag on the event can never clear or create a financial obligation

**Priority:** P1  
**Independent test:** Set a capacity without a reservation policy version, or set `paid: true` on an event: both are refused.  
**Acceptance scenarios:** see ### US-46.3 under Acceptance Criteria

### US-46.4: Registrations are idempotent, versioned and keep history
**As a** alumnus registering for an event  
**I want to** racing registration and waitlist requests to yield one versioned reservation result with my original receipt, and cancel-then-re-register after a lost response to keep history without a duplicate active registration  
**So that** I never lose my place, take two places, or erase my cancellation record

**Priority:** P1  
**Independent test:** Send the same registration twice concurrently: one reservation, the second call returns the first receipt; cancel and re-register: two history entries, one active.  
**Acceptance scenarios:** see ### US-46.4 under Acceptance Criteria

### US-46.5: Check-in evidence is separate from registration
**As a** event operator  
**I want to** check-in evidence bound to the exact event version, participant, actor or device and authoritative time, and attendance as a later, separately permitted decision  
**So that** registering never marks someone present or a no-show

**Priority:** P1  
**Independent test:** Register a participant and do nothing else: attendance is undecided; the old "attend by registration id" shortcut no longer exists.  
**Acceptance scenarios:** see ### US-46.5 under Acceptance Criteria

### US-46.6: Capacity and safeguarding are reserved per guest
**As a** alumnus bringing guests  
**I want to** each guest to be reserved individually with only the identity and consent or safeguarding evidence required  
**So that** raising a guest count cannot exceed capacity, create undisclosed participants or skip individual protection

**Priority:** P2  
**Independent test:** Increase the guest count from 1 to 3 without guest records: the request is refused; cancel one guest: only that reservation is released.  
**Acceptance scenarios:** see ### US-46.6 under Acceptance Criteria

### US-46.7: Fee clearance and accommodations come from their own authorities
**As a** event staff member  
**I want to** fee clearance to be read from the finance authority and accommodations to be exposed only as the minimum operational adjustment to the staff who deliver it  
**So that** no mutable payment flag clears an obligation and no dietary or medical basis leaks to ordinary staff

**Priority:** P2  
**Independent test:** Read an event accommodation as ordinary alumni staff: only "step-free access needed" style operational text, never the medical basis.  
**Acceptance scenarios:** see ### US-46.7 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0700-001): An alumni event MUST be a versioned record binding tenant and leaf school, a school-local interval (start, end), the timezone and calendar version, and canonical UTC instants derived from them. An event with an ambiguous local time (for example date only, or a DST gap or overlap with no resolution rule) MUST NOT be publishable. *Verified by:* BP-BLUEPRINT-0700-AC-001.
- **FR-002** (BP-BLUEPRINT-0700-001): A location MUST be either a school-scoped venue reference or an externally validated location reference (a validated destination); free-text `location` (today's `VARCHAR(255)`) MUST NOT be published as an authoritative place. Event type is data, and illustrative names ("Class of 2015 Reunion") select no policy. *Verified by:* BP-BLUEPRINT-0700-AC-001.
- **FR-003** (BP-BLUEPRINT-0701-001): The eligible audience of an event MUST be derived at NestJS from authorized graduation/programme facts and recipient consent; a client-supplied audience (year, programme, "all alumni") MUST NOT grant access, and a caller MUST NOT be able to send to everyone. *Verified by:* BP-BLUEPRINT-0701-AC-001.
- **FR-004** (BP-BLUEPRINT-0701-001): A virtual-meeting session MUST be stored only as a separate provider-session reference gated by its own profile row; reusable provider URLs and passwords MUST NOT be stored in or published from event fields. *Verified by:* BP-BLUEPRINT-0701-AC-001.
- **FR-005** (BP-BLUEPRINT-0702-001): Event capacity and the registration window MUST come from a versioned registration/capacity policy with no cross-profile default; setting a window or capacity without the policy MUST be refused. *Verified by:* BP-BLUEPRINT-0702-AC-001.
- **FR-006** (BP-BLUEPRINT-0702-001): Any fee, waiver, settlement or refund MUST be a separate exact-money obligation in the finance ledger referenced by the event; the event MUST NOT carry a mutable payment flag, and lifecycle changes MUST NOT mutate payment state. *Verified by:* BP-BLUEPRINT-0702-AC-001.
- **FR-007** (BP-BLUEPRINT-0703-001): Registration MUST be a versioned reservation lifecycle (requested, capacity-held, registered, waitlisted, cancelled, expired, corrected) with stable operation identity, the canonical receipt, the school-local/calendar/source values and the event version. Racing or replayed transitions MUST yield exactly one result per participant and MUST NOT create duplicate active capacity; a replay MUST return the original receipt identity. *Verified by:* BP-BLUEPRINT-0703-AC-001.
- **FR-008** (BP-BLUEPRINT-0707-001): Cancel-then-re-register after a lost response MUST preserve the prior history (the current implementation that reactivates the cancelled row and overwrites its status MUST be replaced by appended transitions) and MUST prevent a duplicate active registration for the same tenant, leaf, event version and alumnus. *Verified by:* BP-BLUEPRINT-0707-AC-001.
- **FR-009** (BP-BLUEPRINT-0704-001): Check-in MUST be separate evidence bound to the exact event version, participant, actor or device and authoritative time. Registration MUST NOT imply attended or no-show; attendance is a later decision with its own provenance, and a correction retains the original evidence and creates no registration, survey or media permission. The shortcut that marks attendance from a registration id MUST be removed. *Verified by:* BP-BLUEPRINT-0704-AC-001.
- **FR-010** (BP-BLUEPRINT-0705-001): Each guest MUST be an individual reservation record with only the minimum identity and the current consent or safeguarding evidence; capacity MUST be consumed per participant. A guest count is a projection only, and cancelling one guest releases only that reservation. *Verified by:* BP-BLUEPRINT-0705-AC-001.
- **FR-011** (BP-BLUEPRINT-0706-001): Fee clearance MUST be derived from the exact finance authority (no copied payment status). Accommodation or dietary information MUST be a separately authorized sensitive-data decision exposed to ordinary event staff only as the minimum operational adjustment, never the protected dietary or medical basis. *Verified by:* BP-BLUEPRINT-0706-AC-001.

### Global acceptance contract (register cells, `BP-GLOBAL-AC-001`..`013`)

PRODUCT_SPEC section 6 makes each `BP-GLOBAL-AC-0NN` cell of `PRODUCT_REQUIREMENT_REGISTER.csv` binding per requirement: `APPLIES` (A) creates an evidence obligation that this feature MUST discharge for that requirement, and `PENDING` (P) blocks approval and activation of the named profile until a competent decision settles applicability. This file asserts no `N/A`; a bare "where applicable" is not traceability (`BP-GLOBAL-AC-013`). Cells are copied from the register and MUST be re-copied if the register changes through a governed rebind.

| Requirement | Kind | Profile | 001 | 002 | 003 | 004 | 005 | 006 | 007 | 008 | 009 | 010 | 011 | 012 | 013 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `BP-BLUEPRINT-0700-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BLUEPRINT-0701-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BLUEPRINT-0702-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BLUEPRINT-0703-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BLUEPRINT-0704-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BLUEPRINT-0705-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BLUEPRINT-0706-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BLUEPRINT-0707-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |

Where each criterion is discharged in this file (the evidence for every A cell is the named section plus its Test Coverage Map anchors; a requirement is not VERIFIED while any of its A cells lacks evidence):

| Criterion | Discharged in |
|---|---|
| `BP-GLOBAL-AC-001` | API Requirements; Acceptance Criteria |
| `BP-GLOBAL-AC-002` | API Requirements (DTO validation, bounds); Security, Privacy & Offline |
| `BP-GLOBAL-AC-003` | Data Ownership & Isolation; Testing Strategy (security row) |
| `BP-GLOBAL-AC-004` | API Requirements (idempotency); Failure Modes & Recovery |
| `BP-GLOBAL-AC-005` | Security, Privacy & Offline (offline boundary); Screen Requirements |
| `BP-GLOBAL-AC-006` | Non-Functional Requirements (localisation); Data Model Requirements |
| `BP-GLOBAL-AC-007` | Security, Privacy & Offline; Compliance & Data Governance |
| `BP-GLOBAL-AC-008` | UX Content, Design System & Accessibility |
| `BP-GLOBAL-AC-009` | UX Content, Design System & Accessibility (localisation); Non-Functional Requirements |
| `BP-GLOBAL-AC-010` | Rollout, Migration & Feature Flags |
| `BP-GLOBAL-AC-011` | Observability & Operations |
| `BP-GLOBAL-AC-012` | Testing Strategy & Quality Gates (mutation proof) |
| `BP-GLOBAL-AC-013` | this table |

PENDING cells (`BP-GLOBAL-AC-001`, `BP-GLOBAL-AC-002`, `BP-GLOBAL-AC-003`, `BP-GLOBAL-AC-004`, `BP-GLOBAL-AC-005`, `BP-GLOBAL-AC-006`, `BP-GLOBAL-AC-007`, `BP-GLOBAL-AC-008`, `BP-GLOBAL-AC-009`, `BP-GLOBAL-AC-010`, `BP-GLOBAL-AC-011`, `BP-GLOBAL-AC-012`) are recorded as an OPEN item in Dependencies, Risks & Open Questions; no profile may activate an atomic requirement of this feature while one of its cells is PENDING, and a control prerequisite with a PENDING cell cannot be cited as satisfied by any dependent row being activated. PENDING never relaxes implementation: every section named above is still built and tested to its strictest reading, so the evidence exists when the cell is settled.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0700-001`, `BP-BLUEPRINT-0703-001`, `BP-BLUEPRINT-0705-001`, `BP-BLUEPRINT-0707-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0701-001`, `BP-BLUEPRINT-0702-001`, `BP-BLUEPRINT-0704-001`, `BP-BLUEPRINT-0706-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- The alumni capability and the durable event feed are disabled in FIRST_SCHOOL_PORTAL_V1 (OWNER-EVENT-001 / LB-07-COMMS; BP-EVENT-FEED-READ-001 in list C); this feature is specification plus gated implementation with no reachable production success path.
- Policy values (capacity rules, windows, deadlines, fee policy) are supplied by the school; none is defaulted by BrightPath ("no cross-profile default").
- Publication of events, invitations, media, survey and thank-you messages are owned by BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION; this feature owns the event, reservation, check-in and projection model they use.
- Virtual delivery and reminder channels are separately profile-gated provider candidates; none is approved.
- The school timezone and calendar come from the tenant's IANA timezone setting (BP-GLOBAL-AC-006); school-local dates are never inferred from the server timezone.
- Per-guest identity minimum is a policy value from the legal matrix (LB-08); minors as guests need safeguarding rules that are not yet decided.

## Edge Cases

- An event at a DST transition hour (gap or overlap) or in a timezone that changed its rules: the interval is rejected until the creator resolves it; the stored UTC instants and zone rule version stay consistent.
- Registration window closes while a request is in flight: the server clock decides; the result is expired and the receipt says so.
- Capacity reduced after reservations exist: existing reservations are kept; new ones are waitlisted; no silent eviction.
- Two alumni race for the last seat: one capacity-held, one waitlisted, both with receipts; no over-capacity.
- A held place expires: a durable job releases it and issues the minimum operational notice without fabricating attendance or settlement.
- A lost response after cancel: re-registering returns/extends the same history chain without a duplicate active row.
- A guest is added to a full event: refused per participant, never by count arithmetic.
- The fee obligation is waived or refunded after registration: clearance follows the ledger; the registration state is not rewritten.
- A check-in is submitted for the wrong event version, a revoked operator or another participant: denied; one valid item retained on replay.
- An accommodation request contains a medical reason: only the operational adjustment is visible to ordinary staff; the basis stays in the restricted partition.
- An event is deleted: archival only; registrations, reservations and check-in evidence are retained (the current hard delete with cascading registrations is replaced).

## Success Criteria

- **SC-001**: No event can be published without an exact local interval, timezone/calendar version and a validated location reference; the publish gate has zero bypass in the acceptance suite.
- **SC-002**: A concurrency test with at least 50 parallel registration and waitlist requests per event leaves zero over-capacity reservations and exactly one active reservation per participant.
- **SC-003**: Replay of any registration, cancellation or check-in request returns the original receipt and creates zero additional rows.
- **SC-004**: No attendance value exists for a registered participant without check-in evidence and an attendance decision row.
- **SC-005**: No API response or database column on the event carries a payment flag, a meeting URL, a meeting password, or a dietary/medical basis visible to ordinary staff.
- **SC-006**: Cross-tenant and cross-leaf probes (two tenants, two sibling leaves) return 404 on every event, reservation and check-in operation.
- **SC-007**: Signals event_capacity_conflict, registration_replay_suppressed and accommodation_disclosure_denied are emitted by seeded negative cases.
- **SC-008**: All 8 `ac_map` entries have named anchors per task and `check_specs.py` exits 0 for this feature.

---

## Data Ownership & Isolation

Events, reservations, guests, check-ins and projections carry `tenant_id` and the leaf `organization_id` (ADR-006); every query predicates both, plus the event version and the caller's capability. Prisma as `service_role` bypasses RLS; RLS is independent defence.

| Rule | Requirement |
|------|-------------|
| **Event scope** | An event belongs to one leaf school; a group-root caller cannot read or write leaf events without an explicit tenant-wide capability and the leaf scope. |
| **Audience** | Server-derived from authorized academic facts and consent; the client sends none. |
| **Creator and publisher** | Creating a draft and publishing an exact version are separate capabilities; a stale grant denies publication. |
| **Operator** | Check-in and attendance decisions need the event-operator capability for the exact event and version. |
| **Sensitive data** | Accommodation details require the restricted-partition capability; ordinary staff read only the operational projection. |
| **Fee data** | Fee clearance is read via a finance read capability; the event does not copy payment status. |
| **Cross-scope** | Another tenant's or leaf's event, reservation or check-in returns 404, never 403. |
| **Role labels** | `ADMIN`/`PRINCIPAL` labels in the current alumni-events controller create no authority; capabilities do. |

---

## Key Entities

- **AlumniEvent** and **AlumniEventVersion**: identity, type, description, school-local interval, timezone/calendar version, canonical instants, venue or validated location reference, audience rule version, registration/capacity policy version, optional fee-policy/obligation reference, provider-session reference.
- **RegistrationPolicyVersion**: capacity rule, window, deadline, waitlist and hold rules (school-supplied values).
- **EventReservation** and **EventReservationTransition**: per participant and event version; lifecycle states; operation id; receipt; local/UTC time and source.
- **GuestReservation**: per-guest identity minimum, consent or safeguarding evidence reference, capacity unit.
- **CheckInEvidence**: event version, participant, actor/device, authoritative time, correction links.
- **AttendanceDecision**: reasoned, versioned decision derived from check-in evidence.
- **FeeClearanceProjection** (read-only from finance) and **AccommodationProjection** (minimum operational adjustment).
- **EventLocation**: school venue or validated external location reference.

---

## API Requirements

NestJS operations with class-validator DTOs (`forbidNonWhitelisted`), Swagger decorators and generated TypeScript and Dart projections. None is ENABLED in FIRST_SCHOOL_PORTAL_V1; current routes under `/alumni/events*` and `/alumni/registrations/*` are guarded off and re-pointed.

| Method | Path | Purpose | Idempotency / limits | Authorization predicate |
|--------|------|---------|----------------------|-------------------------|
| `POST` | `/alumni/events` | Create a draft with local interval, zone, location reference, policy refs | `Idempotency-Key` + `intent_id` | tenant + leaf + `alumni.event.create` |
| `PATCH` | `/alumni/events/{id}` | New version of a draft or published event (CAS `expected_version`) | `intent_id` | `alumni.event.update` |
| `POST` | `/alumni/events/{id}/versions/{v}/publish` | Publish the exact version (audience rule server-evaluated) | `intent_id` | `alumni.event.publish` |
| `GET` | `/alumni/events` | Keyset-paged list (limit <= 100, default 25), school-local date filters | n/a | scope + audience |
| `GET` | `/alumni/events/{id}` | One event (current version) | n/a | scope + audience |
| `POST` | `/alumni/events/{id}/reservations` | Request a place (and guests as individual records) | `Idempotency-Key`; returns original receipt on replay | alumnus relationship + audience |
| `POST` | `/alumni/reservations/{id}/cancel` | Cancel (appends a transition) | `intent_id` | owner or operator |
| `POST` | `/alumni/events/{id}/check-ins` | Record check-in evidence | `intent_id`; one valid item retained | `alumni.event.operate` + exact event version |
| `POST` | `/alumni/check-ins/{id}/corrections` | Append correction; marks dependent attendance for reassessment | `intent_id` | `alumni.event.operate` |
| `POST` | `/alumni/events/{id}/attendance-decisions` | Reasoned, versioned attendance decision from evidence | `intent_id`; CAS | `alumni.event.attendance` |
| `GET` | `/alumni/events/{id}/operations-view` | Minimum registration/accommodation projection for operators | <= 100 per page | `alumni.event.operate` |
| `POST` | `/alumni/registration-policies` (+ `/{id}/versions`) | Create or version a registration/capacity policy (capacity, window, waitlist, hold minutes) from school-supplied values | `intent_id`; CAS on version | tenant + leaf + `alumni.event.policy.manage` |
| `GET` | `/alumni/events/{id}/reservations` | Keyset-paged reservations with lifecycle state and nested individual guests (limit <= 100) | n/a | `alumni.event.operate` + exact event |
| `GET` | `/alumni/reservations/{id}/transitions` | Append-only transition history of one reservation | n/a | reservation owner or `alumni.event.operate` |
| `POST` | `/alumni/reservations/{id}/guests/{gid}/cancel` | Cancel one guest; releases exactly one capacity unit and appends a transition | `intent_id` | reservation owner or operator |
| `POST` | `/alumni/reservations/{id}/accommodation` | Record an accommodation/dietary adjustment: operational text in the normal partition, protected basis in the restricted partition | `intent_id` | reservation owner, or operator holding `alumni.event.accommodation.record` |
| `GET` | `/alumni/reservations/{id}/accommodation-basis` | Read the protected basis; every read audited (`alumni.accommodation.read`) | n/a | restricted-partition capability only; otherwise 404 |
| `POST` | `/alumni/event-locations/validate` | Validate an external location into a `location_ref_id` (validation method is OPEN (d)) | `intent_id` | `alumni.event.create` |

Error contract: 400 validation (unknown field such as `audience`, `meeting_url`, `paid`), 401, 404 (cross-scope), 409 (stale version, duplicate active transition), 422 (ambiguous local time, unvalidated location, missing policy, capacity), 429. A replayed `intent_id` with different content is a 409 conflict. `POST /alumni/registrations/:id/attend` is removed.

**Rate-limit contract (SECURITY_SPEC 1.2; applies to every operation above).** Limits are keyed by the verified principal, `tenant_id` and `catalogue_operation_id` (anonymous or pre-principal routes by normalized trusted-proxy IP plus route), never by the caller-controlled `X-BrightPath-Surface` header. Counters are atomic and shared across Vercel instances; a counter-store failure fails closed with `503` and never resets a caller to zero. An exceeded limit answers `429` with `Retry-After` and the shared error envelope, and its body never reveals whether an account, case or resource exists. Numeric values stated in this file are provisional planning values; the enforced numbers are the ones LB-34 calibrates for a school behind one shared NAT and records in the release profile, and a load/abuse test MUST show legitimate catch-up succeeds while one actor cannot exhaust another actor's budget. Each `429` increments a per-operation counter (no identifiers in labels).

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `RELEASE.OPERATION.DISABLED`, status OPEN O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7) for staff roles only; alumni-facing registration is a later profile.

- **Event editor**: date and time pickers with an explicit school timezone line ("Times are in Africa/Nairobi (EAT)"), a DST/ambiguity resolver, location picker (school venue list or validated external place), audience preview ("This will reach N eligible alumni", server-computed, with suppression note), policy selectors, fee obligation link, provider-session reference (not a URL field).
- **Registrations**: server-paged table of reservations with lifecycle chips (Requested, Held, Registered, Waitlisted, Cancelled, Expired); guests nested as individual rows; history drawer showing every transition.
- **Check-in**: scanner/manual list with evidence entries; attendance decision panel is a separate step with reason; "Corrected" badge with link to original evidence.
- **Operator view**: minimum projection (counts, fee clearance read from finance, operational accommodation text) with no protected basis.
- **States**: loading, empty (truthful cause), error (distinct from empty), denied (route absent), stale/offline (connected-only message; nothing cached), conflict (409 shows both versions), indeterminate (status/reconcile, no repeat button), expired window.
- **Accessibility**: WCAG 2.2 AA; time controls keyboard-operable with text equivalents; status text plus icon; 48 px targets; focus restoration; no colour-only capacity signal.
- **Operator list host.** `apps/portal/src/pages/events/EventAttendeesPage.tsx` (the declared D4 host) today reads school-calendar events (`/calendar/events` through `@/lib/api/events`) and offers a direct mark-attendance action. For alumni events it MUST read only the alumni operations above through `@brightpath/shared/api`, MUST NOT expose mark-attendance from a registration (check-in and attendance decision are separate steps), and MUST NOT change calendar-event behaviour (its existing tests stay green). Whether the alumni operator list moves to its own alumni page is an OPEN item below.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migration `supabase/migrations/YYYYMMDDHHMMSS_alumni_event_model.sql` (reversible; RLS on; `tenant_id` + leaf `organization_id`; composite same-tenant FKs; timestamps `timestamptz` from the server clock; school-local intervals as local date/time columns plus zone and rule version).

| Table | Key columns | Constraints |
|-------|-------------|-------------|
| `alumni_events` / `alumni_event_versions` | `event_id`, `version`, `local_start`, `local_end`, `timezone`, `calendar_version`, `start_utc`, `end_utc`, `location_ref_id`, `audience_rule_version_id`, `policy_version_id`, `fee_obligation_ref`, `provider_session_ref`, `state` | CHECK `end > start`; zone must be IANA; publish requires location validated and policy set; no payment, URL or password column |
| `alumni_event_registration_policies` | `capacity`, `window_start`, `window_end`, `waitlist`, `hold_minutes`, `version` | school-supplied values; one active per scope |
| `alumni_event_reservations` | `event_id`, `event_version`, `alumni_profile_id`, `state`, `receipt_id`, `intent_id`, `received_at_utc`, `received_local`, `source` | unique active (`tenant_id`, `event_id`, `event_version`, `alumni_profile_id`) via partial index AND unique active (`tenant_id`, `organization_id`, `event_id`, `alumni_profile_id`) across versions, so publishing a new event version can never give one alumnus two active places; retained rows for history |
| `alumni_event_reservation_transitions` | `reservation_id`, `from_state`, `to_state`, `intent_id`, `occurred_at`, `actor` | append-only; unique (`reservation_id`, `intent_id`) |
| `alumni_event_guests` | `reservation_id`, `identity_minimum`, `consent_ref`, `safeguarding_ref`, `state` | one row per guest; capacity counted from rows |
| `alumni_event_check_ins` / `_attendance_decisions` | `event_version`, `participant_id`, `actor_or_device`, `occurred_at`, `corrects_id`; `reason`, `version` | attendance decision references evidence; append-only |
| `alumni_event_accommodations` | `reservation_id`, `operational_adjustment`, `restricted_basis_ref` | basis in restricted partition |

Legacy `alumni_events.event_date` (`@db.Date`) and `location` (free text) are migrated to the first version with a `needs_time_resolution` flag; `alumni_event_registrations.attendance_status` (overloaded with registered/cancelled/attended) is split into reservation state and attendance decision with history rebuilt as best-effort transitions marked `LEGACY`.

---

## Security, Privacy & Offline

**Threats.** Over-capacity by race, duplicate/replayed registrations, phantom attendance from registration, client-chosen audiences ("all alumni"), reusable meeting URLs/passwords leaking, mutable payment flags clearing obligations, accommodation or dietary data disclosure, cross-school enumeration, hard deletion of evidence.

**PII and data classes.** Alumni identity and guest identity (minimum); accommodation basis (sensitive/health, restricted partition); check-in evidence (personal); fee obligations (financial, in finance).

**Audit events.** `alumni.event.published`, `alumni.reservation.transitioned`, `alumni.checkin.recorded/corrected`, `alumni.attendance.decided`, `alumni.accommodation.read`. Signals: `event_capacity_conflict`, `registration_replay_suppressed`, `accommodation_disclosure_denied` (plus `alumni_invitation_denied`, `contribution_indeterminate_age`, `event_media_denied` shared with feature 48). Recovery: release expired holds, retain cancellation/correction history and issue minimum operational notices without fabricating attendance or settlement.

**Offline.** Online-only. Event-capacity effects require current server authorization (BLUEPRINT.md 24 offline boundary); the portal queue is disabled (LB-18); a lost response is recovered by replaying the same `intent_id`. Event-day native check-in (QR/manual) is a later-profile typed operation that must define its own offline custody; none is approved now.

**Abuse controls.** Throttle registration and check-in per principal; bound guest count per policy; reject unknown fields; logs carry opaque ids only.

---

## Non-Functional Requirements

- **Performance.** No numeric latency, launch or data budget is approved yet (UX_SPEC section 9; OWNER-UX-001 Q1): thresholds are frozen from measurement, not from this draft. Measurement targets are the named low-end Android phone (Android Go class, at most 3 GB RAM, bought by 2026-11-06) over a profile no better than Lighthouse Slow 4G (about 1.6 Mbps, 150 ms round trip), and current Chrome/Edge on Windows 10/11 laptops. Until frozen, each acceptance run records the measured p95 of its operations as evidence; list endpoints are keyset paginated at 100 rows or fewer.
- **Scale.** Capacity-planning limits of the first profile are 1 tenant, 1 school, up to 1,500 enrolments and 150 staff accounts (FIRST_SCHOOL_PORTAL_V1 section 9); designs must not preclude group tenants with several sibling leaf schools (ADR-006) or the 54-country reach objective, and isolation is proved with two tenants and two sibling leaves.
- **Availability and RPO/RTO.** Online-only portal; the recovery point is every acknowledged server commit; unsaved device input is lost and the UI says so. This feature claims no RPO/RTO figure of its own and inherits the platform backup and restore evidence (LB-32).
- **Localisation.** English-only UI in release 1; school-local dates use the configured IANA timezone and calendar semantics (BP-GLOBAL-AC-006); money is exact minor units with an explicit currency; long, multi-part and non-Western names must not corrupt identity (UX-LOCALE-AC-001).
- **Accessibility.** WCAG 2.2 AA on every enabled screen, 48 x 48 px minimum targets, keyboard and screen-reader operability, state never conveyed by colour alone (BP-GLOBAL-AC-008).
- **Retention.** Retention periods are legal values supplied by counsel (LB-08); this specification fixes no period.
- **Feature-specific.** Registration is serialized per event version (row lock or serializable transaction with retry) so capacity is exact under concurrency; the acceptance suite uses at least 50 parallel requests per event. Check-in is a short write; the operator list is keyset paged at <= 100.
- **Time.** Intervals are stored as local date/time plus IANA zone and rule version, with derived UTC; display uses the school zone, never the browser zone, and DST gaps/overlaps are resolved at creation.
- **Retention.** Reservation, check-in and attendance evidence follow the counsel schedule; accommodation basis has its own shorter retention (LB-08).
- **Capacity limits.** Event sizes follow the school's policy; no platform default is invented.

---

## Observability & Operations

- **Logs.** Structured and redacted: requestId, method, route template, status code, duration, release SHA and opaque tenantId/userId only (LB-26). No emails, IPs, tokens, free text, amounts or protected identifiers in log lines, error reports or metric labels; stable error codes replace raw exception text.
- **Audit.** Every protected mutation writes its audit fact in the same transaction (BP-AUDIT-WRITE-001); denial events are logged with opaque identifiers.
- **Telemetry limits.** Product analytics and session replay are off (LB-26); backend error diagnostics only after the seeded-canary scrub test passes; no browser telemetry provider.
- **Alerts and SLO impact.** Alert thresholds are owner values from OPS-ALERTING-001; this feature adds the named signals below to that list and no SLO of its own.
- **Signals.** `event_capacity_conflict`, `registration_replay_suppressed`, `accommodation_disclosure_denied` (counters, opaque ids).
- **Metrics.** Held-place age and expiry-job lag; waitlist depth by event (no names); replay-suppression rate; check-in correction rate.
- **Runbook entries.** (1) Rebuild capacity projection from reservation rows after a failed job; (2) release expired holds manually through the catalogued operation; (3) correct a wrong check-in by appending evidence; (4) handle a published event with a wrong time by publishing a new version and notifying registrants through a consented channel.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation and recovery |
|---------|-----------|------------------------|------------------------------|
| Network loss on register | request error | explicit offline state; nothing saved locally | retry online with the same `Idempotency-Key`; original receipt returned |
| Lost response after cancel | timeout | "checking" status | replay returns the committed transition; re-register extends history |
| Racing registrations | CAS / serialization | one held, one waitlisted, both with receipts | none needed; `event_capacity_conflict` counted |
| Hold expires | durable job | status Expired with notice | alumnus may re-request; history retained |
| Concurrent event edit | CAS on `expected_version` | 409 with both versions | creator merges and republishes |
| Provider (virtual meeting) outage | provider health | "session unavailable"; event remains valid | reattach a provider-session reference; no URL stored |
| Fee obligation unreconciled | finance link check | clearance shown as "unknown", not "cleared" | reconcile in finance |
| Partial failure of guest set | transactional rollback | request fails whole, no partial guests | retry same intent |
| Revoked operator mid check-in | next boundary denies | locked | re-authorize; evidence already recorded kept |
| Wrong event version published | operator report | banner on event | publish corrected version; registrants notified via consented channel |

---

## Rollout, Migration & Feature Flags

- **Release gating.** Every operation of this feature is classified in the operation catalogue and is absent from the ENABLED set of FIRST_SCHOOL_PORTAL_V1 unless the Release Status section says otherwise; an unadmitted operation answers through `ReleaseAdmissionGuard` and has no routable success path, navigation entry, job or deep link (BP-RELEASE-AC-001, ADR-007).
- **Migration order.** Expand (add tables/columns/constraints, RLS on) then backfill then contract, each step reversible; the contract step ships only after a revert-fail-restore-pass mutation proof of the new constraint. Generated OpenAPI, TypeScript and Dart projections are regenerated only through the pinned scripts and the whole diff reviewed.
- **Kill switch and rollback.** A per-capability flag fails closed (off means absent, not hidden); rollback disables the flag, leaves expanded schema in place and replays nothing; no data is deleted by rollback.
- **Profile row.** Not in list A; disabled with the alumni family and the event feed (list C). It enters a later profile after PROFILE-CONSENT, finance link operations, the policy values and a provider decision.
- **Order.** (1) add version, policy, reservation and transition tables, (2) backfill legacy events to version 1 with `needs_time_resolution`, legacy registrations to reservations with `LEGACY` transitions, (3) switch writes to the new operations while the old routes answer 410/guarded, (4) remove the attend-by-registration route and hard delete, (5) drop legacy columns after one release.
- **Import.** Legacy data only as above; no external system import.
- **Flag.** `alumni.events.enabled` (server-evaluated); off means absent.

---

## Dependencies, Risks & Open Questions

- **Upstream.** BPB-ALUMNI-PROFILE-CONSENT, finance obligation/waiver operations, BPA-LOCALE-POLICY, BPA-DURABLE-PROCESS, ADR-007.
- **Downstream.** BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION (publication, invitations, media, survey, thank-you), BPB-ALUMNI-JOBS-COMMUNITY (reminder channels), BPB-ALUMNI-OUTCOMES-INTERNATIONAL (attendance rates).
- **Risks.** (1) Wrong local time published (mitigation: mandatory zone/rule version, DST resolver, version history); (2) capacity races (mitigation: serialization plus parallel test); (3) guest minors (mitigation: guests as individual reservations with safeguarding evidence; minor guests blocked until rules exist); (4) legacy attendance misread (mitigation: `LEGACY` marking).
- **Open questions.** (a) Guest identity minimum and minor-guest rules: LB-08 legal matrix; due before any profile enabling guests; default: minor guests refused. (b) Hold duration and waitlist policy: school policy values (LB-07); due before enabling registration; default: no hold, no waitlist (refuse at capacity). (c) Whether virtual events are ever enabled: owner, post-launch; default: provider-session reference stays unset and rejected. (d) External-location validation method: owner; due before publish is enabled; default: school venue references only, external locations refused. (e) Behaviour of existing reservations when a new event version changes time, location or capacity: owner with school policy (LB-07); recommended default: reservations carry forward by an appended `VERSION_CARRIED` transition with a consented-channel notice, a capacity reduction never cancels confirmed places silently (excess goes to an operator reconciliation list), and the cross-version unique index holds throughout. (f) Operator-list host: graph owner; recommended default: add a dedicated alumni operator page under `apps/portal/src/pages/alumni/` through a governed `new_paths` rebind and keep `EventAttendeesPage` calendar-only; until then the constraints under Screen Requirements apply.

**OPEN (global acceptance applicability):** the register holds PENDING cells for `BP-GLOBAL-AC-001`, `BP-GLOBAL-AC-002`, `BP-GLOBAL-AC-003`, `BP-GLOBAL-AC-004`, `BP-GLOBAL-AC-005`, `BP-GLOBAL-AC-006`, `BP-GLOBAL-AC-007`, `BP-GLOBAL-AC-008`, `BP-GLOBAL-AC-009`, `BP-GLOBAL-AC-010`, `BP-GLOBAL-AC-011`, `BP-GLOBAL-AC-012` on this feature's requirements (see Requirements, Global acceptance contract). Owner: product owner with the competent reviewer per PRODUCT_SPEC section 6. Recommended default: activate no atomic requirement of this feature, and cite no control prerequisite of it as satisfied for a dependent row, until each cell is APPLIES (with evidence) or `N/A:<decision-receipt-ref>`; never infer N/A from a feature being disabled. Due: before any profile proposes enabling a requirement of this feature.

**OPEN (graph write scope):** `graph_scope_policy.py` admits a product change only when its path is in the task's exact `write_paths` ("proposal exceeds current graph-declared scope"), and those lists name existing files only. Outside them today: no anchor file declared by full path (every `new_paths` anchor file of this feature is already in its task write paths); `new_paths` also declares files that already exist in the repository (`apps/portal/src/tests/pages/alumni/AlumniDialogs.test.tsx`, `apps/portal/src/tests/pages/events/EventAttendeesPage.test.tsx`), which is inconsistent with "new" and must be corrected in the same rebind; every new implementation file named under Code Quality & Consistency that is not in a write path; and the `supabase/migrations/<timestamp>_*.sql` files the Data Model Requirements need (no D3 task of any feature declares a migration path). `new_paths` in `features/anchors/BPB-ALUMNI-EVENT-MODEL.json` satisfies `check_specs.py` but does not widen graph scope. Owner: graph owner. Recommended default: a governed GRAPH-TASKS rebind adds each exact path to the owning D2-D5 task before that task starts; until then the task cannot be marked IMPLEMENTED, and no criterion may be satisfied by putting its logic or test into an unrelated existing file. Due: before PRODUCT-D2-BPB-ALUMNI-EVENT-MODEL starts.

---

## Testing Strategy & Quality Gates

- **Pyramid.** Unit (Jest for backend helpers, services and DTOs; Vitest for portal components), integration against real PostgreSQL (the canonical backend battery runs in Docker: check `docker info` first, because a dead daemon makes the run exit 0 with an empty log, a false green), contract (OpenAPI regenerated with `cd backend && npm run swagger:export`; the `openapi-freshness` CI gate fails pull requests that change controllers or DTOs without regeneration; TypeScript and Dart projections regenerate only through the pinned scripts), end-to-end (Playwright, chromium, `apps/portal/e2e`) and device (Flutter `integration_test`) only for surfaces the profile enables, load/performance against the LB-33 and LB-34 calibration rather than invented thresholds, and security (authorization, IDOR, tenant and sibling-leaf isolation negative cases).
- **Canonical gates.** `node scripts/canonical-backend-verification.mjs run`, followed immediately before reporting by `check`; coverage gate 99/99/99/81 (lines/statements/functions/branches); `bash scripts/ci-local-gates.sh` including the tsc gate (ts-jest is transpile-only, so unit tests alone do not catch type errors that break the deploy build); lint 0/0; `pnpm --filter @brightpath/portal test` for portal rows; `flutter test` with `FLUTTER_SUPPRESS_ANALYTICS=true` for Dart rows.
- **Mutation proof.** Every new guard, constraint or filter is proved by revert, watch the named anchor fail, restore, watch it pass; that proof is the conformance proof for the clause (SDD loop VERIFY).
- **Size caps.** Backend `*.service.ts` <= 200 lines, `*.controller.ts` <= 150, portal source <= 300, Flutter lib <= 200 (specs exempt); over the cap, extract a `-helper.ts`.
- **Unit/contract.** `alumni-events.controller.spec.ts` and `dto/alumni-dto-bounds.spec.ts` reject unknown fields (`audience`, `meeting_url`, `paid`), date-only input and free-text location; error contract for 409/422; `events/event-feed-authorization.helper.spec.ts` reused for audience-derivation negative cases.
- **Integration (real PostgreSQL).** (1) 50 parallel registrations on a capacity-N event leave <= N held; (2) replay returns the original receipt; (3) cancel/re-register yields appended history and one active row; (4) the partial unique index blocks a duplicate active registration even by direct insert; (5) per-guest capacity; (6) check-in for the wrong version/participant/revoked operator denied and replay keeps one item; (7) DST gap and overlap fixtures; (8) legacy backfill dry-run.
- **Isolation negatives.** Two tenants and two sibling leaves for every route; stale operator capability denied.
- **Portal (Vitest).** Event editor shows the school timezone and blocks ambiguous time; registration table shows lifecycle chips and history; operator list shows only the minimum accommodation text; error distinct from empty; axe checks (`EventAttendeesPage` tests extended).
- **Not applicable.** Device/native tests for event-day check-in are a later-profile obligation (N/A with receipt).

---

## DevSecOps & Supply Chain

- **Standards mapping.** OWASP ASVS (V4 access control, V8 data protection, V13 API) and OWASP API Security Top 10 (API1 object-level authorization, API3 property-level authorization, API5 function-level authorization, API6 sensitive business flows) are mapped per operation in the STRIDE table below.
- **Static analysis.** Semgrep invariants in `.claude/semgrep/brightpath-invariants.yml` run as a ratchet (`scripts/semgrep-invariants-ratchet.sh`; `.semgrep-baseline` may never grow); new invariant checks are added there rather than as one-off scripts; the PreToolUse guards (`god-files-guard`, `guard-invariants`, `guard-dangerous-bash`) are not bypassed.
- **Secrets.** Never in code, fixtures or logs; provider keys live only in the matching secret store with rotation owned by OPS-KEYS-001; supabase-js write results (`{ error }`, never thrown) are checked wherever loss would leave money, auth or entitlement state inconsistent.
- **Dependencies.** No new runtime dependency is planned unless stated below; any addition needs licence review, maintenance status, CVE policy (Dependabot monthly, at most 2), lockfile update and an SBOM entry (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`).
- **Least privilege.** Prisma connects as `service_role` and bypasses RLS, so every query carries explicit tenant, school and resource predicates; RLS is enabled on every new table as independent defence; clients make no direct Supabase business calls.
| Threat (STRIDE) | Operation | Control | Test |
|-----------------|-----------|---------|------|
| Spoofing audience | publish, invite | audience derived on server; client filters ignored | forged audience ignored |
| Tampering with capacity/payment | register, edit | policy versions; no payment flag; exact-money obligation reference | `paid` rejected |
| Repudiation | transitions, check-ins | append-only with operation id, actor, time | audit presence |
| Information disclosure | operations view | minimum projection; restricted partition for basis | accommodation read as ordinary staff |
| Denial of service | register, check-in | throttle; guest bound; serialization with bounded retry | load test with parallel requests |
| Elevation of privilege | publish, attend | separate capabilities; role label not authority | creator cannot self-publish without capability |

OWASP API: API1 (event and reservation object scope), API3 (property whitelist, no audience/URL fields), API4 (resource consumption bounds), API6 (registration as sensitive flow). Provider (meeting) credentials never stored in event rows; no new dependency.

---

## Code Quality & Consistency

- **Layering.** controller (<= 150 lines) -> service (<= 200 lines) -> helper (`-helper.ts`, uncapped); DTOs validated with class-validator and documented with Swagger decorators; one error envelope with registered error codes; no raw exception text returned to clients.
- **Generated code.** `apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml` and generated OpenAPI clients are never hand-edited.
- **Consistency.** Server-clock instants are `timestamptz`; school-local dates use the verified column type of the CORRECT model (`@db.Date` versus `@db.Timestamptz`); `@db.Decimal` serializes to a JSON string so money DTOs use the exact-money string type; every list is paginated at 100 or fewer.
- **Reuse.** Extend `alumni-events.controller.ts` (<= 150 lines; split by concern), `alumni-events.service.ts`, `alumni-registration.helper.ts` (rewrite as transition helper), `alumni-events-read.helper.ts`, `alumni-events-stats.helper.ts`, `alumni-events-tenant-guard.ts`, `alumni-event-registration-scope.helper.ts`, `common/tenant-timezone.util.ts` and `time-of-day.helper.ts`, `common/utc-calendar-day` helpers, `events/event-feed-authorization.helper.ts` for audience checks; portal `EventAttendeesPage.tsx`, `AlumniDialogs.tsx`.
- **New helpers (names fixed).** `alumni-event-version.helper.ts`, `alumni-event-local-time.helper.ts` (zone/DST), `alumni-reservation-transition.helper.ts`, `alumni-checkin.helper.ts`, `alumni-event-projection.helper.ts`.
- **Consistency.** Same `intent_id`, 404-across-scope and error registry as sibling alumni features; school-local date columns follow the verified model types, not the same-named column on another model.

---

## UX Content, Design System & Accessibility

- **Components.** MUI v7 `DateTimePicker` with explicit zone caption, `Table`, `Chip`, `Drawer` (history), `Dialog`, `Alert`.
- **Microcopy.** "Times are in your school's time zone (EAT)."; "This time happens twice because clocks change. Choose which."; "You are on the waiting list. We will tell you if a place opens."; "Your place was held until 14:30 and has now expired."; "Checked in" is evidence, "Present" is a separate decision; errors: "Pick a venue or confirm the external place before publishing."
- **Navigation.** Alumni > Events > (Details, Registrations, Check-in); routes exist only when the capability is admitted.
- **Localisation/RTL.** English only; dates via the school locale; names with multi-part forms preserved; logical CSS properties.
- **Low bandwidth.** Pages of 25; no maps/tiles in release 1; static venue text.
- **WCAG 2.2 AA.** Keyboard time entry, announced capacity changes, 48 px targets, contrast of chips in both themes, focus return after dialogs; axe plus manual screen-reader pass recorded in LB-24.

---

## Compliance & Data Governance

- **Data classes.** Alumni and guest identity (personal, minimal); accommodation basis (sensitive/health, restricted); check-in and attendance (personal); fee obligations (financial).
- **Minimisation and lawful basis.** Invitations only to recipients with channel and purpose consent; guests only minimum identity; accommodation basis visible to nobody except its authorized partition; lawful basis per jurisdiction from LB-08.
- **Retention and deletion.** Evidence retained per counsel; accommodation basis purged earlier; events archived not deleted.
- **Subject access/export.** Manual through the school in V1; no export operation.
- **Cross-border.** Virtual-event providers are not approved; any later provider triggers the LB-08 transfer analysis.
- **Audit trail.** Audit events listed in Security; denials logged with opaque ids.

---

## Documentation & Support

- Swagger for new event operations; deprecation notices for `/alumni/events/:eventId/register`, `/alumni/registrations/:id/cancel`, `/alumni/registrations/:id/attend` and event hard delete.
- Guides: "Creating an event with the right local time", "Holds, waitlists and receipts", "Check-in versus attendance", "Handling accommodation requests".
- Runbooks for the three signals and for rebuilding capacity from reservation rows; release notes per manifest revision with dates; living data-model reference updated; support route: school administrator -> platform operator.

---

## Blueprint Reconciliation

**Spans.** BLUEPRINT.md section 24.2 `alumni_events` (school-local interval, venue/validated location, delivery/provider session reference, versioned audience rule, registration/capacity policy, fee-policy reference) and `alumni_event_registrations` (lifecycle, separate check-in/attendance, guest records, fee-clearance reference, minimum accommodation projection), section 24.3 Alumni Event Workflow. Candidates BP-CAND-0700 to BP-CAND-0707 and BP-CAND-0712 (span BP-SPAN-1219, the 24.3 Alumni Event Workflow, which the decisions for requirements 0700 to 0703 and 0706 also cite and which feature 48 shares; all ACCEPTED in `BLUEPRINT_RECONCILIATION.json`); decisions `DECISION::BP-BLUEPRINT-0700-001` to `DECISION::BP-BLUEPRINT-0707-001`.

| # | Contradiction or tension | Resolution |
|---|--------------------------|------------|
| 1 | Live `alumni_events.event_date` is `@db.Date` with free-text `location`; the blueprint and 0700 need a local interval, zone, calendar version and validated location. | RESOLVED: requirements govern; live shape migrated with `needs_time_resolution`. |
| 2 | Live registration overloads `attendance_status` (registered/cancelled/attended) and reactivates the cancelled row; 0703/0704/0707 need versioned reservation transitions and separate attendance. | RESOLVED: split and append-only; legacy rows marked `LEGACY`. |
| 3 | Live `POST /alumni/registrations/:id/attend` marks attendance from registration; 0704 forbids it. | RESOLVED: route removed. |
| 4 | The blueprint workflow step 4 sends per-recipient invitations through email/SMS providers; OWNER-EVENT-001 and OWNER-PROVIDER-001 keep messaging and SMS disabled (Resend only for invitation/recovery mail). | RESOLVED: invitations are owned by feature 48 and disabled in V1; the event model is channel-neutral. |
| 5 | `max_attendees` Int on the event vs 0702 versioned policy with no cross-profile default. | RESOLVED: capacity moves to a policy version. |
| 6 | Virtual delivery is listed as a profile-gated candidate; the profile has no meeting provider. | RESOLVED: only a provider-session reference; no provider approved. |
| 7 | Guest minimum identity and minor-guest rules are not defined by the blueprint or owner decisions. | OPEN under `OWNER-LEGAL-001` / LB-08 (legal and data-class matrix, minors and custody; draft 2026-11-13); minor guests blocked until decided. |
| 8 | The durable event feed (ADR-003, `events` module) is also called "events" and is a different concept. | RESOLVED: naming boundary noted; BP-EVENT-FEED-READ-001 is list C (disabled) and unrelated to alumni event records. |

---

## Acceptance Criteria (Gherkin)

### US-46.1 — Create an event with an unambiguous local interval and validated location

#### Scenario: Ambiguous local time or unvalidated location blocks publication (AC BP-BLUEPRINT-0700-AC-001; requirement BP-BLUEPRINT-0700-001)
*   **Given** an authorized event creator in school A whose configured IANA timezone is Africa/Cairo, which observes clock changes
*   **And** a draft event with a date only, or with a local time inside a clock-change gap, and a free-text external location
*   **When** I try to publish the event
*   **Then** publication is refused with the exact interval/calendar contract and the location contract named
*   **And** after I supply a local start and end, the zone and calendar version and a validated venue or external location, a new version publishes
*   **And** the stored UTC instants derive from the local interval and rule version

---

### US-46.2 — Audience is derived on the server and provider sessions are separate

#### Scenario: Client audience and meeting URL grant nothing (AC BP-BLUEPRINT-0701-AC-001; requirement BP-BLUEPRINT-0701-001)
*   **Given** an event creator submits an event with `audience: all-alumni` and a provider meeting URL with a password
*   **When** the server evaluates the event and its audience
*   **Then** recipients are derived at NestJS from authorized graduation or programme facts and recipient consent
*   **And** the client audience grants no access
*   **And** no URL or password is stored in or published from the event
*   **And** only a separate provider-session reference may be retained when the provider is profile-enabled

---

### US-46.3 — Capacity, windows and fees follow versioned policy

#### Scenario: Capacity and window need policy and fees need a separate obligation (AC BP-BLUEPRINT-0702-AC-001; requirement BP-BLUEPRINT-0702-001)
*   **Given** no registration policy version is set for the event
*   **When** I set a registration window and capacity, or I mutate a payment flag on the event
*   **And** a versioned reservation policy and a separate exact-money obligation are supplied
*   **Then** the unversioned window/capacity and the payment flag are refused
*   **And** with the policy and obligation the event lifecycle proceeds
*   **And** the event holds a finance reference only and no mutable payment state
*   **And** signal `event_capacity_conflict` is emitted when capacity rules conflict

---

### US-46.4 — Registrations are idempotent, versioned and keep history

#### Scenario: Racing registrations produce one idempotent versioned reservation (AC BP-BLUEPRINT-0703-AC-001; requirement BP-BLUEPRINT-0703-001)
*   **Given** an event version with capacity 1 and two alumni A and B
*   **And** A sends the same registration request twice concurrently, and B requests the last place at the same time
*   **When** the server processes requested, capacity-held, registered, waitlisted, cancelled, expired and corrected transitions under the exact policy
*   **Then** A has exactly one reservation result and the replay returns the original receipt identity
*   **And** B is capacity-held or waitlisted, never both holding the last place
*   **And** each transition retains the canonical receipt, school-local/calendar/source values and the operation identity
*   **And** concurrent or replayed transitions cannot create duplicate active capacity

#### Scenario: Cancel and re-register keeps history without duplicates (AC BP-BLUEPRINT-0707-AC-001; requirement BP-BLUEPRINT-0707-001)
*   **Given** an alumnus holds an active registration for an event version
*   **When** the alumnus cancels, the response is lost, and the alumnus re-registers
*   **Then** the prior cancellation history is retained as appended transitions
*   **And** only one active registration exists for the tenant, leaf, event version and alumnus
*   **And** the earlier row is not overwritten or reactivated in place
*   **And** a replay of the re-registration returns the same result

---

### US-46.5 — Check-in evidence is separate from registration

#### Scenario: Registration implies no check-in or attendance (AC BP-BLUEPRINT-0704-AC-001; requirement BP-BLUEPRINT-0704-001)
*   **Given** a registered participant with no check-in evidence
*   **When** the event ends
*   **And** an operator records check-in evidence for the exact event version, participant, actor or device and authoritative time
*   **And** a wrong identity or a stale-authority operator tries the same
*   **Then** no attended or no-show decision follows automatically
*   **And** the valid evidence is retained and the wrong identity or stale authority is denied
*   **And** a later separately permitted attendance correction keeps the original evidence
*   **And** the correction creates no registration, survey or media permission

---

### US-46.6 — Capacity and safeguarding are reserved per guest

#### Scenario: Guest capacity and safeguarding are per participant (AC BP-BLUEPRINT-0705-AC-001; requirement BP-BLUEPRINT-0705-001)
*   **Given** an event at capacity minus one and an alumnus with one registered place
*   **When** the alumnus raises the guest count without individual guest records
*   **And** then reserves each guest with only required identity and current consent or safeguarding evidence
*   **And** then cancels one guest
*   **Then** the count-only increase is rejected and over-capacity reservation is refused
*   **And** each reserved guest consumes one capacity unit with minimum handling
*   **And** cancelling one guest releases only that reservation
*   **And** no undisclosed participant is created and individual protection is not bypassed

---

### US-46.7 — Fee clearance and accommodations come from their own authorities

#### Scenario: Fee clearance and accommodations use their own authorities (AC BP-BLUEPRINT-0706-AC-001; requirement BP-BLUEPRINT-0706-001)
*   **Given** an event with a fee obligation in the finance ledger
*   **And** a participant accommodation with a protected medical basis
*   **When** I read the event accommodation as ordinary alumni staff
*   **And** I try to clear the obligation by setting a payment flag
*   **And** I read the exact permitted finance authority
*   **Then** I see only the minimum operational projection and no protected dietary or medical basis
*   **And** the mutable flag cannot clear the obligation
*   **And** fee clearance is shown from the finance record
*   **And** accommodation is exposed only to the staff who must deliver it, and `accommodation_disclosure_denied` is emitted on a denied read

---

## Test Coverage Map

One row per `ac_map` entry of every graph task, in `ac_map` order; the same rows are in `features/anchors/BPB-ALUMNI-EVENT-MODEL.json`. D1 rows are specification-trace anchors. D2 to D5 anchors name cases to be authored in the listed spec file unless a case of that name already exists; no row claims present coverage. Files outside a task's declared write paths are listed in `new_paths` of the anchors file and join that task's write scope.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| Ambiguous local time or unvalidated location blocks publication | PRODUCT-D1-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0700-001 | BP-BLUEPRINT-0700-AC-001 | `SPEC-CASE requirement-trace` |
| Client audience and meeting URL grant nothing | PRODUCT-D1-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0701-001 | BP-BLUEPRINT-0701-AC-001 | `SPEC-CASE requirement-trace` |
| Capacity and window need policy and fees need a separate obligation | PRODUCT-D1-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0702-001 | BP-BLUEPRINT-0702-AC-001 | `SPEC-CASE requirement-trace` |
| Racing registrations produce one idempotent versioned reservation | PRODUCT-D1-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0703-001 | BP-BLUEPRINT-0703-AC-001 | `SPEC-CASE requirement-trace` |
| Registration implies no check-in or attendance | PRODUCT-D1-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0704-001 | BP-BLUEPRINT-0704-AC-001 | `SPEC-CASE requirement-trace` |
| Guest capacity and safeguarding are per participant | PRODUCT-D1-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0705-001 | BP-BLUEPRINT-0705-AC-001 | `SPEC-CASE requirement-trace` |
| Fee clearance and accommodations use their own authorities | PRODUCT-D1-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0706-001 | BP-BLUEPRINT-0706-AC-001 | `SPEC-CASE requirement-trace` |
| Cancel and re-register keeps history without duplicates | PRODUCT-D1-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0707-001 | BP-BLUEPRINT-0707-AC-001 | `SPEC-CASE requirement-trace` |
| Ambiguous local time or unvalidated location blocks publication | PRODUCT-D2-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0700-001 | BP-BLUEPRINT-0700-AC-001 | `JEST-CASE backend/src/common/graph-alumni-event-model-policy-helper.spec.ts::graph-alumni-event-model policy BP-BLUEPRINT-0700-AC-001 Ambiguous local time or unvalidated location blocks publication` |
| Client audience and meeting URL grant nothing | PRODUCT-D2-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0701-001 | BP-BLUEPRINT-0701-AC-001 | `JEST-CASE backend/src/common/graph-alumni-event-model-policy-helper.spec.ts::graph-alumni-event-model policy BP-BLUEPRINT-0701-AC-001 Client audience and meeting URL grant nothing` |
| Capacity and window need policy and fees need a separate obligation | PRODUCT-D2-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0702-001 | BP-BLUEPRINT-0702-AC-001 | `JEST-CASE backend/src/common/graph-alumni-event-model-policy-helper.spec.ts::graph-alumni-event-model policy BP-BLUEPRINT-0702-AC-001 Capacity and window need policy and fees need a separate obligation` |
| Racing registrations produce one idempotent versioned reservation | PRODUCT-D2-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0703-001 | BP-BLUEPRINT-0703-AC-001 | `JEST-CASE backend/src/common/graph-alumni-event-model-policy-helper.spec.ts::graph-alumni-event-model policy BP-BLUEPRINT-0703-AC-001 Racing registrations produce one idempotent versioned reservation` |
| Registration implies no check-in or attendance | PRODUCT-D2-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0704-001 | BP-BLUEPRINT-0704-AC-001 | `JEST-CASE backend/src/common/graph-alumni-event-model-policy-helper.spec.ts::graph-alumni-event-model policy BP-BLUEPRINT-0704-AC-001 Registration implies no check-in or attendance` |
| Guest capacity and safeguarding are per participant | PRODUCT-D2-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0705-001 | BP-BLUEPRINT-0705-AC-001 | `JEST-CASE backend/src/common/graph-alumni-event-model-policy-helper.spec.ts::graph-alumni-event-model policy BP-BLUEPRINT-0705-AC-001 Guest capacity and safeguarding are per participant` |
| Fee clearance and accommodations use their own authorities | PRODUCT-D2-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0706-001 | BP-BLUEPRINT-0706-AC-001 | `JEST-CASE backend/src/common/graph-alumni-event-model-policy-helper.spec.ts::graph-alumni-event-model policy BP-BLUEPRINT-0706-AC-001 Fee clearance and accommodations use their own authorities` |
| Cancel and re-register keeps history without duplicates | PRODUCT-D2-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0707-001 | BP-BLUEPRINT-0707-AC-001 | `JEST-CASE backend/src/common/graph-alumni-event-model-policy-helper.spec.ts::graph-alumni-event-model policy BP-BLUEPRINT-0707-AC-001 Cancel and re-register keeps history without duplicates` |
| Ambiguous local time or unvalidated location blocks publication | PRODUCT-D3-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0700-001 | BP-BLUEPRINT-0700-AC-001 | `JEST-CASE backend/src/alumni/alumni-events.controller.spec.ts::graph-alumni-event-model D3 contract BP-BLUEPRINT-0700-AC-001 Ambiguous local time or unvalidated location blocks publication` |
| Client audience and meeting URL grant nothing | PRODUCT-D3-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0701-001 | BP-BLUEPRINT-0701-AC-001 | `JEST-CASE backend/src/events/event-feed-authorization.helper.spec.ts::graph-alumni-event-model D3 contract BP-BLUEPRINT-0701-AC-001 Client audience and meeting URL grant nothing` |
| Capacity and window need policy and fees need a separate obligation | PRODUCT-D3-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0702-001 | BP-BLUEPRINT-0702-AC-001 | `JEST-CASE backend/src/alumni/dto/alumni-dto-bounds.spec.ts::graph-alumni-event-model D3 contract BP-BLUEPRINT-0702-AC-001 Capacity and window need policy and fees need a separate obligation` |
| Racing registrations produce one idempotent versioned reservation | PRODUCT-D3-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0703-001 | BP-BLUEPRINT-0703-AC-001 | `JEST-CASE backend/src/alumni/alumni-events.controller.spec.ts::graph-alumni-event-model D3 contract BP-BLUEPRINT-0703-AC-001 Racing registrations produce one idempotent versioned reservation` |
| Registration implies no check-in or attendance | PRODUCT-D3-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0704-001 | BP-BLUEPRINT-0704-AC-001 | `JEST-CASE backend/src/alumni/alumni-events.controller.spec.ts::graph-alumni-event-model D3 contract BP-BLUEPRINT-0704-AC-001 Registration implies no check-in or attendance` |
| Guest capacity and safeguarding are per participant | PRODUCT-D3-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0705-001 | BP-BLUEPRINT-0705-AC-001 | `JEST-CASE backend/src/alumni/dto/alumni-dto-bounds.spec.ts::graph-alumni-event-model D3 contract BP-BLUEPRINT-0705-AC-001 Guest capacity and safeguarding are per participant` |
| Fee clearance and accommodations use their own authorities | PRODUCT-D3-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0706-001 | BP-BLUEPRINT-0706-AC-001 | `JEST-CASE backend/src/alumni/alumni-events-tenant-guard.coverage-r124.spec.ts::graph-alumni-event-model D3 contract BP-BLUEPRINT-0706-AC-001 Fee clearance and accommodations use their own authorities` |
| Cancel and re-register keeps history without duplicates | PRODUCT-D3-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0707-001 | BP-BLUEPRINT-0707-AC-001 | `JEST-CASE backend/src/alumni/alumni-events.controller.spec.ts::graph-alumni-event-model D3 contract BP-BLUEPRINT-0707-AC-001 Cancel and re-register keeps history without duplicates` |
| Ambiguous local time or unvalidated location blocks publication | PRODUCT-D4-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0700-001 | BP-BLUEPRINT-0700-AC-001 | `VITEST-CASE apps/portal/src/tests/pages/alumni/AlumniDialogs.test.tsx::graph-alumni-event-model D4 behaviour BP-BLUEPRINT-0700-AC-001 Ambiguous local time or unvalidated location blocks publication` |
| Client audience and meeting URL grant nothing | PRODUCT-D4-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0701-001 | BP-BLUEPRINT-0701-AC-001 | `JEST-CASE backend/src/alumni/alumni-events.service.spec.ts::graph-alumni-event-model D4 behaviour BP-BLUEPRINT-0701-AC-001 Client audience and meeting URL grant nothing` |
| Capacity and window need policy and fees need a separate obligation | PRODUCT-D4-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0702-001 | BP-BLUEPRINT-0702-AC-001 | `JEST-CASE backend/src/alumni/alumni-events.service.spec.ts::graph-alumni-event-model D4 behaviour BP-BLUEPRINT-0702-AC-001 Capacity and window need policy and fees need a separate obligation` |
| Racing registrations produce one idempotent versioned reservation | PRODUCT-D4-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0703-001 | BP-BLUEPRINT-0703-AC-001 | `JEST-CASE backend/src/alumni/alumni-events.service.spec.ts::graph-alumni-event-model D4 behaviour BP-BLUEPRINT-0703-AC-001 Racing registrations produce one idempotent versioned reservation` |
| Registration implies no check-in or attendance | PRODUCT-D4-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0704-001 | BP-BLUEPRINT-0704-AC-001 | `VITEST-CASE apps/portal/src/tests/pages/events/EventAttendeesPage.test.tsx::graph-alumni-event-model D4 behaviour BP-BLUEPRINT-0704-AC-001 Registration implies no check-in or attendance` |
| Guest capacity and safeguarding are per participant | PRODUCT-D4-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0705-001 | BP-BLUEPRINT-0705-AC-001 | `JEST-CASE backend/src/alumni/alumni-events.service.spec.ts::graph-alumni-event-model D4 behaviour BP-BLUEPRINT-0705-AC-001 Guest capacity and safeguarding are per participant` |
| Fee clearance and accommodations use their own authorities | PRODUCT-D4-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0706-001 | BP-BLUEPRINT-0706-AC-001 | `JEST-CASE backend/src/alumni/alumni-events.service.spec.ts::graph-alumni-event-model D4 behaviour BP-BLUEPRINT-0706-AC-001 Fee clearance and accommodations use their own authorities` |
| Cancel and re-register keeps history without duplicates | PRODUCT-D4-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0707-001 | BP-BLUEPRINT-0707-AC-001 | `JEST-CASE backend/src/alumni/alumni-events.service.spec.ts::graph-alumni-event-model D4 behaviour BP-BLUEPRINT-0707-AC-001 Cancel and re-register keeps history without duplicates` |
| Ambiguous local time or unvalidated location blocks publication | PRODUCT-D5-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0700-001 | BP-BLUEPRINT-0700-AC-001 | `JEST-CASE backend/src/common/graph-alumni-event-model-acceptance.spec.ts::graph-alumni-event-model acceptance BP-BLUEPRINT-0700-AC-001 Ambiguous local time or unvalidated location blocks publication` |
| Client audience and meeting URL grant nothing | PRODUCT-D5-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0701-001 | BP-BLUEPRINT-0701-AC-001 | `JEST-CASE backend/src/common/graph-alumni-event-model-acceptance.spec.ts::graph-alumni-event-model acceptance BP-BLUEPRINT-0701-AC-001 Client audience and meeting URL grant nothing` |
| Capacity and window need policy and fees need a separate obligation | PRODUCT-D5-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0702-001 | BP-BLUEPRINT-0702-AC-001 | `JEST-CASE backend/src/common/graph-alumni-event-model-acceptance.spec.ts::graph-alumni-event-model acceptance BP-BLUEPRINT-0702-AC-001 Capacity and window need policy and fees need a separate obligation` |
| Racing registrations produce one idempotent versioned reservation | PRODUCT-D5-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0703-001 | BP-BLUEPRINT-0703-AC-001 | `JEST-CASE backend/src/common/graph-alumni-event-model-acceptance.spec.ts::graph-alumni-event-model acceptance BP-BLUEPRINT-0703-AC-001 Racing registrations produce one idempotent versioned reservation` |
| Registration implies no check-in or attendance | PRODUCT-D5-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0704-001 | BP-BLUEPRINT-0704-AC-001 | `JEST-CASE backend/src/common/graph-alumni-event-model-acceptance.spec.ts::graph-alumni-event-model acceptance BP-BLUEPRINT-0704-AC-001 Registration implies no check-in or attendance` |
| Guest capacity and safeguarding are per participant | PRODUCT-D5-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0705-001 | BP-BLUEPRINT-0705-AC-001 | `JEST-CASE backend/src/common/graph-alumni-event-model-acceptance.spec.ts::graph-alumni-event-model acceptance BP-BLUEPRINT-0705-AC-001 Guest capacity and safeguarding are per participant` |
| Fee clearance and accommodations use their own authorities | PRODUCT-D5-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0706-001 | BP-BLUEPRINT-0706-AC-001 | `JEST-CASE backend/src/common/graph-alumni-event-model-acceptance.spec.ts::graph-alumni-event-model acceptance BP-BLUEPRINT-0706-AC-001 Fee clearance and accommodations use their own authorities` |
| Cancel and re-register keeps history without duplicates | PRODUCT-D5-BPB-ALUMNI-EVENT-MODEL | BP-BLUEPRINT-0707-001 | BP-BLUEPRINT-0707-AC-001 | `JEST-CASE backend/src/common/graph-alumni-event-model-acceptance.spec.ts::graph-alumni-event-model acceptance BP-BLUEPRINT-0707-AC-001 Cancel and re-register keeps history without duplicates` |

**Anchor files added to task write scope (`new_paths`):**

- PRODUCT-D4-BPB-ALUMNI-EVENT-MODEL: `apps/portal/src/tests/pages/alumni/AlumniDialogs.test.tsx`, `apps/portal/src/tests/pages/events/EventAttendeesPage.test.tsx`

---

## Agent implementation request

Copy this block when asking an agent to implement the feature (`@` this file and its anchors file):

```text
Implement feature 46 (Alumni Event Model) from features/feature-46-alumni-event-model.md on branch `feature/46-alumni-event-model`.

Layer order: (1) specification and traceability (PRODUCT-D1) -> (2) backend policy helper and domain rules (D2) ->
(3) generated contract: DTOs, OpenAPI, TypeScript and Dart projections (D3) -> (4) portal / native surface behaviour (D4) ->
(5) acceptance suite and evidence (D5). Do not start a layer before the previous one is green.
Implement every FR in order. For each row of the Test Coverage Map author the named case in the named file and run it in its canonical check
(`node scripts/canonical-backend-verification.mjs run` then `check` for backend rows; Vitest for portal rows; `flutter test` for Dart rows).
Honour CLAUDE.md: tenant plus school/resource predicate on every query (service_role bypasses RLS), validated DTOs with Swagger decorators,
pages of at most 100, durable idempotency on every effectful mutation, MUI v7 on web, native Flutter widgets on mobile, no direct Supabase business calls.
Do not implement behaviour that is not in this spec, and do not enable any operation that FIRST_SCHOOL_PORTAL_V1 does not list as ENABLED.
Record the round in scripts/masterpiece/state.json with spec_clauses; never hand-edit generated files.
```

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated (`cd backend && npm run swagger:export`, then the pinned generators)
- [ ] isolation / authorization negative tests pass (wrong tenant, wrong school, wrong relationship, revoked grant, disabled operation)
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] concurrency suite (50 parallel requests per event) and partial-unique-index proof pass
- [ ] legacy attend-by-registration route and event hard delete removed and proved absent
- [ ] cross-version uniqueness proved: publishing version 2 while an alumnus holds a version-1 place yields exactly one active place (mutation: drop the cross-version index and watch the anchor fail)
- [ ] every operation in API Requirements (policy versioning, reservation list and history, per-guest cancel, accommodation record and audited basis read, location validation) has happy, denial (404 cross-scope), replay and pagination tests; calendar-event behaviour of `EventAttendeesPage` unchanged
- [ ] `bash scripts/ci-local-gates.sh` green and the canonical backend receipt `check` current for the exact tree; every `BP-GLOBAL-AC` A cell has evidence

---

## Out of Scope

- Publishing events to audiences, per-recipient invitations, event media, survey and thank-you messages: `features/feature-48-alumni-onboarding-events-contribution.md`.
- Alumni identity, consent per purpose and channel: BPB-ALUMNI-PROFILE-CONSENT.
- Fee computation, settlement, waiver and refund: finance features (BPA-FINANCE-COLLECTION, BPA-FINANCE-ADJUSTMENTS); this feature stores references only.
- Reminder, emergency and fundraising channels and quiet hours: `features/feature-47-alumni-jobs-community.md`.
- Contributions and donations: `features/feature-44-alumni-contribution-model.md`.
- The durable event feed and push (ADR-003; BP-EVENT-FEED-READ-001, BP-PUSH-WAKE-001): disabled platform rows.
- Native event-day check-in (QR) and any offline operation: a later profile.
- Virtual-meeting provider integration and recordings.

---

## Release Status

| Item | Status in FIRST_SCHOOL_PORTAL_V1 | Notes |
|------|-----------------------------------|-------|
| Alumni event, reservation, check-in, attendance operations | **Disabled / absent** (outside list A) | `ReleaseAdmissionGuard` answers 503 once deployed; no navigation entry. |
| Event feed / push | Disabled (list C: BP-EVENT-FEED-READ-001, BP-PUSH-WAKE-001) | OWNER-EVENT-001. |
| Fee obligations for events | Disabled; finance manual settlement is proposed ENABLED (draft, unapproved) but not consumed by events | |
| Policy values, guest rules | **Waiting on school policy and LB-08** | OPEN item 7. |
| Virtual sessions | Not approved | |
| Legacy table migration | Post-launch with the alumni profile | Mutation proof required. |
| Native app / PWA | Out of profile | |

**Activation blockers from the register (generated).** 8 of the 8 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? The answers below are falsifiable; where evidence is missing the item is open, not assumed.

### 1. Specification integrity

Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:

- Reconciled sources: PRODUCT_SPEC rows BP-BLUEPRINT-0700-001 to 0707-001 (APPROVED_REQUIREMENT, full-scope unapproved set); BLUEPRINT.md 24.2 `alumni_events` and `alumni_event_registrations`, 24.3 Alumni Event Workflow; candidates BP-CAND-0700 to 0707; FIRST_SCHOOL_PORTAL_V1 (alumni and event feed disabled); owner decisions LB-07-COMMS (OWNER-EVENT-001), OWNER-PROVIDER-001, LB-08.
- Current-state evidence read on 2026-10-09: `alumni_events.event_date @db.Date` and free-text `location`, `max_attendees Int?`; `alumni_event_registrations.attendance_status` overloaded; `registerForEventTx` reactivates a cancelled row; `POST /alumni/registrations/:id/attend` marks attendance; no guest or version tables.
- Limits: no school has run an alumni reunion through the platform; policy values (hold time, waitlist, guest rules) are unknown; owner decisions are unsigned.

Evidence that would prove this specification wrong (falsifiers) and what happens if one is observed:

- A concurrency run shows an over-capacity reservation or two active reservations for one alumnus: the reservation model is wrong.
- A school's events routinely span time zones or recur: the single-interval model needs recurrence/series rules not specified here.
- Counsel or safeguarding rules prohibit minor guests entirely or require guardian identity: guest model scope changes.
- Finance cannot supply a stable obligation identifier for event fees: the fee reference shape changes.

A falsifier returns the work to the earliest affected phase and repairs the clause before any test or code is made green against it.

### 2. Implementation conformance

Chain per requirement: requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control.

| Requirement | AC | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|-------------|----|----------|-------------------------|----------------------|-------------------|------------------|
| BP-BLUEPRINT-0700-001 | BP-BLUEPRINT-0700-AC-001 | `DECISION::BP-BLUEPRINT-0700-001` (BP-CAND-0700, BP-CAND-0712) | `backend/src/common/graph-alumni-event-model-policy-helper.ts`; `backend/src/alumni/alumni-events.controller.spec.ts`; `apps/portal/src/tests/pages/alumni/AlumniDialogs.test.tsx` | `graph-alumni-event-model-acceptance.spec.ts` cases for BP-BLUEPRINT-0700-AC-001; `features/anchors/BPB-ALUMNI-EVENT-MODEL.json` | event_capacity_conflict, registration_replay_suppressed and accommodation_disclosure_denied | Release expired holds, retain cancellation/correction history and issue minimum operational notices without fabricating attendance or settlement. |
| BP-BLUEPRINT-0701-001 | BP-BLUEPRINT-0701-AC-001 | `DECISION::BP-BLUEPRINT-0701-001` (BP-CAND-0701, BP-CAND-0712) | `backend/src/common/graph-alumni-event-model-policy-helper.ts`; `backend/src/events/event-feed-authorization.helper.spec.ts`; `backend/src/alumni/alumni-events.service.spec.ts` | `graph-alumni-event-model-acceptance.spec.ts` cases for BP-BLUEPRINT-0701-AC-001; `features/anchors/BPB-ALUMNI-EVENT-MODEL.json` | event_capacity_conflict, registration_replay_suppressed and accommodation_disclosure_denied | Release expired holds, retain cancellation/correction history and issue minimum operational notices without fabricating attendance or settlement. |
| BP-BLUEPRINT-0702-001 | BP-BLUEPRINT-0702-AC-001 | `DECISION::BP-BLUEPRINT-0702-001` (BP-CAND-0702, BP-CAND-0706, BP-CAND-0712) | `backend/src/common/graph-alumni-event-model-policy-helper.ts`; `backend/src/alumni/dto/alumni-dto-bounds.spec.ts`; `backend/src/alumni/alumni-events.service.spec.ts` | `graph-alumni-event-model-acceptance.spec.ts` cases for BP-BLUEPRINT-0702-AC-001; `features/anchors/BPB-ALUMNI-EVENT-MODEL.json` | event_capacity_conflict, registration_replay_suppressed and accommodation_disclosure_denied | Release expired holds, retain cancellation/correction history and issue minimum operational notices without fabricating attendance or settlement. |
| BP-BLUEPRINT-0703-001 | BP-BLUEPRINT-0703-AC-001 | `DECISION::BP-BLUEPRINT-0703-001` (BP-CAND-0703, BP-CAND-0705, BP-CAND-0712) | `backend/src/common/graph-alumni-event-model-policy-helper.ts`; `backend/src/alumni/alumni-events.controller.spec.ts`; `backend/src/alumni/alumni-events.service.spec.ts` | `graph-alumni-event-model-acceptance.spec.ts` cases for BP-BLUEPRINT-0703-AC-001; `features/anchors/BPB-ALUMNI-EVENT-MODEL.json` | event_capacity_conflict, registration_replay_suppressed and accommodation_disclosure_denied | Release expired holds, retain cancellation/correction history and issue minimum operational notices without fabricating attendance or settlement. |
| BP-BLUEPRINT-0704-001 | BP-BLUEPRINT-0704-AC-001 | `DECISION::BP-BLUEPRINT-0704-001` (BP-CAND-0704) | `backend/src/common/graph-alumni-event-model-policy-helper.ts`; `backend/src/alumni/alumni-events.controller.spec.ts`; `apps/portal/src/tests/pages/events/EventAttendeesPage.test.tsx` | `graph-alumni-event-model-acceptance.spec.ts` cases for BP-BLUEPRINT-0704-AC-001; `features/anchors/BPB-ALUMNI-EVENT-MODEL.json` | event_capacity_conflict, registration_replay_suppressed and accommodation_disclosure_denied | Release expired holds, retain cancellation/correction history and issue minimum operational notices without fabricating attendance or settlement. |
| BP-BLUEPRINT-0705-001 | BP-BLUEPRINT-0705-AC-001 | `DECISION::BP-BLUEPRINT-0705-001` (BP-CAND-0705) | `backend/src/common/graph-alumni-event-model-policy-helper.ts`; `backend/src/alumni/dto/alumni-dto-bounds.spec.ts`; `backend/src/alumni/alumni-events.service.spec.ts` | `graph-alumni-event-model-acceptance.spec.ts` cases for BP-BLUEPRINT-0705-AC-001; `features/anchors/BPB-ALUMNI-EVENT-MODEL.json` | event_capacity_conflict, registration_replay_suppressed and accommodation_disclosure_denied | Release expired holds, retain cancellation/correction history and issue minimum operational notices without fabricating attendance or settlement. |
| BP-BLUEPRINT-0706-001 | BP-BLUEPRINT-0706-AC-001 | `DECISION::BP-BLUEPRINT-0706-001` (BP-CAND-0706, BP-CAND-0712) | `backend/src/common/graph-alumni-event-model-policy-helper.ts`; `backend/src/alumni/alumni-events-tenant-guard.coverage-r124.spec.ts`; `backend/src/alumni/alumni-events.service.spec.ts` | `graph-alumni-event-model-acceptance.spec.ts` cases for BP-BLUEPRINT-0706-AC-001; `features/anchors/BPB-ALUMNI-EVENT-MODEL.json` | event_capacity_conflict, registration_replay_suppressed and accommodation_disclosure_denied | Release expired holds, retain cancellation/correction history and issue minimum operational notices without fabricating attendance or settlement. |
| BP-BLUEPRINT-0707-001 | BP-BLUEPRINT-0707-AC-001 | `DECISION::BP-BLUEPRINT-0707-001` (BP-CAND-0705, BP-CAND-0707) | `backend/src/common/graph-alumni-event-model-policy-helper.ts`; `backend/src/alumni/alumni-events.controller.spec.ts`; `backend/src/alumni/alumni-events.service.spec.ts` | `graph-alumni-event-model-acceptance.spec.ts` cases for BP-BLUEPRINT-0707-AC-001; `features/anchors/BPB-ALUMNI-EVENT-MODEL.json` | event_capacity_conflict, registration_replay_suppressed and accommodation_disclosure_denied | Release expired holds, retain cancellation/correction history and issue minimum operational notices without fabricating attendance or settlement. |

**Detect, contain, reverse.** Detection: `event_capacity_conflict`, `registration_replay_suppressed`, `accommodation_disclosure_denied`, held-place age and expiry-job lag. Containment: `alumni.events.enabled` off; operations absent; legacy routes guarded and `attend`/hard-delete removed; `ReleaseAdmissionGuard` as outer containment (not conformance evidence). Reversal: expand/contract migration with `LEGACY` transitions; publish a corrected event version and notify registrants through a consented channel; rollback disables the flag and keeps expanded schema.

### 3. Completion path

| State | What makes this feature reach it |
|-------|----------------------------------|
| IMPLEMENTED | Version, policy, reservation, guest, check-in and attendance services, migration and portal pages written; anchors authored for all 8 `ac_map` entries. |
| VERIFIED | All anchors green on the exact tree, including the 50-parallel-request capacity suite, partial-unique-index proof and DST fixtures, each mutation-proved; isolation negatives pass. |
| CODE-CONVERGED | Frozen zero anchor plus two fresh-process exact-repeat zeros against the unchanged anchor. |
| RELEASE-READY | Exact artifact and reversible migration ready; policy values and guest rules supplied; profile row admitted; finance obligation linkage proven; recovery runbook rehearsed. |
| PRODUCTION-COMPLETE | Deployed for a school that enabled alumni events; a real event completes registration, check-in and attendance with healthy signals through the observation window; follow-ups owned. Not reachable in FIRST_SCHOOL_PORTAL_V1. |

Owned follow-ups and FIXED-NOT-LIVE rules:

- FIXED-NOT-LIVE rule: repository work is never called live while policy values, guest rules or the profile row are missing.
- Owner actions: supply registration policy values and external-location validation method; decide virtual-event enablement; confirm minor-guest rules with counsel (LB-08).

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
