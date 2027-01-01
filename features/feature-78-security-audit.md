# Feature: Audit Evidence Export and Tamper Detection

**Feature ID:** 78
**BrightPath feature:** BPB-SECURITY-AUDIT
**Branch pattern:** `feature/78-security-audit`
**Status:** Draft
**Created:** 2026-10-09
**Input:** An authorized person can export a stable, redacted, scope-bound snapshot of audit evidence whose integrity can be verified across live storage, export and backup/restore, and any alteration, deletion, reordering or truncation is detected while unauthorized support reads and exports are denied without leaking payloads
**Graph tasks:** PRODUCT-D1-BPB-SECURITY-AUDIT (spec) · PRODUCT-D2..D5-BPB-SECURITY-AUDIT (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-15](feature-15-durable-process.md) `PRODUCT-D3-BPA-DURABLE-PROCESS` (before this feature's D4/D5); [feature-37](feature-37-tenant-isolation.md) `PRODUCT-D3-BPA-TENANT-ISOLATION` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): graph prerequisites BLUEPRINT-SEMANTICS and GRAPH-SETUP; PRODUCT-D3-BPA-DURABLE-PROCESS and PRODUCT-D3-BPA-TENANT-ISOLATION (before D4/D5); the audit write and search rows `BP-AUDIT-WRITE-001` and `BP-AUDIT-SEARCH-001` of the audit-core feature; [74 Provider data exchange](feature-74-provider-data-exchange.md) for the shared export and disclosure lifecycle pattern
**Related:** BP-AUDIT-EXPORT-001 (parent BP-AUDIT-001); BP-AUDIT-ATOMICITY-001, BP-AUDIT-INTEGRITY-001, BP-AUDIT-AC-001; BP-EXPORT-001, BP-EXPORT-DOWNLOAD-001; candidate BP-CAND-0432 (BP-BLUEPRINT-0432-R01/R02); INV-SEC-005, INV-SEC-010, INV-TENANCY-001, INV-TRUTH-007, INV-TRUTH-016, INV-AUTHZ-028; OWNER-OPS-001, LB-08, LB-32

---

## User Stories

### US-78.1: Verifiable audit evidence snapshot
**As a** school administrator or platform operator investigating an incident
**I want** to export a snapshot of authorized audit facts with integrity evidence for a stated purpose
**So that** the evidence has a stable cohort, redaction, scope and chain/checkpoint proof that survives backup and restore and exposes alteration or truncation

**Priority:** P1
**Independent test:** Export a snapshot, restore the database from backup, verify the export: the chain and checkpoint evidence verify; then alter or truncate one fact: verification fails and names the break
**Acceptance scenarios:** see US-78.1 under Acceptance Criteria

### US-78.2: Tampering is detected and disclosure is denied to unauthorized support
**As a** security officer
**I want** a mutated retained audit event to be detected and an unauthorized support principal to be unable to read or export it
**So that** neither the tamper nor the disclosure goes unnoticed or leaks a payload

**Priority:** P1
**Independent test:** Mutate one retained audit event; read and export as an unauthorized support principal: tampering is detected and both disclosure paths deny without payload leakage
**Acceptance scenarios:** see US-78.2 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-AUDIT-EXPORT-001): Export of an audit evidence snapshot MUST be authorized for a stated retention or legal-hold purpose by a distinct catalogue capability, bound to tenant and applicable leaf-school scope, and MUST itself be recorded as an audited disclosure by a separate authority before bytes are released. PROVISIONAL (b0101, owner confirms before main): for a school principal the capability is the stored named school grant `audit.export`, which needs a second factor; no role label holds it. It reaches only the acting school, and only while held there; there is no tenant-wide export from a school grant. Creating a snapshot takes one lock per intent and, in the writing transaction, reads the grant and this session's second factor again; a stored answer is returned only after the same read. A deployment without a checkpoint signing key refuses before it writes anything. A support session is refused before any grant is read. Platform-scope audit reads need the signed roster duty `audit.platform.read`, a live platform operator grant and a second factor. Verification and exceptional grants stay refused for everyone.
- **FR-002** (BP-AUDIT-EXPORT-001): The snapshot MUST be a stable cohort: defined by tenant, scope, time window and a captured upper sequence, so concurrent writes after capture do not change it; a partial or capped result MUST be labelled partial and never presented as complete (INV-TRUTH-007, INV-TRUTH-016).
- **FR-003** (BP-AUDIT-EXPORT-001): Facts MUST be redacted per the export policy (no credentials, raw tokens or unnecessary sensitive payload; IP and user agent pseudonymized or minimized), and the redaction policy version MUST be recorded in the manifest.
- **FR-004** (BP-AUDIT-EXPORT-001): The export MUST carry integrity evidence: a manifest with fact count, first and last sequence, chain head hash, checkpoint reference and signature, such that unauthorized insertion, deletion, reorder, truncation and mutation are detectable across live storage, export, backup/restore and retention/legal hold.
- **FR-005** (BP-AUDIT-EXPORT-001): The export lifecycle MUST follow `BP-EXPORT-001` and `BP-EXPORT-DOWNLOAD-001`: stable snapshot, limits, expiry, recipient and destination confirmation, an accessible irreversible-disclosure warning, retrieval that revalidates current requester, purpose, scope and artifact identity, and a disclosure receipt committed before or atomically with granting the byte capability. A recipient or destination made only of whitespace is not a confirmation. Artifact identity at retrieval means that the stored manifest still matches its own digest and signature and names the snapshot it is released as: that snapshot, its tenant, its school (or none) and its window. Otherwise no byte and no `DOWNLOAD` receipt is released, and retrieval ends with the typed integrity failure `AUDIT.INTEGRITY.BREAK` (class `MANIFEST_MISMATCH`, no payload), recorded and alerted. The limit of 3 concurrent exports per tenant counts the download capabilities issued within their lifetime and holds under parallel requests: the count and the receipt that takes a place are one step, serialised per tenant. Before each further page of the artifact, retrieval re-checks the requester's current authority (exceptional grant, or role and school scope) and the stated purpose; when it no longer holds, no further fact is sent, the artifact ends with a `stopped` line in place of its `end` line, and a `DENIED` receipt records the stop. A retrieval that cannot re-check stops at the first such boundary. A client MUST present a retrieval as complete only when the artifact's last line is its `end` line. An artifact that ends with a `stopped` line, is cut short, or has no `end` line is reported as an incomplete download in an announced message and is not saved (PROVISIONAL: discarding rather than saving a labelled partial file awaits the owner).
- **FR-006** (BP-AUDIT-EXPORT-001): Verification MUST work on the exported artifact alone plus the independently held checkpoint, and after a backup/restore of the live store; a failed verification MUST report the first break location and class and MUST NOT silently repair.
- **FR-007** (BP-AUDIT-EXPORT-001): Audit facts MUST be append-only and versioned; a correction MUST be a new linked fact; each fact MUST bind a stable audit event id, catalogue operation id, applicable intent/request/effect ids, outcome version, authoritative time and sequence, principal type and id, tenant and applicable leaf/resource scope, decision-reason category, target reference and correlation.
- **FR-008** (BP-BLUEPRINT-0432-R02-AC-001): Mutation of one retained audit event MUST be detected by the integrity mechanism within the approved detection SLO, MUST raise an alert, and MUST not be hidden by a subsequent export.
- **FR-009** (BP-BLUEPRINT-0432-R02-AC-001): A support principal without the exceptional-disclosure grant MUST be denied both reading and exporting any audit fact, including a tampered one, with an identity-opaque error that contains no payload, resource names or counts.
- **FR-010** (BP-AUDIT-EXPORT-001): Access to audit facts, including exceptional support disclosure, MUST be audited under a separate authority (the auditor of the auditor), purpose-bound, time-limited and two-person approved for exceptional support.
- **FR-011** (BP-AUDIT-EXPORT-001): Client-supplied telemetry written through the existing `POST /audit-logs` path MUST be stored as a distinct class that is excluded from, or visibly labelled in, authoritative evidence exports, and MUST NOT be hash-chained as an authoritative fact. The same rule applies to `security_audit_events` rows written through `POST /security/events`, which any authenticated role may call with a self-attributed `event_type`, `severity` and `description` (tenant and user come from the session, the content from the client): they are client-asserted telemetry, never authoritative evidence, unless and until a server-side producer writes them; an export that includes them labels them `CLIENT_ASSERTED`.
- **FR-012** (BP-AUDIT-EXPORT-001): Every audit query and export MUST page at 100 rows or fewer for interactive reads, stream bounded artifacts for exports, and predicate tenant and applicable school explicitly on every statement (service_role bypasses RLS).
- **FR-013** (BP-BLUEPRINT-0432-R02-AC-001): Every existing audit-read path is a disclosure path governed by FR-009, FR-010 and FR-012, not only the new export routes: the tenant settings audit-log read (`GET /settings/audit-logs`, `backend/src/settings/audit-logs-read.helper.ts`), the security audit read (`GET /security/audit-logs`, `backend/src/security/security-events.controller.ts`, which reads `security_audit_events` through `security-audit-log-page.helper.ts`) and the platform audit-log routes (`/platform/audit-logs`, `/platform/audit-logs/security`, `/platform/audit-logs/search`, and the vocabulary routes `/platform/audit-logs/actions` and `/platform/audit-logs/entity-types`, which must return no per-tenant counts). Each MUST deny a support principal without the exceptional-disclosure grant, predicate tenant explicitly, and read only authoritative facts (or label telemetry).

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-AUDIT-EXPORT-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 006..008, 010..013 | 005, 009 |

