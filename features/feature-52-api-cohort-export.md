# Feature: Scoped Cohort Totals and Durable, Reauthorized Exports

**Feature ID:** 52
**BrightPath feature:** BPB-API-COHORT-EXPORT
**Branch pattern:** `feature/52-api-cohort-export`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Counts and pages are scoped inside the query and never mislabeled as cohort totals, and any file that leaves BrightPath is a durable, frozen-cohort, content-addressed export whose every retrieval is re-authorized and whose irreversibility is stated honestly
**Graph tasks:** PRODUCT-D1-BPB-API-COHORT-EXPORT (spec) · PRODUCT-D2..D5-BPB-API-COHORT-EXPORT (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-37](feature-37-tenant-isolation.md) `PRODUCT-D3-BPA-TENANT-ISOLATION` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Co-delivered cluster (mutual D3 prerequisites, delivered together): 01, 02, 05, 14, 15, 18, 19, 21, 30, 31, 36, 37, 39, 42, 73. Functional context (informative, not graph edges): [Feature 51 — API Authority](feature-51-api-authority.md), [Feature 53 — API DTO Strictness](feature-53-api-dto-errors.md), [Feature 56 — API Replay](feature-56-api-replay.md) (generation is a replay class), [Feature 54 — API File Issuance](feature-54-api-file-issuance.md) (shared content-addressed artifact store and issuance state rules), [Feature 55 — API Provider Observability](feature-55-api-provider-observability.md) (abuse budgets for expensive exports)
**Related:** PRODUCT_SPEC `BP-BLUEPRINT-0395-001`, `BP-EXPORT-001`, `BP-EXPORT-DOWNLOAD-001`, `BP-EXPORT-GENERATE-001`, `BP-EXPORT-RETRIEVE-001` and their acceptance criteria (including phase-local criteria owned by payroll, attendance, report-card and transcript requirements); BLUEPRINT.md 14.6; `BP-PAGE-COMPLETENESS-001`, `BP-REPORT-VIEW-001`, `BP-FILE-CAPABILITY-CUSTODY-001`, `BP-FILE-REVOCATION-BOUNDARY-001`, `BP-AUDIT-ATOMICITY-001`; OWNER-EXPORT-001 (DECIDED 2026-10-07: no exports in release 1; amended by J-C09), OWNER-FILE-001, OWNER-API-001 (pagination); API_DESIGN_SPEC pagination rules

---

## User Stories

### US-52.1: Counts and totals are scoped and honestly labeled
**As a** school administrator or finance staff member viewing a list or a total  
**I want to** authorization and scope predicates to apply inside the database query before pagination and counting, and a page amount never to be shown as the whole cohort  
**So that** I never see a count that includes records I may not see, and I never mistake one page for the full cohort

**Priority:** P1  
**Independent test:** Query a cohort that mixes records the caller may and may not see; items and totals exclude the inaccessible rows, and a page sum is labelled as a page total next to a separately labelled authoritative cohort total with its as-of version  
**Acceptance scenarios:** see ### US-52.1 under Acceptance Criteria

### US-52.2: An export is one frozen, complete, authorized cohort
**As a** school administrator, registrar, finance or payroll officer who must produce a file  
**I want to** to generate a purpose-specific export or official document from one stable, authorized, complete source snapshot, with distinct states and a typed failure instead of partial bytes  
**So that** what leaves the system is complete, source-bound, safely encoded and never mixed from changing data or built from a partial client view

**Priority:** P1  
**Independent test:** Request an export, correct a source row while it runs, cancel once, time out once and exceed the cap once; observe one safely encoded content-addressed READY artifact over one frozen cohort, or an explicit PARTIAL/FAILED state, and never mixed-source bytes  
**Acceptance scenarios:** see ### US-52.2 under Acceptance Criteria

### US-52.3: Every retrieval re-checks who, why and what
**As a** school administrator, recipient or auditor retrieving an export or document  
**I want to** each retrieval to re-validate the current requester, purpose, recipient, scope, retention state and exact artifact before any byte is released, with the disclosure recorded first  
**So that** a revoked, substituted, expired or wrong-purpose request gets no bytes, and nobody is told bytes can be recalled after delivery

**Priority:** P1  
**Independent test:** Revoke a recipient, expire the capability, substitute the recipient and replay a capability; issuance, renewal and the proxy read deny bytes, while the UI and runbook state that already-delivered bytes cannot be recalled  
**Acceptance scenarios:** see ### US-52.3 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0395-001): Every list, count and aggregate MUST apply the tenant, school/leaf, resource and role predicates inside the database query before pagination and before the count; post-fetch filtering MUST NOT be used because it leaks counts and breaks completeness (BLUEPRINT.md 14.6).
- **FR-002** (BP-BLUEPRINT-0395-001): A total or aggregate MUST state its full authoritative cohort, currency (where money) and as-of version; a page amount MUST be labelled as a page amount and MUST NOT be presented as a global total, and inaccessible rows MUST affect neither returned items nor totals.
- **FR-003** (BP-BLUEPRINT-0395-001): Search and list endpoints MUST bound query complexity and page size (at most 100), return minimum-disclosure results, apply the same scope as the owning list, and validate any value interpolated into an external index filter against an allow-list or escape it (existing tenant filter-injection guards MUST remain).
- **FR-004** (BP-EXPORT-001): An export MUST have its own lifecycle `REQUESTED`, `SNAPSHOT_BOUND`, `GENERATING`, `READY`, `PARTIAL`, `FAILED`, `EXPIRED`, `REVOKED_FOR_FUTURE_ACCESS`, `PURGED` (a schema may combine only semantically equivalent states) and MUST bind requester, purpose, tenant/school/learner scope, exact filters, stable source snapshot, data classes, template/format/version, row and byte limits, completeness, generation operation, artifact digest, authorized recipients, encryption/key custody, expiry/retention and an audit receipt.
- **FR-005** (BP-EXPORT-001): Cancellation, timeout or a partial source MUST NEVER become `READY`; data-subject portability, administrative report, regulator handover and support evidence are separate export purposes with separate `catalogue_operation_id` values; a generated export is not an upload and MUST NOT acquire quarantine, scan or upload-truth semantics.
- **FR-006** (BP-EXPORT-GENERATE-001): Generation MUST read one stable authorized snapshot (cohort frozen at `SNAPSHOT_BOUND`) and produce one safely encoded, content-addressed ready artifact or an explicit partial/failed state with no cross-scope rows; duplicate request, cancel, timeout, source change, cap or partial render, revocation, process failure, formula/content injection and unsafe active output MUST each have a defined, tested outcome.
- **FR-007** (BP-EXPORT-GENERATE-001): A correction to a source row during generation MUST either leave the export as the one frozen complete cohort or produce a typed conflict or linked corrected issue, never mixed-source bytes; row-count and truncation evidence MUST be recorded and a capped or partial result MUST be labelled partial.
- **FR-008** (BP-EXPORT-GENERATE-001): A client-generated PDF, a client-side export of loaded rows or an incomplete renderer result MUST NOT be issued; server issue binds source digest, template, locale and hash, and a correction retains the prior artifact with linked supersession.
- **FR-009** (BP-EXPORT-GENERATE-001): Official documents (report cards, transcripts, payslips) MUST show distinct `requested`, `source_frozen`, `generating`, `verified`, `issued` states with generation and issuance age signals; an unpublished or missing result MUST NOT be issued as final; no upload, quarantine or scan step is required to establish issuance; completeness and authenticity are independent and issuer/signature/key identity binds the exact issued bytes with truthful historical verification after key rotation or revocation.
- **FR-010** (BP-EXPORT-GENERATE-001): An export or bank/payroll file MUST be producible only from an approved snapshot; export success MUST NOT mark anything paid, and partial bank acknowledgement MUST retain per-payee indeterminate outcomes. An attendance export MUST use one authorized as-of cohort with exact denominators and source versions, approved suppression and redaction, audit and size bounds, and MUST NOT label a partial or stale page as a complete register.
- **FR-011** (BP-EXPORT-DOWNLOAD-001): Every retrieval MUST revalidate current requester, purpose, scope, legal and retention state and artifact identity before releasing bytes, and MUST commit the required disclosure audit receipt before or atomically with granting the byte capability; if the receipt cannot be retained, the retrieval fails before disclosure.
- **FR-012** (BP-EXPORT-DOWNLOAD-001): Retrieval MUST obey `BP-FILE-CAPABILITY-CUSTODY-001` and `BP-FILE-REVOCATION-BOUNDARY-001`: a direct capability is short-lived, one-purpose and never persisted client-side; revocation stops future issuance and retrieval and a proxy stops before its next declared request/range/chunk boundary, but delivered, buffered, in-flight, viewed, copied, printed or shared bytes are NEVER claimed recalled, and UI, runbook and incident copy MUST say so.
- **FR-013** (BP-EXPORT-DOWNLOAD-001): After a revocation of a downloaded or printed document, future retrieval MUST stop and the UI and runbook MUST explicitly record that previously delivered bytes cannot be recalled.
- **FR-014** (BP-EXPORT-RETRIEVE-001): Retrieval MUST be through one bounded capability or proxy for one still-authorized artifact; wrong caller, scope or purpose, a changed relationship, expiry, replay, artifact substitution, process restart, lost response and audit failure MUST deny issuance or renewal or stop a proxy at its next declared boundary; no bearer persists, and a restart MUST reacquire under current authority.
- **FR-015** (BP-EXPORT-RETRIEVE-001): Recipient binding MUST hold: a finance role or sponsor cannot read a sibling school's payer history, an unrelated guardian or substituted recipient is denied before bytes, a revoked purpose is denied, and list counts reveal no unauthorized learners; a missing fee MUST NOT silently deny a separately protected access right.
- **FR-016** (BP-EXPORT-RETRIEVE-001): Digital delivery MUST carry only a minimum notice and an exact purpose-bound retrieval capability; a previously issued direct capability is bounded by its explicitly accepted expiry or proxy cutoff, not instant remote recall; a physical issue, when enabled, retains the recipient and custody receipt.
- **FR-017** (BP-EXPORT-RETRIEVE-001): A retained encrypted report shown offline MUST display its as-of identity and lock or purge on its defined expiry or revocation; offline viewing cannot renew read authority or imply current data (applies only to a profile that approves such retention; V1 has none).
- **FR-018** (BP-EXPORT-RETRIEVE-001): A private user upload that reaches `USABLE` MUST NOT acquire issuer authority and a generated issued document MUST NOT acquire truth from upload or scan success; retrieval independently rechecks current purpose, recipient and exact artifact.
- **FR-019** (BP-EXPORT-001): While no published operation deletes a custom report definition, the portal MUST refuse deleting as not available, MUST send no request, and MUST NOT report a deleted definition. Saving and running are governed by FR-022 to FR-025. *Verified by:* `apps/portal/src/tests/bindings-1/`.
- **FR-020** (BP-EXPORT-001): Until what may be issued and exported is approved for a browser-built document (report card, bulk report cards, invoice, timetable, transcript; and the attendance report, which was never built), the portal's browser export hook and bulk generator MUST NOT offer that export, MUST say it is not available there without claiming that no published operation exists (server issuance on other screens is unaffected), MUST send no request, MUST build and download no document, and MUST NOT report one as generated. *Verified by:* `apps/portal/src/tests/bindings-1/`.
- **FR-021** (BP-EXPORT-001): A failed load of custom report definitions MUST offer a keyboard-operable retry; a 401 or 403 answer MUST be worded as an access refusal, MUST NOT be worded as a load failure and MUST NOT offer a retry. *Verified by:* `apps/portal/src/tests/bindings-1/`.
- **FR-022** (BP-PLATFORM-REPORT-001, PROVISIONAL): A platform custom report definition MUST be about exactly one registered school (a non-null tenant), and MUST name one data source from the closed control-plane list (`tenants`, `subscription_invoices`, `plan_instances`) with one or more columns from that source's closed list. School content (learners, staff, school fees) is never a source (feature 37 FR-002). A retried create with the same `intent_id` and content MUST answer the stored definition; changed content under that intent MUST be refused. *Verified by:* `backend/src/platform/custom-reports/platform-custom-reports.spec.ts`.
- **FR-023** (BP-PLATFORM-REPORT-001, PROVISIONAL): Create, list and run MUST be admitted only by a live platform-operator grant read from the grant store on every request; a role label alone MUST be refused. *Verified by:* `backend/src/platform/custom-reports/platform-custom-reports.spec.ts`.
- **FR-024** (BP-PLATFORM-REPORT-001, PROVISIONAL): A run MUST read only the rows of the definition's own school, MUST return only the defined columns, and MUST page by keyset with at most 100 rows. The list of definitions MUST page the same way. A run stores nothing. *Verified by:* `backend/src/platform/custom-reports/platform-custom-reports.spec.ts`.
- **FR-025** (BP-PLATFORM-REPORT-001, portal screen): The platform menu MUST offer the Custom Reports screen. The screen MUST let the operator choose the school from the school directory (no typed id), save a definition and run it, MUST show a failed save or run as a failure and never as an empty result, and MUST offer the next page while the server names one. Editing and deleting stay refused. *Verified by:* `apps/portal/src/tests/bindings-1/custom-reports.test.tsx`.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0395-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-EXPORT-001`, `BP-EXPORT-DOWNLOAD-001` | CONTROL_PREREQUISITE / PILOT_TEMPLATE_UNAPPROVED | 007, 010..013 | 001..006, 008..009 |
| `BP-EXPORT-GENERATE-001`, `BP-EXPORT-RETRIEVE-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 006..013 | 005 |

---

## Assumptions

