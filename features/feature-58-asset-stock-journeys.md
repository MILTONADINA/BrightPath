# Feature: Asset and Stock Journeys

**Feature ID:** 58
**BrightPath feature:** BPB-ASSET-STOCK-JOURNEYS
**Branch pattern:** `feature/58-asset-stock-journeys`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Run asset acquisition, assignment, maintenance, disposal, replenishment, reporting and offline scanning as separate, idempotent, evidence-backed journeys over the asset/stock model, so partial deliveries, lost responses, races and corrections never double-allocate, resurrect or hide an asset.
**Graph tasks:** PRODUCT-D1-BPB-ASSET-STOCK-JOURNEYS (spec) · PRODUCT-D2..D5-BPB-ASSET-STOCK-JOURNEYS (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [Feature 59 — Asset and Stock Model](feature-59-asset-stock-model.md) (ledger, custody, valuation, maintenance entities); finance procurement and payment features for commitment/settlement separation; [Feature 57 — API Sync](feature-57-api-sync.md) and the native offline features ([Feature 25](feature-25-native-offline-journeys.md), [Feature 27](feature-27-offline-boundaries.md), [Feature 28](feature-28-offline-recovery.md)) for the offline envelope
**Related:** PRODUCT_SPEC `BP-BLUEPRINT-0757-001` .. `BP-BLUEPRINT-0765-001`; candidate family `BP-ASSET-001`; BLUEPRINT.md section 26.3-26.5 (lines 7572-7650); `INV-AUTHZ-004`, `INV-MONEY-003`, `INV-TRUTH-016`; ADR-006; owner decisions LB-18, LB-07-FINANCE, OWNER-FILE-001

---

## User Stories

### US-58.1: Acquire assets and stock through separate stages
**As a** procurement officer, storekeeper and asset officer  
**I want to** move from request and budget approval to an exact commitment, an inspected (possibly partial or duplicate) receipt, a stable asset identity and available custody, and see replenishment thresholds only as advisories  
**So that** a purchase request is never read as payment or complete acquisition and a threshold never orders or pays on its own

**Priority:** P1  
**Independent test:** Receive a delivery twice and partially: accepted and refused quantities are recorded with original references and no payment state changes; cross a replenishment threshold with purchasing disabled: only an advisory exists  
**Acceptance scenarios:** see ### US-58.1 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0757-001, BP-BLUEPRINT-0761-001

### US-58.2: Assign and hand over assets exactly once
**As a** asset officer assigning an asset and the recipient acknowledging it  
**I want to** reserve and hand over an asset idempotently with recipient acknowledgement and explicit revocation, loss, return and reassignment states  
**So that** two staff assigning the same asset or a lost acknowledgement can never allocate a second asset

**Priority:** P1  
**Independent test:** Two staff assign one asset at once and the receiver loses the acknowledgement: one reservation exists and the same handover id reconciles  
**Acceptance scenarios:** see ### US-58.2 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0758-001

### US-58.3: Triage faults and return to service only after acceptance
**As a** maintenance lead and independent inspector  
**I want to** triage a fault out of service, issue a work order, capture parts, cost and evidence and wait for the required independent acceptance  
**So that** a provider timeout or missing inspection can never return an unsafe asset to service

**Priority:** P1  
**Independent test:** Record fault resolution without safety inspection: the asset stays out of service; add acceptance: condition and custody versions update and fault history remains  
**Acceptance scenarios:** see ### US-58.3 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0759-001

### US-58.4: Dispose of assets with approvals and truthful corrections
**As a** asset officer, independent approver and bursar  
**I want to** dispose of an asset through valuation/data/safety review, separation-of-duties approval and retained evidence, and correct mistaken or mis-valued disposals forward  
**So that** a reversal happens only when facts allow it and destroyed or sold assets never reappear as recovered stock

**Priority:** P1  
**Independent test:** Reverse a disposal whose custody is still recoverable (allowed); try to reverse a destroyed asset (refused; forward correction appended)  
**Acceptance scenarios:** see ### US-58.4 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0760-001

### US-58.5: Report exact cohorts and require real operating inputs
**As a** administrator and auditor  
**I want to** produce registers and valuation reports from exact cohorts with currency separation, and refuse to activate an asset class without its device, unit, lead-time and safety inputs  
**So that** disposed or missing assets are never dropped, currencies are never summed, and a barcode scan is never custody proof

**Priority:** P2  
**Independent test:** Report a school with a disposed asset and two currencies: rows for both states and per-currency totals; activate a class without scanner inputs: dependent operation blocked  
**Acceptance scenarios:** see ### US-58.5 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0762-001, BP-BLUEPRINT-0763-001

### US-58.6: Verify races and accept only typed offline asset intents
**As a** QA engineer and storekeeper using a native scanner  
**I want to** have races and offline scans exercised per asset class and replayed only as bounded allowlisted intents revalidated against current custody  
**So that** no stale scan becomes ownership or stock authority and no class is released by another class's passing evidence

**Priority:** P1  
**Independent test:** Replay an offline barcode twice after custody changed: duplicate/conflict is returned and no ownership or stock changes  
**Acceptance scenarios:** see ### US-58.6 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0764-001, BP-BLUEPRINT-0765-001

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0757-001): Acquisition MUST proceed through separate recorded stages - authorized request, budget/procurement approvals, exact purchase commitment, inspected receipt, stable identity/barcode, available custody and assignment - each with its own capability, version and audit event; no stage MAY supply payment settlement or imply a later stage.
- **FR-002** (BP-BLUEPRINT-0757-001): Receipt MUST record exact accepted and refused quantities, units and the original order and delivery references; partial, duplicate and excess deliveries MUST be handled by idempotent receipt records (a duplicate delivery note returns the same receipt) and MUST NOT change `purchase_orders.payment_status`.
- **FR-003** (BP-BLUEPRINT-0758-001): Assignment MUST be request -> policy/capability and current-custody validation -> lease/reservation -> approval -> idempotent handover with recipient acknowledgement -> current projection; two concurrent assignments of one asset MUST yield exactly one reservation (compare-and-set on the base custody version, not on a mutable `assigned_to`).
- **FR-004** (BP-BLUEPRINT-0758-001): Revocation, loss, return and reassignment MUST each append an attributable transition or an explicit `PENDING`/`CONFLICT` state; a missing acknowledgement MUST be reconciled against the same handover intent and MUST NOT allocate a second asset.
- **FR-005** (BP-BLUEPRINT-0759-001): A fault report MUST triage risk and place the asset out of service; a work order MUST be issued by an authorized actor with parts, cost (amount and currency) and evidence captured before the required independent acceptance; provider timeout or a missing inspection MUST NOT return the asset to service.
- **FR-006** (BP-BLUEPRINT-0759-001): Valid acceptance MUST update the exact condition and custody version without erasing fault history; recording a resolution with no approved safety inspection leaves the asset out of service.
- **FR-007** (BP-BLUEPRINT-0760-001): Disposal MUST be: candidate identified -> valuation/data/safety review -> configured separation-of-duties approval -> transfer, sale, donation or destruction evidence -> append-only disposed state and accounting reconciliation; missing approval MUST deny the effect and history MUST be retained.
- **FR-008** (BP-BLUEPRINT-0760-001): A mistaken disposal MAY be reversed only by appending the authorized reversal and corresponding accounting correction when the asset's current verified custody remains recoverable; after evidenced destruction or an irreversible external sale the asset MUST stay physically disposed/unavailable and a forward correction of classification/value MUST be appended with truthful lineage and no fabricated return or recovered inventory.
- **FR-009** (BP-BLUEPRINT-0761-001): A replenishment threshold crossing MUST create only its approved advisory notification when purchasing/payment capabilities are disabled; a threshold configuration alone MUST NOT order, pay or claim replenishment, and partial/duplicate receipts MUST reconcile the same movement/source version.
- **FR-010** (BP-BLUEPRINT-0762-001): Reports MUST be produced from their exact cohorts: as-of asset register, currency- and policy-specific valuation, custody/location/person (minimum necessary), maintenance/inspection/next-due, missing/damage investigation and stock/lot/expiry/reservation/variance. Disposed and missing assets MUST remain visible, currencies MUST be reported separately, missing rows/source versions MUST be explicit and unauthorized identity fields MUST deny.
- **FR-011** (BP-BLUEPRINT-0763-001): Before an asset class is activated the profile MUST supply its device/network, part and maintenance lead times, power/environment, scanner availability, local unit/currency, procurement/accounting and specialist safety inputs; missing evidence MUST block the dependent operation. A barcode or RFID scan MUST be an identity hint only; custody MUST come from authorized counts, variance review and attributable handover.
- **FR-012** (BP-BLUEPRINT-0764-001): Verification MUST race custody and stock changes across schools, currencies, lots and expiry classes and assert each enabled class's own invariants and recovery; two-tenant/two-school direct-object probes, reused barcode/serial, stale-custody races, partial receipt, negative stock, unit mixing, lot expiry, duplicate offline scan, lost provider/handover response, disposal correction, multi-currency reports and backup restore MUST each have a test; one passing class MUST NOT release another.
- **FR-013** (BP-BLUEPRINT-0765-001): An enabled offline barcode/RFID capture MUST queue only a bounded, allowlisted typed intent carrying principal, tenant, school, asset-or-item identity, base version, device sequence, unit/quantity and capture time; on replay the server MUST revalidate current custody and return `APPLIED`, `DUPLICATE`, `CONFLICT` or `STALE_CUSTODY` per item and MUST NOT treat the scan as fresh ownership or stock authority.
- **FR-014** (BP-BLUEPRINT-0765-001): The offline queue MUST define encrypted storage, capacity bounds, key/schema/corruption behaviour, logout/switch/revocation and device-loss behaviour, and indeterminate receipt reconciliation; these client behaviours are proven by the native offline features, and this feature proves the server contract (revalidation, typed results, no secrets in payload).
- **FR-015** (BP-BLUEPRINT-0757-001, BP-BLUEPRINT-0758-001, BP-BLUEPRINT-0759-001, BP-BLUEPRINT-0760-001, BP-BLUEPRINT-0761-001, BP-BLUEPRINT-0762-001, BP-BLUEPRINT-0763-001, BP-BLUEPRINT-0764-001, BP-BLUEPRINT-0765-001): Every query and write MUST explicitly predicate tenant, school-leaf `organization_id` and resource id because Prisma uses `service_role` and bypasses RLS (`INV-TENANCY-001/002`); every effectful mutation MUST implement the durable idempotency contract (`Idempotency-Key` plus stable `intent_id`); every list is paginated (max 100); money is exact decimal with its ISO-4217 currency and is never summed across currencies.
- **FR-016** (BP-BLUEPRINT-0757-001, BP-BLUEPRINT-0758-001, BP-BLUEPRINT-0759-001, BP-BLUEPRINT-0760-001, BP-BLUEPRINT-0761-001, BP-BLUEPRINT-0762-001, BP-BLUEPRINT-0763-001, BP-BLUEPRINT-0764-001, BP-BLUEPRINT-0765-001): In `FIRST_SCHOOL_PORTAL_V1` the portal is online-only (LB-18) and no asset or stock row is enabled; these journeys are specified for later profiles and are denied at the server until the signed profile lists them.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0757-001`, `BP-BLUEPRINT-0761-001`, `BP-BLUEPRINT-0763-001`, `BP-BLUEPRINT-0764-001`, `BP-BLUEPRINT-0765-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0758-001`, `BP-BLUEPRINT-0759-001`, `BP-BLUEPRINT-0760-001`, `BP-BLUEPRINT-0762-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- The asset/stock model of [Feature 59](feature-59-asset-stock-model.md) exists; these journeys use its ledger, custody, valuation and maintenance entities and add no parallel state.
- Procurement and payment are distinct capabilities; payment settlement rows (`BP-PAYMENT-*`) are disabled in the first-school release, so acquisition never triggers a payment effect.
- Barcode/RFID hardware, scanner availability, part lead times, power and environment are profile inputs (BP-BLUEPRINT-0763); none is assumed.
- Evidence files use the private file lifecycle, disabled in release 1 (OWNER-FILE-001); until then evidence is a typed reference.
- Offline scanning exists only in a native app admitted by the profile; the portal stays online-only. Sync envelope semantics are owned by [Feature 57](feature-57-api-sync.md).
- School-local time governs maintenance and disposal instants; canonical instants are stored alongside (`INV-TIME-001`).