---

## Assumptions

- `FIRST_SCHOOL_PORTAL_V1` enables `BP-AUDIT-WRITE-001` and `BP-AUDIT-SEARCH-001` (list A) but lists `BP-AUDIT-EXPORT-001` as disabled (list C); exports in general are off (OWNER-EXPORT-001 option A). This feature builds and proves the export and tamper-evidence capability and leaves it disabled in V1.
- The D2 deliverable is a pure fail-closed helper (`backend/src/common/graph-security-audit-policy-helper.ts`): hash-chain computation, manifest verification, truncation detection, redaction policy and disclosure authorization. D3 applies it in the audit and logs modules; D4 aligns API and DTOs; D5 is the acceptance spec.
- The chain design (per-tenant hash chain with periodic signed checkpoints held outside the primary store versus database-enforced immutability or both) is a D2 decision to be recorded with its threat model; this spec requires the outcome (detect alteration, deletion, reorder, truncation across restore), not a particular algorithm.
- Observed on the live tree on 2026-10-09 and not guaranteed stable: `audit_logs` holds tenant, user, action, resource type and id, a `changes` JSON, raw `ip_address` and `user_agent`, status and timestamps, with no sequence, hash or immutability constraint; `AuditService.log` is fire-and-forget and `logAwait` swallows database failures; `AuditController` exposes only `POST /audit-logs` (client-supplied entries, stored as telemetry that does not forge authoritative audit) while `AuditService.findAll` is paged to 100 in the service; `POST /logs/errors` (public, throttled) writes `error_logs`, which are not audit facts. `audit_logs.tenant_id` is nullable; the table carries mutable `status` and `updated_at` columns but no code path in the backend updates or deletes rows. Audit rows are also read today through `backend/src/settings/audit-logs-read.helper.ts` (tenant-scoped, paged at 100) and the platform audit-log routes, which are outside the declared write paths. A second audit-like table, `security_audit_events`, is written by `POST /security/events` (`@SkipRoles`, every authenticated role, self-attributed) and read by `GET /security/audit-logs` (`@Roles(ADMIN, PRINCIPAL, OWNER)`); `impersonation_logs` is read by the impersonation audit helpers. Neither is hash-chained or append-only today.

## Edge Cases

- A fact is written after the snapshot capture sequence: excluded from this snapshot, included in the next.
- Two writers produce the same sequence under concurrency: the database allocates the sequence atomically; a gap or duplicate is a detectable fault, not silently renumbered.
- Backup restored to a point before the last checkpoint: verification reports a rollback (missing tail) rather than success.
- Retention purge removes old facts under policy: purge writes a signed tombstone range so truncation is distinguishable from policy deletion; legal hold blocks purge.
- Export requested for another tenant or school the requester does not hold: 404, identity-opaque.
- Export of a window with more than the row cap: streamed in pages, manifest declares the total; if capped, marked partial.
- Tamper detected during an export: the export stops with a typed integrity failure; no partial artifact is released.
- A fact with a null `tenant_id` (platform-level event): excluded from every tenant export; visible only under the platform audit capability and labelled as such.
- Clock skew between writers: ordering uses the authoritative sequence, with the timestamp recorded as an attribute.
- Support principal granted exceptional access that expires mid-download: the capability expires at its next boundary; delivered bytes are not recalled (stated honestly).
- A redaction policy is updated after an export: the old manifest keeps its version; a new export uses the new policy.

## Success Criteria

- **SC-001**: Every Gherkin scenario has at least one executable anchor and every ac_map entry of D1 to D5 is covered.
- **SC-002**: In the tamper matrix (mutate, delete, insert, reorder, truncate tail, truncate head, rollback to older backup, corrupt checkpoint), 100 percent of cases are detected by verification and none yields a clean result.
- **SC-003**: 100 percent of unauthorized support read and export attempts are denied, and no response body, error message or log line contains payload content, resource names or counts.
- **SC-004**: An export taken before a backup/restore verifies identically after restore against the independent checkpoint; the same snapshot id yields the same cohort and manifest digest.
- **SC-005**: Every export and every exceptional-access grant produces a disclosure receipt that exists before bytes are granted.

---

## Data Ownership & Isolation

| Rule | Requirement |
|------|-------------|
| **Tenant and school scope** | Audit facts and exports carry `tenant_id` and the ADR-006 leaf school where applicable; each query predicates both. A platform operator sees tenant-wide facts only under the platform audit capability and never routine school content. |
| **Capabilities** | Separate catalogue capabilities: write (system), search, export, exceptional support disclosure, checkpoint administration. Role rank (admin, principal, owner) grants none of them by itself. |
| **Separation of duties** | The requester of an export is not the approver of an exceptional support grant; the audit of access is written by a separate authority path that the requester cannot edit. |
| **Immutability** | Application roles have insert and select only on audit facts; update and delete are revoked; retention purge runs under a dedicated role that writes tombstones. |
| **Checkpoint custody** | Checkpoints and signing keys are held outside the primary store with owner-bound access (feature 80). |
| **Cross-tenant access** | Another tenant's facts, snapshots and manifests answer 404. |

---

## Key Entities

- **AuditFact**: append-only fact with sequence, previous hash, event hash and the binding fields in FR-007.
- **AuditChainCheckpoint**: signed periodic digest of tenant, sequence and head hash, stored independently.
- **AuditExportSnapshot**: captured tenant, scope, window, upper sequence, redaction policy version and purpose; immutable once created.
- **AuditExportManifest**: count, first and last sequence, chain head, checkpoint reference, signature and completeness flag.
- **DisclosureReceipt**: record of who accessed or exported what scope for which purpose, committed before bytes are granted.
- **ExceptionalAccessGrant**: time-limited, two-person-approved, purpose-bound support grant.
- **ClientTelemetryEntry**: client-supplied entries stored in a separate class from authoritative facts.
- **TombstoneRange**: signed record of a policy purge range.
- **AuditEvidencePolicyDecision** (D2 helper output): verified, broken-at-(sequence, class), or denied.