- PROVISIONAL (FR-004, cloud build 2026-12-29, owner to confirm): the profile's purpose policy names the data classes and a key-custody reference, and the job stores both beside its limits. The reference is the non-secret name of a custody arrangement, never key material. A purpose that names neither is disabled, and a job without both is never generated. No custody arrangement, key or store adapter exists or is chosen here; a future store adapter must encrypt under the named arrangement.
- Release 1 has no exports and no report-card generation: OWNER-EXPORT-001 is DECIDED as Option A (staff read on screen; printing a screen is outside system control), `BP-EXPORT-GENERATE-001`, `BP-EXPORT-RETRIEVE-001` and `BP-FIN-EXPORT-001` are list B and disabled, and `BP-EXPORT-001` / `BP-EXPORT-DOWNLOAD-001` are referenced controls only if exports are enabled. This feature is non-activating: it specifies and proves the behavior a later profile needs. The J-C09 amendment (exit return and deletion only through the F12 increment) governs where the original text differs.
- The existing synchronous routes (`GET /export/students/:format`, `GET /export/grades/:format`, `GET /export/students/json`, `GET /export/staff/json`, bulk operations entitlement) are legacy behavior: they stream a result built in the request with no frozen cohort, no retrieval re-authorization, no durable operation and no disclosure receipt. Under V1 they must be unreachable (disabled rows have no reachable success path, `BP-RELEASE-AC-001`); under a later profile they are replaced, not wrapped.
- List completeness in V1 is carried by `BP-REPORT-VIEW-001` (list A) and the control `BP-PAGE-COMPLETENESS-001`: live consistency, at most 100 rows per page, and any total claiming completeness binds to one stable snapshot (OWNER-API-001).
- Meilisearch-backed global search is a provider-dependent convenience, not a list-A operation; V1 has no provider except email (OWNER-PROVIDER-001). Search scoping rules are specified and tested now so that enabling search later cannot weaken them.
- Official-document issuance state names (`requested` ... `issued`) and the export lifecycle names are reconciled in one lifecycle with a `VERIFIED` refinement before `READY`; whether they share one table is OPEN (OWNER-EXPORT-001 follow-up).
- Domain content of payslips, bank files, attendance registers, report cards and transcripts belongs to their domain features; this feature supplies the shared lifecycle, freeze, retrieval and disclosure rules they call.

## Edge Cases

- Mixed-authority cohort: a finance role that can read some schools' payer history requests a total; the total counts only authorized rows.
- A page of 100 rows is summed and displayed next to the cohort total: the page figure carries a page label; the cohort total carries as-of and scope.
- Source row corrected between snapshot bind and generation start: the frozen snapshot wins; a later correction creates a linked corrected issue.
- Source row corrected during generation: no mixed bytes; typed conflict or the frozen cohort unchanged.
- Cap reached: artifact labelled partial with row-count and truncation evidence, never READY.
- Duplicate request with the same intent: returns the existing export; a different filter set under the same key conflicts (Feature 56).
- Cancel after generation started: terminal `FAILED`/cancelled with partial bytes purged; no READY.
- Cell values beginning with `=`, `+`, `-`, `@`, tab or CR/LF: neutralised in CSV and Excel; PDF built from a safe template with no active content.
- Capability expires during a long download: proxy stops at the next declared boundary; the client must reacquire under current authority.
- Recipient revoked after issuance but before first fetch: renewal and proxy deny; a previously issued direct capability remains bounded by its explicit expiry.
- Retrieval succeeds but the disclosure receipt cannot be retained: retrieval fails before disclosure.
- Tenant restricted or suspended: new generation and retrieval denied; existing artifacts retained per policy.
- Export includes a withdrawn student: retained financial and academic history remains by design; the export reflects the authorized as-of cohort (CLAUDE.md recurring invariants).

## Success Criteria

- **SC-001**: In 100% of mixed-authority cohort tests, returned items and totals exclude inaccessible rows, and no figure labelled as a cohort total is a page amount.
- **SC-002**: For each lifecycle edge (duplicate, cancel, timeout, source change, cap, partial render, revocation, process failure, injection, unsafe active output) the outcome is one safely encoded content-addressed READY artifact or an explicit PARTIAL/FAILED state; zero mixed-source bytes across 1,000 seeded interleavings.
- **SC-003**: Retrieval with a wrong caller, scope, purpose, revoked relationship, expired or replayed capability, substituted artifact or failed audit receipt releases zero bytes in every variant.
- **SC-004**: The disclosure receipt exists before the byte capability in 100% of successful retrievals, and retrieval fails when the receipt cannot be written.
- **SC-005**: No UI or runbook text anywhere claims recall of delivered bytes; the irreversibility notice is present on every retrieval screen and in the runbook.
- **SC-006**: Official-document issuance exposes requested, source_frozen, generating, verified and issued states with an age signal; a stuck generation raises the owned age signal and recovers to the original verified artifact or a linked corrected issue.
- **SC-007**: The legacy synchronous export routes are unreachable in the V1 build (route scan) and are not wrapped by the new lifecycle.
- **SC-008**: Reverting any one control (in-query scoping, snapshot freeze, partial-never-ready, receipt-before-capability, re-authorization on retrieval) fails at least one anchor (mutation proof).

---

## Data Ownership & Isolation

An export is an irreversible disclosure; scope is checked at generation and again at every retrieval.

| Rule | Requirement |
|------|-------------|
| **In-query scope** | Tenant, school/leaf, resource and role predicates are part of the SQL/Prisma `where` before `LIMIT`, `OFFSET`/cursor and `COUNT`; no post-fetch filter. Prisma runs as service_role and bypasses RLS, so RLS cannot repair an unscoped query. |
| **Frozen cohort** | The cohort is resolved once at `SNAPSHOT_BOUND` under the requester's authority and stored as an identifier set or snapshot reference with count and digest; generation reads only that snapshot. |
| **Requester and recipient** | The export binds requester, purpose and authorized recipients; a retrieval by anyone else, for another purpose or after a relationship change is denied with the same outcome as an absent export. |
| **Sibling-school and group-root rule** | A finance role or sponsor cannot read a sibling school's payer history; group-root users reach a leaf only through ADR-006 relationships; counts reveal no unauthorized learners. |
| **Minimum aggregate** | A tenant-wide report principal without clinical, guardian or finance resource authority gets only its approved aggregate, never a full cross-leaf learner record. |
| **Retained history** | Withdrawn students keep their financial and academic history by design; exports follow the authorized as-of cohort, not a silent exclusion. |
| **Denial logging** | Denials log route template and reason code only, without protected identifiers or payloads. |

---

## Key Entities

- **Cohort snapshot**: frozen, authorized identifier set (or database snapshot reference) with row count, digest, as-of version and requester authority.
- **Page total vs cohort total**: two labelled quantities; only the latter claims completeness.
- **Export job**: durable operation with lifecycle state, purpose, filters, limits, completeness, operation id, intent id and audit receipt.
- **Export artifact**: content-addressed bytes (digest, size, format, template version, locale) in a private bucket.
- **Retrieval grant**: purpose- and recipient-bound, short-lived capability or proxy session with expiry and cutoff boundary.
- **Disclosure receipt**: append-only record committed before or with the grant.
- **Issued document**: official export purpose with issuer identity and key, source digest and linked supersession (Feature 54 shares the store).
- **Recipient**: person or role authorized for one purpose; confirmation and substitution rules apply.

---

## API Requirements

Today's synchronous routes are replaced for any profile that enables exports. Proposed operations (catalogue ids assigned by LB-09/LB-11):

| Method | Path | Purpose | Notes |
|--------|------|---------|-------|
| `POST` | `/exports` | Request an export for one purpose | DTO: purpose, filters, format, template, recipients, intent; `Idempotency-Key`; returns job id and state `REQUESTED` |
| `GET` | `/exports/:id` | Job state, completeness, row-count and truncation evidence, expiry | Scoped to requester/recipient; no storage path |
| `POST` | `/exports/:id/cancel` | Cancel before `READY` | `Idempotency-Key`; terminal; a replay returns the same cancelled state; purges partial bytes |
| `POST` | `/exports/:id/retrievals` | Obtain a one-purpose retrieval (capability or proxy session) | `Idempotency-Key` (a replay within the grant lifetime returns the same grant; after expiry it re-authorizes as a new grant); revalidates requester, purpose, recipient, scope, retention, artifact; commits disclosure receipt first; returns capability with expiry and the irreversibility notice text key |
| `GET` | `/exports/:id/content` | Proxy read (for classes needing tighter reauthorization) | Stops at next declared request/range/chunk boundary on revocation |
| `POST` | `/exports/:id/revoke` | Revoke future access | `Idempotency-Key`; sets `REVOKED_FOR_FUTURE_ACCESS` (terminal, replay-safe); does not claim recall |
| `GET` | `/exports` | List my/recipient exports | Keyset pagination, at most 100 per page, scoped before count |
| `GET` | list endpoints in scope | Existing lists | Page total vs cohort total fields: `page_count`, `cohort_total` with `as_of` and `scope_digest`, `completeness` = `LIVE` or `SNAPSHOT` |

Errors (typed, names OPEN, LB-11): `EXPORT.SNAPSHOT.CONFLICT`, `EXPORT.PARTIAL`, `EXPORT.REVOKED`, `EXPORT.EXPIRED`, `EXPORT.RECIPIENT.MISMATCH`, `EXPORT.DISCLOSURE.RECEIPT_UNAVAILABLE`, `LIST.TOTAL.UNSUPPORTED`. Idempotency: `POST /exports` is a `CREATE` class with `ZERO_OR_ONE` effect per intent; retrieval grants are `STATE_TRANSITION` with at-most-one active grant per request; renewal re-authorizes (Feature 56). Rate limits: expensive generation and retrieval carry layered budgets per principal, tenant and operation (Feature 55). Authorization predicate: capability per purpose plus tenant/school/resource, and recipient binding at retrieval.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7) only; native screens only where a later native profile approves them. None is shown in V1 (exports disabled).

- **Lists and totals**: a table footer shows **Showing 1-50 of 1,200** only when the cohort total is authoritative (with "as of <date, time>" and scope); otherwise it shows **Page total** wording; filtered or live lists show "Live list, totals may change".
- **Export request dialog**: purpose, recipients (confirmed), format, row limit warning; an **irreversible-download warning** before the first retrieval ("Once downloaded, this file cannot be recalled."); **Generate** disabled until required fields are valid.
- **Export status page**: states **Requested**, **Preparing**, **Ready**, **Partly ready (limit reached)**, **Failed**, **Expired**, **Access removed**; age shown; **Cancel**, **Download**, **Revoke** actions; for official documents the verified/issued steps appear as a stepper with text labels.
- **Retrieval**: one-click **Download**, with a clear error for expired or revoked access and no byte on error; a retained-report offline view (later profile) shows "As of <time>" and locks on expiry.
- **States**: loading, empty ("No exports yet"), error, offline (explicit; nothing saved locally), denied are distinct.
- **Accessibility**: WCAG 2.2 AA, stepper and status via text and `aria-live`, keyboard-operable dialogs, 24 CSS px targets; **Native**: Material 3 equivalents with 48dp targets.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migrations only (`supabase/migrations/YYYYMMDDHHMMSS_description.sql`), RLS enabled, and `tenant_id` plus the ADR-006 leaf `organization_id` on every table below (including the child tables, which repeat both columns and reference their parent through a composite `(tenant_id, organization_id, export_id)` foreign key so a child row can never point into another tenant or leaf). The leaf column is named `organization_id`, as in the other feature specs; `school_id` is not introduced.

| Table | Fields and rules |
|-------|------------------|
| `export_jobs` | id, tenant_id, organization_id, requester_id, purpose, catalogue_operation_id, intent_id, state enum (lifecycle above plus `VERIFIED` for official documents), filters jsonb (canonical), snapshot_ref, cohort_row_count, cohort_digest, as_of, row_limit, byte_limit, completeness enum (`COMPLETE`, `PARTIAL`), truncation_evidence, template_id/version, locale, artifact_digest, issuer_key_id, supersedes_id, expires_at, retain_until, state_changed_at; unique (tenant_id, intent_id) |
| `export_artifacts` | (tenant_id, digest) PK, organization_id, bucket/object ref (private, no client write grant), size, format, created_at; content-addressed and immutable |
| `export_recipients` | tenant_id, organization_id, export_id, recipient_id/role, confirmed_at, revoked_at |
| `export_retrievals` | id, tenant_id, organization_id, export_id, requester_id, purpose, grant_kind (`CAPABILITY`, `PROXY`), issued_at, expires_at, cutoff_boundary, revoked_at |
| `export_disclosure_receipts` | append-only (no UPDATE/DELETE grant); id, tenant_id, organization_id, export_id, retrieval_id, requester_id, purpose, artifact_digest, committed_at; written before or atomically with the grant |
| Snapshots | identifier-set table or transaction-snapshot reference per job; purge with the job |

Constraints: `READY` requires `completeness = COMPLETE`, `cohort_row_count` equal to the artifact row count and a non-null `artifact_digest`; `PARTIAL`/`FAILED` can never transition to `READY`; check `retain_until >= expires_at`. Verify `@db.Date` vs `@db.Timestamptz` and decimal-as-string serialization on the correct Prisma model before any date or money column in an export. Down-migrations drop only added objects.

---

## Security, Privacy & Offline

| Threat | Control |
|--------|---------|
| Cross-scope rows in an export | In-query scope plus frozen snapshot; per-row tenant/school assertion at render |
| Count/side-channel leakage | Scoped totals before count; unauthorized totals omitted |
| Formula, CSV or active-content injection | Neutralise leading `=`, `+`, `-`, `@`, tab, CR/LF; safe PDF template; no macros or scripts |
| Over-disclosure by stale or wide authority | Re-authorization at every retrieval; recipient binding; purpose binding |
| Replay or sharing of a capability | Short-lived one-purpose capability, never persisted client-side; proxy cutoff at boundaries |
| Mixed-source or forged official document | Frozen source digest; issuer key binds bytes; no client PDF authority |
| Disclosure without trace | Receipt before grant; retrieval fails if receipt cannot be retained |
| False comfort about recall | UI and runbook state bytes cannot be recalled |

- **PII classes**: learner records, grades, attendance, financial and payroll data, payer history; minors' data; the highest sensitivity classes are excluded from V1 (no export at all).
- **Audit events**: `export.requested`, `export.snapshot_bound`, `export.generated`, `export.partial`, `export.failed`, `export.cancelled`, `export.retrieval_granted`, `export.retrieval_denied`, `export.revoked`, `export.expired`, `export.purged`; disclosure receipts are append-only.
- **Offline**: online-only in V1. A later profile may approve an encrypted retained report with as-of identity that locks or purges on expiry or revocation; offline viewing never renews authority. Private signed file URLs are never cached or replayed (CLAUDE.md rule 6).

---

## Non-Functional Requirements

