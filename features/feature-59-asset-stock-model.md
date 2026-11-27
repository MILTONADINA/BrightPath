# Feature: Asset and Stock Model

**Feature ID:** 59
**BrightPath feature:** BPB-ASSET-STOCK-MODEL
**Branch pattern:** `feature/59-asset-stock-model`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Model assets and consumable stock as versioned policy, immutable transactions and derived balances, so identity, custody, carrying value, maintenance state and on-hand quantity can never be overwritten, double-counted or conflated across specialist classes.
**Graph tasks:** PRODUCT-D1-BPB-ASSET-STOCK-MODEL (spec) · PRODUCT-D2..D5-BPB-ASSET-STOCK-MODEL (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [Feature 62 — Institution Model](feature-62-institution-model.md) (school-leaf organization scope); finance features for exact-money rules (`INV-MONEY-*`) and the private-file lifecycle for evidence; [Feature 58 — Asset and Stock Journeys](feature-58-asset-stock-journeys.md) consumes this model
**Related:** PRODUCT_SPEC `BP-BLUEPRINT-0749-001` .. `BP-BLUEPRINT-0756-001`; candidate family `BP-ASSET-001`; BLUEPRINT.md section 26 (lines 7499-7572); PLATFORM_INVARIANTS_SPEC `INV-MONEY-002/003/009`, `INV-TRUTH-012/016`, `INV-TENANCY-001/002`; ADR-006; owner decisions LB-07-FINANCE, OWNER-FILE-001

---

## User Stories

### US-59.1: Asset classes are enabled one at a time under their own policy
**As a** school administrator or bursar configuring asset categories  
**I want to** version category, accounting, unit, maintenance and safety policy per asset class and approve workflows per class  
**So that** enabling office furniture never silently enables hazardous or clinical stock, and valuation always uses an approved policy version

**Priority:** P1  
**Independent test:** Enable the furniture class; try to use a hazardous/clinical class without its contract and see it stay disabled; change a depreciation rate on a category label and see valuation unchanged  
**Acceptance scenarios:** see ### US-59.1 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0749-001, BP-BLUEPRINT-0750-001, BP-BLUEPRINT-0756-001

### US-59.2: Asset identity, custody and value are derived
**As a** asset officer or storekeeper  
**I want to** register an asset with a stable school-scoped identity, acquisition evidence and exact purchase money, and transfer custody separately from legal ownership  
**So that** carrying value, location and holder come from transactions and cannot be overwritten, and a handover never changes who owns the asset

**Priority:** P1  
**Independent test:** Try to overwrite current_value and attach a public photo URL (both refused); transfer custody to another school and see ownership unchanged until a separate approved ownership transaction  
**Acceptance scenarios:** see ### US-59.2 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0751-001, BP-BLUEPRINT-0753-001

### US-59.3: Maintenance completes only from inspected work
**As a** maintenance lead and independent inspector  
**I want to** record maintenance with the exact work order, performer, cost and inspection before an asset returns to service  
**So that** a vendor timeout or an uninspected record can never mark a repair complete

**Priority:** P1  
**Independent test:** Post a maintenance completion with no acceptance evidence; the asset stays out of service and no completed state exists  
**Acceptance scenarios:** see ### US-59.3 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0752-001

### US-59.4: Stock is a ledger of signed movements
**As a** storekeeper  
**I want to** record receipts, issues, returns, transfers, disposals, adjustments and reservations as signed movements and keep physical counts and variances apart from the ledger  
**So that** on-hand, available, in-transit, quarantined and committed quantities are always derived and a count never overwrites history

**Priority:** P1  
**Independent test:** Receipt 10, reserve 4, release 2, issue 3 under one unit: on_hand 7, active reservations 2, available 5; replay each request and see one movement  
**Acceptance scenarios:** see ### US-59.4 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0754-001, BP-BLUEPRINT-0755-001

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0749-001): Asset and stock capabilities MUST be enabled per asset class. Enabling a class (for example ordinary furniture) MUST NOT enable hazardous, clinical, medical, laboratory or food stock; each specialist class MUST remain denied until its own accounting, safety, custody, expiry and access contract is supplied and approved.
- **FR-002** (BP-BLUEPRINT-0750-001): Category, accounting, unit/currency, maintenance/inspection, data-classification and effective-window policy MUST be immutable versions. Depreciation method, rate and useful life MUST be read from the approved accounting-policy version in force on the valuation date; a mutable number on a category row (the current `asset_categories.depreciation_rate`) MUST NOT be a valuation input.
- **FR-003** (BP-BLUEPRINT-0750-001): A category lacking a required unit, currency, maintenance/inspection rule, data class or effective window MUST deny the affected valuation or operation with a typed reason; the system MUST NOT fall back to a default rate, currency or unit.
- **FR-004** (BP-BLUEPRINT-0751-001): An asset MUST have a stable school-scoped identity (asset code, barcode, serial) bound to acquisition evidence, exact purchase money and currency, warranty, and versioned condition, custody and location records; a conflicting identity MUST be refused and MUST NOT overwrite the historical asset.
- **FR-005** (BP-BLUEPRINT-0751-001): Carrying value MUST be derived from immutable source transactions and the approved policy version; `assets.current_value` MUST NOT be writable by clients and a public `photo_url` MUST NOT exist - evidence is a private file referenced by id under the file lifecycle.
- **FR-006** (BP-BLUEPRINT-0752-001): A maintenance completion MUST bind the exact asset and work-order version, the authorized performer, school-local and canonical instants, parts/meter findings, cost with currency and finance reference, the inspection result and the next-due rule. Missing or stale acceptance MUST prevent return to service, and correction MUST retain the original work and approval provenance.
- **FR-007** (BP-BLUEPRINT-0753-001): Custody transfer between schools MUST be a distinct scoped handover with a release record and a receipt record over the exact source and destination references, the current base custody version, reservations and approvals; rejected, cancelled and indeterminate outcomes MUST stay explicit under replay.
- **FR-008** (BP-BLUEPRINT-0753-001): Legal ownership MUST change only through a separately approved ownership transaction with its own acceptance and recovery; free-text location or physical handover MUST NOT change ownership.
- **FR-009** (BP-BLUEPRINT-0754-001): On-hand and available stock MUST be projections of an append-only ledger of signed movements (receipt, return, issue, inbound/outbound transfer, disposal, authorized adjustment) and single-counted active reservations (hold, release, consumption) under one exact unit and sign convention; replays MUST retain one movement and each movement MUST keep its lot, serial, expiry, source, destination, approval, reason and time.
- **FR-010** (BP-BLUEPRINT-0754-001): The movement identity MUST be a stable operation identity bound to a durable idempotency key; a free-text `reference` inside a 10-minute window (current `assets-stores-transaction.helper.ts`) MUST NOT be the dedup rule.
- **FR-011** (BP-BLUEPRINT-0755-001): The ledger, reservations, physical counts, variance investigations and authorized corrections MUST be separate records. A physical count MUST NOT overwrite `current_stock`; on-hand, available, in-transit, quarantined and committed quantities MUST stay distinct through reservation consumption and exact-value correction.
- **FR-012** (BP-BLUEPRINT-0755-001): Incompatible units MUST NOT be mixed in one balance; valuation currency and method MUST come from the exact policy and never be silently selected; medical, laboratory, food and hazardous stock lacking its safety/expiry/access contract MUST stay disabled.
- **FR-013** (BP-BLUEPRINT-0756-001): Approval workflows MUST be declared per asset class (actors, statuses, separation of duties, offline semantics). The same custody/approval recipe MUST NOT be applied to medical stock and office furniture; declaration review MUST require each enabled class's exact safety, accounting and offline semantics.
- **FR-014** (BP-BLUEPRINT-0749-001, BP-BLUEPRINT-0750-001, BP-BLUEPRINT-0751-001, BP-BLUEPRINT-0752-001, BP-BLUEPRINT-0753-001, BP-BLUEPRINT-0754-001, BP-BLUEPRINT-0755-001, BP-BLUEPRINT-0756-001): Every query and write MUST explicitly predicate tenant, school-leaf `organization_id` and the resource (asset, item, work order) because Prisma uses `service_role` and bypasses RLS (`INV-TENANCY-001/002`); group-root administrators MUST NOT gain operational access without a leaf grant.
- **FR-015** (BP-BLUEPRINT-0750-001, BP-BLUEPRINT-0751-001, BP-BLUEPRINT-0752-001, BP-BLUEPRINT-0754-001, BP-BLUEPRINT-0755-001): All money MUST be exact decimal with an ISO-4217 currency code on the same row and MUST NOT be summed across currencies (`INV-MONEY-002/003/009`); quantities MUST carry an explicit unit; a missing figure MUST render as unknown, not zero (`INV-TRUTH-012`).
- **FR-016** (BP-BLUEPRINT-0749-001 .. BP-BLUEPRINT-0756-001; `BP-GLOBAL-AC-013`): All eight rows carry register cells `BP_GLOBAL_AC_001` to `012` = `PENDING` and `013` = `APPLIES`. A `PENDING` cell blocks activation of its row in every profile; the implementation MUST still meet AC-001 to AC-012 (notably AC-004 one `intent_id` per movement, handover and completion; AC-006 exact decimal money and school-local time; AC-011 signals with owner, threshold and runbook; AC-012 mutation proof) so the LB-06 review can mark them `APPLIES` or `N/A:<decision-receipt-ref>` without rework.
- **FR-017** (BP-BLUEPRINT-0754-001, BP-BLUEPRINT-0755-001): `stock_movements`, `asset_custody_events`, `asset_ownership_transactions`, policy-version tables and `maintenance_acceptances` MUST be append-only at the database layer (a `BEFORE UPDATE OR DELETE` trigger raising an error, and no `UPDATE`/`DELETE` grant to any client role), so a backend defect cannot rewrite history; a reservation MUST move only `HELD -> RELEASED` or `HELD -> CONSUMED` (CHECK plus compare-and-set on `state_version`), which is what makes it single-counted.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0749-001`, `BP-BLUEPRINT-0750-001`, `BP-BLUEPRINT-0751-001`, `BP-BLUEPRINT-0754-001`, `BP-BLUEPRINT-0755-001`, `BP-BLUEPRINT-0756-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0752-001`, `BP-BLUEPRINT-0753-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- The asset/stock family (`BP-ASSET-001`) is a full-scope proposal, not in the 141 pilot-template rows or list A of `FIRST_SCHOOL_PORTAL_V1`; this model is specified now and built behind a disabled profile row.
- No accounting policy, depreciation method, currency, procurement rule or hazardous-material rule is assumed; every such value is supplied by the school or regulator and versioned (LB-07-FINANCE, specialist contracts).
- Evidence files (receipts, photos, inspection reports) use the private file lifecycle; OWNER-FILE-001 disables it in release 1, so evidence is a typed reference field until files ship.
- Barcode, RFID and scanner hardware availability is a profile input (see [Feature 58](feature-58-asset-stock-journeys.md) 0763); a scan is an identity hint only, never custody proof.
- Existing tables `assets`, `asset_categories`, `inventory_items`, `maintenance_requests` and the raw-SQL `store_items`/`store_transactions` hold live data; migrations are expand/contract and keep old columns read-only until cutover.

