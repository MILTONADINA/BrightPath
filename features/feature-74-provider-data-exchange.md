# Feature: Provider Data Exchange and Diagnostics Disclosure

**Feature ID:** 74
**BrightPath feature:** BPB-PROVIDER-DATA-EXCHANGE
**Branch pattern:** `feature/74-provider-data-exchange`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Every transfer of school data to a regulator, accountant, institution, recipient or diagnostics provider is a versioned, authorized, minimized, audited external disclosure with verified identity mapping, and "manual" or "default" never bypasses that
**Graph tasks:** PRODUCT-D1-BPB-PROVIDER-DATA-EXCHANGE (spec) · PRODUCT-D2..D5-BPB-PROVIDER-DATA-EXCHANGE (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-08](feature-08-cohort-profiles.md) `PRODUCT-D3-BPA-COHORT-PROFILES` (before this feature's D4/D5); [feature-42](feature-42-web-native-credentials.md) `PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS` (before this feature's D4/D5); [feature-83](feature-83-security-privacy-telemetry.md) `PRODUCT-D3-BPB-SECURITY-PRIVACY-TELEMETRY` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): graph prerequisites BLUEPRINT-SEMANTICS and GRAPH-SETUP; PRODUCT-D3-BPA-COHORT-PROFILES, PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS and PRODUCT-D3-BPB-SECURITY-PRIVACY-TELEMETRY (before D4/D5); [73 Provider custody](feature-73-provider-custody.md) for provider decisions and credential custody; [78 Security audit](feature-78-security-audit.md) for audit facts of each disclosure
**Related:** BP-BLUEPRINT-0457-001, BP-BLUEPRINT-0458-001, BP-CRASH-DIAGNOSTICS-001 (candidate BP-CAND-0456); candidate families BP-INT-REG-001, BP-EXPORT-001, BP-TRANSFER-EXTERNAL-OUT-001; SECURITY_SPEC sections 1.4 and 2.4; OWNER-EXPORT-001, OWNER-TELEMETRY-001 (LB-26), LB-08; INV-SEC-005, INV-TRUTH-005, INV-TRUTH-016, INV-TRUTH-018, INV-CONTRACT-016 to 018, INV-AUTHZ-028

---

## User Stories

### US-74.1: Versioned regulator and accounting exchange
**As a** school administrator preparing a submission to an exam body, ministry or accounting system
**I want** BrightPath to submit only against the current authoritative schema and effective identifier mapping
**So that** an expired schema or wrong mapping is refused with a typed correction instead of a false "submitted"

**Priority:** P1
**Independent test:** Submit using an expired regulator schema version and a wrongly mapped effective identifier; the exchange refuses and returns a typed correction, never a success receipt
**Acceptance scenarios:** see US-74.1 under Acceptance Criteria

### US-74.2: Manual transfer is still a disclosure
**As a** data protection officer
**I want** a manual CSV export, email attachment or upload to pass authorization, destination confirmation, encryption, audit and recovery like any integration
**So that** "manual" cannot bypass disclosure controls, and no external ledger or authoritative exam/identity result is posted by matching names

**Priority:** P1
**Independent test:** Export a CSV to an unverified recipient and import an exam result by name match; both are rejected
**Acceptance scenarios:** see US-74.2 under Acceptance Criteria

### US-74.3: Crash diagnostics are separately enabled and minimized
**As a** privacy owner
**I want** third-party crash/error diagnostics enabled only by an approved profile, with a pre-inspected payload, symbol and breadcrumb path
**So that** credentials, learner content, child data, screenshots and device identifiers never reach a provider by library default

**Priority:** P1
**Independent test:** Seed credentials, message content, child data, a screenshot and breadcrumbs into an error; the emitted event has them absent or masked at the source, and the kill switch stops transmission in the production artifact
**Acceptance scenarios:** see US-74.3 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0457-001): Each government education/exam/tax, accounting/GL, LMS/LTI/SCORM or identity-registry connection MUST remain a `BP-INT-REG-001` (or named-domain) candidate until it has the authoritative schema/version/effective date, legal owner, identifier/provenance mapping, correction/rejection semantics, minimum disclosure, signing/encryption, sandbox/certification, mixed-version migration and reconciliation evidence.
- **FR-002** (BP-BLUEPRINT-0457-001): An exchange using an expired or unsupported schema version, or an identifier mapping whose effective period does not cover the record, MUST be refused before transmission with a typed correction (schema version, field, reason) and MUST NOT report successful submission.
- **FR-003** (BP-BLUEPRINT-0457-001): A regulator rejection or correction MUST be stored as a typed receipt linked to the original submission; a later correction is a new submission, not an overwrite.
- **FR-004** (BP-BLUEPRINT-0458-001): CSV, email and manual upload MUST be treated as external disclosures: purpose-bound authorization, destination confirmation against a verified recipient, encryption in transit and at rest where the format allows, audit, and a recovery path, using the `BP-EXPORT-001` lifecycle (stable snapshot, limits, expiry, irreversibility warning).
- **FR-005** (BP-BLUEPRINT-0458-001): BrightPath MUST NOT auto-post an external ledger entry, and MUST NOT import an authoritative exam or identity result, solely by matching names or text references; import requires an authoritative, verified identifier mapping.
- **FR-006** (BP-BLUEPRINT-0458-001): A generated export MUST derive its content from the requesting principal's authority and its stated purpose (explicit column allowlist, tenant plus school predicates, paging to completeness) and MUST declare when it is partial (INV-TRUTH-004, INV-TRUTH-016); formula-leading cells MUST be neutralized for spreadsheet consumers.
- **FR-007** (BP-CRASH-DIAGNOSTICS-001): Third-party crash/error diagnostics MUST be enabled separately from operational server telemetry and product analytics.
- **FR-008** (BP-CRASH-DIAGNOSTICS-001): Before use, the exact payload, symbol/source-map path, breadcrumbs, screenshots/attachments, device and account identifiers, environment separation, provider staff access, residency/retention/deletion and kill switch MUST be inspected and approved; a library default or a symbol-upload command is not authority to transmit.
- **FR-009** (BP-CRASH-DIAGNOSTICS-001): Credentials, message/grade/health/safeguarding content, payment data, unrestricted request bodies, device fingerprints, root/jailbreak state and symbol/source maps MUST be denied by default and masked at the source before provider code runs; missing telemetry MUST NOT change a business outcome into success.
- **FR-010** (BP-CRASH-DIAGNOSTICS-001): With diagnostics disabled by the release profile, the artifact MUST send no diagnostic event, and a kill switch MUST stop transmission without a redeploy.

### Catalogue lifecycles (J193, J194, J195)

PROVISIONAL (dev): who reviews, how a row is ended. The routes cite the pending ids `BP-EXCHANGE-CATALOGUE-001` (platform) and `BP-EXCHANGE-MAPPING-001` (school); neither is on a release list, so a release-restricted runtime refuses them. Every source version and decision is append-only; a source is reviewed by a second person and published by its author; `intent` replay is by `(family, source_ref, source_version)`.