---

## Edge Cases

- A delivery note arrives twice with the same reference but a different quantity: refused as a conflict naming the first receipt, never silently merged.
- Excess delivery (more than ordered): the excess is recorded as `REFUSED` or `ACCEPTED_EXCESS` per policy with a reason; it does not alter the commitment.
- Asset assigned to a staff member who leaves: reassignment or return is a new transition; the old holder's history stays.
- Receiver acknowledges after the handover expired: acknowledgement is rejected with a typed reason and the handover reconciles to `EXPIRED`.
- Fault reported on an asset already out of service: idempotent; the existing out-of-service control stays.
- Maintenance cost currency differs from the asset's purchase currency: both amounts stored with their own currency; no conversion.
- Disposal approver is also the requester: denied by separation of duties.
- Disposal reversal requested after a backup restore: refused unless current factual, legal and accounting preconditions authorize it.
- Report requested for an as-of date before the asset was acquired: the asset is absent, not zero-valued.
- Offline scan with an unsupported schema version: returned as `UNSUPPORTED_VERSION` per item; other items in the batch are still processed.
- Barcode scanned at an unverified location: only an identity hint is recorded; no custody or location change.

---

## Success Criteria

- **SC-001**: All 11 acceptance-criterion entries have anchors for D1..D5 (55 anchor rows); every Gherkin scenario passes.
- **SC-002**: Receiving the same delivery twice leaves exactly one receipt and unchanged payment state across 100 randomised replays.
- **SC-003**: Under 50 concurrent assignments of one asset exactly one reservation exists and the others receive `409 STALE_CUSTODY`.
- **SC-004**: No code path moves a disposed asset to an available state; the database rejects the transition.
- **SC-005**: Every report in the test corpus keeps disposed and missing assets and never sums two currencies.
- **SC-006**: A duplicated offline scan batch produces `DUPLICATE` for every already-applied item and changes no balance.

---

## Data Ownership & Isolation

| Rule | Requirement |
|------|-------------|
| **Scope** | Tenant + school-leaf `organization_id` + asset/item/work-order/purchase id. Barcodes and serials are unique per school leaf, not per tenant. |
| **Stage capabilities** | Request, budget approval, commitment, receipt, assignment, acknowledgement, triage, work order, inspection acceptance, disposal request/approval and correction are separate capabilities; holding one never grants another. |
| **Cross-school custody** | Both leaves must hold the custody capability for a cross-school handover; ownership change is a separate approval. |
| **Separation of duties** | Requester != approver for acquisition above the configured threshold and for disposal; performer != inspector for maintenance. |
| **Recipient** | Only the named receiving principal can acknowledge a handover. |
| **Direct object references** | Foreign tenant/school ids answer `404`; stale base versions answer `409`. |
| **Named persons** (PROVISIONAL, ledger BM-059, INV-TENANCY-100) | A recipient, new holder or performer named in a body MUST be a user of the tenant whose profile belongs to the operation's leaf; otherwise `404`, as for an unknown id, and nothing is written. Owner question: may a user of another leaf, or a tenant-wide staff member, be named? |
| **Reports** | Report scope is the caller's leaf (or an explicit group-root report grant naming leaves); the cohort and completeness are returned with every report. |
| **Denial logging** | Operation id, class and hashed reference only. |

---

## Key Entities

- **Purchase request / commitment / receipt line**: staged acquisition records with original references and accepted/refused quantities.
- **Reservation / lease and handover**: custody reservation with approval, handover id, recipient acknowledgement and expiry.
- **Fault report, out-of-service control, work order, inspection, acceptance**: maintenance chain.
- **Disposal candidate, review, approval, evidence, disposed state, reversal, forward correction**.
- **Replenishment advisory**: threshold crossing notice with source projection version.
- **Report cohort**: as-of cohort definition with completeness and currency partitions.
- **Class activation input set**: device/network/unit/currency/lead-time/safety inputs per asset class.
- **Scan intent**: typed offline capture with base version and device sequence; **Scan result** per item.

---

## API Requirements

Existing routes in `backend/src/assets`, `backend/src/maintenance` and `backend/src/finance/finance-procurement.controller.ts` (`GET|POST|PATCH /finance/procurement/requisitions`, `GET /finance/procurement/orders`, `GET /finance/procurement/suppliers`, `POST /assets/:id/assign`, `POST /assets/:id/unassign`, `POST /assets/transfer`, `/assets/stores/*`, `/maintenance/requests*`) are reshaped. New operations are proposed (operation ids assigned by LB-09). Lists `limit <= 100`; mutations carry `Idempotency-Key` plus `intent_id`.

| Method | Path | Purpose | Key errors |
|--------|------|---------|-----------|
| `POST` | `/finance/procurement/requisitions/:id/commitments` | exact purchase commitment (no payment effect) | `403`, `409`, `422 APPROVAL_MISSING` |
| `POST` | `/assets/receipts` | inspected receipt line (partial/duplicate/excess aware) | `409 RECEIPT_CONFLICT`, `422 UNIT_MISMATCH` |
| `POST` | `/assets/:id/reservations` | lease/reserve for assignment | `409 STALE_CUSTODY` |
| `POST` | `/assets/handovers` | idempotent handover with `handoverId` | `409`, `422` |
| `POST` | `/assets/handovers/:id/acknowledgement` | recipient acknowledgement | `403` not recipient, `410 EXPIRED` |
| `POST` | `/assets/:id/assignment-transitions` | revoke / report lost / return / reassign | `409`, `422` |
| `POST` | `/maintenance/faults` | fault report with triage | idempotent |
| `POST` | `/maintenance/work-orders` | issue work order | `403` |
| `POST` | `/maintenance/work-orders/:id/acceptance` | independent acceptance, updates condition/custody version | `403` performer==inspector, `409` |
| `POST` | `/assets/disposals` | request disposal | `422 REVIEW_MISSING` |
| `POST` | `/assets/disposals/:id/approval` | separation-of-duties approval | `403`, `409` |
| `POST` | `/assets/disposals/:id/reversal` | reversal when preconditions hold | `422 PRECONDITION_FAILED` |
| `POST` | `/assets/disposals/:id/corrections` | forward correction of classification/value | `422` |
| `GET` | `/assets/reports/register?asOf=` | as-of register with completeness | `limit<=100` cursor |
| `GET` | `/assets/reports/valuation?asOf=&currency=` | per-currency valuation | `422 POLICY_MISSING` rows explicit |
| `POST` | `/assets/scan-intents` | batch of typed offline scan intents | per-item `APPLIED or DUPLICATE or CONFLICT or STALE_CUSTODY or UNSUPPORTED_VERSION` |

FR-016 advisory reads are implemented at `GET /assets/stores/alerts` (`asset.alert.list`, O-58-8); no ordering endpoint or automatic purchasing effect exists. Persisted threshold-crossing advisories through the separate job and `GET /assets/stores/advisories` are a distinct journey, not an effect of this read endpoint.

