# Feature: School Transport: Vehicles, Routes, Assignments and Child Custody Transitions

**Feature ID:** 38  
**BrightPath feature:** BPA-TRANSPORT
**Branch pattern:** `feature/38-transport`  
**Status:** Draft  
**Created:** 2026-10-09  
**Input:** Let a school register vehicles and routes, assign eligible learners to a trip, and record boarding, alighting and incidents as authorized child-custody transitions with minimum location data, while the product never replaces headcounts, handover checks or the school's physical emergency process  
**Graph tasks:** PRODUCT-D1-BPA-TRANSPORT (spec) · PRODUCT-D2..D5-BPA-TRANSPORT (implementation)  
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [Feature 36 — Tenancy Lifecycle](feature-36-tenancy-lifecycle.md) and [Feature 37 — Tenant Isolation](feature-37-tenant-isolation.md) (scope and audit); guardian custody/consent decisions (LB-08); candidate-family contract of BLUEPRINT.md 5.1 must be approved before activation
**Related:** PRODUCT_SPEC BP-TRANSPORT-VEHICLE-001, BP-TRANSPORT-ROUTE-001, BP-TRANSPORT-ASSIGN-001, BP-TRANSPORT-BOARD-001, BP-TRANSPORT-ALIGHT-001, BP-TRANSPORT-INCIDENT-001, BP-TRANSPORT-CHILD-CUSTODY-001; BLUEPRINT.md 5.1-5.3 (BP-DEPT-TRANSPORT-001, BP-CAND-0166); ADR-006; owner decisions LB-04 (no transport in the first school), LB-08; release profile FIRST_SCHOOL_PORTAL_V1 (not listed)

---

## User Stories

### US-38.1: Register vehicles and operators under the safety contract
**As a** transport officer  
**I want to** register or update a vehicle with its capacity and the safety evidence the school requires, and to attach eligible drivers  
**So that** a vehicle with stale capacity or missing safety evidence cannot receive new learner assignments, and the software never claims a vehicle is physically fit

**Priority:** P2  
**Independent test:** Register a vehicle without its required insurance or inspection evidence and try to assign a learner; the assignment is refused. Complete the evidence; it succeeds  
**Acceptance scenarios:** see ### US-38.1 under Acceptance Criteria

### US-38.2: Publish routes with the minimum location projection
**As a** transport officer  
**I want to** draft, review and publish a route whose published projection shows only the minimum current stops  
**So that** a draft route never reveals learner locations or enrolls riders, and changing a route keeps the history of trips already assigned

**Priority:** P2  
**Independent test:** Edit a published route; the new version publishes while previously assigned trips keep their old version, and a draft shows no learner address  
**Acceptance scenarios:** see ### US-38.2 under Acceptance Criteria

### US-38.3: Assign one eligible learner to a route and trip
**As a** transport officer or authorized guardian delegate  
**I want to** assign an eligible learner to an approved route and trip within the vehicle capacity under current custody and consent  
**So that** two simultaneous assignments cannot exceed capacity, a guardian without the required custody or consent cannot create an assignment, and no learner is exposed to another

**Priority:** P2  
**Independent test:** Race two assignments for the last seat; exactly one succeeds. A guardian without consent attempts one; it is refused  
**Acceptance scenarios:** see ### US-38.3 under Acceptance Criteria

### US-38.4: Record boarding against the current trip and handover evidence
**As a** driver or attendant  
**I want to** record that a learner boarded the current trip, with duplicates and wrong-trip scans handled explicitly  
**So that** an assignment is never mistaken for boarding and a missing app capture never substitutes for the physical headcount

**Priority:** P1  
**Independent test:** Scan a learner for the wrong trip, then twice for the right trip; the first is refused, the second recorded once, and the physical headcount prompt remains  
**Acceptance scenarios:** see ### US-38.4 under Acceptance Criteria

### US-38.5: Record alighting with recipient verification
**As a** driver or attendant  
**I want to** record release of a learner only to a verified authorized recipient  
**So that** a boarded flag or a stored phone number never authorizes release, replays are idempotent and an uncertain handover stays visible for immediate human recovery

**Priority:** P1  
**Independent test:** Attempt release to a recipient identified only by phone number; it is refused. Replay a verified release; one transition results  
**Acceptance scenarios:** see ### US-38.5 under Acceptance Criteria

### US-38.6: Keep custody transitions authorized and manual procedures available
**As a** school administrator  
**I want** board and alight to be recorded only against the current assignment and handover authority, with the approved manual procedure shown during any outage  
**So that** stale pickup permission or a duplicate scan cannot create a second custody change and the app is never the sole custody control

**Priority:** P1  
**Independent test:** Revoke a pickup permission then scan; refused. Simulate an outage; the manual procedure appears instead of a custody claim  
**Acceptance scenarios:** see ### US-38.6 under Acceptance Criteria

### US-38.7: Record and escalate a transport incident without prejudging it
**As a** driver, attendant or transport officer  
**I want to** report an incident with minimum location and child data and to escalate it to the independent emergency authority  
**So that** a report is never treated as a finding or confirmed safety status, ordinary recording never contacts police automatically, and the physical emergency process remains the primary one

**Priority:** P1  
**Independent test:** Record an incident during an outage; it is held locally with a manual-procedure prompt and no outbound contact occurs  
**Acceptance scenarios:** see ### US-38.7 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-TRANSPORT-ALIGHT-001): An alighting/handover transition MUST be recorded only against the current boarded state and an authorized, verified recipient; a boarded flag or a stored phone number MUST NOT authorize release.
- **FR-002** (BP-TRANSPORT-ALIGHT-001): Replaying the same alighting intent MUST return the one prior transition; when the handover outcome is uncertain it MUST remain visible as `uncertain` for immediate human safety recovery and MUST NOT be cleared by a retry or by sync.
- **FR-003** (BP-TRANSPORT-ASSIGN-001): Assigning a learner to a route/trip MUST check eligibility, current custody and consent, vehicle capacity and source/destination school scope in one serializable transaction; competing assignments MUST NOT exceed capacity.
- **FR-004** (BP-TRANSPORT-ASSIGN-001): A guardian role without the required custody and consent MUST NOT create an assignment; responses MUST NOT expose another learner's data, and learner projections remain minimal (no banned student columns).
- **FR-005** (BP-TRANSPORT-BOARD-001): Boarding MUST be a separate transition recorded against the current trip and handover evidence; an assignment MUST NOT imply boarding.
- **FR-006** (BP-TRANSPORT-BOARD-001): Duplicate capture, a wrong-trip scan and stale pickup authority MUST be reconciled explicitly (recorded once, refused, or flagged); a missing app capture MUST NOT be treated as the physical headcount, and the headcount procedure stays in the UI.
- **FR-007** (BP-TRANSPORT-CHILD-CUSTODY-001): Boarding and alighting MUST be recorded only against a current assignment and current handover authority; a stale pickup permission or a duplicate scan MUST NOT create a second custody change.
- **FR-008** (BP-TRANSPORT-CHILD-CUSTODY-001): During any outage the UI MUST present the approved manual procedure and MUST NOT display a custody state it cannot confirm; the application is never the sole custody control.
- **FR-009** (BP-TRANSPORT-INCIDENT-001): A transport incident MUST be recorded with minimum location and child data as a report, not a finding or confirmed safety status; escalation to the independent emergency authority is a separate, human, separately authorized act.
- **FR-010** (BP-TRANSPORT-INCIDENT-001): Ordinary recording MUST NOT contact police or any external party automatically; during an outage the approved physical emergency process is shown and the report is held locally with explicit pending state.
- **FR-011** (BP-TRANSPORT-ROUTE-001): A route has versions: a draft MUST NOT reveal learner locations or enroll riders; publishing creates a new immutable version and exposes only the minimum current-authority projection (stops, times) to authorized viewers.
- **FR-012** (BP-TRANSPORT-ROUTE-001): Changing a route MUST preserve the history of trips already assigned to earlier versions; stop reordering and deletion use the existing guarded helpers and never orphan assignments.
- **FR-013** (BP-TRANSPORT-VEHICLE-001): A vehicle record MUST carry capacity and the school-required safety evidence (insurance expiry, service due, inspection as configured); a vehicle with stale capacity or missing required evidence MUST NOT receive new assignments.
- **FR-014** (BP-TRANSPORT-VEHICLE-001): The software MUST NOT certify physical fitness or replace manual safety checks; status text says "records complete" or "records incomplete", never "safe".
- **FR-015** (BP-TRANSPORT-HANDOVER-AUTHORITY-001, PROVISIONAL): A handover authority MUST be issued, listed and revoked only by a school staff member holding the named grant `transport.handover_authority.manage` at the learner's school with a proven second factor; no role label admits it. An authority names one learner of that school and one recipient reference, MUST end (at most 366 days after it starts), MUST NOT be backdated more than five minutes, and MUST NOT overlap an unrevoked authority of the same learner and recipient. It is never edited: a change is a revocation and a new authority. Issue is applied once per `intent_id`; a repeated revocation answers the revoked record; each effect writes its audit row, with the reason and the verification reference, in the same transaction. Who may lawfully be a recipient (guardian custody and consent, open question 1, LB-08) is decided by the school and is not certified by the software.
- **FR-015.a** (BP-TRANSPORT-HANDOVER-AUTHORITY-001, PROVISIONAL): The holder of the FR-015 grant MUST be able to choose the learner from a server list of the learners of the schools the grant covers, searchable by name or admission number, at most 100 per page. The read MUST answer only the learner id, name and admission number (no contact, guardian or health data) and MUST refuse everyone FR-015 refuses, including a support session.
- **FR-015.b** (BP-TRANSPORT-HANDOVER-AUTHORITY-001, PROVISIONAL): The portal MUST offer a Transport page at `/transport/handover-authorities`, in the menu only for a caller the server answers the FR-015 grant for, where a learner is chosen from the FR-015.a list, their authorities are listed, one is issued, and one is revoked with a reason. No record id is typed or pasted; the recipient reference is the value presented at handover (FR-015). The page shows loading, empty, error and refused states, and keeps the same `intent_id` when an issue whose outcome is unknown is sent again.
- **FR-015.c** (PROVISIONAL): Issue and revocation MUST recheck the grant and session proof for the record school after locking school grants at read committed, using database time, before replay or effect. Refusals before the first write release the request key. Each portal submission has one key (the issue intent where present), retained across unknown outcomes and step-up, retired on success. Concurrent presses send once.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-TRANSPORT-ALIGHT-001`, `BP-TRANSPORT-ASSIGN-001`, `BP-TRANSPORT-BOARD-001`, `BP-TRANSPORT-INCIDENT-001`, `BP-TRANSPORT-ROUTE-001`, `BP-TRANSPORT-VEHICLE-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-TRANSPORT-CHILD-CUSTODY-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- BLUEPRINT.md section 5 treats Transport as a candidate family (BP-DEPT-TRANSPORT-001): its requirements are approved as specification only; no route, navigation item, SDK operation, sync type or job is advertised until the section 5.1 contract and ADR-007 admission exist.
- FIRST_SCHOOL_PORTAL_V1 does not list any transport row, and the planning default school has no boarding, transport or clinic (LB-04); all seven rows ship disabled and denied at the server.
- Today's code is a prototype admin module (`backend/src/transport/`: vehicles, drivers, routes, stops, trips, student assignments, fuel logs, stats) with four portal pages; boarding, alighting, custody and incident operations do not exist.
- Fuel logs and fee-derived "monthly revenue" are money capabilities that BLUEPRINT.md 5.1 requires to be separately accepted; they are outside this feature.
- Driver/attendant capture is a native-app workflow (point-of-care, mobile); the first cohort is portal-only, so the native half is a specified target.