- **FR-011** (BP-EXCHANGE-CATALOGUE-001, J193): An `exchange_connections` row MUST be created only by publishing a source that a second live `platform_operator` grant holder reviewed; a role label grants nothing. It stays a candidate until every FR-001 evidence reference is in it. Revoking its source MUST clear the stored evidence in the same transaction, so it is a candidate again.
  - **AC-011-1**: a grant holder stages, a second grant holder reviews, the author publishes, and the row holds the evidence.
  - **AC-011-2**: a principal without the grant (role label or not), a tenant-bound principal and the author reviewing their own source are refused, and nothing is written. Every platform catalogue write (FR-011, FR-012) also needs a fresh step-up of the acting session, and refuses a support session.
  - **AC-011-3**: after revocation the row holds no evidence.
- **FR-012** (BP-EXCHANGE-CATALOGUE-001, J194): An `exchange_schema_versions` row is published as `draft`; only the reviewer of record of a source that is still reviewed MAY activate it, and revoking the source MUST set it `withdrawn` in the same transaction. A withdrawn version is never reactivated.
  - **AC-012-1**: publish gives `draft`; activation by the reviewer gives `active`.
  - **AC-012-2**: activation by the author or after revocation is refused; revocation gives `withdrawn`.
- **FR-013** (BP-EXCHANGE-MAPPING-001, J195): An `identifier_mappings` row MUST be created only by a school's two named approvers for `exchange.external_identifiers` (stored grants), one authoring and one reviewing, inside the session tenant and the path school. Revoking a published source MUST carry the mapping's last effective day and set it in the same transaction; a mapping is shortened, never extended.
  - **AC-013-1**: stage, review and publish writes a row with the session tenant and path school.
  - **AC-013-2**: a person who is not a named approver of that school is refused.
  - **AC-013-3**: revocation without a last day is refused; with one the row ends that day.