**Authorization predicate per operation.** Every row above checks, in order: authenticated principal (ADR-005 BFF session), the stage capability named in Data Ownership & Isolation (commitment -> `procurement.commitment.record`; receipts -> `asset.receipt.record`; reservations/handovers -> `asset.assignment.reserve` / `asset.handover.create`; acknowledgement -> the named recipient principal only; assignment transitions -> `asset.assignment.transition`; faults -> `maintenance.fault.report`; work orders -> `maintenance.workorder.issue`; acceptance -> `maintenance.inspection.accept` with performer != inspector; disposals -> `asset.disposal.request` / `asset.disposal.approve` with requester != approver / `asset.disposal.correct`; reports -> `asset.report.view` for the caller's leaf or an explicit group-root report grant; scan intents -> `asset.scan.capture` per admitted class), then explicit `tenant_id` + leaf `organization_id` + resource predicates in the query and a base-version compare at commit. Capability names are working labels until the ADR-007 catalogue (LB-09) assigns `catalogue_operation_id`s; a role label or rank grants none of them.

**Grant source (PROVISIONAL, default 21 of the 2026-12-31 cloud defaults; the owner may overrule).** Each stage capability is a named school capability that the school's administrator gives on the permissions panel; a role label or rank grants none, the holder is read from the grant store at the school the request names, and a support session is refused. A second factor is required to approve, reverse or correct a disposal, to accept maintenance and to activate an asset class. The recipient acknowledgement needs no capability: only the named recipient, checked on the record. `asset.report.identity.view` stays not issuable (no identity projection is specified). `asset.assignment.approve` and `asset.disposal.review` are read by no route and are not issuable. `asset.alert.list` stays refused: O-58-8 names the school administrator role and no stored-grant reading of it is decided. FR-016 is held by the release catalogue (pending requirement ids, no release list), not by an empty in-code set; the six reports and the advisory list have no row yet, so they stay refused in a release-restricted runtime until their contracts declare a paging mode.

**Legacy writers.** The live custody and lifecycle writers MUST NOT remain a second path once the replacing journey row is admitted, and are denied in FIRST_SCHOOL_PORTAL_V1: `POST /assets/:id/assign`, `POST /assets/:id/unassign` and `POST /assets/transfer` (mutable `assigned_to`/location) delegate to reservation, handover and assignment transitions or answer the disabled response; `DELETE /assets/:id` and `DELETE /assets/inventory/:id` answer disabled (removal is the disposal chain, history is retained); `PATCH /assets/:id` and `PATCH /assets/inventory/:id` reject custody, location, status and value fields (those change only through transitions, disposal or forward correction); `POST /assets/stores/transactions` and `PATCH /assets/stores/requisitions/:id` delegate to the Feature 59 movement ledger. A route-inventory test enumerates the asset, stores, maintenance and procurement controllers and fails on any custody- or quantity-writing handler outside the allowlist.

**Bounds and rate limits (provisional values per SECURITY_SPEC 1.2; LB-34 calibration replaces them).** `POST /assets/scan-intents` accepts at most 100 items per batch (more answers `413` with no partial effect) and at most 20 KB per request; counters live in the shared `PostgresThrottlerStorage` and fail closed. Per principal: stage mutations `@Throttle({ long: { limit: 20, ttl: 60_000 } })`; scan-intent batches `@Throttle({ long: { limit: 30, ttl: 60_000 } })` per principal and device (a device's post-outage catch-up must fit; D5 load case); reports `@Throttle({ long: { limit: 10, ttl: 60_000 } })` (export-class abuse model). Over-limit answers `429` with `Retry-After`. DTOs reject unknown properties, `tenant_id`, client-chosen audiences and any provider credential in `scan-intents`.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7): `apps/portal/src/pages/inventory/*`, finance procurement views and an asset workspace; native (Flutter, Material 3) for scanner and handover acknowledgement when a profile enables it. D4 write paths include the portal finance pages; the asset screens are new.

- **Acquisition board**: stages as columns with counts; receipt dialog shows ordered/received/refused/excess, duplicate warning, and never shows a "paid" badge from a procurement stage.
- **Assignment and handover**: handover card with states `Reserved`, `Awaiting acknowledgement`, `Acknowledged`, `Expired`, `Conflict`; recipient screen (native) with a single "Acknowledge" action and explicit offline message.
- **Maintenance**: fault list with an "Out of service" banner; work-order detail; acceptance form for the inspector; "Return to service" disabled until acceptance exists, with an explanation.
- **Disposal**: wizard (review, approval, evidence reference, accounting reconciliation); reversal action visible only when preconditions pass, otherwise a "Forward correction" action with explanation.
- **Reports**: filters for as-of date, class, school, currency; completeness banner; per-currency subtotals; disposed/missing rows included with state chips.
- **States**: loading skeleton; empty; error alert with retry; denied; online-only banner (portal); native offline: scanner can capture but shows "Not yet applied - will be checked against current custody".
- **Accessibility**: WCAG 2.2 AA; scanner screen has a manual entry alternative and large targets (>= 48 dp); results announced.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Builds on Feature 59 tables; additional tables (RLS on; `tenant_id` + `organization_id` on each; money `numeric(18,4)` + `currency char(3)`; quantities `numeric(18,6)` + `unit`):

| Table | Purpose and constraints |
|-------|-------------------------|
| `purchase_commitments` | exact commitment per requisition line; links approvals; **no** payment columns; `unique(tenant_id, intent_id)` |
| `asset_receipts`, `asset_receipt_lines` | accepted/refused/excess quantities, original delivery reference; `unique(commitment_line_id, delivery_ref)` for idempotent duplicate handling |
| `asset_reservations`, `asset_handovers`, `asset_handover_acks` | reservation + handover id + acknowledgement; `unique(asset_id) where state in ('RESERVED','HANDED_OVER')` for single active reservation; expiry column |
| `asset_assignment_transitions` | append-only revoke/loss/return/reassign events |
| `maintenance_faults`, `maintenance_out_of_service` | fault and out-of-service control; return-to-service requires acceptance (CHECK via FK) |
| `asset_disposals`, `asset_disposal_approvals`, `asset_disposal_evidence`, `asset_disposal_corrections` | disposal chain; approver != requester CHECK; `disposed` state terminal for availability |
| `stock_advisories` | threshold crossing notices only; no order columns |
| `asset_scan_intents`, `asset_scan_results` | typed scan intents by `(tenant_id, device_id, device_sequence)` unique; results per item |
| `asset_report_snapshots` (optional) | as-of cohorts with completeness for audit |

Existing `purchase_requisitions`/`purchase_orders` gain `organization_id NOT NULL` backfill and a currency NOT NULL where a total exists; `purchase_orders.payment_status` is read-only for this feature. Migrations are expand/contract, reversible, with idempotent backfill in batches of 500; no cross-currency conversion.

---

## Security, Privacy & Offline

- **Threats**: double allocation by races; replay of offline scans to steal custody or inflate stock; forged acknowledgement; disposal fraud (sell then report destroyed); resurrecting disposed assets after backup restore; mixed-currency valuation hiding loss; IDOR across schools via barcode lookup; secrets in offline payloads; scanner-supplied identity treated as proof.
- **PII classes**: staff holder references and locations (low), supplier contact persons (business), no learner data.
- **Audit events** (atomic): `acquisition.commitment.recorded`, `asset.receipt.recorded|refused`, `asset.handover.created|acknowledged|expired`, `asset.assignment.revoked|lost|returned|reassigned`, `maintenance.fault.recorded`, `maintenance.acceptance.recorded`, `asset.disposal.requested|approved|reversed|corrected`, `asset.scan.applied|duplicate|conflict`.
- **Offline**: online-only for the portal. The offline-capable portion is one allowlisted native operation (typed scan intent) per admitted class, not a generic queue; encryption, quota, key/schema/corruption and device-loss behaviour are native responsibilities (Features 25, 27, 28), and the server never accepts a credential or arbitrary table envelope in the payload.
- **Signals** (source candidates): `custody_ack_age`, `receipt_variance`, `maintenance_safety_hold`, `offline_scan_conflict`. Recovery: retain the original movement and acknowledgement identity, reconcile physical custody, stop unsafe service and append an approved transfer/return/disposal correction.

---

## Non-Functional Requirements

| Area | Requirement |
|------|-------------|
| **Performance (p95)** | Receipt/handover/acknowledgement writes under 300 ms; scan batch of 100 items under 1.5 s; register report page (100 rows) under 800 ms; valuation report under 1.5 s for 20,000 assets (precomputed per policy version). |
| **Phone / data budget** | Scan batch payload <= 20 KB; acknowledgement screen <= 10 KB; works on 2-3 GB RAM Android over 3G; thresholds are profile evidence. |
| **Scale** | Per school: 20,000 assets, 5,000 stock items, 500,000 movements; 50 concurrent assignment attempts per asset class; scan batches arrive in bursts after connectivity returns. |
| **Availability / RPO / RTO** | Acknowledged server commits are durable in the primary database; unsynced device scans can be lost if the device is lost - the app states the measured RPO. Disposal and valuation reports are restorable from backup; restore must not resurrect disposed assets (checked by reconciliation). Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| **Localisation** | Local units/currencies, school-local time, local number formats; scanner labels and messages translatable. |
| **Accessibility** | WCAG 2.2 AA; manual entry alternative to scanning. |
| **Retention** | Procurement, disposal and valuation records follow accounting/audit retention (LB-07-FINANCE, LB-08); scan intents are kept for a short reconcile window then archived. |

---

## Observability & Operations

- **Logs**: redacted structured logs with operation id, intent id hash, versions, outcome; no supplier contacts or free text.
- **Metrics**: `asset_handover_pending_age_seconds`, `receipt_variance_total`, `maintenance_safety_hold_open_total`, `asset_scan_conflict_total`, `asset_disposal_reversal_refused_total`, `stock_equation_mismatch_total`, `report_completeness_ratio`.
- **Alerts / SLO**: page on `stock_equation_mismatch` or any disposed asset appearing available; alert when handover pending age exceeds the profile window; 99.5 percent of writes resolve to success or a typed refusal.
- **Audit**: events above, searchable.
- **Runbook**: "Handover stuck pending", "Receipt variance", "Disposal correction after backup restore", "Offline scan conflict spike".
- **Support tooling**: read-only handover and scan-result viewer for school administrators; platform operators have no content access.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation / recovery |
|---------|-----------|------------------------|-----------------------------------------|
| Network loss on handover | Timeout; no ack row | "Waiting for confirmation" | Retry same `handoverId`; one reservation |
| Receiver loses acknowledgement response | Ack exists server-side | Ack screen shows acknowledged on reload | Same handover id reconciles |
| Provider/vendor outage during maintenance | No acceptance row | Order `IN_PROGRESS` | Acceptance later; no auto-complete |
| Duplicate delivery note | `unique(commitment_line, delivery_ref)` | Existing receipt shown | None |
| Partial receipt | Quantity < ordered | Line shows outstanding | Further receipts reconcile to the commitment |
| Concurrent assign/transfer | Base-version CAS | Loser sees `STALE_CUSTODY` | Reload, retry |
| Offline scan replay | `(device_id, device_sequence)` unique | `DUPLICATE` per item | None; balances unchanged |
| Backup restore resurrects a disposed asset | Reconciliation job | Asset flagged "disposed - verify" | Forward correction; never availability |
| Revoked access mid-flow | Scope check | `403`/`404`, drafts retained | Reassign |
| Partial write | Single transaction | Rollback | Retry |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating**: no asset/stock row is in list A of `FIRST_SCHOOL_PORTAL_V1`; a later signed profile enables journeys one by one, class by class (ordinary furniture first). Production routes stay denied by `ReleaseAdmissionGuard` until then.
- **Migration order**: (1) create commitment/receipt/handover/disposal/scan tables; (2) backfill procurement `organization_id` and currency; (3) dual-write; (4) switch reads; (5) make legacy assignment fields (`assets.assigned_to`, `assets.location`) read-only projections; (6) drop. Reversible until (5).
- **Data import**: existing `store_*` and `assets` rows are migrated by Feature 59 backfill; no external system import.
- **Flag / kill-switch**: profile row per journey; the handover and scan-intent rows can be turned off independently of reports.
- **Rollback**: revert to legacy assignment fields (kept in sync); ledger and disposal history are never deleted.

---

## Dependencies, Risks & Open Questions

| Risk | Mitigation |
|------|------------|
| Procurement and payment accidentally coupled | No payment columns on commitments; test that receipt never mutates payment state |
| Race windows at handover | Single-active-reservation partial unique index plus CAS |
| Disposal fraud | Separation of duties, evidence reference, accounting reconciliation, no resurrection |
| Offline scan abuse | Typed, bounded, revalidated intents; device sequence uniqueness |
| Very large finance write-path set in the graph (about 650 files) | Anchors target procurement specs only; the rest is untouched |
| Specialist classes sneak in via generic recipe | Per-class enablement and Feature 59 rules |

**Upstream**: Feature 59, finance procurement, file lifecycle, Features 25/27/28/57. **Downstream**: asset reports for audit.

**Open questions**
1. Approval thresholds and who approves acquisition/disposal per class - school policy (LB-07-FINANCE), before D3.
2. Handover expiry duration - profile value; none invented. OPEN until the enabling profile sets it; recommended default 24 hours, after which an unacknowledged handover reconciles to `EXPIRED` and the pending-age alert fires.
3. Whether QR/barcode scanning is worth it at the first adopter - owner (hardware inputs, BP-BLUEPRINT-0763).
4. Disposal accounting treatment (write-off vs sale gain/loss) - accounting policy owner.
5. OPEN: legacy-writer disposition (delegate versus disable) for each route listed under API Requirements - engineering lead with Feature 59, before D3; recommended default: disable until the delegate exists.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-07-VALUES** (DECIDED-PENDING-EVIDENCE). School policy values needed by many specs (README: LB-07 in 8 specs; plus every spec item owned by 'school via LB-07'): assessment moderation/appeal (01), eligibility/recognition (03), admission policy and states (04), safeguarding/placement/handover and clinical protocols (06, 07), emergency authority (09), fee schedule, cash custody, allocation, discounts, due policy (18, 19), promotion/repeat/graduation (22), curriculum, calendar and levels (24), library fines (23), attendance registers/statuses/correction window (31), vehicle safety evidence (38), event holds/waitlists (46), quiet hours (47), alumni fund catalogue (48), asset approval thresholds and accounting fields (58, 59), independent safety reviewer (60), cue reviewer and window (63), review rules (64), late/missing work and text ceiling (65), content categories (66), topic publishers and appeal windows (67, 68), quiz policy and categories (70, 71), timetable values (89). **Decided value:** LB-07 Option A governs: the school's own written policies are encoded as versioned configuration the school signs off; BrightPath invents no policy value. Product-safety defaults that bind until a signed version exists: every dependent operation is disabled (absent); no default-present attendance, no mark-all; no self-approval of grades, no preparer-approver overlap in finance; corrections append with a reason; allocation is an explicit preparer act; no fine, penalty, waitlist, hold, appeal window or category exists until the school supplies it (create is refused, not defaulted); quiz post-deadline saves are not authorised; late/missing treatment is the explicit value 'none'. Dates: assessment policy 2026-11-06 (else the eight grade rows leave the profile), attendance and finance 2026-11-13. Evidence that changes it: the school's signed policy version for that domain.
- **LB-07-SCHOOL-FACTS** (OWNER-ONLY). School decisions for which the specs deliberately state no default: whether restorative practice is offered (60 Q5), maximum attempts per assignment and whether redo is a separate operation (64 Q3), disposal accounting treatment (58 Q4), clinical authority and protocol content (07), emergency authority holders and templates (09). **Decided value:** Not decided here: each is a fact the school's competent authority supplies through the LB-07 questionnaire (sent within one working day of the school being named, latest 2026-10-26). Until supplied the dependent capability does not exist. Stays open, owner-only.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-48-6** (DECIDED). Disposition of legacy alumni event, registration and contribution routes (48 f) and legacy asset/stock writers (58 Q5). **Decided value:** Disable (absent from the release build) until the governed delegate exists; never left reachable beside the new path.
- **O-58-2** (DECIDED-PENDING-EVIDENCE). Asset handover expiry duration. **Decided value:** 24 hours, after which an unacknowledged handover reconciles to EXPIRED and the pending-age alert fires; the enabling profile may set another value. Evidence that changes it: the enabling profile's school policy.
- **O-58-3** (DECIDED). Is QR/barcode scanning worth it at the first adopter? **Decided value:** No hardware scanning at the first adopter; typed asset tags only.
- **O-58-8** (DECIDED; owner rulings O10, 2026-12-11). FR-016 stock and expiry alerts go to the school administrator role only. Expiry warns from today through 30 calendar days inclusive; an expired lot is not an expiry warning. Low stock means `0 <= quantity <= reorder level`, with 10 when the threshold is unset. Alerts are advisory only: they never order, pay or change stock. The source is `store_items.min_stock_level` with signed `ON_HAND` movements summed by tenant, school and item/unit; expiry uses `stock_movements.expiry` and positive remaining lot sums. `inventory_items.quantity/reorder_level` belong to the separate admin inventory board (Prisma schema comment), not the stores ledger; `inventory_items.current_stock` and `store_items.current_quantity` are legacy balances, not authority. This corrects the initial WIP's use of the admin inventory table without changing either schema. `INV-TRUTH-041` governs the read. Backend behavior is built with row proofs in `backend/src/assets/journeys/asj-fr-016-alerts.spec.ts`; this is not profile admission or canonical lifecycle closure. `asset.alert.list` remains disabled in `FIRST_SCHOOL_PORTAL_V1` until a signed profile lists it.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

Anchor mix for this feature: JEST-CASE x44, SPEC-CASE x11.

| Layer | Plan for this feature |
|---|---|
| Unit (Jest, mocked Prisma) | Policy helper (`graph-asset-stock-journeys-policy-helper.spec.ts`): acquisition stage machine, single-active-reservation rule, disposal reversal preconditions, scan-intent revalidation results, advisory-only threshold rule. Services with mocked Prisma: procurement, assets, maintenance, stores. |
| Integration (real PostgreSQL via the canonical Docker battery) | Real PostgreSQL: partial unique index on active reservation under 50 concurrent assignments; `unique(commitment_line_id, delivery_ref)`; disposal terminal-state trigger; approver != requester CHECK; restore-from-backup reconciliation test; RLS on every new table. |
| Contract (OpenAPI + generated TypeScript/Dart clients) | OpenAPI for receipts, reservations, handovers, transitions, faults, work orders, acceptance, disposals, reports and scan intents; DTOs reject `tenant_id`, credentials and unknown fields; both client projections regenerated. |
| End-to-end (Playwright, portal) | Playwright (portal): receipt dialog duplicate warning; handover card states; maintenance "Return to service" disabled until acceptance; disposal wizard separation-of-duties; report completeness banner and per-currency totals. |
| Device (Flutter integration_test) | Flutter `integration_test` (native scanner) once the app has the admitted operation: offline scan, kill app, restart, reconnect, replay twice - first `APPLIED`, second `DUPLICATE`; custody-changed case returns `STALE_CUSTODY`. Not part of the first-school release. |
| Load / performance (k6) | k6: 100 concurrent receipts and 50 concurrent assignments for 5 minutes; p95 under 300 ms; zero double reservations; scan batch of 100 items at 20 rps. |

FR-016 bounded SQL diagnostic: after the backend build, run `node scripts/asj-alerts.postgres-proof.mjs`. It owns a throwaway `bp-job-i39-*` PostgreSQL 17 container on an allocated loopback port, applies only the needed table DDL verbatim from the baseline and stock-ledger migrations in that order, seeds synthetic tenant/school cohorts, and executes the built service's parameterized queries. It checks positive remaining lots, `ON_HAND` isolation, tenant/school joins, expiry boundaries and ledger-derived low-stock thresholds, then removes its container and volumes. This is not whole-chain migration, RLS, production or canonical lifecycle evidence.

**Security and isolation negative cases (each is a required test):**

- Foreign tenant/school asset, item, handover, disposal and report ids answer `404`.
- Only the named recipient can acknowledge; others get `403`.
- Performer cannot accept their own maintenance; requester cannot approve their own disposal.
- Scan-intent payload containing a credential or table name is rejected whole.
- Group-root admin without a leaf grant cannot hand over, dispose or report operationally.
- Direct call to a disabled asset-class operation answers the profile denial.

**Mutation proofs (revert, watch fail, restore, watch pass):**

- Remove the partial unique index and watch the concurrency anchor (0758) fail; restore.
- Make receipt write `payment_status` and watch the 0757 anchor fail; restore.
- Allow reversal after destruction and watch the 0760 anchors fail; restore.
- Skip device-sequence uniqueness and watch the 0765 anchor fail; restore.

Standard gates for every task of this feature: `docker info` first (a dead daemon makes a run exit 0 with an empty log), then `node scripts/canonical-backend-verification.mjs run` followed immediately by `check`; coverage gate 99/99/99/81 (lines/statements/functions/branches); `bash scripts/ci-local-gates.sh` including the `tsc` gate (ts-jest is transpile-only); god-file caps (backend services <= 200 lines, controllers <= 150, portal source <= 300, Flutter lib <= 200; specs exempt, extract `-helper.ts` files instead); `backend/openapi.json` freshness (`cd backend && npm run swagger:export`) and regenerated TypeScript/Dart projections; semgrep invariants ratchet (`scripts/semgrep-invariants-ratchet.sh`, finding count may not exceed `.semgrep-baseline`); portal `pnpm --filter @brightpath/portal test`; Flutter `flutter test` with `FLUTTER_SUPPRESS_ANALYTICS=true`. Every guard is proven by a mutation proof (revert the guard, watch the anchor fail, restore, watch it pass) and recorded in `scripts/masterpiece/state.json` with the clause id (`spec_clauses`).

---

## DevSecOps & Supply Chain

**STRIDE per operation group**

| Threat | Scenario | Control |
|---|---|---|
| Spoofing | Someone acknowledges a handover as the recipient | Recipient from session; ack bound to handover id and recipient principal |
| Tampering | Edit disposal or receipt rows to hide loss | Append-only chains, corrections forward, audit events |
| Repudiation | Approver denies disposal approval | Atomic audit with approver, capability, version |
| Information disclosure | Barcode lookup reveals other schools' assets | Leaf-scoped identity; `404` on foreign ids |
| Denial of service | Scan flood after reconnect | Batch size cap, device-sequence uniqueness, throttle class |
| Elevation of privilege | Requester approves own disposal; clerk reverses destruction | Separation-of-duties CHECK and policy; reversal preconditions |

**OWASP API Top 10 / ASVS mapping**

- API1 BOLA on asset/handover/disposal ids.
- API2 Broken authentication: recipient identity from session only.
- API4 Resource consumption: scan batch and report page caps.
- API6 Sensitive business flows: disposal, reversal, receipt are idempotent and approval-gated.
- API7 SSRF: not applicable (no outbound fetch); API10 unsafe consumption: no provider payload trusted.

- OWASP API Top 10 mapping for this feature is given per row; ASVS V4 (access control), V5 (validation), V7 (error handling and logging) and V13 (API) are the controlling chapters.

**SAST / DAST / semgrep:** Semgrep: raw SQL on asset/stock tables requires the tenant predicate; no write to `purchase_orders.payment_status` from asset code; disposal state may not be set to an available value. Baseline must not grow.

**Secrets:** None in payloads; scanner/provider credentials live in the provider-custody lane and rotate under OPS-KEYS-001; never logged.

**Dependencies and SBOM:** No new runtime dependency planned; native barcode plugin (if any) needs licence, maintenance, CVE review and a pinned lockfile entry in the native feature.

**Least privilege:** `service_role` queries carry explicit tenant + leaf + resource predicates; migrations create RLS for non-bypass roles; no `anon` grants.

---

## Code Quality & Consistency

**Layering.** controller (`assets*.controller.ts`, `maintenance-*.controller.ts`, `finance-procurement.controller.ts`) -> service -> helpers (`assets-assignment-cas.helper.ts`, `assets-transfer-execution.helper.ts`, `assets-stores-transaction.helper.ts`, new `asset-handover.helper.ts`, `asset-disposal.helper.ts`, `asset-scan-intent.helper.ts`).

**Reuse (named modules).**

- `assets-assignment-cas.helper.ts` (extend CAS to base custody version)
- `assets-transfer-batch.helper.ts` and `assets-transfer-execution.helper.ts`
- `assets-stores-requisition.helper.ts`, `assets-requisition-transition.helper.ts`
- `finance/requisition-create.helper.ts`, `procurement-organization-scope.helper.ts`
- `maintenance-request-update.helper.ts`
- sync revalidation pattern in `sync-offline-authz.ts` (read, do not edit)

**Naming and errors.** Registered error codes (`RECEIPT_CONFLICT`, `STALE_CUSTODY`, `ACCEPTANCE_MISSING`, `PRECONDITION_FAILED`, `UNSUPPORTED_VERSION`); stage names exactly as in the Blueprint (request, commitment, receipt, identity, custody, assignment).

**File-size caps.** Services <= 200 lines, controllers <= 150: new logic in helpers; do not grow `assets.service.ts`, `assets-stores.service.ts` or `finance-procurement.service.ts`.

**Generated code.** OpenAPI and projections via pinned scripts only.

**Sibling consistency.** Same idempotency, ledger and denial vocabulary as Feature 59; offline results mirror Feature 57 typed per-item results.

---

## UX Content, Design System & Accessibility

**Design system.** MUI v7 `Stepper`/`Table`/`Chip`/`Dialog`/`Alert`; native Material 3 with Cupertino adaptations; no Tailwind; unit and currency always rendered.

**Information architecture.** Assets -> Acquisitions, Assignments, Maintenance, Disposals, Reports; Stock -> Receipts, Advisories. Native: Scan -> Result -> Acknowledge. Ownership and disposal are separate from custody actions.

**Copy and microcopy (plain language, say what to do).**

| Situation | Text |
|---|---|
| Duplicate receipt | This delivery was already recorded on {date}. Nothing changed. |
| Awaiting acknowledgement | Handed to {name}. Waiting for them to confirm. |
| Return blocked | This asset cannot return to service until an independent inspection is recorded. |
| Reversal refused | This asset was destroyed or sold. You can record a correction, but it cannot become available again. |
| Scan result duplicate | Already applied earlier. No change was made. |
| Scan stale | This asset changed hands since you scanned it. Check it and scan again. |

**Localisation / RTL readiness.** School-local time, local units/currencies, translatable strings, logical properties for RTL readiness; long names wrap.

**Responsive and low-bandwidth.** Scan screens work with small payloads (<= 20 KB batch); lists paged; no images by default.

**WCAG 2.2 AA checks and how they are tested.**

| Check | How tested |
|---|---|
| Scanner screen has manual entry alternative and large targets (>= 48 dp) | Flutter widget test with semantics |
| Stage and state chips have text | Axe + visual check |
| Keyboard flow for wizard and dialogs | Vitest + Playwright |
| Results announced to screen readers | TalkBack/NVDA manual pass |
| Contrast >= 4.5:1 | Axe |

---

## Compliance & Data Governance

**Data classes and minimisation.**

| Class | Examples in this feature | Minimisation rule |
|---|---|---|
| Business records | receipts, commitments, disposals, valuation | Retained per accounting/audit schedule |
| Staff references | holder, performer, approver, recipient ids | Ids in logs, names via directory |
| Supplier data | contact persons, tax ids | Business-confidential; minimal fields |
| Device data | device id, sequence, capture time | No location unless the profile requires it |

**Lawful basis and consent.** School as controller for its records; supplier contact persons on a contract basis; no learner data; device identifiers are operational.

**Retention and deletion.** Procurement, disposal and valuation per accounting/audit retention (LB-07-FINANCE, LB-08); scan intents archived after the reconcile window; no hard delete of disposal history.

**Subject access / export.** Staff access/correction via school HR process; business records corrected forward.

**Cross-border transfer.** No provider receives asset data; hosting region per LB-28.

**Processors.** Hosting only (Vercel, Supabase); a future scanner/provider needs a processor agreement.

**Audit trail.** Atomic audit events listed in Security.

All values that need a legal or policy decision are tracked in owner decision LB-08 (legal matrix) and are not invented here.

---

## Documentation & Support

- Swagger for every new operation with examples of each scan result and error code.
- Procurement officer guide: stages, receipt handling, why no payment is implied.
- Asset officer guide: handover, acknowledgement, assignment transitions, disposal and forward correction.
- Maintenance guide: triage, acceptance, return to service.
- Auditor guide: reports, completeness banner, currency separation.
- Runbooks: handover stuck, receipt variance, disposal after restore, scan conflict spike; release notes; support route: school administrator then platform support without content access.

---

## Blueprint Reconciliation

BLUEPRINT.md sections 26.3 (Workflows), 26.4 (Reports) and 26.5 (African Context) describe the acquisition, assignment, maintenance, disposal and replenishment sequences, the report set, the operating-input requirement and the acceptance boundary (lines 7572-7650). Candidates BP-CAND-0757..0765 are `ACCEPTED` future specifications; profile cells `BP_GLOBAL_AC_001..012` remain `PENDING`.

| Requirement | Kind | Candidate(s) | BLUEPRINT.md source | Disposition |
|---|---|---|---|---|
| `BP-BLUEPRINT-0757-001` | control prerequisite | BP-CAND-0757 | L7575 26.3 Workflows | DECISION::BP-BLUEPRINT-0757-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0758-001` | atomic requirement | BP-CAND-0758 | L7580 26.3 Workflows | DECISION::BP-BLUEPRINT-0758-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0759-001` | atomic requirement | BP-CAND-0759 | L7585 26.3 Workflows | DECISION::BP-BLUEPRINT-0759-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0760-001` | atomic requirement | BP-CAND-0760 | L7590 26.3 Workflows | DECISION::BP-BLUEPRINT-0760-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0761-001` | control prerequisite | BP-CAND-0761 | L7596 26.3 Workflows | DECISION::BP-BLUEPRINT-0761-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0762-001` | atomic requirement | BP-CAND-0762 | L7603 26.4 Reports | DECISION::BP-BLUEPRINT-0762-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0763-001` | control prerequisite | BP-CAND-0763 | L7616 26.5 African Context | DECISION::BP-BLUEPRINT-0763-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0764-001` | control prerequisite | BP-CAND-0764 | L7623 26.5 African Context | DECISION::BP-BLUEPRINT-0764-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0765-001` | control prerequisite | BP-CAND-0765 | L7633 26.5 African Context | DECISION::BP-BLUEPRINT-0765-001 / APPROVED_REQUIREMENT (future specification) |

**Contradictions and resolutions**

| # | Blueprint statement | Contradicts | Resolution |
|---|---------------------|-------------|------------|
| 1 | Procurement stages never supply payment settlement (line 7575). | `purchase_orders.payment_status` lives on the order row and finance may update it from procurement flows. | Resolved: payment state is read-only for this feature; settlement belongs to payment rows (disabled in V1). |
| 2 | Assignment is idempotent with acknowledgement (line 7580). | `POST /assets/:id/assign` uses `assigned_to` compare-and-set, no handover id or ack. | Resolved by this feature: handover entity with unique active reservation. |
| 3 | A threshold may not order or pay (line 7596). | No threshold code exists today (`reorder_level` column only). | Kept; advisory only. |
| 4 | Offline barcode/RFID queues only a typed intent (line 7633). | Release profile: online-only portal, offline rows disabled (list C); `POST /sync/:table` is a generic table envelope. | Resolved by scope and cross-reference: disabled in V1; scan intents are a separate typed operation; generic envelope is Feature 57's concern. |
| 5 | Disposal evidence includes transfer/sale/donation/destruction documents. | OWNER-FILE-001: no uploads in release 1. | OPEN: typed evidence reference until files ship; decision ids OWNER-FILE-001, `D3-FILE-FORMATS`. |
| 6 | Asset reports show exact cohorts and currencies. | `/assets/stats/overview` and finance totals may aggregate without cohort/currency. | Resolved: report operations return cohort, completeness and per-currency partitions. |
| 7 | Reversal only when preconditions allow. | None; consistent with PRODUCT_SPEC. | Kept; precondition checks defined in D2 helper. |

---

## Acceptance Criteria (Gherkin)

### US-58.1 — Acquire assets and stock through separate stages

#### Scenario: Partial or duplicate delivery is recorded without implying payment
*Acceptance criteria:* BP-BLUEPRINT-0757-AC-001

*   **Given** an approved purchase commitment of 20 units
*   **And** the delivery arrives as 12 units, then the same delivery note is received again, then a later delivery of 10 units arrives when only 8 remain on the commitment
*   **When** the first delivery is inspected and recorded
*   **And** the duplicate is received
*   **And** the excess delivery is inspected and recorded
*   **Then** exact accepted and refused units with original references are retained, so the 2 units above the commitment are recorded as refused (or as accepted-excess where the school policy says so) with a reason, and the commitment itself is unchanged
*   **And** the duplicate returns the same receipt
*   **And** the procurement request is not treated as settled payment or complete acquisition
*   **And** the request, commitment, receipt, identity, custody and assignment stages remain separate

#### Scenario: A threshold crossing yields only an advisory
*Acceptance criteria:* BP-BLUEPRINT-0761-AC-001

*   **Given** purchasing and payment capabilities are disabled
*   **And** a stock projection crosses an approved replenishment threshold
*   **When** the threshold is crossed
*   **And** a partial or duplicate receipt later arrives for the same source version
*   **Then** only the approved advisory is emitted and no order or charge is created
*   **And** a separately authorized purchase may proceed afterwards
*   **And** the receipts reconcile the same movement and source version

---

### US-58.2 — Assign and hand over assets exactly once

#### Scenario: Concurrent assignment and a lost acknowledgement allocate one asset
*Acceptance criteria:* BP-BLUEPRINT-0758-AC-001

*   **Given** an available asset with current base custody version 7
*   **And** two staff members assign it at the same moment
*   **When** both requests run and the receiver loses the acknowledgement response
*   **And** revocation, loss, return and reassignment are then exercised
*   **Then** exactly one custody reservation exists and the other request gets a conflict
*   **And** the same handover identity reconciles the missing acknowledgement
*   **And** each later transition appends an attributable state or an explicit pending/conflict state
*   **And** no second asset is allocated

---

### US-58.3 — Triage faults and return to service only after acceptance

#### Scenario: A fault resolution without inspection keeps the asset out of service
*Acceptance criteria:* BP-BLUEPRINT-0759-AC-001

*   **Given** a fault that has been triaged and the asset placed out of service
*   **And** an authorized work order with parts, cost and evidence
*   **When** fault resolution is recorded without the required independent safety inspection
*   **And** later a valid independent acceptance is recorded
*   **Then** the asset stays out of service and a provider timeout cannot return it
*   **And** valid acceptance updates the exact condition and custody version
*   **And** fault history is not erased

---

### US-58.4 — Dispose of assets with approvals and truthful corrections

#### Scenario: A permitted disposal needs review, approval and evidence; refusals leave history
*Acceptance criteria:* BP-BLUEPRINT-0760-AC-001

*   **Given** a disposal candidate whose valuation, data and safety review are current
*   **And** a requester and an independent approver per the separation-of-duties rule
*   **When** disposal is requested without approval
*   **And** it is approved and the actual transfer, sale, donation or destruction evidence and accounting reconciliation are recorded
*   **Then** missing approval denies the effect and history remains
*   **And** the approved disposal retains evidence and reconciliation
*   **And** irreversible destruction cannot be undone into fictitious available stock
*   **And** the mistaken-entry reversal leg and the forward-correction leg of this criterion are exercised by the two `BP-BLUEPRINT-0760-FRESH026` scenarios below, each with its own anchors

#### Scenario: A mistaken disposal is reversed only when custody is recoverable
*Acceptance criteria:* BP-BLUEPRINT-0760-FRESH026-AC-001

*   **Given** a disposal entered by mistake for an asset whose current verified custody is recoverable
*   **When** an authorized actor reverses the disposal
*   **Then** only the authorized reversal and the corresponding accounting correction are appended
*   **And** every original fact is preserved

#### Scenario: Irreversible disposals get forward corrections only
*Acceptance criteria:* BP-BLUEPRINT-0760-FRESH026-AC-002

*   **Given** an asset destroyed or sold irreversibly with evidence
*   **And** a wrong classification or value on the disposal
*   **When** a correction is requested
*   **And** a reversal is requested without current factual, legal and accounting preconditions
*   **Then** the asset remains physically disposed and unavailable
*   **And** a forward correction with truthful custody and accounting lineage is appended with no fabricated return
*   **And** the reversal is refused

---

### US-58.5 — Report exact cohorts and require real operating inputs

#### Scenario: Reports keep disposed and missing assets and separate currencies
*Acceptance criteria:* BP-BLUEPRINT-0762-AC-001

*   **Given** a school with disposed and missing assets and costs in two currencies
*   **When** the as-of register and valuation reports are produced
*   **And** an unauthorized identity field is requested
*   **Then** disposed and missing states and exact cohorts are retained without silent drops
*   **And** currencies are not summed
*   **And** missing rows and source versions are explicit
*   **And** the unauthorized identity field is denied

#### Scenario: Class activation needs real inputs and a scan never proves custody
*Acceptance criteria:* BP-BLUEPRINT-0763-AC-001

*   **Given** an asset class awaiting activation
*   **And** barcode or RFID scanners are available
*   **When** activation is attempted without device/network, lead-time, power, unit/currency, procurement/accounting and safety inputs
*   **And** a barcode is scanned at an unverified location
*   **Then** the dependent operation is blocked with the missing inputs named
*   **And** the scan is recorded as an identity hint only
*   **And** custody still requires authorized counts, variance review and attributable handover

---

### US-58.6 — Verify races and accept only typed offline asset intents

#### Scenario: Races, stock math, lost responses and disposal recovery are verified per class
*Acceptance criteria:* BP-BLUEPRINT-0764-AC-001

*   **Given** two tenants, two schools, several currencies, lots and expiry classes, each with its own enabled class
*   **When** the verification matrix below is exercised for each enabled class
*   **Then** scope and identity conflicts deny and preserve one authorized reservation or handover
*   **And** quantity, unit, expiry and duplicate conflicts apply only the permitted signed movement and refuse invalid or stale evidence without rewriting counts
*   **And** lost provider or handover responses keep the same indeterminate identity
*   **And** multi-currency cohorts, disposal reversal limits and restore mismatches signal and recover by forward correction
*   **And** one class's passing evidence never releases another class

    **Examples:**

    | Case | Probe | Expected outcome |
    |---|---|---|
    | Direct-object / scope | two tenants and two schools; reused barcode/serial; assignment vs transfer race on stale custody | deny wrong scope or conflicting identity; one reservation/handover; signal conflict |
    | Stock math | partial receipt, negative stock, unit mixing, lot expiry, duplicate offline scan | only exact signed movement applies; quarantine or authorized variance correction |
    | Lost response | lose provider or handover response; offer quarantined evidence | same indeterminate identity; unusable evidence denied; reconcile before another effect |
    | Disposal / currency / backup | correct or reverse disposal; multi-currency report; restore a backup | no resurrected inventory; currency-separated cohorts; forward correction |
    | Per class | each enabled class separately | own custody, accounting, safety, expiry, privacy and offline evidence required |

#### Scenario: Offline scans replay as typed intents and never become authority
*Acceptance criteria:* BP-BLUEPRINT-0765-AC-001

*   **Given** a native device captured an offline barcode before custody changed
*   **And** a bounded allowlisted intent with principal, tenant, school, asset, base version, device sequence, unit/quantity and capture time
*   **When** the same scan is replayed twice after the custody change
*   **And** the device reaches the encrypted-capacity limit, loses its key, switches user or is lost
*   **Then** the server returns `DUPLICATE` or `CONFLICT` and never treats the scan as fresh ownership or stock authority
*   **And** encrypted capacity, key/schema/corruption, logout/switch/revocation and device-loss behaviour follow the declared descriptor
*   **And** an indeterminate receipt reconciles against the original intent

*Anchor scope:* the D2-D5 anchors for this scenario prove the server contract (revalidation of current custody, typed `APPLIED`/`DUPLICATE`/`CONFLICT`/`STALE_CUSTODY` results, no secret in the payload, indeterminate-receipt reconciliation). The device-side halves (encrypted capacity, key/schema/corruption, logout/switch/revocation, device loss) are proven by Features 25, 27 and 28; this criterion is not VERIFIED until both halves pass.

---

---

## Test Coverage Map

This map has 55 rows: each of the 11 PRODUCT_SPEC acceptance-criterion entries (ac_map) appears once per graph task D1..D5, exactly matching `features/anchors/BPB-ASSET-STOCK-JOURNEYS.json`. D1 rows are `SPEC-CASE requirement-trace` (specification task). D2 rows are policy-helper cases, D3 rows are service/domain cases, D4 rows are controller/DTO or surface cases, D5 rows are acceptance cases. "Case status" says whether the named case already exists in the live repository ("existing case") or must be written ("new case, declared file" = added to an already declared spec file; "new case, new file" = the file itself is new and listed under `new_paths`). No test in the live repository was found that fully proves a criterion unless a row says "existing case".

| Scenario | Task | Requirement | AC | Executable anchor | Case status |
|----------|------|-------------|----|-------------------|-------------|
| Partial or duplicate delivery is recorded without implying payment | D1 | `BP-BLUEPRINT-0757-001` | `BP-BLUEPRINT-0757-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Concurrent assignment and a lost acknowledgement allocate one asset | D1 | `BP-BLUEPRINT-0758-001` | `BP-BLUEPRINT-0758-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| A fault resolution without inspection keeps the asset out of service | D1 | `BP-BLUEPRINT-0759-001` | `BP-BLUEPRINT-0759-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| A permitted disposal needs review, approval and evidence; refusals leave history | D1 | `BP-BLUEPRINT-0760-001` | `BP-BLUEPRINT-0760-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| A mistaken disposal is reversed only when custody is recoverable | D1 | `BP-BLUEPRINT-0760-001` | `BP-BLUEPRINT-0760-FRESH026-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Irreversible disposals get forward corrections only | D1 | `BP-BLUEPRINT-0760-001` | `BP-BLUEPRINT-0760-FRESH026-AC-002` | `SPEC-CASE requirement-trace` | spec trace |
| A threshold crossing yields only an advisory | D1 | `BP-BLUEPRINT-0761-001` | `BP-BLUEPRINT-0761-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Reports keep disposed and missing assets and separate currencies | D1 | `BP-BLUEPRINT-0762-001` | `BP-BLUEPRINT-0762-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Class activation needs real inputs and a scan never proves custody | D1 | `BP-BLUEPRINT-0763-001` | `BP-BLUEPRINT-0763-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Races, stock math, lost responses and disposal recovery are verified per class | D1 | `BP-BLUEPRINT-0764-001` | `BP-BLUEPRINT-0764-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Offline scans replay as typed intents and never become authority | D1 | `BP-BLUEPRINT-0765-001` | `BP-BLUEPRINT-0765-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Partial or duplicate delivery is recorded without implying payment | D2 | `BP-BLUEPRINT-0757-001` | `BP-BLUEPRINT-0757-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-journeys-policy-helper.spec.ts::graph asset-stock-journeys policy BP-BLUEPRINT-0757-AC-001: Partial or duplicate delivery is recorded without implying payment` | new case, new file |
| Concurrent assignment and a lost acknowledgement allocate one asset | D2 | `BP-BLUEPRINT-0758-001` | `BP-BLUEPRINT-0758-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-journeys-policy-helper.spec.ts::graph asset-stock-journeys policy BP-BLUEPRINT-0758-AC-001: Concurrent assignment and a lost acknowledgement allocate one asset` | new case, new file |
| A fault resolution without inspection keeps the asset out of service | D2 | `BP-BLUEPRINT-0759-001` | `BP-BLUEPRINT-0759-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-journeys-policy-helper.spec.ts::graph asset-stock-journeys policy BP-BLUEPRINT-0759-AC-001: A fault resolution without inspection keeps the asset out of service` | new case, new file |
| A permitted disposal needs review, approval and evidence; refusals leave history | D2 | `BP-BLUEPRINT-0760-001` | `BP-BLUEPRINT-0760-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-journeys-policy-helper.spec.ts::graph asset-stock-journeys policy BP-BLUEPRINT-0760-AC-001: A permitted disposal needs review, approval and evidence; refusals leave history` | new case, new file |
| A mistaken disposal is reversed only when custody is recoverable | D2 | `BP-BLUEPRINT-0760-001` | `BP-BLUEPRINT-0760-FRESH026-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-journeys-policy-helper.spec.ts::graph asset-stock-journeys policy BP-BLUEPRINT-0760-FRESH026-AC-001: A mistaken disposal is reversed only when custody is recoverable` | new case, new file |
| Irreversible disposals get forward corrections only | D2 | `BP-BLUEPRINT-0760-001` | `BP-BLUEPRINT-0760-FRESH026-AC-002` | `JEST-CASE backend/src/common/graph-asset-stock-journeys-policy-helper.spec.ts::graph asset-stock-journeys policy BP-BLUEPRINT-0760-FRESH026-AC-002: Irreversible disposals get forward corrections only` | new case, new file |
| A threshold crossing yields only an advisory | D2 | `BP-BLUEPRINT-0761-001` | `BP-BLUEPRINT-0761-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-journeys-policy-helper.spec.ts::graph asset-stock-journeys policy BP-BLUEPRINT-0761-AC-001: A threshold crossing yields only an advisory` | new case, new file |
| Reports keep disposed and missing assets and separate currencies | D2 | `BP-BLUEPRINT-0762-001` | `BP-BLUEPRINT-0762-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-journeys-policy-helper.spec.ts::graph asset-stock-journeys policy BP-BLUEPRINT-0762-AC-001: Reports keep disposed and missing assets and separate currencies` | new case, new file |
| Class activation needs real inputs and a scan never proves custody | D2 | `BP-BLUEPRINT-0763-001` | `BP-BLUEPRINT-0763-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-journeys-policy-helper.spec.ts::graph asset-stock-journeys policy BP-BLUEPRINT-0763-AC-001: Class activation needs real inputs and a scan never proves custody` | new case, new file |
| Races, stock math, lost responses and disposal recovery are verified per class | D2 | `BP-BLUEPRINT-0764-001` | `BP-BLUEPRINT-0764-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-journeys-policy-helper.spec.ts::graph asset-stock-journeys policy BP-BLUEPRINT-0764-AC-001: Races, stock math, lost responses and disposal recovery are verified per class` | new case, new file |
| Offline scans replay as typed intents and never become authority | D2 | `BP-BLUEPRINT-0765-001` | `BP-BLUEPRINT-0765-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-journeys-policy-helper.spec.ts::graph asset-stock-journeys policy BP-BLUEPRINT-0765-AC-001: Offline scans replay as typed intents and never become authority` | new case, new file |
| Partial or duplicate delivery is recorded without implying payment | D3 | `BP-BLUEPRINT-0757-001` | `BP-BLUEPRINT-0757-AC-001` | `JEST-CASE backend/src/finance/finance-procurement.service.spec.ts::BP-BLUEPRINT-0757-001 BP-BLUEPRINT-0757-AC-001: Partial or duplicate delivery is recorded without implying payment` | new case, declared file |
| Concurrent assignment and a lost acknowledgement allocate one asset | D3 | `BP-BLUEPRINT-0758-001` | `BP-BLUEPRINT-0758-AC-001` | `JEST-CASE backend/src/assets/assets.service.spec.ts::BP-BLUEPRINT-0758-001 BP-BLUEPRINT-0758-AC-001: Concurrent assignment and a lost acknowledgement allocate one asset` | new case, declared file |
| A fault resolution without inspection keeps the asset out of service | D3 | `BP-BLUEPRINT-0759-001` | `BP-BLUEPRINT-0759-AC-001` | `JEST-CASE backend/src/maintenance/maintenance-requests.service.spec.ts::BP-BLUEPRINT-0759-001 BP-BLUEPRINT-0759-AC-001: A fault resolution without inspection keeps the asset out of service` | new case, declared file |
| A permitted disposal needs review, approval and evidence; refusals leave history | D3 | `BP-BLUEPRINT-0760-001` | `BP-BLUEPRINT-0760-AC-001` | `JEST-CASE backend/src/assets/assets.service.spec.ts::BP-BLUEPRINT-0760-001 BP-BLUEPRINT-0760-AC-001: A permitted disposal needs review, approval and evidence; refusals leave history` | new case, declared file |
| A mistaken disposal is reversed only when custody is recoverable | D3 | `BP-BLUEPRINT-0760-001` | `BP-BLUEPRINT-0760-FRESH026-AC-001` | `JEST-CASE backend/src/assets/assets.service.spec.ts::BP-BLUEPRINT-0760-001 BP-BLUEPRINT-0760-FRESH026-AC-001: A mistaken disposal is reversed only when custody is recoverable` | new case, declared file |
| Irreversible disposals get forward corrections only | D3 | `BP-BLUEPRINT-0760-001` | `BP-BLUEPRINT-0760-FRESH026-AC-002` | `JEST-CASE backend/src/assets/assets.service.spec.ts::BP-BLUEPRINT-0760-001 BP-BLUEPRINT-0760-FRESH026-AC-002: Irreversible disposals get forward corrections only` | new case, declared file |
| A threshold crossing yields only an advisory | D3 | `BP-BLUEPRINT-0761-001` | `BP-BLUEPRINT-0761-AC-001` | `JEST-CASE backend/src/assets/assets-stores.service.spec.ts::BP-BLUEPRINT-0761-001 BP-BLUEPRINT-0761-AC-001: A threshold crossing yields only an advisory` | new case, declared file |
| Reports keep disposed and missing assets and separate currencies | D3 | `BP-BLUEPRINT-0762-001` | `BP-BLUEPRINT-0762-AC-001` | `JEST-CASE backend/src/assets/asset-inventory.service.spec.ts::BP-BLUEPRINT-0762-001 BP-BLUEPRINT-0762-AC-001: Reports keep disposed and missing assets and separate currencies` | new case, declared file |
| Class activation needs real inputs and a scan never proves custody | D3 | `BP-BLUEPRINT-0763-001` | `BP-BLUEPRINT-0763-AC-001` | `JEST-CASE backend/src/assets/assets.service.spec.ts::BP-BLUEPRINT-0763-001 BP-BLUEPRINT-0763-AC-001: Class activation needs real inputs and a scan never proves custody` | new case, declared file |
| Races, stock math, lost responses and disposal recovery are verified per class | D3 | `BP-BLUEPRINT-0764-001` | `BP-BLUEPRINT-0764-AC-001` | `JEST-CASE backend/src/assets/assets-stores-transaction.helper.spec.ts::BP-BLUEPRINT-0764-001 BP-BLUEPRINT-0764-AC-001: Races, stock math, lost responses and disposal recovery are verified per class` | new case, declared file |
| Offline scans replay as typed intents and never become authority | D3 | `BP-BLUEPRINT-0765-001` | `BP-BLUEPRINT-0765-AC-001` | `JEST-CASE backend/src/assets/assets.service.spec.ts::BP-BLUEPRINT-0765-001 BP-BLUEPRINT-0765-AC-001: Offline scans replay as typed intents and never become authority` | new case, declared file |
| Partial or duplicate delivery is recorded without implying payment | D4 | `BP-BLUEPRINT-0757-001` | `BP-BLUEPRINT-0757-AC-001` | `JEST-CASE backend/src/finance/finance-procurement.controller.spec.ts::BP-BLUEPRINT-0757-001 BP-BLUEPRINT-0757-AC-001: Partial or duplicate delivery is recorded without implying payment` | new case, declared file |
| Concurrent assignment and a lost acknowledgement allocate one asset | D4 | `BP-BLUEPRINT-0758-001` | `BP-BLUEPRINT-0758-AC-001` | `JEST-CASE backend/src/assets/assets.controller.spec.ts::BP-BLUEPRINT-0758-001 BP-BLUEPRINT-0758-AC-001: Concurrent assignment and a lost acknowledgement allocate one asset` | new case, declared file |
| A fault resolution without inspection keeps the asset out of service | D4 | `BP-BLUEPRINT-0759-001` | `BP-BLUEPRINT-0759-AC-001` | `JEST-CASE backend/src/maintenance/maintenance-requests.controller.spec.ts::BP-BLUEPRINT-0759-001 BP-BLUEPRINT-0759-AC-001: A fault resolution without inspection keeps the asset out of service` | new case, declared file |
| A permitted disposal needs review, approval and evidence; refusals leave history | D4 | `BP-BLUEPRINT-0760-001` | `BP-BLUEPRINT-0760-AC-001` | `JEST-CASE backend/src/assets/assets.controller.spec.ts::BP-BLUEPRINT-0760-001 BP-BLUEPRINT-0760-AC-001: A permitted disposal needs review, approval and evidence; refusals leave history` | new case, declared file |
| A mistaken disposal is reversed only when custody is recoverable | D4 | `BP-BLUEPRINT-0760-001` | `BP-BLUEPRINT-0760-FRESH026-AC-001` | `JEST-CASE backend/src/assets/assets.controller.spec.ts::BP-BLUEPRINT-0760-001 BP-BLUEPRINT-0760-FRESH026-AC-001: A mistaken disposal is reversed only when custody is recoverable` | new case, declared file |
| Irreversible disposals get forward corrections only | D4 | `BP-BLUEPRINT-0760-001` | `BP-BLUEPRINT-0760-FRESH026-AC-002` | `JEST-CASE backend/src/assets/assets.controller.spec.ts::BP-BLUEPRINT-0760-001 BP-BLUEPRINT-0760-FRESH026-AC-002: Irreversible disposals get forward corrections only` | new case, declared file |
| A threshold crossing yields only an advisory | D4 | `BP-BLUEPRINT-0761-001` | `BP-BLUEPRINT-0761-AC-001` | `JEST-CASE backend/src/assets/assets-stores.controller.spec.ts::BP-BLUEPRINT-0761-001 BP-BLUEPRINT-0761-AC-001: A threshold crossing yields only an advisory` | new case, declared file |
| Reports keep disposed and missing assets and separate currencies | D4 | `BP-BLUEPRINT-0762-001` | `BP-BLUEPRINT-0762-AC-001` | `JEST-CASE backend/src/assets/asset-inventory.controller.spec.ts::BP-BLUEPRINT-0762-001 BP-BLUEPRINT-0762-AC-001: Reports keep disposed and missing assets and separate currencies` | new case, declared file |
| Class activation needs real inputs and a scan never proves custody | D4 | `BP-BLUEPRINT-0763-001` | `BP-BLUEPRINT-0763-AC-001` | `JEST-CASE backend/src/assets/asset-categories.controller.spec.ts::BP-BLUEPRINT-0763-001 BP-BLUEPRINT-0763-AC-001: Class activation needs real inputs and a scan never proves custody` | new case, declared file |
| Races, stock math, lost responses and disposal recovery are verified per class | D4 | `BP-BLUEPRINT-0764-001` | `BP-BLUEPRINT-0764-AC-001` | `JEST-CASE backend/src/assets/assets-stores.controller.spec.ts::BP-BLUEPRINT-0764-001 BP-BLUEPRINT-0764-AC-001: Races, stock math, lost responses and disposal recovery are verified per class` | new case, declared file |
| Offline scans replay as typed intents and never become authority | D4 | `BP-BLUEPRINT-0765-001` | `BP-BLUEPRINT-0765-AC-001` | `JEST-CASE backend/src/assets/assets.controller.spec.ts::BP-BLUEPRINT-0765-001 BP-BLUEPRINT-0765-AC-001: Offline scans replay as typed intents and never become authority` | new case, declared file |
| Partial or duplicate delivery is recorded without implying payment | D5 | `BP-BLUEPRINT-0757-001` | `BP-BLUEPRINT-0757-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-journeys-acceptance.spec.ts::graph asset-stock-journeys acceptance BP-BLUEPRINT-0757-AC-001: Partial or duplicate delivery is recorded without implying payment` | new case, new file |
| Concurrent assignment and a lost acknowledgement allocate one asset | D5 | `BP-BLUEPRINT-0758-001` | `BP-BLUEPRINT-0758-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-journeys-acceptance.spec.ts::graph asset-stock-journeys acceptance BP-BLUEPRINT-0758-AC-001: Concurrent assignment and a lost acknowledgement allocate one asset` | new case, new file |
| A fault resolution without inspection keeps the asset out of service | D5 | `BP-BLUEPRINT-0759-001` | `BP-BLUEPRINT-0759-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-journeys-acceptance.spec.ts::graph asset-stock-journeys acceptance BP-BLUEPRINT-0759-AC-001: A fault resolution without inspection keeps the asset out of service` | new case, new file |
| A permitted disposal needs review, approval and evidence; refusals leave history | D5 | `BP-BLUEPRINT-0760-001` | `BP-BLUEPRINT-0760-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-journeys-acceptance.spec.ts::graph asset-stock-journeys acceptance BP-BLUEPRINT-0760-AC-001: A permitted disposal needs review, approval and evidence; refusals leave history` | new case, new file |
| A mistaken disposal is reversed only when custody is recoverable | D5 | `BP-BLUEPRINT-0760-001` | `BP-BLUEPRINT-0760-FRESH026-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-journeys-acceptance.spec.ts::graph asset-stock-journeys acceptance BP-BLUEPRINT-0760-FRESH026-AC-001: A mistaken disposal is reversed only when custody is recoverable` | new case, new file |
| Irreversible disposals get forward corrections only | D5 | `BP-BLUEPRINT-0760-001` | `BP-BLUEPRINT-0760-FRESH026-AC-002` | `JEST-CASE backend/src/common/graph-asset-stock-journeys-acceptance.spec.ts::graph asset-stock-journeys acceptance BP-BLUEPRINT-0760-FRESH026-AC-002: Irreversible disposals get forward corrections only` | new case, new file |
| A threshold crossing yields only an advisory | D5 | `BP-BLUEPRINT-0761-001` | `BP-BLUEPRINT-0761-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-journeys-acceptance.spec.ts::graph asset-stock-journeys acceptance BP-BLUEPRINT-0761-AC-001: A threshold crossing yields only an advisory` | new case, new file |
| Reports keep disposed and missing assets and separate currencies | D5 | `BP-BLUEPRINT-0762-001` | `BP-BLUEPRINT-0762-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-journeys-acceptance.spec.ts::graph asset-stock-journeys acceptance BP-BLUEPRINT-0762-AC-001: Reports keep disposed and missing assets and separate currencies` | new case, new file |
| Class activation needs real inputs and a scan never proves custody | D5 | `BP-BLUEPRINT-0763-001` | `BP-BLUEPRINT-0763-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-journeys-acceptance.spec.ts::graph asset-stock-journeys acceptance BP-BLUEPRINT-0763-AC-001: Class activation needs real inputs and a scan never proves custody` | new case, new file |
| Races, stock math, lost responses and disposal recovery are verified per class | D5 | `BP-BLUEPRINT-0764-001` | `BP-BLUEPRINT-0764-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-journeys-acceptance.spec.ts::graph asset-stock-journeys acceptance BP-BLUEPRINT-0764-AC-001: Races, stock math, lost responses and disposal recovery are verified per class` | new case, new file |
| Offline scans replay as typed intents and never become authority | D5 | `BP-BLUEPRINT-0765-001` | `BP-BLUEPRINT-0765-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-journeys-acceptance.spec.ts::graph asset-stock-journeys acceptance BP-BLUEPRINT-0765-AC-001: Offline scans replay as typed intents and never become authority` | new case, new file |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 58 (BPB-ASSET-STOCK-JOURNEYS) from @features/feature-58-asset-stock-journeys.md on branch `feature/58-asset-stock-journeys`.

Scope: D2 policy helpers (acquisition stage machine, handover single-reservation rule, disposal reversal preconditions, scan-intent revalidation), D3 services over assets, maintenance and finance procurement, D4 controllers/DTOs and portal views, D5 acceptance. Do not couple procurement to payment, do not add ordering endpoints, do not let any path make a disposed asset available.

Map every Gherkin scenario in the Test Coverage Map to its anchor in features/anchors/BPB-ASSET-STOCK-JOURNEYS.json; a case marked "new" is written in the named declared file (or the listed new path) with exactly the anchor case name.
Order: migrations and Prisma schema -> DTOs and policy helpers (D2) -> services (D3) -> controllers, portal and native surfaces (D4) -> acceptance cases (D5).
Run the canonical backend verification (docker info first, then `node scripts/canonical-backend-verification.mjs run` and `check`), regenerate backend/openapi.json plus the TypeScript and Dart projections through the pinned scripts, and update the living reference docs named in this file.
Do not implement behavior that is not in this spec. A disabled row must have no reachable success path in the active release profile.
```

**Reference updates for this feature:** `docs/architecture/ROUTE_CLASSIFICATION.md`, `docs/architecture/RBAC.md` (stage capabilities), `backend/openapi.json` and generated clients, `docs/architecture/specs/UX_SPEC.md` (handover and scanner states).

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-ASSET-STOCK-JOURNEYS.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-ASSET-STOCK-JOURNEYS`: `backend/src/assets/asset-stock-journeys.controller.ts`, `backend/src/assets/asset-stock-journeys.helper.ts`, `backend/src/assets/dto/asset-stock-journeys.dto.ts`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check (`CANONICAL-SPECIFICATION-V1` for D1, `CANONICAL-BACKEND-V1` or the surface recipe for D2-D5)
- [ ] migrations applied and reversible; Prisma schema, `backend/openapi.json` and generated TypeScript/Dart clients regenerated through the pinned scripts and the whole diff reviewed
- [ ] isolation / authorization negative tests pass (cross-tenant, cross-school, cross-resource, stale-grant, group-root-without-leaf)
- [ ] UX states (loading, empty, error, offline/online-only, denied) and accessibility verified on the surfaces this feature touches; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated and no surface claims a row the active profile has not enabled
- [ ] concurrency test (50 parallel assignments of one asset) yields one reservation
- [ ] database test: a disposed asset cannot transition to an available state
- [ ] receipt replay test proves `purchase_orders.payment_status` is never written
- [ ] scan batch replay test proves balances unchanged on `DUPLICATE`
- [ ] legacy custody/quantity writers (`assign`, `unassign`, `transfer`, `DELETE /assets/:id`, custody fields on `PATCH`) delegate or answer disabled, proved by a route-inventory test
- [ ] scan-intent batch cap (100 items, 20 KB) and provisional rate limits enforced with shared fail-closed counters

---

## Out of Scope

- Ledger, custody, valuation and maintenance entity design: [Feature 59 — Asset and Stock Model](feature-59-asset-stock-model.md).
- Offline envelope, cursors, repair and typed results: [Feature 57 — API Sync](feature-57-api-sync.md); native queue, storage and recovery: [Feature 25](feature-25-native-offline-journeys.md), [Feature 27](feature-27-offline-boundaries.md), [Feature 28](feature-28-offline-recovery.md).
- Payment settlement, supplier payment and accounting journals: finance/payment features.
- Medical, laboratory, food and hazardous stock rules: specialist features.
- Attachments and evidence uploads: file lifecycle (OWNER-FILE-001).
- Fleet, library and ICT inventory: their `BP-DEPT-*` families.
- Autonomous reordering or supplier integration: not specified.

---

## Release Status

| Row | State |
|-----|-------|
| `BP-BLUEPRINT-0757-001` .. `0765-001` | Not in list A, B or C of `FIRST_SCHOOL_PORTAL_V1`; asset family is a full-scope proposal. Disabled; routes absent or denied. |
| FR-016 stock/expiry alerts (`asset.alert.list`, O-58-8) | Backend built and row-proven; disabled in `FIRST_SCHOOL_PORTAL_V1` until a signed profile lists `asset.alert.list`. No portal activation, notification job, ordering or payment effect. |
| Waiting on owner decisions | Approval thresholds and accounting treatment (LB-07-FINANCE), hardware/scanner inputs (BP-BLUEPRINT-0763), files for evidence (OWNER-FILE-001), native offline admission (LB-18 reversal). |
| Post-launch | Acquisition and assignment first (ordinary furniture), then maintenance and disposal, then reports; offline scanning last. |

**Activation blockers from the register (generated).** 9 of the 9 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer for this feature:

**1. Specification integrity** - evidence that this spec is the correct, current, complete-enough expression of the intended outcome, and what would prove it wrong.

- PRODUCT_SPEC `BP-BLUEPRINT-0757..0765-001` follow BLUEPRINT.md 26.3-26.5 (lines 7572-7650); the 0764 acceptance boundary enumerates the race and recovery cases tested here.
- Live code was read: assignment CAS on `assigned_to`, procurement `payment_status` on the order row, no threshold code, no scan-intent contract, generic `POST /sync/:table`; each gap is mapped to a clause.
- Release profile and OWNER-FILE-001/LB-18 mean evidence files and offline queues are unavailable in release 1; the spec states typed references and online-only for the portal.

*Falsifiers (any of these returns the work to the earliest affected phase and repairs the clause before code is made green):*

- A school buys assets via a process where commitment and payment are inseparable (prepayment) - then stage rules need a profile variant.
- Scanner hardware is unavailable at the first adopter, making 0765 moot for that profile.
- Counsel requires disposal approvals by an external body.
- A restore test shows backups can resurrect disposed assets despite reconciliation.

**2. Implementation conformance** - requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control:

| Requirement | AC | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|---|---|---|---|---|---|---|
| `BP-BLUEPRINT-0757-001` | `BP-BLUEPRINT-0757-AC-001` | DECISION::BP-BLUEPRINT-0757-001 | PRODUCT-D2..D5-BPB-ASSET-STOCK-JOURNEYS | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | custody_ack_age, receipt_variance, maintenance_safety_hold and offline_scan_conflict | Retain original movement and acknowledgement identity, reconcile physical custody, stop unsafe service and append approved transfer/return/disposal correction. |
| `BP-BLUEPRINT-0758-001` | `BP-BLUEPRINT-0758-AC-001` | DECISION::BP-BLUEPRINT-0758-001 | PRODUCT-D2..D5-BPB-ASSET-STOCK-JOURNEYS | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | custody_ack_age, receipt_variance, maintenance_safety_hold and offline_scan_conflict | Retain original movement and acknowledgement identity, reconcile physical custody, stop unsafe service and append approved transfer/return/disposal correction. |
| `BP-BLUEPRINT-0759-001` | `BP-BLUEPRINT-0759-AC-001` | DECISION::BP-BLUEPRINT-0759-001 | PRODUCT-D2..D5-BPB-ASSET-STOCK-JOURNEYS | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | custody_ack_age, receipt_variance, maintenance_safety_hold and offline_scan_conflict | Retain original movement and acknowledgement identity, reconcile physical custody, stop unsafe service and append approved transfer/return/disposal correction. |
| `BP-BLUEPRINT-0760-001` | `BP-BLUEPRINT-0760-AC-001`, `BP-BLUEPRINT-0760-FRESH026-AC-001`, `BP-BLUEPRINT-0760-FRESH026-AC-002` | DECISION::BP-BLUEPRINT-0760-001 | PRODUCT-D2..D5-BPB-ASSET-STOCK-JOURNEYS | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | custody_ack_age, receipt_variance, maintenance_safety_hold and offline_scan_conflict | Retain original movement and acknowledgement identity, reconcile physical custody, stop unsafe service and append approved transfer/return/disposal correction. |
| `BP-BLUEPRINT-0761-001` | `BP-BLUEPRINT-0761-AC-001` | DECISION::BP-BLUEPRINT-0761-001 | PRODUCT-D2..D5-BPB-ASSET-STOCK-JOURNEYS | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | custody_ack_age, receipt_variance, maintenance_safety_hold and offline_scan_conflict | Retain original movement and acknowledgement identity, reconcile physical custody, stop unsafe service and append approved transfer/return/disposal correction. |
| `BP-BLUEPRINT-0762-001` | `BP-BLUEPRINT-0762-AC-001` | DECISION::BP-BLUEPRINT-0762-001 | PRODUCT-D2..D5-BPB-ASSET-STOCK-JOURNEYS | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | custody_ack_age, receipt_variance, maintenance_safety_hold and offline_scan_conflict | Retain original movement and acknowledgement identity, reconcile physical custody, stop unsafe service and append approved transfer/return/disposal correction. |
| `BP-BLUEPRINT-0763-001` | `BP-BLUEPRINT-0763-AC-001` | DECISION::BP-BLUEPRINT-0763-001 | PRODUCT-D2..D5-BPB-ASSET-STOCK-JOURNEYS | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | custody_ack_age, receipt_variance, maintenance_safety_hold and offline_scan_conflict | Retain original movement and acknowledgement identity, reconcile physical custody, stop unsafe service and append approved transfer/return/disposal correction. |
| `BP-BLUEPRINT-0764-001` | `BP-BLUEPRINT-0764-AC-001` | DECISION::BP-BLUEPRINT-0764-001 | PRODUCT-D2..D5-BPB-ASSET-STOCK-JOURNEYS | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | custody_ack_age, receipt_variance, maintenance_safety_hold and offline_scan_conflict | Retain original movement and acknowledgement identity, reconcile physical custody, stop unsafe service and append approved transfer/return/disposal correction. |
| `BP-BLUEPRINT-0765-001` | `BP-BLUEPRINT-0765-AC-001` | DECISION::BP-BLUEPRINT-0765-001 | PRODUCT-D2..D5-BPB-ASSET-STOCK-JOURNEYS | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | custody_ack_age, receipt_variance, maintenance_safety_hold and offline_scan_conflict | Retain original movement and acknowledgement identity, reconcile physical custody, stop unsafe service and append approved transfer/return/disposal correction. |

*Detect:* Anchors, concurrency tests, `custody_ack_age`, `receipt_variance`, `maintenance_safety_hold`, `offline_scan_conflict` signals and the disposed-available alert.

*Contain:* Per-journey profile rows (handover and scan-intent separately killable); disabled classes have no row.

*Reverse:* Legacy assignment fields remain dual-written until contract; disposal and receipt histories are append-only; corrections move forward.

**3. Completion path**

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | Stage, handover, maintenance, disposal, report and scan-intent services and tables merged. |
| VERIFIED | 55 anchors pass with mutation proofs (partial unique index, payment write, reversal-after-destruction, device sequence). |
| CODE-CONVERGED | The INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H. |
| RELEASE-READY | A profile enables acquisition and assignment for one class after thresholds, accounting and hardware inputs are supplied. |
| PRODUCTION-COMPLETE | A term of live use with zero double reservations, zero disposed-available incidents and reconciled handovers. |

*Critical journeys and SLO signals:* Critical journeys: receive, hand over, accept maintenance, dispose, report; signals listed above.

*Observation window:* 28 days from go-live of the profile that first enables this (the OWNER-OPS-001-ONCALL convention: S3 to S3+28 with paper dual-running for FIRST_SCHOOL_PORTAL_V1); extending it to one school term after enablement is an OPEN recommendation for that profile's owner, not an approved value.

*Owned follow-ups:* Offline scanning rollout, supplier integration, depreciation journals. Owner: engineering lead.

*FIXED-NOT-LIVE rule:* nothing in this feature may be reported fixed-but-not-live without a named owner action; the owner actions are: approval thresholds and accounting treatment, hardware inputs, evidence files, native offline admission.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

---