## Edge Cases

- Vehicle capacity reduced below current assignments: existing assignments stay, new ones are refused, and the officer sees an over-capacity warning.
- Learner withdrawn while assigned: assignment ends with the soft-delete cascade (active memberships only); history is retained.
- Scan of a learner not assigned to the trip: refused with a typed reason and no learner detail is revealed to the scanner.
- Two attendants scan the same learner simultaneously: one transition; the second receives the recorded one.
- Recipient presents at a different stop than planned: allowed only with the handover authority recorded; otherwise stays uncertain.
- Network loss during alighting: queued as pending; the physical handover procedure governs; sync never clears an uncertain state.
- Route stop removed while learners are assigned to it: refused by the delete guard until reassigned.
- Incident recorded with no location permission: stored with `location_present=false`.

## Success Criteria

- **SC-001**: Every AC row of the seven requirements has a passing anchor in all four implementation tasks (D2-D5).
- **SC-002**: Under a 200-way concurrent last-seat race the system never exceeds capacity (zero overbooked trips over 1,000 runs).
- **SC-003**: Across randomized replays (duplicate scans, wrong trips, reordered offline captures) zero second custody changes are produced.
- **SC-004**: No transport row or response contains a learner home address, a trail of positions, or a data field outside the declared minimum.
- **SC-005**: No automatic outbound contact is ever made by any transport operation (tripwire test).

---

## Data Ownership & Isolation

Scope is tenant plus leaf school (ADR-006), and for transport additionally the route/trip/vehicle resource and the learner's custody relationship.

| Rule | Requirement |
|------|-------------|
| **Read scope** | Officers: their school's vehicles, routes, trips and assignments. Drivers/attendants: only their assigned trip manifest. Guardians (later profile): only their own learner's assignment and trip state. |
| **Write scope** | Every write predicates `tenant_id`, leaf `organization_id` (vehicles already carry it) and the resource (route/trip) relationship; the actor is server-derived. |
| **Custody relationship** | Boarding/alighting need the current assignment and handover authority; a guardian role label alone grants nothing. |
| **Capabilities** | `transport.vehicle.manage`, `transport.route.publish`, `transport.assignment.create`, `transport.trip.board`, `transport.trip.alight`, `transport.incident.record`, `transport.incident.escalate` and `transport.handover.resolve` are independent; the actor who recorded an uncertain handover or an incident cannot resolve or escalate it alone unless the school policy (OPEN item 6) says so. |
| **Cross-scope** | Foreign tenant/school/trip ids return 404; lists return empty; the scanner never learns whether a learner exists elsewhere. |
| **Implementation** | Existing `transport-tenant-guards.ts`, `transport-operation-scope.helper.ts`, `transport-read-organization-scope.helper.ts` and `transport-assignment-scope.helper.ts` remain the single scope layer; no duplicate predicates in controllers. Prisma bypasses RLS, so these guards are the only app layer and RLS is the independent second layer. |

---

## Key Entities

- **Vehicle**: registration, type, capacity, safety evidence set, status, school.
- **Operator (driver/attendant)**: staff assigned to a vehicle with an effective window.
- **Route version / Stop**: published, immutable projection of stops and times.
- **Trip**: a dated run of a route version by a vehicle and operator, with a manifest.
- **Assignment**: learner to route/trip with effective dates, capacity seat and consent reference.
- **Custody transition**: `boarded`, `alighted`, `uncertain` with actor, time, recipient verification reference, intent id.
- **Handover authority**: the guardian-permission record that allows a named recipient.
- **Transport incident**: report with minimum location and child data and escalation state.

---

## API Requirements

Existing prototype routes under `/transport` (vehicles, drivers, routes, stops, assignments, trips, fuel-logs, stats) stay; additions are proposed and not advertised until admitted (ADR-007). DTOs validated; Swagger decorated; lists <= 100; typed error envelope; mutations carry `id`/`intent_id` and replay safely; throttled.

| Method | Endpoint | Capability | Purpose |
|--------|----------|------------|---------|
| `POST/PATCH` | `/transport/vehicles`, `/vehicles/:id` | `transport.vehicle.manage` | Register/update with safety evidence; reports `records_complete` |
| `POST` | `/transport/routes/:id/publish` | `transport.route.publish` | Publish an immutable route version |
| `GET` | `/transport/routes/:id/versions` | officer | Version history |
| `POST` | `/transport/assignments` | `transport.assignment.create` | Assign learner (serializable; capacity, consent) |
| `POST` | `/transport/trips/:tripId/boardings` | `transport.trip.board` | Record boarding (idempotent per learner and trip) |
| `POST` | `/transport/handover-authorities` | `transport.handover_authority.manage` | Issue one dated authority for a learner and recipient (FR-015) |
| `POST` | `/transport/handover-authorities/:id/revocation` | `transport.handover_authority.manage` | End it; history is kept (FR-015) |
| `GET` | `/transport/handover-authorities?student_id=` | `transport.handover_authority.manage` | One learner's authorities, newest first, at most 100 (FR-015) |
| `GET` | `/transport/handover-authorities/learners?q=` | `transport.handover_authority.manage` | The learners of the covered schools: id, name and admission number only, at most 100 (FR-015.a) |
| `POST` | `/transport/trips/:tripId/alightings` | `transport.trip.alight` | Record release with recipient verification |
| `GET` | `/transport/trips/:tripId/manifest` | operator on that trip | Minimum manifest; never other trips |
| `POST` | `/transport/incidents` | `transport.incident.record` | Record a report; no external effect |
| `POST` | `/transport/incidents/:id/escalations` (proposed) | `transport.incident.escalate` (distinct from record) | Human escalation act to the independent emergency authority: records who escalated, to which authority class, when and why; the server makes no outbound call (FR-009, FR-010); idempotent by `intent_id` |
| `POST` | `/transport/trips/:tripId/handovers/:eventId/resolutions` (proposed) | `transport.handover.resolve` (distinct from alight) | A named human clears an `uncertain` handover with reason and the recipient verification reference; appends a resolution event and never deletes or edits the `uncertain` event (FR-002); replay returns the first resolution |
| `GET` | `/transport/incidents` (proposed) | `transport.incident.record` or `transport.incident.escalate` | Cursor-paginated (`limit` <= 100) report list for the actor's leaf school; minimum fields, no incident text in the list projection |

**Rate limits (provisional values per SECURITY_SPEC 1.2; LB-34 calibration replaces them with measured values and an abuse-test receipt).** Counters live in the shared `PostgresThrottlerStorage` and fail closed; over-limit answers `429` with `Retry-After`. Officer management writes (vehicles, routes, publish, assignments) `@Throttle({ long: { limit: 20, ttl: 60_000 } })` per principal; boarding/alighting writes `@Throttle({ long: { limit: 120, ttl: 60_000 } })` per principal and device (a 60-learner run plus replay after an outage must fit; D5 load case), and offline replay follows the BPB-API-SYNC replay abuse model; manifest reads `@Throttle({ long: { limit: 30, ttl: 60_000 } })`; incident and escalation writes `@Throttle({ long: { limit: 10, ttl: 60_000 } })`. A throttled custody write is shown as "not confirmed - follow the manual procedure", never as recorded.

Error codes below are working labels that MUST be registered in `backend/src/common/errors/error-codes.ts` in its `DOMAIN.CATEGORY.SPECIFIC` form (for example `TRANSPORT.CAPACITY.EXCEEDED`) before an anchor asserts them.