---

## Edge Cases

- Two assets with the same barcode in one school: the second registration is refused with a conflict that names the first asset id, not merged.
- Same barcode in two schools of one group: allowed (identity is school-scoped); a cross-school lookup by barcode returns only the caller's leaf.
- A category has no effective accounting policy on the valuation date: valuation returns `POLICY_MISSING` and the register shows "unknown", not 0.
- Receipt in kilograms against an item defined in litres: refused, no implicit conversion.
- Stock issue would take on-hand below zero: refused; no negative balance is ever stored.
- Reservation released twice by a retry: one release movement, available quantity increased once.
- Physical count 12 against ledger 10: a variance record of +2 is opened for investigation; on-hand stays 10 until an authorized correction is appended.
- Maintenance vendor timeout after the work was done: state remains `IN_PROGRESS` pending acceptance; nothing says completed.
- An asset is transferred while a maintenance order is open: the transfer is refused or the order is carried with its provenance; it is never silently dropped.
- Disposed asset appears in a register query: it stays listed with state `DISPOSED`, not hidden.

---

## Success Criteria

- **SC-001**: All 8 acceptance-criterion entries have anchors for D1..D5 (40 anchor rows); every Gherkin scenario passes.
- **SC-002**: The worked stock example (receipt 10, reserve 4, release 2, issue 3) yields on_hand 7, active reservations 2, available 5 under replay and concurrency tests.
- **SC-003**: No API accepts a client-written `current_value`, `current_stock` or `photo_url`; contract test asserts the DTOs reject them.
- **SC-004**: No completed-maintenance or returned-to-service state exists without a stored inspection acceptance (database constraint plus negative test).
- **SC-005**: No cross-currency sum or mixed-unit balance is produced by any report or projection in the test corpus.

---

## Data Ownership & Isolation

| Rule | Requirement |
|------|-------------|
| **Scope** | Tenant + owning school-leaf `organization_id` + asset/item id on every read and write. Asset identity (code, barcode, serial) is unique within a school leaf, not across the tenant. |
| **Custody vs ownership** | Custody operations need the custody capability at both source and destination leaves; ownership transfer needs the separate ownership capability and an independent approver. A group-root admin without a leaf grant can do neither. |
| **Class capability** | Each asset class has its own operation set; specialist classes (medical, laboratory, food, hazardous) need their specialist grant in addition. |
| **Separation of duties** | The performer of maintenance cannot be the accepting inspector; the author of a disposal or adjustment cannot be its approver (class policy decides which pairs apply). |
| **Direct object references** | Wrong-school or wrong-tenant ids answer `404` (not `403`); stale custody versions answer `409`. |
| **Quarantined stock** | Quarantined quantities are readable only to roles holding the safety-hold capability. |
| **Denial logging** | Operation id, denial class and hashed resource reference only. |

---

## Key Entities

- **Asset category / policy version**: versioned category with unit/currency, maintenance, data-class and effective window, referencing an accounting-policy version.
- **Accounting-policy version**: depreciation method, rate, life, rounding, currency; supplied by the school.
- **Asset**: stable school-scoped identity with versions of condition, custody and location.
- **Acquisition record**: transaction and evidence reference with exact purchase money and currency, warranty.
- **Custody event**: append-only release/receipt/assignment/return record with base version.
- **Ownership transaction**: separately approved legal ownership change.
- **Work order / inspection / acceptance**: maintenance chain with performer, parts, cost, findings and independent acceptance.
- **Stock item (catalog version)**: unit, class, lot/serial/expiry policy.
- **Stock movement**: signed, append-only ledger row; **Reservation**: hold/release/consumption; **Physical count**, **Variance**, **Correction**.

---

## API Requirements

Existing routes (`backend/src/assets`, `backend/src/maintenance`) are kept where compatible: `GET|POST|PATCH|DELETE /assets/categories`, `GET|POST|PATCH|DELETE /assets`, `POST /assets/:id/assign`, `POST /assets/:id/unassign`, `POST /assets/transfer`, `GET /assets/stores/items`, `GET|POST /assets/stores/transactions`, `GET|PATCH /assets/stores/requisitions`, `GET|POST|PATCH /maintenance/requests`. New operations are proposed (ids assigned by LB-09). Lists: `limit <= 100`, cursor. Mutations: `Idempotency-Key` + body `intent_id`, bound to `catalogue_operation_id`, actor/scope and a semantic digest (SECURITY_SPEC 1.5); a replay with a changed payload answers `409` and creates nothing. Rate limits: writes on the shared `medium` throttler tier (provisional 30 per 10 s per verified principal, `PostgresThrottlerStorage`), barcode/serial lookups on a separate per-principal class (proposed 60 per minute) so scan floods cannot starve writes; values calibrated by LB-34; a 429 carries `Retry-After`.

| Method | Path | Purpose | Notes / errors |
|--------|------|---------|----------------|
| `POST` | `/assets/categories/:id/policy-versions` | publish an immutable category policy version | body requires unit, currency, maintenance, data class, effective window, accounting-policy ref; `400`, `409` overlap, `422 POLICY_INCOMPLETE` |
| `GET` | `/assets/:id/valuation?asOf=` | derived carrying value | `{ amount, currency, policyVersion, sources[] }` or `{ status: 'POLICY_MISSING' }`; never writable |
| `GET` | `/assets/:id/custody-history` | append-only custody and location versions | page `<=100` |
| `POST` | `/assets/custody-handovers` | release/receipt handover (distinct from ownership) | `{ intent_id, assetId, baseCustodyVersion, source, destination, reservationId? }`; `201`, `409 STALE_CUSTODY`, `422` |
| `POST` | `/assets/ownership-transfers` | separately approved legal ownership change | requires independent approver; `403`, `409`, `422` |
| `POST` | `/maintenance/work-orders/:id/completion` | complete only with inspection acceptance | `{ intent_id, workOrderVersion, performerRef, cost: { amount, currency }, financeRef, inspectionRef, nextDueRule }`; `422 ACCEPTANCE_MISSING` |
| `POST` | `/assets/stores/movements` | append a signed movement | `{ intent_id, itemId, type, quantity, unit, lot?, serial?, expiry?, source?, destination?, reason }`; `409`, `422 UNIT_MISMATCH`, `422 NEGATIVE_STOCK` |
| `POST` | `/assets/stores/reservations` | hold / release / consume | idempotent; counts once |
| `GET` | `/assets/stores/items/:id/balance` | derived on-hand/available/in-transit/quarantined/committed | quantities with unit |
| `POST` | `/assets/stores/counts` | record a physical count | opens a variance, never changes on-hand |
| `POST` | `/assets/stores/variances/:id/corrections` | authorized correction movement | independent approver |

DTO rules: class-validator on every body; unknown fields stripped and rejected (`current_value`, `current_stock`, `photo_url`, `tenant_id` are not accepted); decimals as strings; currency codes canonical ISO-4217 at ingress (`INV-MONEY-006`).

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7): inventory/asset pages under `apps/portal/src/pages/inventory/*` and finance procurement views; asset-room mobile use is a native-app concern (Flutter, Material 3) and is not part of this model feature.