---

## API Requirements

| Method | Endpoint | Auth | Purpose |
|--------|----------|------|---------|
| `POST` | `/audit-logs/exports` (proposed) | Capability `audit.export` plus purpose | Create a snapshot (captures upper sequence); idempotent by `intent_id` |
| `GET` | `/audit-logs/exports/:id` (proposed) | Same | Snapshot status and manifest |
| `GET` | `/audit-logs/exports/:id/download` (proposed) | Same, revalidated | Streamed artifact; disclosure receipt first |
| `POST` | `/audit-logs/verify` (proposed) | Capability `audit.verify` | Verify an uploaded manifest or a live range; returns first break |
| `POST` | `/audit-logs/access-grants` (proposed) | Two-person approval | Exceptional support disclosure |
| `GET` | `/audit-logs` (proposed search) | Capability `audit.search` | Paged search, redacted (owned by the audit-core feature) |
| `POST` | `/audit-logs` (existing) | Admin roles | Client telemetry only; stored in the telemetry class |
| `POST` | `/logs/errors` (existing) | Public, throttled | Error reports; not audit facts |

Every endpoint has a validated DTO and Swagger decorators; regenerated OpenAPI and clients; interactive lists page at 100 or fewer. Export creation takes `intent_id` (durable idempotency). Error codes: `AUDIT_INTEGRITY_BREAK` (409, carries sequence and class but no payload), `AUDIT_EXPORT_NOT_AUTHORIZED` (403, identity-opaque), `AUDIT_SNAPSHOT_EXPIRED` (410). A capped or partial snapshot is not an error and never uses HTTP 206 (which is reserved for byte-range responses): it answers 200 with `completeness: "PARTIAL"` and the declared total in the manifest, and the UI and manifest label it partial (INV-TRUTH-004); `AUDIT_EXPORT_PARTIAL` survives only as that manifest completeness value.

**Rate limits and export bounds (provisional values per SECURITY_SPEC 1.2; the profile replaces them with measured values and an abuse-test receipt).** Counters live in the shared `PostgresThrottlerStorage` and fail closed; over-limit answers `429` with `Retry-After`. Export creation, download and verify `@Throttle({ long: { limit: 10, ttl: 60_000 } })` per principal (the export-class convention of feature 74), plus at most 3 concurrent exports per tenant (NFR); access-grant requests `@Throttle({ long: { limit: 5, ttl: 60_000 } })`. Recommended defaults until the owner sets them (OPEN item below): a snapshot covers at most 1,000,000 facts or 500 MB streamed (larger windows answer `PARTIAL` with the declared total and a continuation window), a snapshot expires 7 days after creation, and each download capability is one-purpose and expires 15 minutes after issue, revalidating requester, purpose, scope and artifact identity at every issue and renewal. Authorization predicate: tenant, school, principal, catalogue capability, purpose, and for support the active grant.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7); operator and school administrator only; no native screen.

### [View: Audit search and export]
- Filters (actor, resource, time, outcome), a paged table, and an "Export evidence" wizard: purpose, scope and window, redaction summary, irreversible-disclosure warning, confirm. The result page shows manifest digest, count and the verification status.
- **Loading** skeleton; **empty** "No audit facts match these filters"; **error** alert with correlation id; **denied** page without counts; **offline** banner, export disabled (online-only).
- A "Verify an export" tool accepts a manifest and reports `Verified`, or `Broken at sequence N: <class>` in plain language.

### [View: Exceptional support access (operator)]
Request, approve (second person), time-limited grant and revoke; shows the purpose and expiry; no payload preview.

Accessibility: WCAG 2.2 AA; status text, not colour; keyboard-complete wizard.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migrations only, RLS on, `tenant_id` on tenant-scoped tables, reversible; the audit table change is an expand/contract migration that must preserve the deployed writer contract (INV-CONTRACT-026).

| Table | Key columns | Rules |
|-------|-------------|-------|
| `audit_logs` (existing) | add `chain_scope`, `sequence`, `prev_hash`, `event_hash`, `fact_class`, `catalogue_operation_id`, `intent_id`, `outcome_version`, `ip_pseudonym`, `ua_class` | `chain_scope` is NOT NULL: the tenant id for tenant facts and the fixed value `platform` for null-tenant platform facts, so platform facts form their own chain instead of escaping it (a unique index on a nullable `tenant_id` would treat every NULL as distinct); unique `(chain_scope, sequence)`; update and delete revoked from application roles; `ip_address`/`user_agent` raw columns retired after pseudonymization |
| `audit_chain_checkpoints` | `id`, `chain_scope`, `tenant_id` (null for the platform chain), `through_sequence`, `head_hash`, `signature`, `created_at` | Append-only; unique `(chain_scope, through_sequence)`; mirrored to independent storage |
| `audit_export_snapshots` | `id`, `tenant_id`, `organization_id`, `purpose`, `window_start`, `window_end`, `upper_sequence`, `policy_version`, `intent_id`, `expires_at` | Immutable; unique `(tenant_id, intent_id)` |
| `audit_disclosure_receipts` | `id`, `tenant_id`, `actor_id`, `kind`, `scope`, `purpose`, `snapshot_id`, `granted_at` | Written before the byte capability |
| `audit_exceptional_grants` | `id`, `tenant_id`, `grantee_id`, `approver_id`, `purpose`, `expires_at`, `revoked_at` | Two distinct principals; expiry mandatory |
| `audit_tombstones` | `id`, `tenant_id`, `from_sequence`, `to_sequence`, `reason`, `signature` | Written by the purge role only |
| `client_telemetry_entries` | `id`, `tenant_id`, `user_id`, `action`, `metadata` | Separate from authoritative facts |

---

## Security, Privacy & Offline