Errors: `TRANSPORT_CAPACITY_EXCEEDED` 409, `TRANSPORT_CONSENT_REQUIRED` 403, `TRANSPORT_WRONG_TRIP` 409, `TRANSPORT_STALE_AUTHORITY` 409, `TRANSPORT_HANDOVER_UNVERIFIED` 403, `TRANSPORT_VEHICLE_RECORDS_INCOMPLETE` 409. Cross-scope: 404.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

**Native (Flutter Material 3) - driver/attendant**: Trip manifest (today), Board (scan/select), Alight with recipient verification, Report incident, Manual procedure panel always one tap away.
**Portal (MUI v7) - transport officer**: Fleet, Drivers, Routes and stops, Assignments, Trips, Dashboard (existing pages `TransportDashboard`, `TransportFleet`, `TransportManagement`, `TransportRouteManagement`).

States: **loading** skeletons; **empty** ("No trips today. Follow the school's manual transport procedure."); **error** with typed next action and preserved input; **offline** banner naming queued captures and pinning the manual procedure, never a custody claim; **denied** neutral message. Completion text is "N of M learners recorded", never "all children aboard". Large targets (48 dp), one-hand reachable primary action, status by icon + text, WCAG 2.2 AA, text scale to 200 percent, RTL-ready.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Existing: `transport_vehicles` (tenant_id, organization_id, capacity, insurance/service dates), `transport_drivers`, `transport_routes`, `route_stops`, `transport_trips` (vehicle, route, driver, trip_date, passengers count), `transport_assignments` (student, route, stop, academic year, active flag), `driver_vehicle_assignments`, `fuel_logs`.

New/changed (migrations only, RLS on, `tenant_id` + leaf `organization_id`):
| Table | Key columns | Rules |
|-------|-------------|-------|
| `transport_vehicle_evidence` | vehicle_id, kind, expires_at, reference | `records_complete` computed, never stored as "safe" |
| `transport_route_versions` | route_id, version, stops snapshot, published_at | Immutable; trips reference a version |
| `transport_trip_assignments` | trip_id, student_id, consent_ref, status | Unique (trip, student); capacity enforced serializably |
| `transport_custody_events` | id (client uuid), trip_id, student_id, kind, recipient_ref, captured_at, synced_at, location_present | Append-only; unique (tenant, id); `uncertain` is a state, never deleted |
| `transport_handover_authorities` | student_id, recipient_ref, effective window | Verified recipient list |
| `transport_incidents` | id, trip_id, kind, minimum location, escalation_state | Report only; no outbound columns |

Migration: expand (add tables), backfill assignments to a default trip only where unambiguous, contract later. Reversible until contract.

---

## Security, Privacy & Offline

**Threats**: release to an unauthorized adult; learner enumeration by scan; location tracking of children; capacity overbooking; stale pickup permission; false assurance from the app; automatic police contact; cross-school manifest reads.

**PII classes**: learner identity (minimal: name and identifier on the manifest only), guardian/recipient reference (sensitive), location (coarse stop label, no trails), incident text (sensitive).

**Audit events**: assignment created/ended, boarding, alighting, uncertain-handover raised/cleared by a human, incident recorded, manifest read (counts), denied attempts (no payload).

