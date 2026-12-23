# Feature: Private File Lifecycle Hardening and Generated-Document Issuance

**Feature ID:** 54
**BrightPath feature:** BPB-API-FILE-ISSUANCE
**Branch pattern:** `feature/54-api-file-issuance`
**Status:** Draft
**Created:** 2026-10-09
**Input:** No legacy upload or public-URL path can bypass the private file lifecycle, a verified upload is promoted to an immutable version the upload capability cannot touch before it is scanned or attached, and an issued document is a backend-generated, content-addressed projection that no upload or scan status can create
**Graph tasks:** PRODUCT-D1-BPB-API-FILE-ISSUANCE (spec) · PRODUCT-D2..D5-BPB-API-FILE-ISSUANCE (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-15](feature-15-durable-process.md) `PRODUCT-D3-BPA-DURABLE-PROCESS` (before this feature's D4/D5); [feature-26](feature-26-native-session-custody.md) `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY` (before this feature's D4/D5); [feature-52](feature-52-api-cohort-export.md) `PRODUCT-D3-BPB-API-COHORT-EXPORT` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [Feature 51 — API Authority](feature-51-api-authority.md), [Feature 53 — API DTO Strictness](feature-53-api-dto-errors.md) and [Feature 56 — API Replay](feature-56-api-replay.md) (file transfer is a replay class); the D3-FILE quarantine and scan work; [Feature 52 — API Cohort and Export](feature-52-api-cohort-export.md) shares the content-addressed artifact store
**Related:** PRODUCT_SPEC `BP-BLUEPRINT-0399-001`, `BP-BLUEPRINT-0402-IMMUTABLE-001`, `BP-BLUEPRINT-0405-001` and their acceptance criteria; BLUEPRINT.md 14.7 and Chapter 2 file custody; `BP-FILE-AC-001`; OWNER-FILE-001, D3-FILE-FORMATS and D3-FILE-BACKFILL (all DECIDED 2026-10-07: no private file operations in release 1); OWNER-EXPORT-001; INV-STORAGE-001, INV-STORAGE-002, INV-STORAGE-003; ADR-005 and ADR-006

---

## User Stories

### US-54.1: Legacy upload and public-URL paths are closed
**As a** security reviewer and platform owner  
**I want to** every legacy multipart or public-URL publication handler (`/storage` upload, signed-URL and download, assignment, LMS and document uploads) to be unable to publish bytes outside reservation, quarantine, scan and attachment  
**So that** hiding an old screen never leaves a working back door to world-readable bytes

**Priority:** P1  
**Independent test:** Call each legacy multipart or public-URL publication path directly with a valid session; none stores usable bytes, returns a public URL or attaches a file, and each answers with a typed profile-disabled or lifecycle-required outcome  
**Acceptance scenarios:** see ### US-54.1 under Acceptance Criteria

### US-54.2: A verified upload cannot be swapped by a live staging capability
**As a** school administrator who attaches files  
**I want to** the exact verified bytes to be promoted to an immutable destination the staging capability cannot write, and scan and attachment to use only that promoted version  
**So that** replaying or overwriting the upload capability after confirmation can never change what is scanned, attached or read

**Priority:** P1  
**Independent test:** Confirm an upload, then replay and overwrite the still-live staging capability before promotion, during promotion and after scan; the attached bytes are the originally verified digest or the object stays quarantined with a conflict identity  
**Acceptance scenarios:** see ### US-54.2 under Acceptance Criteria

### US-54.3: Issued documents are generated, versioned and content-addressed
**As a** registrar, parent or regulator relying on an official document  
**I want to** a report, receipt or transcript to be issued only from a complete, frozen, authoritative source and to be either one source-bound version or a typed conflict  
**So that** no mixed-source or client-generated document can be issued, and an interrupted generation recovers visibly

**Priority:** P1  
**Independent test:** Change a source result during generation; observe one complete source-bound version or a typed conflict, never mixed bytes; interrupt before verification and observe visible state and age and a linked corrected issue on recovery  
**Acceptance scenarios:** see ### US-54.3 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0399-001): Every legacy multipart, public-URL or metadata-publication path (`POST /storage/upload`, `GET /storage/download`, `POST /storage/signed-url`, assignment file uploads, LMS material uploads, document uploads, and any `getPublicUrl` result) MUST be removed from the permitted private lifecycle: called directly it MUST NOT store usable bytes, MUST NOT return a world-readable URL and MUST NOT attach a file, whether or not its UI is hidden.
- **FR-002** (BP-BLUEPRINT-0399-001): Until a path is migrated to the lifecycle it MUST fail closed behind the release-admission boundary with a typed profile-disabled outcome; it MUST NOT be re-enabled by a feature flag, and its buckets MUST be private.
- **FR-003** (BP-BLUEPRINT-0399-001): The only permitted private-ingest protocol is reservation, exact byte transfer, confirmation into quarantine, separately authorized scan, then separately authorized attachment of the exact `USABLE` object; clients never choose or construct object paths, never receive service credentials and never persist an authorization-bearing URL.
- **FR-004** (BP-BLUEPRINT-0402-IMMUTABLE-001): Confirmation MUST verify the reservation, exact provider object and version, received byte count, detected type/signature and digest, MUST consume the reservation atomically and MUST move the object only to `QUARANTINED`; it MUST NOT scan, mark usable, publish or attach.
- **FR-005** (BP-BLUEPRINT-0402-IMMUTABLE-001): The verified version and digest MUST be promoted to an immutable destination (a distinct path or bucket the staging capability has no write grant on), or provider-enforced write-once semantics MUST be proven with retained evidence, or the object MUST remain quarantined; an issued staging upload capability MUST be treated as replayable until its expiry.
- **FR-006** (BP-BLUEPRINT-0402-IMMUTABLE-001): Scan and attachment MUST read only the promoted exact version and digest; if the digest of the promoted bytes differs from the verified digest, or promotion is ambiguous, the object MUST stay quarantined with an explicit conflict/reconciliation identity and no mutable staging version may become usable.
- **FR-007** (BP-BLUEPRINT-0402-IMMUTABLE-001): The version the application reads or attaches after scan MUST be byte-identical to the verified bytes even if the staging capability is replayed and overwritten after scan (`BP-BLUEPRINT-0402-AC-001`).
- **FR-008** (BP-BLUEPRINT-0405-001): Documents such as reports, receipts and transcripts MUST be generated by the backend as versioned, content-addressed projections of authoritative sources; client-side PDF generation is never the issuance authority.
- **FR-009** (BP-BLUEPRINT-0405-001): Issuance MUST bind one complete frozen source set (source digest, template, locale, hash); a source change during generation MUST yield either one complete source-bound version or a typed conflict, never mixed-source bytes, and a correction MUST produce a linked issue that retains the prior artifact.
- **FR-010** (BP-BLUEPRINT-0405-001): Generation, verification and issuance MUST be distinct, observable states with age (`REQUESTED`, `SOURCE_FROZEN`, `GENERATING`, `VERIFIED`, `ISSUED`, plus typed `CONFLICT`/`FAILED`); an interruption before verification issues nothing and recovers by retrying the same frozen generation or producing a linked corrected issue.
- **FR-011** (BP-BLUEPRINT-0405-001): No upload, quarantine or scan status (including `USABLE`) MAY establish issuance or issuer authority, and a generated document MUST NOT acquire truth merely because an object-store upload or scan succeeded.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0399-001`, `BP-BLUEPRINT-0402-IMMUTABLE-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0405-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- Release 1 (FIRST_SCHOOL_PORTAL_V1) has no private file operations: OWNER-FILE-001 is DECIDED as "no uploads, downloads, attachments or exports", every `BP-FILE-*` row is disabled and absent from the build, and the legacy-row backfill is not written (D3-FILE-BACKFILL). This feature is therefore non-activating; it specifies and proves the hardening that must exist before any later profile enables a file operation.
- Hard re-entry gate recorded by D3-FILE-BACKFILL: before any file read or attach operation is enabled, legacy rows labelled `legacy-preinspection-unscanned` are reset to `quarantined`, the inspection sweep is drained, rejects are purged and a reviewed pre-binding backfill is applied by the owner. This feature does not weaken that gate.
- Allowed formats and sizes (assignments pdf/jpeg/png/webp/gif/doc/docx/xlsx/pptx up to 50 MB; documents and course materials pdf/jpeg/png up to 25 MB) stay the unactivated default ceiling and are not widened here (D3-FILE-FORMATS). No scanner provider is named; the `sig-v1` byte-signature and script inspection is not malware scanning.
- The upload-intent table (`file_upload_intents`) is a pending migration in the live repository (cases are tagged "PENDING MIGRATION — NOT DEPLOYED"); this feature does not claim it is deployed.
- Assignment, LMS and document upload handlers live in their own modules; their removal or migration is verified here only through the shared lifecycle contract and is implemented by the owning module features, while `/storage` and `/files` are implemented here.
- Generated-document producers (report cards, transcripts, payslips) belong to their domain features; this feature supplies the shared content-addressed artifact record and the issuance state rules they call. Exports use the BP-EXPORT-001 lifecycle in Feature 52.

