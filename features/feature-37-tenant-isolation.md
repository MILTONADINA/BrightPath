# Feature: Tenant Isolation: Scoped Reads, Audit Search, Reports and Pagination Truth

**Feature ID:** 37  
**BrightPath feature:** BPA-TENANT-ISOLATION
**Branch pattern:** `feature/37-tenant-isolation`  
**Status:** Draft  
**Created:** 2026-10-09  
**Input:** Prove that tenant, school and resource isolation is enforced independently by NestJS predicates and database policies (never by labels, route guards or hidden navigation), that audit search and report views reveal only authorized facts with honest completeness, and that no support path reads across tenants without purpose, scope and expiry  
**Graph tasks:** PRODUCT-D1-BPA-TENANT-ISOLATION (spec) · PRODUCT-D2..D5-BPA-TENANT-ISOLATION (implementation)  
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-21](feature-21-identity-relationships.md) `PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS` (before this feature's D4/D5); [feature-26](feature-26-native-session-custody.md) `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Co-delivered cluster (mutual D3 prerequisites, delivered together): 01, 02, 05, 14, 15, 18, 19, 21, 30, 31, 36, 39, 42, 52, 73. Functional context (informative, not graph edges): [Feature 36 — Tenancy Lifecycle](feature-36-tenancy-lifecycle.md) (tenant and leaf-school topology, revocation)
**Related:** PRODUCT_SPEC BP-AUDIT-SEARCH-001, BP-REPORT-VIEW-001, BP-PAGE-COMPLETENESS-001, BP-SUPPORT-EXCEPTIONAL-ACCESS-001, BP-BLUEPRINT-0076/0080/0081/0083-001; BLUEPRINT.md 3.2, 3.3, 14.6; ADR-006; API_DESIGN_SPEC section 1; PLATFORM_INVARIANTS (INV-TRUTH-004, INV-AUTHZ, INV-VERIFY); owner decisions LB-06-F09, LB-06-F01, OWNER-API-001; CLAUDE.md rules 3, 8 and the recurring correctness invariants; release profile FIRST_SCHOOL_PORTAL_V1 list A rows 43 and 45 and control BP-PAGE-COMPLETENESS-001

---

## User Stories

### US-37.1: Search and view only authorized audit facts
**As a** school administrator or platform operator  
**I want to** search audit facts within my own purpose and scope, filtered by tenant/school/resource, actor/subject and time, with bounded pages and redaction  
**So that** I can investigate an incident without ever seeing an unauthorized event or a sensitive payload, even in exceptional support cases or after a retained event was tampered with

**Priority:** P1  
**Independent test:** As a school administrator, search the audit log and find only my school's events; as an operator, find only control-plane facts; a tampered event is detected and neither path leaks its payload  
**Acceptance scenarios:** see ### US-37.1 under Acceptance Criteria

### US-37.2: Isolation is enforced by the backend and the database, never by labels or client guards
**As a** security reviewer  
**I want** a family label, a route guard, a deep link, a modified client or a forged queued identifier to be unable to authorize a service-role query, with RLS and security-definer helpers proved under their real roles and the isolation tests covering file, event, job, provider, offline and export paths  
**So that** tenant isolation survives a missing predicate in any one layer and every path, not just GET, is mutation-tested

**Priority:** P1  
**Independent test:** Mutate one scope predicate on each path with a sibling-school and a foreign-tenant actor; the isolation suite fails with payload or existence leakage detected  
**Acceptance scenarios:** see ### US-37.2 under Acceptance Criteria

### US-37.3: Pagination tells the truth about completeness
**As a** school administrator or finance preparer  
**I want** a live list to promise only bounded, correctly ordered pages and a complete report or export to bind every page to one stable authorized snapshot or restart/fail explicitly  
**So that** no total, report or export silently omits or duplicates rows or leaks an unauthorized total when records change between pages

**Priority:** P1  
**Independent test:** Traverse more than two pages while rows are inserted, deleted and re-scoped; the live traversal meets its declared semantics and a snapshot export returns one stable cohort or a typed restart  
**Acceptance scenarios:** see ### US-37.3 under Acceptance Criteria

### US-37.4: View one authorized, bounded report projection with declared consistency
**As a** school leader or finance viewer  
**I want** each report to state whether it is empty, live, snapshot, capped, estimated or timed out and to show only the aggregate my authority allows  
**So that** a partial or estimated report can never masquerade as a complete exact cohort and a tenant-wide report principal cannot read a full cross-school learner record

**Priority:** P1  
**Independent test:** Open a report with a concurrent source change and a cap; the label says live and capped, not complete  
**Acceptance scenarios:** see ### US-37.4 under Acceptance Criteria

### US-37.5: Keep exceptional support access time-bound, purposeful and separately audited
**As a** platform owner  
**I want** any exceptional cross-tenant read to require exact purpose, approved target scope and an unexpired elevation, and to stop disclosing at expiry even mid-export  
**So that** support convenience never becomes standing access to school content; in the first release the row stays disabled (LB-06-F09)

**Priority:** P3  
**Independent test:** Attempt a cross-tenant read as an operator with no elevation; denied, audited and no payload  
**Acceptance scenarios:** see ### US-37.5 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-AUDIT-SEARCH-001): Audit search and view MUST return only facts the caller is authorized to see for one purpose and scope: tenant, school and resource predicates, actor/subject, time and filter predicates, snapshot/pagination and redaction are applied inside the query before pagination and counts, and exceptional support cases reveal neither unauthorized events nor sensitive payload.
- **FR-002** (BP-AUDIT-SEARCH-001): The platform operator's audit search covers control-plane facts only (tenant provisioning, activation, restriction and lift, invitation, grant and session operations); school administrators search their own school's facts; the operator is denied every school-content operation, including those where `platform_admin` currently appears in content allow-lists (LB-06-F09).
- **FR-003** (BP-AUDIT-SEARCH-001): A support actor without exact purpose, approved target scope and unexpired elevation MUST NOT read across tenants; expiry during an export MUST stop new disclosure and alert the access owner; a mutated retained event MUST be detected and both read and export MUST deny without payload leakage.
- **FR-004** (BP-BLUEPRINT-0076-001): An unapproved parent or family label, or a client guard, MUST NOT authorize a service-role query; only explicit scoped predicates and independently tested RLS paths count as isolation.
  - *A founder's onboarding rows from before the tenant (FR-004.a, BM-154, 2026-12-23, PROVISIONAL).* `onboarding_state` is unique on (`user_id`, `persona`), and a row the user saved before their tenant existed has a NULL `tenant_id`. In a session with a tenant, every onboarding-state read MUST return the user's own row whose `tenant_id` is the session tenant or NULL, and the first write (save, organization initialize, complete, create) MUST set a NULL `tenant_id` to the session tenant in the same statement or transaction as the write. There is no migration and no bulk backfill. Another user's row is never read or adopted. A row carrying a different tenant stays invisible, and a write for its persona refuses with 409, nothing overwritten. An impersonated session reads and adopts no NULL-tenant row (defence in depth: support access is refused in this release). A user whose tenant exists before any row (an invited administrator) is unchanged. A session with no tenant is outside this clause. PROVISIONAL (owner question): on the onboarding-state lists such a session gets an empty page without a cursor and `400 Invalid pagination cursor` with one (API-PAGE-AC-002). *Verified by:* `backend/src/onboarding/onboarding-state-adoption.http.spec.ts` and the existing specs of the changed files under `backend/src/onboarding/`, `backend/src/organization/` and `backend/src/analytics/`.
- **FR-005** (BP-BLUEPRINT-0080-001): RLS `USING` and `WITH CHECK` for insert, update and delete MUST be exercised under the actual client and maintenance roles; a security-definer helper with an unsafe `search_path` or missing tenant/purpose scope MUST fail review; every new table has RLS enabled and `tenant_id` (or a closed catalogue class).
- **FR-006** (BP-BLUEPRINT-0081-001): Bypassing a route guard through a direct URL, deep link, modified client or forged queued identifier MUST be denied independently by NestJS with no protected payload; client navigation and guards are presentation controls only.
- **FR-007** (BP-BLUEPRINT-0083-001): Isolation tests MUST mutate one scope predicate independently in the file, event, job, provider, offline and export paths using sibling-school and foreign-tenant actors and MUST detect both payload leakage and existence leakage; GET-only coverage is insufficient.
- **FR-008** (BP-PAGE-COMPLETENESS-001): Every list MUST declare `LIVE_KEYSET`, `SNAPSHOT` or `STATIC_BOUNDED` semantics, enforce a maximum page size of 100, bind tenant/resource scope, canonical filters/sort and an as-of policy inside the database query, and use stable opaque cursors; offset is allowed only for `STATIC_BOUNDED` catalogues or immutable `SNAPSHOT`s.
- **FR-009** (BP-PAGE-COMPLETENESS-001): Any UI, report, count or export claiming a complete cohort MUST bind every page to one stable authorized snapshot/version or restart/fail with a typed error; a duplicate-free live traversal MUST NOT be accepted as proof of historical completeness; unauthorized totals MUST NOT be revealed.
- **FR-010** (BP-PAGE-COMPLETENESS-001): Totals and aggregates MUST state their full authoritative cohort, currency and as-of version (no page totals presented as global); a filtered paginated view and its export for the same as-of cohort MUST agree exactly per currency.
- **FR-011** (BP-REPORT-VIEW-001): A report view MUST label empty, live, snapshot, capped, concurrent-source-change, filter/scope-change, timeout and estimate states, and MUST NOT leak data or masquerade as a complete exact cohort.
- **FR-012** (BP-REPORT-VIEW-001): A tenant-wide report principal without clinical, guardian or finance resource authority MUST receive only the minimum approved aggregate, never a full cross-leaf learner record; a principal authorized separately in schools A and B MUST receive a complete network projection with source-school attribution and separate currency totals, and removing B authority MUST remove B from rows, counts and exports.
- **FR-013** (BP-SUPPORT-EXCEPTIONAL-ACCESS-001): Exceptional support access MUST require exact purpose, approved target scope and an unexpired elevation, be separately audited, deny cross-tenant reads without all three, and stop new disclosure at expiry including during an export; it is a separate catalogued operation with minimum projection and alert, never an ordinary unscoped repository query.
- **FR-014** (BP-SUPPORT-EXCEPTIONAL-ACCESS-001): In FIRST_SCHOOL_PORTAL_V1 this row stays disabled and has no product operation (LB-06-F09); any direct database read is a recorded break-glass act of the owner, never a routine feature.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-AUDIT-SEARCH-001`, `BP-REPORT-VIEW-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 007..013 | 005..006 |
| `BP-BLUEPRINT-0076-001`, `BP-BLUEPRINT-0080-001`, `BP-BLUEPRINT-0081-001`, `BP-BLUEPRINT-0083-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-PAGE-COMPLETENESS-001` | CONTROL_PREREQUISITE / PILOT_TEMPLATE_UNAPPROVED | 007, 010..013 | 001..006, 008..009 |
| `BP-SUPPORT-EXCEPTIONAL-ACCESS-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- The catalogue binds 8 requirements (18 criteria) to this feature; the write set is the `organization` and `principal` modules, so anchors for audit, RLS and isolation-matrix checks that live elsewhere are declared as new paths on the D3/D4 tasks.
- BP-SUPPORT-EXCEPTIONAL-ACCESS-001 stays disabled with zero product operations in FIRST_SCHOOL_PORTAL_V1 (LB-06-F09); the row is specified here so that denial and absence are provable.
- The task catalogue and PRODUCT_SPEC agree that BP-REPORT-VIEW-001 owns BP-BLUEPRINT-0511-REPORT-AC-001 and BP-PAGE-COMPLETENESS-001 owns the payer-balance (BP-BLUEPRINT-0249-R03-AC-001) and statement-parity (BP-BLUEPRINT-0274-R04-AC-001) criteria. The behaviours behind the lecturer-workload, payer-balance and statement criteria live in academic/HR and finance modules outside this feature's write set (`organization/`, `principal/`), so their anchors prove the shared scope, completeness and as-of contract at the principal boundary and the owning domain features carry the module-level cases (see Blueprint Reconciliation, item 9).
- Pagination semantics follow API_DESIGN_SPEC section 1: cursor/keyset is the default, offset only over `STATIC_BOUNDED` or immutable `SNAPSHOT`; OWNER-API-001 sets live consistency, at most 100 rows per page and snapshot binding for any complete-cohort claim for list A.
- Backend Prisma connects as `service_role` and bypasses RLS; RLS is independent containment for roles that do not bypass it and can never repair an unscoped backend query.

## Edge Cases

- A globally valid UUID from another tenant or sibling school: validated in the same tenant/leaf/resource scope, answered 404.
- Aggregate over a filtered set where the filter removes all rows: empty is labeled "no authorized records", not zero-valued totals that look authoritative.
- Cursor presented by a different principal, tenant, query or version: fails safely with a typed error, no data.
- Snapshot expired between pages: typed restart; never a silently different cohort.
- Authority removed while an export is running: no further bytes beyond the declared bound; the access owner is alerted.
- Operator searches audit for a school-content event: only the control-plane fact (that something happened) is findable, never the content.
- Sort tie broken differently between pages: documented `LIVE_KEYSET` movement semantics apply; a `SNAPSHOT` must not move.
- Totals over several currencies: grouped by currency, never converted implicitly.

## Success Criteria

- **SC-001**: Every AC row of the eight requirements has a passing anchor in all four implementation tasks (D2-D5).
- **SC-002**: The isolation matrix (6 path classes x sibling-school and foreign-tenant actors x one mutated predicate each) fails under every mutation and passes when restored; zero payload or existence leaks.
- **SC-003**: A randomized pagination run (insert, delete, re-scope between pages) yields zero duplicate or missing rows in any declared-complete traversal and zero unauthorized totals.
- **SC-004**: The platform operator is denied 100 percent of school-content operations in the LB-21 suite while control-plane facts remain searchable.
- **SC-005**: Every list endpoint in the enabled profile declares its consistency semantics and a maximum page size of at most 100.

---

## Data Ownership & Isolation

This feature is the isolation floor for the others. Authorization is NestJS plus explicit tenant, leaf-school and resource predicates; RLS independently protects roles that do not bypass it.

| Rule | Requirement |
|------|-------------|
| **Read scope** | Predicates (tenant, leaf `organization_id`, resource relationship) are inside the database query before pagination, counts and aggregates; filtering after fetch is both a confidentiality and a pagination defect. |
| **Write scope** | Writes re-assert ownership in the same transaction; the actor and tenant come from the authenticated principal, never the body. |
| **Cross-tenant / cross-school** | Foreign ids: 404; lists: empty; totals never reveal existence. Log denials without protected identifiers or payloads. |
| **Capabilities** | `audit.search.school`, `audit.search.platform`, `report.view.<projection>`, `support.access.elevate` (disabled) are independent; no role label implies another; platform/global scope is a closed control-plane class. |
| **Delegation ceiling** | A school administrator can only delegate report/audit capabilities up to their own scope; an operator elevation requires purpose, target scope and expiry. |
| **Tenant-wide principals** | A valid tenant-wide actor has an exact tenant discriminant and named capability and still needs the operation's separately required school/resource relationship (ADR-006 SCHOOL-SCOPE-AC-008). |
| **Implementation** | Shared helpers `common/organization-scope.helper.ts`, `organization-tenant-guard`, `principal-approval-scope.helper.ts`, the keyset/complete-read helpers (`common/keyset-pagination.helper.ts`, `common/complete-read.helper.ts`); controllers never duplicate predicates. |

---

## Key Entities

- **Audit fact**: immutable event (actor, subject, tenant, school, resource, time, class, redacted payload digest).
- **Audit search request**: purpose, scope, filters, snapshot reference.
- **Elevation**: purpose + target scope + expiry for an exceptional support read (disabled at launch).
- **Page cursor / snapshot**: opaque, bound to principal, tenant, query, version and expiry.
- **Report projection**: named, versioned aggregate with consistency label and cohort statement.
- **Isolation matrix case**: path class x actor x mutated predicate.

---

## API Requirements

Existing routes in scope: `GET /organization/metrics`, `/organization/schools-with-counts`, `/organization/schools/:id/basic`, `/organization/billing/invoices`, `/principal/approvals/*`, `/principal/grade-release/*`, `POST /audit-logs` (write); proposed: audit search.

| Method | Endpoint | Capability | Purpose |
|--------|----------|------------|---------|
| `GET` | `/audit/search` | `audit.search.school` / `audit.search.platform` | Search authorized facts; `snapshot` required for page > 1 on mutable data |
| `POST` | `/audit/search/snapshots` | same | Create a bound snapshot (filter + scope + order + expiry) |
| `GET` | `/reports/:projection` | `report.view.<projection>` | One bounded projection with `consistency`, `cohort`, `as_of` fields |
| `POST` | `/support/elevations` | `support.access.elevate` | Disabled in FIRST_SCHOOL_PORTAL_V1; denial proof only |

List contract: `limit` default 25, max 100; `cursor` opaque; response carries `consistency` (`LIVE_KEYSET`|`SNAPSHOT`|`STATIC_BOUNDED`), `total` only when authorized and stated with its cohort/as-of; typed errors (`CURSOR_INVALID` 400, `SNAPSHOT_EXPIRED` 409 with restart hint, `ELEVATION_REQUIRED` 403); mutations idempotent by `intent_id`; throttled through the named throttler tiers (`short`/`medium`/`long`, `backend/src/app.module.ts`) with audit search and report reads on a dedicated per-principal bucket whose values are calibrated by LB-34 (a `429` carries `Retry-After`); authorization predicate = capability + tenant + leaf + resource, evaluated before count.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

**Portal (MUI v7)**: Audit search (school administrator; operator view limited to control-plane facts), Report views (principal/finance), list screens with the consistency chip.
**Native**: none (admin workflows stay on the portal).

States: **loading** skeleton; **empty** ("No authorized records match"); **error** typed with next step and preserved filters; **offline** ("You are offline; nothing was saved or exported"); **denied** neutral, no existence hint. Every report/list shows a visible consistency chip ("Live view", "Snapshot of 2026-10-09 10:00", "First 100 of an estimated cohort - not complete") and totals always name their cohort and currency. Accessibility: WCAG 2.2 AA, chips are text + icon, tables keep stable row identity and focus across paging (virtualization must preserve focus), keyboard-operable filters.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Existing: `audit_logs`, `security_audit_events`, `user_roles` (null `organization_id` is migration debt, never a wildcard), `organizations`/`schools` pairing (ADR-006). New (migrations, RLS on):
| Table | Key columns | Rules |
|-------|-------------|-------|
| `audit_search_snapshots` | id, tenant_id, `scope_kind` (`SCHOOL` or `PLATFORM_CONTROL_PLANE`), leaf `organization_id` (required when `scope_kind = SCHOOL`, CHECK-enforced), principal_id, filter_digest, scope_digest, order_digest, expires_at, cohort_count | Opaque id; bound to principal, tenant and leaf; a null `organization_id` is never a wildcard (ADR-006); expiry enforced |
| `support_elevations` | id, operator_id, purpose, target_tenant_id, target_scope_kind, target_organization_id, expires_at, approved_by | Closed control-plane catalogue class (no owning `tenant_id`; the target scope is server-derived from the approved request, never caller-selected) with an independently reviewed authorization contract per CLAUDE.md rule 5 and `INV-AUTHZ-028`; RLS deny-all for non-service roles; disabled at launch; append-only |
| `report_projection_versions` | projection, version, rule_version, effective_from | Global catalogue class (definitions only, never tenant data); independently reviewed; RLS read-only for non-service roles; versions the rule/source used |
Policy/RLS: every tenant-scoped table keeps `tenant_id`; policies tested under the real roles with `USING` and `WITH CHECK`; security-definer helpers have fixed `search_path` and explicit tenant/purpose arguments. Indexes: (tenant_id, created_at, id) for keyset order.

---

## Security, Privacy & Offline

**Threats**: IDOR by globally valid UUID; sibling-school reads; post-fetch filtering leaks; totals/counts that reveal existence; export beyond revoked authority; operator reading school content via allow-lists (`platform_admin` in content checks); tampered audit events; stale cursors across principals.

**PII classes**: audit payloads (redacted), report aggregates (minimum), learner records (never in cross-leaf aggregates).

**Audit events**: search executed (scope, filter digest, result count class), export started/ended, denial (reason code only), elevation (disabled), tamper detection.

**Offline**: online-only. No audit search, report or export runs offline; the offline state is explicit and nothing is saved or exported locally.

---

## Non-Functional Requirements

| Area | Requirement |
|------|-------------|
| Latency | Planning values, not approved thresholds (UX_SPEC section 9; OWNER-UX-001 Q1: thresholds are frozen from measurement and recorded as versioned profile evidence): p95 under 600 ms for a page of up to 100 rows at one school, index-backed keyset seeks; snapshot creation under 2 s for 10,000 events. A measured value above a planning value is a profile decision, not a silent pass. |
| Scale | Per school: up to 1,500 learners, 150 staff; audit up to 1 M events per year with partition-friendly keys. |
| Data budget | Planning value (profile evidence as above): a 100-row page under 60 KB over the constrained mobile profile; exports are server-side durable operations, not client downloads of loaded rows. |
| Availability / RPO / RTO | Failing closed on authorization lookup outage (503, no data). This feature claims no RPO/RTO of its own: the platform targets (RTO 4 h, RPO 24 h) are evidence-gated by OWNER-OPS-001 and may be stated only while the backup heartbeat is green (at most 26 h since the last success), a real-artifact restore receipt is at most 35 days old and the school keeps paper registers; until the first seven green nights and one production restore exist no RPO/RTO statement is made in any document or screen. |
| Localisation | English at launch; dates in the school time zone with UTC storage; currencies grouped, never converted. |
| Accessibility | WCAG 2.2 AA; stable row identity under virtualization. |
| Retention | Audit facts retained per the legal matrix (LB-08) and append-only; snapshots expire (default 15 minutes) and are purged. |

---

## Observability & Operations

- **Metrics** (no tenant or school labels): `authz_denied_total{operation_class,reason}`, `cursor_invalid_total`, `snapshot_expired_total`, `audit_search_total{scope_class}`, `report_consistency_label_total{label}`, `isolation_suite_failures_total`, `export_authority_revoked_total`.
- **Logs/traces**: denials logged with request id and reason code only; never ids of protected objects or payloads.
- **Alerts / SLO**: page on any (count > 0) cross-scope read detected by the canary tenant, on any tamper detection and on any operator content-operation success; warn on `cursor_invalid_total` and `authz_denied_total` above the threshold set under OPS-ALERTING-001 (OPEN: owner value; recommended default for the controlled release: more than 20 per principal in 5 minutes, recalibrated from the first 7 days of production data). Thresholds and on-call owner come from OPS-ALERTING-001 / OWNER-OPS-001, never from code defaults.
- **Audit**: transactional with the effect; reads of audit are themselves audited.
- **Runbooks**: "cross-scope read suspected", "audit tamper detected", "export authority revoked", "stale snapshot".
- **Support tooling**: counts and states; no payload viewer.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation / recovery |
|---------|-----------|------------------------|---------------------------|
| Authorization lookup unavailable | dependency error | 503 "temporarily unavailable"; no data | Retry; fail closed |
| Concurrent insert/delete between pages | declared semantics | Live: documented movement; snapshot: unchanged | Snapshot restart on expiry |
| Cursor of another principal/query | binding check | Typed `CURSOR_INVALID` | Re-run the query |
| Authority revoked mid-export | per-chunk recheck | Export stops with typed reason | Re-request after re-authorization |
| Lost response on snapshot creation | idempotent by intent | Same snapshot returned | Reuse id |
| Tampered audit event | integrity check | Search/export deny that range | Incident runbook |
| Partial write of audit with effect | transaction | All or nothing | Retry |
| Revoked operator mid-search | live authority recheck | Next page denied | New authorized actor restarts |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating**: BP-AUDIT-SEARCH-001 and BP-REPORT-VIEW-001 are list A (proposed-ENABLED candidates; draft, unapproved); BP-PAGE-COMPLETENESS-001 is a referenced control; BP-SUPPORT-EXCEPTIONAL-ACCESS-001 is disabled and denied.
- **Migration order**: add snapshot/elevation/projection-version tables; add keyset indexes; switch list endpoints to declared semantics one module at a time; remove offset over mutable data after the compatibility window.
- **Data import**: none.
- **Flag / kill switch**: per-operation catalogue state; global "audit search off" that keeps writes.
- **Rollback**: previous list implementation behind the catalogue flag until the window ends; never rolls back predicates.
- **Mixed-version**: old clients using `page` receive typed `PAGINATION_UPGRADE_REQUIRED` only on mutable data.

---

## Dependencies, Risks & Open Questions

**Upstream**: Feature 36 (topology and revocation), ADR-006, ADR-007 catalogue. **Downstream**: every list, report and export feature, and [Feature 33](feature-33-security-operations.md) / [Feature 38](feature-38-transport.md) scope reads.

| Risk | Mitigation |
|------|-----------|
| `platform_admin` still appears in content allow-lists | LB-21 denial suite; semgrep rule for role-title allow-lists |
| Offset pagination over live data persists in prototypes | Declared semantics per list; gate fails on undeclared lists |
| Totals computed after fetch | Predicates inside queries; mutation tests |
| Snapshot storage growth | Expiry and purge; size bound |

**Open questions**
1. Does the operator audit search ever need school-content facts (LB-33 tabletop may reverse F09)? Owner: owner; after the LB-33 tabletop.
2. Final retention for audit facts and snapshots. Owner: counsel via LB-08; open.
3. Whether the write set should be widened to the finance and academic/HR modules that compute the payer-balance, statement and lecturer-workload projections, or the `principal/` anchors are accepted as the shared-contract proof (see reconciliation 9). Owner: graph owner; no decision id; due before D3 starts. Recommended default: keep the `principal/` anchors as shared-contract proof only, and record in Release Status that `BP-BLUEPRINT-0249-R03`, `0274-R04` and `0511-REPORT` stay unverified at module level until the finance and academic/HR features carry their own cases.
4. OPEN, engineering lead, before D3 starts: the declared write paths do not include `supabase/migrations`, `backend/prisma/schema.prisma`, `backend/openapi.json`, `packages/*` or `backend/src/audit/**`, yet this spec adds three tables, keyset indexes, an audit-search route and regenerated clients. Recommended default: add them to D3/D4 through the task catalogue (same mechanism as [Feature 15](feature-15-durable-process.md) C1); until then anchors outside them are placement, not evidence, and no D3 state is reported VERIFIED.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-MODULE-PATH-WIDEN** (DECIDED). Per-feature module and test paths outside the declared write sets (PATH-GAP items and 'amend graph write paths' questions): audit, academic, gdpr, hr, mentorship, platform, security/maintenance, attendance pages, sync, scripts/, .github/workflows, vercel.json, portal and Flutter test files. How are they admitted? **Decided value:** Same mechanism as STRUCT-CATALOGUE-REBIND but a separate, per-feature GRAPH-TASKS edit; it is NOT covered by the four-glob rebind and must not be reported as done. Each exact path is added to the owning D2-D5 task before that task starts. Defaults per feature where the spec offers an in-boundary alternative: 02 delivers assessment persistence under feature 01's footprint; 35 keeps manifests and bindings as signed content-addressed files (no table); 37 keeps principal/ anchors as shared-contract proof and records BP-BLUEPRINT-0249-R03, 0274-R04 and 0511-REPORT as unverified at module level; 45 hosts mentorship under backend/src/alumni/** until widened; 75 and 85 deliver pure policy and observe-only admission first; 77 wraps the academic/research-projects prototype through the university facade instead of widening into academic/. Paths to add: 01 backend/src/attendance/** and portal attendance pages; 04 lead route and reviewer screens; 07 clinical-* files and backend/src/sync/* (removal of clinic_visits from ALLOWED_SYNC_TABLES stays a feature 57 obligation); 15 backend/src/audit/** and storage modules; 17 backend/src/hr/** and pages/staff; 24 backend/src/academic/** and backend/src/gdpr/**; 33 backend/src/security/** and backend/src/maintenance/**; 36 platform slug/domain/deletion modules; 46 apps/portal/src/pages/alumni/ operator page; 49, 50, 51, 52, 53, 54, 55, 56 the named portal *.test.tsx and one Flutter widget test path per touched screen; 73 portal OAuth/Bearer files; 76 webhook processor, integrations-webhooks controller/service/DTO and the platform probe/SSRF guard; 78 settings/security/platform audit-read code; 80 scripts/, .github/workflows/, vercel.json and Flutter tests (workflow edits keep the protected-path rules).
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-RETENTION** (DECIDED-PENDING-EVIDENCE). Retention and legal-hold periods across 40+ specs (audit facts, operational logs, files, messages, tickets, membership history, reading history, visitor/round/incident evidence, archived tenants, events, receipts, job rows, error reports, signals, outbox payloads, consumed-invitation hashes). **Decided value:** Counsel sets every period in the LB-08 matrix; no retention period is defaulted in code (convention 14) and nothing is collected for real before the matrix exists. Provisional planning targets handed to counsel as the brief: platform audit facts and denial facts referencing restricted domains never shorter than the longest case retention the matrix sets (feature 10); visitor entries and round observations 12 months, incident evidence per matrix with legal hold (feature 33); non-financial provider receipts 13 months, financial receipts kept with the financial record they settle (feature 55); job rows 30 days completed and 90 days failed/blocked/cancelled with payloads nulled at completion (feature 95); backend error reports at most 30 days (LB-26, feature 83); event feed: no promised horizon, full resync beyond the watermark (feature 26); tertiary signal/evidence per feature 85 NFR; archived-tenant deletion after confirmed data return within counsel's period, with backup age-out shorter than the deletion promise or purge-on-request (LB-06-F12, LB-08-RIGHTS-INCIDENT). Every implementation reads the period from a versioned policy row and refuses to purge or to promise retention when the row is absent. Evidence that changes it: counsel's signed matrix (draft 2026-11-13, final 2026-11-27).
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-37-1** (DECIDED). Does the operator audit search ever need school-content facts? **Decided value:** No: operator audit search covers control-plane facts only; re-open only if the LB-33 tabletop shows a containment step impossible without it, then by a new decision, not a quiet widening.
- **O-52-3** (DECIDED). Is cohort_total SNAPSHOT only or may it be LIVE with an estimate flag? **Decided value:** SNAPSHOT only for any total that claims completeness; a LIVE count is not offered in release 1 (list pages show a page count and a completeness flag, never a page sum as a total).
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
- Unit: scope predicate builders, cursor/snapshot binding, consistency-label function, projection minimizer.
- Integration (real PostgreSQL): RLS under real roles with `USING`/`WITH CHECK`; keyset seeks with concurrent mutation; snapshot expiry; two tenants and two sibling leaf schools (`BP-AUTHORITY-AC-002`).
- Contract: OpenAPI exposes `consistency`, `cohort`, `as_of`; pagination DTO max 100; TS/Dart projections regenerated.
- End-to-end (Playwright): direct URL/deep link bypass as a teacher and as a foreign-tenant admin; report chips; export authority revocation.
- Security: IDOR matrix over file/event/job/provider/offline/export, operator-vs-content suite (LB-21), tamper detection, stale cursor replay.
- Load: 100-row pages at 1,500 learners / 1 M audit events.
- Mutation targets: each scope predicate, cursor binding, snapshot expiry, projection minimizer, label function.

---

## DevSecOps & Supply Chain

**Baseline for every feature:** backend Prisma runs as `service_role` and bypasses RLS, so every tenant/school/resource-scoped query carries explicit predicates (RLS is the independent second layer). Semgrep rules live in `.claude/semgrep/brightpath-invariants.yml`; new invariant checks are added there, not as one-off scripts. No secret appears in code, fixtures, logs or receipts; keys rotate through the secret store. A new dependency needs a licence check (`scripts/check-production-licenses.mjs`), a frozen lockfile, an SBOM entry (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`) and a CVE policy decision. No Edge Function is deployed in the first profile (J-C16). Service roles are least privilege.

**STRIDE:** Spoofing - principal from the session only; Tampering - append-only audit with integrity check; Repudiation - audited reads/exports; Information disclosure - the core risk: predicates inside queries, minimum projections, no existence oracle; Denial of service - page cap 100, bounded query complexity, snapshot caps; Elevation - labels/guards grant nothing, operator denied content.
**ASVS/API Top 10:** ASVS V4 (access control), V8; API1 (BOLA), API3, API5, API4 (unrestricted resource consumption - page caps).
**SAST/semgrep:** existing rules for unscoped Prisma queries and unchecked writes stay at or below the ratchet; add rules for role-title allow-lists naming `platform_admin` in content checks and for list endpoints without a declared consistency.
**Dependencies:** none new.

---

## Code Quality & Consistency

**Baseline for every feature:** controller -> service -> helper layering; class-validator DTOs on every endpoint; typed error envelope with registered error codes; god-file caps (backend `*.service.ts` <= 200 lines, `*.controller.ts` <= 150, portal src <= 300, Flutter lib <= 200; specs exempt) met by extracting `-helper.ts`/`-guard.ts` files; generated files (`apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml`, OpenAPI clients) are never hand-edited; all schema changes through `supabase/migrations/YYYYMMDDHHMMSS_description.sql` with RLS enabled.

**Reuse (name them):** `common/organization-scope.helper.ts`, `common/organization-tenant-guard`, `organization-tenant-root.guard.ts`, `principal-approval-scope.helper.ts`, `common/keyset-pagination.helper.ts`, `common/id-cursor-page.helper.ts`, `common/complete-read.helper.ts`, `common/materialization-limit.helper.ts`, `AuditService`. Files stay under the caps via helper extraction. Error codes registered (`CURSOR_INVALID`, `SNAPSHOT_EXPIRED`). Consistent with sibling features 33/36/38 (scope vocabulary).

---

## UX Content, Design System & Accessibility

- **Design system:** MUI v7 table, chip and alert components; consistency chips use theme tokens with contrast checks.
- **Navigation:** Audit and Reports under the admin area; items absent unless the capability is held; deep links to absent items land on a neutral page.
- **Microcopy:** "This view is live and may change while you page." / "This is a snapshot taken at 10:00; refresh to see newer records." / "Showing the first 100 records. This is not the complete list." / "No records you are allowed to see match these filters."
- **Localisation/RTL:** strings externalised, mirrored layouts, dates in school time zone, numbers per locale, currency codes always shown.
- **Low-bandwidth:** 100-row pages under 60 KB; exports are server-side jobs with progress, not large client downloads.
- **WCAG 2.2 AA:** keyboard filter and paging, focus return after dialogs, virtualization preserving focus and row identity, 4.5:1 contrast, table headers announced; axe and keyboard-only runs in Playwright.

---

## Compliance & Data Governance

- **Data classes:** audit facts (operational, may reference personal data), report aggregates (minimum), learner/financial detail (only through authorized, minimum projections).
- **Minimisation:** payload digests rather than raw payloads in search results; aggregates preferred over rows.
- **Lawful basis/consent:** school as controller; operator access limited to control-plane facts (LB-06-F09); break-glass disclosed per agreement and LB-08.
- **Retention/deletion:** audit facts per legal matrix; snapshots expire and are purged.
- **Subject access/export:** school administrators handle requests manually in the first release; the audit trail supports it.
- **Cross-border:** hosting per LB-28; no cross-border support access.
- **Audit trail:** audit reads and exports are themselves audit facts.

---

## Documentation & Support

**Baseline for every feature:** Swagger decorators on every endpoint and `backend/openapi.json` regenerated with `npm run swagger:export` (CI gate `openapi-freshness`); the living reference documents named under "Reference updates" are changed in the same pull request; the owner-facing runbook entries listed in Observability & Operations exist before the feature is marked done.

Swagger for list/report/audit routes including consistency fields; administrator guide "Reading reports: live, snapshot and capped"; operator runbook "Control-plane audit search"; break-glass procedure (owner, LB-08); release note "support access is not a product feature"; update `docs/architecture/MULTI_TENANCY.md` and `RBAC.md` where predicates or capabilities change.

---

## Blueprint Reconciliation

BLUEPRINT.md spans: sections 3.2 and 3.3 (isolation by execution path; non-disclosure; lines 670-717), 3.10 (conformance evidence), 14.6 (pagination, search and exports; line 3163) and the sources of BP-AUDIT-SEARCH-001 / BP-REPORT-VIEW-001 (sections 14.6, 15.7-15.8). Candidates (all `ACCEPTED`): BP-CAND-0040, 0076, 0079, 0080, 0081, 0082, 0083, 0088, 0130, 0249, 0274, 0381, 0394, 0432, 0501, 0511.

| # | BLUEPRINT.md says | PRODUCT_SPEC / decision / profile / code says | Resolution |
|---|-------------------|----------------------------------------------|------------|
| 1 | Offset limited to `STATIC_BOUNDED` or `SNAPSHOT` (14.6) | Code lists use offset `page`/`limit` over live data (for example security rounds) | **Resolved by requirement**: lists declare semantics; undeclared lists fail a gate; migration through the compatibility window |
| 2 | Cursor pagination default | OWNER-API-001: live consistency, <= 100 rows, any complete-cohort claim binds to a snapshot | **Resolved**: consistent; the owner decision narrows scope to list A |
| 3 | Explicitly authorized platform/support operation (3.2) | LB-06-F09: BP-SUPPORT-EXCEPTIONAL-ACCESS-001 disabled; operator audit search is control-plane only | **Resolved**: row specified, disabled, denial-proven |
| 4 | Platform role is not a tenant-content identity | `platform_admin` appears in content allow-lists (for example assessment-ownership) | **OPEN**: LB-21 must prove the operator is denied every school-content operation; owner packet LB-06-F09 / LB-21 |
| 5 | RLS tested under real roles (3.2) | Backend uses `service_role`, RLS cannot repair unscoped queries; prior audit: RLS on all 395 tables, advisor 0 ERROR | **Resolved**: both layers tested independently |
| 6 | Export is durable, content-addressed, frozen cohort (14.6) | Exports disabled in the first profile (list B, OWNER-EXPORT-001); school-administrator return only via the F12 increment | **Resolved**: export criteria proved on the report/audit paths that exist; export operations stay disabled |
| 7 | Reports per leaf school with network projection | Staff-only, one standalone school (LB-04); network projection is later | **Resolved**: BP-BLUEPRINT-0501 proved with two sibling leaves in test only (`BP-AUTHORITY-AC-002`) |
| 8 | Sibling-school and foreign-tenant fixtures for every path | Production has one school | **Resolved**: two tenants and two sibling leaves in test; one school never stands in for that evidence |
| 9 | Network and aggregate reporting uses an explicitly authorized minimum projection and complete scoped cohort (3.3, 14.6, BP-CAND-0249/0274/0501/0511) | PRODUCT_SPEC and the catalogue both map the payer, statement, network and lecturer-workload criteria to BP-PAGE-COMPLETENESS-001 or BP-REPORT-VIEW-001; the code that computes those projections is in finance and academic/HR modules outside this write set | **Resolved by scope note**: the criteria stay in this feature; anchors sit in `principal/` specs; the finance and HR features own the module-level cases; widening the write set is a graph-owner choice (Open question 3) |

---

## Acceptance Criteria (Gherkin)

### US-37.1 — Search and view only authorized audit facts

#### Scenario: BP-AUDIT-SEARCH-AC-001 — audit search reveals no unauthorized event or sensitive payload
*Requirement BP-AUDIT-SEARCH-001; PRODUCT_SPEC criterion BP-AUDIT-SEARCH-AC-001.*  
*   **Given** audit facts from two tenants and two sibling schools, with sensitive payload fields
*   **And** a school administrator, a platform operator and an exceptional support case
*   **When** each searches with tenant/school/resource, actor/subject, time and filter predicates across more than one page
*   **Then** the school administrator sees only own-school facts and the operator only control-plane facts
*   **And** redaction removes sensitive payload and totals never include unauthorized events
*   **And** the exceptional support case also reveals neither unauthorized events nor payload

#### Scenario: BP-BLUEPRINT-0079-R01-AC-001 — support actor without purpose, scope and unexpired elevation cannot read across tenants
*Requirement BP-AUDIT-SEARCH-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0079-R01-AC-001.*  
*   **Given** a support actor without exact purpose, approved target scope or an unexpired elevation
*   **When** the actor reads another tenant's audit facts
*   **And** an elevation expires during an export
*   **Then** the read is denied and audited without payload
*   **And** the export stops new disclosure at expiry and alerts the access owner

#### Scenario: BP-BLUEPRINT-0432-R01-AC-001 — tampered retained event detected; read and export deny without leakage
*Requirement BP-AUDIT-SEARCH-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0432-R01-AC-001.*  
*   **Given** one retained audit event that has been mutated
*   **When** an unauthorized support principal reads and exports
*   **Then** tampering is detected
*   **And** both disclosure paths deny without payload leakage

---

### US-37.2 — Isolation is enforced by the backend and the database, never by labels or client guards

#### Scenario: BP-BLUEPRINT-0076-AC-001 — labels and client guards cannot authorize a service-role query
*Requirement BP-BLUEPRINT-0076-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0076-AC-001.*  
*   **Given** an unapproved parent label and a client-side guard that allows the action
*   **And** a service-role Prisma query path
*   **When** the request is made with only the label or client guard as authority
*   **Then** the query is not authorized; only explicit scoped predicates and independently tested RLS paths count

#### Scenario: BP-BLUEPRINT-0080-AC-001 — RLS USING/WITH CHECK proved under real roles; unsafe security-definer fails review
*Requirement BP-BLUEPRINT-0080-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0080-AC-001.*  
*   **Given** the actual client and maintenance database roles
*   **And** a security-definer helper with an unsafe search_path or missing scope
*   **When** insert, update and delete are exercised under each role and the helper is reviewed
*   **Then** USING and WITH CHECK both deny cross-scope rows under each role
*   **And** the unsafe helper fails the review check

#### Scenario: BP-BLUEPRINT-0081-AC-001 — guard bypass by URL, deep link, modified client or forged queued id is denied by NestJS
*Requirement BP-BLUEPRINT-0081-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0081-AC-001.*  
*   **Given** a user who lacks the capability and a client with its route guard bypassed
*   **When** the user opens the direct URL, a deep link, sends a modified-client request and replays a forged queued identifier
*   **Then** NestJS denies each independently and returns no protected payload

#### Scenario: BP-BLUEPRINT-0083-AC-001 — isolation mutation covers file, event, job, provider, offline and export paths
*Requirement BP-BLUEPRINT-0083-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0083-AC-001.*  
*   **Given** sibling-school and foreign-tenant actors and one mutated scope predicate per path
*   **When** the isolation suite runs against the file, event, job, provider, offline and export paths
*   **Then** both payload leakage and existence leakage are detected on every path

---

### US-37.3 — Pagination tells the truth about completeness

#### Scenario: BP-PAGE-COMPLETENESS-AC-001 — live traversal meets declared semantics; complete export is one stable cohort or typed restart
*Requirement BP-PAGE-COMPLETENESS-001; PRODUCT_SPEC criterion BP-PAGE-COMPLETENESS-AC-001.*  
*   **Given** a list of more than two pages with concurrent insert, update, delete and authorization changes
*   **When** a live traversal runs
*   **And** a complete-report or export traversal runs
*   **Then** the live traversal meets exactly its declared page-consistency semantics
*   **And** the complete traversal returns one stable authorized cohort or a typed restart/failure
*   **And** a duplicate-free live traversal is not accepted as proof of historical completeness

#### Scenario: BP-BLUEPRINT-0082-R01-AC-001 — bounded stable scoped cursors; no unauthorized totals; live vs snapshot distinguished
*Requirement BP-PAGE-COMPLETENESS-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0082-R01-AC-001.*  
*   **Given** more than two pages with foreign resources and concurrent scope changes
*   **When** pages are requested
*   **Then** bounded stable scoped cursors are enforced
*   **And** unauthorized totals are omitted
*   **And** live traversal and complete snapshot are distinguished in the response

#### Scenario: BP-BLUEPRINT-0249-R03-AC-001 — payer projection is complete, currency-grouped and as-of; paging cannot drop an obligation
*Requirement BP-PAGE-COMPLETENESS-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0249-R03-AC-001.*  
*   **Given** a payer with settled, pending, disputed and indeterminate amounts
*   **When** the payer projection is read across pages
*   **Then** a complete currency-grouped as-of projection is returned and paging cannot remove an obligation from the total

#### Scenario: BP-BLUEPRINT-0274-R04-AC-001 — filtered paginated view and export agree by currency
*Requirement BP-PAGE-COMPLETENESS-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0274-R04-AC-001.*  
*   **Given** a filtered paginated view and an export for the same as-of cohort
*   **When** totals are compared
*   **Then** they agree exactly by currency with no unauthorized rows, omitted pages or implicit conversion

#### Scenario: BP-BLUEPRINT-0394-AC-001 — LIVE_KEYSET need not freeze history; SNAPSHOT returns exact cohort or typed restart
*Requirement BP-PAGE-COMPLETENESS-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0394-AC-001.*  
*   **Given** sort ties, a filter and a principal that change between pages
*   **When** a LIVE_KEYSET traversal continues
*   **And** a SNAPSHOT traversal continues
*   **Then** LIVE_KEYSET does not pretend to freeze a historical cohort
*   **And** SNAPSHOT returns its exact complete cohort or a typed restart

---

### US-37.4 — View one authorized, bounded report projection with declared consistency

#### Scenario: BP-REPORT-VIEW-AC-001 — report states are labeled and never masquerade as a complete exact cohort
*Requirement BP-REPORT-VIEW-001; PRODUCT_SPEC criterion BP-REPORT-VIEW-AC-001.*  
*   **Given** reports in the states empty, live, snapshot, capped, source-changing, filter/scope-changing, timed-out and estimated
*   **When** each report is viewed
*   **Then** each state is labeled, none leaks data and none presents itself as a complete exact cohort

#### Scenario: BP-BLUEPRINT-0082-R02-AC-001 — report paging: bounded stable cursors and snapshot vs live labeled
*Requirement BP-REPORT-VIEW-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0082-R02-AC-001.*  
*   **Given** more than two pages with foreign resources and concurrent scope changes in a report
*   **When** pages are requested
*   **Then** cursors are bounded, stable and scoped, unauthorized totals are omitted and live is distinguished from snapshot

#### Scenario: BP-BLUEPRINT-0088-R01-AC-001 — tenant-wide report principal gets only the minimum approved aggregate
*Requirement BP-REPORT-VIEW-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0088-R01-AC-001.*  
*   **Given** a tenant-wide report principal without clinical, guardian or finance resource authority
*   **When** a report is requested
*   **Then** only the minimum approved aggregate is returned, never a full cross-leaf learner record

#### Scenario: BP-BLUEPRINT-0501-FRESH013-AC-001 — two-school network projection with attribution; removing B removes B everywhere
*Requirement BP-REPORT-VIEW-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0501-FRESH013-AC-001.*  
*   **Given** a principal authorized in school A and separately in school B
*   **When** the permitted network projection is produced
*   **And** authority for B is removed and the projection and export are produced again
*   **Then** the complete projection attributes rows to their source school with separate currency totals
*   **And** rows, counts and exports no longer disclose B

#### Scenario: BP-BLUEPRINT-0511-REPORT-AC-001 — lecturer workload projection is exact, versioned, current and scoped
*Requirement BP-REPORT-VIEW-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0511-REPORT-AC-001.*  
*   **Given** a lecturer with several effective assignments
*   **When** the authorized workload projection is read
*   **And** an assignment is ended or corrected
*   **And** another school or an unauthorized viewer requests it
*   **Then** it reports exact course count, teaching-credit total and weekly contact-hour total with rule and source versions
*   **And** the current projection changes without rewriting historical workload
*   **And** the other school or unauthorized viewer sees neither rows nor totals

---

### US-37.5 — Keep exceptional support access time-bound, purposeful and separately audited

#### Scenario: BP-SUPPORT-EXCEPTIONAL-ACCESS-AC-001 — no cross-tenant read without purpose, scope and unexpired elevation
*Requirement BP-SUPPORT-EXCEPTIONAL-ACCESS-001; PRODUCT_SPEC criterion BP-SUPPORT-EXCEPTIONAL-ACCESS-AC-001.*  
*   **Given** a support actor without exact purpose, approved target scope or unexpired elevation
*   **When** a cross-tenant read is attempted
*   **And** an export is running when the elevation expires
*   **Then** the read is denied and audited
*   **And** new disclosure stops at expiry and the access owner is alerted

---

## Test Coverage Map

Rows follow `features/anchors/BPA-TENANT-ISOLATION.json` exactly: one row per `ac_map` entry of each graph task. "existing" marks a case already present in the live repository whose full name is quoted verbatim and covers the criterion's core (extend it where the criterion adds sub-cases); "new" marks a case the owning task must add RED-first under the quoted full name (describe + test title).

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| US-37.1 BP-AUDIT-SEARCH-AC-001 — audit search reveals no unauthorized event or sensitive payload (spec) | D1 | BP-AUDIT-SEARCH-001 | BP-AUDIT-SEARCH-AC-001 | `SPEC-CASE requirement-trace` |
| US-37.1 BP-BLUEPRINT-0079-R01-AC-001 — support actor without purpose, scope and unexpired elevation cannot read across tenants (spec) | D1 | BP-AUDIT-SEARCH-001 | BP-BLUEPRINT-0079-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-37.1 BP-BLUEPRINT-0432-R01-AC-001 — tampered retained event detected; read and export deny without leakage (spec) | D1 | BP-AUDIT-SEARCH-001 | BP-BLUEPRINT-0432-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-37.2 BP-BLUEPRINT-0076-AC-001 — labels and client guards cannot authorize a service-role query (spec) | D1 | BP-BLUEPRINT-0076-001 | BP-BLUEPRINT-0076-AC-001 | `SPEC-CASE requirement-trace` |
| US-37.2 BP-BLUEPRINT-0080-AC-001 — RLS USING/WITH CHECK proved under real roles; unsafe security-definer fails review (spec) | D1 | BP-BLUEPRINT-0080-001 | BP-BLUEPRINT-0080-AC-001 | `SPEC-CASE requirement-trace` |
| US-37.2 BP-BLUEPRINT-0081-AC-001 — guard bypass by URL, deep link, modified client or forged queued id is denied by NestJS (spec) | D1 | BP-BLUEPRINT-0081-001 | BP-BLUEPRINT-0081-AC-001 | `SPEC-CASE requirement-trace` |
| US-37.2 BP-BLUEPRINT-0083-AC-001 — isolation mutation covers file, event, job, provider, offline and export paths (spec) | D1 | BP-BLUEPRINT-0083-001 | BP-BLUEPRINT-0083-AC-001 | `SPEC-CASE requirement-trace` |
| US-37.3 BP-PAGE-COMPLETENESS-AC-001 — live traversal meets declared semantics; complete export is one stable cohort or typed restart (spec) | D1 | BP-PAGE-COMPLETENESS-001 | BP-PAGE-COMPLETENESS-AC-001 | `SPEC-CASE requirement-trace` |
| US-37.3 BP-BLUEPRINT-0082-R01-AC-001 — bounded stable scoped cursors; no unauthorized totals; live vs snapshot distinguished (spec) | D1 | BP-PAGE-COMPLETENESS-001 | BP-BLUEPRINT-0082-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-37.3 BP-BLUEPRINT-0249-R03-AC-001 — payer projection is complete, currency-grouped and as-of; paging cannot drop an obligation (spec) | D1 | BP-PAGE-COMPLETENESS-001 | BP-BLUEPRINT-0249-R03-AC-001 | `SPEC-CASE requirement-trace` |
| US-37.3 BP-BLUEPRINT-0274-R04-AC-001 — filtered paginated view and export agree by currency (spec) | D1 | BP-PAGE-COMPLETENESS-001 | BP-BLUEPRINT-0274-R04-AC-001 | `SPEC-CASE requirement-trace` |
| US-37.3 BP-BLUEPRINT-0394-AC-001 — LIVE_KEYSET need not freeze history; SNAPSHOT returns exact cohort or typed restart (spec) | D1 | BP-PAGE-COMPLETENESS-001 | BP-BLUEPRINT-0394-AC-001 | `SPEC-CASE requirement-trace` |
| US-37.4 BP-REPORT-VIEW-AC-001 — report states are labeled and never masquerade as a complete exact cohort (spec) | D1 | BP-REPORT-VIEW-001 | BP-REPORT-VIEW-AC-001 | `SPEC-CASE requirement-trace` |
| US-37.4 BP-BLUEPRINT-0082-R02-AC-001 — report paging: bounded stable cursors and snapshot vs live labeled (spec) | D1 | BP-REPORT-VIEW-001 | BP-BLUEPRINT-0082-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-37.4 BP-BLUEPRINT-0088-R01-AC-001 — tenant-wide report principal gets only the minimum approved aggregate (spec) | D1 | BP-REPORT-VIEW-001 | BP-BLUEPRINT-0088-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-37.4 BP-BLUEPRINT-0501-FRESH013-AC-001 — two-school network projection with attribution; removing B removes B everywhere (spec) | D1 | BP-REPORT-VIEW-001 | BP-BLUEPRINT-0501-FRESH013-AC-001 | `SPEC-CASE requirement-trace` |
| US-37.5 BP-SUPPORT-EXCEPTIONAL-ACCESS-AC-001 — no cross-tenant read without purpose, scope and unexpired elevation (spec) | D1 | BP-SUPPORT-EXCEPTIONAL-ACCESS-001 | BP-SUPPORT-EXCEPTIONAL-ACCESS-AC-001 | `SPEC-CASE requirement-trace` |
| US-37.4 BP-BLUEPRINT-0511-REPORT-AC-001 — lecturer workload projection is exact, versioned, current and scoped (spec) | D1 | BP-REPORT-VIEW-001 | BP-BLUEPRINT-0511-REPORT-AC-001 | `SPEC-CASE requirement-trace` |
| US-37.1 BP-AUDIT-SEARCH-AC-001 — audit search reveals no unauthorized event or sensitive payload (new) | D2 | BP-AUDIT-SEARCH-001 | BP-AUDIT-SEARCH-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-policy-helper.spec.ts::BPA-TENANT-ISOLATION D2 BP-AUDIT-SEARCH-AC-001: audit search reveals no unauthorized event or sensitive payload` |
| US-37.1 BP-BLUEPRINT-0079-R01-AC-001 — support actor without purpose, scope and unexpired elevation cannot read across tenants (new) | D2 | BP-AUDIT-SEARCH-001 | BP-BLUEPRINT-0079-R01-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-policy-helper.spec.ts::BPA-TENANT-ISOLATION D2 BP-BLUEPRINT-0079-R01-AC-001: support actor without purpose, scope and unexpired elevation cannot read across tenants` |
| US-37.1 BP-BLUEPRINT-0432-R01-AC-001 — tampered retained event detected; read and export deny without leakage (new) | D2 | BP-AUDIT-SEARCH-001 | BP-BLUEPRINT-0432-R01-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-policy-helper.spec.ts::BPA-TENANT-ISOLATION D2 BP-BLUEPRINT-0432-R01-AC-001: tampered retained event detected; read and export deny without leakage` |
| US-37.2 BP-BLUEPRINT-0076-AC-001 — labels and client guards cannot authorize a service-role query (new) | D2 | BP-BLUEPRINT-0076-001 | BP-BLUEPRINT-0076-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-policy-helper.spec.ts::BPA-TENANT-ISOLATION D2 BP-BLUEPRINT-0076-AC-001: labels and client guards cannot authorize a service-role query` |
| US-37.2 BP-BLUEPRINT-0080-AC-001 — RLS USING/WITH CHECK proved under real roles; unsafe security-definer fails review (new) | D2 | BP-BLUEPRINT-0080-001 | BP-BLUEPRINT-0080-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-policy-helper.spec.ts::BPA-TENANT-ISOLATION D2 BP-BLUEPRINT-0080-AC-001: RLS USING/WITH CHECK proved under real roles; unsafe security-definer fails review` |
| US-37.2 BP-BLUEPRINT-0081-AC-001 — guard bypass by URL, deep link, modified client or forged queued id is denied by NestJS (new) | D2 | BP-BLUEPRINT-0081-001 | BP-BLUEPRINT-0081-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-policy-helper.spec.ts::BPA-TENANT-ISOLATION D2 BP-BLUEPRINT-0081-AC-001: guard bypass by URL, deep link, modified client or forged queued id is denied by NestJS` |
| US-37.2 BP-BLUEPRINT-0083-AC-001 — isolation mutation covers file, event, job, provider, offline and export paths (new) | D2 | BP-BLUEPRINT-0083-001 | BP-BLUEPRINT-0083-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-policy-helper.spec.ts::BPA-TENANT-ISOLATION D2 BP-BLUEPRINT-0083-AC-001: isolation mutation covers file, event, job, provider, offline and export paths` |
| US-37.3 BP-PAGE-COMPLETENESS-AC-001 — live traversal meets declared semantics; complete export is one stable cohort or typed restart (new) | D2 | BP-PAGE-COMPLETENESS-001 | BP-PAGE-COMPLETENESS-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-policy-helper.spec.ts::BPA-TENANT-ISOLATION D2 BP-PAGE-COMPLETENESS-AC-001: live traversal meets declared semantics; complete export is one stable cohort or typed restart` |
| US-37.3 BP-BLUEPRINT-0082-R01-AC-001 — bounded stable scoped cursors; no unauthorized totals; live vs snapshot distinguished (new) | D2 | BP-PAGE-COMPLETENESS-001 | BP-BLUEPRINT-0082-R01-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-policy-helper.spec.ts::BPA-TENANT-ISOLATION D2 BP-BLUEPRINT-0082-R01-AC-001: bounded stable scoped cursors; no unauthorized totals; live vs snapshot distinguished` |
| US-37.3 BP-BLUEPRINT-0249-R03-AC-001 — payer projection is complete, currency-grouped and as-of; paging cannot drop an obligation (new) | D2 | BP-PAGE-COMPLETENESS-001 | BP-BLUEPRINT-0249-R03-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-policy-helper.spec.ts::BPA-TENANT-ISOLATION D2 BP-BLUEPRINT-0249-R03-AC-001: payer projection is complete, currency-grouped and as-of; paging cannot drop an obligation` |
| US-37.3 BP-BLUEPRINT-0274-R04-AC-001 — filtered paginated view and export agree by currency (new) | D2 | BP-PAGE-COMPLETENESS-001 | BP-BLUEPRINT-0274-R04-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-policy-helper.spec.ts::BPA-TENANT-ISOLATION D2 BP-BLUEPRINT-0274-R04-AC-001: filtered paginated view and export agree by currency` |
| US-37.3 BP-BLUEPRINT-0394-AC-001 — LIVE_KEYSET need not freeze history; SNAPSHOT returns exact cohort or typed restart (new) | D2 | BP-PAGE-COMPLETENESS-001 | BP-BLUEPRINT-0394-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-policy-helper.spec.ts::BPA-TENANT-ISOLATION D2 BP-BLUEPRINT-0394-AC-001: LIVE_KEYSET need not freeze history; SNAPSHOT returns exact cohort or typed restart` |
| US-37.4 BP-REPORT-VIEW-AC-001 — report states are labeled and never masquerade as a complete exact cohort (new) | D2 | BP-REPORT-VIEW-001 | BP-REPORT-VIEW-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-policy-helper.spec.ts::BPA-TENANT-ISOLATION D2 BP-REPORT-VIEW-AC-001: report states are labeled and never masquerade as a complete exact cohort` |
| US-37.4 BP-BLUEPRINT-0082-R02-AC-001 — report paging: bounded stable cursors and snapshot vs live labeled (new) | D2 | BP-REPORT-VIEW-001 | BP-BLUEPRINT-0082-R02-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-policy-helper.spec.ts::BPA-TENANT-ISOLATION D2 BP-BLUEPRINT-0082-R02-AC-001: report paging: bounded stable cursors and snapshot vs live labeled` |
| US-37.4 BP-BLUEPRINT-0088-R01-AC-001 — tenant-wide report principal gets only the minimum approved aggregate (new) | D2 | BP-REPORT-VIEW-001 | BP-BLUEPRINT-0088-R01-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-policy-helper.spec.ts::BPA-TENANT-ISOLATION D2 BP-BLUEPRINT-0088-R01-AC-001: tenant-wide report principal gets only the minimum approved aggregate` |
| US-37.4 BP-BLUEPRINT-0501-FRESH013-AC-001 — two-school network projection with attribution; removing B removes B everywhere (new) | D2 | BP-REPORT-VIEW-001 | BP-BLUEPRINT-0501-FRESH013-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-policy-helper.spec.ts::BPA-TENANT-ISOLATION D2 BP-BLUEPRINT-0501-FRESH013-AC-001: two-school network projection with attribution; removing B removes B everywhere` |
| US-37.5 BP-SUPPORT-EXCEPTIONAL-ACCESS-AC-001 — no cross-tenant read without purpose, scope and unexpired elevation (new) | D2 | BP-SUPPORT-EXCEPTIONAL-ACCESS-001 | BP-SUPPORT-EXCEPTIONAL-ACCESS-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-policy-helper.spec.ts::BPA-TENANT-ISOLATION D2 BP-SUPPORT-EXCEPTIONAL-ACCESS-AC-001: no cross-tenant read without purpose, scope and unexpired elevation` |
| US-37.4 BP-BLUEPRINT-0511-REPORT-AC-001 — lecturer workload projection is exact, versioned, current and scoped (new) | D2 | BP-REPORT-VIEW-001 | BP-BLUEPRINT-0511-REPORT-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-policy-helper.spec.ts::BPA-TENANT-ISOLATION D2 BP-BLUEPRINT-0511-REPORT-AC-001: lecturer workload projection is exact, versioned, current and scoped` |
| US-37.1 BP-AUDIT-SEARCH-AC-001 — audit search reveals no unauthorized event or sensitive payload (new) | D3 | BP-AUDIT-SEARCH-001 | BP-AUDIT-SEARCH-AC-001 | `JEST-CASE backend/src/audit/audit-search.service.spec.ts::BPA-TENANT-ISOLATION D3 BP-AUDIT-SEARCH-AC-001: audit search reveals no unauthorized event or sensitive payload` |
| US-37.1 BP-BLUEPRINT-0079-R01-AC-001 — support actor without purpose, scope and unexpired elevation cannot read across tenants (new) | D3 | BP-AUDIT-SEARCH-001 | BP-BLUEPRINT-0079-R01-AC-001 | `JEST-CASE backend/src/audit/audit-search.service.spec.ts::BPA-TENANT-ISOLATION D3 BP-BLUEPRINT-0079-R01-AC-001: support actor without purpose, scope and unexpired elevation cannot read across tenants` |
| US-37.1 BP-BLUEPRINT-0432-R01-AC-001 — tampered retained event detected; read and export deny without leakage (new) | D3 | BP-AUDIT-SEARCH-001 | BP-BLUEPRINT-0432-R01-AC-001 | `JEST-CASE backend/src/audit/audit-search.service.spec.ts::BPA-TENANT-ISOLATION D3 BP-BLUEPRINT-0432-R01-AC-001: tampered retained event detected; read and export deny without leakage` |
| US-37.2 BP-BLUEPRINT-0076-AC-001 — labels and client guards cannot authorize a service-role query (new) | D3 | BP-BLUEPRINT-0076-001 | BP-BLUEPRINT-0076-AC-001 | `JEST-CASE backend/src/organization/organization-tenant-root.guard.spec.ts::BPA-TENANT-ISOLATION D3 BP-BLUEPRINT-0076-AC-001: labels and client guards cannot authorize a service-role query` |
| US-37.2 BP-BLUEPRINT-0080-AC-001 — RLS USING/WITH CHECK proved under real roles; unsafe security-definer fails review (new) | D3 | BP-BLUEPRINT-0080-001 | BP-BLUEPRINT-0080-AC-001 | `NODE-CASE supabase/migrations/tests/rls_policy_role_matrix.test.mjs::BPA-TENANT-ISOLATION D3 BP-BLUEPRINT-0080-AC-001: RLS USING/WITH CHECK proved under real roles; unsafe security-definer fails review` |
| US-37.2 BP-BLUEPRINT-0081-AC-001 — guard bypass by URL, deep link, modified client or forged queued id is denied by NestJS (new) | D3 | BP-BLUEPRINT-0081-001 | BP-BLUEPRINT-0081-AC-001 | `JEST-CASE backend/src/organization/organization-init-authz.guard.spec.ts::BPA-TENANT-ISOLATION D3 BP-BLUEPRINT-0081-AC-001: guard bypass by URL, deep link, modified client or forged queued id is denied by NestJS` |
| US-37.2 BP-BLUEPRINT-0083-AC-001 — isolation mutation covers file, event, job, provider, offline and export paths (new) | D3 | BP-BLUEPRINT-0083-001 | BP-BLUEPRINT-0083-AC-001 | `JEST-CASE backend/src/common/isolation-path-matrix.spec.ts::BPA-TENANT-ISOLATION D3 BP-BLUEPRINT-0083-AC-001: isolation mutation covers file, event, job, provider, offline and export paths` |
| US-37.3 BP-PAGE-COMPLETENESS-AC-001 — live traversal meets declared semantics; complete export is one stable cohort or typed restart (new) | D3 | BP-PAGE-COMPLETENESS-001 | BP-PAGE-COMPLETENESS-AC-001 | `JEST-CASE backend/src/principal/principal-approvals-list.service.spec.ts::BPA-TENANT-ISOLATION D3 BP-PAGE-COMPLETENESS-AC-001: live traversal meets declared semantics; complete export is one stable cohort or typed restart` |
| US-37.3 BP-BLUEPRINT-0082-R01-AC-001 — bounded stable scoped cursors; no unauthorized totals; live vs snapshot distinguished (new) | D3 | BP-PAGE-COMPLETENESS-001 | BP-BLUEPRINT-0082-R01-AC-001 | `JEST-CASE backend/src/principal/principal-approvals-list.service.spec.ts::BPA-TENANT-ISOLATION D3 BP-BLUEPRINT-0082-R01-AC-001: bounded stable scoped cursors; no unauthorized totals; live vs snapshot distinguished` |
| US-37.3 BP-BLUEPRINT-0249-R03-AC-001 — payer projection is complete, currency-grouped and as-of; paging cannot drop an obligation (new) | D3 | BP-PAGE-COMPLETENESS-001 | BP-BLUEPRINT-0249-R03-AC-001 | `JEST-CASE backend/src/principal/principal-approvals-list.service.spec.ts::BPA-TENANT-ISOLATION D3 BP-BLUEPRINT-0249-R03-AC-001: payer projection is complete, currency-grouped and as-of; paging cannot drop an obligation` |
| US-37.3 BP-BLUEPRINT-0274-R04-AC-001 — filtered paginated view and export agree by currency (new) | D3 | BP-PAGE-COMPLETENESS-001 | BP-BLUEPRINT-0274-R04-AC-001 | `JEST-CASE backend/src/principal/principal-approvals-list.service.spec.ts::BPA-TENANT-ISOLATION D3 BP-BLUEPRINT-0274-R04-AC-001: filtered paginated view and export agree by currency` |
| US-37.3 BP-BLUEPRINT-0394-AC-001 — LIVE_KEYSET need not freeze history; SNAPSHOT returns exact cohort or typed restart (new) | D3 | BP-PAGE-COMPLETENESS-001 | BP-BLUEPRINT-0394-AC-001 | `JEST-CASE backend/src/principal/principal-approvals-list.service.spec.ts::BPA-TENANT-ISOLATION D3 BP-BLUEPRINT-0394-AC-001: LIVE_KEYSET need not freeze history; SNAPSHOT returns exact cohort or typed restart` |
| US-37.4 BP-REPORT-VIEW-AC-001 — report states are labeled and never masquerade as a complete exact cohort (new) | D3 | BP-REPORT-VIEW-001 | BP-REPORT-VIEW-AC-001 | `JEST-CASE backend/src/principal/principal.service.spec.ts::BPA-TENANT-ISOLATION D3 BP-REPORT-VIEW-AC-001: report states are labeled and never masquerade as a complete exact cohort` |
| US-37.4 BP-BLUEPRINT-0082-R02-AC-001 — report paging: bounded stable cursors and snapshot vs live labeled (new) | D3 | BP-REPORT-VIEW-001 | BP-BLUEPRINT-0082-R02-AC-001 | `JEST-CASE backend/src/principal/principal.service.spec.ts::BPA-TENANT-ISOLATION D3 BP-BLUEPRINT-0082-R02-AC-001: report paging: bounded stable cursors and snapshot vs live labeled` |
| US-37.4 BP-BLUEPRINT-0088-R01-AC-001 — tenant-wide report principal gets only the minimum approved aggregate (new) | D3 | BP-REPORT-VIEW-001 | BP-BLUEPRINT-0088-R01-AC-001 | `JEST-CASE backend/src/principal/principal.service.spec.ts::BPA-TENANT-ISOLATION D3 BP-BLUEPRINT-0088-R01-AC-001: tenant-wide report principal gets only the minimum approved aggregate` |
| US-37.4 BP-BLUEPRINT-0501-FRESH013-AC-001 — two-school network projection with attribution; removing B removes B everywhere (new) | D3 | BP-REPORT-VIEW-001 | BP-BLUEPRINT-0501-FRESH013-AC-001 | `JEST-CASE backend/src/principal/principal.service.spec.ts::BPA-TENANT-ISOLATION D3 BP-BLUEPRINT-0501-FRESH013-AC-001: two-school network projection with attribution; removing B removes B everywhere` |
| US-37.5 BP-SUPPORT-EXCEPTIONAL-ACCESS-AC-001 — no cross-tenant read without purpose, scope and unexpired elevation (new) | D3 | BP-SUPPORT-EXCEPTIONAL-ACCESS-001 | BP-SUPPORT-EXCEPTIONAL-ACCESS-AC-001 | `JEST-CASE backend/src/organization/organization-tenant-root.guard.spec.ts::BPA-TENANT-ISOLATION D3 BP-SUPPORT-EXCEPTIONAL-ACCESS-AC-001: no cross-tenant read without purpose, scope and unexpired elevation` |
| US-37.4 BP-BLUEPRINT-0511-REPORT-AC-001 — lecturer workload projection is exact, versioned, current and scoped (new) | D3 | BP-REPORT-VIEW-001 | BP-BLUEPRINT-0511-REPORT-AC-001 | `JEST-CASE backend/src/principal/principal.service.spec.ts::BPA-TENANT-ISOLATION D3 BP-BLUEPRINT-0511-REPORT-AC-001: lecturer workload projection is exact, versioned, current and scoped` |
| US-37.1 BP-AUDIT-SEARCH-AC-001 — audit search reveals no unauthorized event or sensitive payload (new) | D4 | BP-AUDIT-SEARCH-001 | BP-AUDIT-SEARCH-AC-001 | `JEST-CASE backend/src/organization/organization.controller.spec.ts::BPA-TENANT-ISOLATION D4 BP-AUDIT-SEARCH-AC-001: audit search reveals no unauthorized event or sensitive payload` |
| US-37.1 BP-BLUEPRINT-0079-R01-AC-001 — support actor without purpose, scope and unexpired elevation cannot read across tenants (new) | D4 | BP-AUDIT-SEARCH-001 | BP-BLUEPRINT-0079-R01-AC-001 | `JEST-CASE backend/src/organization/organization.controller.spec.ts::BPA-TENANT-ISOLATION D4 BP-BLUEPRINT-0079-R01-AC-001: support actor without purpose, scope and unexpired elevation cannot read across tenants` |
| US-37.1 BP-BLUEPRINT-0432-R01-AC-001 — tampered retained event detected; read and export deny without leakage (new) | D4 | BP-AUDIT-SEARCH-001 | BP-BLUEPRINT-0432-R01-AC-001 | `JEST-CASE backend/src/organization/organization.controller.spec.ts::BPA-TENANT-ISOLATION D4 BP-BLUEPRINT-0432-R01-AC-001: tampered retained event detected; read and export deny without leakage` |
| US-37.2 BP-BLUEPRINT-0076-AC-001 — labels and client guards cannot authorize a service-role query (new) | D4 | BP-BLUEPRINT-0076-001 | BP-BLUEPRINT-0076-AC-001 | `JEST-CASE backend/src/organization/organization-detail.controller.spec.ts::BPA-TENANT-ISOLATION D4 BP-BLUEPRINT-0076-AC-001: labels and client guards cannot authorize a service-role query` |
| US-37.2 BP-BLUEPRINT-0080-AC-001 — RLS USING/WITH CHECK proved under real roles; unsafe security-definer fails review (new) | D4 | BP-BLUEPRINT-0080-001 | BP-BLUEPRINT-0080-AC-001 | `JEST-CASE backend/src/organization/organization.service.spec.ts::BPA-TENANT-ISOLATION D4 BP-BLUEPRINT-0080-AC-001: RLS USING/WITH CHECK proved under real roles; unsafe security-definer fails review` |
| US-37.2 BP-BLUEPRINT-0081-AC-001 — guard bypass by URL, deep link, modified client or forged queued id is denied by NestJS (new) | D4 | BP-BLUEPRINT-0081-001 | BP-BLUEPRINT-0081-AC-001 | `PLAYWRIGHT-CASE apps/portal/e2e/tenant-isolation-guard-bypass.spec.ts::chromium::BPA-TENANT-ISOLATION D4 BP-BLUEPRINT-0081-AC-001: guard bypass by URL, deep link, modified client or forged queued id is denied by NestJS` |
| US-37.2 BP-BLUEPRINT-0083-AC-001 — isolation mutation covers file, event, job, provider, offline and export paths (new) | D4 | BP-BLUEPRINT-0083-001 | BP-BLUEPRINT-0083-AC-001 | `JEST-CASE backend/src/principal/principal-approvals-list.service.spec.ts::BPA-TENANT-ISOLATION D4 BP-BLUEPRINT-0083-AC-001: isolation mutation covers file, event, job, provider, offline and export paths` |
| US-37.3 BP-PAGE-COMPLETENESS-AC-001 — live traversal meets declared semantics; complete export is one stable cohort or typed restart (new) | D4 | BP-PAGE-COMPLETENESS-001 | BP-PAGE-COMPLETENESS-AC-001 | `JEST-CASE backend/src/principal/principal-approvals-list.controller.spec.ts::BPA-TENANT-ISOLATION D4 BP-PAGE-COMPLETENESS-AC-001: live traversal meets declared semantics; complete export is one stable cohort or typed restart` |
| US-37.3 BP-BLUEPRINT-0082-R01-AC-001 — bounded stable scoped cursors; no unauthorized totals; live vs snapshot distinguished (new) | D4 | BP-PAGE-COMPLETENESS-001 | BP-BLUEPRINT-0082-R01-AC-001 | `JEST-CASE backend/src/principal/principal-approvals-list.controller.spec.ts::BPA-TENANT-ISOLATION D4 BP-BLUEPRINT-0082-R01-AC-001: bounded stable scoped cursors; no unauthorized totals; live vs snapshot distinguished` |
| US-37.3 BP-BLUEPRINT-0249-R03-AC-001 — payer projection is complete, currency-grouped and as-of; paging cannot drop an obligation (new) | D4 | BP-PAGE-COMPLETENESS-001 | BP-BLUEPRINT-0249-R03-AC-001 | `JEST-CASE backend/src/principal/principal-approvals-list.controller.spec.ts::BPA-TENANT-ISOLATION D4 BP-BLUEPRINT-0249-R03-AC-001: payer projection is complete, currency-grouped and as-of; paging cannot drop an obligation` |
| US-37.3 BP-BLUEPRINT-0274-R04-AC-001 — filtered paginated view and export agree by currency (new) | D4 | BP-PAGE-COMPLETENESS-001 | BP-BLUEPRINT-0274-R04-AC-001 | `JEST-CASE backend/src/principal/principal-approvals-list.controller.spec.ts::BPA-TENANT-ISOLATION D4 BP-BLUEPRINT-0274-R04-AC-001: filtered paginated view and export agree by currency` |
| US-37.3 BP-BLUEPRINT-0394-AC-001 — LIVE_KEYSET need not freeze history; SNAPSHOT returns exact cohort or typed restart (new) | D4 | BP-PAGE-COMPLETENESS-001 | BP-BLUEPRINT-0394-AC-001 | `JEST-CASE backend/src/principal/principal-approvals-list.controller.spec.ts::BPA-TENANT-ISOLATION D4 BP-BLUEPRINT-0394-AC-001: LIVE_KEYSET need not freeze history; SNAPSHOT returns exact cohort or typed restart` |
| US-37.4 BP-REPORT-VIEW-AC-001 — report states are labeled and never masquerade as a complete exact cohort (new) | D4 | BP-REPORT-VIEW-001 | BP-REPORT-VIEW-AC-001 | `VITEST-CASE apps/portal/src/pages/principal/Approvals.test.tsx::BPA-TENANT-ISOLATION D4 BP-REPORT-VIEW-AC-001: report states are labeled and never masquerade as a complete exact cohort` |
| US-37.4 BP-BLUEPRINT-0082-R02-AC-001 — report paging: bounded stable cursors and snapshot vs live labeled (new) | D4 | BP-REPORT-VIEW-001 | BP-BLUEPRINT-0082-R02-AC-001 | `VITEST-CASE apps/portal/src/pages/principal/Approvals.test.tsx::BPA-TENANT-ISOLATION D4 BP-BLUEPRINT-0082-R02-AC-001: report paging: bounded stable cursors and snapshot vs live labeled` |
| US-37.4 BP-BLUEPRINT-0088-R01-AC-001 — tenant-wide report principal gets only the minimum approved aggregate (new) | D4 | BP-REPORT-VIEW-001 | BP-BLUEPRINT-0088-R01-AC-001 | `VITEST-CASE apps/portal/src/pages/principal/Approvals.test.tsx::BPA-TENANT-ISOLATION D4 BP-BLUEPRINT-0088-R01-AC-001: tenant-wide report principal gets only the minimum approved aggregate` |
| US-37.4 BP-BLUEPRINT-0501-FRESH013-AC-001 — two-school network projection with attribution; removing B removes B everywhere (new) | D4 | BP-REPORT-VIEW-001 | BP-BLUEPRINT-0501-FRESH013-AC-001 | `VITEST-CASE apps/portal/src/pages/principal/Approvals.test.tsx::BPA-TENANT-ISOLATION D4 BP-BLUEPRINT-0501-FRESH013-AC-001: two-school network projection with attribution; removing B removes B everywhere` |
| US-37.5 BP-SUPPORT-EXCEPTIONAL-ACCESS-AC-001 — no cross-tenant read without purpose, scope and unexpired elevation (new) | D4 | BP-SUPPORT-EXCEPTIONAL-ACCESS-001 | BP-SUPPORT-EXCEPTIONAL-ACCESS-AC-001 | `JEST-CASE backend/src/organization/organization.controller.spec.ts::BPA-TENANT-ISOLATION D4 BP-SUPPORT-EXCEPTIONAL-ACCESS-AC-001: no cross-tenant read without purpose, scope and unexpired elevation` |
| US-37.4 BP-BLUEPRINT-0511-REPORT-AC-001 — lecturer workload projection is exact, versioned, current and scoped (new) | D4 | BP-REPORT-VIEW-001 | BP-BLUEPRINT-0511-REPORT-AC-001 | `JEST-CASE backend/src/principal/principal.controller.spec.ts::BPA-TENANT-ISOLATION D4 BP-BLUEPRINT-0511-REPORT-AC-001: lecturer workload projection is exact, versioned, current and scoped` |
| US-37.1 BP-AUDIT-SEARCH-AC-001 — audit search reveals no unauthorized event or sensitive payload (new) | D5 | BP-AUDIT-SEARCH-001 | BP-AUDIT-SEARCH-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-acceptance.spec.ts::BPA-TENANT-ISOLATION D5 BP-AUDIT-SEARCH-AC-001: audit search reveals no unauthorized event or sensitive payload` |
| US-37.1 BP-BLUEPRINT-0079-R01-AC-001 — support actor without purpose, scope and unexpired elevation cannot read across tenants (new) | D5 | BP-AUDIT-SEARCH-001 | BP-BLUEPRINT-0079-R01-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-acceptance.spec.ts::BPA-TENANT-ISOLATION D5 BP-BLUEPRINT-0079-R01-AC-001: support actor without purpose, scope and unexpired elevation cannot read across tenants` |
| US-37.1 BP-BLUEPRINT-0432-R01-AC-001 — tampered retained event detected; read and export deny without leakage (new) | D5 | BP-AUDIT-SEARCH-001 | BP-BLUEPRINT-0432-R01-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-acceptance.spec.ts::BPA-TENANT-ISOLATION D5 BP-BLUEPRINT-0432-R01-AC-001: tampered retained event detected; read and export deny without leakage` |
| US-37.2 BP-BLUEPRINT-0076-AC-001 — labels and client guards cannot authorize a service-role query (new) | D5 | BP-BLUEPRINT-0076-001 | BP-BLUEPRINT-0076-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-acceptance.spec.ts::BPA-TENANT-ISOLATION D5 BP-BLUEPRINT-0076-AC-001: labels and client guards cannot authorize a service-role query` |
| US-37.2 BP-BLUEPRINT-0080-AC-001 — RLS USING/WITH CHECK proved under real roles; unsafe security-definer fails review (new) | D5 | BP-BLUEPRINT-0080-001 | BP-BLUEPRINT-0080-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-acceptance.spec.ts::BPA-TENANT-ISOLATION D5 BP-BLUEPRINT-0080-AC-001: RLS USING/WITH CHECK proved under real roles; unsafe security-definer fails review` |
| US-37.2 BP-BLUEPRINT-0081-AC-001 — guard bypass by URL, deep link, modified client or forged queued id is denied by NestJS (new) | D5 | BP-BLUEPRINT-0081-001 | BP-BLUEPRINT-0081-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-acceptance.spec.ts::BPA-TENANT-ISOLATION D5 BP-BLUEPRINT-0081-AC-001: guard bypass by URL, deep link, modified client or forged queued id is denied by NestJS` |
| US-37.2 BP-BLUEPRINT-0083-AC-001 — isolation mutation covers file, event, job, provider, offline and export paths (new) | D5 | BP-BLUEPRINT-0083-001 | BP-BLUEPRINT-0083-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-acceptance.spec.ts::BPA-TENANT-ISOLATION D5 BP-BLUEPRINT-0083-AC-001: isolation mutation covers file, event, job, provider, offline and export paths` |
| US-37.3 BP-PAGE-COMPLETENESS-AC-001 — live traversal meets declared semantics; complete export is one stable cohort or typed restart (new) | D5 | BP-PAGE-COMPLETENESS-001 | BP-PAGE-COMPLETENESS-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-acceptance.spec.ts::BPA-TENANT-ISOLATION D5 BP-PAGE-COMPLETENESS-AC-001: live traversal meets declared semantics; complete export is one stable cohort or typed restart` |
| US-37.3 BP-BLUEPRINT-0082-R01-AC-001 — bounded stable scoped cursors; no unauthorized totals; live vs snapshot distinguished (new) | D5 | BP-PAGE-COMPLETENESS-001 | BP-BLUEPRINT-0082-R01-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-acceptance.spec.ts::BPA-TENANT-ISOLATION D5 BP-BLUEPRINT-0082-R01-AC-001: bounded stable scoped cursors; no unauthorized totals; live vs snapshot distinguished` |
| US-37.3 BP-BLUEPRINT-0249-R03-AC-001 — payer projection is complete, currency-grouped and as-of; paging cannot drop an obligation (new) | D5 | BP-PAGE-COMPLETENESS-001 | BP-BLUEPRINT-0249-R03-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-acceptance.spec.ts::BPA-TENANT-ISOLATION D5 BP-BLUEPRINT-0249-R03-AC-001: payer projection is complete, currency-grouped and as-of; paging cannot drop an obligation` |
| US-37.3 BP-BLUEPRINT-0274-R04-AC-001 — filtered paginated view and export agree by currency (new) | D5 | BP-PAGE-COMPLETENESS-001 | BP-BLUEPRINT-0274-R04-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-acceptance.spec.ts::BPA-TENANT-ISOLATION D5 BP-BLUEPRINT-0274-R04-AC-001: filtered paginated view and export agree by currency` |
| US-37.3 BP-BLUEPRINT-0394-AC-001 — LIVE_KEYSET need not freeze history; SNAPSHOT returns exact cohort or typed restart (new) | D5 | BP-PAGE-COMPLETENESS-001 | BP-BLUEPRINT-0394-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-acceptance.spec.ts::BPA-TENANT-ISOLATION D5 BP-BLUEPRINT-0394-AC-001: LIVE_KEYSET need not freeze history; SNAPSHOT returns exact cohort or typed restart` |
| US-37.4 BP-REPORT-VIEW-AC-001 — report states are labeled and never masquerade as a complete exact cohort (new) | D5 | BP-REPORT-VIEW-001 | BP-REPORT-VIEW-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-acceptance.spec.ts::BPA-TENANT-ISOLATION D5 BP-REPORT-VIEW-AC-001: report states are labeled and never masquerade as a complete exact cohort` |
| US-37.4 BP-BLUEPRINT-0082-R02-AC-001 — report paging: bounded stable cursors and snapshot vs live labeled (new) | D5 | BP-REPORT-VIEW-001 | BP-BLUEPRINT-0082-R02-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-acceptance.spec.ts::BPA-TENANT-ISOLATION D5 BP-BLUEPRINT-0082-R02-AC-001: report paging: bounded stable cursors and snapshot vs live labeled` |
| US-37.4 BP-BLUEPRINT-0088-R01-AC-001 — tenant-wide report principal gets only the minimum approved aggregate (new) | D5 | BP-REPORT-VIEW-001 | BP-BLUEPRINT-0088-R01-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-acceptance.spec.ts::BPA-TENANT-ISOLATION D5 BP-BLUEPRINT-0088-R01-AC-001: tenant-wide report principal gets only the minimum approved aggregate` |
| US-37.4 BP-BLUEPRINT-0501-FRESH013-AC-001 — two-school network projection with attribution; removing B removes B everywhere (new) | D5 | BP-REPORT-VIEW-001 | BP-BLUEPRINT-0501-FRESH013-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-acceptance.spec.ts::BPA-TENANT-ISOLATION D5 BP-BLUEPRINT-0501-FRESH013-AC-001: two-school network projection with attribution; removing B removes B everywhere` |
| US-37.5 BP-SUPPORT-EXCEPTIONAL-ACCESS-AC-001 — no cross-tenant read without purpose, scope and unexpired elevation (new) | D5 | BP-SUPPORT-EXCEPTIONAL-ACCESS-001 | BP-SUPPORT-EXCEPTIONAL-ACCESS-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-acceptance.spec.ts::BPA-TENANT-ISOLATION D5 BP-SUPPORT-EXCEPTIONAL-ACCESS-AC-001: no cross-tenant read without purpose, scope and unexpired elevation` |
| US-37.4 BP-BLUEPRINT-0511-REPORT-AC-001 — lecturer workload projection is exact, versioned, current and scoped (new) | D5 | BP-REPORT-VIEW-001 | BP-BLUEPRINT-0511-REPORT-AC-001 | `JEST-CASE backend/src/common/graph-tenant-isolation-acceptance.spec.ts::BPA-TENANT-ISOLATION D5 BP-BLUEPRINT-0511-REPORT-AC-001: lecturer workload projection is exact, versioned, current and scoped` |

**Anchor scope notes.** Rule for every feature in this batch: an anchor case proves the facet of its criterion that lives at the surface of its spec file, and is written RED first under its quoted full name with assertions on that facet only; the facets it cannot reach are carried by the D2 policy-helper case (pure verdict), a D3 script, Dart or Vitest case, or a Definition of Done item, never by a vacuous or renamed backend case. Here: D3 `scripts/*.test.mjs` cases prove the database-role matrix (USING/WITH CHECK under real client and maintenance roles) and the file/event/job/provider/offline/export path matrix; the D3 `audit-search.service.spec.ts` case proves the in-query tenant, school and resource predicates, redaction and tamper-verdict denial; the `principal` anchors prove the shared scope, cursor, completeness and as-of contract at the principal boundary, and the payer-balance, statement-parity and lecturer-workload criteria additionally need their owning finance and academic/HR features to carry the module-level case (reconciliation item 9); the D4 Playwright anchor proves direct URL and deep-link bypass, the D4 Vitest anchors prove that report states are labelled and never masquerade as a complete cohort, and the D4 `organization*` controller anchors prove that the HTTP boundary denies independently of any client guard.

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 37 (Tenant Isolation: Scoped Reads, Audit Search, Reports and Pagination Truth) from @features/feature-37-tenant-isolation.md on branch `feature/37-tenant-isolation`.

Work the graph tasks in order: PRODUCT-D2-BPA-TENANT-ISOLATION (policy-input and target-contract boundary, non-activating), then D3 (the server or client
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

**Reference updates for this feature:** `docs/architecture/MULTI_TENANCY.md`, `docs/architecture/RBAC.md`, `docs/architecture/specs/API_DESIGN_SPEC.md`, `docs/architecture/specs/SECURITY_SPEC.md`, `docs/audit/VERIFICATION.md`

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-TENANT-ISOLATION.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-TENANT-ISOLATION`: `backend/src/audit/audit-search.service.ts`, `backend/src/common/isolation-path-matrix.helper.ts`, `backend/src/principal/tenant-isolation.controller.ts`, `backend/src/principal/tenant-isolation.helper.ts`, `backend/src/principal/dto/tenant-isolation.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] the six-path isolation matrix passes under every mutation and fails when each predicate is reverted
- [ ] operator-versus-content denial suite recorded (LB-21) and `platform_admin` removed from content allow-lists or justified
- [ ] every enabled list declares its consistency semantics and a page cap of at most 100
- [ ] no document, screen or release note states an RPO/RTO figure outside the OWNER-OPS-001 evidence gate
- [ ] write-path reconciliation (open question 4) recorded in the task catalogue before D3 starts
- [ ] all 14 functional requirements (FR-001..FR-014) and all Success Criteria (SC-001..SC-005) satisfied
- [ ] Test Coverage Map complete: 18 requirement/criterion rows x 5 graph tasks = 90 anchors, none renamed

---

## Out of Scope

- Tenant provisioning, restriction and lifecycle (see [Feature 36](feature-36-tenancy-lifecycle.md)).
- Building the export/download operations (disabled in the first profile; OWNER-EXPORT-001).
- Governed exceptional support access implementation (BP-SUPPORT-EXCEPTIONAL-ACCESS-001 is disabled; reopen only through LB-06-F09 reversal).
- Audit write atomicity and the integrity mechanism itself (BP-AUDIT-ATOMICITY-001, BP-AUDIT-INTEGRITY-001, hash chain or equivalent). This feature still requires that audit search, view and export consume the integrity verdict and deny without payload when a retained event is reported mutated (FR-003, BP-BLUEPRINT-0432-R01-AC-001).
- Session handling (see [Feature 34](feature-34-session-custody.md)); typed offline (see [Feature 39](feature-39-typed-offline.md)).
- Report content definitions for academic, attendance and finance reports (their own features).
- Scoped cohort totals and durable, reauthorized exports (see [Feature 52 — Scoped Cohort Totals and Durable, Reauthorized Exports](feature-52-api-cohort-export.md)).
- Audit evidence export and the tamper-detection implementation that produces the verdict consumed above (see [Feature 78 — Audit Evidence Export and Tamper Detection](feature-78-security-audit.md)).
- Principal authority and the threat model per journey (see [Feature 82 — Principal Authority and Threat Model per Journey](feature-82-security-principal-threat.md)).
- Privacy rights, consent and bounded telemetry (see [Feature 83 — Privacy Rights, Consent and Bounded Telemetry](feature-83-security-privacy-telemetry.md)).

---

## Release Status

| Row | FIRST_SCHOOL_PORTAL_V1 | Status |
|-----|------------------------|--------|
| BP-AUDIT-SEARCH-001 | **List A, proposed ENABLED** (row 45): operator and school administrator | Enabled once LB-06 review, LB-21 isolation evidence and OWNER-OPS-001 are settled |
| BP-REPORT-VIEW-001 | **List A, proposed ENABLED** (row 43) | Enabled once OWNER-UX-001 and LB-22/23 journey evidence exist |
| BP-PAGE-COMPLETENESS-001 (control) | Referenced control prerequisite, never enabled | Applies to every list in the profile |
| BP-SUPPORT-EXCEPTIONAL-ACCESS-001 | Not listed; disabled (LB-06-F09) | Post-launch; reopen only if LB-33 tabletop or counsel requires |
| BP-BLUEPRINT-0076 / 0080 / 0081 / 0083 (controls) | Not listed by id; apply to every enabled row (`BP-GLOBAL-AC-003`) | Enforced by the isolation suite |

**Activation blockers from the register (generated).** 8 of the 8 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only for the rows the release profile enables and only through the evidence below; everything else stays honestly disabled.

1. **Specification integrity.** Evidence: eight PRODUCT_SPEC rows, BLUEPRINT.md 3.2/3.3/14.6, ADR-006, API_DESIGN_SPEC section 1, LB-06-F09/F01 and OWNER-API-001, and the module inventory (`organization`, `principal`, `audit`). The spec is correct while the operator stays control-plane-only and the pagination semantics are declared per list.
   - *Falsifiers (evidence that would prove this spec wrong):*
     - A first-release journey that needs the operator to read school content (F09 reverses; the support row would be enabled with its own cells).
     - A list whose natural order cannot be an immutable keyset tuple and cannot be snapshotted within the size bound.
     - An isolation mutation that the matrix fails to detect (the matrix is incomplete).
     - RLS policies that cannot be exercised under the real provider roles in staging.

2. **Implementation conformance.** The traced chain for every row is requirement -> acceptance criterion -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control:
   - Requirement and criterion: the 18 rows of the Test Coverage Map (D1 `SPEC-CASE requirement-trace` binds each to PRODUCT_SPEC).
   - Decision: the owner decisions and ADRs named in Related and in Blueprint Reconciliation; OPEN items name their owning packet.
   - Implementation boundary: `backend/src/organization/`, `backend/src/principal/`, `backend/src/audit/`, `backend/src/common/` pagination and scope helpers, `backend/src/common/graph-tenant-isolation-policy-helper.ts`, `supabase/migrations/`, portal `apps/portal/src/pages/principal/` and the Playwright suite.
   - Independent evidence: the four implementation tasks' anchors (policy helper D2, primitive D3, journey D4, acceptance with mutation and mixed-version cases D5), the canonical backend battery and the mutation proof (revert, fail, restore, pass).
   - Production signal: `authz_denied_total`, `cursor_invalid_total`, `snapshot_expired_total`, `report_consistency_label_total`, canary-tenant cross-scope read detector, `export_authority_revoked_total`.
   - Detect, contain, reverse: Per-operation catalogue state; global audit-search switch; tenant containment (restriction) stops dependent effects while keeping audit reads for authorized actors; predicates are never rolled back; reversal of list semantics through the compatibility window.

3. **Completion path.** Critical journeys: school administrator searches audit; principal views a report with consistency labels; direct-URL bypass denied; operator denied content. SLO signals: zero cross-scope reads, 100 percent of lists declare semantics, zero unauthorized totals. Observation window: the controlled-release observation window, S3 to S3+28 days (OWNER_DECISIONS_2026-10-07 schedule). Owned follow-ups: LB-21 operator suite, retention (LB-08), catalogue mapping fix (item 9), LB-33 tabletop outcome.
   - IMPLEMENTED: every anchor exists and passes in its canonical check; VERIFIED: independent run of the canonical battery with mutation proofs; CODE-CONVERGED: the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H (MASTERPIECE_WORKFLOW); RELEASE-READY and PRODUCTION-COMPLETE: only through the profile receipts, the observation window and the named owner actions - never inferred from tests.
   - Nothing here may be reported FIXED-NOT-LIVE without a named owner action; the owner-action items are listed in Release Status and in Dependencies, Risks & Open Questions.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

### PROVISIONAL: wave l publication routes (2026-12-23)

J083: `GET /api/v1/platform/audit-logs` (provider auth audit history) keeps its empty
role set. PROVISIONAL default: it stays denied to everyone, because its rows are unscoped
and carry payload and IP (FR-001). `BP-AUDIT-SEARCH-001` does not admit it.

The owner or CTO may change this default. Evidence: `docs/evidence/cloud-routes-wave-l-report.json`.