- **Asset register**: paginated table with state chips including `DISPOSED`/`MISSING`, completeness banner ("N rows of M"), valuation column showing "Unknown - policy missing" when no policy applies; filter by class and school; no totals across currencies.
- **Asset detail**: custody timeline, valuation sources, evidence references (private files by id), maintenance chain, "Transfer custody" and "Request ownership transfer" as separate actions.
- **Stock item detail**: derived balance card (on-hand, available, in-transit, quarantined, committed with unit), movement ledger, reservations, counts and variances as separate tabs; "Record count" never edits the balance.
- **States**: loading skeleton; empty ("No assets registered"); error alert with retry; denied ("This class is not enabled for your school"); online-only banner (no offline queue in the portal, LB-18). Accessibility: WCAG 2.2 AA; numbers with units read by screen reader.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

New tables (RLS on; `tenant_id` + school-leaf `organization_id` on each; money = `numeric(18,4)` + `currency char(3)`; quantities = `numeric(18,6)` + `unit`):

| Table | Purpose and key constraints |
|-------|------------------------------|
| `asset_class_policy_versions` | category/accounting/unit/maintenance/safety policy; `unique(tenant_id, organization_id, class_code, version_no)`; immutable; `effective_from < effective_to`, no overlap per class |
| `accounting_policy_versions` | method, rate, life, rounding, currency; referenced by class policy; immutable |
| `asset_identities` | school-scoped `asset_code`, `barcode`, `serial`; `unique(tenant_id, organization_id, asset_code)`, `unique(tenant_id, organization_id, barcode) WHERE barcode IS NOT NULL`, `unique(tenant_id, organization_id, serial) WHERE serial IS NOT NULL` |
| `asset_acquisitions` | acquisition transaction ref, `purchase_amount`, `currency`, warranty, evidence file id |
| `asset_custody_events` | append-only; `base_version`, `event_type`, holder, location, release/receipt ids, `unique(asset_id, version_no)` |
| `asset_ownership_transactions` | separately approved; approver != requester constraint |
| `maintenance_work_orders`, `maintenance_inspections`, `maintenance_acceptances` | work order version, performer, cost, findings, independent acceptance; check: `completed` requires an acceptance row |
| `stock_items` (catalog versions) | class, unit, lot/serial/expiry policy |
| `stock_movements` | append-only signed ledger; `unique(tenant_id, intent_id)`; `quantity <> 0`; unit equals item unit; lot/serial/expiry columns |
| `stock_reservations` | `state` CHECK in (`HELD`,`RELEASED`,`CONSUMED`), `state_version`, `quantity > 0`, unit equals item unit, `unique(tenant_id, intent_id)`; transitions per FR-017; available = on_hand - sum(quantity WHERE state = `HELD`) |
| `stock_counts`, `stock_variances`, `stock_corrections` | separate records; correction requires approver |

Existing tables: `assets.current_value`, `assets.photo_url`, `assets.location`, `assets.assigned_to` and `asset_categories.depreciation_rate` become read-only legacy columns and are removed in the contract step; `inventory_items.current_stock` and `store_items.current_quantity` become projections (materialised from the ledger) with a reconciliation job. `maintenance_requests` gains `organization_id` and links to work orders. Backfill creates one opening movement per item with reason `OPENING_BALANCE` and an acquisition record per asset from `purchase_*` columns; every migration has a reverse script; no cross-currency conversion in backfill.

---

## Security, Privacy & Offline

- **Threats**: IDOR across schools via asset/item ids; barcode reuse to hijack identity; double allocation by concurrent assign/transfer; overwriting value or stock to hide loss (fraud); public photo URLs leaking asset locations; forged maintenance completion; specialist stock treated like furniture (safety harm); floating-point or mixed-currency totals.
- **PII classes**: assignee/staff references and locations (low); invoices and supplier details (business-confidential); no learner data. Hazardous/clinical stock data may carry safety-sensitive handling data (restricted class).
- **Audit events** (atomic with the mutation): `asset.registered`, `asset.custody.released|received`, `asset.ownership.approved`, `maintenance.completed|rejected`, `stock.movement.appended`, `stock.reservation.changed`, `stock.count.recorded`, `stock.variance.corrected`, `asset.valuation.denied`.
- **Offline**: online-only for the portal. Native scanning of assets/stock is a separate admitted offline operation (see Feature 58 0765); this model only defines the revalidation tuple (principal, tenant, school, asset/item, base version).
- **Signals**: `stock_equation_mismatch`, `unit_policy_missing`, `ownership_transition_denied`. Recovery (source): freeze affected movements, reconcile counts and reservation history, quarantine unsafe stock and append an authorized variance correction.

---

## Non-Functional Requirements

| Area | Requirement |
|------|-------------|
| **Performance (p95)** | Movement append under 250 ms; balance read under 150 ms (indexed projection); register page (100 rows) under 500 ms; valuation read under 300 ms. |
| **Data budget** | Register page under 40 KB gzipped; stock balance card under 5 KB. |
| **Scale** | Per school: up to 20,000 asset rows and 5,000 stock items with 500,000 movements; per-item row lock serialises movements (as today, `FOR UPDATE`); no table scan for balance (projection maintained transactionally). |
| **Availability / RPO / RTO** | Ledger writes are transactional: acknowledged movements are durable in the primary database. Projection rebuild from the ledger completes within the profile recovery window. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| **Localisation** | Units and currencies per school; local number formats; school-local time for work and counts. |
| **Accessibility** | WCAG 2.2 AA; units and signs read aloud. |
| **Retention** | Ledger, custody, valuation and disposal records are retained per the school's accounting/audit retention; no hard delete of a movement. |

---

## Observability & Operations

- **Logs**: structured, redacted: operation id, asset/item id hashes, versions, outcomes; never supplier contact details or free text.
- **Metrics**: `stock_equation_mismatch_total`, `stock_negative_attempt_total`, `asset_custody_conflict_total`, `maintenance_acceptance_missing_total`, `asset_policy_missing_total`, `projection_rebuild_seconds`.
- **Alerts / SLO**: page on any `stock_equation_mismatch` (projection != ledger sum; must be zero); alert when a custody handover stays unreceived (`custody_ack_age`) longer than the class policy window, proposed default 72 hours; alert when `stock_negative_attempt_total` exceeds 10 per item per day (process or fraud signal); objective: 99.5 percent of movement appends per school-hours day succeed or return a typed refusal, with 5xx below 0.5 percent over the observation window.
- **Audit**: events above, searchable.
- **Runbook**: "Stock projection mismatch": freeze movements for the item, replay the ledger, compare, append a correction; "Barcode conflict".
- **Support tooling**: read-only ledger and custody viewer for administrators; no operator access to school asset data by default.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Recovery |
|---------|-----------|------------------------|----------|
| Duplicate movement request | `unique(intent_id)` | Original movement returned | None |
| Lost response after movement commit | Retry finds movement | Same result | None |
| Concurrent assign/transfer of one asset | Base-version compare-and-set | Loser gets `409 STALE_CUSTODY` | Reload and retry |
| Receiver loses acknowledgement | Handover pending age | Handover shows "awaiting receipt" | Reconcile same handover id; no second allocation |
| Projection drifts from ledger | Reconciliation job | Item flagged "recalculating" | Rebuild from ledger |
| Vendor timeout in maintenance | No acceptance row | Order `IN_PROGRESS` | Inspector accepts or rejects later |
| Policy missing at valuation | `POLICY_MISSING` | "Unknown" displayed | Publish the policy version |
| Revoked access mid-flow | Scope check | `403`/`404`, draft preserved | Reassign |
| Partial write | Single transaction | Full rollback | Retry |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating**: asset/stock operations are absent from `FIRST_SCHOOL_PORTAL_V1`; enabled per class by a later signed profile. Existing `/assets` and `/maintenance` routes stay denied by `ReleaseAdmissionGuard` in production.
- **Migration order**: (1) add policy/identity/ledger tables; (2) backfill opening balances and acquisition records in batches; (3) dual-write movements and legacy columns; (4) switch reads to projections; (5) make legacy columns read-only then drop. Each step reversible until (5).
- **Import**: spreadsheet/CSV import of existing registers is a later feature (files disabled in release 1); until then entry is typed.
- **Flag / kill-switch**: profile row per asset class; hazardous/clinical classes have no row until their contract exists.
- **Rollback**: switch reads back to legacy columns (kept in sync until step 5); the ledger is never deleted.

---

## Dependencies, Risks & Open Questions

| Risk | Mitigation |
|------|------------|
| Specialist classes (medical, food, hazardous) need domain safety rules nobody has supplied | Keep disabled; require named contract; escalate to owner |
| Backfill of historic `current_stock` hides past errors | Opening-balance movement is labelled; variance review before cutover |
| Free-text `reference` dedup relied on by storekeepers | Provide generated `intent_id`; keep reference as a note |
| Overlap with finance asset/valuation features | Valuation reads the finance policy; this feature does not post journals |
| Large `finance` write-path set in the graph | D3/D4 tests are chosen from assets/maintenance specs; finance procurement specs only for commitment ACs (Feature 58) |

**Upstream**: Feature 62 (leaf scope), file lifecycle, finance policy rows. **Downstream**: Feature 58 journeys.