| Dimension | Requirement |
|-----------|-------------|
| Latency | Scoped list queries p95 under 300 ms at 1,500 learners with indexed predicates; export request returns in under 500 ms (generation is asynchronous); retrieval grant p95 under 400 ms. Provisional until LB-33. |
| Data budget | Page size at most 100; list responses carry only DTO fields; exports are streamed, never buffered whole in the API process; large exports use the proxy path with range support; on 3G the status page polls with backoff and no more than one request every 5 seconds. |
| Scale | V1 cohort: up to 1,500 active enrolments and 150 staff; export size caps are profile configuration (row and byte limits), with truncation labelled; generation runs in a bounded worker with per-tenant concurrency of 1-2. |
| Availability, RPO, RTO | Jobs are durable in PostgreSQL (RPO = database RPO); a killed worker leaves the job in `GENERATING` with an age signal and is restarted from the frozen snapshot; artifacts and receipts are part of backup and restore, and a restore never resurrects revoked or expired access. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | Templates take locale, number, date, currency (single currency in V1) and name formats from the school profile (`BP-GLOBAL-AC-006`, `-009`); RTL and long names supported in PDF templates. |
| Accessibility | Generated documents follow tagged-PDF practice where a profile requires it; the UI meets WCAG 2.2 AA. |
| Data retention | Artifact and job retention set per purpose by LB-08 (OPEN); expired artifacts purge in bounded batches; disclosure receipts retained for the audit period. |

---

## Observability & Operations

| Concern | Requirement |
|---------|-------------|
| Logs | Job id, purpose class, state transition, row-count class, outcome code; never filenames, filters with personal values, recipients' contact details or artifact paths. |
| Metrics | `export_jobs_total` by state and purpose class, `export_generation_age_seconds` and `document_issuance_age_seconds` by state, `export_partial_total`, `export_retrieval_denied_total` by reason, `disclosure_receipt_failure_total`, list scoping mismatch counter in CI. Bounded cardinality. |
| Alerts | Generation or issuance age above class threshold (the stuck-generation signal required by `BP-BLUEPRINT-0482-R01-AC-001`); any receipt failure; spike in retrieval denials after a deploy. |
| SLO impact | Time to `READY` per purpose class; zero mixed-source artifacts. |
| Audit | See Security. |
| Runbook | "Export stuck", "Partial export", "Revoke access to an export" (with the irreversible-delivery statement), "Source corrected after issue", "Receipt store unavailable". |
| Support tooling | Operator sees job state and age by reference id; no tool reads artifact bytes; no tool marks a job READY. |
| Verification evidence | Mixed-authority cohort tests, lifecycle-edge matrix, retrieval denial matrix, receipt-ordering test, mutation proofs, legacy-route scan, canonical battery receipt bound to the tree. |

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation | Recovery |
|---------|-----------|------------------------|------------------------------|----------|
| Network loss while polling or downloading | Client error | Explicit offline/retry state; no local copy kept | Status is durable server side | Re-poll; reacquire retrieval under current authority |
| Provider (storage) outage | Write/read error | Job stays `GENERATING` or becomes `FAILED` with typed reason | Same intent returns the same job | Retry the same frozen generation |
| Partial write of artifact | Digest/count mismatch at verify | `PARTIAL` or `FAILED`, never `READY` | Partial bytes purged | Regenerate from the same snapshot |
| Duplicate request | Same intent | Existing job | `ZERO_OR_ONE` | None |
| Concurrent source edit | Snapshot digest mismatch | Frozen cohort unchanged, or typed conflict | Linked corrected issue for official documents | Reissue from corrected source |
| Lost response on request or retrieval | Timeout | Status check shows the true state | Intent/grant idempotent; no second effect | Check status |
| Revoked access mid-flow | Next boundary recheck | Proxy stops at next boundary; renewal denied | No recall claimed | Reissue only under new authority |
| Receipt store unavailable | Receipt write error | Retrieval fails before any disclosure | None | Restore store, retry |
| Process killed during generation | Age signal | Job state and age visible | Restart from frozen snapshot | Operator retry or cancel |
| Export cap reached | Count > limit | Partly ready label with evidence | Partial never READY | Narrow filters or raise limit by profile change |
| Restore from backup | Restore check | Revoked/expired access honoured | Reconcile job states | Re-run purge |

---

## Rollout, Migration & Feature Flags

| Topic | Requirement |
|-------|-------------|
| Release-profile gating | Not enabled in FIRST_SCHOOL_PORTAL_V1 (list B disabled; OWNER-EXPORT-001 Option A). The scoped totals requirement (`BP-BLUEPRINT-0395-001`) applies to every list-A report view from day one via `BP-REPORT-VIEW-001` and `BP-PAGE-COMPLETENESS-001`. |
| Migration order | Expand: add export tables and the `page_count`/`cohort_total` response fields (additive); ship lifecycle routes disabled; contract: remove the synchronous export routes and bulk-operations export entitlement path. Reversible until the contract step. |
| Data import | None. |
| Flags and kill switch | No flag may re-enable a legacy synchronous route. The kill switch is release admission (deny all export operations) plus revoking future access on affected jobs. |
| Order of landing | D2 nonactivating lifecycle and label policy, D3 scoped queries and export primitives, D4 joined request-generate-retrieve journeys, D5 lifecycle edges, retrieval denials and mutation proofs. |
| Rollback | Revert routes; jobs, artifacts and receipts remain and expire by policy; the legacy routes stay closed. |
| Trigger for report cards | Per OWNER-EXPORT-001: only if the school's term end falls inside the observation window AND the grading policy and published grades exist AND counsel has approved recipients and retention; then through its own subset-review cells. |

---

## Dependencies, Risks & Open Questions

**Upstream.** Features 51, 53, 54, 55, 56; LB-07 grading and school policy; LB-08 retention and recipients; LB-32 backup and restore; OWNER-EXPORT-001; `GRAPH-SETUP`, `BLUEPRINT-SEMANTICS`.

**Downstream.** Report card and transcript features, payroll and bank export, attendance register export, rights-access export (`BP-RIGHTS-ACCESS-001`), audit export (`BP-AUDIT-EXPORT-001`), regulator handovers.

**Owner decisions.** OWNER-EXPORT-001 (DECIDED, Option A, J-C09), OWNER-FILE-001, OWNER-API-001, LB-08, LB-06 (none owner-signed).

| # | Risk | Mitigation |
|---|------|------------|
| R-1 | Legacy synchronous exports remain reachable | Route-scan test and release admission; SC-007 |
| R-2 | A page sum is shown as a cohort total in a report | Response contract with labelled fields and a UI rule; mutation proof |
| R-3 | Export used as a bulk-data exfiltration channel | Purpose-specific operations, recipient binding, limits, receipts, budgets |
| R-4 | Staff believe revocation recalls bytes | Mandatory irreversibility notice; runbook wording |
| R-5 | Two lifecycles (export and issued document) drift | One lifecycle with a `VERIFIED` refinement; shared store; cross-tests with Feature 54 |
| R-6 | Meilisearch filter injection or tenant leak | Allow-list and escape tests; search disabled in V1 |

**Open questions.** (Each is now answered in "Decisions applied 2026-10-09" at the end of this section, which governs over any older open label or recommended default here; owner-only items stay open.) (1) Single vs separate table for exports and issued documents, owner: product and technical owners, with OWNER-EXPORT-001 follow-up. (2) Row and byte limits per purpose (profile configuration, LB-33). (3) Whether `cohort_total` is `SNAPSHOT` only or may be `LIVE` with an estimate flag (OWNER-API-001). (4) PATH-GAP: no portal test path is declared for list footers and export screens.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-MODULE-PATH-WIDEN** (DECIDED). Per-feature module and test paths outside the declared write sets (PATH-GAP items and 'amend graph write paths' questions): audit, academic, gdpr, hr, mentorship, platform, security/maintenance, attendance pages, sync, scripts/, .github/workflows, vercel.json, portal and Flutter test files. How are they admitted? **Decided value:** Same mechanism as STRUCT-CATALOGUE-REBIND but a separate, per-feature GRAPH-TASKS edit; it is NOT covered by the four-glob rebind and must not be reported as done. Each exact path is added to the owning D2-D5 task before that task starts. Defaults per feature where the spec offers an in-boundary alternative: 02 delivers assessment persistence under feature 01's footprint; 35 keeps manifests and bindings as signed content-addressed files (no table); 37 keeps principal/ anchors as shared-contract proof and records BP-BLUEPRINT-0249-R03, 0274-R04 and 0511-REPORT as unverified at module level; 45 hosts mentorship under backend/src/alumni/** until widened; 75 and 85 deliver pure policy and observe-only admission first; 77 wraps the academic/research-projects prototype through the university facade instead of widening into academic/. Paths to add: 01 backend/src/attendance/** and portal attendance pages; 04 lead route and reviewer screens; 07 clinical-* files and backend/src/sync/* (removal of clinic_visits from ALLOWED_SYNC_TABLES stays a feature 57 obligation); 15 backend/src/audit/** and storage modules; 17 backend/src/hr/** and pages/staff; 24 backend/src/academic/** and backend/src/gdpr/**; 33 backend/src/security/** and backend/src/maintenance/**; 36 platform slug/domain/deletion modules; 46 apps/portal/src/pages/alumni/ operator page; 49, 50, 51, 52, 53, 54, 55, 56 the named portal *.test.tsx and one Flutter widget test path per touched screen; 73 portal OAuth/Bearer files; 76 webhook processor, integrations-webhooks controller/service/DTO and the platform probe/SSRF guard; 78 settings/security/platform audit-read code; 80 scripts/, .github/workflows/, vercel.json and Flutter tests (workflow edits keep the protected-path rules).
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-33** (DECIDED-PENDING-EVIDENCE). Performance and capacity budgets introduced by specs: circulation desk (23), revocation propagation and authorization overhead (30), revocation bound (21), timetable slot bounds (89), lease/heartbeat per queue (95), lease and change-log retention (57), export row/byte limits (52), file-proxy exposure (26), audit detection SLO and checkpoint cadence (78), replay window (56). **Decided value:** Adopt each spec's stated value as a provisional planning target, never a claim: loan/return/reserve p95 <= 400 ms and catalogue page p95 <= 600 ms and <= 50 KB gzip (23); revocation propagation p99 <= 5 s and authorization overhead p95 <= 10 ms (21, 30); 2,000 slots per timetable version and 500 per request (89); file proxy 1 MiB or 30 s per boundary (26); audit checkpoint every 1,000 facts or 5 minutes, verifier every 15 minutes, detect and page within 30 minutes (78); lease durations declared per operation and measured (95, 57). Journey latency thresholds are then frozen at 1.5 x measured staging p95 (OWNER-OPS-001-JOURNEYS). Evidence that changes it: LB-24/LB-33 staging measurements recorded with the device specification.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **OWNER-EXPORT-FILE-SUCCESSORS** (DECIDED). Successors to OWNER-EXPORT-001 and OWNER-FILE-001 (README), including 15 formats/scanner, 17 contract-proof classes, 23 digital resources, 33 Q7 incident attachments, 52 Q1/54 Q3 shared table, 54 Q1 immutability, 60 Q4 evidence types, 69 API-FILE-002, 73 scanner vendor, 74 Q1, 81 O-81-1. **Decided value:** No successor in release 1: no uploads, downloads, attachments, exports, report cards or tenant-facing /backup/* routes, all absent from the build. Evidence and provenance fields are typed references, not attachments (17 contract proof = typed reference class plus issuer and date; 33 incident evidence and 60 evidence = text plus typed references with custody events). A later profile may add files or exports only after (a) a named scanner/malware policy version or a written sig-v1-only risk acceptance, (b) D3-FILE ingestion finished, (c) the G-23 eTag check, (d) counsel-approved recipients and retention, and (e) its own LB-06 cells. Design for that later profile: one shared artifact store (bytes, digest, expiry, retrieval capability) with separate export and issued-document state machines referencing it (52/54); immutability by promotion to an address the issuing capability cannot write, otherwise the object stays quarantined (54 Q1); API-FILE-002 stays open for every profile until then (69). Report cards (Option B) are considered only under the OWNER-EXPORT-001 trigger.
- **O-52-3** (DECIDED). Is cohort_total SNAPSHOT only or may it be LIVE with an estimate flag? **Decided value:** SNAPSHOT only for any total that claims completeness; a LIVE count is not offered in release 1 (list pages show a page count and a completeness flag, never a page sum as a total).
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

| Layer | What this feature requires |
|-------|----------------------------|
| Unit | Query builders keep predicates before pagination/count; label logic for page vs cohort totals; lifecycle state machine (READY impossible from PARTIAL/FAILED); cell neutralisation; recipient and purpose matching. |
| Integration (real PostgreSQL) | Mixed-authority fixtures across two tenants and two sibling leaves; snapshot freeze under concurrent edits; receipt-before-capability ordering; retrieval denial matrix. |
| Fault injection | Kill during generation and between receipt and grant; cap and timeout paths. |
| Contract (OpenAPI / generated clients) | Page/cohort total fields in list DTOs; export DTOs and typed errors; freshness gate green. |
| End-to-end (Playwright) | Request, wait, download, revoke flow. Not anchorable (PATH-GAP); verified manually in staging when exports are enabled. |
| Device (Flutter integration) | None in V1. |
| Load / performance | Scoped list p95 at 1,500 learners; generation of the largest allowed export within memory budget (streamed). |
| Security | Cross-tenant, sibling-school, wrong-purpose, recipient-substitution, replay and expired-capability cases; CSV/Excel/PDF injection samples. |
| Mutation proof | Revert in-query scoping, snapshot freeze, partial-never-ready, receipt-before-grant and retrieval re-authorization one at a time; each fails an anchor. |

**Gates that must pass:** backend tests with coverage 99/99/99/81, `tsc --noEmit`, lint 0/0, god-file caps (services at most 200 lines, controllers at most 150), `openapi-freshness`, `bash scripts/ci-local-gates.sh`, semgrep ratchet, canonical battery (`docker info` first, then `node scripts/canonical-backend-verification.mjs run` and `check`). Verify column types on the correct Prisma model before any date or money export column.

---

## DevSecOps & Supply Chain

| STRIDE | Threat and control |
|--------|--------------------|
| Spoofing | Requester and recipient identity from the canonical principal; recipient confirmation. |
| Tampering | Frozen snapshot, content-addressed artifact, issuer key binds bytes. |
| Repudiation | Disclosure receipts and lifecycle audit, append-only. |
| Information disclosure | In-query scope, minimum aggregate, re-authorization at retrieval, private buckets, no path in responses. |
| Denial of service | Per-principal/tenant/operation budgets, concurrency limit, byte/row caps, streaming. |
| Elevation of privilege | Purpose-specific capabilities; export success cannot mark anything paid; retrieval cannot widen scope. |