- **Threats**: insider edits or deletes facts, truncation of the tail, rollback via old backup, reordering, forged checkpoint, support-staff snooping, over-disclosure in exports, injection through client-supplied audit text, denial of service through huge exports, chain-head race producing forks.
- **PII classes**: actor identities, IP addresses and user agents (personal data; pseudonymized), resource identifiers (may identify learners), `changes` payloads (may contain personal data; minimized or excluded).
- **Audit events** (the auditor's own): `audit.export.created`, `audit.export.downloaded`, `audit.verify.run`, `audit.integrity.break`, `audit.grant.requested`, `audit.grant.approved`, `audit.grant.revoked`, `audit.purge.executed`; each with actor, tenant, scope, purpose, outcome, correlation id and no payload.
- **Authorization denials** are logged without protected identifiers or payloads.
- **Offline**: online-only. Export generation, download and verification against the live store require connectivity; a native client queues nothing; the portal service worker never caches an audit export or its signed URL. A verification of a downloaded manifest MAY run offline in a local tool because it needs no BrightPath authority.

---

## Non-Functional Requirements

Budgets are proposed; measured thresholds are profile evidence (LB-24, LB-33).

- **Latency (server, p95)**: search page 500 ms; snapshot creation 1 s (captures a sequence, no scan); verification of 100,000 facts within 60 s on the verifier worker; download starts within 2 s.
- **Data budget**: search page under 50 KB; exports are streamed and never built in memory; the verify tool uploads only the manifest.
- **Scale**: first school up to 150 staff and 1,500 enrolments; design for 5 million facts per tenant; chain append is O(1); at most 3 concurrent exports per tenant; per-tenant sequence allocation must not serialize unrelated tenants.
- **Availability and RPO/RTO**: a fact for a protected mutation is durable in the same transaction as the mutation (BP-AUDIT-ATOMICITY-001); checkpoints every N facts or minute (value set by the D2 decision) with detection SLO stated; RPO of checkpoints is bounded by their cadence; RTO equals redeploy plus restore procedure. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- **Localisation**: manifests and fact vocabulary are language-neutral machine data; the UI renders reason classes via catalogues; timestamps UTC with school-local rendering; English only in V1.
- **Accessibility**: WCAG 2.2 AA.
- **Retention**: per the legal matrix (LB-08) with legal hold; purge writes tombstones; exports expire; disclosure receipts are retained at least as long as the facts they describe.

## Observability & Operations

- **Logs/metrics/traces**: redacted structured logs with correlation id, tenant, sequence ranges and outcome; metrics `audit_append_total`, `audit_append_failed_total`, `audit_verify_total` by result, `audit_integrity_break_total` by class, `audit_checkpoint_age_seconds`, `audit_export_total`, `audit_disclosure_denied_total`.
- **Alerts and SLO**: page on any integrity break (threshold 1), on checkpoint age above twice the cadence, on any append failure for a protected mutation (threshold 1), and on denied-disclosure bursts (recommended default: more than 10 denials for one principal or more than 25 for one tenant within 15 minutes). Recommended default detection SLO until OWNER-OPS-001 decides (open question below): checkpoint every 1,000 facts or 5 minutes, whichever comes first, and a scheduled verifier pass every 15 minutes, so a mutation of a retained fact is detected and paged within 30 minutes; the measured value is profile evidence.
- **Audit events**: as listed.
- **Runbook entries** (owner: security and operations): respond to an integrity break (freeze exports, compare checkpoint, restore forensic copy); restore and re-verify after a backup restore; rotate the checkpoint signing key (feature 80); grant and revoke exceptional access; legal-hold request.
- **Support tooling**: a verify command and read-only integrity dashboard that show sequence ranges and break classes, never payloads.

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation | Recovery |
|---------|-----------|------------------------|------------------------------|----------|
| Network loss during download | Stream interrupted | "Download incomplete; resume" | Snapshot immutable; retrieval re-authorizes | Retry download |
| Checkpoint store outage | Checkpoint write fails | Export refused with typed unavailable | Facts keep appending; checkpoint backlog tracked | Restore checkpoint service, catch up |
| Partial write: fact stored, chain update failed | Hash mismatch at next append or verifier | Integrity alert | Atomic append in one transaction | Operator repair from backup with forensic note |
| Duplicate export request | Unique `(tenant_id, intent_id)` | Same snapshot | One snapshot | None |
| Concurrent appends | Sequence allocation | None | Database-allocated sequence | None |
| Backup restore to older state | Checkpoint ahead of head | `Rollback detected` | Verification fails loudly | Incident process |
| Revoked access mid-download | Re-check at boundary | Download stops at next declared boundary | Receipt records the stop | New grant if justified |
| Tamper detected | Verifier | Alert; exports blocked for the range | First break location kept | Forensic restore |
| Unauthorized support request | Capability check | Identity-opaque denial | Denial audited | None |
| Verifier worker killed | Lease expires | Verification resumes | Lease-based | Automatic |

## Rollout, Migration & Feature Flags

- **Release-profile gating**: `BP-AUDIT-EXPORT-001` is disabled in `FIRST_SCHOOL_PORTAL_V1`; the export and verify routes are denied by release admission, while write and search (list A) stay enabled via the audit-core feature.
- **Migration order** (expand then contract): (1) add nullable chain columns and new tables; (2) backfill sequence, hashes and pseudonyms in bounded batches, recording a signed backfill checkpoint that states the pre-chain history is not tamper-evident; (3) switch writers to append through the chain function; (4) enable the verifier in observe mode; (5) revoke update/delete from application roles; (6) retire raw IP and user-agent columns after pseudonymization is verified. Reversible through step 4.
- **Data import**: pre-existing facts are chained at backfill time and labelled `PRE_CHAIN`; they are never claimed as tamper-evident before that point.
- **Flags and kill switches**: `audit.export` and `audit.verify` flags per profile, a global export kill switch, and a per-tenant export block used during an integrity incident.
- **Rollback**: disable flags; additive tables and chain columns remain; do not drop chain columns once checkpoints exist.

## Dependencies, Risks & Open Questions

**Upstream**: the audit-core feature (`BP-AUDIT-WRITE-001`, `BP-AUDIT-SEARCH-001`, atomicity and integrity prerequisites), durable-process substrate, tenant isolation, key and checkpoint custody ([80](feature-80-security-keys-supply-chain.md)). **Downstream**: incident response, rights handling, regulator exchange evidence ([74](feature-74-provider-data-exchange.md)).

| Risk | Mitigation |
|------|------------|
| Fire-and-forget audit writes drop facts on serverless freeze | Atomic same-transaction append for protected mutations (BP-AUDIT-ATOMICITY-001); export manifests declare coverage class |
| Per-tenant sequence becomes a hot spot | Per-tenant allocation, batch append design, load test |
| Checkpoint signing key compromise | Key custody and rotation under feature 80; checkpoint history re-signed with overlap |
| IP and user-agent retention conflicts with minimization | Pseudonymize; retention decision in LB-08 |
| Chain design disagreement | D2 records the threat model and an independent review before D3 |

| Open question | Owner | Proposed due |
|---------------|-------|--------------|
| Detection SLO and checkpoint cadence (recommended default: checkpoint every 1,000 facts or 5 minutes; verifier every 15 minutes; detect and page within 30 minutes) | Security and operations owners (OWNER-OPS-001) | Before D2 completes |
| Export bounds and expiry (recommended default: 1,000,000 facts or 500 MB per snapshot, 7-day snapshot expiry, 15-minute download capability) and denied-disclosure burst threshold (more than 10 per principal or 25 per tenant in 15 minutes) | Security and operations owners with OWNER-EXPORT-001 | Before activation |
| Should `security_audit_events` producers become server-side only (retire client `POST /security/events`) or stay as labelled client-asserted telemetry? | Engineering lead with the audit-core feature | Before D3 |
| IP, user-agent and `changes` retention/pseudonymization | Counsel (LB-08) | Before the migration backfill |
| Who may approve exceptional support access? | Platform owner | Before activation |
| Which external store holds checkpoints? | Operations owner with LB-28/LB-32 | Before D3 |
| Extend graph write paths to the settings, security and platform audit-read code (FR-011, FR-013)? | Engineering lead (graph scope extension) | Before D3 |

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-MODULE-PATH-WIDEN** (DECIDED). Per-feature module and test paths outside the declared write sets (PATH-GAP items and 'amend graph write paths' questions): audit, academic, gdpr, hr, mentorship, platform, security/maintenance, attendance pages, sync, scripts/, .github/workflows, vercel.json, portal and Flutter test files. How are they admitted? **Decided value:** Same mechanism as STRUCT-CATALOGUE-REBIND but a separate, per-feature GRAPH-TASKS edit; it is NOT covered by the four-glob rebind and must not be reported as done. Each exact path is added to the owning D2-D5 task before that task starts. Defaults per feature where the spec offers an in-boundary alternative: 02 delivers assessment persistence under feature 01's footprint; 35 keeps manifests and bindings as signed content-addressed files (no table); 37 keeps principal/ anchors as shared-contract proof and records BP-BLUEPRINT-0249-R03, 0274-R04 and 0511-REPORT as unverified at module level; 45 hosts mentorship under backend/src/alumni/** until widened; 75 and 85 deliver pure policy and observe-only admission first; 77 wraps the academic/research-projects prototype through the university facade instead of widening into academic/. Paths to add: 01 backend/src/attendance/** and portal attendance pages; 04 lead route and reviewer screens; 07 clinical-* files and backend/src/sync/* (removal of clinic_visits from ALLOWED_SYNC_TABLES stays a feature 57 obligation); 15 backend/src/audit/** and storage modules; 17 backend/src/hr/** and pages/staff; 24 backend/src/academic/** and backend/src/gdpr/**; 33 backend/src/security/** and backend/src/maintenance/**; 36 platform slug/domain/deletion modules; 46 apps/portal/src/pages/alumni/ operator page; 49, 50, 51, 52, 53, 54, 55, 56 the named portal *.test.tsx and one Flutter widget test path per touched screen; 73 portal OAuth/Bearer files; 76 webhook processor, integrations-webhooks controller/service/DTO and the platform probe/SSRF guard; 78 settings/security/platform audit-read code; 80 scripts/, .github/workflows/, vercel.json and Flutter tests (workflow edits keep the protected-path rules).
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-RETENTION** (DECIDED-PENDING-EVIDENCE). Retention and legal-hold periods across 40+ specs (audit facts, operational logs, files, messages, tickets, membership history, reading history, visitor/round/incident evidence, archived tenants, events, receipts, job rows, error reports, signals, outbox payloads, consumed-invitation hashes). **Decided value:** Counsel sets every period in the LB-08 matrix; no retention period is defaulted in code (convention 14) and nothing is collected for real before the matrix exists. Provisional planning targets handed to counsel as the brief: platform audit facts and denial facts referencing restricted domains never shorter than the longest case retention the matrix sets (feature 10); visitor entries and round observations 12 months, incident evidence per matrix with legal hold (feature 33); non-financial provider receipts 13 months, financial receipts kept with the financial record they settle (feature 55); job rows 30 days completed and 90 days failed/blocked/cancelled with payloads nulled at completion (feature 95); backend error reports at most 30 days (LB-26, feature 83); event feed: no promised horizon, full resync beyond the watermark (feature 26); tertiary signal/evidence per feature 85 NFR; archived-tenant deletion after confirmed data return within counsel's period, with backup age-out shorter than the deletion promise or purge-on-request (LB-06-F12, LB-08-RIGHTS-INCIDENT). Every implementation reads the period from a versioned policy row and refuses to purge or to promise retention when the row is absent. Evidence that changes it: counsel's signed matrix (draft 2026-11-13, final 2026-11-27).
- **LB-08-MATRIX-QUESTIONS** (DECIDED-PENDING-EVIDENCE). Jurisdiction-specific legal questions raised across specs: lawful basis and minors' data (04, 06, 07, 21, 50), consent/assent for health data and statutory emergency notification (07), confidentiality exceptions and mandatory reporting (10, 60), cross-border processing (11), employment notice/consultation/appeal and lawful applicant fields (16, 17, 29, 32), communication and marketing-mail consent (09, 47, 62), guardian custody and recipient verification (38), mentee age and guardian rules, guest minors, media consent for minors (45, 46, 48), recording lawful basis (72), device-loss exposure wording (69), irreversible-disclosure wording (74), webhook payload data classes (76), IP/user-agent pseudonymisation (78), valuation/tax treatment (18, 19, 44), conduct jurisdiction rules (60). **Decided value:** Default binding until counsel's matrix answers each: the dependent operation stays disabled and absent; no field beyond the minimum list of LB-06-F01 is collected; BrightPath never reports to an authority automatically (07); no minor is discoverable, mentored, photographed into published media or admitted as an event guest; no consent is inferred from legacy flags (is_contactable, can_pickup); no marketing mail; no recording; no payload beyond the minimised event schema leaves BrightPath; IP and user-agent are pseudonymised at write; BrightPath computes no tax. Each answer enters as a versioned matrix row that the policy-version gate reads. Evidence that changes it: the corresponding matrix row.
- **LB-33** (DECIDED-PENDING-EVIDENCE). Performance and capacity budgets introduced by specs: circulation desk (23), revocation propagation and authorization overhead (30), revocation bound (21), timetable slot bounds (89), lease/heartbeat per queue (95), lease and change-log retention (57), export row/byte limits (52), file-proxy exposure (26), audit detection SLO and checkpoint cadence (78), replay window (56). **Decided value:** Adopt each spec's stated value as a provisional planning target, never a claim: loan/return/reserve p95 <= 400 ms and catalogue page p95 <= 600 ms and <= 50 KB gzip (23); revocation propagation p99 <= 5 s and authorization overhead p95 <= 10 ms (21, 30); 2,000 slots per timetable version and 500 per request (89); file proxy 1 MiB or 30 s per boundary (26); audit checkpoint every 1,000 facts or 5 minutes, verifier every 15 minutes, detect and page within 30 minutes (78); lease durations declared per operation and measured (95, 57). Journey latency thresholds are then frozen at 1.5 x measured staging p95 (OWNER-OPS-001-JOURNEYS). Evidence that changes it: LB-24/LB-33 staging measurements recorded with the device specification.
- **OPS-ALERTING-THRESHOLDS** (DECIDED-PENDING-EVIDENCE). Alert thresholds and on-call routes introduced by specs (README item 'alert thresholds under OPS-ALERTING-001'): 03, 05, 09, 16, 23, 28, 29, 33, 36, 38, 55, 56, 63, 64, 66, 68, 73, 78, 82, 83, 86, 91, 93, 95, 96. **Decided value:** Adopt each spec's stated recommended default as the provisional threshold, routed through the OPS-ALERTING-001 stack (Checkly plus Pushover default, Better Stack fallback) to the solo on-call owner. Invariant breaches page at a threshold of one and are never tuned away: publication without consent read or public projection without PUBLISHED record (03), double open loan for one copy (23), any job_effect_duplicate_total increment (95), any admission without a capability owner or impersonation row without expires_at (82), any committed audit-write failure (03). Age/ratio alerts start at the spec defaults (for example 09: 1 h/24 h indeterminate, 10 min outbox, 2 school days untriaged; 56: provider-effect indeterminate ticket 15 min, page 4 h, payment-class 1 h; 95: pending > 10 min, 3 lease losses in 1 h, lag > 2x interval; 96: accept failures > 5 per invitation per hour or 3x trailing rate; 82: cross-scope denials > 5x trailing 7-day hourly mean, minimum 20/h; 28: > 20 denials per class in 15 min or 3x median after a generation change; 38: open uncertain handover 10 min; 63: stale cue 5 school days; 91: conflicted component 10 school days as a rule value). Evidence that changes it: alert volume and false-positive rate over staging and the 28-day observation window (only age/ratio thresholds may move; invariant pages stay at one).
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-05-2** (DECIDED). Existing /auth/impersonation/* routes and support/exceptional access: owner, reachability in release 1, maximum elevation (05, 78, 82). **Decided value:** Absent from the release-1 build (not merely denied), with a negative test; BP-SUPPORT-EXCEPTIONAL-ACCESS-001 stays disabled. Any incident database read is a recorded owner break-glass act disclosed to the school. If a later profile ever lists support impersonation it is re-specified as a break-glass operation with these defaults: own capability, at most 60 minutes per elevation, one active elevation per operator, mandatory closed-list reason plus free text, second approver, start alerts the target tenant's second administrator, no renewal without a new start, expires_at mandatory, full audit. Approver of exceptional access: the platform owner, never the requesting operator.
- **O-15-2** (DECIDED). Fate of the client-callable POST /audit-logs route. **Decided value:** Remove it from every enabled profile (absent from the release build) and replace any portal caller with the server-side audit of the underlying operation; audit facts are written only server-side in the same transaction (BP-AUDIT-ATOMICITY-001).
- **O-78-3** (DECIDED). Should security_audit_events producers become server-side only? **Decided value:** Yes: retire client POST /security/events from every enabled profile; server-side producers only; any client telemetry stays a separately labelled client-asserted signal under LB-26.
- **O-78-5** (DECIDED-PENDING-EVIDENCE). Audit export bounds and expiry. **Decided value:** Provisional: 1,000,000 facts or 500 MB per snapshot, 7-day snapshot expiry, 15-minute download capability, denied-disclosure burst alert above 10 per principal or 25 per tenant in 15 minutes; disabled in release 1 (no exports). Evidence that changes it: LB-33 measurement and OWNER-EXPORT-001 successor.
- **O-78-6** (DECIDED). Which external store holds audit checkpoints? **Decided value:** A write-once store outside the primary database and outside the deploying credentials (separate provider account with object retention lock), chosen with LB-28/LB-32; signing key custody under feature 80.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.

## Testing Strategy & Quality Gates

- **Unit (Jest)**: `graph-security-audit-policy-helper.spec.ts` covers chain computation, manifest verification, the eight-case tamper matrix, redaction policy versions, disclosure authorization and tombstone handling, with deterministic vectors.
- **Integration (real PostgreSQL, Docker battery)**: sequence allocation under concurrency, role grants that deny update and delete, restore simulation (dump, restore to an older state, verify), purge with tombstones, and tenant/school predicates.
- **Additional evidence (not anchored, outside declared write paths)**: `logs.controller.spec.ts` proves `POST /logs/errors` writes `error_logs` and never an authoritative audit fact (FR-011); settings and platform audit-read specs prove FR-013 once the write-path extension is decided.
- **Contract**: OpenAPI regenerated; generated clients fresh; manifest schema published with test vectors.
- **End-to-end (Playwright)**: wizard denied or hidden in V1; in a test profile, create, download and verify an export, then tamper the artifact and see the break message.
- **Device**: not applicable.
- **Load/performance**: append throughput and verification of 100,000 facts within budget; export streaming without memory growth.
- **Security**: unauthorized support read/export, IDOR across tenants, injection into fact text, checkpoint forgery, timing of denials.
- **Coverage and mutation**: gate 99/99/99/81 not lowered; mutation proofs for each tamper class detector and for the disclosure denial.
- **Gates**: `bash scripts/ci-local-gates.sh`; `node scripts/canonical-backend-verification.mjs run` then `check`; `docker info` first.

## DevSecOps & Supply Chain

- **STRIDE**: Spoofing (forged actor), Tampering (fact edits, checkpoint forgery), Repudiation (the primary risk this feature mitigates), Information disclosure (export content, error messages), Denial of service (huge exports, verification load), Elevation of privilege (support or admin bypass).
- **OWASP mapping**: API1 and API5 (object and function authorization), API3 (property exposure via redaction), API4 (resource limits), API6 (sensitive flows: bulk disclosure), API9 (inventory: exports and verify routes documented); ASVS V7 (logging and error handling), V8 (data protection), V4, V6 (cryptography for hashes and signatures).
- **SAST/semgrep**: rules for direct `audit_logs` updates or deletes, unchecked audit write results, and logging of audit payloads.
- **Secrets**: checkpoint signing keys in an owner-bound secret store, never in code or exports; rotation per feature 80.
- **Dependencies**: use Node `crypto` primitives; any signing library needs licence, maintenance and CVE review and a lockfile change.
- **SBOM/release**: migrations, verifier and manifest schema ship in the signed artifact; verification tool versioned with the manifest schema.
- **Least privilege**: application role insert/select only; purge role separate; verifier read-only; checkpoint writer minimal.

## Code Quality & Consistency

- **Layering**: controller to service to helper; chain and manifest logic is pure in `graph-security-audit-policy-helper.ts`; `AuditService` stays under 200 lines by extracting `*.helper.ts` files declared in the write paths.
- **Errors**: registered codes `AUDIT_INTEGRITY_BREAK`, `AUDIT_EXPORT_NOT_AUTHORIZED`, `AUDIT_EXPORT_PARTIAL`, `AUDIT_SNAPSHOT_EXPIRED`; denial responses are identity-opaque. Code names in this spec are working labels; each MUST be registered in `backend/src/common/errors/error-codes.ts` following its existing `DOMAIN.CATEGORY.SPECIFIC` convention (for example `AUTH.TOKEN.EXPIRED`), and the generated clients must pick them up.
- **Reuse (named)**: `AuditService`, `CreateAuditLogDto`, the shared `Roles`/guards, the export lifecycle pattern of feature 74, the key custody of feature 80; do not add a second audit writer.
- **Naming and caps**: snake_case tables, kebab-case files; service 200, controller 150.
- **Generated code**: untouched.
- **Consistency**: sequence/hash fields and event names align with the audit-core feature and `BP-AUDIT-INTEGRITY-001`.

## UX Content, Design System & Accessibility

- **Design system**: MUI v7 `DataGrid`-style table (existing portal table component), `Stepper`, `Alert`; portal tokens.
- **Information architecture**: Security, then Audit; tabs Search, Exports, Verify, Access grants.
- **Copy**: "This export contains audit records for <scope> from <date> to <date>. Once delivered, copies cannot be recalled." ; "Verification failed at record <n>: a record was changed." ; "You do not have access to this information." for denials (no hint of existence).
- **Localisation/RTL**: message catalogues; machine terms (sequence, hash) stay unlocalised; logical CSS; English only in V1.
- **Responsive/low-bandwidth**: table collapses to cards under 600 px; exports not previewed; paging at 100.
- **WCAG 2.2 AA tests**: axe, keyboard-complete wizard, aria-live for verification result, text status, contrast and target sizes; manual screen-reader evidence.

## Compliance & Data Governance

- **Data classes**: audit facts (confidential), actor and learner identifiers within facts (personal), IP and user agent (personal; pseudonymized), checkpoints (internal).
- **Lawful basis and consent**: security, accountability and legal obligation bases set by counsel (LB-08); no learner consent is needed for the audit trail, but disclosure to third parties needs a lawful basis recorded with the export purpose.
- **Retention and deletion**: retention and legal hold per the legal matrix; erasure requests are honoured by pseudonymization and policy purge with tombstones, never by silently deleting a chain link.
- **Subject access/export**: a data-subject access request about audit data follows the rights process with redaction of other subjects.
- **Cross-border transfer**: exports delivered to a recipient abroad need a recorded transfer basis; checkpoint storage region follows hosting decisions (LB-28).
- **Processor obligations**: checkpoint storage and any signing service are processors listed in the register.
- **Audit trail**: the audit of access to audit, by a separate authority, is itself retained and verified.

## Documentation & Support

- **API docs**: Swagger for every endpoint; manifest schema and verification algorithm published with test vectors.
- **Guides**: administrator guide "Exporting audit evidence" (only where enabled) and a verification guide for auditors; plain explanation of what tamper evidence does and does not prove.
- **Runbooks**: integrity break response, restore and re-verify, key rotation, exceptional access, legal hold.
- **Release notes**: audit export is not available in the controlled first-school release; audit write and search are.
- **Training/support**: support never receives raw payloads; escalation route for integrity alerts.

## Blueprint Reconciliation

Blueprint span: `BP-SPAN-0676` (candidate `BP-CAND-0432`, accepted), the source of `BP-AUDIT-EXPORT-001` and its Blueprint AC `BP-BLUEPRINT-0432-R02-AC-001`; the register row's source references are `BLUEPRINT.md` sections 14.6 and 15.7 to 15.8. `BP-AUDIT-EXPORT-001` is an `ATOMIC_REQUIREMENT` with parent `BP-AUDIT-001`; disposition `APPROVED_REQUIREMENT` is a preparer label inside the unreviewed seed.

| # | Blueprint statement | Conflicts with | Resolution |
|---|---------------------|----------------|------------|
| 1 | BP-SPAN-0676: audit events minimize or pseudonymize IP, user agent and personal data | `audit_logs` stores raw `ip_address` (inet) and `user_agent` | RESOLVED by migration steps 2 and 6; retention values OPEN. Decision id: LB-08 |
| 2 | BP-SPAN-0676: integrity, availability, retention/legal hold, backup/restore and tamper evidence are tested, not implied by "durable" | Current audit table has no sequence, hash or immutability, and `log()` is fire-and-forget | RESOLVED by FR-004 to FR-008 and the migration; the atomicity gap for write paths is owned by `BP-AUDIT-WRITE-001` (audit-core feature) |
| 3 | BP-SPAN-0676: search/export access is itself purpose-bound and audited | `AuditController` exposes only a client-writable `POST /audit-logs`; no search route is documented | RESOLVED: FR-010 and FR-011; search route belongs to `BP-AUDIT-SEARCH-001` |
| 4 | Release profile lists `BP-AUDIT-SEARCH-001` in list A and `BP-AUDIT-EXPORT-001` in list C | The BLUEPRINT AC pairs a single tamper scenario with both search (R01) and export (R02) owners | RESOLVED: R01 belongs to the search feature; R02 to this feature; the shared tamper test fixture is reused |
| 5 | The ac_map pairs the register's own `BP-AUDIT-EXPORT-AC-001` (table row text) with `BP-BLUEPRINT-0432-R02-AC-001` | `PRODUCT_SPEC.md` gives the first only as a table row, not a heading section | RESOLVED: both are cited by id in the scenarios and the coverage map |
| 6 | `BP-AUDIT-INTEGRITY-001` says correction adds a linked fact | The `audit_logs` model carries mutable `status` and `updated_at` columns and no revoke of update/delete (no code path updates rows today, but nothing prevents it) | RESOLVED: columns retained as read-only until contract; corrections become linked facts; update/delete revoked from application roles |
| 7 | BP-SPAN-0676 and the AC: "read/export as an unauthorized support principal ... both disclosure paths deny" | Audit rows are already readable through the tenant settings audit-log read and the platform audit-log routes, which sit outside the declared D3/D4 write paths | OPEN: extend write paths to `backend/src/settings/audit-logs-read.helper.ts`, `backend/src/platform/platform-audit-*`, `backend/src/security/security-events.controller.ts` and `backend/src/security/security-audit-log-page.helper.ts` (FR-011, FR-013). Decision id: graph scope extension (engineering lead) |

## Acceptance Criteria (Gherkin)

### US-78.1 — Verifiable audit evidence snapshot

#### Scenario: Audit evidence snapshot verifies integrity and detects alteration or truncation across restore (BP-AUDIT-EXPORT-AC-001)
*   **Given** an authorized requester exports an audit evidence snapshot for a stated retention or legal-hold purpose
*   **When** the artifact and the live store are verified, then the database is restored from backup, then one fact is altered or the tail is truncated
*   **Then** the stable cohort, redaction, scope and chain/checkpoint evidence verify before the alteration and after the restore
*   **And** the `BP-EXPORT-001` lifecycle (limits, expiry, recipient confirmation, irreversible warning, disclosure receipt) is satisfied
*   **And** verification after alteration or truncation fails and reports the first break location and class

### US-78.2 — Tampering is detected and disclosure is denied to unauthorized support

#### Scenario: A mutated audit event is detected and unauthorized support read and export are denied without leakage (BP-BLUEPRINT-0432-R02-AC-001)
*   **Given** one retained audit event has been mutated
*   **When** an unauthorized support principal reads it and attempts to export it
*   **Then** the tampering is detected and alerted
*   **And** both disclosure paths are denied with an identity-opaque error
*   **And** no response, log line or error contains payload content, resource names or counts

---

## Test Coverage Map

All rows below are generated from the ac_map of each graph task; D1 rows use the specification trace, D2 rows the pure policy helper spec, D3 rows the audit and logs modules, D4 rows the API surface and D5 rows the acceptance spec.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| Audit evidence snapshot verifies integrity and detects alteration or truncation across restore | PRODUCT-D1-BPB-SECURITY-AUDIT | BP-AUDIT-EXPORT-001 | BP-AUDIT-EXPORT-AC-001 | `SPEC-CASE requirement-trace` |
| A mutated audit event is detected and unauthorized support read and export are denied without leakage | PRODUCT-D1-BPB-SECURITY-AUDIT | BP-AUDIT-EXPORT-001 | BP-BLUEPRINT-0432-R02-AC-001 | `SPEC-CASE requirement-trace` |
| Audit evidence snapshot verifies integrity and detects alteration or truncation across restore | PRODUCT-D2-BPB-SECURITY-AUDIT | BP-AUDIT-EXPORT-001 | BP-AUDIT-EXPORT-AC-001 | `JEST-CASE backend/src/common/graph-security-audit-policy-helper.spec.ts::securityAuditPolicy BP-AUDIT-EXPORT-AC-001 Audit evidence snapshot verifies integrity and detects alteration or truncation across restore` |
| A mutated audit event is detected and unauthorized support read and export are denied without leakage | PRODUCT-D2-BPB-SECURITY-AUDIT | BP-AUDIT-EXPORT-001 | BP-BLUEPRINT-0432-R02-AC-001 | `JEST-CASE backend/src/common/graph-security-audit-policy-helper.spec.ts::securityAuditPolicy BP-BLUEPRINT-0432-R02-AC-001 A mutated audit event is detected and unauthorized support read and export are denied without leakage` |
| Audit evidence snapshot verifies integrity and detects alteration or truncation across restore | PRODUCT-D3-BPB-SECURITY-AUDIT | BP-AUDIT-EXPORT-001 | BP-AUDIT-EXPORT-AC-001 | `JEST-CASE backend/src/audit/audit.service.spec.ts::AuditService exportSnapshot verifies the hash chain and checkpoint, keeps a stable cohort and detects alteration or truncation after a restore` |
| A mutated audit event is detected and unauthorized support read and export are denied without leakage | PRODUCT-D3-BPB-SECURITY-AUDIT | BP-AUDIT-EXPORT-001 | BP-BLUEPRINT-0432-R02-AC-001 | `JEST-CASE backend/src/audit/audit.service.spec.ts::AuditService detects a mutated retained audit event and denies unauthorized support read and export without payload leakage` |
| Audit evidence snapshot verifies integrity and detects alteration or truncation across restore | PRODUCT-D4-BPB-SECURITY-AUDIT | BP-AUDIT-EXPORT-001 | BP-AUDIT-EXPORT-AC-001 | `JEST-CASE backend/src/audit/audit.controller.spec.ts::AuditController exports a stable redacted cohort under the export lifecycle and records the disclosure receipt before granting bytes` |
| A mutated audit event is detected and unauthorized support read and export are denied without leakage | PRODUCT-D4-BPB-SECURITY-AUDIT | BP-AUDIT-EXPORT-001 | BP-BLUEPRINT-0432-R02-AC-001 | `JEST-CASE backend/src/audit/audit.controller.spec.ts::AuditController denies an unauthorized support principal both the audit read and the evidence export with an identity-opaque error and no payload leakage` |
| Audit evidence snapshot verifies integrity and detects alteration or truncation across restore | PRODUCT-D5-BPB-SECURITY-AUDIT | BP-AUDIT-EXPORT-001 | BP-AUDIT-EXPORT-AC-001 | `JEST-CASE backend/src/common/graph-security-audit-acceptance.spec.ts::security audit acceptance BP-AUDIT-EXPORT-AC-001 Audit evidence snapshot verifies integrity and detects alteration or truncation across restore` |
| A mutated audit event is detected and unauthorized support read and export are denied without leakage | PRODUCT-D5-BPB-SECURITY-AUDIT | BP-AUDIT-EXPORT-001 | BP-BLUEPRINT-0432-R02-AC-001 | `JEST-CASE backend/src/common/graph-security-audit-acceptance.spec.ts::security audit acceptance BP-BLUEPRINT-0432-R02-AC-001 A mutated audit event is detected and unauthorized support read and export are denied without leakage` |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 78 from @features/feature-78-security-audit.md on branch `feature/78-security-audit`.

Follow layer order: D2 pure policy helper (backend/src/common/graph-security-audit-policy-helper.ts + spec, with the recorded chain/checkpoint threat model) -> D3 audit and logs modules -> D4 API contract, DTOs and OpenAPI -> D5 acceptance spec.
Map every Gherkin scenario in the Test Coverage Map to its anchor; make each anchor exist and pass in its canonical check (Docker-backed backend battery; run then check `node scripts/canonical-backend-verification.mjs`).
Rules: append-only facts, sequence/hash chain with independent checkpoints, stable snapshot cohort, redaction versioned in the manifest, disclosure receipt before bytes, support denial identity-opaque, client telemetry never chained as authoritative, tenant and school predicates on every statement, DTO + Swagger, expand/contract migrations only, no hand-edited generated clients.
Do not enable audit export for FIRST_SCHOOL_PORTAL_V1; do not implement behavior not in this spec.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-SECURITY-AUDIT.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-SECURITY-AUDIT`: `backend/src/audit/security-audit.controller.ts`, `backend/src/audit/security-audit.helper.ts`, `backend/src/audit/dto/security-audit.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check (D1 to D5 rows of the Test Coverage Map)
- [ ] migrations applied and reversible (through step 4); OpenAPI + generated TypeScript and Dart clients regenerated and fresh
- [ ] isolation / authorization negative tests pass (other tenant, other school, unauthorized support)
- [ ] UX states (loading, empty, error, denied, offline) + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated (export disabled in V1)
- [ ] eight-case tamper matrix and restore simulation pass with mutation proofs
- [ ] every existing audit-read path (settings, platform) denies unauthorized support (FR-013), or the write-path extension is recorded as decided
- [ ] raw IP and user-agent columns retired or pseudonymized per the LB-08 decision; update/delete revoked from application roles
- [ ] platform (null-tenant) facts are chained under `chain_scope = platform` and verified like tenant chains; `security_audit_events` and `POST /audit-logs` rows are never exported as authoritative facts (labelled `CLIENT_ASSERTED` or excluded)
- [ ] partial snapshots answer 200 with `completeness: PARTIAL` (never 206); export bounds, expiry and provisional rate limits enforced with shared fail-closed counters

---

## Out of Scope

- Audit write atomicity for protected mutations and the search route (audit-core feature, `BP-AUDIT-WRITE-001`, `BP-AUDIT-SEARCH-001`).
- General exports and recipient verification ([feature-74-provider-data-exchange.md](feature-74-provider-data-exchange.md)).
- Key custody, secret rotation and checkpoint signing key lifecycle ([feature-80-security-keys-supply-chain.md](feature-80-security-keys-supply-chain.md)).
- Operational telemetry, product analytics and error-log pipelines (privacy/telemetry feature).
- Choosing the external checkpoint store, retention values and legal-hold policy (owner and counsel decisions).
- Native app screens.

## Release Status

| Row | FIRST_SCHOOL_PORTAL_V1 | Waiting on |
|-----|------------------------|------------|
| `BP-AUDIT-EXPORT-001` | Disabled (list C) | OWNER-EXPORT-001; OWNER-OPS-001; LB-08 retention |
| `BP-AUDIT-WRITE-001`, `BP-AUDIT-SEARCH-001` | List A, proposed ENABLED (draft, unapproved), delivered by the audit-core feature | Atomicity and integrity prerequisites |
| `BP-AUDIT-ATOMICITY-001`, `BP-AUDIT-INTEGRITY-001` | Control prerequisites, referenced and never enabled | LB-06 review of their pending cells |
| Post-launch | Evidence export, verification tool, exceptional support access | Owner decisions and checkpoint store |

**Activation blockers from the register (generated).** 1 of the 1 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? For `FIRST_SCHOOL_PORTAL_V1` the outcome is that audit export is unreachable and the tamper-evidence foundations (chain, checkpoints, immutability, pseudonymization) are in place and observed healthy; PRODUCTION-COMPLETE means those signals are healthy through the observation window, not that an export is offered.

### 1. Specification integrity

- **Evidence this spec is the correct, current, complete-enough expression**: it covers both D1 ac_map entries from verbatim BP-SPAN-0676, the `BP-AUDIT-ATOMICITY-001`, `BP-AUDIT-INTEGRITY-001`, `BP-AUDIT-AC-001` and `BP-EXPORT-DOWNLOAD-001` texts in `PRODUCT_SPEC.md`, the release profile (export disabled, write/search enabled), OWNER-OPS-001 and the live code facts about `audit_logs`, `AuditService` and `AuditController`. Every conflict is resolved or has an OPEN decision id.
- **Falsifiers**: an owner decision that audit export is needed for the first school (then it is a launch dependency); a chain design that cannot detect tail truncation without an external store the owner will not fund; an independent review finding that pre-chain history must be treated as untrusted evidence rather than labelled; counsel requiring erasure of audit data that the chain cannot accommodate without tombstones.

### 2. Implementation conformance

| Requirement | Acceptance criterion | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|-------------|----------------------|----------|-------------------------|----------------------|-------------------|------------------|
| BP-AUDIT-EXPORT-001 | BP-AUDIT-EXPORT-AC-001 | Snapshot, manifest, lifecycle (FR-001 to FR-007) | D2 helper; D3 audit service; D4 audit controller | Tamper matrix, restore simulation, mutation proofs | `audit_verify_total`, `audit_integrity_break_total`, `audit_checkpoint_age_seconds` | Freeze exports, forensic restore, re-verify |
| BP-AUDIT-EXPORT-001 | BP-BLUEPRINT-0432-R02-AC-001 | Detection and denial (FR-008 to FR-011) | D3 audit/logs; D4 audit controller | Unauthorized-support test, payload-leak scan | `audit_disclosure_denied_total`, integrity alert | Revoke grants, incident process |

Detected by the signals and CI gates; contained by the release-profile gate, `audit.export` flag, per-tenant export block and global kill switch; reversed by disabling flags and keeping additive chain columns.

### 3. Completion path

- **IMPLEMENTED**: both scenarios' D2 to D5 anchors exist as code.
- **VERIFIED**: anchors pass in the canonical battery on the exact tree, including the restore simulation and mutation proofs.
- **CODE-CONVERGED**: frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H.
- **RELEASE-READY**: artifact, expand/contract migrations, checkpoint store configuration, runbooks and security evidence ready.
- **PRODUCTION-COMPLETE**: deployed; chain appending and checkpoints healthy; export routes verified denied; verifier clean through the 28-day observation window counted from S3 (OWNER_DECISIONS_2026-10-07); follow-ups owned.
- **FIXED-NOT-LIVE** owner actions to name: provisioning of the external checkpoint store and signing key (operations owner, feature 80); the migration backfill window on the target database (LB-31); LB-08 retention and pseudonymization decisions. None may be reported closed until recorded.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