**Offline**: native boarding/alighting/incident capture only, as allowlisted typed operations (`transport_boarding.record`, `transport_alighting.record`, `transport_incident.record`) in the Drift outbox with durable intent, explicit `conflict`/`indeterminate`, purge-or-export on logout and bounded preload (the operator's own trip manifest only). Alighting that is uncertain stays visible and blocks automatic completion. Assignment, route and vehicle management are online-only. FIRST_SCHOOL_PORTAL_V1 enables none of it. Device-loss RPO: captures not yet synced are lost; the physical headcount is the record of last resort.

---

## Non-Functional Requirements

| Area | Requirement |
|------|-------------|
| Latency | p95 under 400 ms for board/alight writes and under 600 ms for manifest reads at one school (frozen from measurement on the named low-end phone, OWNER-UX-001). |
| Data budget | Manifest under 30 KB for 60 learners; write payload under 1 KB. |
| Device | Cold start and queue replay on a 2-3 GB Android phone over 3G; capture never blocks on sync. |
| Scale | Per school: up to 20 vehicles, 40 routes, 600 assignments, 40 trips per day. |
| Availability / RPO / RTO | Manual procedure is the availability fallback. The platform targets are RTO 4 h / RPO 24 h (OWNER-OPS-001-TARGETS), but no RPO or RTO figure may be stated to a school or in product copy until that decision's claim rule holds (heartbeat green and a real-artifact restore receipt no older than 35 days); until then transport makes no recovery-objective claim. |
| Localisation | Strings externalised; local names and scripts supported; time in the school time zone with UTC storage. |
| Accessibility | WCAG 2.2 AA; one-hand and glove-friendly targets; screen-reader order follows the manifest. |
| Retention | Custody events and incidents per legal matrix (LB-08); vehicle evidence for the evidence validity period plus audit window. |

---

## Observability & Operations

- **Metrics** (no learner or school labels): `transport_assignment_capacity_conflict_total`, `transport_board_duplicate_total`, `transport_wrong_trip_total`, `transport_uncertain_handover_open`, `transport_outbox_pending_age_seconds`, `transport_outbound_call_total` (must stay 0).
- **Logs/traces**: redacted; no learner names, stops with addresses or incident text.
- **Alerts / SLO**: page on any uncertain handover older than the school-configured threshold (recommended default until the school sets one: 10 minutes, OPEN item 5), on stale-authority refusals above 5 within 15 minutes for one school (recommended default, OPEN item 5), and on any outbound call (threshold 0, not configurable).
- **Authorization denials**: counted by operation class and reason and logged with correlation id only; no learner, guardian, recipient, trip, stop or school identifier and no request payload appears in the log line, metric label or response (CLAUDE.md rule 8); the scanner's refusal response carries the typed reason only.
- **Audit**: transactional with the effect.
- **Runbooks**: "uncertain handover", "wrong-trip scan", "vehicle records incomplete", "outage during a run - manual procedure".
- **Support tooling**: counts and states only; never learner detail.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation / recovery |
|---------|-----------|------------------------|---------------------------|
| Network loss at the stop | client outbox | "Saved on this device, not confirmed"; manual procedure pinned | Replay by id; one transition; sync never clears `uncertain` |
| Lost response on boarding | retry with same id | Success on retry | Idempotent: existing transition returned |
| Duplicate/concurrent scans | unique (tenant, id) and (trip, student) | One transition | Winner returned |
| Last-seat contention | serializable conflict | Domain conflict (409), not HTTP 500 | Retry resolves to state; no overbooking |
| Revoked pickup authority mid-run | live recheck | Alighting refused | Human handover procedure; uncertain state raised |
| Provider/server outage | health | Manual procedure only | Resume capture; no back-filled "all aboard" |
| Partial write (event + trip counter) | transaction | All or nothing | Retry |
| Revoked operator | live authority recheck | Replay denied | Supervisor reconciles the manifest |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating**: all seven rows `NOT_LISTED` in FIRST_SCHOOL_PORTAL_V1; routes, navigation, SDK operations and jobs absent or denied at the server.
- **Migration order**: evidence/route-version/custody tables first (expand), dual-write, backfill unambiguous assignments, switch reads, contract.
- **Import**: none from paper rosters in the first profile; later profiles define bulk onboarding.
- **Flag / kill switch**: per-operation catalogue state plus tenant containment (stops new custody writes while keeping reads); the manual procedure is independent.
- **Rollback**: revert the profile manifest; data retained.

---

## Dependencies, Risks & Open Questions

**Upstream**: Features 36 and 37; guardian identity/consent (LB-08), section 5.1 family contract, ADR-007. **Downstream**: boarding feature (separate), activities/events transport.

| Risk | Mitigation |
|------|-----------|
| App treated as the headcount | Copy rules and tests forbid "all aboard"; physical procedure pinned |
| Location tracking creep | Coarse labels only, no trails; schema test |
| Fee/fuel money coupled to assignment | Separate accepted capability; not in this feature |
| Prototype pages imply availability | Pages absent from the profile; server denies |

**Open questions**
1. Guardian custody and consent model and the recipient verification method (ID check, code, photo). Owner: school/counsel via LB-08; open.
2. Does the first transport profile include guardians (read-only trip status)? Owner: owner via OWNER-UX-001 / LB-04; post-launch.
3. Section 5.1 family contract for transport is not approved; no decision id (suggest OWNER-TRANSPORT-FAMILY-001).
4. Which vehicle safety evidence is mandatory (insurance, inspection)? Owner: school policy via LB-07.
5. OPEN: alert thresholds for open uncertain handovers and stale-authority refusals, and their on-call route. Owner: school (threshold) and operations owner (route) via OWNER-OPS-001 / OPS-ALERTING-001, before any transport row is admitted; recommended default: page after 10 minutes open, and on more than 5 stale-authority refusals in 15 minutes per school.
6. OPEN: who may hold `transport.incident.escalate` and `transport.handover.resolve` (separation from the recording driver). Owner: school policy via LB-07 with LB-08; recommended default: transport officer or duty head only, never the driver who recorded the event.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **O-11-1** (DECIDED). Who owns the first_name/last_name to full_name expand/contract on students, guardians, public_users and transport_drivers (BP-LOCALE-NAMES; README structural item)? **Decided value:** Feature 24 owns the shared name-migration helper and the full_name contract (single field, UTF-8, NFC, no assumption of two parts); each record owner adds its model under its own write paths (students: 22, guardians: 21, public_users: 21, transport_drivers: 38), as expand (add full_name, dual-write), backfill, dual-read, then contract (drop NOT NULL VarChar(100) on first_name/last_name) in a later release with zero readers. Until a model lands, BP-LOCALE-NAMES-AC-001 cannot be claimed for it and the single-part-name fixture stays red.
- **STRUCT-PROPOSED-IDS** (DECIDED). Proposed decision ids not in the owner queue: OWNER-TVET-001, OWNER-TRANSCRIPT-001 (README), plus OWNER-SAAS-LIFECYCLE-001 (feature 93), OWNER-TRANSPORT-FAMILY-001 (feature 38), OWNER-SECURITY-FAMILY-001 (feature 33) and OWNER-NATIVE-SECURITY-001 (features 26, 34, 42). **Decided value:** Add all six to OWNER_DECISION_QUEUE.md as DEFERRED, each with its trigger: OWNER-TVET-001 and OWNER-TRANSCRIPT-001 when a tertiary or TVET profile is proposed (LB-04 reversal); OWNER-SAAS-LIFECYCLE-001 before any profile enables BP-SAAS-RENEW-001 or BP-SAAS-PAST-DUE-001 and before the 2027-04-30 agreement end; OWNER-TRANSPORT-FAMILY-001 before any transport row is proposed; OWNER-SECURITY-FAMILY-001 (security-operations section 5.1 responsible-owner family contract) before any security-operations row is proposed; OWNER-NATIVE-SECURITY-001 (native secure storage, key custody, compromise recovery) when a native profile is proposed (mandate D3.6). Their recommended defaults are the ones recorded in this decision set (O-90-1, O-91-1, O-92-1, O-93-1, O-38-3, O-33-4, OWNER-IDENTITY-001-NATIVE-CUSTODY). Specs stop labelling them 'proposed, not raised'.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-MATRIX-QUESTIONS** (DECIDED-PENDING-EVIDENCE). Jurisdiction-specific legal questions raised across specs: lawful basis and minors' data (04, 06, 07, 21, 50), consent/assent for health data and statutory emergency notification (07), confidentiality exceptions and mandatory reporting (10, 60), cross-border processing (11), employment notice/consultation/appeal and lawful applicant fields (16, 17, 29, 32), communication and marketing-mail consent (09, 47, 62), guardian custody and recipient verification (38), mentee age and guardian rules, guest minors, media consent for minors (45, 46, 48), recording lawful basis (72), device-loss exposure wording (69), irreversible-disclosure wording (74), webhook payload data classes (76), IP/user-agent pseudonymisation (78), valuation/tax treatment (18, 19, 44), conduct jurisdiction rules (60). **Decided value:** Default binding until counsel's matrix answers each: the dependent operation stays disabled and absent; no field beyond the minimum list of LB-06-F01 is collected; BrightPath never reports to an authority automatically (07); no minor is discoverable, mentored, photographed into published media or admitted as an event guest; no consent is inferred from legacy flags (is_contactable, can_pickup); no marketing mail; no recording; no payload beyond the minimised event schema leaves BrightPath; IP and user-agent are pseudonymised at write; BrightPath computes no tax. Each answer enters as a versioned matrix row that the policy-version gate reads. Evidence that changes it: the corresponding matrix row.
- **LB-07-VALUES** (DECIDED-PENDING-EVIDENCE). School policy values needed by many specs (README: LB-07 in 8 specs; plus every spec item owned by 'school via LB-07'): assessment moderation/appeal (01), eligibility/recognition (03), admission policy and states (04), safeguarding/placement/handover and clinical protocols (06, 07), emergency authority (09), fee schedule, cash custody, allocation, discounts, due policy (18, 19), promotion/repeat/graduation (22), curriculum, calendar and levels (24), library fines (23), attendance registers/statuses/correction window (31), vehicle safety evidence (38), event holds/waitlists (46), quiet hours (47), alumni fund catalogue (48), asset approval thresholds and accounting fields (58, 59), independent safety reviewer (60), cue reviewer and window (63), review rules (64), late/missing work and text ceiling (65), content categories (66), topic publishers and appeal windows (67, 68), quiz policy and categories (70, 71), timetable values (89). **Decided value:** LB-07 Option A governs: the school's own written policies are encoded as versioned configuration the school signs off; BrightPath invents no policy value. Product-safety defaults that bind until a signed version exists: every dependent operation is disabled (absent); no default-present attendance, no mark-all; no self-approval of grades, no preparer-approver overlap in finance; corrections append with a reason; allocation is an explicit preparer act; no fine, penalty, waitlist, hold, appeal window or category exists until the school supplies it (create is refused, not defaulted); quiz post-deadline saves are not authorised; late/missing treatment is the explicit value 'none'. Dates: assessment policy 2026-11-06 (else the eight grade rows leave the profile), attendance and finance 2026-11-13. Evidence that changes it: the school's signed policy version for that domain.
- **OPS-ALERTING-THRESHOLDS** (DECIDED-PENDING-EVIDENCE). Alert thresholds and on-call routes introduced by specs (README item 'alert thresholds under OPS-ALERTING-001'): 03, 05, 09, 16, 23, 28, 29, 33, 36, 38, 55, 56, 63, 64, 66, 68, 73, 78, 82, 83, 86, 91, 93, 95, 96. **Decided value:** Adopt each spec's stated recommended default as the provisional threshold, routed through the OPS-ALERTING-001 stack (Checkly plus Pushover default, Better Stack fallback) to the solo on-call owner. Invariant breaches page at a threshold of one and are never tuned away: publication without consent read or public projection without PUBLISHED record (03), double open loan for one copy (23), any job_effect_duplicate_total increment (95), any admission without a capability owner or impersonation row without expires_at (82), any committed audit-write failure (03). Age/ratio alerts start at the spec defaults (for example 09: 1 h/24 h indeterminate, 10 min outbox, 2 school days untriaged; 56: provider-effect indeterminate ticket 15 min, page 4 h, payment-class 1 h; 95: pending > 10 min, 3 lease losses in 1 h, lag > 2x interval; 96: accept failures > 5 per invitation per hour or 3x trailing rate; 82: cross-scope denials > 5x trailing 7-day hourly mean, minimum 20/h; 28: > 20 denials per class in 15 min or 3x median after a generation change; 38: open uncertain handover 10 min; 63: stale cue 5 school days; 91: conflicted component 10 school days as a rule value). Evidence that changes it: alert volume and false-positive rate over staging and the 28-day observation window (only age/ratio thresholds may move; invariant pages stay at one).
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-03-1** (DECIDED). Does a later profile give guardians a view of participation, boarding leave or transport status (03, 06, 38 Q2)? **Decided value:** Not in release 1 and not before a guardian-actor profile (LB-04 revision) with feature 21 relationships and counsel's matrix; default staff-only.
- **O-33-4** (DECIDED). Section 5.1 family contracts for security operations (33) and transport (38) not yet approved. **Decided value:** They remain drafts; approval is deferred to the profile that first enables the family, under OWNER-SECURITY-FAMILY-001 (security operations) and OWNER-TRANSPORT-FAMILY-001 (transport), both queued as DEFERRED (STRUCT-PROPOSED-IDS). Neither family is in release 1.
- **O-38-6** (DECIDED-PENDING-EVIDENCE). Who may hold transport.incident.escalate and transport.handover.resolve? **Decided value:** A transport officer or duty head only, never the driver who recorded the event. Evidence that changes it: the school's signed transport policy (LB-07) with counsel (LB-08).
- **O-38-3** (DECIDED). Transport family contract decision id. **Decided value:** Raise OWNER-TRANSPORT-FAMILY-001 as a DEFERRED queue item (see STRUCT-PROPOSED-IDS).
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

**Canonical gates every task of this feature must pass (identical for all features):**
- Backend: `docker info` first (a dead daemon gives a false green), then `node scripts/canonical-backend-verification.mjs run`, and immediately before reporting `... check`; coverage floor 99/99/99/81 (lines/statements/functions/branches).
- Local CI mirror: `bash scripts/ci-local-gates.sh` (tsc is a gate because ts-jest is transpile-only; semgrep ratchet gate 8 may never exceed `.semgrep-baseline`; god-file caps; `openapi-freshness`; gate [41] requires every gate to be cited by a spec clause).
- Portal: `pnpm --filter @brightpath/portal test` (Vitest) and Playwright for browser journeys; Flutter: `FLUTTER_SUPPRESS_ANALYTICS=true flutter test` in `apps/flutter` plus `integration_test` device cases on the named low-end Android phone.
- Mutation proof (INV-VERIFY): for each enforcement boundary revert it, watch the focused anchor fail, restore it, watch it pass; the proof is recorded through the registered check, with full logs kept.
- Every anchor in the Test Coverage Map is written RED first; no anchor is renamed; a test that always passes (assertion-free) fails the assertion-free ratchet.

**Feature-specific pyramid**
- Unit: capacity check, custody state machine (`assigned -> boarded -> alighted | uncertain`), recipient-verification evaluator, evidence completeness, route version publisher.
- Integration (real PostgreSQL): serializable last-seat race (P2034 retry), unique keys, RLS with two tenants and two sibling schools.
- Contract: OpenAPI + TS/Dart projections for the new DTOs; error codes registered.
- End-to-end (Playwright, portal): officer fleet/route/assignment flows; denied views reveal nothing.
- Device (Flutter `integration_test`, native, when enabled): offline board/alight, duplicate/wrong-trip scans, outage manual procedure, logout purge.
- Security: IDOR on every `:id`, learner enumeration by scan, guardian without consent, stale authority, outbound tripwire.
- Load: 60-learner manifest on 3G; 200-way last-seat race.
- Mutation targets: capacity check, authority recheck, uncertain-state clearing rule, minimum-projection filter.

---

## DevSecOps & Supply Chain

**Baseline for every feature:** backend Prisma runs as `service_role` and bypasses RLS, so every tenant/school/resource-scoped query carries explicit predicates (RLS is the independent second layer). Semgrep rules live in `.claude/semgrep/brightpath-invariants.yml`; new invariant checks are added there, not as one-off scripts. No secret appears in code, fixtures, logs or receipts; keys rotate through the secret store. A new dependency needs a licence check (`scripts/check-production-licenses.mjs`), a frozen lockfile, an SBOM entry (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`) and a CVE policy decision. No Edge Function is deployed in the first profile (J-C16). Service roles are least privilege.

**STRIDE:** Spoofing - operator from session; Tampering - append-only custody events; Repudiation - audited transitions with device and sync times; Information disclosure - minimum projections, 404 on foreign scope, no trails; Denial of service - bounded manifests, throttler; Elevation - independent capabilities, guardian label grants nothing.
**ASVS/API Top 10:** API1 (BOLA) per trip/learner; API3 (excessive data exposure) minimum fields; API5 function-level authz; API6 sensitive business flow (custody release).
**SAST/semgrep:** existing unscoped-Prisma rule must hold; add a rule forbidding outbound HTTP in `transport/`.
**Dependencies:** no mapping/GPS SDK in this feature (location is a coarse label).

---

## Code Quality & Consistency

**Baseline for every feature:** controller -> service -> helper layering; class-validator DTOs on every endpoint; typed error envelope with registered error codes; god-file caps (backend `*.service.ts` <= 200 lines, `*.controller.ts` <= 150, portal src <= 300, Flutter lib <= 200; specs exempt) met by extracting `-helper.ts`/`-guard.ts` files; generated files (`apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml`, OpenAPI clients) are never hand-edited; all schema changes through `supabase/migrations/YYYYMMDDHHMMSS_description.sql` with RLS enabled.

**Reuse (name them):** `transport-tenant-guards.ts`, `transport-operation-scope.helper.ts`, `transport-assignment-idempotency.helper.ts` (serializable retry), `transport-assignment-scope.helper.ts`, `route-stop-order.helper.ts`, `transport-delete-guard.helper.ts`, `common/organization-scope.helper.ts`, `AuditService`. Services stay under 200 lines by extracting helpers (the module already follows this pattern). Naming: `transport-<noun>.service.ts`. Consistent with Feature 33 custody vocabulary and the boarding family.

---

## UX Content, Design System & Accessibility

- **Design system:** MUI v7 for the officer pages; Material 3 for native; status = icon + text, theme tokens with contrast checks.
- **Navigation:** native bottom nav "Manifest / Board / Alight / Incident"; portal "Transport" section, absent unless the capability is held.
- **Microcopy:** "Saved on this device. We will confirm when you are online." / "Check the children on board yourself. This app does not replace your headcount." / "We could not confirm this handover. Follow your school's procedure now." Never "All children aboard".
- **Localisation/RTL:** strings externalised, mirrored layouts, local-script names handled (single-part names valid).
- **Low-bandwidth:** manifest cached for the trip, writes tiny, no images, no map tiles.
- **WCAG 2.2 AA:** keyboard and TalkBack paths for scan/select, contrast 4.5:1, targets 48 dp, focus return after dialogs; axe in Playwright, TalkBack on the named phone.

---

## Compliance & Data Governance

- **Data classes:** learner identity (minimal), guardian/recipient reference (sensitive), coarse location, incident text (sensitive).
- **Minimisation:** manifest carries only name/identifier and stop; no addresses or photos; no position trails.
- **Lawful basis/consent:** school as controller; guardian consent for transport per LB-08 (open); consent reference stored on the assignment.
- **Retention/deletion:** custody events and incidents per legal matrix and holds; deletion by server-enforced expiry with tombstones.
- **Subject access/export:** manual through the school in the first releases (BP-RIGHTS-* manual); records are retrievable.
- **Cross-border:** hosting per LB-28; no external location provider.
- **Audit trail:** as in Security; manifest reads audited as counts.

---

## Documentation & Support

**Baseline for every feature:** Swagger decorators on every endpoint and `backend/openapi.json` regenerated with `npm run swagger:export` (CI gate `openapi-freshness`); the living reference documents named under "Reference updates" are changed in the same pull request; the owner-facing runbook entries listed in Observability & Operations exist before the feature is marked done.

Swagger for new routes; officer guide (vehicle evidence, route publishing, assignments); driver quick card (boarding, alighting, what "uncertain" means, manual procedure); incident handling runbook; release note "transport is not enabled in this release"; support route via the solo operator (OWNER-OPS-001).

---

## Blueprint Reconciliation

BLUEPRINT.md spans: section 5 table row `BP-DEPT-TRANSPORT-001` (line 1423), section 5.2 "Transport" (lines 1468-1470), shared contract 5.1 (lines 1427-1450) and evidence 5.3 (lines 1478-1493). One candidate, BP-CAND-0166 (`ACCEPTED`), binds all seven requirements to `PRODUCT-D3-BPA-TRANSPORT`.

| # | BLUEPRINT.md says | PRODUCT_SPEC / decision / profile / code says | Resolution |
|---|-------------------|----------------------------------------------|------------|
| 1 | Family is discovery input only | PRODUCT_SPEC accepts seven rows as future specification | **Resolved**: spec acceptance only; activation blocked by 5.1/5.3 and ADR-007 |
| 2 | Transport data is purpose-bound child-safety data; the app is never the sole custody control | Code stores `transport_trips.passengers` as a count and assigns learners per academic year, with no custody transitions | **Resolved by requirement**: custody events and manual-procedure rules added |
| 3 | Money (fees, fuel) is a separate accepted capability | Code derives "monthly revenue" from assignments x route fee and has fuel logs | **Resolved**: out of scope here; money stays with the finance features; existing endpoints remain disabled in the profile |
| 4 | Guardian/custody authority is a gate | No guardian model in the first profile (LB-04 staff-only) | **OPEN**: LB-08 consent/custody; post-launch |
| 5 | Offline evidence is part of the contract | Profile is online-only (LB-18); portal pages only | **Resolved**: native offline is a specified target, not a launch promise |
| 6 | Degraded-operation policy named as a gate | No school policy exists | **OPEN**: LB-07 school policy values and 5.1 family contract (no decision id; suggest OWNER-TRANSPORT-FAMILY-001) |
| 7 | CLAUDE.md surface table lists quick approvals, nurse and guard rounds for native but not transport | Board/alight is driver point-of-care work | **Resolved**: treated as native with the same rule "when separately specified/enabled" |
| 8 | Planning default school: no boarding, transport or clinic (LB-04) | Seven rows exist in the full-scope graph | **Resolved**: rows stay in the full-scope graph with honest unmet-evidence tasks while disabled for launch |

---

## Acceptance Criteria (Gherkin)

### US-38.1 — Register vehicles and operators under the safety contract

#### Scenario: BP-TRANSPORT-VEHICLE-AC-001 — stale capacity or missing safety evidence blocks new assignments; no fitness claim
*Requirement BP-TRANSPORT-VEHICLE-001; PRODUCT_SPEC criterion BP-TRANSPORT-VEHICLE-AC-001.*  
*   **Given** a vehicle with stale capacity or missing required safety evidence
*   **When** a new learner assignment is attempted and the vehicle status is displayed
*   **Then** the assignment is refused
*   **And** the status reads "records incomplete", never a claim that the vehicle is safe or fit

---

### US-38.2 — Publish routes with the minimum location projection

#### Scenario: BP-TRANSPORT-ROUTE-AC-001 — draft reveals no learner locations; versions preserve assigned-trip history
*Requirement BP-TRANSPORT-ROUTE-001; PRODUCT_SPEC criterion BP-TRANSPORT-ROUTE-AC-001.*  
*   **Given** a route draft and a published route with assigned trips
*   **When** the draft is viewed and the published route is revised
*   **And** a viewer requests the published projection
*   **Then** the draft reveals no learner location and enrolls no rider
*   **And** earlier trips keep their assigned version
*   **And** only the minimum current-authority projection is published

---

### US-38.3 — Assign one eligible learner to a route and trip

#### Scenario: BP-TRANSPORT-ASSIGN-AC-001 — competing assignments respect capacity; guardian needs custody and consent
*Requirement BP-TRANSPORT-ASSIGN-001; PRODUCT_SPEC criterion BP-TRANSPORT-ASSIGN-AC-001.*  
*   **Given** a vehicle with one free seat
*   **And** a guardian without the required custody or consent
*   **When** two assignments race for the last seat
*   **And** the guardian attempts to create an assignment
*   **Then** exactly one assignment succeeds and the other receives a domain conflict, never an overfull trip
*   **And** the guardian attempt is refused
*   **And** no response exposes another learner

---

### US-38.4 — Record boarding against the current trip and handover evidence

#### Scenario: BP-TRANSPORT-BOARD-AC-001 — assignment is not boarding; duplicate, wrong-trip and stale authority reconcile
*Requirement BP-TRANSPORT-BOARD-001; PRODUCT_SPEC criterion BP-TRANSPORT-BOARD-AC-001.*  
*   **Given** a learner assigned to trip A with current pickup authority
*   **And** a stale pickup authority for another learner
*   **When** a scan arrives for trip B, then twice for trip A, and one with the stale authority
*   **And** the app capture is missing for another learner
*   **Then** the wrong-trip and stale-authority scans are refused or flagged
*   **And** the duplicate is recorded once
*   **And** a missing capture is not treated as physical headcount and the headcount prompt remains

---

### US-38.5 — Record alighting with recipient verification

#### Scenario: BP-TRANSPORT-ALIGHT-AC-001 — boarded flag or phone number cannot authorize release; replay idempotent; uncertainty visible
*Requirement BP-TRANSPORT-ALIGHT-001; PRODUCT_SPEC criterion BP-TRANSPORT-ALIGHT-AC-001.*  
*   **Given** a learner recorded as boarded on the current trip
*   **And** one recipient identified only by a stored phone number and another recipient verified against the current handover authority
*   **When** release to the phone-number recipient is attempted
*   **And** the verified release is recorded and then replayed after a lost response
*   **And** a further handover whose result cannot be confirmed is recorded
*   **Then** the release to the phone-number recipient is refused because neither the boarded flag nor a stored phone number can authorize it
*   **And** the replay returns the single prior transition and creates no second one
*   **And** the unconfirmed handover stays visible as uncertain for immediate human safety recovery and neither a retry nor a sync clears it

---

### US-38.6 — Keep custody transitions authorized and manual procedures available

#### Scenario: BP-TRANSPORT-CHILD-CUSTODY-AC-001 — custody changes only against current assignment and authority; outage shows manual procedure
*Requirement BP-TRANSPORT-CHILD-CUSTODY-001; PRODUCT_SPEC criterion BP-TRANSPORT-CHILD-CUSTODY-AC-001.*  
*   **Given** a current assignment and handover authority
*   **And** a stale pickup permission
*   **When** board and alight are recorded, a duplicate scan arrives, and an outage begins
*   **And** the stale permission is used
*   **Then** only the current authority can create a custody change and a duplicate creates no second change
*   **And** the stale permission is refused
*   **And** during the outage the approved manual procedure is shown

---

#### Scenario: FR-015.a and FR-015.b — the grant holder manages a learner's handover authorities from the portal (PROVISIONAL)
*   **Given** a staff member holding `transport.handover_authority.manage` at one school with a proven second factor
*   **When** they open the Handover Authorities page from the menu, choose a learner from the list, issue an authority and revoke it with a reason
*   **Then** the list offers only learners of the covered schools, with id, name and admission number and nothing else
*   **And** the authority is listed as issued and then as revoked
*   **And** without the grant, at another school, or in a support session the server refuses the list and the menu offers no entry

---

### US-38.7 — Record and escalate a transport incident without prejudging it

#### Scenario: BP-TRANSPORT-INCIDENT-AC-001 — report is not a finding; no automatic police contact; outage keeps physical process
*Requirement BP-TRANSPORT-INCIDENT-001; PRODUCT_SPEC criterion BP-TRANSPORT-INCIDENT-AC-001.*  
*   **Given** a driver reporting a transport incident
*   **When** the incident is recorded normally and then recorded during an outage
*   **Then** it is stored as a report with minimum location and child data, not as a finding or confirmed safety status
*   **And** no police or external contact is made automatically
*   **And** during the outage the approved physical emergency process is shown and the report is held locally as pending

---

## Test Coverage Map

Rows follow `features/anchors/BPA-TRANSPORT.json` exactly: one row per `ac_map` entry of each graph task. "existing" marks a case already present in the live repository whose full name is quoted verbatim and covers the criterion's core (extend it where the criterion adds sub-cases); "new" marks a case the owning task must add RED-first under the quoted full name (describe + test title).

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| US-38.5 BP-TRANSPORT-ALIGHT-AC-001 — boarded flag or phone number cannot authorize release; replay idempotent; uncertainty visible (spec) | D1 | BP-TRANSPORT-ALIGHT-001 | BP-TRANSPORT-ALIGHT-AC-001 | `SPEC-CASE requirement-trace` |
| US-38.3 BP-TRANSPORT-ASSIGN-AC-001 — competing assignments respect capacity; guardian needs custody and consent (spec) | D1 | BP-TRANSPORT-ASSIGN-001 | BP-TRANSPORT-ASSIGN-AC-001 | `SPEC-CASE requirement-trace` |
| US-38.4 BP-TRANSPORT-BOARD-AC-001 — assignment is not boarding; duplicate, wrong-trip and stale authority reconcile (spec) | D1 | BP-TRANSPORT-BOARD-001 | BP-TRANSPORT-BOARD-AC-001 | `SPEC-CASE requirement-trace` |
| US-38.6 BP-TRANSPORT-CHILD-CUSTODY-AC-001 — custody changes only against current assignment and authority; outage shows manual procedure (spec) | D1 | BP-TRANSPORT-CHILD-CUSTODY-001 | BP-TRANSPORT-CHILD-CUSTODY-AC-001 | `SPEC-CASE requirement-trace` |
| US-38.7 BP-TRANSPORT-INCIDENT-AC-001 — report is not a finding; no automatic police contact; outage keeps physical process (spec) | D1 | BP-TRANSPORT-INCIDENT-001 | BP-TRANSPORT-INCIDENT-AC-001 | `SPEC-CASE requirement-trace` |
| US-38.2 BP-TRANSPORT-ROUTE-AC-001 — draft reveals no learner locations; versions preserve assigned-trip history (spec) | D1 | BP-TRANSPORT-ROUTE-001 | BP-TRANSPORT-ROUTE-AC-001 | `SPEC-CASE requirement-trace` |
| US-38.1 BP-TRANSPORT-VEHICLE-AC-001 — stale capacity or missing safety evidence blocks new assignments; no fitness claim (spec) | D1 | BP-TRANSPORT-VEHICLE-001 | BP-TRANSPORT-VEHICLE-AC-001 | `SPEC-CASE requirement-trace` |
| US-38.5 BP-TRANSPORT-ALIGHT-AC-001 — boarded flag or phone number cannot authorize release; replay idempotent; uncertainty visible (new) | D2 | BP-TRANSPORT-ALIGHT-001 | BP-TRANSPORT-ALIGHT-AC-001 | `JEST-CASE backend/src/common/graph-transport-policy-helper.spec.ts::BPA-TRANSPORT D2 BP-TRANSPORT-ALIGHT-AC-001: boarded flag or phone number cannot authorize release; replay idempotent; uncertainty visible` |
| US-38.3 BP-TRANSPORT-ASSIGN-AC-001 — competing assignments respect capacity; guardian needs custody and consent (new) | D2 | BP-TRANSPORT-ASSIGN-001 | BP-TRANSPORT-ASSIGN-AC-001 | `JEST-CASE backend/src/common/graph-transport-policy-helper.spec.ts::BPA-TRANSPORT D2 BP-TRANSPORT-ASSIGN-AC-001: competing assignments respect capacity; guardian needs custody and consent` |
| US-38.4 BP-TRANSPORT-BOARD-AC-001 — assignment is not boarding; duplicate, wrong-trip and stale authority reconcile (new) | D2 | BP-TRANSPORT-BOARD-001 | BP-TRANSPORT-BOARD-AC-001 | `JEST-CASE backend/src/common/graph-transport-policy-helper.spec.ts::BPA-TRANSPORT D2 BP-TRANSPORT-BOARD-AC-001: assignment is not boarding; duplicate, wrong-trip and stale authority reconcile` |
| US-38.6 BP-TRANSPORT-CHILD-CUSTODY-AC-001 — custody changes only against current assignment and authority; outage shows manual procedure (new) | D2 | BP-TRANSPORT-CHILD-CUSTODY-001 | BP-TRANSPORT-CHILD-CUSTODY-AC-001 | `JEST-CASE backend/src/common/graph-transport-policy-helper.spec.ts::BPA-TRANSPORT D2 BP-TRANSPORT-CHILD-CUSTODY-AC-001: custody changes only against current assignment and authority; outage shows manual procedure` |
| US-38.7 BP-TRANSPORT-INCIDENT-AC-001 — report is not a finding; no automatic police contact; outage keeps physical process (new) | D2 | BP-TRANSPORT-INCIDENT-001 | BP-TRANSPORT-INCIDENT-AC-001 | `JEST-CASE backend/src/common/graph-transport-policy-helper.spec.ts::BPA-TRANSPORT D2 BP-TRANSPORT-INCIDENT-AC-001: report is not a finding; no automatic police contact; outage keeps physical process` |
| US-38.2 BP-TRANSPORT-ROUTE-AC-001 — draft reveals no learner locations; versions preserve assigned-trip history (new) | D2 | BP-TRANSPORT-ROUTE-001 | BP-TRANSPORT-ROUTE-AC-001 | `JEST-CASE backend/src/common/graph-transport-policy-helper.spec.ts::BPA-TRANSPORT D2 BP-TRANSPORT-ROUTE-AC-001: draft reveals no learner locations; versions preserve assigned-trip history` |
| US-38.1 BP-TRANSPORT-VEHICLE-AC-001 — stale capacity or missing safety evidence blocks new assignments; no fitness claim (new) | D2 | BP-TRANSPORT-VEHICLE-001 | BP-TRANSPORT-VEHICLE-AC-001 | `JEST-CASE backend/src/common/graph-transport-policy-helper.spec.ts::BPA-TRANSPORT D2 BP-TRANSPORT-VEHICLE-AC-001: stale capacity or missing safety evidence blocks new assignments; no fitness claim` |
| US-38.5 BP-TRANSPORT-ALIGHT-AC-001 — boarded flag or phone number cannot authorize release; replay idempotent; uncertainty visible (new) | D3 | BP-TRANSPORT-ALIGHT-001 | BP-TRANSPORT-ALIGHT-AC-001 | `JEST-CASE backend/src/transport/transport-trips.service.spec.ts::BPA-TRANSPORT D3 BP-TRANSPORT-ALIGHT-AC-001: boarded flag or phone number cannot authorize release; replay idempotent; uncertainty visible` |
| US-38.3 BP-TRANSPORT-ASSIGN-AC-001 — competing assignments respect capacity; guardian needs custody and consent (new) | D3 | BP-TRANSPORT-ASSIGN-001 | BP-TRANSPORT-ASSIGN-AC-001 | `JEST-CASE backend/src/transport/transport-assignments.service.spec.ts::BPA-TRANSPORT D3 BP-TRANSPORT-ASSIGN-AC-001: competing assignments respect capacity; guardian needs custody and consent` |
| US-38.4 BP-TRANSPORT-BOARD-AC-001 — assignment is not boarding; duplicate, wrong-trip and stale authority reconcile (new) | D3 | BP-TRANSPORT-BOARD-001 | BP-TRANSPORT-BOARD-AC-001 | `JEST-CASE backend/src/transport/transport-trips.service.spec.ts::BPA-TRANSPORT D3 BP-TRANSPORT-BOARD-AC-001: assignment is not boarding; duplicate, wrong-trip and stale authority reconcile` |
| US-38.6 BP-TRANSPORT-CHILD-CUSTODY-AC-001 — custody changes only against current assignment and authority; outage shows manual procedure (new) | D3 | BP-TRANSPORT-CHILD-CUSTODY-001 | BP-TRANSPORT-CHILD-CUSTODY-AC-001 | `JEST-CASE backend/src/transport/transport-assignments.service.spec.ts::BPA-TRANSPORT D3 BP-TRANSPORT-CHILD-CUSTODY-AC-001: custody changes only against current assignment and authority; outage shows manual procedure` |
| US-38.7 BP-TRANSPORT-INCIDENT-AC-001 — report is not a finding; no automatic police contact; outage keeps physical process (new) | D3 | BP-TRANSPORT-INCIDENT-001 | BP-TRANSPORT-INCIDENT-AC-001 | `JEST-CASE backend/src/transport/transport-incidents.service.spec.ts::BPA-TRANSPORT D3 BP-TRANSPORT-INCIDENT-AC-001: report is not a finding; no automatic police contact; outage keeps physical process` |
| US-38.2 BP-TRANSPORT-ROUTE-AC-001 — draft reveals no learner locations; versions preserve assigned-trip history (new) | D3 | BP-TRANSPORT-ROUTE-001 | BP-TRANSPORT-ROUTE-AC-001 | `JEST-CASE backend/src/transport/transport-routes.service.spec.ts::BPA-TRANSPORT D3 BP-TRANSPORT-ROUTE-AC-001: draft reveals no learner locations; versions preserve assigned-trip history` |
| US-38.1 BP-TRANSPORT-VEHICLE-AC-001 — stale capacity or missing safety evidence blocks new assignments; no fitness claim (new) | D3 | BP-TRANSPORT-VEHICLE-001 | BP-TRANSPORT-VEHICLE-AC-001 | `JEST-CASE backend/src/transport/transport-fleet.service.spec.ts::BPA-TRANSPORT D3 BP-TRANSPORT-VEHICLE-AC-001: stale capacity or missing safety evidence blocks new assignments; no fitness claim` |
| US-38.5 BP-TRANSPORT-ALIGHT-AC-001 — boarded flag or phone number cannot authorize release; replay idempotent; uncertainty visible (new) | D4 | BP-TRANSPORT-ALIGHT-001 | BP-TRANSPORT-ALIGHT-AC-001 | `DART-CASE apps/flutter/test/features/transport/transport_custody_journey_test.dart::BPA-TRANSPORT D4 BP-TRANSPORT-ALIGHT-AC-001: boarded flag or phone number cannot authorize release; replay idempotent; uncertainty visible` |
| US-38.3 BP-TRANSPORT-ASSIGN-AC-001 — competing assignments respect capacity; guardian needs custody and consent (new) | D4 | BP-TRANSPORT-ASSIGN-001 | BP-TRANSPORT-ASSIGN-AC-001 | `VITEST-CASE apps/portal/src/pages/transport/TransportManagement.test.tsx::BPA-TRANSPORT D4 BP-TRANSPORT-ASSIGN-AC-001: competing assignments respect capacity; guardian needs custody and consent` |
| US-38.4 BP-TRANSPORT-BOARD-AC-001 — assignment is not boarding; duplicate, wrong-trip and stale authority reconcile (new) | D4 | BP-TRANSPORT-BOARD-001 | BP-TRANSPORT-BOARD-AC-001 | `DART-CASE apps/flutter/test/features/transport/transport_custody_journey_test.dart::BPA-TRANSPORT D4 BP-TRANSPORT-BOARD-AC-001: assignment is not boarding; duplicate, wrong-trip and stale authority reconcile` |
| US-38.6 BP-TRANSPORT-CHILD-CUSTODY-AC-001 — custody changes only against current assignment and authority; outage shows manual procedure (new) | D4 | BP-TRANSPORT-CHILD-CUSTODY-001 | BP-TRANSPORT-CHILD-CUSTODY-AC-001 | `DART-CASE apps/flutter/test/features/transport/transport_custody_journey_test.dart::BPA-TRANSPORT D4 BP-TRANSPORT-CHILD-CUSTODY-AC-001: custody changes only against current assignment and authority; outage shows manual procedure` |
| US-38.7 BP-TRANSPORT-INCIDENT-AC-001 — report is not a finding; no automatic police contact; outage keeps physical process (new) | D4 | BP-TRANSPORT-INCIDENT-001 | BP-TRANSPORT-INCIDENT-AC-001 | `DART-CASE apps/flutter/test/features/transport/transport_incident_journey_test.dart::BPA-TRANSPORT D4 BP-TRANSPORT-INCIDENT-AC-001: report is not a finding; no automatic police contact; outage keeps physical process` |
| US-38.2 BP-TRANSPORT-ROUTE-AC-001 — draft reveals no learner locations; versions preserve assigned-trip history (new) | D4 | BP-TRANSPORT-ROUTE-001 | BP-TRANSPORT-ROUTE-AC-001 | `VITEST-CASE apps/portal/src/pages/transport/TransportRouteManagement.test.tsx::BPA-TRANSPORT D4 BP-TRANSPORT-ROUTE-AC-001: draft reveals no learner locations; versions preserve assigned-trip history` |
| US-38.1 BP-TRANSPORT-VEHICLE-AC-001 — stale capacity or missing safety evidence blocks new assignments; no fitness claim (new) | D4 | BP-TRANSPORT-VEHICLE-001 | BP-TRANSPORT-VEHICLE-AC-001 | `VITEST-CASE apps/portal/src/pages/transport/TransportFleet.test.tsx::BPA-TRANSPORT D4 BP-TRANSPORT-VEHICLE-AC-001: stale capacity or missing safety evidence blocks new assignments; no fitness claim` |
| US-38.5 BP-TRANSPORT-ALIGHT-AC-001 — boarded flag or phone number cannot authorize release; replay idempotent; uncertainty visible (new) | D5 | BP-TRANSPORT-ALIGHT-001 | BP-TRANSPORT-ALIGHT-AC-001 | `JEST-CASE backend/src/common/graph-transport-acceptance.spec.ts::BPA-TRANSPORT D5 BP-TRANSPORT-ALIGHT-AC-001: boarded flag or phone number cannot authorize release; replay idempotent; uncertainty visible` |
| US-38.3 BP-TRANSPORT-ASSIGN-AC-001 — competing assignments respect capacity; guardian needs custody and consent (new) | D5 | BP-TRANSPORT-ASSIGN-001 | BP-TRANSPORT-ASSIGN-AC-001 | `JEST-CASE backend/src/common/graph-transport-acceptance.spec.ts::BPA-TRANSPORT D5 BP-TRANSPORT-ASSIGN-AC-001: competing assignments respect capacity; guardian needs custody and consent` |
| US-38.4 BP-TRANSPORT-BOARD-AC-001 — assignment is not boarding; duplicate, wrong-trip and stale authority reconcile (new) | D5 | BP-TRANSPORT-BOARD-001 | BP-TRANSPORT-BOARD-AC-001 | `JEST-CASE backend/src/common/graph-transport-acceptance.spec.ts::BPA-TRANSPORT D5 BP-TRANSPORT-BOARD-AC-001: assignment is not boarding; duplicate, wrong-trip and stale authority reconcile` |
| US-38.6 BP-TRANSPORT-CHILD-CUSTODY-AC-001 — custody changes only against current assignment and authority; outage shows manual procedure (new) | D5 | BP-TRANSPORT-CHILD-CUSTODY-001 | BP-TRANSPORT-CHILD-CUSTODY-AC-001 | `JEST-CASE backend/src/common/graph-transport-acceptance.spec.ts::BPA-TRANSPORT D5 BP-TRANSPORT-CHILD-CUSTODY-AC-001: custody changes only against current assignment and authority; outage shows manual procedure` |
| US-38.7 BP-TRANSPORT-INCIDENT-AC-001 — report is not a finding; no automatic police contact; outage keeps physical process (new) | D5 | BP-TRANSPORT-INCIDENT-001 | BP-TRANSPORT-INCIDENT-AC-001 | `JEST-CASE backend/src/common/graph-transport-acceptance.spec.ts::BPA-TRANSPORT D5 BP-TRANSPORT-INCIDENT-AC-001: report is not a finding; no automatic police contact; outage keeps physical process` |
| US-38.2 BP-TRANSPORT-ROUTE-AC-001 — draft reveals no learner locations; versions preserve assigned-trip history (new) | D5 | BP-TRANSPORT-ROUTE-001 | BP-TRANSPORT-ROUTE-AC-001 | `JEST-CASE backend/src/common/graph-transport-acceptance.spec.ts::BPA-TRANSPORT D5 BP-TRANSPORT-ROUTE-AC-001: draft reveals no learner locations; versions preserve assigned-trip history` |
| US-38.1 BP-TRANSPORT-VEHICLE-AC-001 — stale capacity or missing safety evidence blocks new assignments; no fitness claim (new) | D5 | BP-TRANSPORT-VEHICLE-001 | BP-TRANSPORT-VEHICLE-AC-001 | `JEST-CASE backend/src/common/graph-transport-acceptance.spec.ts::BPA-TRANSPORT D5 BP-TRANSPORT-VEHICLE-AC-001: stale capacity or missing safety evidence blocks new assignments; no fitness claim` |

**Anchor scope notes.** Rule for every feature in this batch: an anchor case proves the facet of its criterion that lives at the surface of its spec file, and is written RED first under its quoted full name with assertions on that facet only; the facets it cannot reach are carried by the D2 policy-helper case (pure verdict), a D3 script, Dart or Vitest case, or a Definition of Done item, never by a vacuous or renamed backend case. Here: the D3 backend cases prove the authority, capacity, idempotency and minimum-data rules at the service; the D4 Dart and Vitest cases prove what the user sees (manual-procedure panel on outage, `uncertain` handover kept visible, no "safe" or "complete" wording, draft route revealing no learner location); device-level offline capture and replay with the Drift outbox, and the physical headcount procedure, are Definition of Done device and runbook items because the first profile is portal-only and online-only.

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 38 (School Transport: Vehicles, Routes, Assignments and Child Custody Transitions) from @features/feature-38-transport.md on branch `feature/38-transport`.

Work the graph tasks in order: PRODUCT-D2-BPA-TRANSPORT (policy-input and target-contract boundary, non-activating), then D3 (the server or client
trust/data primitive), D4 (the joined journey across admitted surfaces), D5 (adverse, mutation and mixed-version acceptance). D1 is this
specification and creates no approval. For every task, take its ac_map rows from the Test Coverage Map; write each quoted anchor case RED
first, then the minimum code that turns it green, and never rename an anchor.
Layer order: migration (supabase/migrations only) -> backend DTO/service/guard (NestJS, class-validator, Swagger) -> regenerate OpenAPI and
both client projections -> portal (MUI v7 only) -> native (Flutter Material 3/Cupertino, no WebView) where the feature lists a native screen.
Every query predicates tenant plus the applicable school/resource scope on the backend path; client guards are presentation only.
Honour the profile: FIRST_SCHOOL_PORTAL_V1 is portal-only and online-only; a row that profile does not enable ships disabled and denied at the
server, and no route, navigation item or SDK operation advertises it.
Run the canonical verification (docker info first, then node scripts/canonical-backend-verification.mjs run, then check) and bash scripts/ci-local-gates.sh.
Do not implement behavior that is not in this spec. Where this spec says OPEN, stop and record the owning decision instead of choosing.
```

**Reference updates for this feature:** `docs/architecture/specs/SECURITY_SPEC.md`, `docs/architecture/specs/UX_SPEC.md`, `docs/architecture/RBAC.md`, `docs/architecture/ROUTE_CLASSIFICATION.md`, `docs/product/PRODUCT_SPEC.md`

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-TRANSPORT.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-TRANSPORT`: `backend/src/transport/transport-incidents.service.ts`, `backend/src/transport/transport.helper.ts`
- `PRODUCT-D4-BPA-TRANSPORT`: `apps/flutter/lib/features/transport/transport_custody_screen.dart`, `apps/flutter/lib/features/transport/transport_incident_screen.dart`, `apps/flutter/lib/core/router/app_router.dart`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] all seven rows absent from navigation, OpenAPI discovery and SDK under FIRST_SCHOOL_PORTAL_V1 with a denial proof
- [ ] last-seat race and duplicate-scan suites run with mutation proofs
- [ ] escalation and uncertain-handover resolution are separate, separately authorized, append-only operations with no outbound call (tripwire test), and denial logs carry no learner, recipient or trip identifier
- [ ] all 14 functional requirements (FR-001..FR-014) and all Success Criteria (SC-001..SC-005) satisfied
- [ ] Test Coverage Map complete: 7 requirement/criterion rows x 5 graph tasks = 35 anchors, none renamed

---

## Out of Scope

- Fuel logs, fares, fees and any transport money (finance features).
- Live GPS tracking, maps, geofencing and ETA notifications.
- Parent-facing notifications and guardian apps (later profile).
- Boarding-house custody, leave and roll call (boarding family).
- Activity/field-trip transport booking.
- Automatic contact with police or emergency services.
- Driver HR records, licensing and payroll.
- Security visitor, round and incident records (see [Feature 33](feature-33-security-operations.md)).
- Boarding-house placement, roll call, leave, departure and handover (see [Feature 06 — Boarding](feature-06-boarding.md)).
- Field trips and activity travel (see [Feature 03 — Activities, Events, Participation, Achievement and Recognition](feature-03-activities.md)).
- Native offline journeys under one error contract (see [Feature 25 — Native Offline Journeys under One Error Contract](feature-25-native-offline-journeys.md)).

---

## Release Status

| Row | FIRST_SCHOOL_PORTAL_V1 | Status |
|-----|------------------------|--------|
| BP-TRANSPORT-VEHICLE-001 | Not listed; disabled and denied | Post-launch; waiting on 5.1 family contract and LB-07 policy |
| BP-TRANSPORT-ROUTE-001 | Not listed | Post-launch |
| BP-TRANSPORT-ASSIGN-001 | Not listed | Post-launch; waiting on guardian consent model (LB-08) |
| BP-TRANSPORT-BOARD-001 | Not listed | Post-launch; native profile required |
| BP-TRANSPORT-ALIGHT-001 | Not listed | Post-launch; native profile required |
| BP-TRANSPORT-INCIDENT-001 | Not listed | Post-launch; waiting on LB-08 and emergency authority |
| BP-TRANSPORT-CHILD-CUSTODY-001 (control) | Applies as a boundary: no custody operation is reachable | Enforced by absence plus denial proof |

**Activation blockers from the register (generated).** 7 of the 7 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only for the rows the release profile enables and only through the evidence below; everything else stays honestly disabled.

1. **Specification integrity.** Evidence: seven PRODUCT_SPEC rows (all `APPROVED_REQUIREMENT`), BLUEPRINT.md 5.1-5.3 and BP-CAND-0166, ADR-006, LB-04 (no transport for the planning-default school) and the prototype code/schema inventory. The spec is a future specification for a candidate family, not an availability claim.
   - *Falsifiers (evidence that would prove this spec wrong):*
     - The first transport school requiring live GPS or parent notifications to function at all (the minimum-location stance would need re-deciding).
     - Counsel finding that guardian consent cannot be recorded as a reference on the assignment.
     - Evidence that drivers cannot use a phone app at stops (native assumption fails; a paper-first flow would be the product).
     - The family contract owner declining the section 5.1 gates.

2. **Implementation conformance.** The traced chain for every row is requirement -> acceptance criterion -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control:
   - Requirement and criterion: the 7 rows of the Test Coverage Map (D1 `SPEC-CASE requirement-trace` binds each to PRODUCT_SPEC).
   - Decision: the owner decisions and ADRs named in Related and in Blueprint Reconciliation; OPEN items name their owning packet.
   - Implementation boundary: `backend/src/transport/` (DTOs, services, guards, helpers), `backend/src/common/graph-transport-policy-helper.ts`, portal `apps/portal/src/pages/transport/`, native `apps/flutter/` transport feature (new), migrations and generated client projections.
   - Independent evidence: the four implementation tasks' anchors (policy helper D2, primitive D3, journey D4, acceptance with mutation and mixed-version cases D5), the canonical backend battery and the mutation proof (revert, fail, restore, pass).
   - Production signal: Redacted metrics in Observability & Operations (capacity conflicts, duplicates, wrong-trip scans, open uncertain handovers, outbound-call counter at zero).
   - Detect, contain, reverse: Per-operation catalogue state and tenant containment; the manual procedure continues independently; reversal by profile revert with data retained; migrations reversible until contract.

3. **Completion path.** Critical journeys (when enabled): publish route, assign learner, board, alight to verified recipient, report incident, outage with manual procedure. SLO signals: zero overbooked trips, zero second custody changes, zero open uncertain handovers beyond threshold, zero outbound calls. Observation window: set by the enabling profile. For FIRST_SCHOOL_PORTAL_V1 the PRODUCTION-COMPLETE outcome of this feature is the verified absence of every transport operation: the denial proof stays green and no transport route, navigation item, SDK operation or job is reachable through the 28-day observation window counted from S3 (OWNER_DECISIONS_2026-10-07). Owned follow-ups: family contract, guardian consent model, safety-evidence list, native profile.
   - IMPLEMENTED: every anchor exists and passes in its canonical check; VERIFIED: independent run of the canonical battery with mutation proofs; CODE-CONVERGED: the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H (MASTERPIECE_WORKFLOW); RELEASE-READY and PRODUCTION-COMPLETE: only through the profile receipts, the observation window and the named owner actions - never inferred from tests.
   - Nothing here may be reported FIXED-NOT-LIVE without a named owner action; the owner-action items are listed in Release Status and in Dependencies, Risks & Open Questions.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