**OWASP mapping.** API Top 10: API1 BOLA, API3 property level exposure, API4 resource consumption, API6 sensitive business flows (bulk export), API8 misconfiguration. ASVS V4 (access control), V12 (files and resources), V13; CWE-1236 (CSV/formula injection).

**SAST/DAST/semgrep.** Rules: `findMany`/`count` with a post-fetch `.filter` for authorization; controllers returning raw `res.send` of an unscoped query; `getPublicUrl` (Feature 54); CSV writer without the neutraliser. Count never above `.semgrep-baseline`. DAST: sibling-school and recipient-substitution probes in staging when exports are enabled (LB-34).

**Secrets.** Encryption keys for artifacts, if the profile requires them, live in the secret store with overlap rotation; capability signing keys likewise; none in code or logs. **Dependencies.** Existing `exceljs`/`jspdf`/autoTable-class libraries are used by the legacy exporter; any renderer retained must pass licence, maintenance and CVE review and be pinned in the lockfile; no new dependency is introduced by this spec. **SBOM / signed release.** Templates and renderer versions are part of the artifact set bound by the signed release decision (ADR-007, proposed). **Least privilege.** A separate storage role writes artifacts; retrieval uses a read-only path; browsers get no grants.

---

## Code Quality & Consistency

- **Layering.** controller (thin, DTO-bound) -> `export.service` orchestration -> helpers (`export-students-paging.helper.ts`, `export-students-row.helper.ts`, `export-json.helper.ts`, `spreadsheet-injection.util.ts`) -> repository; new lifecycle and retrieval logic in new `-helper.ts` files; search scope building in `search-index-bootstrap.helper.ts`-style helpers.
- **Error envelope.** Typed export and list codes via `DomainException`; scrubbed 500s stay scrubbed (existing "no raw leak" cases).
- **Reuse.** Existing: `export/*`, `search/*`, `common/keyset-pagination.helper.ts`, `common/complete-read.helper.ts`, `common/materialization-limit.helper.ts`, `common/dto/pagination.dto.ts`, `common/date-query.helper.ts`, `common/organization-scope.helper.ts`, `common/storage-object.ts`.
- **Naming.** Lifecycle states upper snake case; routes under `/exports`; spec files beside units.
- **File-size caps.** Services at most 200 lines, controllers at most 150; extend via new helpers rather than growing `export.service.ts`.
- **Generated code.** OpenAPI and projections only through pinned scripts.
- **Consistency with siblings.** Replay classes from [Feature 56](feature-56-api-replay.md); artifact store and issuance states from [Feature 54](feature-54-api-file-issuance.md); budgets from [Feature 55](feature-55-api-provider-observability.md); DTO style from [Feature 53](feature-53-api-dto-errors.md).

---

## UX Content, Design System & Accessibility

- **Components.** Portal (MUI v7, `sx`/`styled()`, no Tailwind): `Table` with `TablePagination` driven by the cohort total only when authoritative, `Chip` for status with text, `Stepper` for document issuance, `Dialog` for the irreversible-download warning, `Alert` for partial/failed; native: Material 3 equivalents.
- **Information architecture.** Exports are reachable from the record or report they come from and from one "Exports" list; revocation lives on the export detail.
- **Copy.** "Showing 1-50 of 1,200 (as of 09:30)". "This list may change while you view it." "Once downloaded, this file cannot be recalled. Access can be removed so nobody new can download it." "This export is partly ready because it reached the limit of 5,000 rows." Never "complete" for a partial result.
- **Localisation and RTL.** Keyed copy, English only in V1; dates, numbers and currency by school profile; long and multi-part names wrap, RTL-ready PDF templates.
- **Responsive and low bandwidth.** Compact status polling with backoff, no auto-download, resumable proxy download only when supported; list footers need no extra request.
- **WCAG 2.2 AA checks.** Table semantics, keyboard-operable pagination and dialogs, `aria-live` status, contrast 4.5:1, status by text plus icon, 24 CSS px targets, no motion-only cues. Tested with axe and a screen-reader pass; automated anchors wait on PATH-GAP.

---

## Compliance & Data Governance

| Topic | Position |
|-------|----------|
| Data classes and minimisation | Each export purpose lists its data classes and minimum fields; suppression and redaction are part of the purpose definition; withdrawn students' retained history is included only when the authorized as-of cohort covers it. |
| Lawful basis and consent | Per purpose and recipient (LB-08, OPEN); regulator handovers need an explicit legal basis; minors' data needs guardian rules not in V1. |
| Retention and deletion | Artifact and job retention per purpose; purge after expiry; receipts kept for the audit period; legal hold overrides purge. |
| Subject access / export | Rights-access export (`BP-RIGHTS-ACCESS-001`) is a separate purpose and is handled manually through the school in V1 (counsel); J-C09 governs exit return. |
| Cross-border transfer | Artifacts stay in the project region (LB-28); a recipient abroad is a disclosure decision, not a system feature, and must be a confirmed recipient. |
| Processor obligations | Supabase storage as processor; no additional subprocessor; email notice via Resend carries no data beyond a minimum notice. |
| Audit trail | Lifecycle audit and disclosure receipts, append-only. |
| Links | LB-08, LB-28, LB-32, OWNER-EXPORT-001, OWNER-FILE-001. |

---

## Documentation & Support

- **API documentation.** Swagger for list DTOs (`page_count`, `cohort_total`, `as_of`, `completeness`) and export routes with the retrieval and revocation semantics and the irreversibility note; `docs/architecture/specs/API_DESIGN_SPEC.md` pagination section updated.
- **Guides.** "Reading list totals" for staff (page vs cohort), "Producing an official document" for registrars (states and corrected issues), developer guide for adding an export purpose.
- **Runbooks.** Export stuck, partial export, revoke access (with irreversible-delivery wording), source corrected after issue, receipt store unavailable.
- **Release notes.** State that release 1 has no exports; remove the marketing claim of PDF/Excel/CSV export (kept removed, LB-27).
- **Training and support.** Staff are told plainly that printing a screen is outside system control; support never forwards export files.

---

## Blueprint Reconciliation

BLUEPRINT.md spans behind this feature: 14.6 "Pagination, search and exports" (`BP-CAND-0395` span `BP-SPAN-0622`, line 3171; `BP-CAND-0396` span `BP-SPAN-0623`, line 3177) plus the phase-local criteria owned by payroll (`0238`), attendance (`0534`), report cards and transcripts (`0065`, `0405`, `0435`, `0482`, `0588`), payer history (`0275`) and retained offline reports (`0324`). Candidates are `ACCEPTED`; `BP-BLUEPRINT-0395-001` is `APPROVED_REQUIREMENT` under `FULL_SCOPE_PROPOSAL_UNAPPROVED` with all twelve profile cells `PENDING`. `BP-EXPORT-001`, `BP-EXPORT-DOWNLOAD-001`, `BP-EXPORT-GENERATE-001` and `BP-EXPORT-RETRIEVE-001` are defined in PRODUCT_SPEC section 3 (lifecycle text at lines 1295-1325 and rows at 1348-1349).

| # | Blueprint statement | Counter-evidence or conflicting source | Resolution |
|---|---------------------|----------------------------------------|------------|
| 1 | "Authorization predicates are inside the database query before pagination/count. Post-fetch filtering leaks counts" | Existing export controllers use Supabase client queries with explicit `tenant_id` filters; search uses a tenant filter on an external index; no test proves school/leaf scoping before count for every list | OPEN, owner: module features for each list; this feature specifies and anchors the rule (FR-001, FR-002); list-A report views carry it via `BP-REPORT-VIEW-001` |
| 2 | "Exports are durable, content-addressed operations with frozen authorized cohort ..." | Live routes `GET /export/students/:format`, `GET /export/grades/:format`, `GET /export/students/json`, `GET /export/staff/json` are synchronous and unfrozen | RESOLVED as a requirement; the legacy routes are OPEN removal items, unreachable in V1 (OWNER-EXPORT-001 Option A, `BP-RELEASE-AC-001`) |
| 3 | Original OWNER-EXPORT-001 text: exit data return "is not an export row" and the agreement promises no self-service export | J-C09 amendment: none at launch; exit return and deletion arrive only through the F12 increment | RESOLVED in favor of J-C09 (the earlier sentence is superseded) |
| 4 | PRODUCT_SPEC: generated export "is not an upload ... does not acquire truth, quarantine or malware-scan semantics" | `BP-BLUEPRINT-0405-FRESH004-AC-001` requires no upload ceremony for generated-document issuance; Feature 54 `issued_documents` | RESOLVED: consistent; shared content-addressed store, separate state |
| 5 | Lifecycle names differ: export `REQUESTED`..`PURGED` vs document `requested/source_frozen/generating/verified/issued` | PRODUCT_SPEC allows combining only semantically equivalent states | OPEN, decision OWNER-EXPORT-001 follow-up: this spec maps them (source_frozen = `SNAPSHOT_BOUND`, issued = `READY`) and adds `VERIFIED` as a refinement; final schema decision pending |
| 6 | Export retrieval "obeys `BP-FILE-CAPABILITY-CUSTODY-001` and `BP-FILE-REVOCATION-BOUNDARY-001` even though export generation does not inherit the private-upload quarantine lifecycle" | Those controls are referenced only if list B enables files or exports | RESOLVED: stated in Release Status; not in V1 |
| 7 | "A client-side export of currently loaded rows is not a complete report" | Portal pages offer client-side CSV/print of loaded rows | OPEN, owner: portal module features; V1 training states printing is outside system control; no completeness label may be attached to a client-side export |
| 8 | `BP-BLUEPRINT-0324-R01-AC-001` offline retained report | V1 is online-only; no retained offline report | RESOLVED as not applicable to V1; kept as FR-017 for a later native/PWA profile |
| 9 | PATH-GAP: no portal test path and no payroll, attendance, report-card or transcript spec path is declared in this feature's write paths | Graph grammar admits an anchor only in a declared path | OPEN, owner: graph catalogue reconciliation; domain-specific ACs (payroll `0238`, attendance `0534`, transcripts `0588`) are anchored on the shared export primitives here and re-anchored by their domain features |

No contradiction with FIRST_SCHOOL_PORTAL_V1 (exports disabled; `BP-REPORT-VIEW-001` enabled with declared completeness). Neighbouring existing cases (not claimed as full proof): `export.service.spec.ts` (CSV/Excel formula neutralisation, unsupported format rejected), `export.controller.spec.ts` ("confines a school-scoped export to the route-authorizing school", "fails closed when route-authorizing role rows are absent"), `export-students.controller.spec.ts` ("selects an explicit student column allowlist (no SELECT *)", bulk_operations entitlement), `export-grades.controller.spec.ts` (tenant filter always applied, scrubbed 500), `spreadsheet-injection.util.spec.ts`, `search.service.spec.ts` ("rejects a status not on the allow-list (filter injection)", "clamp limit to a maximum of 100"), `search.controller.spec.ts` ("rejects a non-UUID tenant context").

---

## Acceptance Criteria (Gherkin)

### US-52.1 — Counts and totals are scoped and honestly labeled

#### Scenario: Mixed-authority cohort queried before page and count (BP-BLUEPRINT-0395-AC-001; requirement BP-BLUEPRINT-0395-001)
*   **Given** a cohort containing rows the caller may see and rows the caller may not see
*   **And** a list that shows items, a page total and a cohort total
*   **When** I query the list and its totals
*   **Then** inaccessible rows affect neither the returned items nor any total
*   **And** page amounts are never labelled as full-cohort totals
*   **And** the cohort total states its scope and as-of version

### US-52.2 — An export is one frozen, complete, authorized cohort

#### Scenario: Generation edge cases produce one safe artifact or an explicit partial or failed state (BP-EXPORT-GENERATE-AC-001; requirement BP-EXPORT-001, BP-EXPORT-GENERATE-001)
*   **Given** an authorized requester and a purpose-specific export operation
*   **When** I send a duplicate request, cancel, let it time out, change a source row, hit the cap, force a partial render, revoke the requester, kill the process, and include formula or unsafe active content
*   **Then** the outcome is one safely encoded content-addressed ready artifact or an explicit partial or failed state
*   **And** no cross-scope row is present
*   **And** a capped or partial result is never READY

#### Scenario: Client-generated PDF or incomplete renderer result cannot be issued (BP-BLUEPRINT-0065-R01-AC-001; requirement BP-EXPORT-GENERATE-001)
*   **Given** a document produced by a client-side renderer or by an incomplete renderer run
*   **When** I try to issue it
*   **Then** issuance is refused
*   **And** a server issue binds source digest, template, locale and hash
*   **And** a correction retains the prior artifact with linked supersession

#### Scenario: Payslip or bank export only from an approved snapshot (BP-BLUEPRINT-0238-R01-AC-001, BP-BLUEPRINT-0238-R02-AC-001; requirement BP-EXPORT-GENERATE-001, BP-EXPORT-RETRIEVE-001)
*   **Given** a payroll period with and without an approved snapshot
*   **When** I generate a payslip or bank export
*   **And** the bank acknowledges only some payees
*   **Then** only the approved snapshot produces a scoped content-addressed export
*   **And** export success never marks anything paid
*   **And** a partial bank acknowledgement retains per-payee indeterminate outcomes
*   **And** retrieval is limited to the same approved scope

#### Scenario: Source row corrected during export and retrieval expiring afterward (BP-BLUEPRINT-0396-R01-AC-001, BP-BLUEPRINT-0396-R02-AC-001; requirement BP-EXPORT-GENERATE-001, BP-EXPORT-RETRIEVE-001)
*   **Given** an export in progress over a frozen cohort
*   **When** I correct a source row during the export
*   **And** I let retrieval expire afterward
*   **Then** the export remains one frozen complete cohort
*   **And** expired access cannot fetch it