- **FR-014**: A reviewer MUST be able to read the exact staged source, its latest decision and its publication; another school's source answers as absent.
  - **AC-014-1**: the read returns body, decision and publication id; a sibling school gets 404.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0457-001`, `BP-BLUEPRINT-0458-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-CRASH-DIAGNOSTICS-001` | CONTROL_PREREQUISITE / PILOT_TEMPLATE_UNAPPROVED | 007, 010..013 | 001..006, 008..009 |

---

## Assumptions

- `FIRST_SCHOOL_PORTAL_V1` enables no regulator, accounting or LMS exchange and no export (OWNER-EXPORT-001 option A recommended); `BP-CRASH-EVENT-001` is a list B candidate (recommended: backend error diagnostics with scrubbing, browser diagnostics off, LB-26 option A).
- The D2 deliverable is a pure fail-closed policy helper (`backend/src/common/graph-provider-data-exchange-policy-helper.ts`) holding the schema-currency check, recipient/destination verification rule, identity-mapping rule and diagnostics-admission rule. D3 applies it in the export, analytics and integrations modules; D4 aligns API and portal analytics/integration pages; D5 adds the end-to-end acceptance spec.
- The backend Sentry scrubber (`backend/src/common/monitoring/`) and the portal telemetry initializers belong to the privacy/telemetry feature (`PRODUCT-D3-BPB-SECURITY-PRIVACY-TELEMETRY`); this feature owns the admission policy and proves it at the analytics and export boundary.
- The declared write paths contain no exam-result import endpoint and `GET /analytics/kcse/:year` is read-only aggregation. The name-match half of `BP-BLUEPRINT-0458-AC-001` is therefore proved at the D2 helper (identity-mapping rule) and the D5 acceptance spec, and any future authoritative import path MUST call that rule; the export half is proved at the D3 service and D4 controller anchors.
- Named exchange partners (national exam bodies, ministry registries, accounting packages) are candidates; none is supported until its evidence exists.
- Observed on the live tree on 2026-10-09 and not guaranteed stable: `GET /export/students/:format`, `GET /export/grades/:format`, `GET /export/students/json`, `GET /export/staff/json` (ADMIN/PRINCIPAL, throttled, bulk-operations entitlement) stream files directly with no recipient, purpose or audit record; `GET /analytics/kcse/:year` aggregates stored national exam results, and its portal page `apps/portal/src/pages/secondary/KCSEAnalytics.tsx` no longer falls back to an invented cohort (removed in a 2026-08 fix) and renders the empty state when a year has no rows; the page is outside the declared D4 write paths, and the INV-TRUTH-005 rule is kept as a regression guard, not a pending change.

## Edge Cases

- Schema version valid yesterday, expired at submission time: refuse; mixed-version batch: partition by version, never coerce.
- Identifier mapping valid for the term but the learner transferred mid-term: use the mapping effective on the record's date, otherwise refuse that record and report the remainder as partial.
- Two learners with the same name and different identifiers: name match never selects; refuse with a typed ambiguity.
- Export requested to a personal webmail address or a recipient whose verification expired: refuse until verified; record the denial.
- Recipient verified for purpose A requests purpose B: refuse; each purpose is its own operation.
- Export row count exceeds the cap: stop with explicit partial-result metadata, never silently truncate a register that looks official.
- Spreadsheet formula, embedded newline or CR in a cell: neutralize and quote.
- Diagnostics provider unreachable or the DSN misconfigured: no business effect changes; no retry storm; kill switch honored.
- A crash occurs while a form with a password or message body is open: breadcrumbs and request bodies are dropped at the source.
- Regulator accepts then later rejects: the receipt chain shows both; the earlier "accepted" is never edited.

## Success Criteria

- **SC-001**: Every Gherkin scenario has at least one executable anchor and every D1 to D5 ac_map entry is covered.
- **SC-002**: 100 percent of exchange attempts with an expired schema or out-of-period identifier mapping in the negative matrix are refused before transmission with a typed correction and no success receipt.
- **SC-003**: Zero exports leave BrightPath without a verified recipient, purpose, snapshot id and audit fact; zero authoritative results are imported by name matching.
- **SC-004**: A seeded-canary test finds zero occurrences of the canary credentials, message text, child-data fields, screenshot bytes and breadcrumb strings in any emitted diagnostic event, and zero events when diagnostics are profile-disabled or killed.
- **SC-005**: Export files for registers of 1,500 learners are complete or explicitly marked partial; no silent truncation.

---

## Data Ownership & Isolation

| Rule | Requirement |
|------|-------------|
| **Tenant and school scope** | Every export, submission, receipt, recipient and mapping row carries `tenant_id` and the ADR-006 leaf school; every query predicates both (service_role bypasses RLS). |
| **Disclosure authority** | Generating an export or submission needs an explicit catalogue capability plus a purpose; `ADMIN` or `PRINCIPAL` role rank alone does not suffice (INV-AUTHZ-001). The approver of a recipient is not the requester where the school policy requires separation of duties. |
| **Recipient registry** | A recipient and destination is a tenant-scoped, verified record with owner, channel, verification evidence and expiry; unverified or expired recipients cannot receive data. |
| **Identity mapping** | Identifier mappings are effective-dated and provenance-bearing; a name or free-text reference is never a key. |
| **Regulator catalogue** | Schema/version/effective-date catalogue rows are a control-plane class with server-derived scope, independently reviewed; tenants cannot edit them. |
| **Diagnostics** | Diagnostic events carry no tenant content; at most a pseudonymous correlation id and release id. Provider access is by named platform operators only. |
| **Cross-tenant access** | Another tenant's export or receipt answers 404, never 403. |

---

## Key Entities

- **ExchangeSchemaVersion**: authoritative schema, version, effective dates, legal owner and certification status for one regulator or institution connection.
- **IdentifierMapping**: effective-dated mapping from a BrightPath identifier to an external authoritative identifier, with provenance.
- **ExchangeSubmission** and **ExchangeReceipt**: one submission attempt and the typed accepted/rejected/correction receipts that follow.
- **ExternalRecipient**: verified destination (person or system), channel, purposes, verification evidence and expiry.
- **ExportSnapshot**: stable, bounded, purpose-bound export source with expiry, completeness flag and irreversibility acknowledgment.
- **DiagnosticsProfile**: per-environment decision naming provider, fields, sampling, redaction, residency, retention, staff access and kill switch.
- **DataExchangePolicyDecision** (D2 helper output): allow, deny-with-typed-correction or pending.

---

## API Requirements

| Method | Endpoint | Auth | Purpose |
|--------|----------|------|---------|
| `POST` | `/exchange/recipients` (proposed) | Capability `exchange.recipient.manage` | Register a recipient and start verification |
| `POST` | `/exchange/submissions` (proposed) | Capability per connection | Submit a bounded dataset against a schema version; idempotent by `intent_id` |
| `GET` | `/exchange/submissions/:id` (proposed) | Yes | Receipt chain, typed corrections |
| `GET` | `/export/students/:format`, `/export/grades/:format` | Capability `export.generate` plus purpose and verified recipient | Existing endpoints, brought under the `BP-EXPORT-001` lifecycle; disabled in V1 |
| `GET` | `/export/students/json`, `/export/staff/json` | Same | Same |
| `GET` | `/analytics/kcse/:year` | Yes | Aggregates only; never a demo dataset; explicit empty state |
| `POST` | `/analytics/diagnostics/admission` (proposed, operator only) | Platform operator | Evaluate a diagnostics profile against the admission checklist |

Every endpoint has a class-validator DTO and Swagger decorators; `backend/openapi.json` and the generated clients are regenerated. Lists page at 100 or fewer. Mutations use the durable idempotency contract: a repeated `intent_id` returns the original submission or export snapshot, never a second disclosure. Rate limits: export and submission endpoints keep the existing explicit `@Throttle({ medium: { limit: 10, ttl: 60_000 } })` (10 per minute) or tighter; recipient registration and verification take the same limit plus at most 20 verification attempts per tenant per day, so the verification channel cannot be used to spam addresses; the diagnostics admission route is limited to 10 per minute per operator. Counters live in the shared `PostgresThrottlerStorage` and fail closed (SECURITY_SPEC 1.2). Error codes: `SCHEMA_VERSION_EXPIRED` (422), `IDENTIFIER_MAPPING_NOT_EFFECTIVE` (422), `RECIPIENT_NOT_VERIFIED` (403), `PURPOSE_NOT_AUTHORIZED` (403), `EXPORT_PARTIAL` (HTTP 200 with `completeness: PARTIAL`, `row_count` and `reason` in the response metadata; never HTTP 206, which is reserved for byte ranges), `AMBIGUOUS_IDENTITY` (409). Authorization predicate: tenant, school, principal, catalogue operation, purpose and recipient, evaluated server-side.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7); no native screen in V1.

### [View: Exports and submissions]
- Wizard: choose purpose, choose a verified recipient, review minimized columns, confirm the irreversibility warning ("bytes already delivered cannot be recalled"), generate. Shows snapshot time and completeness.
- States: **loading** skeleton; **empty** "No exports yet"; **error** alert with the typed correction in plain language (for example "The ministry schema version 2025-A expired on ..."); **denied** page naming the missing capability without exposing other data; **offline** banner, generate disabled (online-only).
- Row-level receipts show accepted/rejected/correction needed; corrections open a pre-filled new submission.
- Accessibility: WCAG 2.2 AA, keyboard-complete wizard, error summary linked to fields, no colour-only status.

### [View: Analytics dashboards, including KCSE]
Show real aggregates or an explicit empty state with the reason; never a demo dataset presented as the school's data.

### [View: Diagnostics settings (operator)]
Shows provider, fields, sampling, region, retention, kill switch state and last admission result; no school-facing control.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migrations only, RLS on, `tenant_id` on tenant-scoped tables, reversible.

| Table | Key columns | Rules |
|-------|-------------|-------|
| `exchange_schema_versions` (control-plane) | `id`, `connection`, `version`, `effective_from`, `effective_to`, `status`, `legal_owner` | Closed catalogue class; no tenant write |
| `external_recipients` | `id`, `tenant_id`, `organization_id`, `channel`, `address_hash`, `verified_at`, `verified_by`, `expires_at`, `purposes` | Unique per tenant and address; cannot be used when expired |
| `identifier_mappings` | `id`, `tenant_id`, `organization_id`, `internal_id`, `external_id`, `connection`, `effective_from`, `effective_to` (`@db.Date`, school-local), `provenance` | Non-overlapping periods per (tenant, connection, internal id) enforced by an exclusion constraint; unique (tenant, connection, external_id, period) so one external identifier cannot map to two learners |
| `exchange_submissions`, `exchange_receipts` | `id`, `tenant_id`, `organization_id`, `schema_version_id`, `intent_id`, `status`, `payload_digest` | Unique `(tenant_id, intent_id)`; receipts append-only |
| `export_snapshots` | `id`, `tenant_id`, `organization_id`, `intent_id`, `purpose`, `recipient_id`, `row_count`, `is_partial`, `expires_at`, `acknowledged_at` | Immutable after creation; unique (`tenant_id`, `intent_id`); `recipient_id` FK to a same-tenant `external_recipients` row |
| `diagnostics_profiles` (control-plane) | `id`, `environment`, `provider`, `field_allowlist`, `sampling`, `region`, `retention_days`, `kill_switch`, `approved_by` | Defaults to disabled |

---

## Security, Privacy & Offline

- **Threats**: exfiltration through "manual" channels, misdirected recipients, stale-schema submissions producing false regulatory compliance, identity collisions from name matching, CSV/formula injection, over-collection into diagnostics, provider-staff access to learner data, symbol/source-map leakage.
- **PII classes**: learner identifiers and names, grades, staff records; children's data is high sensitivity; diagnostics must carry none.
- **Audit events**: `exchange.recipient.verified`, `exchange.submission.sent`, `exchange.submission.refused`, `exchange.receipt.recorded`, `export.generated`, `export.refused`, `diagnostics.profile.approved`, `diagnostics.killswitch.engaged`; each with actor, tenant, school, purpose, recipient id, snapshot id, outcome and correlation id; payloads are never logged.
- **Authorization denials** are logged without protected identifiers or payloads.
- **Offline**: online-only. Exports, submissions, recipient verification and diagnostics admission are never queued offline or replayed; no arbitrary HTTP mutation is stored; the portal service worker never caches an export file or signed URL.

---

## Non-Functional Requirements

Budgets are proposed starting values; measured thresholds belong in the release profile (LB-24, LB-33) on a low-end Android over 3G and the school connection.

- **Latency (server, p95)**: recipient and schema validation 300 ms; submission acceptance (excluding the regulator round trip) 800 ms; export snapshot creation for 1,500 learners streamed in pages of at most 100 with first byte within 2 s and completion within 30 s; the regulator call has an explicit timeout and is treated as indeterminate on timeout.
- **Data budget**: wizard screens load under 60 KB of JSON; downloads are streamed and bounded; no screen polls faster than 30 s.
- **Scale**: one tenant, one school in V1, up to 1,500 enrolments and 150 staff; at most 5 concurrent exports per tenant; submissions are processed from the durable queue with lease-based workers.
- **Availability and RPO/RTO**: exchange state is durable in PostgreSQL; an in-flight submission with a lost response is reconciled by `intent_id` and the regulator's status endpoint where one exists; RTO is the redeploy time. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- **Localisation**: English only in V1; schema field labels and corrections use catalogue keys so scripts and languages can be added; dates are rendered in the school's timezone and effective dates are compared as calendar days in that timezone (INV-TIME-001); currency amounts keep their ISO currency and exact minor units.
- **Accessibility**: WCAG 2.2 AA.
- **Retention**: snapshots expire (value from OWNER-EXPORT-001/LB-08); receipts and audit facts follow the legal matrix; diagnostics retention is set per profile and deletion is requestable.

## Observability & Operations

- **Logs/metrics/traces**: redacted structured logs with correlation id, tenant, school, purpose, schema version and outcome; metrics `exchange_submission_total` by status, `exchange_refused_total` by reason, `export_generated_total`, `export_partial_total`, `recipient_verification_expired_total`, `diagnostics_events_dropped_total`, `diagnostics_killswitch_state`.
- **Alerts and SLO**: alert on any submission sent with an unverified recipient (must be zero), on schema versions expiring within 14 days, on diagnostics events sent while the profile is disabled (must be zero), on export p95 above budget.
- **Audit events**: as listed.
- **Runbook entries** (owner: operations): revoke a recipient; recall policy for a wrongly sent export (irreversibility, notification path, LB-08 incident process); rotate a regulator signing key; engage the diagnostics kill switch; handle regulator downtime.
- **Support tooling**: operator view of the receipt chain and recipient verification state, with no payload display.

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation | Recovery |
|---------|-----------|------------------------|------------------------------|----------|
| Regulator unreachable | Timeout or 5xx | "Submission pending; we will retry" | Lease-based retry with the same `intent_id`; timeout is indeterminate | Poll status endpoint; operator reconcile |
| Lost response after send | No receipt but regulator has record | Pending | Reconcile by `intent_id` and external reference | Attach receipt |
| Duplicate request | Unique `(tenant_id, intent_id)` | Original result returned | One submission | None |
| Schema expires mid-batch | Per-record version check | Partial result with typed corrections | Failed records retained for resubmission | Resubmit against the current version |
| Revoked recipient or access mid-flow | Re-check at send | Refusal | No bytes sent | Re-verify recipient |
| Concurrent edit of mapping | Conditional update on version | "Changed elsewhere" | Mapping versioned | Reload |
| Partial export write | Stream error | Download fails, snapshot marked failed | Snapshot immutable; new snapshot on retry | Retry |
| Regulator rejects later | Receipt chain | Needs correction state | New submission links to the original | Correct and resubmit |
| Diagnostics provider outage | Send failure | None for users | Events dropped, never queued with payloads | None |
| Sensitive field found in an event | Canary test or review | Profile suspended | Kill switch; provider deletion request | Fix redaction, re-approve |

## Rollout, Migration & Feature Flags

- **Release-profile gating**: all exchange, export and diagnostics rows are disabled in `FIRST_SCHOOL_PORTAL_V1` except that backend error diagnostics with scrubbing may be enabled if the owner accepts LB-26 option A (`BP-CRASH-EVENT-001`, list B).
- **Migration order**: (1) additive tables; (2) ship the policy helper and refusal paths in observe-only mode logging would-be denials; (3) switch existing export endpoints to enforce recipient and purpose behind a flag; (4) keep the KCSE analytics regression test that forbids any demo-data fallback (the fallback itself is already removed); (5) enable schema catalogue rows one connection at a time after certification. Reversible until step 3.
- **Data import**: existing CSV exports and any prior regulator submissions are not backfilled as receipts; only new submissions create receipts.
- **Flags and kill switches**: per-connection flag, per-recipient revoke, global export kill switch, diagnostics kill switch (no redeploy).
- **Rollback**: disable the flags; tables are additive and remain; existing downloads stay governed by snapshot expiry.

## Dependencies, Risks & Open Questions

**Upstream**: cohort profiles (jurisdiction and institution type), native/web credential substrate, the telemetry/privacy feature (scrubber), [73](feature-73-provider-custody.md) (provider decisions and secret custody). **Downstream**: [78 Security audit](feature-78-security-audit.md) (audit export), report-card and transfer features that disclose data.

| Risk | Mitigation |
|------|------------|
| Operators treat "manual" exports as exempt | Existing endpoints are brought under the lifecycle and the profile disables them by default |
| Regulator schemas change without notice | Effective-date catalogue, expiry alerting, refuse-on-unknown |
| Diagnostics library defaults transmit data | Admission checklist, canary test, default-off, kill switch |
| Country-specific code (for example KCSE) leaks Kenya-specific assumptions into a multi-country platform | Gate by cohort profile; no default country |

| Open question | Owner | Proposed due |
|---------------|-------|--------------|
| May the first release generate any file that leaves BrightPath (OWNER-EXPORT-001)? | Product, privacy, security owners | Before the LB-06 review (owner to confirm) |
| Which signals, to whom, how long (LB-26 / OWNER-TELEMETRY-001)? | Product, privacy, security, operations owners | Before deployment configuration |
| Which regulator or accounting connections does the first school need, if any? | Product owner with the school | After LB-04 names the school |
| Retention and irreversible-disclosure wording (LB-08) | Counsel | Before any export is enabled |

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-RETENTION** (DECIDED-PENDING-EVIDENCE). Retention and legal-hold periods across 40+ specs (audit facts, operational logs, files, messages, tickets, membership history, reading history, visitor/round/incident evidence, archived tenants, events, receipts, job rows, error reports, signals, outbox payloads, consumed-invitation hashes). **Decided value:** Counsel sets every period in the LB-08 matrix; no retention period is defaulted in code (convention 14) and nothing is collected for real before the matrix exists. Provisional planning targets handed to counsel as the brief: platform audit facts and denial facts referencing restricted domains never shorter than the longest case retention the matrix sets (feature 10); visitor entries and round observations 12 months, incident evidence per matrix with legal hold (feature 33); non-financial provider receipts 13 months, financial receipts kept with the financial record they settle (feature 55); job rows 30 days completed and 90 days failed/blocked/cancelled with payloads nulled at completion (feature 95); backend error reports at most 30 days (LB-26, feature 83); event feed: no promised horizon, full resync beyond the watermark (feature 26); tertiary signal/evidence per feature 85 NFR; archived-tenant deletion after confirmed data return within counsel's period, with backup age-out shorter than the deletion promise or purge-on-request (LB-06-F12, LB-08-RIGHTS-INCIDENT). Every implementation reads the period from a versioned policy row and refuses to purge or to promise retention when the row is absent. Evidence that changes it: counsel's signed matrix (draft 2026-11-13, final 2026-11-27).
- **LB-08-MATRIX-QUESTIONS** (DECIDED-PENDING-EVIDENCE). Jurisdiction-specific legal questions raised across specs: lawful basis and minors' data (04, 06, 07, 21, 50), consent/assent for health data and statutory emergency notification (07), confidentiality exceptions and mandatory reporting (10, 60), cross-border processing (11), employment notice/consultation/appeal and lawful applicant fields (16, 17, 29, 32), communication and marketing-mail consent (09, 47, 62), guardian custody and recipient verification (38), mentee age and guardian rules, guest minors, media consent for minors (45, 46, 48), recording lawful basis (72), device-loss exposure wording (69), irreversible-disclosure wording (74), webhook payload data classes (76), IP/user-agent pseudonymisation (78), valuation/tax treatment (18, 19, 44), conduct jurisdiction rules (60). **Decided value:** Default binding until counsel's matrix answers each: the dependent operation stays disabled and absent; no field beyond the minimum list of LB-06-F01 is collected; BrightPath never reports to an authority automatically (07); no minor is discoverable, mentored, photographed into published media or admitted as an event guest; no consent is inferred from legacy flags (is_contactable, can_pickup); no marketing mail; no recording; no payload beyond the minimised event schema leaves BrightPath; IP and user-agent are pseudonymised at write; BrightPath computes no tax. Each answer enters as a versioned matrix row that the policy-version gate reads. Evidence that changes it: the corresponding matrix row.
- **LB-04-FACTS** (OWNER-ONLY). Which real school pilots first and in which country (11, 28 Q1, 29 Q1, 62 Q2, 74, 49 Q2, 24)? **Decided value:** Owner-only fact: name the school's country by 2026-10-16 and its legal identity by 2026-10-23. Everything else (timezone, currency, language, jurisdiction, regulator) derives from it or comes from the principal. Until then no production cohort, and LB-07, LB-08, LB-29 and the cohort fields cannot finish. Stays open, owner-only.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **OWNER-EXPORT-FILE-SUCCESSORS** (DECIDED). Successors to OWNER-EXPORT-001 and OWNER-FILE-001 (README), including 15 formats/scanner, 17 contract-proof classes, 23 digital resources, 33 Q7 incident attachments, 52 Q1/54 Q3 shared table, 54 Q1 immutability, 60 Q4 evidence types, 69 API-FILE-002, 73 scanner vendor, 74 Q1, 81 O-81-1. **Decided value:** No successor in release 1: no uploads, downloads, attachments, exports, report cards or tenant-facing /backup/* routes, all absent from the build. Evidence and provenance fields are typed references, not attachments (17 contract proof = typed reference class plus issuer and date; 33 incident evidence and 60 evidence = text plus typed references with custody events). A later profile may add files or exports only after (a) a named scanner/malware policy version or a written sig-v1-only risk acceptance, (b) D3-FILE ingestion finished, (c) the G-23 eTag check, (d) counsel-approved recipients and retention, and (e) its own LB-06 cells. Design for that later profile: one shared artifact store (bytes, digest, expiry, retrieval capability) with separate export and issued-document state machines referencing it (52/54); immutability by promotion to an address the issuing capability cannot write, otherwise the object stays quarantined (54 Q1); API-FILE-002 stays open for every profile until then (69). Report cards (Option B) are considered only under the OWNER-EXPORT-001 trigger.
- **O-74-3** (DECIDED). Regulator or accounting connections for the first school. **Decided value:** None in release 1.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.
- **O-74-2** (DECIDED). Which telemetry signals, to whom and for how long (LB-26 / OWNER-TELEMETRY-001)? **Decided value:** LB-26 Option A: Vercel runtime logs and metrics at platform retention with no drain or export, and scrubbed backend error reports only after the seeded-canary test passes; no portal telemetry; request logs keep only the LB-26-LOG-FIELDS identifiers; retention beyond platform default per counsel with a 30-day planning ceiling for error reports.

## Testing Strategy & Quality Gates

- **Unit (Jest)**: `graph-provider-data-exchange-policy-helper.spec.ts` covers schema-currency (effective-dated), identifier-mapping effective-period, recipient verification and purpose rules, identity-match refusal and the diagnostics admission checklist, table-driven with boundary dates (day before, day of, day after expiry, in the school timezone).
- **Integration (real PostgreSQL, Docker battery)**: unique `(tenant_id, intent_id)` submissions, append-only receipts, non-overlapping mapping periods, export paging to completeness across more than 1,000 rows (PostgREST row cap), and tenant/school predicates.
- **Contract**: OpenAPI regenerated; generated clients fresh; DTOs reject unknown fields; export endpoints keep their documented response shape plus the new typed errors.
- **End-to-end (Playwright)**: wizard happy path against a fixture regulator is not run in V1; the denial path (unverified recipient, expired schema) and the disabled-export state are exercised in the portal; KCSE page shows the empty state, never demo data.
- **Device**: not applicable (portal-only profile); no diagnostics SDK is added to the Flutter app by this feature.
- **Load/performance**: export of 1,500 learners streamed within budget; 5 concurrent exports per tenant.
- **Security**: IDOR on snapshot and receipt ids, CSV formula injection corpus (`=`, `+`, `-`, `@`, tab, CR), recipient spoofing, canary scan for diagnostics payloads in emitted events, logs and bundles.
- **Coverage and mutation**: coverage gate 99/99/99/81 must not fall; mutation proofs retained for the schema-expiry rule, the unverified-recipient rule and the name-match refusal.
- **Gates**: `bash scripts/ci-local-gates.sh` (tsc, caps, semgrep ratchet, openapi freshness); `node scripts/canonical-backend-verification.mjs run` then `check`; `docker info` first.

## DevSecOps & Supply Chain

- **STRIDE**: Spoofing (fake recipient, forged regulator receipt), Tampering (altered mapping, edited snapshot), Repudiation (no audit of a manual export), Information disclosure (over-broad columns, diagnostics payloads), Denial of service (huge exports), Elevation of privilege (role rank used as export authority).
- **OWASP mapping**: API1/API5 (object and function authorization on exports), API3 (property-level exposure via explicit column allowlists), API4 (resource consumption, throttle tier), API6 (sensitive business flows: bulk disclosure), API10 (unsafe consumption of regulator responses); ASVS V4 (access control), V5 (validation, CSV output encoding), V8 (data protection), V14 (configuration).
- **SAST/semgrep**: rules for `SELECT *` in export code, unvalidated recipient strings reaching mail/transfer calls, and diagnostics SDK initialisation outside the admission helper.
- **Secrets**: regulator signing keys and API credentials follow feature 73 custody and feature 80 rotation; never in fixtures; diagnostics DSNs are environment secrets, unset by default.
- **Dependencies**: any schema-validation or signing library is added only after licence, maintenance and CVE review with a lockfile change; no diagnostics SDK is added by this feature.
- **SBOM and release**: generated clients, migrations and the policy helper ship in the same signed artifact; symbol and source-map files are release artifacts with owner-controlled retention.
- **Least privilege**: export queries run with read-only paths where possible; the submission worker holds only the credential for its connection.

## Code Quality & Consistency

- **Layering**: controller (guards, DTO, streaming only) to service to helper; the decision rules live in `graph-provider-data-exchange-policy-helper.ts`; `export-students-paging.helper` and `export-students-row.helper` stay the paging and row-shaping homes.
- **Reuse (named)**: `DataExportService`, `spreadsheet-injection.util`, `fetchAllPages`, `FeatureEntitlementGuard` and the `bulk_operations` entitlement, `AnalyticsAccessContext` and scope helpers, the shared `EncryptionService`; do not copy role checks.
- **Errors**: registered codes `SCHEMA_VERSION_EXPIRED`, `IDENTIFIER_MAPPING_NOT_EFFECTIVE`, `RECIPIENT_NOT_VERIFIED`, `PURPOSE_NOT_AUTHORIZED`, `AMBIGUOUS_IDENTITY` in the shared error catalogue. Code names in this spec are working labels; each MUST be registered in `backend/src/common/errors/error-codes.ts` following its existing `DOMAIN.CATEGORY.SPECIFIC` convention (for example `AUTH.TOKEN.EXPIRED`), and the generated clients must pick them up.
- **Naming and caps**: backend service 200 lines, controller 150, portal source 300; extraction to new helper files declared in write paths.
- **Generated code**: untouched; clients regenerated through the pinned scripts only.
- **Consistency**: same receipts/append-only pattern as feature 75 operation effects; same recipient-verification pattern anticipated by transfer and report-card features.

## UX Content, Design System & Accessibility

- **Design system**: MUI v7 `Stepper`, `Alert`, `Dialog`, `Table`; tokens from the portal theme; no Tailwind in new code.
- **Information architecture**: Reports, then Exports and submissions; wizard steps Purpose, Recipient, Columns, Confirm.
- **Copy**: "This file will leave BrightPath. Once delivered it cannot be recalled." on the confirmation step; "The ministry changed its format on <date>. Update the submission and try again." for expired schemas; "We could not match these records to official identifiers. Review the highlighted rows." for ambiguous identity; never "Success" until a receipt exists.
- **Localisation/RTL**: message catalogues with logical properties; dates in the school timezone; English only in V1.
- **Responsive/low-bandwidth**: wizard works on a 360 px viewport; downloads stream; no preview of full datasets; paging at 100.
- **WCAG 2.2 AA tests**: axe in Playwright, keyboard-complete wizard, error summary with links to fields, status text not colour, tested with NVDA and TalkBack as profile evidence.

## Compliance & Data Governance

- **Data classes**: learner identity and academic data (restricted, children), staff data (confidential), recipient contact data (confidential), diagnostics metadata (must contain no personal data).
- **Lawful basis and consent**: each purpose names its lawful basis and controller (the school) in the recipient record; sending to a regulator needs the statutory basis, sending to a third party needs consent or contract; counsel sets these in LB-08.
- **Retention and deletion**: snapshot expiry, receipt retention, mapping retention and diagnostics retention are configuration values owned by LB-08; deletion requests propagate to snapshots not yet downloaded.
- **Subject access/export**: a subject-access export is its own purpose with its own recipient (the data subject) and verification, not a bypass of the recipient rule.
- **Cross-border transfer**: a recipient or regulator outside the school's jurisdiction requires a recorded transfer basis; diagnostics regions are part of the profile.
- **Processor obligations**: diagnostics and any accounting vendor are processors listed in the subprocessor register before use.
- **Audit trail**: every disclosure and refusal is audited with purpose and recipient id; no payloads.

## Documentation & Support

- **API docs**: Swagger for every endpoint; the typed correction schema documented with examples.
- **Guides**: administrator guide "Sending data to an external party" (written only for profiles that enable it) and the recipient verification procedure.
- **Runbooks**: wrongly sent export response, regulator downtime, signing-key rotation, diagnostics kill switch and provider deletion request.
- **Release notes**: state that exports, regulator exchange and third-party diagnostics are not enabled in the controlled first-school release unless the owner accepts LB-26 option A for backend diagnostics.
- **Training/support**: staff training note that printing a screen is outside system control (OWNER-EXPORT-001); support routes for corrections.

## Blueprint Reconciliation

Blueprint spans: `BP-SPAN-0720` (`BP-CAND-0457`), `BP-SPAN-0721` (`BP-CAND-0458`), `BP-SPAN-0718` (`BP-CAND-0456`, the source of `BP-CRASH-DIAGNOSTICS-001`, whose register source class is `CONFLICT_REPAIR_PENDING_SOURCE_RECONCILIATION` against SECURITY_SPEC section 2.4 and BLUEPRINT section 16.6). All dispositions `ACCEPTED`; requirements `APPROVED_REQUIREMENT` as preparer labels inside the unreviewed seed.

| # | Blueprint statement | Conflicts with | Resolution |
|---|---------------------|----------------|------------|
| 1 | BP-SPAN-0720 keeps regulator/accounting/LMS/identity-registry exchange as `BP-INT-REG-001` or named-domain candidates | The portal ships a Kenya-specific KCSE analytics page (its former demo-data fallback is already removed and the page shows the empty state) | RESOLVED: KCSE aggregation is a country-profile feature, not an exchange; a demo fallback would violate INV-TRUTH-005 and stays forbidden by a regression test (`apps/portal/src/tests/pages/secondary/KCSEAnalytics.test.tsx`, outside the declared write paths); any real KCSE exchange becomes a catalogued candidate |
| 2 | BP-SPAN-0721: manual CSV/email is an external disclosure | Existing `/export/*` endpoints stream files with no recipient or audit | RESOLVED: bring under `BP-EXPORT-001` lifecycle; V1 disables exports (OWNER-EXPORT-001 option A) |
| 3 | BP-SPAN-0718 denies telemetry fields by default; SECURITY_SPEC 2.4 says no diagnostic provider is enabled unconditionally | LB-26: portal Sentry starts whenever `VITE_SENTRY_DSN` is set; backend Sentry whenever `SENTRY_DSN` is set | OPEN: LB-26 option A (backend only, scrubbed, browser keys unset). The code behaviour is a violation until configuration and profile gating land. Decision id: OWNER-TELEMETRY-001 / LB-26 |
| 4 | Blueprint 16.6 mentions Crashlytics/Sentry-style tools; the register labels `BP-CRASH-DIAGNOSTICS-001` pilot control prerequisite | Release profile lists `BP-CRASH-EVENT-001` in list B (not list A) | RESOLVED: the control is referenced, never enabled; the event row is an owner decision |
| 5 | Retired alias `BP-INTEGRATION-REGULATOR-001` and telemetry parent aliases appear in older traces | PRODUCT_SPEC section on candidate families | RESOLVED: only canonical atomic ids are used here; aliases carry no activation |

## Acceptance Criteria (Gherkin)

### US-74.1 — Versioned regulator and accounting exchange

#### Scenario: Expired regulator schema or wrong identifier mapping returns a typed correction (BP-BLUEPRINT-0457-AC-001)
*   **Given** a regulator connection whose schema version has expired, or a record whose effective identifier mapping is wrong
*   **When** an administrator submits the dataset
*   **Then** the exchange refuses before transmission
*   **And** the response is a typed correction naming schema version, field and reason
*   **And** no successful-submission receipt is created and the UI never says "submitted"

### US-74.2 — Manual transfer is still a disclosure

#### Scenario: Manual CSV export to an unverified recipient and name-matched exam import are rejected (BP-BLUEPRINT-0458-AC-001)
*   **Given** a recipient who has not been verified for the stated purpose, and an exam result file keyed only by learner names
*   **When** a manual CSV export to that recipient is requested, and the exam result import is attempted
*   **Then** both are rejected with `RECIPIENT_NOT_VERIFIED` and `AMBIGUOUS_IDENTITY` respectively
*   **And** neither bypasses the disclosure authorization or the authoritative identity check
*   **And** a denial audit fact is recorded without any payload

### US-74.3 — Crash diagnostics are separately enabled and minimized

#### Scenario: Seeded sensitive crash data is masked at the source and the kill switch works (BP-CRASH-EVENT-AC-001)
*   **Given** an error is raised with seeded credentials, message content, child data, a screenshot and breadcrumbs, and a diagnostics profile that is enabled for one environment
*   **When** the production artifact emits its diagnostic event
*   **Then** the seeded values are absent or masked before provider code runs
*   **And** environment and provider routing, the opt/control policy and deletion behave as the approved profile states
*   **And** engaging the kill switch, or disabling diagnostics in the profile, results in zero emitted events

---

## Test Coverage Map

All rows below are generated from the ac_map of each graph task; D1 rows use the specification trace, D2 rows the pure policy helper spec, D3 rows the domain modules, D4 rows the API surface and D5 rows the acceptance spec.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| Expired regulator schema or wrong identifier mapping returns a typed correction | PRODUCT-D1-BPB-PROVIDER-DATA-EXCHANGE | BP-BLUEPRINT-0457-001 | BP-BLUEPRINT-0457-AC-001 | `SPEC-CASE requirement-trace` |
| Manual CSV export to an unverified recipient and name-matched exam import are rejected | PRODUCT-D1-BPB-PROVIDER-DATA-EXCHANGE | BP-BLUEPRINT-0458-001 | BP-BLUEPRINT-0458-AC-001 | `SPEC-CASE requirement-trace` |
| Seeded sensitive crash data is masked at the source and the kill switch works | PRODUCT-D1-BPB-PROVIDER-DATA-EXCHANGE | BP-CRASH-DIAGNOSTICS-001 | BP-CRASH-EVENT-AC-001 | `SPEC-CASE requirement-trace` |
| Expired regulator schema or wrong identifier mapping returns a typed correction | PRODUCT-D2-BPB-PROVIDER-DATA-EXCHANGE | BP-BLUEPRINT-0457-001 | BP-BLUEPRINT-0457-AC-001 | `JEST-CASE backend/src/common/graph-provider-data-exchange-policy-helper.spec.ts::providerDataExchangePolicy BP-BLUEPRINT-0457-AC-001 Expired regulator schema or wrong identifier mapping returns a typed correction` |
| Manual CSV export to an unverified recipient and name-matched exam import are rejected | PRODUCT-D2-BPB-PROVIDER-DATA-EXCHANGE | BP-BLUEPRINT-0458-001 | BP-BLUEPRINT-0458-AC-001 | `JEST-CASE backend/src/common/graph-provider-data-exchange-policy-helper.spec.ts::providerDataExchangePolicy BP-BLUEPRINT-0458-AC-001 Manual CSV export to an unverified recipient and name-matched exam import are rejected` |
| Seeded sensitive crash data is masked at the source and the kill switch works | PRODUCT-D2-BPB-PROVIDER-DATA-EXCHANGE | BP-CRASH-DIAGNOSTICS-001 | BP-CRASH-EVENT-AC-001 | `JEST-CASE backend/src/common/graph-provider-data-exchange-policy-helper.spec.ts::providerDataExchangePolicy BP-CRASH-EVENT-AC-001 Seeded sensitive crash data is masked at the source and the kill switch works` |
| Expired regulator schema or wrong identifier mapping returns a typed correction | PRODUCT-D3-BPB-PROVIDER-DATA-EXCHANGE | BP-BLUEPRINT-0457-001 | BP-BLUEPRINT-0457-AC-001 | `JEST-CASE backend/src/export/export.service.spec.ts::DataExportService regulator exchange refuses an expired schema version or out-of-period identifier mapping with a typed correction and no success receipt` |
| Manual CSV export to an unverified recipient and name-matched exam import are rejected | PRODUCT-D3-BPB-PROVIDER-DATA-EXCHANGE | BP-BLUEPRINT-0458-001 | BP-BLUEPRINT-0458-AC-001 | `JEST-CASE backend/src/export/export.service.spec.ts::DataExportService exportToCSV refuses an unverified recipient and records an audited disclosure denial` |
| Seeded sensitive crash data is masked at the source and the kill switch works | PRODUCT-D3-BPB-PROVIDER-DATA-EXCHANGE | BP-CRASH-DIAGNOSTICS-001 | BP-CRASH-EVENT-AC-001 | `JEST-CASE backend/src/analytics/analytics.service.spec.ts::AnalyticsService diagnostics admission masks seeded credentials, content, child data, screenshots and breadcrumbs at the source` |
| Expired regulator schema or wrong identifier mapping returns a typed correction | PRODUCT-D4-BPB-PROVIDER-DATA-EXCHANGE | BP-BLUEPRINT-0457-001 | BP-BLUEPRINT-0457-AC-001 | `JEST-CASE backend/src/export/export.controller.spec.ts::ExportController regulator exchange returns SCHEMA_VERSION_EXPIRED as a typed correction` |
| Manual CSV export to an unverified recipient and name-matched exam import are rejected | PRODUCT-D4-BPB-PROVIDER-DATA-EXCHANGE | BP-BLUEPRINT-0458-001 | BP-BLUEPRINT-0458-AC-001 | `JEST-CASE backend/src/export/export-students.controller.spec.ts::ExportStudentsController refuses a manual CSV export to a recipient not verified for the purpose before any bytes are streamed and records an audited denial` |
| Seeded sensitive crash data is masked at the source and the kill switch works | PRODUCT-D4-BPB-PROVIDER-DATA-EXCHANGE | BP-CRASH-DIAGNOSTICS-001 | BP-CRASH-EVENT-AC-001 | `JEST-CASE backend/src/analytics/analytics.controller.spec.ts::AnalyticsController emits no diagnostic event when the profile is disabled or the kill switch is engaged` |
| Expired regulator schema or wrong identifier mapping returns a typed correction | PRODUCT-D5-BPB-PROVIDER-DATA-EXCHANGE | BP-BLUEPRINT-0457-001 | BP-BLUEPRINT-0457-AC-001 | `JEST-CASE backend/src/common/graph-provider-data-exchange-acceptance.spec.ts::provider data exchange acceptance BP-BLUEPRINT-0457-AC-001 Expired regulator schema or wrong identifier mapping returns a typed correction` |
| Manual CSV export to an unverified recipient and name-matched exam import are rejected | PRODUCT-D5-BPB-PROVIDER-DATA-EXCHANGE | BP-BLUEPRINT-0458-001 | BP-BLUEPRINT-0458-AC-001 | `JEST-CASE backend/src/common/graph-provider-data-exchange-acceptance.spec.ts::provider data exchange acceptance BP-BLUEPRINT-0458-AC-001 Manual CSV export to an unverified recipient and name-matched exam import are rejected` |
| Seeded sensitive crash data is masked at the source and the kill switch works | PRODUCT-D5-BPB-PROVIDER-DATA-EXCHANGE | BP-CRASH-DIAGNOSTICS-001 | BP-CRASH-EVENT-AC-001 | `JEST-CASE backend/src/common/graph-provider-data-exchange-acceptance.spec.ts::provider data exchange acceptance BP-CRASH-EVENT-AC-001 Seeded sensitive crash data is masked at the source and the kill switch works` |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 74 from @features/feature-74-provider-data-exchange.md on branch `feature/74-provider-data-exchange`.

Follow layer order: D2 pure policy helper (backend/src/common/graph-provider-data-exchange-policy-helper.ts + spec) -> D3 export, analytics and integrations modules -> D4 API contract, DTOs, OpenAPI and portal analytics/integration pages -> D5 acceptance spec.
Map every Gherkin scenario in the Test Coverage Map to its anchor; make each anchor exist and pass in its canonical check (Docker-backed backend battery; run then check `node scripts/canonical-backend-verification.mjs`).
Rules: explicit tenant and school predicates, DTO + Swagger on every endpoint, exports page to completeness and declare partial results, neutralize spreadsheet formulas, never import or post by name matching, no demo-data fallback, diagnostics default-off with a kill switch, migrations only, no hand-edited generated clients.
Do not enable any exchange, export or diagnostics provider for FIRST_SCHOOL_PORTAL_V1; do not implement behavior not in this spec.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-PROVIDER-DATA-EXCHANGE.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-PROVIDER-DATA-EXCHANGE`: `backend/src/export/provider-data-exchange.controller.ts`, `backend/src/export/provider-data-exchange.helper.ts`, `backend/src/export/dto/provider-data-exchange.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check (D1 to D5 rows of the Test Coverage Map)
- [ ] migrations applied and reversible; OpenAPI + generated TypeScript and Dart clients regenerated and fresh
- [ ] isolation / authorization negative tests pass (other tenant, other school, unverified recipient, expired mapping)
- [ ] UX states (loading, empty, error, denied, offline) + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] canary test proves zero seeded sensitive values and zero events when diagnostics are disabled or killed
- [ ] KCSE analytics shows no demo dataset; export endpoints enforce recipient, purpose and snapshot

---

## Out of Scope

- Provider credential custody and OAuth ([feature-73-provider-custody.md](feature-73-provider-custody.md)).
- Outbound tenant webhooks and inbound provider callbacks ([feature-76-provider-webhook-delivery.md](feature-76-provider-webhook-delivery.md)).
- Audit-evidence export and legal hold ([feature-78-security-audit.md](feature-78-security-audit.md)).
- Content, CSV and header sanitization primitives ([feature-79-security-content-headers.md](feature-79-security-content-headers.md)).
- Operational server telemetry, product analytics and session replay (privacy/telemetry feature).
- Choosing any regulator, accounting vendor or diagnostics vendor; signing agreements; retention values (owner and counsel decisions).
- Native app screens (the first profile is portal-only).

## Release Status

| Row | FIRST_SCHOOL_PORTAL_V1 | Waiting on |
|-----|------------------------|------------|
| `BP-BLUEPRINT-0457-001`, `0458-001` | Disabled (`FULL_SCOPE_PROPOSAL_UNAPPROVED`) | A later profile; OWNER-EXPORT-001; LB-08 |
| `BP-CRASH-DIAGNOSTICS-001` | Control prerequisite, referenced and never enabled | LB-26 decision; independent review of its pending cells |
| `BP-CRASH-EVENT-001` (list B) | Owner decision; recommended backend scrubbed diagnostics only | LB-26 option A |
| `BP-EXPORT-GENERATE-001`, `BP-EXPORT-RETRIEVE-001`, `BP-FIN-EXPORT-001` (list B) | Disabled (no exports) | OWNER-EXPORT-001 |
| Post-launch | Regulator connections, accounting exports, report-card disclosure | Per-connection evidence and owner approval |

**Activation blockers from the register (generated).** 3 of the 3 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? For `FIRST_SCHOOL_PORTAL_V1` the outcome is: no unaudited disclosure path exists (exports and exchanges disabled or fully gated), no demo data masquerades as school data, and any diagnostics enabled by the owner are default-off, minimized and killable. PRODUCTION-COMPLETE means those facts are observed in production, not that a regulator connection is live.

### 1. Specification integrity

- **Evidence this spec is the correct, current, complete-enough expression**: it maps all three D1 ac_map entries to verbatim Blueprint spans BP-SPAN-0720, 0721, 0718, SECURITY_SPEC sections 1.4 and 2.4, the OWNER-EXPORT-001 and LB-26 packets, the release profile (exports disabled; diagnostics list B) and the live code facts about export and KCSE analytics endpoints. Conflicts with LB-26 current code behavior are recorded as OPEN with their decision id.
- **Falsifiers**: the owner chooses export option B or C in the first release (then the recipient wizard is a launch dependency, not a later one); counsel rules that a school-initiated export to its own staff needs no recipient verification (then the recipient rule needs a "self" purpose); a regulator offers no machine-readable schema version (then FR-002 needs a manual-attestation path); an independent review shows the diagnostics checklist cannot be tested in the production artifact.

### 2. Implementation conformance

| Requirement | Acceptance criterion | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|-------------|----------------------|----------|-------------------------|----------------------|-------------------|------------------|
| 0457 | 0457-AC-001 | Schema currency and mapping rule (FR-001 to FR-003) | D2 helper; D3 export/integrations; D4 API | Expired-schema and out-of-period-mapping matrix | `exchange_refused_total`, schema-expiry alert | Resubmit against current version; connection flag off |
| 0458 | 0458-AC-001 | Manual transfer is disclosure (FR-004 to FR-006) | D3 export service/controllers; KCSE analytics | Unverified recipient and name-match tests, CSV injection corpus | `export_generated_total`, unverified-send alert (zero) | Recipient revoke, export kill switch |
| BP-CRASH-DIAGNOSTICS-001 | BP-CRASH-EVENT-AC-001 | Diagnostics admission (FR-007 to FR-010) | D2 helper; D3/D4 analytics boundary; scrubber in the telemetry feature | Canary test in the production artifact | `diagnostics_events_dropped_total`, `diagnostics_killswitch_state` | Kill switch, provider deletion request |

Detected by the signals and gates above; contained by the release-profile gate, per-connection flag, recipient revocation and the diagnostics kill switch; reversed by disabling flags and keeping additive tables.

### 3. Completion path

- **IMPLEMENTED**: the three scenarios' D2 to D5 anchors exist as code.
- **VERIFIED**: anchors pass in the canonical battery on the exact tree; mutation proofs retained.
- **CODE-CONVERGED**: frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H.
- **RELEASE-READY**: artifact, migrations, configuration (diagnostics DSNs unset or per the LB-26 decision), runbooks and security evidence ready.
- **PRODUCTION-COMPLETE**: deployed; export routes verified denied or fully gated; KCSE page shows no demo data; diagnostics signals match the approved profile over the observation window; follow-ups owned.
- **FIXED-NOT-LIVE** owner actions to name: LB-26 telemetry configuration in the hosting environment; subprocessor register entry for any diagnostics provider; OWNER-EXPORT-001 answer. None may be reported closed until recorded.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

### PROVISIONAL: wave l publication routes (2026-12-23)

J193 and J194 (exchange connection and schema version publication): PROVISIONAL, a live
`platform_operator` grant with a fresh step-up authors and reviews these two families, and
no other platform family has a reviewer. The step-up uses the existing
`PLATFORM_TENANT_LIFECYCLE` purpose; a purpose of its own needs a migration and an owner
decision. J195 (identifier mappings) is the school routes of FR-013.

The six platform catalogue rows are also deny-only: they have no execution definition, so
a release-restricted runtime refuses them even if a manifest named them.

The owner or CTO may change this default.

Governed catalogue publication, school families (identifier mappings, video provider
evidence). The school is never taken on the request's word: the caller's own
named-approver grant at that school is proved before any source is read or written, and
every school statement carries tenant AND school. PROVISIONAL default: the signed-in
session holds no school, so a school family command
must name its school (the FR-013 routes take it from the path); a command that names none is refused before any read, for a
caller of one school as well. Deriving the only school of such a caller needs a reader
this piece does not have. Evidence:
`docs/evidence/cloud-reports/b1229-governed-catalogue-tables-report.json`.