## Edge Cases

- Legacy `POST /storage/upload` called with a valid session and a valid file while its UI is hidden: no bytes become usable, no public URL is returned.
- `getPublicUrl` result persisted in an old row: the row is treated as legacy, never served, and is not rewritten into a public link.
- Staging capability replayed after confirmation but before promotion; replayed during promotion; replayed after scan: three distinct tests.
- Promoted digest differs from the verified digest (provider race): object stays quarantined with a conflict identity.
- Promotion succeeds but the response is lost: retry observes the same promoted version (idempotent), no second copy.
- Scan outage or timeout: object remains quarantined; scan never defaults to usable.
- Reservation expired or consumed by another caller: confirmation refused; a path never issued to this caller is refused.
- Source result changes exactly while generation reads it: typed conflict, no partial document.
- Generation killed after `GENERATING` and before `VERIFIED`: age signal rises; no document is visible as issued.
- A user uploads a PDF that looks like an official report: it reaches at most `USABLE` as an upload and is never an issued document.
- Tombstoned path (administrator-deleted bytes) re-confirmed: refused, not resurrected.

## Success Criteria

- **SC-001**: Every legacy publication path in `storage`, `assignments`, `lms` and `content` is called directly in a test and none stores usable bytes, returns a public URL or attaches a file (count of legacy handlers enumerated from the controller graph, non-vacuous).
- **SC-002**: In 100% of replay/overwrite tests (before, during and after promotion and after scan) the attached bytes equal the originally verified digest or the object remains quarantined with a conflict identity.
- **SC-003**: No object reaches scan or attach from a mutable staging path; static check and runtime test agree.
- **SC-004**: A source change during generation never yields mixed-source bytes (1,000 seeded interleavings): one complete version or a typed conflict.
- **SC-005**: An interrupted generation exposes state and age and recovers to the original verified artifact or a linked corrected issue; nothing partial is issued.
- **SC-006**: No `USABLE` upload can be listed, read or verified as an issued document.
- **SC-007**: Reverting any one guard (legacy denial, atomic confirmation, promotion digest check, scan-reads-promoted-only, issuance-state rule) fails at least one anchor (mutation proof).

---

## Data Ownership & Isolation

Files and issued documents are tenant data; capability possession is never authority.

| Rule | Requirement |
|------|-------------|
| **Scope on every query** | Reservation, confirmation, scan, attach, read, promote, cleanup and issuance queries predicate tenant and the applicable school/resource (and the owning learner or record) inside the database call; Prisma runs as service_role and bypasses RLS. |
| **Opaque paths** | The server assigns the object path; it embeds no tenant-guessable structure that a client could construct; a client-supplied path is rejected. |
| **Reservation binding** | A reservation is bound to caller, tenant, school/resource, purpose, category, expected size and type; confirmation by another caller or in another tenant is refused with the same outcome as an absent reservation. |
| **Separate authorities** | Reserve, confirm, scan, attach, read and clean up are separate capabilities; holding one never implies another. A scan worker identity cannot attach; an attach cannot scan. |
| **Read authority** | Download revalidates current authority and object version for every read; a bounded one-purpose read capability or a proxy applies, and previously delivered bytes cannot be recalled. |
| **Issued documents** | Issuance is a distinct authority from file upload; an issuer identity and key bind the exact bytes; a recipient capability is purpose- and recipient-bound (Feature 52). |
| **Denial logging** | Denials log without paths, filenames or protected identifiers. |

---

## Key Entities

- **File reservation (upload intent)**: short-lived, caller/tenant/resource/purpose-bound permission to transfer an exact object.
- **Staging object**: the bytes written by the client through the one-purpose capability; mutable until expiry.
- **Verified version**: provider object version with received byte count, detected type/signature and digest at confirmation.
- **Promoted immutable version**: the verified bytes copied to an address the staging capability cannot write.
- **File state**: `RESERVED`, `QUARANTINED`, `SCAN_PENDING`, `USABLE`, `REJECTED`, `EXPIRED`, `CLEANUP_PENDING`, `PURGED`, plus `CONFLICT` (ambiguity or digest mismatch).
- **Attachment**: authorized link of exactly one `USABLE` object to exactly one record.
- **Issued document**: backend-generated, versioned, content-addressed artifact with source digest, template, locale, hash, issuer identity and linked supersession.
- **Issuance state**: `REQUESTED`, `SOURCE_FROZEN`, `GENERATING`, `VERIFIED`, `ISSUED`, `CONFLICT`, `FAILED` with age.

---

## API Requirements

Existing routes in scope: `POST /files/upload-url`, `POST /files/confirm`, `GET /files/:id`, `DELETE /files/:id`, `GET /internal/cron/file-purge`, and the legacy `POST /storage/upload`, `GET /storage/download`, `POST /storage/signed-url`. New or changed operations are named below; final catalogue ids are assigned by LB-09/LB-11.

| Method | Path (proposed) | Purpose | Notes |
|--------|-----------------|---------|-------|
| `POST` | `/files/reservations` (today `upload-url`) | Reserve an upload | DTO: category, purpose, resource, expected size/type; response: opaque reservation id and one-purpose transfer capability with expiry |
| `POST` | `/files/reservations/:id/confirm` (today `confirm`) | Confirm into `QUARANTINED` | Verifies reservation, version, byte count, type, digest; consumes reservation atomically; never scans or attaches |
| `POST` | `/files/:id/promote` (internal or job) | Promote verified version to the immutable destination | Idempotent by digest; ambiguity leaves `QUARANTINED` + conflict identity |
| `POST` | `/files/:id/scan` | Separately authorized scan | Reads the promoted version only |
| `POST` | `/files/:id/attach` | Separately authorized attach of the exact `USABLE` object | Records version/digest |
| `GET` | `/files/:id` | Metadata read | Scoped; no storage path in the response |
| `GET` | `/files/:id/content` | Authorized read | Proxy or bounded capability; revalidates authority |
| `DELETE` | `/files/:id` | Delete/tombstone | Tombstoned path can never be re-confirmed |
| `ANY` | `/storage/*` legacy | Closed | Typed profile-disabled outcome until migrated |

Responses are operation DTOs (Feature 53); errors are typed (for example `FILE.LIFECYCLE.REQUIRED`, `FILE.RESERVATION.INVALID`, `FILE.DIGEST.CONFLICT`, `FILE.QUARANTINED`, `DOCUMENT.SOURCE.CONFLICT`; names OPEN, LB-11). Pagination: file lists at most 100 per page, keyset, scoped before count. Idempotency: reserve, confirm, promote, scan, attach and issue are `FILE_TRANSFER` or `STATE_TRANSITION` replay classes (Feature 56); a repeated confirm returns the same result. Rate limits: uploads and reads carry their own abuse model (SECURITY_SPEC 1.2). Today `files.controller.ts` declares no `@Throttle` on `upload-url`/`confirm` and relies only on the global provisional throttlers, so each lifecycle route MUST declare an explicit named throttle keyed on the verified principal plus tenant (never the `X-BrightPath-Surface` header), with counters in the shared `PostgresThrottlerStorage` and a fail-closed outcome when the counter store is unavailable. Provisional planning values until the LB-33/LB-34 measurement is recorded in the enabling profile: reserve 10 per minute per principal and 200 per hour per tenant; confirm 10 per minute per principal; content read 60 per minute per principal; a per-tenant open-reservation quota of 50 and a per-tenant byte quota set by the enabling profile (a reservation that would exceed it is refused with a typed quota code before any capability is issued). Over-limit answers 429 with the typed envelope and `Retry-After`, without revealing whether the file exists. Expensive scan and generation are queued with per-tenant concurrency budgets (default 2 concurrent jobs per tenant). Authorization predicate: capability per step plus tenant/school/resource.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI) for later profiles; none is shown in V1 (files disabled).