#### Scenario: Official document requested from a partial dataset or unverified generation (BP-BLUEPRINT-0482-R01-AC-001, BP-BLUEPRINT-0482-R02-AC-001; requirement BP-EXPORT-GENERATE-001, BP-EXPORT-RETRIEVE-001)
*   **Given** a client holding only a partial dataset
*   **And** a document stuck in source-frozen or generating state
*   **When** I request an official document
*   **And** the generation stays stuck
*   **Then** issuance fails until the complete frozen source artifact is verified
*   **And** an owned generation or issuance age signal is raised
*   **And** recovery retains the exact source and generation identity and prevents incomplete issuance
*   **And** recovery yields the original verified artifact or a linked corrected issue without requiring upload quarantine

#### Scenario: Partial or stale attendance page is not a complete register (BP-BLUEPRINT-0534-R02-AC-001; requirement BP-EXPORT-GENERATE-001)
*   **Given** a stale or partial attendance page
*   **When** I export it as a register
*   **And** I generate the attendance export from one authorized as-of cohort
*   **Then** the operation cannot label the partial page as a complete register
*   **And** the export carries exact denominators and source versions, approved suppression and redaction, audit and size bounds
*   **And** partial or substituted input cannot produce a complete artifact
*   **And** retrieval independently checks the current caller, purpose and object grant and the approved expiry or proxy boundary, without claiming recall

#### Scenario: Document generated from one complete authorized frozen source cohort (BP-BLUEPRINT-0405-FRESH004-AC-001, BP-BLUEPRINT-0482-FRESH004-AC-001; requirement BP-EXPORT-GENERATE-001)
*   **Given** a complete authorized frozen source cohort
*   **When** I generate a document
*   **And** I correct the source afterward
*   **Then** requested, source_frozen, generating, verified and issued states remain distinct
*   **And** the correction produces a linked issue or typed failure, never mixed-source bytes
*   **And** no upload reservation, confirm, quarantine, scan or attach ceremony is required to establish issuance

#### Scenario: Missing result, expired capability, revoked or substituted recipient (BP-BLUEPRINT-0588-FRESH020-AC-002; requirement BP-EXPORT-GENERATE-001)
*   **Given** a source cohort with a missing or unpublished result
*   **And** a digital delivery carrying only a minimum notice and a purpose-bound capability
*   **When** I try to issue it as final
*   **And** I expire the capability, revoke the recipient before issuance or renewal, or substitute the recipient
*   **Then** the cohort cannot be issued as final
*   **And** issuance, renewal and an approved proxy read deny bytes
*   **And** a previously issued direct capability follows its explicitly accepted bounded expiry or cutoff, not instant remote recall
*   **And** a physical issue, when enabled, retains the recipient and custody receipt

#### Scenario: Completeness and authenticity stay independent (BP-BLUEPRINT-0588-FRESH020-AC-003; requirement BP-EXPORT-GENERATE-001)
*   **Given** an issued document with an issuer, signature and key identity
*   **When** I rotate or revoke the key and correct a grade
*   **Then** the issuer, signature and key identity bind the exact issued bytes
*   **And** historical verification stays truthful
*   **And** supersession is linked and the original document is not rewritten

### US-52.3 — Every retrieval re-checks who, why and what

#### Scenario: Retrieval denials and honest irreversibility (BP-EXPORT-RETRIEVE-AC-001; requirement BP-EXPORT-001, BP-EXPORT-DOWNLOAD-001, BP-EXPORT-RETRIEVE-001)
*   **Given** an export that was READY and a retrieval capability or proxy
*   **When** I retrieve with the wrong caller, scope or purpose, after a changed relationship, after expiry, by replay, with a substituted artifact, after a process restart, after a lost response, and with audit failure
*   **Then** issuance or renewal is denied or a proxy stops at its next declared boundary
*   **And** no bearer persists and a restart reacquires under current authority
*   **And** delivered, buffered and in-flight bytes are reported as irreversible rather than recalled

#### Scenario: Revoking a transcript after printing or download (BP-BLUEPRINT-0435-AC-001; requirement BP-EXPORT-DOWNLOAD-001)
*   **Given** a transcript already printed or downloaded
*   **When** I revoke it
*   **Then** future retrieval stops
*   **And** the UI and runbook explicitly record that previously delivered bytes cannot be recalled

#### Scenario: Sibling-school payer history and revoked relationships (BP-BLUEPRINT-0275-R03-AC-001; requirement BP-EXPORT-RETRIEVE-001)
*   **Given** a finance role or sponsor with access to one school
*   **And** a payer relationship that is later revoked
*   **When** I try to read a sibling school's payer history
*   **And** I request or renew a document capability after revocation
*   **Then** the sibling school history is not readable
*   **And** new capability issuance or renewal is denied at the next authoritative boundary
*   **And** a previously issued direct-byte capability stays bounded by its declared expiry or the proxy request, range or chunk cutoff
*   **And** no immediate recall is claimed and list counts reveal no unauthorized learners

#### Scenario: Approved encrypted retained report shows its as-of identity and locks on expiry (BP-BLUEPRINT-0324-R01-AC-001; requirement BP-EXPORT-RETRIEVE-001)
*   **Given** an approved encrypted retained report on a device (a profile that approves such retention)
*   **When** its defined expiry or a revocation arrives
*   **And** I view it offline
*   **Then** the report displays its as-of identity
*   **And** it locks or purges on expiry or revocation
*   **And** offline viewing cannot renew read authority or imply current data

#### Scenario: Upload status cannot confer issuer authority (BP-BLUEPRINT-0405-FRESH004-AC-002, BP-BLUEPRINT-0482-FRESH004-AC-002; requirement BP-EXPORT-RETRIEVE-001)
*   **Given** a private user upload that reaches USABLE
*   **And** a generated issued document stored in the object store
*   **When** I try to treat the upload as issued
*   **And** I treat object-store upload or scan success as proof of truth
*   **Then** the upload gains no issuer authority
*   **And** the generated document does not acquire truth from upload or scan success
*   **And** retrieval independently rechecks current purpose, recipient and exact artifact

#### Scenario: Exact permitted transcript for a confirmed recipient and purpose (BP-BLUEPRINT-0588-FRESH020-AC-001; requirement BP-EXPORT-RETRIEVE-001)
*   **Given** a currently authorized requester, a confirmed recipient and a purpose
*   **When** I request the transcript
*   **And** a wrong requester, an unrelated guardian, a substituted recipient or a revoked purpose tries the same
*   **And** a fee is missing
*   **Then** the authorized requester obtains exactly the permitted transcript
*   **And** wrong requester, unrelated guardian, recipient substitution and revoked purpose deny before any byte
*   **And** a missing fee cannot silently deny a separately protected access right

---

## Test Coverage Map