**Open questions**
1. Which accounting-policy fields does the school's auditor require (method list, rounding)? - owner/bursar via LB-07-FINANCE, before D2.
2. Is legal ownership ever held by a group root rather than a leaf? - owner topology decision (LB-04, ADR-006).
3. Which specialist classes are in scope for a future profile? - owner decision; none assumed.
4. Do we keep `store_items` as a separate table or merge into the stock catalog? - engineering lead (design review before the first migration).
5. OPEN: default custody-acknowledgement window and barcode-lookup rate class. Recommended defaults: 72 hours and 60 lookups per principal per minute; owner: engineering lead with the bursar, calibrated by LB-34; due before D3.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-07-VALUES** (DECIDED-PENDING-EVIDENCE). School policy values needed by many specs (README: LB-07 in 8 specs; plus every spec item owned by 'school via LB-07'): assessment moderation/appeal (01), eligibility/recognition (03), admission policy and states (04), safeguarding/placement/handover and clinical protocols (06, 07), emergency authority (09), fee schedule, cash custody, allocation, discounts, due policy (18, 19), promotion/repeat/graduation (22), curriculum, calendar and levels (24), library fines (23), attendance registers/statuses/correction window (31), vehicle safety evidence (38), event holds/waitlists (46), quiet hours (47), alumni fund catalogue (48), asset approval thresholds and accounting fields (58, 59), independent safety reviewer (60), cue reviewer and window (63), review rules (64), late/missing work and text ceiling (65), content categories (66), topic publishers and appeal windows (67, 68), quiz policy and categories (70, 71), timetable values (89). **Decided value:** LB-07 Option A governs: the school's own written policies are encoded as versioned configuration the school signs off; BrightPath invents no policy value. Product-safety defaults that bind until a signed version exists: every dependent operation is disabled (absent); no default-present attendance, no mark-all; no self-approval of grades, no preparer-approver overlap in finance; corrections append with a reason; allocation is an explicit preparer act; no fine, penalty, waitlist, hold, appeal window or category exists until the school supplies it (create is refused, not defaulted); quiz post-deadline saves are not authorised; late/missing treatment is the explicit value 'none'. Dates: assessment policy 2026-11-06 (else the eight grade rows leave the profile), attendance and finance 2026-11-13. Evidence that changes it: the school's signed policy version for that domain.
- **LB-34** (DECIDED-PENDING-EVIDENCE). Rate-limit calibration: every provisional per-operation throttle a spec introduces (04, 08, 24, 28, 29 FR-032, 44, 54, 59, 64, 68, 69 FR-012, 75, 84, 89) plus the live tiers. **Decided value:** Adopt each spec's stated value as the provisional planning value, implemented as a per-route @Throttle override read from configuration, on the shared PostgresThrottlerStorage across Vercel instances, fail-closed on counter-store failure, answering 429 with Retry-After and a neutral body. Live tiers stay short 5/1 s, medium 30/10 s, long 120/60 s. Calibration rule: after the LB-34 staging load run a value may be lowered freely and raised only by a recorded decision citing the measurement; final values are frozen in the release receipt. Named values: alumni writes 20/min per principal and 300/h per tenant (44); payroll 10/10/5 per principal per hour (29); LMS offline preload 10/h and renewals 30/h per principal (69); provider prompts 3 per payer per 10 min, 30 per tenant per min, payouts/mandates 10 per approver per hour (75); barcode lookups 60/min per principal (59). Evidence that changes it: the LB-34 staging load run (150 staff on one address, credential-stuffing test).
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **OWNER-ARTIFACT-001-MIGRATIONS** (DECIDED). Feature 35 reconciles OWNER-ARTIFACT-001 ('ordered forward-only migrations applied before deploy') with BP-RELEASE-COEXISTENCE-001's 'reversible until the contract step' expand/backfill/contract discipline. Is the reconciliation accepted? **Decided value:** Accepted with this exact meaning. Every migration is an ordered, forward-only file in supabase/migrations/, applied before the deploy that needs it; production never runs down-migrations. 'Reversible' means each expand and backfill step stays backward-compatible with the previous application release, so rolling the application back needs no schema rollback, and any correction is a new forward migration. The contract step (strict constraints, column or table removal, for example O-11-1 and DC-3) is the declared point of no return. It runs only after a source scan shows zero readers and the old client has retired, is rehearsed on a restored copy, and after it only forward recovery applies.
- **O-59-2** (DECIDED). Is legal ownership ever held by a group root rather than a leaf? **Decided value:** No: ownership and custody are at the leaf (ADR-006; standalone tenant per LB-06-F07); group-level ownership needs a new ADR.
- **O-59-4** (DECIDED). Keep store_items separate or merge into the stock catalogue? **Decided value:** Merge into the stock catalogue by expand/contract (dual-read, labelled opening-balance movements, variance review before cutover) in the release that first enables stock rows.
- **O-59-5** (DECIDED-PENDING-EVIDENCE). Default custody-acknowledgement window. **Decided value:** 72 hours. Evidence that changes it: bursar policy at the enabling profile.
- **O-59-3** (DECIDED). Which specialist asset classes (medical, food, hazardous) are in scope? **Decided value:** None; each needs a named domain-safety contract.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

Anchor mix for this feature: JEST-CASE x32, SPEC-CASE x8.

| Layer | Plan for this feature |
|---|---|
| Unit (Jest, mocked Prisma) | Policy helper (`graph-asset-stock-model-policy-helper.spec.ts`): class enablement, valuation policy resolution (`POLICY_MISSING`), stock equation (on-hand, available, in-transit, quarantined, committed), maintenance acceptance rule, custody-vs-ownership separation. Services (`assets.service`, `assets-stores.service`, `maintenance-requests.service`) with mocked Prisma. |
| Integration (real PostgreSQL via the canonical Docker battery) | Real PostgreSQL: append-only triggers on ledger, custody and valuation inputs; `unique(tenant_id, intent_id)`; per-item `FOR UPDATE` serialisation under 50 concurrent movements; CHECK that `completed` needs an acceptance row; projection equals ledger sum after random sequences; RLS on every new table. |
| Contract (OpenAPI + generated TypeScript/Dart clients) | OpenAPI for policy-version, valuation, custody-handover, ownership, completion, movement, reservation, count and correction operations; DTOs reject `current_value`, `current_stock`, `photo_url`, `tenant_id`; both client projections regenerated. |
| End-to-end (Playwright, portal) | Playwright (portal): register shows "Unknown - policy missing" and completeness banner; custody transfer and ownership request are separate actions; stock detail records a count without changing on-hand. |
| Device (Flutter integration_test) | Not in this feature (native scanning belongs to Feature 58 / native features). |
| Load / performance (k6) | k6: 100 movements/second across 1,000 items for 5 minutes: p95 under 250 ms, zero equation mismatches, no negative balance. |

**Security and isolation negative cases (each is a required test):**

- Cross-school and cross-tenant asset/item ids answer `404` on every route.
- Reused barcode/serial across schools in one group does not leak or collide.
- Group-root admin without leaf grant cannot move custody or stock.
- Maintenance performer cannot accept their own work; disposal author cannot approve.
- Specialist class operations are denied without their grant.
- Client-written valuation/stock/photo fields are rejected.

**Mutation proofs (revert, watch fail, restore, watch pass):**

- Allow `current_value` writes and watch the 0751 anchor fail; remove.
- Let a count overwrite on-hand and watch the 0755 anchor fail; restore.
- Subtract the reservation twice in the projection and watch the 0754 example fail; restore.
- Drop the acceptance CHECK and watch the 0752 anchor fail; restore.

Standard gates for every task of this feature: `docker info` first (a dead daemon makes a run exit 0 with an empty log), then `node scripts/canonical-backend-verification.mjs run` followed immediately by `check`; coverage gate 99/99/99/81 (lines/statements/functions/branches); `bash scripts/ci-local-gates.sh` including the `tsc` gate (ts-jest is transpile-only); god-file caps (backend services <= 200 lines, controllers <= 150, portal source <= 300, Flutter lib <= 200; specs exempt, extract `-helper.ts` files instead); `backend/openapi.json` freshness (`cd backend && npm run swagger:export`) and regenerated TypeScript/Dart projections; semgrep invariants ratchet (`scripts/semgrep-invariants-ratchet.sh`, finding count may not exceed `.semgrep-baseline`); portal `pnpm --filter @brightpath/portal test`; Flutter `flutter test` with `FLUTTER_SUPPRESS_ANALYTICS=true`. Every guard is proven by a mutation proof (revert the guard, watch the anchor fail, restore, watch it pass) and recorded in `scripts/masterpiece/state.json` with the clause id (`spec_clauses`).

---

## DevSecOps & Supply Chain

**STRIDE per operation group**

| Threat | Scenario | Control |
|---|---|---|
| Spoofing | A user claims to be the receiving principal of a handover | Receiver identity from session; receipt bound to the handover id |
| Tampering | Overwriting value or stock to hide loss | Append-only ledger/custody; derived projections; audit events |
| Repudiation | Storekeeper denies an issue | Atomic audit with intent id and actor |
| Information disclosure | Asset locations or photos exposed; wrong-school reads | Private evidence only; leaf predicates; no public URL |
| Denial of service | Scan floods or huge ledger reads | Page <= 100; scan throttle class; indexed projections |
| Elevation of privilege | Group-root or clerk approves own disposal; furniture grant used on hazardous stock | Separation of duties; per-class grants; leaf grant required |

**OWASP API Top 10 / ASVS mapping**

- API1 BOLA: asset/item ids scoped by tenant + leaf.
- API3 Property level: DTO whitelist; no client-controlled value/stock.
- API4 Resource consumption: page limits, ledger paging.
- API6 Sensitive flows: disposal, ownership transfer and corrections need independent approval and idempotency.

- OWASP API Top 10 mapping for this feature is given per row; ASVS V4 (access control), V5 (validation), V7 (error handling and logging) and V13 (API) are the controlling chapters.