- **Upload dialog**: choose file (allowed type and size shown before upload), progress, then states **Uploading**, **Checking** (quarantined/scanning), **Ready** (usable), **Rejected** with a plain reason; the user cannot attach a file that is not Ready. Retry resumes the same reservation only while it is valid.
- **States**: loading, empty ("No files yet"), error, offline (explicit; no local file queue in the portal), denied (reservation or read refused) are distinct. A **Conflict/needs review** state shows a reference id and no bytes.
- **Document issuance view** (registrar): list with issuance state and age; **Issue** disabled until the source is complete; a **Corrected issue** shows the link to the prior version.
- **Download**: an irreversible-boundary note ("Once downloaded, this file cannot be recalled") before first delivery.
- **Accessibility**: WCAG 2.2 AA; progress announced via live region; file input is keyboard operable; state not by color alone; 24 CSS px / 48dp targets.
- **Native**: file transfer on phones uses the same lifecycle with resumable behavior only when `API-FILE-002` is closed; until then single-request transfer with the custody blockers of Chapter 2.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migrations only (`supabase/migrations/YYYYMMDDHHMMSS_description.sql`), RLS enabled, `tenant_id` on every tenant-scoped table.

| Table / change | Fields and rules |
|----------------|------------------|
| `file_upload_intents` (pending in the repository) | id, tenant_id, school/resource id, caller id, purpose, category, expected size/type, expires_at, consumed_at; unique consume |
| `files` (extend) | state enum (adds `CONFLICT`), `staging_object_ref`, `verified_digest`, `verified_bytes`, `verified_version`, `promoted_object_ref` (immutable bucket/prefix), `promoted_digest`, `scan_policy_version`, `scan_result`, `attached_to`, tombstone fields; check `promoted_digest = verified_digest` before `SCAN_PENDING` |
| `issued_documents` (new) | id, tenant_id NOT NULL, organization_id NOT NULL (the ADR-006 leaf school), subject/record ref, purpose, state, source_digest, template_id/version, locale, artifact_digest, issuer_key_id, supersedes_id (FK to the same tenant's row), state_changed_at `@db.Timestamptz`; unique (tenant_id, purpose, source_digest, template_version); RLS enabled with tenant- and school-scoped SELECT policies for non-bypass roles and no client INSERT/UPDATE/DELETE policy; rows in `ISSUED` are immutable (a trigger refuses UPDATE of artifact_digest/source_digest; correction inserts a new row with `supersedes_id`) |
| Storage | Separate private buckets: staging (client-writable by capability) and issued/promoted (no client write grant); all buckets private; no `getPublicUrl` anywhere |
| Legacy rows | Label `legacy-preinspection-unscanned` remains; unreachable in release 1; reset to `quarantined` at the re-entry gate (D3-FILE-BACKFILL) |

Down-migrations drop only added columns/tables. Verify column types (`@db.Timestamptz`, byte counts as bigint) on the correct Prisma model. The cleanup/GC job may delete only rows and objects in `EXPIRED`/`REJECTED`/`CLEANUP_PENDING` for the owning tenant, with orphan reconciliation.

---

## Security, Privacy & Offline

| Threat | Control |
|--------|---------|
| Malicious or mismatched bytes | Signature/type check at confirm, scan policy version, quarantine by default |
| Staging capability replay/overwrite (TOCTOU) | Promote verified digest to immutable destination; scan/attach only promoted version |
| Public or guessable URL | No `getPublicUrl`, private buckets, opaque server-assigned paths |
| Cross-tenant read/confirm | Reservation binding, tenant/school predicate on every query, uniform non-disclosing denial |
| Stored XSS via served content | Safe content type, forced attachment disposition, sanitized names |
| Scanner outage defaulting to usable | Outage leaves object quarantined |
| Mixed-source or forged official document | Frozen source digest, issuer key binds bytes, no client PDF authority |
| Delivered bytes recalled | Not claimed; UI and runbook state the irreversible boundary |

- **PII classes**: learner documents, IDs, medical or HR bytes are the highest-risk class; none is collected in V1. Filenames are personal data and are sanitized and not logged.
- **Audit events**: `file.reserved`, `file.confirmed`, `file.promoted`, `file.scanned`, `file.attached`, `file.read`, `file.deleted`, `file.conflict`, `document.source_frozen`, `document.verified`, `document.issued`, `document.conflict`; disclosure receipts commit before or atomically with granting a read capability.
- **Offline**: online-only. No offline file queue in the portal; native file transfer is a typed `FILE_TRANSFER` operation only after the native profile exists; a lost response retries the same reservation. Private signed file URLs are never cached or replayed (CLAUDE.md rule 6).

---

## Non-Functional Requirements

| Dimension | Requirement |
|-----------|-------------|
| Latency | Reserve and confirm each p95 under 400 ms server time; promotion, scan and generation are asynchronous jobs with a visible state, not request-bound. Budgets provisional until LB-33. |
| Data budget | Transfer sizes bounded by the category ceiling (not widened by this feature); the UI shows the allowed size before upload; progress is resumable only when `API-FILE-002` closes. On the constrained mobile profile (3G, 2-3 GB RAM Android) the client streams and never buffers a whole file in memory. |
| Scale | V1 has no files. For a later profile: up to 1,500 learners and 150 staff; per-tenant quota on reservations and bytes; GC and scan sweeps run in bounded batches (15-minute sweep, 10-minute stale claim are the recorded unactivated constants). |
| Availability, RPO, RTO | Object store and database must agree: an acknowledged confirmation is durable; a lost staging object is reported, not recreated; backups include files rows and promoted objects, and a restore never resurrects tombstoned or revoked objects or claims unsynced bytes recovered. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | Filenames preserved in any script but sanitized for storage and disposition; messages are keys plus safe text. |
| Accessibility | Upload and issuance states announced; keyboard operable; WCAG 2.2 AA. |
| Data retention | Retention per category and legal hold set by LB-08 (OPEN); `EXPIRED`/`REJECTED` objects are purged by the 15-minute sweep after the 10-minute stale-claim window and in every case within 24 h of entering that state (alerted above); issued documents retained per their legal schedule. |

---

## Observability & Operations

| Concern | Requirement |
|---------|-------------|
| Logs | Request id, route template, file state transition, outcome code; never filenames, paths, digests of personal files beyond opaque ids, or URLs. |
| Metrics | `file_state_total` by state, `file_quarantine_age_seconds`, `file_scan_pending_age_seconds`, `file_promotion_conflict_total`, `legacy_path_denied_total`, `document_issuance_age_seconds` by state, `document_source_conflict_total`. Bounded cardinality. |
| Alerts | Any promotion conflict (page); `file_quarantine_age_seconds` or `file_scan_pending_age_seconds` p99 above 3,600 s, or any `document_issuance_age_seconds` in `SOURCE_FROZEN`/`GENERATING` above 1,800 s (ticket, provisional until LB-33 measurement); `EXPIRED`/`REJECTED` objects older than 24 h not yet purged (ticket); (the stuck source-frozen/generating signal required by `BP-BLUEPRINT-0482-R01-AC-001`); any non-zero `legacy_path_denied_total` after the closure date indicates a client still calling an old path. |
| SLO impact | Time-to-`USABLE` and time-to-`ISSUED` objectives set from measurement (LB-33). |
| Audit | See Security; read disclosure receipts are retained before bytes are granted. |
| Runbook | "Object stuck in quarantine", "Promotion digest conflict", "Generation stuck", "Legacy path still called", and the irreversible-delivery statement for incident response. |
| Support tooling | Operator can view state and age by reference id and request a cleanup; no tool lists bytes or paths; no tool marks an object `USABLE` manually. |
| Verification evidence | Mutation proofs, the legacy-handler enumeration output, provider evidence for immutability (when selected), canonical battery receipt bound to the tree. |

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation | Recovery |
|---------|-----------|------------------------|------------------------------|----------|
| Network loss during transfer | Short byte count or timeout | "Upload interrupted" with retry on the same reservation while valid | Same reservation id; confirm is idempotent | Retry or re-reserve after expiry |
| Provider (storage) outage | Provider error | Unavailable state; nothing becomes usable | Reservation unchanged | Retry later; sweep reconciles |
| Partial write (staged but not confirmed) | Reservation expiry sweep | Not visible; later cleanup | Orphan reconciliation | Purge after expiry |
| Duplicate confirm | Consumed reservation | Same result as the first confirm | Idempotent re-confirmation for the original uploader | None |
| Concurrent staging overwrite | Digest mismatch at promotion/scan | "Needs review" with reference | Conflict identity; original verified digest preserved | Re-upload through a new reservation |
| Lost response on promote/scan/attach | Timeout | State polled; no duplicate | State transitions are compare-and-set | Poll status |
| Revoked access mid-flow | Read/attach recheck | Denied; previously delivered bytes cannot be recalled | Capability expiry/proxy cutoff at next boundary | Reissue under current authority |
| Scan outage | Scanner timeout | Stays "Checking" | Never defaults to usable | Sweep retries (bounded attempts) |
| Source changes during generation | Source digest mismatch at verification | "Source changed; reissue needed" | Typed conflict; prior artifact retained | Linked corrected issue |
| Generation killed | Age signal | State and age visible; nothing issued | Retry same frozen generation | Retry or corrected issue |
| Restore from backup | Restore check | Tombstones and revocations honoured | Rows and objects reconciled | Re-run orphan reconciliation |

---

## Rollout, Migration & Feature Flags

| Topic | Requirement |
|-------|-------------|
| Release-profile gating | Not enabled in FIRST_SCHOOL_PORTAL_V1 (list B disabled). A later profile enables file rows only after the re-entry gate (D3-FILE-BACKFILL), a named scanner policy and provider immutability evidence. |
| Migration order | Expand: add `files` columns and `issued_documents`, create staging and promoted buckets private; ship lifecycle routes; contract: remove legacy handlers and drop any public-URL columns. Reversible until the contract step. |
| Data import | None in V1. The onboarding roster enters by typed or pasted entry, not by file (LB-06-F01 Path 1). |
| Flags and kill switch | No flag may re-enable a legacy path. The kill switch is release admission (deny all file operations) plus bucket privacy. |
| Order of landing | D2 nonactivating policy (closed-path list, promotion rule, issuance states), D3 primitives in `files`/`storage`, D4 joined journey, D5 replay/overwrite and generation acceptance. |
| Rollback | Revert routes; objects and rows remain; the legacy handlers stay closed (rollback never reopens them). |
| Backfill | Not written for release 1; contingency per D3-FILE-BACKFILL if a legacy object is found reachable. |

---

## Dependencies, Risks & Open Questions

**Upstream.** Features 51, 53, 56; D3-FILE lifecycle work (quarantine, scan, `USABLE`); LB-08 retention and legal matrix; LB-32 backup and restore; `GRAPH-SETUP`, `BLUEPRINT-SEMANTICS`.

**Downstream.** [Feature 52](feature-52-api-cohort-export.md) (artifact store, retrieval capability), assignment, LMS, document, report-card and transcript features, roster import (later profile).

**Owner decisions.** OWNER-FILE-001, D3-FILE-FORMATS, D3-FILE-BACKFILL, D3-FILE-SCANNER (folded), OWNER-EXPORT-001 (all DECIDED 2026-10-07, not owner-signed), LB-06, LB-08.

| # | Risk | Mitigation |
|---|------|------------|
| R-1 | A legacy handler stays reachable after "hiding" | Enumerated closed-path test; SC-001 non-vacuity check |
| R-2 | Provider offers no write-once semantics | Promotion to an address the capability cannot write; otherwise stay quarantined |
| R-3 | Scanner is signature-only (`sig-v1`), claiming more than it proves | Documented as not malware scanning; no scanner named; uploads disabled in V1 |
| R-4 | Export and issued-document lifecycles drift | Shared artifact store, separate state machines, cross-reference tests with Feature 52 |
| R-5 | Public links persisted in old rows | Legacy rows labelled and unreachable; re-entry gate |

**Open questions.** (Each is now answered in "Decisions applied 2026-10-09" at the end of this section, which governs over any older open label or recommended default here; owner-only items stay open.) (0) OPEN — rate-limit, quota and age-alert values in API Requirements and Observability are provisional engineering defaults; owner: technical owner with the security owner, due with the LB-33/LB-34 staging measurement before any file row is enabled; recommended default: keep the stated values and lower, never raise, them if the false-positive budget allows. (1) Which immutability option the later profile selects, owner: security and operations owners, due before any file row is enabled. (2) Names for typed file/document codes (LB-11). (3) Whether `issued_documents` and the export record share a table (OWNER-EXPORT-001 follow-up). (4) PATH-GAP for module specs outside `files`/`storage`.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-MODULE-PATH-WIDEN** (DECIDED). Per-feature module and test paths outside the declared write sets (PATH-GAP items and 'amend graph write paths' questions): audit, academic, gdpr, hr, mentorship, platform, security/maintenance, attendance pages, sync, scripts/, .github/workflows, vercel.json, portal and Flutter test files. How are they admitted? **Decided value:** Same mechanism as STRUCT-CATALOGUE-REBIND but a separate, per-feature GRAPH-TASKS edit; it is NOT covered by the four-glob rebind and must not be reported as done. Each exact path is added to the owning D2-D5 task before that task starts. Defaults per feature where the spec offers an in-boundary alternative: 02 delivers assessment persistence under feature 01's footprint; 35 keeps manifests and bindings as signed content-addressed files (no table); 37 keeps principal/ anchors as shared-contract proof and records BP-BLUEPRINT-0249-R03, 0274-R04 and 0511-REPORT as unverified at module level; 45 hosts mentorship under backend/src/alumni/** until widened; 75 and 85 deliver pure policy and observe-only admission first; 77 wraps the academic/research-projects prototype through the university facade instead of widening into academic/. Paths to add: 01 backend/src/attendance/** and portal attendance pages; 04 lead route and reviewer screens; 07 clinical-* files and backend/src/sync/* (removal of clinic_visits from ALLOWED_SYNC_TABLES stays a feature 57 obligation); 15 backend/src/audit/** and storage modules; 17 backend/src/hr/** and pages/staff; 24 backend/src/academic/** and backend/src/gdpr/**; 33 backend/src/security/** and backend/src/maintenance/**; 36 platform slug/domain/deletion modules; 46 apps/portal/src/pages/alumni/ operator page; 49, 50, 51, 52, 53, 54, 55, 56 the named portal *.test.tsx and one Flutter widget test path per touched screen; 73 portal OAuth/Bearer files; 76 webhook processor, integrations-webhooks controller/service/DTO and the platform probe/SSRF guard; 78 settings/security/platform audit-read code; 80 scripts/, .github/workflows/, vercel.json and Flutter tests (workflow edits keep the protected-path rules).
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-34** (DECIDED-PENDING-EVIDENCE). Rate-limit calibration: every provisional per-operation throttle a spec introduces (04, 08, 24, 28, 29 FR-032, 44, 54, 59, 64, 68, 69 FR-012, 75, 84, 89) plus the live tiers. **Decided value:** Adopt each spec's stated value as the provisional planning value, implemented as a per-route @Throttle override read from configuration, on the shared PostgresThrottlerStorage across Vercel instances, fail-closed on counter-store failure, answering 429 with Retry-After and a neutral body. Live tiers stay short 5/1 s, medium 30/10 s, long 120/60 s. Calibration rule: after the LB-34 staging load run a value may be lowered freely and raised only by a recorded decision citing the measurement; final values are frozen in the release receipt. Named values: alumni writes 20/min per principal and 300/h per tenant (44); payroll 10/10/5 per principal per hour (29); LMS offline preload 10/h and renewals 30/h per principal (69); provider prompts 3 per payer per 10 min, 30 per tenant per min, payouts/mandates 10 per approver per hour (75); barcode lookups 60/min per principal (59). Evidence that changes it: the LB-34 staging load run (150 staff on one address, credential-stuffing test).
- **LB-11** (DECIDED). Error/identifier registry freeze and final typed code names (25 Q1, 41 c, 51 Q1, 54 Q2, 55 Q3, 56 Q2, 94 Q2). **Decided value:** Freeze the LB-11 registry skeleton at TRUST-R1 (2026-10-30) for list A operations: one registry in backend/src/common/errors/error-codes.ts, DOMAIN.CATEGORY.SPECIFIC names, statuses only from ERROR_STATUS_MAP, VALIDATION.FIELD_REQUIRED and VALIDATION.FIELD_INVALID reused, each entry with retryability and a reconcile instruction. Every SCREAMING_SNAKE or two-part code in a feature spec is a working label that feature 53 registers in that form when the operation is admitted; WORKFLOW.* codes (94) join the same registry, not a second one. Envelope field names follow API_DESIGN_SPEC identifiers (catalogue_operation_id, intent_id, request_id, idempotency_key, effect_id). Generated TypeScript and Dart projections are the only client source.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **OWNER-EXPORT-FILE-SUCCESSORS** (DECIDED). Successors to OWNER-EXPORT-001 and OWNER-FILE-001 (README), including 15 formats/scanner, 17 contract-proof classes, 23 digital resources, 33 Q7 incident attachments, 52 Q1/54 Q3 shared table, 54 Q1 immutability, 60 Q4 evidence types, 69 API-FILE-002, 73 scanner vendor, 74 Q1, 81 O-81-1. **Decided value:** No successor in release 1: no uploads, downloads, attachments, exports, report cards or tenant-facing /backup/* routes, all absent from the build. Evidence and provenance fields are typed references, not attachments (17 contract proof = typed reference class plus issuer and date; 33 incident evidence and 60 evidence = text plus typed references with custody events). A later profile may add files or exports only after (a) a named scanner/malware policy version or a written sig-v1-only risk acceptance, (b) D3-FILE ingestion finished, (c) the G-23 eTag check, (d) counsel-approved recipients and retention, and (e) its own LB-06 cells. Design for that later profile: one shared artifact store (bytes, digest, expiry, retrieval capability) with separate export and issued-document state machines referencing it (52/54); immutability by promotion to an address the issuing capability cannot write, otherwise the object stays quarantined (54 Q1); API-FILE-002 stays open for every profile until then (69). Report cards (Option B) are considered only under the OWNER-EXPORT-001 trigger.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

| Layer | What this feature requires |
|-------|----------------------------|
| Unit | Path safety, content-type and signature detection, state transitions (compare-and-set), digest comparison, issuance state rules, legacy-denial decorator. |
| Integration (real PostgreSQL + storage emulator) | Reserve-confirm-promote-scan-attach happy path; replay/overwrite at three points; reservation consumption race; tombstone refusal; cross-tenant confirm refusal; GC of expired objects. |
| Contract (OpenAPI / generated clients) | DTOs and typed errors for lifecycle routes; no response field carries a storage path or public URL; freshness gate green. |
| End-to-end (Playwright) | Upload dialog shows Uploading, Checking, Ready and Rejected; cannot attach unless Ready. Not anchorable (PATH-GAP). |
| Device (Flutter integration) | Native transfer states. Not anchorable (PATH-GAP); native profile disabled. |
| Load / performance | Reserve/confirm p95; scan sweep batch behavior at the per-tenant quota; memory use streaming a 50 MB file. |
| Security | Malicious/mismatched bytes, cross-caller and cross-tenant read/confirm, post-revocation access, expired and replayed capabilities, interrupted transfer, failed cleanup, lost confirmation response (`BP-FILE-AC-001`). |
| Mutation proof | Revert each of: legacy denial, atomic confirmation, promotion digest check, scan-reads-promoted-only, issuance-state rule; each must fail an anchor. |

**Gates that must pass:** backend tests with coverage 99/99/99/81, `tsc --noEmit`, lint 0/0, god-file caps (services at most 200 lines, controllers at most 150), `openapi-freshness`, `bash scripts/ci-local-gates.sh`, semgrep ratchet (add a rule forbidding `getPublicUrl` outside an allow-list that is empty), canonical battery (`docker info` first, then `node scripts/canonical-backend-verification.mjs run` and `check`). Edge functions are not touched (none deployed in R1).

---

## DevSecOps & Supply Chain

| STRIDE | Threat and control |
|--------|--------------------|
| Spoofing | Reservation bound to caller, tenant, resource; opaque paths; no client-chosen paths. |
| Tampering | Promotion to immutable version; digest compare; atomic confirm; issuance binds source digest and issuer key. |
| Repudiation | Append-only file and document audit facts; disclosure receipt before read capability. |
| Information disclosure | Private buckets, no `getPublicUrl`, forced attachment disposition, no path in responses, no filenames in logs. |
| Denial of service | Size ceilings, per-tenant quota, bounded scan/GC batches, rate limits on reserve/read. |
| Elevation of privilege | Separate reserve/confirm/scan/attach/read capabilities; scan worker cannot attach; no manual `USABLE`. |

**OWASP mapping.** API Top 10: API1 BOLA (cross-tenant file ids), API3 property level, API4 resource consumption (uploads), API8 misconfiguration (bucket privacy), API10 unsafe consumption (provider responses). ASVS V12 (files and resources), V8, V13.

**SAST/DAST/semgrep.** New rules: `getPublicUrl` forbidden; `FileInterceptor` only in the allow-listed lifecycle controller; client-supplied storage path forbidden in DTOs. Count never above `.semgrep-baseline`. DAST: upload fuzzing and ZIP/polyglot samples in staging (LB-34) when files are enabled.

**Secrets.** Storage service credentials stay server-side; transfer capabilities are short-lived, one-purpose and never persisted client-side; no keys in code. **Dependencies.** No new dependency; any scanner or PDF library needs licence, maintenance and CVE review and a lockfile entry before use. **SBOM / signed release.** Generated-document renderer and template versions are part of the artifact set (ADR-007, proposed). **Least privilege.** Separate storage roles for staging write, promoted write (backend only) and read; browsers get no grants.

---

## Code Quality & Consistency

- **Layering.** controller -> service (`files.service.ts`, `files-upload.service.ts`, `files-storage.service.ts`) -> helpers (`file-confirmation.helper.ts`, `path-safety.helper.ts`, `files-storage-gc.helper.ts`); promotion and issuance logic in new `-helper.ts` files to respect caps.
- **Error envelope.** Typed lifecycle codes via `DomainException`; legacy denial returns the shared profile-disabled code `RELEASE.OPERATION.DISABLED` (status fixed by feature 53, O-53-4 (decided 2026-10-09)); clients key on the code, not the status.
- **Reuse.** Existing: `files/*`, `storage/*`, `common/storage-object.ts`, `common/safe-content-type.ts`, `common/multer-limits.ts`, `files-cron.controller.ts`, `common/natural-key-lock.helper.ts`.
- **Naming.** States in upper snake case; buckets `staging`/`promoted`; spec files beside units.
- **File-size caps.** Services at most 200 lines, controllers at most 150; `files.service.ts` and `storage-files.service.ts` must not grow, extract instead.
- **Generated code.** OpenAPI and client projections only through pinned scripts.
- **Consistency with siblings.** Replay classes from [Feature 56](feature-56-api-replay.md); artifact and retrieval vocabulary from [Feature 52](feature-52-api-cohort-export.md); DTO style from [Feature 53](feature-53-api-dto-errors.md).

---

## UX Content, Design System & Accessibility

- **Components.** Portal (MUI v7): `Button` + hidden input, `LinearProgress` with text, `Chip` with text for states, `Alert` for rejection reason, `Dialog` for irreversible-download note; native: Material 3 equivalents.
- **Information architecture.** Files appear on the record they belong to; one consistent "Files" panel per record; issuance appears on the document owner's page with a version history.
- **Copy.** "Checking this file. It cannot be used until the check finishes." "This file was not accepted: it is not a supported type." "Once downloaded, this file cannot be recalled." No jargon such as quarantine in end-user copy.
- **Localisation and RTL.** Keyed copy, English only in V1 (and files disabled); filenames rendered with bidi isolation.
- **Responsive and low bandwidth.** Show allowed size and type before upload; no preview that downloads the whole file; resumable only when supported; compress nothing silently.
- **WCAG 2.2 AA checks.** Progress via `role="progressbar"` with values and live-region text, keyboard operable file input and drag-drop alternative (WCAG 2.5.7), contrast 4.5:1, targets 24 CSS px / 48dp, status not by color alone. Tested with axe and a screen-reader pass; automated anchors wait on PATH-GAP.

---

## Compliance & Data Governance

| Topic | Position |
|-------|----------|
| Data classes and minimisation | Highest-risk class (ID, medical, HR, learner work). None collected in V1. A later profile lists allowed categories; filenames minimised and sanitized. |
| Lawful basis and consent | Per category and recipient (LB-08, OPEN); minors' data needs guardian decisions not in V1. |
| Retention and deletion | Per category schedule and legal hold (LB-08); tombstones prevent resurrection; purge of expired and rejected objects; backups honour deletion. |
| Subject access / export | File bytes are in scope of rights requests handled manually through the school in V1 (list B, counsel); no self-service export. |
| Cross-border transfer | Storage region per LB-28 and the Supabase project; no additional transfer. |
| Processor obligations | Supabase storage as processor; no scanner subprocessor named (none approved). |
| Audit trail | Append-only lifecycle and disclosure receipts. |
| Links | LB-08, LB-28, LB-32, OWNER-FILE-001, OWNER-EXPORT-001. |

---

## Documentation & Support

- **API documentation.** Swagger for lifecycle routes with the reservation and capability semantics, typed errors and the irreversible-delivery note; legacy routes documented as closed.
- **Guides.** Developer guide "The private file lifecycle" (reserve, confirm, promote, scan, attach, read); registrar guide for issuance states.
- **Runbooks.** Quarantine stuck, promotion conflict, generation stuck, legacy path still called, incident wording on irreversible delivery.
- **Release notes.** State that release 1 has no uploads and no exports; list closed legacy routes.
- **Training and support.** Staff are told plainly that printing a screen is outside system control (OWNER-EXPORT-001); support never asks users to email documents.

---

## Blueprint Reconciliation

BLUEPRINT.md spans behind this feature: 14.7 "Files and documents" (`BP-CAND-0399` span `BP-SPAN-0627`, line 3196; `BP-CAND-0402` span `BP-SPAN-0630`, line 3209; `BP-CAND-0405` span `BP-SPAN-0633`, line 3223) and the surrounding private-ingest protocol. All three candidates are `ACCEPTED`; the requirements are `APPROVED_REQUIREMENT` under `FULL_SCOPE_PROPOSAL_UNAPPROVED`, all twelve profile cells `PENDING` (`BP-BLUEPRINT-0405-001` is an `ATOMIC_REQUIREMENT`).

| # | Blueprint statement | Counter-evidence or conflicting source | Resolution |
|---|---------------------|----------------------------------------|------------|
| 1 | Legacy `/storage`, assignment, LMS and document multipart handlers "remain activation blockers even if blanket release containment currently makes them unreachable" | Live code still has `POST /storage/upload`, `GET /storage/download`, `POST /storage/signed-url` and `getPublicUrl` use in `storage-files.service.ts`, `lms-materials-create.service.ts` and `content/documents.mapper.ts` | RESOLVED as a requirement (FR-001, FR-002); the live non-conformance is an OPEN blocker owned by the module features; V1 is unaffected because files are disabled (OWNER-FILE-001) |
| 2 | "Until retained provider evidence proves one-use/write-once semantics, treat an issued staging upload capability as replayable until expiry. The still-pending file/release decision must select and prove ... immutability, promotion ... or expiry plus unchanged-byte re-verification" | No provider evidence is retained; D3-FILE-FORMATS says no scanner/formats are activated | OPEN, decision OWNER-FILE-001 follow-up (later profile): select one of the three options and retain provider evidence. This spec requires promotion to an immutable destination as the default and treats the other two as acceptable only with retained evidence; until selected the object stays quarantined |
| 3 | Private-ingest says confirmation "never scans, marks usable, publishes or attaches" | `FilesUploadService`/confirm helper currently register a confirmed file; intents table pending migration | RESOLVED as a requirement (FR-004); implementation gap is D3 work |
| 4 | Documents are "backend-generated, versioned/content-addressed projections ... Client PDF generation is never the issuance authority" | `report.processor.ts` and portal report generators exist; OWNER-EXPORT-001 disables exports and report-card generation in R1 | RESOLVED as a requirement; R1 enables none of it (OWNER-EXPORT-001 Option A, J-C09 amendment). Report-card issue/reissue (`BP-REPORT-CARD-ISSUE-001`) stays in list B, disabled |
| 5 | PRODUCT_SPEC: a generated report/export "is not an upload and MUST use `BP-EXPORT-001`; it does not acquire truth, quarantine or malware-scan semantics merely by reusing an object store" | AC `BP-BLUEPRINT-0405-AC-001` says "No scan/quarantine status establishes issuance" | RESOLVED: consistent; the shared artifact store holds bytes only, state lives in issuance/export records (FR-011) |
| 6 | OWNER-EXPORT-001 original text said exit data return "is not an export row" | J-C09 amendment supersedes: exit return and deletion arrive only through the F12 increment | RESOLVED in favor of J-C09; out of scope here |
| 7 | PATH-GAP: D3/D4 write paths contain no portal or Flutter test file and no `assignments`/`lms`/`content` specs | Graph grammar admits an anchor only in a declared path | OPEN, owner: graph catalogue reconciliation; legacy handlers in other modules are verified by their features and by the cross-module enumeration test described in SC-001 |

No contradiction with FIRST_SCHOOL_PORTAL_V1: files and exports are disabled (list B, "Disabled; no uploads"). Neighbouring existing cases: `file-confirmation.helper.spec.ts` (tombstone refusal, idempotent re-confirmation, intent consumption, never-issued path refused), `files-upload.service.spec.ts` (size and MIME limits), `storage.controller.spec.ts` (delegation, attachment download guard), `path-safety.helper.spec.ts`.

---

## Acceptance Criteria (Gherkin)

### US-54.1 — Legacy upload and public-URL paths are closed

#### Scenario: Direct call to each legacy multipart or public-URL publication path (BP-BLUEPRINT-0399-AC-001; requirement BP-BLUEPRINT-0399-001)
*   **Given** an authenticated session with a role that could use the old screen
*   **And** the old screen is hidden
*   **When** I call each legacy multipart or public-URL publication path directly
*   **Then** none stores usable bytes
*   **And** none returns a world-readable URL
*   **And** none bypasses reservation, quarantine, scan or attachment
*   **And** each is refused with a typed denial (profile-disabled in release 1) rather than by storing or publishing anything

### US-54.2 — A verified upload cannot be swapped by a live staging capability

#### Scenario: Replay or overwrite of the live staging capability before promotion, during promotion and after scan (BP-BLUEPRINT-0402-IMMUTABLE-AC-001; requirement BP-BLUEPRINT-0402-IMMUTABLE-001)
*   **Given** an upload confirmed into quarantine with a verified digest
*   **And** the staging capability is still live
*   **When** I replay or overwrite it before promotion
*   **And** during promotion
*   **And** after scan
*   **Then** either the exact originally verified digest is promoted, scanned and attached unchanged, or the operation remains quarantined with an explicit conflict or reconciliation identity
*   **And** no mutable staging version becomes usable

#### Scenario: Replay and overwrite of the staging capability after scan (BP-BLUEPRINT-0402-AC-001; requirement BP-BLUEPRINT-0402-IMMUTABLE-001)
*   **Given** a scanned object whose promoted immutable version is attached
*   **When** I replay and overwrite the still-live staging capability after scan
*   **Then** the promoted immutable version read or attached by the application is byte-identical to the verified bytes

### US-54.3 — Issued documents are generated, versioned and content-addressed

#### Scenario: Source result changes during generation and generation is interrupted (BP-BLUEPRINT-0405-AC-001; requirement BP-BLUEPRINT-0405-001)
*   **Given** an authoritative source set and a document generation in progress
*   **When** I change a source result during report generation
*   **And** I interrupt generation before verification and then correct the frozen source
*   **Then** the issue is either one complete source-bound version or a typed conflict, never mixed-source bytes
*   **And** the job exposes its generation, verification and issuance state and age
*   **And** no partial or mixed-source document is issued
*   **And** recovery retries the same frozen generation or produces a linked corrected issue
*   **And** no scan or quarantine status establishes issuance

---

## Test Coverage Map

One row per ac_map entry of every graph task. Anchors are the graph grammar; the same list is in `features/anchors/BPB-API-FILE-ISSUANCE.json`. D1 is a specification task and uses only `SPEC-CASE requirement-trace`. D2 and D5 use the new files `backend/src/common/graph-api-file-issuance-policy-helper.spec.ts` and `backend/src/common/graph-api-file-issuance-acceptance.spec.ts`; D3 and D4 use files declared in their write paths. The D4 write paths of this feature contain no portal or Flutter file, so the UI behavior in Screen Requirements has no declared implementation or test boundary here and is recorded as PATH-GAP (see Blueprint Reconciliation).

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| Direct call to each legacy multipart or public-URL publication path | D1 | `BP-BLUEPRINT-0399-001` | `BP-BLUEPRINT-0399-AC-001` | `SPEC-CASE requirement-trace` |
| Replay or overwrite of the live staging capability before promotion, during promotion and after scan | D1 | `BP-BLUEPRINT-0402-IMMUTABLE-001` | `BP-BLUEPRINT-0402-IMMUTABLE-AC-001` | `SPEC-CASE requirement-trace` |
| Replay and overwrite of the staging capability after scan | D1 | `BP-BLUEPRINT-0402-IMMUTABLE-001` | `BP-BLUEPRINT-0402-AC-001` | `SPEC-CASE requirement-trace` |
| Source result changes during generation and generation is interrupted | D1 | `BP-BLUEPRINT-0405-001` | `BP-BLUEPRINT-0405-AC-001` | `SPEC-CASE requirement-trace` |
| Direct call to each legacy multipart or public-URL publication path | D2 | `BP-BLUEPRINT-0399-001` | `BP-BLUEPRINT-0399-AC-001` | `JEST-CASE backend/src/common/graph-api-file-issuance-policy-helper.spec.ts::BPB-API-FILE-ISSUANCE policy input BP-BLUEPRINT-0399-AC-001 lists every legacy publication path as closed until it passes through reservation, quarantine, scan and attachment` |
| Replay or overwrite of the live staging capability before promotion, during promotion and after scan | D2 | `BP-BLUEPRINT-0402-IMMUTABLE-001` | `BP-BLUEPRINT-0402-IMMUTABLE-AC-001` | `JEST-CASE backend/src/common/graph-api-file-issuance-policy-helper.spec.ts::BPB-API-FILE-ISSUANCE policy input BP-BLUEPRINT-0402-IMMUTABLE-AC-001 requires a promoted immutable destination the staging capability cannot write` |
| Replay and overwrite of the staging capability after scan | D2 | `BP-BLUEPRINT-0402-IMMUTABLE-001` | `BP-BLUEPRINT-0402-AC-001` | `JEST-CASE backend/src/common/graph-api-file-issuance-policy-helper.spec.ts::BPB-API-FILE-ISSUANCE policy input BP-BLUEPRINT-0402-AC-001 binds the attached version to the verified digest` |
| Source result changes during generation and generation is interrupted | D2 | `BP-BLUEPRINT-0405-001` | `BP-BLUEPRINT-0405-AC-001` | `JEST-CASE backend/src/common/graph-api-file-issuance-policy-helper.spec.ts::BPB-API-FILE-ISSUANCE policy input BP-BLUEPRINT-0405-AC-001 distinguishes requested, source frozen, generating, verified and issued issuance states with age and no upload status` |
| Direct call to each legacy multipart or public-URL publication path | D3 | `BP-BLUEPRINT-0399-001` | `BP-BLUEPRINT-0399-AC-001` | `JEST-CASE backend/src/storage/storage.controller.spec.ts::BPB-API-FILE-ISSUANCE primitive BP-BLUEPRINT-0399-AC-001 denies the legacy upload, download and signed-url paths without storing usable bytes or returning a public url` |
| Replay or overwrite of the live staging capability before promotion, during promotion and after scan | D3 | `BP-BLUEPRINT-0402-IMMUTABLE-001` | `BP-BLUEPRINT-0402-IMMUTABLE-AC-001` | `JEST-CASE backend/src/files/file-confirmation.helper.spec.ts::BPB-API-FILE-ISSUANCE primitive BP-BLUEPRINT-0402-IMMUTABLE-AC-001 keeps the object quarantined with a conflict identity when the staging capability is replayed before or during promotion` |
| Replay and overwrite of the staging capability after scan | D3 | `BP-BLUEPRINT-0402-IMMUTABLE-001` | `BP-BLUEPRINT-0402-AC-001` | `JEST-CASE backend/src/files/files-storage.service.spec.ts::BPB-API-FILE-ISSUANCE primitive BP-BLUEPRINT-0402-AC-001 the promoted version read after scan stays byte identical after the staging capability is overwritten` |
| Source result changes during generation and generation is interrupted | D3 | `BP-BLUEPRINT-0405-001` | `BP-BLUEPRINT-0405-AC-001` | `JEST-CASE backend/src/files/files.service.spec.ts::BPB-API-FILE-ISSUANCE primitive BP-BLUEPRINT-0405-AC-001 issues one complete source-bound version or a typed conflict and never mixed-source bytes` |
| Direct call to each legacy multipart or public-URL publication path | D4 | `BP-BLUEPRINT-0399-001` | `BP-BLUEPRINT-0399-AC-001` | `JEST-CASE backend/src/files/files.integration.spec.ts::BPB-API-FILE-ISSUANCE journey BP-BLUEPRINT-0399-AC-001 a direct call to every legacy publication path cannot bypass reservation, quarantine, scan or attachment` |
| Replay or overwrite of the live staging capability before promotion, during promotion and after scan | D4 | `BP-BLUEPRINT-0402-IMMUTABLE-001` | `BP-BLUEPRINT-0402-IMMUTABLE-AC-001` | `JEST-CASE backend/src/files/files.service.spec.ts::BPB-API-FILE-ISSUANCE journey BP-BLUEPRINT-0402-IMMUTABLE-AC-001 scan and attach read only the promoted exact version after a staging overwrite attempt` |
| Replay and overwrite of the staging capability after scan | D4 | `BP-BLUEPRINT-0402-IMMUTABLE-001` | `BP-BLUEPRINT-0402-AC-001` | `JEST-CASE backend/src/files/files.integration.spec.ts::BPB-API-FILE-ISSUANCE journey BP-BLUEPRINT-0402-AC-001 an overwrite of the live staging capability after scan leaves the attached bytes unchanged` |
| Source result changes during generation and generation is interrupted | D4 | `BP-BLUEPRINT-0405-001` | `BP-BLUEPRINT-0405-AC-001` | `JEST-CASE backend/src/files/files.controller.spec.ts::BPB-API-FILE-ISSUANCE journey BP-BLUEPRINT-0405-AC-001 an interrupted generation exposes state and age and recovers to the verified artifact or a linked corrected issue` |
| Direct call to each legacy multipart or public-URL publication path | D5 | `BP-BLUEPRINT-0399-001` | `BP-BLUEPRINT-0399-AC-001` | `JEST-CASE backend/src/common/graph-api-file-issuance-acceptance.spec.ts::BPB-API-FILE-ISSUANCE acceptance BP-BLUEPRINT-0399-AC-001 every legacy handler enumerated from the controller graph is closed and none returns a public url` |
| Replay or overwrite of the live staging capability before promotion, during promotion and after scan | D5 | `BP-BLUEPRINT-0402-IMMUTABLE-001` | `BP-BLUEPRINT-0402-IMMUTABLE-AC-001` | `JEST-CASE backend/src/common/graph-api-file-issuance-acceptance.spec.ts::BPB-API-FILE-ISSUANCE acceptance BP-BLUEPRINT-0402-IMMUTABLE-AC-001 replay and overwrite before promotion, during promotion and after scan never make a mutable staging version usable` |
| Replay and overwrite of the staging capability after scan | D5 | `BP-BLUEPRINT-0402-IMMUTABLE-001` | `BP-BLUEPRINT-0402-AC-001` | `JEST-CASE backend/src/common/graph-api-file-issuance-acceptance.spec.ts::BPB-API-FILE-ISSUANCE acceptance BP-BLUEPRINT-0402-AC-001 the attached object is byte identical to the verified bytes after a post-scan overwrite` |
| Source result changes during generation and generation is interrupted | D5 | `BP-BLUEPRINT-0405-001` | `BP-BLUEPRINT-0405-AC-001` | `JEST-CASE backend/src/common/graph-api-file-issuance-acceptance.spec.ts::BPB-API-FILE-ISSUANCE acceptance BP-BLUEPRINT-0405-AC-001 a source change during generation and a kill before verification never issue partial or mixed-source bytes and no scan status establishes issuance` |

**Existing cases reused (verified present in the live repository when this spec was written):**

- none; every D3/D4 anchor names a new case to be added to a declared spec file

All other anchors are new cases to be written; the existing neighbours that cover part of the behavior are cited in the Blueprint Reconciliation section.

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement feature 54 from @features/feature-54-api-file-issuance.md on branch `feature/54-api-file-issuance`.

Work layer by layer in graph order: D2 policy-input boundary (nonactivating), D3 server primitives, D4 joined journey, D5 acceptance. Do not start a phase before its predecessor evidence exists.
Map every Gherkin scenario to its anchors in the Test Coverage Map and in features/anchors/BPB-API-FILE-ISSUANCE.json; every anchor must exist and pass in its canonical check. Reuse the existing cases listed there.
Respect CLAUDE.md: tenant plus school/resource predicates inside the query, DTO validation, OpenAPI regeneration, MUI on web, Flutter native, no direct Supabase calls from clients, no new feature activation without a signed release profile.

Do not implement behavior not in this spec. Anything marked OPEN stays denied or disabled until its decision id is answered.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-API-FILE-ISSUANCE.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-API-FILE-ISSUANCE`: `backend/src/files/api-file-issuance.controller.ts`, `backend/src/files/api-file-issuance.helper.ts`, `backend/src/files/dto/api-file-issuance.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] every FR (FR-001 to FR-011) is satisfied and every Success Criterion (SC-001 to SC-007) is met, with retained evidence
- [ ] mutation proof (revert, watch fail, restore, watch pass) is retained for each control named in the Success Criteria
- [ ] every OPEN item has a recorded decision id or stays denied/disabled; nothing here is claimed ENABLED or released
- [ ] the legacy `/storage` multipart and public-URL paths are proven closed, and the D3-FILE-BACKFILL re-entry gate is intact

---

## Out of Scope

- Enabling any file operation, upload, download, attachment or export in release 1 — OWNER-FILE-001 and OWNER-EXPORT-001 keep them disabled; roster onboarding uses LB-06-F01 Path 1 (typed or pasted, no file).
- Naming a scanner or malware policy and widening formats or sizes — D3-FILE-FORMATS (later profile).
- The legacy-row backfill and the bucket `list()` eTag check — D3-FILE-BACKFILL and the cutover domain (G-23).
- Migrating assignment, LMS and document handlers to the lifecycle — their module features; this feature only requires that they not publish outside it.
- Export generation, cohort freezing, retrieval capability and expiry — [Feature 52](feature-52-api-cohort-export.md).
- Idempotency and replay classes — [Feature 56](feature-56-api-replay.md); DTO strictness — [Feature 53](feature-53-api-dto-errors.md); credential intake — [Feature 51](feature-51-api-authority.md).
- Report-card, transcript and payslip content, templates and legal wording — their domain features (`BP-REPORT-CARD-ISSUE-001` etc.).
- Resumable/TUS transfer (`API-FILE-002` open) and native file custody.
- Portal and Flutter test files (PATH-GAP); any activation or release claim.
- Provider storage custody and capability boundaries — [Feature 73 — Provider Custody](feature-73-provider-custody.md); durable file jobs and offline file behavior — [Feature 95](feature-95-workflow-files-offline-jobs.md).
- PROVISIONAL (J070, 2026-12-23): no storage listing. No `GET /storage/list` or other bucket or path listing route exists or is published, and the portal MUST NOT export a caller for one ([Feature 26](feature-26-native-session-custody.md) FR-012: a client never chooses a bucket path). A later list of files, if an approved profile needs one, lists server file records by id, at most 100 per page, never a bucket.

---

## Release Status

| Row / control | Status |
|---------------|--------|
| `BP-BLUEPRINT-0399-001`, `BP-BLUEPRINT-0402-IMMUTABLE-001` (control prerequisites), `BP-BLUEPRINT-0405-001` (atomic requirement) | Not enabled in FIRST_SCHOOL_PORTAL_V1; files and exports are disabled (list B, OWNER-FILE-001 and OWNER-EXPORT-001). All twelve profile cells `PENDING`. |
| `BP-FILE-RESERVE-001`, `-CONFIRM-001`, `-SCAN-001`, `-READ-001`, `-ATTACH-001`, `-CLEANUP-001`, `-TRANSFER-001` | List B, disabled; waiting on a later profile with a named scanner policy and provider immutability evidence. |
| `BP-FILE-CAPABILITY-CUSTODY-001`, `BP-FILE-REVOCATION-BOUNDARY-001` | Referenced only if list B enables files or exports; not in V1. |
| `BP-REPORT-CARD-ISSUE-001` / `-REISSUE-001` | List B, disabled unless a term ends inside the observation window and three trigger conditions hold (OWNER-EXPORT-001). |
| Legacy-path closure | Release blocker for any profile that enables a file operation; V1 is protected by release admission and private buckets. |

**Activation blockers from the register (generated).** 3 of the 3 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only when all three parts below hold on the exact artifact; this document alone produces none of them.

### 1. Specification integrity

Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:

- Requirement text is `BP-BLUEPRINT-0399-001`, `BP-BLUEPRINT-0402-IMMUTABLE-001` (with `BP-BLUEPRINT-0402-AC-001`) and `BP-BLUEPRINT-0405-001`; BLUEPRINT.md 14.7 spans `BP-SPAN-0627`, `BP-SPAN-0630`, `BP-SPAN-0633` are quoted.
- It agrees with OWNER-FILE-001, D3-FILE-FORMATS, D3-FILE-BACKFILL and OWNER-EXPORT-001 (all files and exports disabled in release 1) and keeps the D3-FILE-BACKFILL re-entry gate intact; it is non-activating.
- The starting point was checked against code: `/storage` multipart and signed-url routes, `getPublicUrl` use in four modules, the confirmation helper and the pending `file_upload_intents` migration.

Evidence that would prove it wrong (falsifiers):

- A legacy publication path that stores usable bytes or returns a public URL when called directly falsifies FR-001.
- A replay or overwrite of the live staging capability that changes the attached bytes falsifies FR-005 to FR-007.
- A source change during generation that yields mixed-source bytes, or an upload that reaches issued-document status, falsifies FR-008 to FR-011.
- Provider evidence showing true write-once semantics would change the default (promotion) to an acceptable alternative, not weaken the requirement.

### 2. Implementation conformance

Chain per requirement (requirement, acceptance criterion, decision, implementation boundary, independent evidence, production signal, recovery control). Signal, recovery and verification wording is taken from the graph plan for `PRODUCT-D1-BPB-API-FILE-ISSUANCE`:

- **Production signal (plan):** quarantine_age, scan_failure, object_digest_mismatch and attachment_denied counters
- **Recovery control (plan):** Keep unknown bytes quarantined; revoke new capabilities, reconcile exact object identity, safely expire/purge under retention and reissue a corrected document with lineage.
- **Verification recipe (plan):** Private ingest consumes reservation/quarantine/immutable promotion/scan/attach proof. Generated issuance consumes frozen authoritative sources, issuer verification and exact current-recipient retrieval; neither pipeline proves the other. Exercise forged reservation, wrong bytes/type/version, replayed upload, scan timeout, infected object, premature attachment, range reads after revocation and orphan cleanup; assert only exact immutable USABLE bytes attach.

| Requirement | Acceptance criteria | Decision | Implementation boundary | Independent evidence |
|-------------|---------------------|----------|-------------------------|----------------------|
| `BP-BLUEPRINT-0399-001` | `BP-BLUEPRINT-0399-AC-001` | `DECISION::BP-BLUEPRINT-0399-001` | `backend/src/files/**` and `backend/src/storage/**` (lifecycle, promotion, legacy closure); issuance record shared with report and transcript features | `backend/src/common/graph-api-file-issuance-acceptance.spec.ts`; D2 `backend/src/common/graph-api-file-issuance-policy-helper.spec.ts`; D3/D4 cases above |
| `BP-BLUEPRINT-0402-IMMUTABLE-001` | `BP-BLUEPRINT-0402-IMMUTABLE-AC-001`, `BP-BLUEPRINT-0402-AC-001` | `DECISION::BP-BLUEPRINT-0402-IMMUTABLE-001` | `backend/src/files/**` and `backend/src/storage/**` (lifecycle, promotion, legacy closure); issuance record shared with report and transcript features | `backend/src/common/graph-api-file-issuance-acceptance.spec.ts`; D2 `backend/src/common/graph-api-file-issuance-policy-helper.spec.ts`; D3/D4 cases above |
| `BP-BLUEPRINT-0405-001` | `BP-BLUEPRINT-0405-AC-001` | `DECISION::BP-BLUEPRINT-0405-001` | `backend/src/files/**` and `backend/src/storage/**` (lifecycle, promotion, legacy closure); issuance record shared with report and transcript features | `backend/src/common/graph-api-file-issuance-acceptance.spec.ts`; D2 `backend/src/common/graph-api-file-issuance-policy-helper.spec.ts`; D3/D4 cases above |

**Detect, contain, reverse.**

- **Detect.** `legacy_path_denied_total`, quarantine and scan-pending age, `file_promotion_conflict_total`, `document_issuance_age_seconds` by state, source-conflict counter.
- **Contain.** Release admission denies all file operations; buckets stay private; an object in conflict stays quarantined; no manual `USABLE`.
- **Reverse.** Revert routes; objects and rows remain; legacy handlers never reopen; compare-and-set states are not rewound by hand.

### 3. Completion path

| State | What makes it true for this feature |
|-------|-------------------------------------|
| IMPLEMENTED | Every D2 to D5 anchor in `features/anchors/BPB-API-FILE-ISSUANCE.json` is written and the code has landed through short-lived `feature/54-*` branches into `dev` by pull request; D2 first, then D3, D4 and D5, each from current `dev`. |
| VERIFIED | Every anchor passes in its canonical check on the exact tree: backend battery run then check (Docker daemon verified first), coverage gate 99/99/99/81, `tsc --noEmit`, lint, OpenAPI freshness, the semgrep ratchet, and the retained revert-fail-restore-pass mutation log for each guard named in the Success Criteria. |
| CODE-CONVERGED | The frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H are valid (MASTERPIECE_WORKFLOW); the sweep counter proves this state only. |
| RELEASE-READY | Not applicable to release 1 (files disabled). For a later profile: re-entry gate executed (legacy rows reset to quarantined, sweep drained, backfill reviewed and applied), scanner policy named, provider immutability evidence retained, buckets private, exact artifact smoke-tested in staging. |
| PRODUCTION-COMPLETE | Not claimable in release 1 because no file row is enabled. For a later profile it is reached when upload and issuance journeys run in production through an observation window with zero legacy-path calls, no promotion conflicts and bounded quarantine and generation age. |

**Owned follow-ups and FIXED-NOT-LIVE.** Nothing here may be called FIXED-NOT-LIVE without a named owner action:

- Immutability option and provider evidence (later profile): security and operations owners.
- Scanner policy and formats (D3-FILE-FORMATS): owner decision before any file row is enabled.
- Legacy handler migration in assignment, LMS and document modules: module features; FIXED-NOT-LIVE for those handlers until closed.
- Backfill contingency and bucket `list()` eTag check (G-23): cutover domain.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