One row per ac_map entry of every graph task. Anchors are the graph grammar; the same list is in `features/anchors/BPB-API-COHORT-EXPORT.json`. D1 is a specification task and uses only `SPEC-CASE requirement-trace`. D2 and D5 use the new files `backend/src/common/graph-api-cohort-export-policy-helper.spec.ts` and `backend/src/common/graph-api-cohort-export-acceptance.spec.ts`; D3 and D4 use files declared in their write paths. The D4 write paths of this feature contain no portal or Flutter file, so the UI behavior in Screen Requirements has no declared implementation or test boundary here and is recorded as PATH-GAP (see Blueprint Reconciliation).

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| Mixed-authority cohort queried before page and count | D1 | `BP-BLUEPRINT-0395-001` | `BP-BLUEPRINT-0395-AC-001` | `SPEC-CASE requirement-trace` |
| Generation edge cases produce one safe artifact or an explicit partial or failed state | D1 | `BP-EXPORT-001` | `BP-EXPORT-GENERATE-AC-001` | `SPEC-CASE requirement-trace` |
| Retrieval denials and honest irreversibility | D1 | `BP-EXPORT-001` | `BP-EXPORT-RETRIEVE-AC-001` | `SPEC-CASE requirement-trace` |
| Retrieval denials and honest irreversibility | D1 | `BP-EXPORT-DOWNLOAD-001` | `BP-EXPORT-RETRIEVE-AC-001` | `SPEC-CASE requirement-trace` |
| Revoking a transcript after printing or download | D1 | `BP-EXPORT-DOWNLOAD-001` | `BP-BLUEPRINT-0435-AC-001` | `SPEC-CASE requirement-trace` |
| Generation edge cases produce one safe artifact or an explicit partial or failed state | D1 | `BP-EXPORT-GENERATE-001` | `BP-EXPORT-GENERATE-AC-001` | `SPEC-CASE requirement-trace` |
| Client-generated PDF or incomplete renderer result cannot be issued | D1 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0065-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Payslip or bank export only from an approved snapshot | D1 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0238-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Source row corrected during export and retrieval expiring afterward | D1 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0396-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Official document requested from a partial dataset or unverified generation | D1 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0482-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Partial or stale attendance page is not a complete register | D1 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0534-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Document generated from one complete authorized frozen source cohort | D1 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0405-FRESH004-AC-001` | `SPEC-CASE requirement-trace` |
| Document generated from one complete authorized frozen source cohort | D1 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0482-FRESH004-AC-001` | `SPEC-CASE requirement-trace` |
| Missing result, expired capability, revoked or substituted recipient | D1 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0588-FRESH020-AC-002` | `SPEC-CASE requirement-trace` |
| Completeness and authenticity stay independent | D1 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0588-FRESH020-AC-003` | `SPEC-CASE requirement-trace` |
| Retrieval denials and honest irreversibility | D1 | `BP-EXPORT-RETRIEVE-001` | `BP-EXPORT-RETRIEVE-AC-001` | `SPEC-CASE requirement-trace` |
| Payslip or bank export only from an approved snapshot | D1 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0238-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Sibling-school payer history and revoked relationships | D1 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0275-R03-AC-001` | `SPEC-CASE requirement-trace` |
| Approved encrypted retained report shows its as-of identity and locks on expiry | D1 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0324-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Source row corrected during export and retrieval expiring afterward | D1 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0396-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Official document requested from a partial dataset or unverified generation | D1 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0482-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Upload status cannot confer issuer authority | D1 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0405-FRESH004-AC-002` | `SPEC-CASE requirement-trace` |
| Upload status cannot confer issuer authority | D1 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0482-FRESH004-AC-002` | `SPEC-CASE requirement-trace` |
| Exact permitted transcript for a confirmed recipient and purpose | D1 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0588-FRESH020-AC-001` | `SPEC-CASE requirement-trace` |
| Mixed-authority cohort queried before page and count | D2 | `BP-BLUEPRINT-0395-001` | `BP-BLUEPRINT-0395-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-policy-helper.spec.ts::BPB-API-COHORT-EXPORT policy input BP-BLUEPRINT-0395-AC-001 declares page total and cohort total as separate labelled quantities with scope and as-of` |
| Generation edge cases produce one safe artifact or an explicit partial or failed state | D2 | `BP-EXPORT-001` | `BP-EXPORT-GENERATE-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-policy-helper.spec.ts::BPB-API-COHORT-EXPORT policy input BP-EXPORT-GENERATE-AC-001 enumerates the export lifecycle and forbids READY from partial, failed or cancelled` |
| Retrieval denials and honest irreversibility | D2 | `BP-EXPORT-001` | `BP-EXPORT-RETRIEVE-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-policy-helper.spec.ts::BPB-API-COHORT-EXPORT policy input BP-EXPORT-RETRIEVE-AC-001 requires current requester, purpose, recipient and artifact checks on every retrieval and a disclosure receipt first` |
| Retrieval denials and honest irreversibility | D2 | `BP-EXPORT-DOWNLOAD-001` | `BP-EXPORT-RETRIEVE-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-policy-helper.spec.ts::BPB-API-COHORT-EXPORT policy input BP-EXPORT-RETRIEVE-AC-001 requires current requester, purpose, recipient and artifact checks on every retrieval and a disclosure receipt first` |
| Revoking a transcript after printing or download | D2 | `BP-EXPORT-DOWNLOAD-001` | `BP-BLUEPRINT-0435-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-policy-helper.spec.ts::BPB-API-COHORT-EXPORT policy input BP-BLUEPRINT-0435-AC-001 records the irreversible-delivery statement with every revocation` |
| Generation edge cases produce one safe artifact or an explicit partial or failed state | D2 | `BP-EXPORT-GENERATE-001` | `BP-EXPORT-GENERATE-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-policy-helper.spec.ts::BPB-API-COHORT-EXPORT policy input BP-EXPORT-GENERATE-AC-001 enumerates the export lifecycle and forbids READY from partial, failed or cancelled` |
| Client-generated PDF or incomplete renderer result cannot be issued | D2 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0065-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-policy-helper.spec.ts::BPB-API-COHORT-EXPORT policy input BP-BLUEPRINT-0065-R01-AC-001 rejects an issue request whose source, template, locale and hash are not bound server side` |
| Payslip or bank export only from an approved snapshot | D2 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0238-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-policy-helper.spec.ts::BPB-API-COHORT-EXPORT policy input BP-BLUEPRINT-0238-R01-AC-001 requires an approved snapshot for payroll and bank exports and keeps per payee outcomes` |
| Source row corrected during export and retrieval expiring afterward | D2 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0396-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-policy-helper.spec.ts::BPB-API-COHORT-EXPORT policy input BP-BLUEPRINT-0396-R01-AC-001 freezes the cohort at snapshot bind and fixes retrieval expiry` |
| Official document requested from a partial dataset or unverified generation | D2 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0482-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-policy-helper.spec.ts::BPB-API-COHORT-EXPORT policy input BP-BLUEPRINT-0482-R01-AC-001 refuses issuance until the complete frozen source artifact is verified and exposes generation age` |
| Partial or stale attendance page is not a complete register | D2 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0534-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-policy-helper.spec.ts::BPB-API-COHORT-EXPORT policy input BP-BLUEPRINT-0534-R02-AC-001 requires one authorized as-of cohort with denominators, suppression and size bounds for attendance exports` |
| Document generated from one complete authorized frozen source cohort | D2 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0405-FRESH004-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-policy-helper.spec.ts::BPB-API-COHORT-EXPORT policy input BP-BLUEPRINT-0405-FRESH004-AC-001 keeps requested, source frozen, generating, verified and issued distinct with no upload ceremony` |
| Document generated from one complete authorized frozen source cohort | D2 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0482-FRESH004-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-policy-helper.spec.ts::BPB-API-COHORT-EXPORT policy input BP-BLUEPRINT-0482-FRESH004-AC-001 keeps requested, source frozen, generating, verified and issued distinct with no upload ceremony` |
| Missing result, expired capability, revoked or substituted recipient | D2 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0588-FRESH020-AC-002` | `JEST-CASE backend/src/common/graph-api-cohort-export-policy-helper.spec.ts::BPB-API-COHORT-EXPORT policy input BP-BLUEPRINT-0588-FRESH020-AC-002 denies final issuance for a missing result and denies expired or substituted recipients` |
| Completeness and authenticity stay independent | D2 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0588-FRESH020-AC-003` | `JEST-CASE backend/src/common/graph-api-cohort-export-policy-helper.spec.ts::BPB-API-COHORT-EXPORT policy input BP-BLUEPRINT-0588-FRESH020-AC-003 keeps completeness and authenticity as independent facts and binds issuer key identity to the exact bytes` |
| Retrieval denials and honest irreversibility | D2 | `BP-EXPORT-RETRIEVE-001` | `BP-EXPORT-RETRIEVE-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-policy-helper.spec.ts::BPB-API-COHORT-EXPORT policy input BP-EXPORT-RETRIEVE-AC-001 requires current requester, purpose, recipient and artifact checks on every retrieval and a disclosure receipt first` |
| Payslip or bank export only from an approved snapshot | D2 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0238-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-policy-helper.spec.ts::BPB-API-COHORT-EXPORT policy input BP-BLUEPRINT-0238-R02-AC-001 limits retrieval of a payroll or bank export to the approved snapshot scope and keeps per payee outcomes` |
| Sibling-school payer history and revoked relationships | D2 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0275-R03-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-policy-helper.spec.ts::BPB-API-COHORT-EXPORT policy input BP-BLUEPRINT-0275-R03-AC-001 keeps sibling school payer history unreadable and denies renewal after relationship revocation` |
| Approved encrypted retained report shows its as-of identity and locks on expiry | D2 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0324-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-policy-helper.spec.ts::BPB-API-COHORT-EXPORT policy input BP-BLUEPRINT-0324-R01-AC-001 declares as-of identity and expiry for a retained report with no offline renewal of authority` |
| Source row corrected during export and retrieval expiring afterward | D2 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0396-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-policy-helper.spec.ts::BPB-API-COHORT-EXPORT policy input BP-BLUEPRINT-0396-R02-AC-001 denies a fetch after the retrieval expiry of the frozen cohort` |
| Official document requested from a partial dataset or unverified generation | D2 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0482-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-policy-helper.spec.ts::BPB-API-COHORT-EXPORT policy input BP-BLUEPRINT-0482-R02-AC-001 serves retrieval only of the original verified artifact or its linked corrected issue and never an incomplete issuance` |
| Upload status cannot confer issuer authority | D2 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0405-FRESH004-AC-002` | `JEST-CASE backend/src/common/graph-api-cohort-export-policy-helper.spec.ts::BPB-API-COHORT-EXPORT policy input BP-BLUEPRINT-0405-FRESH004-AC-002 forbids upload status from conferring issuer authority` |
| Upload status cannot confer issuer authority | D2 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0482-FRESH004-AC-002` | `JEST-CASE backend/src/common/graph-api-cohort-export-policy-helper.spec.ts::BPB-API-COHORT-EXPORT policy input BP-BLUEPRINT-0482-FRESH004-AC-002 forbids upload status from conferring issuer authority` |
| Exact permitted transcript for a confirmed recipient and purpose | D2 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0588-FRESH020-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-policy-helper.spec.ts::BPB-API-COHORT-EXPORT policy input BP-BLUEPRINT-0588-FRESH020-AC-001 binds a transcript retrieval to a confirmed recipient and purpose and keeps access rights separate from fees` |
| Mixed-authority cohort queried before page and count | D3 | `BP-BLUEPRINT-0395-001` | `BP-BLUEPRINT-0395-AC-001` | `JEST-CASE backend/src/export/export-students.controller.spec.ts::BPB-API-COHORT-EXPORT primitive BP-BLUEPRINT-0395-AC-001 scopes tenant and school predicates inside the query before page and count and labels page amounts as page totals` |
| Generation edge cases produce one safe artifact or an explicit partial or failed state | D3 | `BP-EXPORT-001` | `BP-EXPORT-GENERATE-AC-001` | `JEST-CASE backend/src/export/export.service.spec.ts::BPB-API-COHORT-EXPORT primitive BP-EXPORT-GENERATE-AC-001 produces one safely encoded content-addressed ready artifact or an explicit partial or failed state for duplicate, cancel, timeout, cap and injection` |
| Retrieval denials and honest irreversibility | D3 | `BP-EXPORT-001` | `BP-EXPORT-RETRIEVE-AC-001` | `JEST-CASE backend/src/export/export.controller.spec.ts::BPB-API-COHORT-EXPORT primitive BP-EXPORT-RETRIEVE-AC-001 denies a retrieval for a wrong caller, scope, purpose, expired or replayed capability and releases no bytes` |
| Retrieval denials and honest irreversibility | D3 | `BP-EXPORT-DOWNLOAD-001` | `BP-EXPORT-RETRIEVE-AC-001` | `JEST-CASE backend/src/export/export.controller.spec.ts::BPB-API-COHORT-EXPORT primitive BP-EXPORT-RETRIEVE-AC-001 denies a retrieval for a wrong caller, scope, purpose, expired or replayed capability and releases no bytes` |
| Revoking a transcript after printing or download | D3 | `BP-EXPORT-DOWNLOAD-001` | `BP-BLUEPRINT-0435-AC-001` | `JEST-CASE backend/src/export/export-students.controller.spec.ts::BPB-API-COHORT-EXPORT primitive BP-BLUEPRINT-0435-AC-001 stops future retrieval after revocation and records that delivered bytes cannot be recalled` |
| Generation edge cases produce one safe artifact or an explicit partial or failed state | D3 | `BP-EXPORT-GENERATE-001` | `BP-EXPORT-GENERATE-AC-001` | `JEST-CASE backend/src/export/export.service.spec.ts::BPB-API-COHORT-EXPORT primitive BP-EXPORT-GENERATE-AC-001 produces one safely encoded content-addressed ready artifact or an explicit partial or failed state for duplicate, cancel, timeout, cap and injection` |
| Client-generated PDF or incomplete renderer result cannot be issued | D3 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0065-R01-AC-001` | `JEST-CASE backend/src/export/export.service.spec.ts::BPB-API-COHORT-EXPORT primitive BP-BLUEPRINT-0065-R01-AC-001 refuses a client generated or incomplete render and binds source template locale and hash on issue` |
| Payslip or bank export only from an approved snapshot | D3 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0238-R01-AC-001` | `JEST-CASE backend/src/export/export.service.spec.ts::BPB-API-COHORT-EXPORT primitive BP-BLUEPRINT-0238-R01-AC-001 produces a payslip or bank export only from an approved snapshot and never marks anything paid` |
| Source row corrected during export and retrieval expiring afterward | D3 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0396-R01-AC-001` | `JEST-CASE backend/src/export/export-students.controller.spec.ts::BPB-API-COHORT-EXPORT primitive BP-BLUEPRINT-0396-R01-AC-001 keeps one frozen complete cohort when a source row is corrected during export` |
| Official document requested from a partial dataset or unverified generation | D3 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0482-R01-AC-001` | `JEST-CASE backend/src/export/export.controller.spec.ts::BPB-API-COHORT-EXPORT primitive BP-BLUEPRINT-0482-R01-AC-001 refuses an official document from a partial dataset and raises the generation age signal when stuck` |
| Partial or stale attendance page is not a complete register | D3 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0534-R02-AC-001` | `JEST-CASE backend/src/export/export.controller.spec.ts::BPB-API-COHORT-EXPORT primitive BP-BLUEPRINT-0534-R02-AC-001 does not label a partial or stale attendance page as a complete register and rechecks purpose on retrieval` |
| Document generated from one complete authorized frozen source cohort | D3 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0405-FRESH004-AC-001` | `JEST-CASE backend/src/export/export.service.spec.ts::BPB-API-COHORT-EXPORT primitive BP-BLUEPRINT-0405-FRESH004-AC-001 keeps the document states distinct and issues a linked correction instead of mixed source bytes` |
| Document generated from one complete authorized frozen source cohort | D3 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0482-FRESH004-AC-001` | `JEST-CASE backend/src/export/export.service.spec.ts::BPB-API-COHORT-EXPORT primitive BP-BLUEPRINT-0482-FRESH004-AC-001 keeps the document states distinct and issues a linked correction instead of mixed source bytes` |
| Missing result, expired capability, revoked or substituted recipient | D3 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0588-FRESH020-AC-002` | `JEST-CASE backend/src/export/export-grades.controller.spec.ts::BPB-API-COHORT-EXPORT primitive BP-BLUEPRINT-0588-FRESH020-AC-002 denies issuance, renewal and the proxy read for an expired capability or a revoked or substituted recipient` |
| Completeness and authenticity stay independent | D3 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0588-FRESH020-AC-003` | `JEST-CASE backend/src/export/export.service.spec.ts::BPB-API-COHORT-EXPORT primitive BP-BLUEPRINT-0588-FRESH020-AC-003 keeps historical verification truthful after key rotation and grade correction with linked supersession` |
| Retrieval denials and honest irreversibility | D3 | `BP-EXPORT-RETRIEVE-001` | `BP-EXPORT-RETRIEVE-AC-001` | `JEST-CASE backend/src/export/export.controller.spec.ts::BPB-API-COHORT-EXPORT primitive BP-EXPORT-RETRIEVE-AC-001 denies a retrieval for a wrong caller, scope, purpose, expired or replayed capability and releases no bytes` |
| Payslip or bank export only from an approved snapshot | D3 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0238-R02-AC-001` | `JEST-CASE backend/src/export/export.service.spec.ts::BPB-API-COHORT-EXPORT primitive BP-BLUEPRINT-0238-R02-AC-001 limits retrieval of a payslip or bank export to the approved snapshot scope and never marks anything paid` |
| Sibling-school payer history and revoked relationships | D3 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0275-R03-AC-001` | `JEST-CASE backend/src/search/search.controller.spec.ts::BPB-API-COHORT-EXPORT primitive BP-BLUEPRINT-0275-R03-AC-001 hides sibling school payer history and reveals no unauthorized learners in list counts` |
| Approved encrypted retained report shows its as-of identity and locks on expiry | D3 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0324-R01-AC-001` | `JEST-CASE backend/src/export/export.service.spec.ts::BPB-API-COHORT-EXPORT primitive BP-BLUEPRINT-0324-R01-AC-001 exposes the as-of identity and expiry that a retained report must lock or purge on` |
| Source row corrected during export and retrieval expiring afterward | D3 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0396-R02-AC-001` | `JEST-CASE backend/src/export/export-students.controller.spec.ts::BPB-API-COHORT-EXPORT primitive BP-BLUEPRINT-0396-R02-AC-001 refuses a fetch of the frozen cohort export after its retrieval access expires` |
| Official document requested from a partial dataset or unverified generation | D3 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0482-R02-AC-001` | `JEST-CASE backend/src/export/export.controller.spec.ts::BPB-API-COHORT-EXPORT primitive BP-BLUEPRINT-0482-R02-AC-001 retrieves only the original verified artifact or a linked corrected issue after a stuck generation` |
| Upload status cannot confer issuer authority | D3 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0405-FRESH004-AC-002` | `JEST-CASE backend/src/export/export.controller.spec.ts::BPB-API-COHORT-EXPORT primitive BP-BLUEPRINT-0405-FRESH004-AC-002 does not let a usable upload or a scan success establish an issued document` |
| Upload status cannot confer issuer authority | D3 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0482-FRESH004-AC-002` | `JEST-CASE backend/src/export/export.controller.spec.ts::BPB-API-COHORT-EXPORT primitive BP-BLUEPRINT-0482-FRESH004-AC-002 does not let a usable upload or a scan success establish an issued document` |
| Exact permitted transcript for a confirmed recipient and purpose | D3 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0588-FRESH020-AC-001` | `JEST-CASE backend/src/export/export-students.controller.spec.ts::BPB-API-COHORT-EXPORT primitive BP-BLUEPRINT-0588-FRESH020-AC-001 returns the exact permitted transcript to the confirmed recipient and denies wrong requester guardian substitution and revoked purpose before bytes` |
| Mixed-authority cohort queried before page and count | D4 | `BP-BLUEPRINT-0395-001` | `BP-BLUEPRINT-0395-AC-001` | `JEST-CASE backend/src/search/search.controller.spec.ts::BPB-API-COHORT-EXPORT journey BP-BLUEPRINT-0395-AC-001 a mixed-authority cohort returns items and totals that exclude inaccessible rows` |
| Generation edge cases produce one safe artifact or an explicit partial or failed state | D4 | `BP-EXPORT-001` | `BP-EXPORT-GENERATE-AC-001` | `JEST-CASE backend/src/export/export.controller.spec.ts::BPB-API-COHORT-EXPORT journey BP-EXPORT-GENERATE-AC-001 a source change during generation yields the frozen cohort or a typed conflict and never mixed bytes` |
| Retrieval denials and honest irreversibility | D4 | `BP-EXPORT-001` | `BP-EXPORT-RETRIEVE-AC-001` | `JEST-CASE backend/src/export/export-students.controller.spec.ts::BPB-API-COHORT-EXPORT journey BP-EXPORT-RETRIEVE-AC-001 retrieval after a changed relationship issues no capability and reports delivered bytes as irreversible` |
| Retrieval denials and honest irreversibility | D4 | `BP-EXPORT-DOWNLOAD-001` | `BP-EXPORT-RETRIEVE-AC-001` | `JEST-CASE backend/src/export/export-students.controller.spec.ts::BPB-API-COHORT-EXPORT journey BP-EXPORT-RETRIEVE-AC-001 retrieval after a changed relationship issues no capability and reports delivered bytes as irreversible` |
| Revoking a transcript after printing or download | D4 | `BP-EXPORT-DOWNLOAD-001` | `BP-BLUEPRINT-0435-AC-001` | `JEST-CASE backend/src/export/export-grades.controller.spec.ts::BPB-API-COHORT-EXPORT journey BP-BLUEPRINT-0435-AC-001 revoking a downloaded transcript stops retrieval and the response carries the irreversibility notice` |
| Generation edge cases produce one safe artifact or an explicit partial or failed state | D4 | `BP-EXPORT-GENERATE-001` | `BP-EXPORT-GENERATE-AC-001` | `JEST-CASE backend/src/export/export.controller.spec.ts::BPB-API-COHORT-EXPORT journey BP-EXPORT-GENERATE-AC-001 a source change during generation yields the frozen cohort or a typed conflict and never mixed bytes` |
| Client-generated PDF or incomplete renderer result cannot be issued | D4 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0065-R01-AC-001` | `JEST-CASE backend/src/export/export-grades.controller.spec.ts::BPB-API-COHORT-EXPORT journey BP-BLUEPRINT-0065-R01-AC-001 a correction retains the prior artifact with linked supersession` |
| Payslip or bank export only from an approved snapshot | D4 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0238-R01-AC-001` | `JEST-CASE backend/src/export/export.controller.spec.ts::BPB-API-COHORT-EXPORT journey BP-BLUEPRINT-0238-R01-AC-001 a partial bank acknowledgement retains per payee indeterminate outcomes` |
| Source row corrected during export and retrieval expiring afterward | D4 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0396-R01-AC-001` | `JEST-CASE backend/src/export/export.service.spec.ts::BPB-API-COHORT-EXPORT journey BP-BLUEPRINT-0396-R01-AC-001 expired retrieval access cannot fetch the frozen export` |
| Official document requested from a partial dataset or unverified generation | D4 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0482-R01-AC-001` | `JEST-CASE backend/src/export/export-grades.controller.spec.ts::BPB-API-COHORT-EXPORT journey BP-BLUEPRINT-0482-R01-AC-001 a stuck generation recovers to the original verified artifact or a linked corrected issue` |
| Partial or stale attendance page is not a complete register | D4 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0534-R02-AC-001` | `JEST-CASE backend/src/export/export-students.controller.spec.ts::BPB-API-COHORT-EXPORT journey BP-BLUEPRINT-0534-R02-AC-001 an attendance export uses one as-of cohort with exact denominators and approved suppression` |
| Document generated from one complete authorized frozen source cohort | D4 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0405-FRESH004-AC-001` | `JEST-CASE backend/src/export/export.controller.spec.ts::BPB-API-COHORT-EXPORT journey BP-BLUEPRINT-0405-FRESH004-AC-001 issuance needs no reservation, confirm, quarantine, scan or attach step` |
| Document generated from one complete authorized frozen source cohort | D4 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0482-FRESH004-AC-001` | `JEST-CASE backend/src/export/export.controller.spec.ts::BPB-API-COHORT-EXPORT journey BP-BLUEPRINT-0482-FRESH004-AC-001 issuance needs no reservation, confirm, quarantine, scan or attach step` |
| Missing result, expired capability, revoked or substituted recipient | D4 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0588-FRESH020-AC-002` | `JEST-CASE backend/src/export/export.service.spec.ts::BPB-API-COHORT-EXPORT journey BP-BLUEPRINT-0588-FRESH020-AC-002 a previously issued direct capability follows its bounded expiry and not instant recall` |
| Completeness and authenticity stay independent | D4 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0588-FRESH020-AC-003` | `JEST-CASE backend/src/export/export-grades.controller.spec.ts::BPB-API-COHORT-EXPORT journey BP-BLUEPRINT-0588-FRESH020-AC-003 rotation or revocation of the issuer key never rewrites the original document` |
| Retrieval denials and honest irreversibility | D4 | `BP-EXPORT-RETRIEVE-001` | `BP-EXPORT-RETRIEVE-AC-001` | `JEST-CASE backend/src/export/export-students.controller.spec.ts::BPB-API-COHORT-EXPORT journey BP-EXPORT-RETRIEVE-AC-001 retrieval after a changed relationship issues no capability and reports delivered bytes as irreversible` |
| Payslip or bank export only from an approved snapshot | D4 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0238-R02-AC-001` | `JEST-CASE backend/src/export/export.controller.spec.ts::BPB-API-COHORT-EXPORT journey BP-BLUEPRINT-0238-R02-AC-001 retrieval of the bank export reflects only the approved snapshot and per payee indeterminate outcomes stay retained` |
| Sibling-school payer history and revoked relationships | D4 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0275-R03-AC-001` | `JEST-CASE backend/src/search/search.service.spec.ts::BPB-API-COHORT-EXPORT journey BP-BLUEPRINT-0275-R03-AC-001 denies new capability issuance after relationship revocation and keeps old capabilities within their expiry` |
| Approved encrypted retained report shows its as-of identity and locks on expiry | D4 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0324-R01-AC-001` | `JEST-CASE backend/src/export/export.controller.spec.ts::BPB-API-COHORT-EXPORT journey BP-BLUEPRINT-0324-R01-AC-001 a retained report cannot renew read authority or imply current data` |
| Source row corrected during export and retrieval expiring afterward | D4 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0396-R02-AC-001` | `JEST-CASE backend/src/export/export.service.spec.ts::BPB-API-COHORT-EXPORT journey BP-BLUEPRINT-0396-R02-AC-001 an expired capability cannot fetch the frozen export and a source correction leaves it unchanged` |
| Official document requested from a partial dataset or unverified generation | D4 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0482-R02-AC-001` | `JEST-CASE backend/src/export/export-grades.controller.spec.ts::BPB-API-COHORT-EXPORT journey BP-BLUEPRINT-0482-R02-AC-001 retrieval after a stuck generation returns the original verified artifact or a linked corrected issue and never an incomplete one` |
| Upload status cannot confer issuer authority | D4 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0405-FRESH004-AC-002` | `JEST-CASE backend/src/export/export.service.spec.ts::BPB-API-COHORT-EXPORT journey BP-BLUEPRINT-0405-FRESH004-AC-002 retrieval rechecks current purpose, recipient and exact artifact` |
| Upload status cannot confer issuer authority | D4 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0482-FRESH004-AC-002` | `JEST-CASE backend/src/export/export.service.spec.ts::BPB-API-COHORT-EXPORT journey BP-BLUEPRINT-0482-FRESH004-AC-002 retrieval rechecks current purpose, recipient and exact artifact` |
| Exact permitted transcript for a confirmed recipient and purpose | D4 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0588-FRESH020-AC-001` | `JEST-CASE backend/src/export/export.controller.spec.ts::BPB-API-COHORT-EXPORT journey BP-BLUEPRINT-0588-FRESH020-AC-001 a missing fee does not silently deny a separately protected access right` |
| Mixed-authority cohort queried before page and count | D5 | `BP-BLUEPRINT-0395-001` | `BP-BLUEPRINT-0395-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-acceptance.spec.ts::BPB-API-COHORT-EXPORT acceptance BP-BLUEPRINT-0395-AC-001 inaccessible rows affect neither items nor totals and no page figure is labelled as a cohort total` |
| Generation edge cases produce one safe artifact or an explicit partial or failed state | D5 | `BP-EXPORT-001` | `BP-EXPORT-GENERATE-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-acceptance.spec.ts::BPB-API-COHORT-EXPORT acceptance BP-EXPORT-GENERATE-AC-001 each generation edge case ends in one safe artifact or an explicit partial or failed state` |
| Retrieval denials and honest irreversibility | D5 | `BP-EXPORT-001` | `BP-EXPORT-RETRIEVE-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-acceptance.spec.ts::BPB-API-COHORT-EXPORT acceptance BP-EXPORT-RETRIEVE-AC-001 every retrieval denial variant releases zero bytes and the receipt exists before any granted capability` |
| Retrieval denials and honest irreversibility | D5 | `BP-EXPORT-DOWNLOAD-001` | `BP-EXPORT-RETRIEVE-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-acceptance.spec.ts::BPB-API-COHORT-EXPORT acceptance BP-EXPORT-RETRIEVE-AC-001 every retrieval denial variant releases zero bytes and the receipt exists before any granted capability` |
| Revoking a transcript after printing or download | D5 | `BP-EXPORT-DOWNLOAD-001` | `BP-BLUEPRINT-0435-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-acceptance.spec.ts::BPB-API-COHORT-EXPORT acceptance BP-BLUEPRINT-0435-AC-001 revocation after download stops future retrieval and no text claims recall` |
| Generation edge cases produce one safe artifact or an explicit partial or failed state | D5 | `BP-EXPORT-GENERATE-001` | `BP-EXPORT-GENERATE-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-acceptance.spec.ts::BPB-API-COHORT-EXPORT acceptance BP-EXPORT-GENERATE-AC-001 each generation edge case ends in one safe artifact or an explicit partial or failed state` |
| Client-generated PDF or incomplete renderer result cannot be issued | D5 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0065-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-acceptance.spec.ts::BPB-API-COHORT-EXPORT acceptance BP-BLUEPRINT-0065-R01-AC-001 a client generated pdf and an incomplete renderer result can never be issued` |
| Payslip or bank export only from an approved snapshot | D5 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0238-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-acceptance.spec.ts::BPB-API-COHORT-EXPORT acceptance BP-BLUEPRINT-0238-R01-AC-001 export success never marks paid and partial acknowledgement stays indeterminate per payee` |
| Source row corrected during export and retrieval expiring afterward | D5 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0396-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-acceptance.spec.ts::BPB-API-COHORT-EXPORT acceptance BP-BLUEPRINT-0396-R01-AC-001 a correction during export leaves one frozen cohort and expired access fetches nothing` |
| Official document requested from a partial dataset or unverified generation | D5 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0482-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-acceptance.spec.ts::BPB-API-COHORT-EXPORT acceptance BP-BLUEPRINT-0482-R01-AC-001 a partial dataset is never issued and a stuck generation raises its age signal and recovers without upload quarantine` |
| Partial or stale attendance page is not a complete register | D5 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0534-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-acceptance.spec.ts::BPB-API-COHORT-EXPORT acceptance BP-BLUEPRINT-0534-R02-AC-001 a stale page is never a complete register and retrieval rechecks the exact purpose and grant` |
| Document generated from one complete authorized frozen source cohort | D5 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0405-FRESH004-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-acceptance.spec.ts::BPB-API-COHORT-EXPORT acceptance BP-BLUEPRINT-0405-FRESH004-AC-001 document states stay distinct and a source correction never yields mixed source bytes` |
| Document generated from one complete authorized frozen source cohort | D5 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0482-FRESH004-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-acceptance.spec.ts::BPB-API-COHORT-EXPORT acceptance BP-BLUEPRINT-0482-FRESH004-AC-001 document states stay distinct and a source correction never yields mixed source bytes` |
| Missing result, expired capability, revoked or substituted recipient | D5 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0588-FRESH020-AC-002` | `JEST-CASE backend/src/common/graph-api-cohort-export-acceptance.spec.ts::BPB-API-COHORT-EXPORT acceptance BP-BLUEPRINT-0588-FRESH020-AC-002 a missing result is never issued as final and expired or substituted recipients get no bytes` |
| Completeness and authenticity stay independent | D5 | `BP-EXPORT-GENERATE-001` | `BP-BLUEPRINT-0588-FRESH020-AC-003` | `JEST-CASE backend/src/common/graph-api-cohort-export-acceptance.spec.ts::BPB-API-COHORT-EXPORT acceptance BP-BLUEPRINT-0588-FRESH020-AC-003 completeness and authenticity stay independent and supersession is linked` |
| Retrieval denials and honest irreversibility | D5 | `BP-EXPORT-RETRIEVE-001` | `BP-EXPORT-RETRIEVE-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-acceptance.spec.ts::BPB-API-COHORT-EXPORT acceptance BP-EXPORT-RETRIEVE-AC-001 every retrieval denial variant releases zero bytes and the receipt exists before any granted capability` |
| Payslip or bank export only from an approved snapshot | D5 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0238-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-acceptance.spec.ts::BPB-API-COHORT-EXPORT acceptance BP-BLUEPRINT-0238-R02-AC-001 retrieval of a payroll or bank export stays inside the approved snapshot and never implies paid` |
| Sibling-school payer history and revoked relationships | D5 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0275-R03-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-acceptance.spec.ts::BPB-API-COHORT-EXPORT acceptance BP-BLUEPRINT-0275-R03-AC-001 a sibling school history is unreadable and renewal after revocation is denied` |
| Approved encrypted retained report shows its as-of identity and locks on expiry | D5 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0324-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-acceptance.spec.ts::BPB-API-COHORT-EXPORT acceptance BP-BLUEPRINT-0324-R01-AC-001 the as-of identity and expiry are exposed and offline viewing cannot renew authority` |
| Source row corrected during export and retrieval expiring afterward | D5 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0396-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-acceptance.spec.ts::BPB-API-COHORT-EXPORT acceptance BP-BLUEPRINT-0396-R02-AC-001 after a source correction and expiry of retrieval access no byte of the frozen cohort is fetched` |
| Official document requested from a partial dataset or unverified generation | D5 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0482-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-acceptance.spec.ts::BPB-API-COHORT-EXPORT acceptance BP-BLUEPRINT-0482-R02-AC-001 retrieval after a stuck generation yields only the original verified artifact or a linked corrected issue without upload quarantine` |
| Upload status cannot confer issuer authority | D5 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0405-FRESH004-AC-002` | `JEST-CASE backend/src/common/graph-api-cohort-export-acceptance.spec.ts::BPB-API-COHORT-EXPORT acceptance BP-BLUEPRINT-0405-FRESH004-AC-002 an upload reaching usable gains no issuer authority and retrieval rechecks purpose recipient and artifact` |
| Upload status cannot confer issuer authority | D5 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0482-FRESH004-AC-002` | `JEST-CASE backend/src/common/graph-api-cohort-export-acceptance.spec.ts::BPB-API-COHORT-EXPORT acceptance BP-BLUEPRINT-0482-FRESH004-AC-002 an upload reaching usable gains no issuer authority and retrieval rechecks purpose recipient and artifact` |
| Exact permitted transcript for a confirmed recipient and purpose | D5 | `BP-EXPORT-RETRIEVE-001` | `BP-BLUEPRINT-0588-FRESH020-AC-001` | `JEST-CASE backend/src/common/graph-api-cohort-export-acceptance.spec.ts::BPB-API-COHORT-EXPORT acceptance BP-BLUEPRINT-0588-FRESH020-AC-001 the exact permitted transcript is returned and every substitution denies before bytes` |