**SAST / DAST / semgrep:** Semgrep rules: raw SQL on `store_*`/`stock_*` tables must include the tenant predicate (`storeWriteScopeSql` pattern); no `UPDATE ... SET current_stock/current_quantity` outside the projection job. Baseline must not grow.

**Secrets:** None. Barcode/RFID scanner credentials, if any, belong to the device/provider lane and never enter ledger payloads.

**Dependencies and SBOM:** No new runtime dependency planned. A barcode library for the native app needs licence/CVE review and lockfile pin in its own feature.

**Least privilege:** `service_role` queries carry explicit tenant + leaf + resource predicates; raw SQL parameterised (existing `Prisma.sql` pattern); no `anon` grants.

---

## Code Quality & Consistency

**Layering.** controller (`assets*.controller.ts`, `maintenance-*.controller.ts`) -> service (`assets.service.ts`, `assets-stores.service.ts`) -> helpers (`assets-stores-transaction.helper.ts`, `assets-assignment-cas.helper.ts`, `assets-transfer-execution.helper.ts`, new `stock-equation.helper.ts`, `asset-valuation.helper.ts`).

**Reuse (named modules).**

- `assets-stores-scope.helper.ts` (`storeWriteScopeSql`) for leaf predicates
- `assets-assignment-cas.helper.ts` compare-and-set pattern (extend to base custody version)
- `assets-transfer-batch.helper.ts`/`assets-transfer-execution.helper.ts` for transfers
- `asset-fk-guard.ts` for FK/tenant validation
- `maintenance-request-update.helper.ts`
- portal `InventoryManagement.tsx`

**Naming and errors.** Registered error codes (`CLASS_NOT_ENABLED`, `POLICY_MISSING`, `UNIT_MISMATCH`, `NEGATIVE_STOCK`, `STALE_CUSTODY`, `ACCEPTANCE_MISSING`); ledger terms (receipt, issue, return, adjustment, hold, release, consume) used exactly; money fields end `_amount` with `_currency`.

**File-size caps.** Services <= 200 lines, controllers <= 150: `assets.service.ts` and `assets-stores.service.ts` must not grow; add helper files.

**Generated code.** Prisma client, OpenAPI and projections via pinned scripts only.

**Sibling consistency.** Share the ledger/idempotency pattern with Feature 58 and the finance features; align role names with RBAC.md capabilities.

---

## UX Content, Design System & Accessibility

**Design system.** MUI v7 `Table`, `Chip`, `Tabs`, `Dialog`, `Alert`, `sx`/`styled`; no Tailwind; money and quantity components always render the unit.

**Information architecture.** Assets (Register, Detail with Custody / Maintenance / Valuation tabs), Stock (Items, Movements, Reservations, Counts & Variances). Ownership transfer sits under the asset's overflow menu, separate from Transfer custody.

**Copy and microcopy (plain language, say what to do).**

| Situation | Text |
|---|---|
| Policy missing | Value unknown - no approved accounting policy applies on this date. |
| Class not enabled | This kind of asset or stock is not enabled for your school. |
| Stale custody | This asset changed hands while you were working. Reload to see the latest. |
| Negative stock | There is not enough stock for this issue. Check the balance and try again. |
| Count variance | The count differs from the ledger by +2. A variance review has been opened; the balance is unchanged. |

**Localisation / RTL readiness.** Units and currencies per school; local number formats; school-local time; strings externalised; logical properties for RTL readiness.

**Responsive and low-bandwidth.** Pages <= 40 KB gzipped; server paging; no photos in lists; works on constrained networks.

**WCAG 2.2 AA checks and how they are tested.**

| Check | How tested |
|---|---|
| Quantities announced with unit and sign | Axe + manual screen reader pass |
| Keyboard: tables, tabs and dialogs | Vitest + testing-library; Playwright |
| State chips have text | Axe |
| Contrast >= 4.5:1 | Axe color-contrast |
| Error summaries focus management on movement form | testing-library focus test |

---

## Compliance & Data Governance

**Data classes and minimisation.**

| Class | Examples in this feature | Minimisation rule |
|---|---|---|
| Business records | asset register, valuation, movements | Retained per accounting/audit schedule |
| Staff references | assignee, performer, approver ids | Ids only in logs; names via directory |
| Supplier data | names, tax ids on acquisitions | Business confidential; minimal fields |
| Restricted safety data | hazardous/clinical stock handling | Only when a specialist class is enabled |

**Lawful basis and consent.** School as controller for its records; supplier personal data (contact persons) on a business-contract basis; no learner data.

**Retention and deletion.** Ledger, custody, valuation and disposal records are retained per the school's accounting/audit retention (LB-07-FINANCE, LB-08); no deletion of movements; erasure of staff references by pseudonymisation only.

**Subject access / export.** Staff access/correction via school HR process; ledger entries are corrected by forward corrections, not edits.

**Cross-border transfer.** Hosting region per LB-28; no provider receives asset data in this feature.

**Processors.** Hosting only (Vercel, Supabase).

**Audit trail.** Atomic audit events listed in Security.

All values that need a legal or policy decision are tracked in owner decision LB-08 (legal matrix) and are not invented here.

---

## Documentation & Support

- Swagger for every new operation, including error codes and the worked stock example.
- Storekeeper guide: movements, reservations, counts and variances (what counts do and do not change).
- Asset officer guide: registering assets, custody handover vs ownership transfer.
- Accountant guide: policy versions and why value is shown as unknown when a policy is missing.
- Runbook: stock projection mismatch, barcode conflict.
- Release notes; route classification and RBAC capability list updated; support route: school administrator, then platform support without content access.

---

## Blueprint Reconciliation

BLUEPRINT.md chapter 26 ("Asset Management", lines 7499-7572) is explicitly the nonterminal `BP-ASSET-001` candidate family: its field sketches are "domain-discovery input, not an approved migration". Candidates BP-CAND-0749..0756 reconcile it as `ACCEPTED` future specifications; profile cells `BP_GLOBAL_AC_001..012` remain `PENDING` for all eight rows.