**Existing cases reused (verified present in the live repository when this spec was written):**

- none; every D3/D4 anchor names a new case to be added to a declared spec file

All other anchors are new cases to be written; the existing neighbours that cover part of the behavior are cited in the Blueprint Reconciliation section.

**Twin acceptance criteria.** PRODUCT_SPEC owns several criteria twice with identical text but a different owning requirement (`-R01` under `BP-EXPORT-GENERATE-001`, `-R02` under `BP-EXPORT-RETRIEVE-001`; `0405-FRESH004` and `0482-FRESH004`). Each criterion keeps its own anchor whose case name cites its own AC id: the `-R02` and retrieve-side cases assert the retrieval clause, the generate-side cases assert the generation clause, and the `0482-FRESH004` cases repeat the `0405-FRESH004` assertions under their own id. No row cites a case named for another criterion.

**Scoped-count surface.** The `BP-BLUEPRINT-0395-AC-001` D3 anchor sits on the export list surface (`export-students.controller.spec.ts`, where tenant and school predicates are applied in the query before paging and count); the D4 anchor sits on the search controller (same scope as the owning list for the index-backed convenience search, which is disabled in V1). The in-query count proof for list-A report views is the D5 case together with `BP-REPORT-VIEW-001`.

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement feature 52 from @features/feature-52-api-cohort-export.md on branch `feature/52-api-cohort-export`.