| Requirement | Kind | Candidate(s) | BLUEPRINT.md source | Disposition |
|---|---|---|---|---|
| `BP-BLUEPRINT-0749-001` | control prerequisite | BP-CAND-0749 | L7499 26.1 Overview | DECISION::BP-BLUEPRINT-0749-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0750-001` | control prerequisite | BP-CAND-0750 | L7512 asset_categories | DECISION::BP-BLUEPRINT-0750-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0751-001` | control prerequisite | BP-CAND-0751 | L7520 assets | DECISION::BP-BLUEPRINT-0751-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0752-001` | atomic requirement | BP-CAND-0752 | L7531 asset_maintenance | DECISION::BP-BLUEPRINT-0752-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0753-001` | atomic requirement | BP-CAND-0753 | L7539 asset_transfers | DECISION::BP-BLUEPRINT-0753-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0754-001` | control prerequisite | BP-CAND-0754 | L7551 inventory_items | DECISION::BP-BLUEPRINT-0754-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0755-001` | control prerequisite | BP-CAND-0755 | L7561 inventory_items | DECISION::BP-BLUEPRINT-0755-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0756-001` | control prerequisite | BP-CAND-0756 | L7572 26.3 Workflows | DECISION::BP-BLUEPRINT-0756-001 / APPROVED_REQUIREMENT (future specification) |

**Contradictions and resolutions**

| # | Blueprint statement | Contradicts | Resolution |
|---|---------------------|-------------|------------|
| 1 | Carrying value derives from immutable transactions (line 7520). | `assets.current_value` is a writable column. | Resolved by this feature: derived valuation; column becomes legacy read-only. |
| 2 | Evidence follows the private file lifecycle; no public photo URL. | `assets.photo_url` and `store_*` evidence fields. | Resolved: reference by file id; until files ship, evidence is a typed reference. OPEN part: file lifecycle disabled by OWNER-FILE-001. |
| 3 | Depreciation comes from the approved accounting policy (line 7512). | `asset_categories.depreciation_rate` mutable number. | Resolved by policy versions. |
| 4 | Movement ledger with stable operation identity (line 7551). | Stock helper uses free-text `reference` + 10-minute window. | Resolved: durable `intent_id` unique key. |
| 5 | Specialist classes are separately required (line 7499 note). | None; consistent with PRODUCT_SPEC. | Kept. |
| 6 | Asset family exists in full-scope proposal. | Release profile: no asset rows in list A. | Resolved by scope: disabled in V1. |
| 7 | Blueprint sketches use unspecified money columns. | `INV-MONEY-*` demands currency on every money row. | Resolved: `numeric(18,4)` + ISO currency. OPEN: whether sub-unit currencies need integer minor units - decision id LB-07-FINANCE. |

---

## Acceptance Criteria (Gherkin)

### US-59.1 — Asset classes are enabled one at a time under their own policy

#### Scenario: Furniture can be enabled without enabling hazardous or clinical stock
*Acceptance criteria:* BP-BLUEPRINT-0749-AC-001

*   **Given** the ordinary-furniture asset class is enabled with its approved policy
*   **And** no specialist safety, custody or access contract exists for hazardous or clinical stock
*   **When** an administrator enables furniture assets
*   **And** the same administrator then tries to enable the hazardous or clinical class, and a user tries to register or move hazardous/clinical stock
*   **Then** furniture operations succeed under their own contract
*   **And** enabling the specialist class and every hazardous or clinical operation are denied with a typed `CLASS_NOT_ENABLED` reason until that class's own accounting, safety, custody and access contract is supplied and approved
*   **And** specialist accounting, safety, custody and access contracts remain separately required

#### Scenario: Valuation uses approved policy versions, not a category label
*Acceptance criteria:* BP-BLUEPRINT-0750-AC-001

*   **Given** a category with an approved accounting-policy version effective on the valuation date
*   **And** a second category lacking unit, currency, maintenance or effective-window policy
*   **When** someone changes a depreciation rate directly on the category label
*   **And** valuation is requested for assets of both categories
*   **Then** the label change does not alter valuation
*   **And** valuation uses the approved version's method, rate and life and immutable source transactions
*   **And** the incomplete category denies the affected valuation or operation and shows "unknown"

#### Scenario: Approval recipe is declared per asset class
*Acceptance criteria:* BP-BLUEPRINT-0756-AC-001

*   **Given** office furniture with a simple custody approval recipe
*   **And** medical stock with different safety, accounting and offline semantics
*   **When** the furniture recipe is applied to medical stock
*   **And** a class declaration is submitted for review
*   **Then** the generic reuse is rejected
*   **And** review requires each enabled class's exact safety, accounting and offline semantics

---

### US-59.2 — Asset identity, custody and value are derived

#### Scenario: Value and evidence cannot be overwritten
*Acceptance criteria:* BP-BLUEPRINT-0751-AC-001

*   **Given** a registered asset with stable school-scoped identity, acquisition evidence and exact purchase money and currency
*   **When** a client writes `current_value` or attaches a public photo URL
*   **And** a second registration reuses the barcode with different acquisition data
*   **Then** both writes are refused
*   **And** carrying value remains derived from transactions and evidence stays a private file reference
*   **And** the conflicting identity is refused and the historical asset is unchanged

#### Scenario: Custody handover never changes legal ownership
*Acceptance criteria:* BP-BLUEPRINT-0753-AC-001

*   **Given** an asset owned by school A held in custody by school A
*   **And** a destination school B with an authorized receiving principal
*   **When** custody is transferred to school B without an ownership transaction
*   **And** the handover is replayed, rejected, cancelled or left indeterminate
*   **Then** a distinct scoped handover and receipt exist with the exact base custody version
*   **And** legal ownership is unchanged until a separately approved ownership transaction is accepted
*   **And** rejected, cancelled and indeterminate outcomes stay explicit under replay

---

### US-59.3 — Maintenance completes only from inspected work

#### Scenario: Maintenance completes only with current acceptance evidence
*Acceptance criteria:* BP-BLUEPRINT-0752-AC-001

*   **Given** an open work order for an asset that is out of service
*   **And** a vendor timeout or an uninspected maintenance record
*   **When** the completion is posted without current acceptance evidence
*   **And** a complete record is later posted with acceptance by an independent inspector
*   **Then** no completed repair or return-to-service state is created for the first
*   **And** the second binds asset and work-order version, performer, instants, parts/meter findings, cost/currency/finance reference, inspection and next-due rule
*   **And** a correction retains the original work and approval provenance

---

### US-59.4 — Stock is a ledger of signed movements

#### Scenario: On-hand and available stock derive from signed movements
*Acceptance criteria:* BP-BLUEPRINT-0754-AC-001

*   **Given** an item with one exact unit of measure and zero stock
*   **When** receipt 10, reserve 4, release 2 and issue 3 are recorded under that exact unit and sign convention, then every request is replayed
*   **Then** on_hand is 7, active reservations are 2 and available is 5
*   **And** the reservation is not subtracted twice and the release is not added twice
*   **And** replays retain one movement with lot/serial/expiry, source/destination, approval, reason and time

*   **Given** the same item after that sequence
*   **When** a return, an inbound and an outbound transfer, a disposal, an authorized adjustment and a hold, release and consumption are each recorded in a separate run, with each request replayed
*   **Then** each run keeps one signed movement under the same unit and sign convention
*   **And** the resulting on_hand, active reservations and available equal the signed sum of the retained movements, with each active reservation counted once

#### Scenario: Counts and variances never overwrite the ledger
*Acceptance criteria:* BP-BLUEPRINT-0755-AC-001

*   **Given** a ledger balance of 10 and a physical count of 12
*   **And** a medical or food item without its safety and expiry contract
*   **When** a user tries to overwrite `current_stock` with the count or to mix incompatible units
*   **And** the count is recorded and a variance is investigated
*   **Then** the ledger is unchanged and a separate variance investigation and authorized correction are required
*   **And** on-hand, available, in-transit, quarantined and committed quantities stay distinct
*   **And** the specialist item stays disabled and valuation currency/method are never silently chosen

---

---

## Test Coverage Map

This map has 40 rows: each of the 8 PRODUCT_SPEC acceptance-criterion entries (ac_map) appears once per graph task D1..D5, exactly matching `features/anchors/BPB-ASSET-STOCK-MODEL.json`. D1 rows are `SPEC-CASE requirement-trace` (specification task). D2 rows are policy-helper cases, D3 rows are service/domain cases, D4 rows are controller/DTO or surface cases, D5 rows are acceptance cases. "Case status" says whether the named case already exists in the live repository ("existing case") or must be written ("new case, declared file" = added to an already declared spec file; "new case, new file" = the file itself is new and listed under `new_paths`). No test in the live repository was found that fully proves a criterion unless a row says "existing case".

| Scenario | Task | Requirement | AC | Executable anchor | Case status |
|----------|------|-------------|----|-------------------|-------------|
| Furniture can be enabled without enabling hazardous or clinical stock | D1 | `BP-BLUEPRINT-0749-001` | `BP-BLUEPRINT-0749-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Valuation uses approved policy versions, not a category label | D1 | `BP-BLUEPRINT-0750-001` | `BP-BLUEPRINT-0750-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Value and evidence cannot be overwritten | D1 | `BP-BLUEPRINT-0751-001` | `BP-BLUEPRINT-0751-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Maintenance completes only with current acceptance evidence | D1 | `BP-BLUEPRINT-0752-001` | `BP-BLUEPRINT-0752-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Custody handover never changes legal ownership | D1 | `BP-BLUEPRINT-0753-001` | `BP-BLUEPRINT-0753-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| On-hand and available stock derive from signed movements | D1 | `BP-BLUEPRINT-0754-001` | `BP-BLUEPRINT-0754-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Counts and variances never overwrite the ledger | D1 | `BP-BLUEPRINT-0755-001` | `BP-BLUEPRINT-0755-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Approval recipe is declared per asset class | D1 | `BP-BLUEPRINT-0756-001` | `BP-BLUEPRINT-0756-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Furniture can be enabled without enabling hazardous or clinical stock | D2 | `BP-BLUEPRINT-0749-001` | `BP-BLUEPRINT-0749-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-model-policy-helper.spec.ts::graph asset-stock-model policy BP-BLUEPRINT-0749-AC-001: Furniture can be enabled without enabling hazardous or clinical stock` | new case, new file |
| Valuation uses approved policy versions, not a category label | D2 | `BP-BLUEPRINT-0750-001` | `BP-BLUEPRINT-0750-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-model-policy-helper.spec.ts::graph asset-stock-model policy BP-BLUEPRINT-0750-AC-001: Valuation uses approved policy versions, not a category label` | new case, new file |
| Value and evidence cannot be overwritten | D2 | `BP-BLUEPRINT-0751-001` | `BP-BLUEPRINT-0751-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-model-policy-helper.spec.ts::graph asset-stock-model policy BP-BLUEPRINT-0751-AC-001: Value and evidence cannot be overwritten` | new case, new file |
| Maintenance completes only with current acceptance evidence | D2 | `BP-BLUEPRINT-0752-001` | `BP-BLUEPRINT-0752-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-model-policy-helper.spec.ts::graph asset-stock-model policy BP-BLUEPRINT-0752-AC-001: Maintenance completes only with current acceptance evidence` | new case, new file |
| Custody handover never changes legal ownership | D2 | `BP-BLUEPRINT-0753-001` | `BP-BLUEPRINT-0753-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-model-policy-helper.spec.ts::graph asset-stock-model policy BP-BLUEPRINT-0753-AC-001: Custody handover never changes legal ownership` | new case, new file |
| On-hand and available stock derive from signed movements | D2 | `BP-BLUEPRINT-0754-001` | `BP-BLUEPRINT-0754-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-model-policy-helper.spec.ts::graph asset-stock-model policy BP-BLUEPRINT-0754-AC-001: On-hand and available stock derive from signed movements` | new case, new file |
| Counts and variances never overwrite the ledger | D2 | `BP-BLUEPRINT-0755-001` | `BP-BLUEPRINT-0755-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-model-policy-helper.spec.ts::graph asset-stock-model policy BP-BLUEPRINT-0755-AC-001: Counts and variances never overwrite the ledger` | new case, new file |
| Approval recipe is declared per asset class | D2 | `BP-BLUEPRINT-0756-001` | `BP-BLUEPRINT-0756-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-model-policy-helper.spec.ts::graph asset-stock-model policy BP-BLUEPRINT-0756-AC-001: Approval recipe is declared per asset class` | new case, new file |
| Furniture can be enabled without enabling hazardous or clinical stock | D3 | `BP-BLUEPRINT-0749-001` | `BP-BLUEPRINT-0749-AC-001` | `JEST-CASE backend/src/assets/assets.service.spec.ts::BP-BLUEPRINT-0749-001 BP-BLUEPRINT-0749-AC-001: Furniture can be enabled without enabling hazardous or clinical stock` | new case, declared file |
| Valuation uses approved policy versions, not a category label | D3 | `BP-BLUEPRINT-0750-001` | `BP-BLUEPRINT-0750-AC-001` | `JEST-CASE backend/src/assets/assets.service.spec.ts::BP-BLUEPRINT-0750-001 BP-BLUEPRINT-0750-AC-001: Valuation uses approved policy versions, not a category label` | new case, declared file |
| Value and evidence cannot be overwritten | D3 | `BP-BLUEPRINT-0751-001` | `BP-BLUEPRINT-0751-AC-001` | `JEST-CASE backend/src/assets/assets.service.spec.ts::BP-BLUEPRINT-0751-001 BP-BLUEPRINT-0751-AC-001: Value and evidence cannot be overwritten` | new case, declared file |
| Maintenance completes only with current acceptance evidence | D3 | `BP-BLUEPRINT-0752-001` | `BP-BLUEPRINT-0752-AC-001` | `JEST-CASE backend/src/maintenance/maintenance-requests.service.spec.ts::BP-BLUEPRINT-0752-001 BP-BLUEPRINT-0752-AC-001: Maintenance completes only with current acceptance evidence` | new case, declared file |
| Custody handover never changes legal ownership | D3 | `BP-BLUEPRINT-0753-001` | `BP-BLUEPRINT-0753-AC-001` | `JEST-CASE backend/src/assets/assets.service.spec.ts::BP-BLUEPRINT-0753-001 BP-BLUEPRINT-0753-AC-001: Custody handover never changes legal ownership` | new case, declared file |
| On-hand and available stock derive from signed movements | D3 | `BP-BLUEPRINT-0754-001` | `BP-BLUEPRINT-0754-AC-001` | `JEST-CASE backend/src/assets/assets-stores-transaction.helper.spec.ts::BP-BLUEPRINT-0754-001 BP-BLUEPRINT-0754-AC-001: On-hand and available stock derive from signed movements` | new case, declared file |
| Counts and variances never overwrite the ledger | D3 | `BP-BLUEPRINT-0755-001` | `BP-BLUEPRINT-0755-AC-001` | `JEST-CASE backend/src/assets/assets-stores.service.spec.ts::BP-BLUEPRINT-0755-001 BP-BLUEPRINT-0755-AC-001: Counts and variances never overwrite the ledger` | new case, declared file |
| Approval recipe is declared per asset class | D3 | `BP-BLUEPRINT-0756-001` | `BP-BLUEPRINT-0756-AC-001` | `JEST-CASE backend/src/assets/assets.service.spec.ts::BP-BLUEPRINT-0756-001 BP-BLUEPRINT-0756-AC-001: Approval recipe is declared per asset class` | new case, declared file |
| Furniture can be enabled without enabling hazardous or clinical stock | D4 | `BP-BLUEPRINT-0749-001` | `BP-BLUEPRINT-0749-AC-001` | `JEST-CASE backend/src/assets/assets.controller.spec.ts::BP-BLUEPRINT-0749-001 BP-BLUEPRINT-0749-AC-001: Furniture can be enabled without enabling hazardous or clinical stock` | new case, declared file |
| Valuation uses approved policy versions, not a category label | D4 | `BP-BLUEPRINT-0750-001` | `BP-BLUEPRINT-0750-AC-001` | `JEST-CASE backend/src/assets/asset-categories.controller.spec.ts::BP-BLUEPRINT-0750-001 BP-BLUEPRINT-0750-AC-001: Valuation uses approved policy versions, not a category label` | new case, declared file |
| Value and evidence cannot be overwritten | D4 | `BP-BLUEPRINT-0751-001` | `BP-BLUEPRINT-0751-AC-001` | `JEST-CASE backend/src/assets/assets.controller.spec.ts::BP-BLUEPRINT-0751-001 BP-BLUEPRINT-0751-AC-001: Value and evidence cannot be overwritten` | new case, declared file |
| Maintenance completes only with current acceptance evidence | D4 | `BP-BLUEPRINT-0752-001` | `BP-BLUEPRINT-0752-AC-001` | `JEST-CASE backend/src/maintenance/maintenance-requests.controller.spec.ts::BP-BLUEPRINT-0752-001 BP-BLUEPRINT-0752-AC-001: Maintenance completes only with current acceptance evidence` | new case, declared file |
| Custody handover never changes legal ownership | D4 | `BP-BLUEPRINT-0753-001` | `BP-BLUEPRINT-0753-AC-001` | `JEST-CASE backend/src/assets/assets.controller.spec.ts::BP-BLUEPRINT-0753-001 BP-BLUEPRINT-0753-AC-001: Custody handover never changes legal ownership` | new case, declared file |
| On-hand and available stock derive from signed movements | D4 | `BP-BLUEPRINT-0754-001` | `BP-BLUEPRINT-0754-AC-001` | `JEST-CASE backend/src/assets/assets-stores.controller.spec.ts::BP-BLUEPRINT-0754-001 BP-BLUEPRINT-0754-AC-001: On-hand and available stock derive from signed movements` | new case, declared file |
| Counts and variances never overwrite the ledger | D4 | `BP-BLUEPRINT-0755-001` | `BP-BLUEPRINT-0755-AC-001` | `JEST-CASE backend/src/assets/assets-stores.controller.spec.ts::BP-BLUEPRINT-0755-001 BP-BLUEPRINT-0755-AC-001: Counts and variances never overwrite the ledger` | new case, declared file |
| Approval recipe is declared per asset class | D4 | `BP-BLUEPRINT-0756-001` | `BP-BLUEPRINT-0756-AC-001` | `JEST-CASE backend/src/assets/asset-inventory.controller.spec.ts::BP-BLUEPRINT-0756-001 BP-BLUEPRINT-0756-AC-001: Approval recipe is declared per asset class` | new case, declared file |
| Furniture can be enabled without enabling hazardous or clinical stock | D5 | `BP-BLUEPRINT-0749-001` | `BP-BLUEPRINT-0749-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-model-acceptance.spec.ts::graph asset-stock-model acceptance BP-BLUEPRINT-0749-AC-001: Furniture can be enabled without enabling hazardous or clinical stock` | new case, new file |
| Valuation uses approved policy versions, not a category label | D5 | `BP-BLUEPRINT-0750-001` | `BP-BLUEPRINT-0750-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-model-acceptance.spec.ts::graph asset-stock-model acceptance BP-BLUEPRINT-0750-AC-001: Valuation uses approved policy versions, not a category label` | new case, new file |
| Value and evidence cannot be overwritten | D5 | `BP-BLUEPRINT-0751-001` | `BP-BLUEPRINT-0751-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-model-acceptance.spec.ts::graph asset-stock-model acceptance BP-BLUEPRINT-0751-AC-001: Value and evidence cannot be overwritten` | new case, new file |
| Maintenance completes only with current acceptance evidence | D5 | `BP-BLUEPRINT-0752-001` | `BP-BLUEPRINT-0752-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-model-acceptance.spec.ts::graph asset-stock-model acceptance BP-BLUEPRINT-0752-AC-001: Maintenance completes only with current acceptance evidence` | new case, new file |
| Custody handover never changes legal ownership | D5 | `BP-BLUEPRINT-0753-001` | `BP-BLUEPRINT-0753-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-model-acceptance.spec.ts::graph asset-stock-model acceptance BP-BLUEPRINT-0753-AC-001: Custody handover never changes legal ownership` | new case, new file |
| On-hand and available stock derive from signed movements | D5 | `BP-BLUEPRINT-0754-001` | `BP-BLUEPRINT-0754-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-model-acceptance.spec.ts::graph asset-stock-model acceptance BP-BLUEPRINT-0754-AC-001: On-hand and available stock derive from signed movements` | new case, new file |
| Counts and variances never overwrite the ledger | D5 | `BP-BLUEPRINT-0755-001` | `BP-BLUEPRINT-0755-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-model-acceptance.spec.ts::graph asset-stock-model acceptance BP-BLUEPRINT-0755-AC-001: Counts and variances never overwrite the ledger` | new case, new file |
| Approval recipe is declared per asset class | D5 | `BP-BLUEPRINT-0756-001` | `BP-BLUEPRINT-0756-AC-001` | `JEST-CASE backend/src/common/graph-asset-stock-model-acceptance.spec.ts::graph asset-stock-model acceptance BP-BLUEPRINT-0756-AC-001: Approval recipe is declared per asset class` | new case, new file |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 59 (BPB-ASSET-STOCK-MODEL) from @features/feature-59-asset-stock-model.md on branch `feature/59-asset-stock-model`.

Scope: D2 policy helpers (class enablement, valuation policy resolution, stock equation, acceptance rule), D3 assets and maintenance services, D4 controllers and DTOs, D5 acceptance. Do not post accounting journals, do not enable specialist classes, do not add procurement payment effects (Feature 58).

Map every Gherkin scenario in the Test Coverage Map to its anchor in features/anchors/BPB-ASSET-STOCK-MODEL.json; a case marked "new" is written in the named declared file (or the listed new path) with exactly the anchor case name.
Order: migrations and Prisma schema -> DTOs and policy helpers (D2) -> services (D3) -> controllers, portal and native surfaces (D4) -> acceptance cases (D5).
Run the canonical backend verification (docker info first, then `node scripts/canonical-backend-verification.mjs run` and `check`), regenerate backend/openapi.json plus the TypeScript and Dart projections through the pinned scripts, and update the living reference docs named in this file.
Do not implement behavior that is not in this spec. A disabled row must have no reachable success path in the active release profile.
```