Work layer by layer in graph order: D2 policy-input boundary (nonactivating), D3 server primitives, D4 joined journey, D5 acceptance. Do not start a phase before its predecessor evidence exists.
Map every Gherkin scenario to its anchors in the Test Coverage Map and in features/anchors/BPB-API-COHORT-EXPORT.json; every anchor must exist and pass in its canonical check. Reuse the existing cases listed there.
Respect CLAUDE.md: tenant plus school/resource predicates inside the query, DTO validation, OpenAPI regeneration, MUI on web, Flutter native, no direct Supabase calls from clients, no new feature activation without a signed release profile.

Do not implement behavior not in this spec. Anything marked OPEN stays denied or disabled until its decision id is answered.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-API-COHORT-EXPORT.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-API-COHORT-EXPORT`: `backend/src/export/api-cohort-export.controller.ts`, `backend/src/export/api-cohort-export.helper.ts`, `backend/src/export/dto/api-cohort-export.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] every FR (FR-001 to FR-018) is satisfied and every Success Criterion (SC-001 to SC-008) is met, with retained evidence
- [ ] mutation proof (revert, watch fail, restore, watch pass) is retained for each control named in the Success Criteria
- [ ] every OPEN item has a recorded decision id or stays denied/disabled; nothing here is claimed ENABLED or released
- [ ] route scan proves the legacy synchronous `/export/*` routes unreachable in the V1 build and not wrapped by the new lifecycle

---

## Out of Scope

- Enabling any export, report-card generation or download in release 1 — OWNER-EXPORT-001 Option A (and J-C09); `BP-EXPORT-GENERATE-001`, `BP-EXPORT-RETRIEVE-001`, `BP-FIN-EXPORT-001`, `BP-REPORT-CARD-ISSUE-001` and `-REISSUE-001` stay disabled.
- Report-card, transcript, payslip, bank-file and attendance-register content, templates and legal wording — their domain features; this feature supplies the shared lifecycle and retrieval rules.
- Private upload, scan and attachment lifecycle and the content-addressed store details — [Feature 54](feature-54-api-file-issuance.md).
- Idempotency and replay classes — [Feature 56](feature-56-api-replay.md); abuse budgets and provider callbacks — [Feature 55](feature-55-api-provider-observability.md); credential intake — [Feature 51](feature-51-api-authority.md); DTO strictness — [Feature 53](feature-53-api-dto-errors.md).
- Rights-access export, audit export and exit data return (`BP-RIGHTS-ACCESS-001`, `BP-AUDIT-EXPORT-001`, F12 increment) — privacy and audit features.
- Offline retained reports on native or PWA (V1 is online-only); client-side export of loaded rows (no completeness claim may ever attach to it).
- Search provider operation and index management (Meilisearch) as a product operation — disabled in V1; only its scoping rules are specified here.
- Portal and Flutter test files (PATH-GAP); any activation or release claim.
- Durable file jobs — [Feature 95](feature-95-workflow-files-offline-jobs.md); transcript and GPA content — [Feature 90](feature-90-transcript-gpa.md); finance collection and adjustments feeding finance exports — [Feature 19](feature-19-finance-collection.md) and [Feature 18](feature-18-finance-adjustments.md); payroll content — [Feature 29](feature-29-payroll.md).

---

## Release Status

| Row / control | Status |
|---------------|--------|
| `BP-EXPORT-GENERATE-001`, `BP-EXPORT-RETRIEVE-001`, `BP-FIN-EXPORT-001` | List B, disabled (OWNER-EXPORT-001 Option A, DECIDED 2026-10-07, not owner-signed). Waiting on a later profile and the report-card trigger rule. |
| `BP-EXPORT-001`, `BP-EXPORT-DOWNLOAD-001` (control prerequisites) | Referenced only if list B enables exports; not in V1. All twelve profile cells `PENDING`. |
| `BP-BLUEPRINT-0395-001` (scoped totals, control prerequisite) | Applies from day one to list-A report views via `BP-REPORT-VIEW-001` and `BP-PAGE-COMPLETENESS-001`; waits on LB-06 and owner approval. |
| `BP-REPORT-VIEW-001` | List A, proposed ENABLED: bounded report views with declared completeness (OWNER-UX-001). |
| Legacy synchronous export routes | Must be unreachable in the V1 build; removal is a release blocker for any profile that enables exports. |
| Native / offline retained reports | Post-launch; not part of the portal-only first-school release. |

**Activation blockers from the register (generated).** 5 of the 5 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only when all three parts below hold on the exact artifact; this document alone produces none of them.

### 1. Specification integrity

Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:

- Requirement text is `BP-BLUEPRINT-0395-001` plus the PRODUCT_SPEC definitions of `BP-EXPORT-001`, `BP-EXPORT-DOWNLOAD-001`, `BP-EXPORT-GENERATE-001`, `BP-EXPORT-RETRIEVE-001` and 21 distinct acceptance criteria; BLUEPRINT.md 14.6 spans `BP-SPAN-0622` and `BP-SPAN-0623` are quoted.
- It agrees with OWNER-EXPORT-001 (Option A, J-C09), OWNER-FILE-001 and FIRST_SCHOOL_PORTAL_V1 (exports disabled; report views enabled with declared completeness) and states the legacy-route conflict explicitly.
- The starting point was checked against code: synchronous export controllers, `spreadsheet-injection.util`, the scoped-tenant behaviors in their specs, and the Meilisearch-backed search service with its allow-list and clamp tests.

Evidence that would prove it wrong (falsifiers):

- Any list or total that includes an inaccessible row, or a page figure labelled as a cohort total, falsifies FR-001 and FR-002.
- An export that reaches READY while partial, cancelled or built from changing data falsifies FR-004 to FR-007.
- A retrieval that releases bytes after revocation at the next boundary, for a substituted recipient, or without a prior disclosure receipt falsifies FR-011 to FR-016.
- A UI or runbook sentence claiming recall of delivered bytes falsifies FR-012 and FR-013.
- A reachable legacy synchronous export route in the V1 build falsifies the Assumption and SC-007.

### 2. Implementation conformance

Chain per requirement (requirement, acceptance criterion, decision, implementation boundary, independent evidence, production signal, recovery control). Signal, recovery and verification wording is taken from the graph plan for `PRODUCT-D1-BPB-API-COHORT-EXPORT`:

- **Production signal (plan):** snapshot_build_age, invalid_cursor, export_completeness_mismatch and expired_download counters
- **Recovery control (plan):** Cancel incomplete exports, retain the source snapshot identity and require explicit restart; revoke future retrieval without claiming to recall downloaded bytes.
- **Verification recipe (plan):** Private ingest consumes reservation/quarantine/immutable promotion/scan/attach proof. Generated issuance consumes frozen authoritative sources, issuer verification and exact current-recipient retrieval; neither pipeline proves the other. Traverse more than two tied-sort pages while rows and grants change; assert live-list guarantees, exact frozen export cohort/count, safe expired-snapshot restart and no cross-scope cursor reuse.

| Requirement | Acceptance criteria | Decision | Implementation boundary | Independent evidence |
|-------------|---------------------|----------|-------------------------|----------------------|
| `BP-BLUEPRINT-0395-001` | `BP-BLUEPRINT-0395-AC-001` | `DECISION::BP-BLUEPRINT-0395-001` | `backend/src/export/**` and `backend/src/search/**` (scoping, lifecycle, retrieval); shared artifact store in [Feature 54](feature-54-api-file-issuance.md) | `backend/src/common/graph-api-cohort-export-acceptance.spec.ts`; D2 `backend/src/common/graph-api-cohort-export-policy-helper.spec.ts`; D3/D4 cases above |
| `BP-EXPORT-001` | `BP-EXPORT-GENERATE-AC-001`, `BP-EXPORT-RETRIEVE-AC-001` | `DECISION::BP-EXPORT-001` | `backend/src/export/**` and `backend/src/search/**` (scoping, lifecycle, retrieval); shared artifact store in [Feature 54](feature-54-api-file-issuance.md) | `backend/src/common/graph-api-cohort-export-acceptance.spec.ts`; D2 `backend/src/common/graph-api-cohort-export-policy-helper.spec.ts`; D3/D4 cases above |
| `BP-EXPORT-DOWNLOAD-001` | `BP-EXPORT-RETRIEVE-AC-001`, `BP-BLUEPRINT-0435-AC-001` | `DECISION::BP-EXPORT-DOWNLOAD-001` | `backend/src/export/**` and `backend/src/search/**` (scoping, lifecycle, retrieval); shared artifact store in [Feature 54](feature-54-api-file-issuance.md) | `backend/src/common/graph-api-cohort-export-acceptance.spec.ts`; D2 `backend/src/common/graph-api-cohort-export-policy-helper.spec.ts`; D3/D4 cases above |
| `BP-EXPORT-GENERATE-001` | `BP-EXPORT-GENERATE-AC-001`, `BP-BLUEPRINT-0065-R01-AC-001`, `BP-BLUEPRINT-0238-R01-AC-001`, `BP-BLUEPRINT-0396-R01-AC-001`, `BP-BLUEPRINT-0482-R01-AC-001`, `BP-BLUEPRINT-0534-R02-AC-001`, `BP-BLUEPRINT-0405-FRESH004-AC-001`, `BP-BLUEPRINT-0482-FRESH004-AC-001`, `BP-BLUEPRINT-0588-FRESH020-AC-002`, `BP-BLUEPRINT-0588-FRESH020-AC-003` | `DECISION::BP-EXPORT-GENERATE-001` | `backend/src/export/**` and `backend/src/search/**` (scoping, lifecycle, retrieval); shared artifact store in [Feature 54](feature-54-api-file-issuance.md) | `backend/src/common/graph-api-cohort-export-acceptance.spec.ts`; D2 `backend/src/common/graph-api-cohort-export-policy-helper.spec.ts`; D3/D4 cases above |
| `BP-EXPORT-RETRIEVE-001` | `BP-EXPORT-RETRIEVE-AC-001`, `BP-BLUEPRINT-0238-R02-AC-001`, `BP-BLUEPRINT-0275-R03-AC-001`, `BP-BLUEPRINT-0324-R01-AC-001`, `BP-BLUEPRINT-0396-R02-AC-001`, `BP-BLUEPRINT-0482-R02-AC-001`, `BP-BLUEPRINT-0405-FRESH004-AC-002`, `BP-BLUEPRINT-0482-FRESH004-AC-002`, `BP-BLUEPRINT-0588-FRESH020-AC-001` | `DECISION::BP-EXPORT-RETRIEVE-001` | `backend/src/export/**` and `backend/src/search/**` (scoping, lifecycle, retrieval); shared artifact store in [Feature 54](feature-54-api-file-issuance.md) | `backend/src/common/graph-api-cohort-export-acceptance.spec.ts`; D2 `backend/src/common/graph-api-cohort-export-policy-helper.spec.ts`; D3/D4 cases above |

**Detect, contain, reverse.**

- **Detect.** `export_generation_age_seconds`, `document_issuance_age_seconds`, `export_retrieval_denied_total`, `disclosure_receipt_failure_total`, legacy-route scan in CI, list-scoping tests in CI.
- **Contain.** Release admission denies export operations; revoke future access on affected jobs; tenant restriction without deleting records; no manual READY.
- **Reverse.** Revert routes (jobs, artifacts and receipts remain and expire); legacy routes stay closed; delivered bytes cannot be recalled and the incident process says so.

### 3. Completion path

| State | What makes it true for this feature |
|-------|-------------------------------------|
| IMPLEMENTED | Every D2 to D5 anchor in `features/anchors/BPB-API-COHORT-EXPORT.json` is written and the code has landed through short-lived `feature/52-*` branches into `dev` by pull request; D2 first, then D3, D4 and D5, each from current `dev`. |
| VERIFIED | Every anchor passes in its canonical check on the exact tree: backend battery run then check (Docker daemon verified first), coverage gate 99/99/99/81, `tsc --noEmit`, lint, OpenAPI freshness, the semgrep ratchet, and the retained revert-fail-restore-pass mutation log for each guard named in the Success Criteria. |
| CODE-CONVERGED | The frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H are valid (MASTERPIECE_WORKFLOW); the sweep counter proves this state only. |
| RELEASE-READY | Not applicable to the exports of release 1 (disabled). For list-A report views: scoped-totals tests green on the exact artifact. For a later profile: exact artifact, migrations, row and byte limits, retention (LB-08), recipient rules and the report-card trigger evidence ready; staging rehearsal of request, generate, retrieve, revoke. |
| PRODUCTION-COMPLETE | Report views: reached with the first production release when scoped totals are labelled and no leak is observed through the observation window. Exports: not claimable in release 1; for a later profile reached when generation and retrieval run in production with zero mixed-source artifacts, zero receipt failures, bounded generation age and owned follow-ups. |

**Owned follow-ups and FIXED-NOT-LIVE.** Nothing here may be called FIXED-NOT-LIVE without a named owner action:

- Report-card trigger decision and export profile (OWNER-EXPORT-001): owner Milton Adina with counsel approval of recipients and retention (LB-08).
- Removal of legacy synchronous export routes and client-side exports: module features; FIXED-NOT-LIVE until closed.
- Single vs separate lifecycle table decision: product and technical owners.
- Row and byte limits and retention per purpose: LB-33 and LB-08.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