**Reference updates for this feature:** `docs/architecture/ROUTE_CLASSIFICATION.md`, `docs/architecture/RBAC.md` (asset capabilities), `backend/openapi.json` and generated clients, `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` (new clause if a stock-equation invariant is added).

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-ASSET-STOCK-MODEL.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-ASSET-STOCK-MODEL`: `backend/src/assets/asset-stock-model.controller.ts`, `backend/src/assets/asset-stock-model.helper.ts`, `backend/src/assets/dto/asset-stock-model.dto.ts`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check (`CANONICAL-SPECIFICATION-V1` for D1, `CANONICAL-BACKEND-V1` or the surface recipe for D2-D5)
- [ ] migrations applied and reversible; Prisma schema, `backend/openapi.json` and generated TypeScript/Dart clients regenerated through the pinned scripts and the whole diff reviewed
- [ ] isolation / authorization negative tests pass (cross-tenant, cross-school, cross-resource, stale-grant, group-root-without-leaf)
- [ ] UX states (loading, empty, error, offline/online-only, denied) and accessibility verified on the surfaces this feature touches; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated and no surface claims a row the active profile has not enabled
- [ ] database constraint test: a maintenance row cannot be `completed` without an acceptance row
- [ ] stock equation property test (random movement sequences) proves projection equals ledger sum and never negative
- [ ] DTO contract test proves `current_value`, `current_stock`, `photo_url`, `tenant_id` are rejected

---

## Out of Scope

- Acquisition, assignment, triage, disposal, replenishment, reports, device inputs and offline scan journeys: [Feature 58 — Asset and Stock Journeys](feature-58-asset-stock-journeys.md).
- Accounting journals, general ledger posting, tax: finance features.
- Medical, laboratory, food and hazardous stock rules: separate specialist features with named safety contracts.
- Fleet, library items, ICT device inventory and equipment of departments: their own `BP-DEPT-*` families.
- Spreadsheet import/export and attachments (files disabled in release 1).
- Native scanner UI and offline queue: native features and the API-sync feature ([Feature 57](feature-57-api-sync.md)).

---

## Release Status

| Row | State |
|-----|-------|
| `BP-BLUEPRINT-0749-001` .. `0756-001` | Not in list A, B or C of `FIRST_SCHOOL_PORTAL_V1` (asset family is a full-scope proposal row `BP-ASSET-001`). Disabled; routes absent or denied. |
| Waiting on owner decisions | Accounting policy values and currency (LB-07-FINANCE), asset-class scope, specialist contracts, file evidence (OWNER-FILE-001). |
| Post-launch | Ordinary furniture/equipment class first; consumable stock second; specialist classes only after their contracts. |

**Activation blockers from the register (generated).** 8 of the 8 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer for this feature:

**1. Specification integrity** - evidence that this spec is the correct, current, complete-enough expression of the intended outcome, and what would prove it wrong.

- PRODUCT_SPEC `BP-BLUEPRINT-0749..0756-001` are derived from BLUEPRINT.md chapter 26 (lines 7499-7572), itself marked a nonterminal candidate family; reconciliation accepts them only as future specifications.
- Live schema and code were read: mutable `current_value`, `photo_url`, `depreciation_rate`, `current_stock` and a 10-minute free-text dedup rule each contradict a clause; the model replaces them with versions, ledger and projection.
- Release profile and owner decisions show the asset family is not enabled in release 1, so no value claim is made now.

*Falsifiers (any of these returns the work to the earliest affected phase and repairs the clause before code is made green):*

- The school's auditor requires a different valuation basis than policy-version-derived carrying value.
- A real stock process cannot fit a single signed-ledger model (for example consignment stock).
- Specialist safety rules (medical, food, hazardous) arrive and conflict with the generic movement model.
- Operations show barcode identity is not unique per school.

**2. Implementation conformance** - requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control:

| Requirement | AC | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|---|---|---|---|---|---|---|
| `BP-BLUEPRINT-0749-001` | `BP-BLUEPRINT-0749-AC-001` | DECISION::BP-BLUEPRINT-0749-001 | PRODUCT-D2..D5-BPB-ASSET-STOCK-MODEL | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | stock_equation_mismatch, unit_policy_missing and ownership_transition_denied | Freeze affected movements, reconcile counts and reservation history, quarantine unsafe stock and append an authorized variance correction. |
| `BP-BLUEPRINT-0750-001` | `BP-BLUEPRINT-0750-AC-001` | DECISION::BP-BLUEPRINT-0750-001 | PRODUCT-D2..D5-BPB-ASSET-STOCK-MODEL | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | stock_equation_mismatch, unit_policy_missing and ownership_transition_denied | Freeze affected movements, reconcile counts and reservation history, quarantine unsafe stock and append an authorized variance correction. |
| `BP-BLUEPRINT-0751-001` | `BP-BLUEPRINT-0751-AC-001` | DECISION::BP-BLUEPRINT-0751-001 | PRODUCT-D2..D5-BPB-ASSET-STOCK-MODEL | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | stock_equation_mismatch, unit_policy_missing and ownership_transition_denied | Freeze affected movements, reconcile counts and reservation history, quarantine unsafe stock and append an authorized variance correction. |
| `BP-BLUEPRINT-0752-001` | `BP-BLUEPRINT-0752-AC-001` | DECISION::BP-BLUEPRINT-0752-001 | PRODUCT-D2..D5-BPB-ASSET-STOCK-MODEL | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | stock_equation_mismatch, unit_policy_missing and ownership_transition_denied | Freeze affected movements, reconcile counts and reservation history, quarantine unsafe stock and append an authorized variance correction. |
| `BP-BLUEPRINT-0753-001` | `BP-BLUEPRINT-0753-AC-001` | DECISION::BP-BLUEPRINT-0753-001 | PRODUCT-D2..D5-BPB-ASSET-STOCK-MODEL | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | stock_equation_mismatch, unit_policy_missing and ownership_transition_denied | Freeze affected movements, reconcile counts and reservation history, quarantine unsafe stock and append an authorized variance correction. |
| `BP-BLUEPRINT-0754-001` | `BP-BLUEPRINT-0754-AC-001` | DECISION::BP-BLUEPRINT-0754-001 | PRODUCT-D2..D5-BPB-ASSET-STOCK-MODEL | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | stock_equation_mismatch, unit_policy_missing and ownership_transition_denied | Freeze affected movements, reconcile counts and reservation history, quarantine unsafe stock and append an authorized variance correction. |
| `BP-BLUEPRINT-0755-001` | `BP-BLUEPRINT-0755-AC-001` | DECISION::BP-BLUEPRINT-0755-001 | PRODUCT-D2..D5-BPB-ASSET-STOCK-MODEL | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | stock_equation_mismatch, unit_policy_missing and ownership_transition_denied | Freeze affected movements, reconcile counts and reservation history, quarantine unsafe stock and append an authorized variance correction. |
| `BP-BLUEPRINT-0756-001` | `BP-BLUEPRINT-0756-AC-001` | DECISION::BP-BLUEPRINT-0756-001 | PRODUCT-D2..D5-BPB-ASSET-STOCK-MODEL | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | stock_equation_mismatch, unit_policy_missing and ownership_transition_denied | Freeze affected movements, reconcile counts and reservation history, quarantine unsafe stock and append an authorized variance correction. |

*Detect:* Stock-equation property test, `stock_equation_mismatch` metric, DTO contract tests, semgrep rules on raw SQL and legacy columns.

*Contain:* Profile row per asset class; specialist classes have no row; the old columns become read-only before removal.

*Reverse:* Switch reads back to legacy columns (dual-written); the ledger and custody history are append-only and are never deleted.

**3. Completion path**

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | Policy, identity, custody, valuation, maintenance and ledger tables and services merged; legacy columns read-only. |
| VERIFIED | 40 anchors pass with recorded mutation proofs and the worked stock example under concurrency. |
| CODE-CONVERGED | The INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H. |
| RELEASE-READY | A profile enables the ordinary furniture class after accounting policy values (LB-07-FINANCE) and approvals exist. |
| PRODUCTION-COMPLETE | A term of live use with zero projection-vs-ledger mismatches and every valuation either derived or explicitly unknown. |

*Critical journeys and SLO signals:* Critical journeys: register asset, move stock, complete maintenance; signals `stock_equation_mismatch`, `unit_policy_missing`, `ownership_transition_denied`.

*Observation window:* at least 28 days (the OWNER-OPS-001 convention) and no shorter than one complete school term after the first class is enabled, so a full term-end count and valuation cycle is observed.

*Owned follow-ups:* Specialist classes, spreadsheet import, journal posting. Owner: engineering lead; bursar for policy.

*FIXED-NOT-LIVE rule:* nothing in this feature may be reported fixed-but-not-live without a named owner action; the owner actions are: accounting policy values and currency, asset-class scope, and evidence-file decision (OWNER-FILE-001).

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

---
