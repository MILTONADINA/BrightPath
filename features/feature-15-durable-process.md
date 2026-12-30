# Feature: Durable Process, Files and Release Activation

**Feature ID:** 15  
**BrightPath feature:** BPA-DURABLE-PROCESS  
**Branch pattern:** `feature/15-durable-process`  
**Status:** Draft  
**Created:** 2026-10-09  
**Input:** Audit facts, background jobs, private files, announcements, message edits and release activation survive crashes, retries and revoked authority as single recoverable outcomes: nothing succeeds unaudited, nothing is duplicated, no file becomes usable by a shortcut, and no operation is enabled without an audited state transition.  
**Graph tasks:** PRODUCT-D1-BPA-DURABLE-PROCESS (spec) · PRODUCT-D2..D5-BPA-DURABLE-PROCESS (implementation)  
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-09](feature-09-communication-moderation.md) `PRODUCT-D3-BPA-COMMUNICATION-MODERATION` (before this feature's D4/D5); [feature-26](feature-26-native-session-custody.md) `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY` (before this feature's D4/D5); [feature-31](feature-31-record-boundaries.md) `PRODUCT-D3-BPA-RECORD-BOUNDARIES` (before this feature's D4/D5); [feature-35](feature-35-surface-contracts.md) `PRODUCT-D3-BPA-SURFACE-CONTRACTS` (before this feature's D4/D5); [feature-52](feature-52-api-cohort-export.md) `PRODUCT-D3-BPB-API-COHORT-EXPORT` (before this feature's D4/D5); [feature-57](feature-57-api-sync.md) `PRODUCT-D3-BPB-API-SYNC` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Co-delivered cluster (mutual D3 prerequisites, delivered together): 01, 02, 05, 14, 18, 19, 21, 30, 31, 36, 37, 39, 42, 52, 73. Functional context (informative, not graph edges): [Feature 14 — Domain Persistence](feature-14-domain-persistence.md); [Feature 37 — Tenant Isolation](feature-37-tenant-isolation.md); [Feature 34 — Session Custody](feature-34-session-custody.md)
**Related:** PRODUCT_SPEC requirements BP-AUDIT-WRITE-001, BP-AUDIT-INTEGRITY-001 (parent BP-AUDIT-001), BP-DURABLE-JOB-EFFECT-001, BP-BLUEPRINT-0074-001, BP-FILE-RESERVE/CONFIRM/SCAN/ATTACH/READ/CLEANUP-001 and BP-FILE-CAPABILITY-CUSTODY-001 (parent BP-FILE-001), BP-ANNOUNCEMENT-001, BP-MESSAGE-EDIT-001, BP-MESSAGE-RETRACT-001, BP-RELEASE-ACTIVATION-001; BLUEPRINT.md 2.9, 2.10, 14.2 to 14.9, 15.7 to 15.8; API_DESIGN_SPEC section 3 (storage capability); ADR-003 (durable realtime), ADR-005, ADR-007; owner decisions LB-06-F15, OWNER-FILE-001, LB-07-COMMS, D3-FILE-FORMATS, D3-FILE-BACKFILL, LB-10; CLAUDE.md rules 3, 6 and 8

---

## User Stories

### US-15.1: Commit audit facts atomically and keep them tamper-evident
**As a** school administrator, operator and auditor  
**I want** every protected mutation, read of sensitive data, disclosure and external effect to leave a minimum audit fact committed in the same transaction (or a durable pre-attempt before an external effect), and the audit log to be append-only and tamper-evident across backup and restore  
**So that** no business transition succeeds unaudited, a failed audit insert cannot be relabelled as success, and an altered or truncated log is detected

**Priority:** P1  
**Independent test:** Inject an audit insert failure into a reversible mutation; the whole transaction rolls back; for an external effect a durable pre-attempt remains and reconciles; delete an original audit value and the integrity check fails  
**Covers:** `BP-AUDIT-WRITE-001`, `BP-AUDIT-INTEGRITY-001`  
**Acceptance scenarios:** see US-15.1 under Acceptance Criteria

### US-15.2: Recover durable jobs without duplicate effects
**As an** operator  
**I want** a leased job whose worker dies to be claimed by another instance only for the expired generation, with authority revalidated and the same effect reconciled, and independent adverse fixtures to falsify persistence guarantees  
**So that** no job runs twice, a stale worker cannot win, and every guarantee has a test that fails when the guarantee is removed

**Priority:** P1  
**Independent test:** Kill a worker mid-job; another instance claims the expired generation, rechecks authority and completes once; the stale worker's completion loses compare-and-set  
**Covers:** `BP-DURABLE-JOB-EFFECT-001`, `BP-BLUEPRINT-0074-001`  
**Acceptance scenarios:** see US-15.2 under Acceptance Criteria

### US-15.3: Reserve, transfer and confirm a file into quarantine only
**As an** authorized staff member (when files are enabled)  
**I want to** reserve one bounded transfer for my purpose, transfer bytes only to the exact one-purpose capability, and confirm into quarantine without any client-chosen path or persisted credential  
**So that** an upload can never be public, usable or attached merely because bytes arrived, and no capability is stored on any device

**Priority:** P2  
**Independent test:** Reserve with a caller-chosen path (rejected); confirm correct bytes (state is QUARANTINED only); kill the client process and resume from only the opaque reference with a fresh capability  
**Covers:** `BP-FILE-RESERVE-001`, `BP-FILE-CONFIRM-001`, `BP-FILE-CAPABILITY-CUSTODY-001`  
**Acceptance scenarios:** see US-15.3 under Acceptance Criteria

### US-15.4: Scan, attach, read and clean up files as separate authorities
**As an** authorized staff member and operator  
**I want** a quarantined object to become usable only after a conclusive scan, to attach only through a new attachment authorization, to be read only under current authority, and to be purged only when no active reference or legal hold exists  
**So that** scanner outages, expired uploads, revoked relationships and hostile filenames never expose or destroy the wrong bytes

**Priority:** P2  
**Independent test:** Time out the scanner then request attachment (denied while quarantined); revoke a relationship after a read capability is issued (denied at the next declared boundary with honest residual exposure); clean up an expired upload while a legal hold exists (purge denied)  
**Covers:** `BP-FILE-SCAN-001`, `BP-FILE-ATTACH-001`, `BP-FILE-READ-001`, `BP-FILE-CLEANUP-001`  
**Acceptance scenarios:** see US-15.4 under Acceptance Criteria

### US-15.5: Keep one authoritative version of announcements and messages
**As an** authorized author and recipient  
**I want to** publish and withdraw an announcement, edit a message and retract my view of it, each idempotently with one authoritative version  
**So that** duplicates, corrections and retractions never expand the audience, grant emergency privilege, destroy held evidence or fabricate provider cancellation

**Priority:** P2  
**Independent test:** Publish the same announcement twice; one version exists; edit with a stale base (rejected); retract while safeguarding evidence is held (views update, evidence survives)  
**Covers:** `BP-ANNOUNCEMENT-001`, `BP-MESSAGE-EDIT-001`, `BP-MESSAGE-RETRACT-001`  
**Acceptance scenarios:** see US-15.5 under Acceptance Criteria

### US-15.6: Activate a release profile only through an audited state machine
**As a** release authority  
**I want to** activation of one content-addressed manifest version to follow explicit allowed transitions with an atomically committed receipt, so that revoked, expired, superseded or unsigned authority never leaves an executable operation  
**So that** a plan string, route, sandbox PASS or installed SDK never enables an operation, and a failed transition retains the last committed state

**Priority:** P1  
**Independent test:** Attempt every forbidden edge and a lost-response replay under concurrent writers; the committed state is retained and the operation set is never partially changed  
**Covers:** `BP-RELEASE-ACTIVATION-001`  
**Acceptance scenarios:** see US-15.6 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (`BP-ANNOUNCEMENT-001`): The platform MUST publish and withdraw one ordinary announcement to an approved audience such that author, audience, effective and expiry time, correction, duplicate publication, revocation and notice failure retain one authoritative version without emergency privilege; a caller-supplied parent list, uploaded recipient role or priority flag MUST NOT expand the audience, and a partially materialized audience MUST distinguish estimates, exclusions and committed recipients. Proven by 3 acceptance criteria: `BP-ANNOUNCEMENT-AC-001`, `BP-BLUEPRINT-0282-R04-AC-001`, `BP-BLUEPRINT-0285-R01-AC-001`.
- **FR-002** (`BP-AUDIT-INTEGRITY-001`): Audit facts MUST be append-only and versioned with correction adding a linked fact; unauthorized insertion, deletion, reorder, truncation and mutation MUST be preventable or independently detectable across live storage, export, backup and restore, and each fact MUST bind its stable ids, outcome version, authoritative time or sequence, principal, scope, decision-reason category and target without credentials, raw tokens or unnecessary sensitive payload; access and exceptional support disclosure MUST be audited by a separate authority. Proven by 3 acceptance criteria: `BP-AUDIT-EXPORT-AC-001`, `BP-BLUEPRINT-0068-R02-AC-001`, `BP-BLUEPRINT-0140-R02-AC-001`.
- **FR-003** (`BP-AUDIT-WRITE-001`): The platform MUST commit the minimum required audit fact with each protected mutation, read, disclosure or effect class: for a reversible internal mutation an injected audit-write failure MUST roll back the entire business, audit, outbox and idempotency transaction; before an external effect a durable pre-attempt fact MUST exist, and response loss MUST retain the original identity and restricted reconciliation without fabricating rollback. Proven by 6 acceptance criteria: `BP-AUDIT-WRITE-AC-001`, `BP-BLUEPRINT-0068-R03-AC-001`, `BP-BLUEPRINT-0140-R01-AC-001`, `BP-BLUEPRINT-0159-R01-AC-001`, `BP-BLUEPRINT-0431-AC-001`, `BP-BLUEPRINT-0593-R01-AC-001`.
- **FR-004** (`BP-BLUEPRINT-0074-001`): Independent adverse fixtures MUST be able to falsify persistence guarantees: removing each applicable predicate, namespace constraint, decimal/date conversion, compare-and-set and history link MUST make independently built two-tenant and sibling-school cases fail before restoration passes. Proven by 1 acceptance criterion: `BP-BLUEPRINT-0074-AC-001`.
- **FR-005** (`BP-DURABLE-JOB-EFFECT-001`): Durable jobs MUST carry bounded recoverable effect state: after a leased job's worker dies another instance MUST claim only the expired generation, revalidate authority and reconcile the same effect, and a stale worker's completion MUST NOT win compare-and-set. Proven by 1 acceptance criterion: `BP-DURABLE-JOB-EFFECT-AC-001`.
- **FR-006** (`BP-FILE-ATTACH-001`): The platform MUST link one conclusively usable object to one authorized business record and purpose; cross-tenant, cross-caller or cross-record, rejected, quarantined or expired objects, duplicate links and record revocation MUST NOT attach or reveal bytes, a public URL or caller bucket path MUST be rejected as attachment identity, and confirmation alone MUST NOT make an object attachable. Proven by 13 acceptance criteria: `BP-FILE-ATTACH-AC-001`, `BP-BLUEPRINT-0062-R02-AC-001`, `BP-BLUEPRINT-0063-R03-AC-001`, `BP-BLUEPRINT-0064-R04-AC-001`, `BP-BLUEPRINT-0194-R02-AC-001`, `BP-BLUEPRINT-0214-R03-AC-001`, `BP-BLUEPRINT-0222-R03-AC-001`, `BP-BLUEPRINT-0325-R04-AC-001`, `BP-BLUEPRINT-0327-R05-AC-001`, `BP-BLUEPRINT-0369-R02-AC-001`, `BP-BLUEPRINT-0401-R02-AC-001`, `BP-BLUEPRINT-0480-R05-AC-001`, `BP-BLUEPRINT-0638-AC-001`.
- **FR-007** (`BP-FILE-CAPABILITY-CUSTODY-001`): A direct upload or read bearer capability (URL, token and authorization-bearing headers) is a credential: it MUST exist only in request-lifetime memory and MUST NOT be persisted in Drift, preferences, queues, caches, logs, telemetry, crash reports, clipboard, notifications or backups; a client MAY persist only an opaque non-authorizing reservation reference plus an acknowledged checkpoint, and after restart, expiry or authority change it MUST re-authenticate to NestJS, reconcile that opaque reference and obtain a fresh capability under current authority or a typed denial; durable capability custody is prohibited unless a future accepted encrypted-custody and threat-model ADR plus the exact release profile explicitly authorizes it. Proven by 4 acceptance criteria: `BP-FILE-CAPABILITY-CUSTODY-AC-001`, `BP-BLUEPRINT-0064-R02-AC-001`, `BP-BLUEPRINT-0327-R06-AC-001`, `BP-BLUEPRINT-0328-R02-AC-001`.
- **FR-008** (`BP-FILE-CLEANUP-001`): The platform MUST reconcile and purge one abandoned, rejected, expired or superseded object under retention and legal hold: an active reference, hold, provider failure, duplicate worker, lost response or restore MUST preserve required evidence and MUST NOT delete another object or report a false purge. Proven by 4 acceptance criteria: `BP-FILE-CLEANUP-AC-001`, `BP-BLUEPRINT-0063-R04-AC-001`, `BP-BLUEPRINT-0401-R03-AC-001`, `BP-BLUEPRINT-0404-R02-AC-001`.
- **FR-009** (`BP-FILE-CONFIRM-001`): The platform MUST confirm stored bytes into quarantine only after exact reservation, object, byte and type verification; lost, duplicate or concurrent confirmation and wrong object, size or signature or an expired or revoked reservation MUST yield one quarantined object or a refusal, never a usable attachment, and the only resulting state MUST be QUARANTINED. Proven by 9 acceptance criteria: `BP-FILE-CONFIRM-AC-001`, `BP-BLUEPRINT-0063-R01-AC-001`, `BP-BLUEPRINT-0064-R01-AC-001`, `BP-BLUEPRINT-0214-R01-AC-001`, `BP-BLUEPRINT-0222-R01-AC-001`, `BP-BLUEPRINT-0325-R02-AC-001`, `BP-BLUEPRINT-0327-R03-AC-001`, `BP-BLUEPRINT-0400-AC-001`, `BP-BLUEPRINT-0480-R03-AC-001`.
- **FR-010** (`BP-FILE-READ-001`): The platform MUST issue or proxy one bounded authorized private-object read under current relationship, purpose and scope; issue, renewal, expiry, provider invalidation, object substitution, replay and response loss MUST disclose bytes only under the chosen mode, proxy revocation MUST cut off at the next declared request, range or chunk boundary, and already delivered, buffered or in-flight bytes MUST be reported honestly as non-recallable. Proven by 8 acceptance criteria: `BP-FILE-READ-AC-001`, `BP-BLUEPRINT-0063-R05-AC-001`, `BP-BLUEPRINT-0188-R02-AC-001`, `BP-BLUEPRINT-0214-R04-AC-001`, `BP-BLUEPRINT-0243-R03-AC-001`, `BP-BLUEPRINT-0403-AC-001`, `BP-BLUEPRINT-0404-R01-AC-001`, `BP-BLUEPRINT-0481-AC-001`.
- **FR-011** (`BP-FILE-RESERVE-001`): The platform MUST reserve one bounded object transfer for one authorized caller, purpose and expected byte contract: wrong scope, purpose, type, size, quota, replay, concurrency and expiry MUST yield one reservation or a refusal, paths MUST be assigned only by the server, and a public URL or caller-selected bucket path MUST be rejected before upload authority is issued. Proven by 6 acceptance criteria: `BP-FILE-RESERVE-AC-001`, `BP-BLUEPRINT-0062-R01-AC-001`, `BP-BLUEPRINT-0325-R01-AC-001`, `BP-BLUEPRINT-0327-R01-AC-001`, `BP-BLUEPRINT-0397-AC-001`, `BP-BLUEPRINT-0480-R01-AC-001`.
- **FR-012** (`BP-FILE-SCAN-001`): The platform MUST reconcile one quarantined object through the approved scan and content-policy version: malicious, unsupported, scanner timeout, outage or error, stale policy, duplicate result and conflicting scanner evidence MUST keep the object rejected or quarantined until one authorized conclusive outcome, and a scanner outage MUST NOT make an object usable. Proven by 9 acceptance criteria: `BP-FILE-SCAN-AC-001`, `BP-BLUEPRINT-0063-R02-AC-001`, `BP-BLUEPRINT-0064-R03-AC-001`, `BP-BLUEPRINT-0214-R02-AC-001`, `BP-BLUEPRINT-0222-R02-AC-001`, `BP-BLUEPRINT-0325-R03-AC-001`, `BP-BLUEPRINT-0327-R04-AC-001`, `BP-BLUEPRINT-0401-R01-AC-001`, `BP-BLUEPRINT-0480-R04-AC-001`.
- **FR-013** (`BP-MESSAGE-EDIT-001`): The platform MUST append an authorized message content version under current audience and editing policy, retain prior lawful evidence and accepted attachment identities, reject an unauthorized sender or stale base, and never silently broaden the original audience. Proven by 1 acceptance criterion: `BP-MESSAGE-EDIT-AC-001`.
- **FR-014** (`BP-MESSAGE-RETRACT-001`): The platform MUST retract the authorized current message projection idempotently across permitted views while held safeguarding evidence survives; the requester MUST NOT delete another participant's record or fabricate provider cancellation. Proven by 1 acceptance criterion: `BP-MESSAGE-RETRACT-AC-001`.
- **FR-015** (`BP-RELEASE-ACTIVATION-001`): Per-profile activation MUST be an independent, audited state machine for one content-addressed manifest version with the allowed transitions DISABLED to STAGED, REVOKED, EXPIRED or SUPERSEDED; STAGED to DISABLED, REVOKED, EXPIRED, SUPERSEDED or ENABLED; ENABLED to SUSPENDED, REVOKED, EXPIRED or SUPERSEDED; SUSPENDED to ENABLED, REVOKED, EXPIRED or SUPERSEDED; `NOT_LISTED` means no catalogue entry and MUST NOT be an activation state; REVOKED, EXPIRED and SUPERSEDED MUST be terminal for that manifest version, so recovery or rollback stages a new signed version or a still-valid prior version after anti-rollback authorization; a failed transition MUST retain the last committed state, record a typed failure and never partially change the operation set; ENABLED MUST be impossible before every enabled requirement and the exact artifact are RELEASE-READY, although verified capability code may remain DISABLED; suspension or revocation MUST NOT erase prior verification, business records, reconciliation duties, rights or recovery evidence; re-enabling from SUSPENDED MUST require fresh dependency, authority, configuration, compatibility and health validation; the receipt MUST commit atomically with the transition, and missing, expired, invalidly signed or rolled-back authority MUST expose no executable operation. Proven by 9 acceptance criteria: `BP-RELEASE-AC-003`, `BP-RELEASE-AC-008`, `BP-BLUEPRINT-0071-R01-AC-001`, `BP-BLUEPRINT-0089-R01-AC-001`, `BP-BLUEPRINT-0137-R02-AC-001`, `BP-BLUEPRINT-0170-R01-AC-001`, `BP-BLUEPRINT-0336-R01-AC-001`, `BP-BLUEPRINT-0385-R02-AC-001`, `BP-BLUEPRINT-0443-R02-AC-001`.

### Cross-cutting Requirements

- **FR-016**: Every effectful mutation in scope MUST implement the declared durable idempotency/effect contract (`intent_id`, bound idempotency key, durable outbox) so that a retry cannot duplicate an intent or effect; a lost response after a possible external effect MUST resolve only through authenticated status of the same operation.
- **FR-017**: The platform MUST NOT assert that Vercel process-local state, a fire-and-forget write, a single PUT success or a provider acceptance is durable evidence; each durable claim MUST be backed by a committed database row.
- **FR-018**: File, announcement and message operations MUST remain unavailable (absent from the artifact) in profiles that do not enable them (OWNER-FILE-001, LB-07-COMMS); a compiled-but-not-enabled operation MUST still be denied by the release-admission guard.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-ANNOUNCEMENT-001`, `BP-FILE-ATTACH-001`, `BP-FILE-CONFIRM-001`, `BP-FILE-READ-001`, `BP-FILE-RESERVE-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 007..013 | 005..006 |
| `BP-AUDIT-INTEGRITY-001`, `BP-RELEASE-ACTIVATION-001` | CONTROL_PREREQUISITE / PILOT_TEMPLATE_UNAPPROVED | 007, 010..013 | 001..006, 008..009 |
| `BP-AUDIT-WRITE-001`, `BP-FILE-CLEANUP-001`, `BP-FILE-SCAN-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 007, 010..013 | 005..006, 008..009 |
| `BP-BLUEPRINT-0074-001`, `BP-DURABLE-JOB-EFFECT-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-FILE-CAPABILITY-CUSTODY-001` | CONTROL_PREREQUISITE / PILOT_TEMPLATE_UNAPPROVED | 001..005, 007, 010..013 | 006, 008..009 |
| `BP-MESSAGE-EDIT-001`, `BP-MESSAGE-RETRACT-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- FIRST_SCHOOL_PORTAL_V1 enables only `BP-AUDIT-WRITE-001` from this feature (list A row 44, "required audit fact with each protected mutation"); all file rows are disabled and absent (OWNER-FILE-001), announcements are disabled (LB-07-COMMS), message edit/retract are full-scope rows, and the audit-integrity, capability-custody and release-activation rows are control prerequisites referenced by the profile.
- The prototype `AuditService.log` is fire-and-forget and `logAwait` swallows database failures; the atomicity change therefore touches `backend/src/audit`, which is outside this task's declared D3 write paths. A reviewed plan/catalogue reconciliation must add it (D1 cannot rewrite the catalogue); until then the audit-atomicity anchors name the declared common/events files and the gap is tracked as OPEN below.
- The events module (`/events`, event-feed cursor, retention cron) is the durable event feed of ADR-003; process-local SSE and direct client Realtime are superseded.
- ADR-007 (operation catalogue and signed release profile) is proposed, not accepted; this feature specifies the state machine, receipts and denial behavior so that the accepted ADR can consume them, and claims no production activation.
- Scanner choice, allowed formats and sizes are owner decisions (D3-FILE-FORMATS, D3-FILE-SCANNER folded); the lifecycle is specified independent of the scanner product.
- Vercel serverless can freeze an instance after the response; any durability claim therefore requires an awaited committed write, not a post-response promise.

## Edge Cases

- Audit insert fails inside a reversible mutation: the business row, outbox row and idempotency row all roll back.
- Audit insert fails after an external provider call was initiated: a durable pre-attempt fact exists first; the retry reuses its identity and reconciles; the effect is never relabelled as not happened.
- An audit row is deleted, reordered or truncated in storage, export or after restore: the integrity check reports the first divergence.
- A correction of a grade deletes the original audit value: integrity fails because original, new value and reason must remain linked.
- A worker dies after the provider effect but before completion: the next generation claims, rechecks authority and reconciles the same effect without a second send.
- A stale worker completes late: its compare-and-set fails.
- File reserve with a public URL, caller path, oversize, over-quota or wrong purpose: rejected before any upload authority is issued.
- Confirm lost, duplicated or concurrent; wrong signature; reservation expired or revoked: one quarantined object or a refusal.
- Scanner times out, errors, returns a conflicting result or runs a stale policy: object stays quarantined or rejected.
- Attach attempted for a quarantined, rejected or expired object, a different tenant, caller or record, or a duplicate link: denied.
- Hostile filename, executable content or excessive range requested on read: safe names, bounded transfer, no leak.
- Revocation after a read capability is issued: direct capability stays valid to its approved expiry (honest residual exposure); a proxy stops at the next request, range or chunk boundary.
- Cleanup of an object with an active reference or legal hold: purge denied; duplicate workers and lost provider responses reconcile the same exact object without false purge.
- Process restart during upload: only the opaque reference and acknowledged offset survive; a fresh capability is obtained under current authority.
- Announcement published twice, corrected after publish, or its audience revoked before delivery: one authoritative version; delayed dispatch rechecks.
- Message edited with a stale base or by an unauthorized sender: refused; edit cannot broaden the audience; retract is idempotent.
- Release: direct expiry or revocation of an admitted-but-disabled manifest: never staged or enabled; lost activation response replays to exactly the committed state.
- Sandbox PASS or SDK secret placeholder supplied: no production ENABLED status or effect is admitted.
- Entitlement or provider gate revoked after queueing: the delayed operation denies before effect.

## Success Criteria

- **SC-001**: For every protected mutation class in the touched modules, an injected audit failure rolls back the full transaction (reversible) or leaves a durable pre-attempt (external); verified by one anchor per class.
- **SC-002**: A deleted, reordered, truncated or modified audit fixture is detected 100% of the time, including after a backup/restore round trip.
- **SC-003**: 50 concurrent claims of one expired job generation yield exactly one completion and zero duplicate external effects.
- **SC-004**: No file reaches a usable state without passing reserve, transfer, quarantine confirmation, conclusive scan and a separate attachment authorization (state-machine test over every edge, including every forbidden shortcut).
- **SC-005**: A scan of Drift, preferences, queues, caches, logs, telemetry, crash payloads and backup-eligible state after process death finds zero capabilities or provider paths.
- **SC-006**: Every allowed and forbidden activation edge is tested under concurrent writers and crash boundaries; no test leaves a partial operation set.

- **SC-007**: All 78 acceptance criteria owned by the five graph tasks (see Test Coverage Map) are reachable from a passing executable anchor, and a mutation that removes the guarded predicate fails that anchor.

---

## Data Ownership & Isolation

These are platform primitives used by every feature; the backend uses `service_role` which bypasses RLS, so every query keeps explicit predicates (CLAUDE.md rule 8). Cross-tenant platform operations (release activation, audit integrity verification) are in a closed control-plane class with server-derived scope and independent review.

| Rule | Requirement |
|------|-------------|
| **Tenant and school** | Audit facts, jobs, files, announcements and messages carry `tenant_id` and the exact leaf `organization_id`; every read and effect predicates both. |
| **Resource and purpose** | A file object is bound to one reservation purpose and one business record; attach and read require current relationship, purpose and scope, rechecked at effect time (including delayed jobs). |
| **Audit authority** | Writing an audit fact never confers read; audit search is limited to the operator (metadata) and the school administrator for their school; the audit role cannot mutate operational data. |
| **Job authority** | A job re-derives authority at claim and at effect time; a stale generation has none. |
| **Release authority** | Only the release-authority lane with signed identities (LB-10) may transition activation state; tenant principals cannot, and ordinary admission never grants emergency override. |
| **Namespaces** | Idempotency keys are bound to caller, operation and tenant; provider references are unique per provider account. |
| **Delegation ceilings** | A grantor cannot grant file, announcement or audit capabilities beyond those held at the same scope. |
| **Denials** | Logged with operation id and scope class only, never object names, bytes or payloads. |

---

## Key Entities

- **AuditFact**: append-only versioned fact `{audit_event_id, catalogue_operation_id, intent_id/request_id/effect_id, outcome_version, authoritative sequence/time, principal type/id, tenant, leaf/resource scope, decision-reason category, target reference, correlation_id}` with a chain/checkpoint link; correction adds a linked fact.
- **PreAttemptFact**: durable record written before an external effect, reconciled by authenticated status.
- **Outbox / IdempotencyRecord**: durable effect state committed in the same transaction as the business row.
- **Job / JobLease / JobGeneration**: durable job with lease, generation counter and compare-and-set completion.
- **FileObject**: states `RESERVED -> TRANSFERRED -> QUARANTINED -> USABLE | REJECTED`, `EXPIRED`, `PURGED`; attach and read are separate authorizations, not states.
- **FileReservation**: server-assigned path, purpose, scope, expected bytes/type, quota, expiry, opaque session reference.
- **ScanResult / ScanPolicyVersion**: conclusive outcome bound to a policy version.
- **FileAttachment**: link of a USABLE object to one business record and purpose.
- **ReadGrant**: one-purpose capability or proxy session with declared next-check boundary.
- **LegalHold / RetentionRule**: block purge and define expiry.
- **Announcement / AnnouncementVersion / AudienceSnapshot / RecipientOperation**: one authoritative version, estimated versus committed audience, per-recipient channel operation.
- **MessageVersion / MessageRetraction / EvidenceHold**: append-only content versions and view-level retraction preserving held evidence.
- **ReleaseManifestVersion / ActivationState / ActivationReceipt / CatalogueOperationSet**: content-addressed manifest, state machine position, atomically committed receipt, and the executable operation set.

---

## API Requirements

All operations are NestJS-only with class-validator DTOs and OpenAPI; mutations require `Idempotency-Key`/`intent_id`; lists capped at 100 (default 25, keyset); `401`, `403`, `404` (existence-hiding), `409` (state/version conflict), `410` (expired reservation), `422` (policy), `429`. File byte transfer happens only against the exact short-lived provider capability returned by a NestJS reservation and is then confirmed through NestJS; clients never call Supabase Storage for business data.

| Method | Path | DTO | Result | Authorization predicate |
|--------|------|-----|--------|--------------------------|
| `GET` | `/audit/events` | `AuditSearchQueryDto {from,to,catalogue_operation_id?,principal_id?,cursor,limit<=100}` | `200 Page<AuditFactDto>` (no payload bodies) | operator (metadata) or school administrator for own school; audit read is itself audited |
| `GET` | `/platform/audit/integrity` | `IntegrityQueryDto {range}` | `200 {verified, first_divergence?}` | operator capability `audit.integrity.verify` |
| `POST` | `/files/reservations` (route and DTO contract owned by feature 54, BPB-API-FILE-ISSUANCE, which uses `:id` path parameters; restated here for the durable lifecycle) | `ReserveFileDto {purpose, scope_ref, expected_bytes, content_type, checksum, intent_id}` | `201 {reservation_ref, capability{expires_at}, offset}` | capability `file.reserve` for purpose and scope; quota; server assigns path |
| `POST` | `/files/reservations/{ref}/reacquire` | `ReacquireDto {offset}` | `200` fresh capability or typed denial | same caller, revalidated authority |
| `POST` | `/files/reservations/{ref}/confirm` | `ConfirmFileDto {bytes, checksum}` | `200 {state: QUARANTINED}` | reservation owner; exact object/byte/type verification |
| `POST` | `/internal/files/{id}/scan-result` | `ScanResultDto {policy_version, outcome, evidence_ref}` | `200` | service-role bearer guard only; conclusive outcomes only |
| `POST` | `/files/{id}/attachments` | `AttachFileDto {record_ref, purpose, intent_id}` | `201` | capability `file.attach` on the record; object USABLE and same scope |
| `GET` | `/files/{id}/read` | `ReadFileQueryDto {variant}` | `200 {mode: CAPABILITY\|PROXY, ...}` or proxied bytes | current relationship, purpose, scope; declared next-check boundary reported |
| `POST` | `/internal/files/cleanup` | none | `200 {reconciled}` | cron secret guard; holds and active references block purge |
| `POST` | `/announcements` / `POST /announcements/{id}/withdraw` | `PublishAnnouncementDto {audience_ref, body_ref, effective_at, expires_at, intent_id}` | `201` / `200` | capability `announcement.publish` for the audience; audience server-derived |
| `POST` | `/messages/{id}/versions` / `POST /messages/{id}/retract` (route contract owned by feature 09, BPA-COMMUNICATION-MODERATION; restated here only for its durable-process obligations) | `EditMessageDto {body, base_version, intent_id}` / `RetractMessageDto {intent_id}` | `201` / `200` | sender capability under current audience and policy |
| `POST` | `/platform/release/profiles/{profileId}/transitions` | `ActivationTransitionDto {to_state, manifest_digest, receipt_ref, intent_id}` | `200 {state, receipt}` or `409` forbidden edge | release-authority capability with signed identity quorum (LB-10) |
| `GET` | `/platform/release/profiles/{profileId}` | none | `200 {state, manifest_digest, operations[]}` | operator and release authority |

Rate limits: reservations 20/min per principal; confirm 60/min; reads 120/min; announcements 10/min; activation transitions 10/min per authority. These numbers are provisional starting values, not approved capacity (SECURITY_SPEC 1.2): each limiter uses an atomic counter shared across Vercel instances, fails closed on counter-store failure and answers `429` with the registered retry semantics, and the final values are recorded as profile evidence. Internal routes are reachable only with the cron secret or service-role bearer and are never listed in a client SDK.

**Current-state delta (independent audit, read from the live repo 2026-10-09).** (1) `POST /audit-logs` (`AuditController.create`, roles `ADMIN`, `SCHOOL_ADMIN`, `PRINCIPAL`, `OWNER`, `ORG_ADMIN`, `PLATFORM_ADMIN`) lets a client write an arbitrary `action`, `entity_type`, `entity_id` and `metadata` into `audit_logs`. A client-authored audit entry is not evidence and is the "unauthorized insertion" FR-002 must prevent: on the target contract audit facts are written only by the server inside the protected transition, this route is removed or restricted to a separately catalogued, clearly labelled client-telemetry class that never enters `audit_facts` or the chain, and a negative test proves a client cannot create an audit fact. (2) The existing file routes `POST /files/upload-url`, `POST /files/confirm`, `GET /files/:id` and `DELETE /files/:id` (`FilesController`, `FilesManagementController`) and the cron `GET /internal/cron/file-purge` (`FilesCronController`, in `backend/vercel.json`) are the current neighbours of the proposed `/files/reservations*`, `/files/{id}/read` and `/internal/files/cleanup`; they MUST be migrated onto this contract (no parallel second file API) and, while OWNER-FILE-001 holds, MUST be denied by the release-admission layer and absent from the deployed cron list or denied before any claim. (3) The proposed `jobs` table is the existing `job_queue` model: lease, generation/fencing token and effect identity are added to `job_queue` with the column names owned by [Feature 95](feature-95-workflow-files-offline-jobs.md) (`lease_token` as the per-claim fencing generation, `lease_expires_at`, `effect_id`), and `idempotency_records` is the existing `idempotency_keys` model extended, not a second store.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal only (React 18 + MUI v7); no native screen is specified here, and the first profile exposes none of these screens except the audit search.

- **Audit search** (school administrator/operator): date range, operation, principal filters; results table (paginated, 25 per page) of category, scope, purpose, policy version and outcome - never payloads. States: loading, empty ("No matching audit entries"), error, denied, offline ("Online required"), and "partial results" when a completeness gap is declared.
- **File upload** (when enabled): picker, purpose-specific help, progress with honest states (Reserved, Uploading, Checking, Ready, Rejected, Expired); "Checking" never shows as attached; failure copy says what to do. No file is previewed before it is usable.
- **Announcements/messages** (when enabled): compose, publish, withdraw, edit history and a retract confirmation that states "other people may already have read this".
- **Release status** (operator): activation state chip, allowed next transitions only, receipt link; no "enable" shortcut.
- **Accessibility**: WCAG 2.2 AA; progress is announced via live region; no color-only state; keyboard-operable pickers; focus returns after dialogs; touch targets >= 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception).
- **Performance**: upload uses chunk sizes from the profile; no file bytes are cached in the service worker (off in the first profile) and private signed URLs are never cached or replayed.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

New tables via `supabase/migrations/YYYYMMDDHHMMSS_*.sql`, each with `tenant_id` (control-plane tables in a declared closed class), RLS with `USING` and `WITH CHECK` for non-bypass roles, indexes and a restore path. Existing `audit_logs`, storage object tables and `communications`/`messages` are extended only through reviewed migrations.

| Table | Key columns | Constraints |
|-------|-------------|-------------|
| `audit_facts` (supersedes free-form `audit_logs` writes) | `audit_event_id` pk, `catalogue_operation_id`, `intent_id`, `outcome_version`, `sequence`, `principal_type/id`, `tenant_id`, `organization_id`, `reason_category`, `target_ref`, `prev_hash`, `hash` | append-only (no UPDATE/DELETE grant); unique `(tenant_id, sequence)`; chain hash; correction = new row linked by `corrects_id` |
| `audit_preattempts` | `effect_id`, `intent_id`, `operation`, `state` | unique `effect_id`; reconciled by authenticated status |
| `idempotency_keys` (existing, extended) / `outbox` | key, caller, operation, tenant, result_ref, state | unique `(tenant_id, caller, operation, key)`; written in the business transaction; no second idempotency store |
| `job_queue` (existing; extended per Feature 95, no new `jobs` table) | `id`, `queue`/`name`, `lease_token` (per-claim fencing generation), `lease_expires_at`, `status`, `effect_id`, `tenant_id`, `organization_id` | CAS on `(id, lease_token)`; stale completion rejected; column names owned by Feature 95 |
| `file_objects` | `id`, `tenant_id`, `organization_id`, `state`, `server_path`, `purpose`, `bytes`, `checksum`, `policy_version`, `legal_hold` | state check constraint with allowed edges; `server_path` server-assigned only |
| `file_reservations` | `ref`, `object_id`, `caller`, `expires_at`, `acknowledged_offset` | opaque ref; no capability stored |
| `file_attachments` | `object_id`, `record_type`, `record_id`, `purpose` | object must be USABLE; unique per (object, record, purpose) |
| `announcement_versions` / `message_versions` | `announcement_id`/`message_id`, `version`, `body_ref`, `audience_snapshot_id` | append-only; unique per version; base-version check |
| `evidence_holds` | `target_ref`, `purpose`, `legal_hold`, `expires_at` | blocks purge and edit-destruction |
| `release_activations` (control plane) | `profile_id`, `manifest_digest`, `state`, `receipt_id`, `updated_at` | check constraint on allowed edges; receipt row required in the same transaction |
| `release_receipts` (control plane) | `receipt_id`, `from_state`, `to_state`, `signers`, `committed_at` | append-only |

JSON is limited to validated extensions (for example scan evidence); status, authority, amounts and queried relationships are typed columns. Verify `@db.Date` versus `@db.Timestamptz` on the correct model for any time predicate; `@db.Decimal` serializes to a JSON string.

---

## Security, Privacy & Offline

| Threat | Control |
|--------|---------|
| Business success without audit (fire-and-forget loss on serverless freeze) | Audit write inside the business transaction; durable pre-attempt before external effects; no swallowed failure on mandatory classes. |
| Audit tampering, truncation, reorder | Append-only grants, hash chain and checkpoints verified across export and restore; separate authority reads audit. |
| Duplicate job effect / stale worker | Lease, generation, compare-and-set, effect identity; authority rechecked at effect time. |
| Public or guessable file path; client-chosen path | Server assigns path; no listing; public URLs unavailable; paths never returned as identity. |
| Capability theft from device storage | Capabilities in request-lifetime memory only; opaque reference persisted; scan tests of every storage surface. |
| Malicious or unsupported content | Quarantine, conclusive scan, content-disposition and rendering bounds, hostile-filename handling. |
| Revoked reader keeps reading | Next-boundary proxy revocation; honest residual exposure; short-lived capability expiry. |
| Purge of held or referenced evidence | Active reference and legal hold block purge; deterministic object identity. |
| Audience expansion / emergency privilege through priority or role label | Server-derived audience; priority carries no authority. |
| Forged or rolled-back activation | Signed manifest, anti-rollback, atomic receipt, forbidden-edge tests. |
| Sandbox or placeholder treated as production | Admission requires accepted authority and enforcer; placeholders admit nothing. |

**PII classes**: audit principal ids and scope (minimized), file content (arbitrary, up to health or identity documents depending on purpose), message and announcement bodies, provider references. Audit never stores raw tokens, credentials or unnecessary sensitive payloads.

**Audit events** (atomic): `audit.integrity.verified|failed`, `file.reserved`, `file.confirmed`, `file.scan.concluded`, `file.attached`, `file.read.issued`, `file.cleanup.purged|denied`, `announcement.published|withdrawn`, `message.version.appended`, `message.retracted`, `release.transition.committed|refused`, `job.generation.claimed`.

**Offline**: online-only in the first profile. For later native profiles: a file selection survives only within approved custody; only an opaque reference and acknowledged checkpoint persist; capabilities never persist; a queued announcement or message is revalidated at effect time and never replayed as an arbitrary HTTP mutation.

---

## Non-Functional Requirements

Provisional targets, frozen from measurement per OWNER-UX-001 (not waivers):

| Area | Requirement |
|------|-------------|
| Latency (p95) | audit write adds <= 30 ms to a mutation (same transaction); reservation <= 400 ms; confirm <= 800 ms (excluding provider transfer); attach <= 300 ms; read issue <= 250 ms; announcement publish <= 500 ms; activation transition <= 1 s. |
| Size and quota | per-file limit and per-tenant quota from D3-FILE-FORMATS; audit search pages <= 100 rows, <= 40 KB gzip; no unbounded list. |
| Portal budget (2-3 GB RAM Android, 3G-class link) | upload routes code-split <= 60 KB gzip; chunked transfer resumable only with proven acknowledged-offset recovery; no image/document preview before USABLE. |
| Scale | per school 1,500 learners and 150 staff; audit facts ~1M per tenant per year with partitioning plan; jobs bounded by lease size; cleanup batched with bounded transactions. |
| Concurrency | claims serialized by generation CAS; confirmation and attach idempotent under concurrent callers; activation transitions serialized per profile. |
| Availability, RPO/RTO | RTO 4 h, RPO 24 h (OWNER-OPS-001); audit and activation receipts durable before acknowledgement; backup/restore proves usable application state, not just provider job success. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | audit categories and error codes language-neutral; user-facing copy translatable; filenames Unicode-safe; timestamps shown in school timezone. |
| Accessibility | WCAG 2.2 AA for upload progress, announcement and audit screens. |
| Retention | audit, file and message retention from approved policy (LB-08); legal hold overrides expiry; no default invented. |

---

## Observability & Operations

- **Logs** (redacted): operation id, `catalogue_operation_id`, `intent_id`, `effect_id`, tenant, school, state transitions, constraint or predicate that denied; never file names, bytes, message bodies, tokens or capability URLs.
- **Metrics**: `audit_write_failed_total{class}` (must be zero for mandatory classes), `audit_integrity_failures_total`, `job_generation_claim_total`, `job_stale_completion_rejected_total`, `job_oldest_age_seconds`, `file_state_total{state}`, `file_quarantine_age_seconds`, `file_scan_unconcluded_age_seconds`, `file_cleanup_blocked_total{reason}`, `read_revocation_residual_total`, `activation_transition_total{from,to}`, `activation_refused_total{reason}`.
- **Traces**: one span per operation; the audit write is a child span of the business transaction; scan callback and cleanup carry the object identity.
- **Alerts and SLO**: page on any mandatory-class audit failure or integrity divergence; page on a job older than the threshold or on duplicate-effect detection; ticket on quarantine age and unconcluded scans; page on an activation transition without receipt (impossible by construction) or on `ENABLED` with expired authority.
- **Audit**: events listed under Security; reading audit is audited by a separate authority.
- **Runbook**: audit integrity divergence; stuck or duplicate job; scanner outage; wrong file attached or read; legal-hold purge request; activation rollback and emergency suspension; restore verification.
- **Support tooling**: operators see states, ids and ages, never content; exceptional disclosure is audited by a separate authority.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation and recovery |
|---------|-----------|------------------------|------------------------------|
| Audit insert fails (reversible mutation) | transaction error | Operation fails, retryable | Whole transaction rolls back (business, audit, outbox, idempotency). |
| Audit insert fails after external initiation | pre-attempt exists | "Being confirmed" | Restricted reconciliation of the original effect identity; no rollback is fabricated. |
| Network loss during upload | client timeout | "Paused. Resume when online." | Resume from acknowledged offset with a freshly authorized capability. |
| Duplicate/concurrent confirm | unique object state | Same result | One quarantined object. |
| Scanner timeout/outage/error | unconcluded age | "Still checking" | Object stays quarantined; retries with the same policy version; attach denied meanwhile. |
| Revoked access mid-read | next boundary check | Read stops at the next request/range/chunk | Residual buffered/in-flight exposure reported honestly. |
| Provider response lost on cleanup/purge | state mismatch | None | Reconcile the same exact object by identity; no false purge or deletion of another object. |
| Worker death mid-job | lease expiry | None | Next generation claims, rechecks authority, reconciles the same effect once. |
| Concurrent edit of a message | base version mismatch | "Message changed; review." | Reload; prior version retained. |
| Lost response on announcement publish | client cannot confirm | Pending notice | Same `intent_id` returns the stored version; no duplicate. |
| Activation transition interrupted | no receipt | Last committed state shown | Reconcile to exactly the committed prior or new state; never reapply. |
| Control-plane outage | health check | Operations denied; not shown as healthy | New business effects denied; narrow reconciliation of initiated effects. |
| Backup restore | restore verification | Honest "restore in progress" | Verify audit chain and file/object consistency before reopening. |

---

## Rollout, Migration & Feature Flags

- **Gating**: `BP-AUDIT-WRITE-001` is a list A row (enabled) and ships with every enabled journey; file, announcement and message operations are disabled and absent in FIRST_SCHOOL_PORTAL_V1 (OWNER-FILE-001, LB-07-COMMS) and each later enablement is a profile increment with its own acceptance evidence; release activation follows ADR-007 and the owner receipts (LB-10-D10-8).
- **Migration order (expand/contract)**: (1) add `audit_facts`, jobs, idempotency/outbox and file tables; (2) dual-write new audit facts in the business transaction while keeping legacy `audit_logs` readable; (3) verify chain integrity and parity; (4) cut reads to `audit_facts`; (5) retire fire-and-forget `log()` for mandatory classes (contract). File tables ship dormant; legacy storage rows are labelled `legacy-preinspection-unscanned` and backfilled per D3-FILE-BACKFILL before any file operation is enabled. Each migration lists preconditions, validation query and restore path.
- **Import**: legacy audit rows are retained read-only and marked `LEGACY_UNCHAINED`; they are never silently promoted into the chain.
- **Flag and kill switch**: per-operation profile flags; platform emergency disable (narrower than promotion, cannot enable operations); file ingestion has its own kill switch that leaves existing objects readable only under current authority.
- **Rollback**: redeploy the prior compatible artifact; additive tables remain; chain continues from the last verified checkpoint; in-flight jobs and reservations remain resumable or expire safely.

---

## Dependencies, Risks & Open Questions

**Upstream/downstream**: [Feature 14](feature-14-domain-persistence.md) (schema, scope, RLS), [Feature 37 — Tenant Isolation](feature-37-tenant-isolation.md), [Feature 34 — Session Custody](feature-34-session-custody.md); consumers: [Feature 9 — Communication Moderation](feature-09-communication-moderation.md), [Feature 10 — Counseling](feature-10-counseling.md), [Feature 16 — Employment Protected Decisions](feature-16-employment-protected-decisions.md), [Feature 54 — API File Issuance](feature-54-api-file-issuance.md), [Feature 95 — Workflow Files Offline Jobs](feature-95-workflow-files-offline-jobs.md), [Feature 56 — API Replay](feature-56-api-replay.md), [Feature 78 — Security Audit](feature-78-security-audit.md).

| Risk | Mitigation |
|------|------------|
| Audit atomicity requires touching `backend/src/audit`, outside the declared D3 paths | Track as OPEN reconciliation of the task write paths (D1 cannot rewrite the catalogue); anchors name the declared files until then. |
| Audit write cost on hot paths | Same-transaction single insert; measured p95 budget; partitioning plan. |
| Scanner choice and policy unknown | Lifecycle is scanner-agnostic; files stay disabled until D3-FILE-FORMATS and scanner policy are decided. |
| Legacy storage rows lack lineage | Label and backfill per D3-FILE-BACKFILL; no legacy row is attachable until inspected. |
| ADR-007 not accepted | State machine and receipts specified non-activating; no ENABLED claim before accepted authority and enforcer. |
| Resumable upload claims without evidence | Resumable only after fresh-process acknowledged-offset recovery evidence; single PUT success is not resumability. |
| Vercel freeze drops post-response work | Awaited committed writes only. |

| Open question | Owner | Due |
|---------------|-------|-----|
| Add `backend/src/audit` (and storage modules), `supabase/migrations/**` and `backend/prisma/schema.prisma` to the D3/D4 declared write paths (no task in `PRODUCT_DEVELOPMENT_TASKS.json` lists migrations or the Prisma schema today) | Engineering lead via plan/catalogue reconciliation | before D3 starts |
| Fate of the client-callable `POST /audit-logs` route | Engineering lead with security review | before D3 starts; recommended default: remove it from every enabled profile and replace any portal caller with the server-side audit of the underlying operation |
| Allowed formats, sizes, scanner policy | Owner (D3-FILE-FORMATS, D3-FILE-BACKFILL) | before any file profile |
| Retention and legal-hold periods for audit, files, messages | Counsel (LB-08) | 2026-11-13 matrix |
| Signing identities, quorum, key custody, revocation SLO for activation | Owner (LB-10-D10-1..8) | before ENABLED |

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
- **OWNER-EXPORT-FILE-SUCCESSORS** (DECIDED). Successors to OWNER-EXPORT-001 and OWNER-FILE-001 (README), including 15 formats/scanner, 17 contract-proof classes, 23 digital resources, 33 Q7 incident attachments, 52 Q1/54 Q3 shared table, 54 Q1 immutability, 60 Q4 evidence types, 69 API-FILE-002, 73 scanner vendor, 74 Q1, 81 O-81-1. **Decided value:** No successor in release 1: no uploads, downloads, attachments, exports, report cards or tenant-facing /backup/* routes, all absent from the build. Evidence and provenance fields are typed references, not attachments (17 contract proof = typed reference class plus issuer and date; 33 incident evidence and 60 evidence = text plus typed references with custody events). A later profile may add files or exports only after (a) a named scanner/malware policy version or a written sig-v1-only risk acceptance, (b) D3-FILE ingestion finished, (c) the G-23 eTag check, (d) counsel-approved recipients and retention, and (e) its own LB-06 cells. Design for that later profile: one shared artifact store (bytes, digest, expiry, retrieval capability) with separate export and issued-document state machines referencing it (52/54); immutability by promotion to an address the issuing capability cannot write, otherwise the object stays quarantined (54 Q1); API-FILE-002 stays open for every profile until then (69). Report cards (Option B) are considered only under the OWNER-EXPORT-001 trigger.
- **O-15-2** (DECIDED). Fate of the client-callable POST /audit-logs route. **Decided value:** Remove it from every enabled profile (absent from the release build) and replace any portal caller with the server-side audit of the underlying operation; audit facts are written only server-side in the same transaction (BP-AUDIT-ATOMICITY-001).
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

Test pyramid for this feature. Every acceptance criterion has at least one executable anchor (see Test Coverage Map and `features/anchors/BPA-DURABLE-PROCESS.json`); an anchor is re-pointed to an existing test only when that test is shown to prove the criterion.

| Layer | What is proven here | Where | Canonical check |
|-------|--------------------|-------|-----------------|
| Unit | D2 helpers: audit-fact schema and chain verifier, job-lease/generation CAS model, file lifecycle edge table, activation state machine and receipt schema; DTO specs for reservation, confirm, attach, announcement, edit and transition bodies; pure functions for hashing and boundary checks. | D2 policy-helper spec; DTO specs; pure helpers | `pnpm --filter backend test -- <file>` |
| Legacy-file isolation regression | INV-TENANCY-061: soft-delete carries tenant, resource id and the authorizing role rows' school scope in one conditional write; sibling-school, tenant-wide, missing and deleted ids refuse without effects. The FR-010 read still refuses foreign and non-USABLE objects. | `backend/src/files/files-management-scope.az-012.spec.ts` | Focused Jest suite; original tenant-only delete fails the refusal cases. File activation remains disabled. |
| Message-link inventory regression | INV-SEC-185 classifies backend sender/renderer URL sites and retains unsafe-link findings; HTML escaping is not proof of single-use token custody. | `backend/src/common/emailed-link-inventory.spec.ts` | Focused Jest suite in gate [84], including execution of the signup URL/message builders. This is inventory evidence, not closure of the remaining signup-token finding. |
| Integration (real PostgreSQL) | Real-PostgreSQL cases: audit insert failure rolls back business+audit+outbox+idempotency; append-only grants reject UPDATE/DELETE on `audit_facts`; chain divergence after delete, reorder and truncate; backup/restore integrity; lease/generation CAS under concurrent claimers; file state check constraint over all edges; legal-hold purge denial; activation edge constraint with atomic receipt; RLS under a non-bypass role. | D3 service specs plus the Docker-backed canonical run | `node scripts/canonical-backend-verification.mjs run` |
| Contract (OpenAPI / generated clients) | Every new or changed operation appears in `backend/openapi.json`; the TypeScript and Dart projections regenerate with no unexplained diff; a DTO change without regeneration fails. | `backend/openapi.json`, `packages/shared`, `packages/dart-sdk` | `npm run swagger:export` and the `openapi-freshness` CI gate |
| End-to-end (Playwright) | No Playwright journey for the disabled operations in the first profile; the audit search screen has a Chromium spec against staging. When files/announcements are enabled: upload-resume-after-reload, scanner-timeout state, revoked-read denial. | `apps/portal/e2e` (only when the operation is enabled in a profile) | `pnpm --filter @brightpath/portal exec playwright test --project=chromium <spec>` |
| Device (Flutter integration) | Not applicable in the first profile. For a later native profile: Flutter integration test kills the process mid-upload and asserts that only the opaque reference and checkpoint persist and that a fresh capability is acquired; scans Drift, preferences and backup-eligible state. | `apps/flutter/integration_test` | `cd apps/flutter && flutter test integration_test` |
| Load / performance | k6: mandatory-class audit write overhead p95; 50 concurrent claims of one expired job generation; reservation/confirm bursts; cleanup batch under bounded transactions; thresholds per Non-Functional Requirements, frozen after LB-24. | k6 scripts under `k6/` or `load-tests/` | `k6 run <script>`; thresholds frozen from LB-24 measurement |
| Security (authz, IDOR, isolation negatives) | Fault-injection matrix (audit, worker, scanner, provider, connection, process); file shortcut attempts (RESERVED to USABLE, QUARANTINED to attached); public URL and caller path; capability persistence scan; revoked-read boundary; purge of held objects; forged and rolled-back activation; sandbox placeholder admission. | D5 acceptance spec plus D3/D4 negative cases | canonical backend run; pentest profile on a non-production target only |

**Coverage and mutation expectations**

- Mutation targets: swallow an audit failure; drop the pre-attempt; allow UPDATE on audit rows; let a stale generation complete; let the scanner outage mark USABLE; let confirm mark attachable; persist a capability; let cleanup ignore `legal_hold`; allow a forbidden activation edge; commit activation without a receipt. Each must fail a named anchor.
- Coverage: touched files meet 99/99/99/81; every state-machine edge (allowed and forbidden) has an anchor.
- Every authorization predicate (tenant, school, resource, relationship, capability) has a negative test that fails when the predicate is removed; a superset test never clears an adverse module on its own.
- Every status-code and error-code branch named in API Requirements has a test; error codes are registered in `ErrorCode` before use.

**Gates that must pass before the feature is reported done**

1. `docker info` shows a live daemon (a dead daemon makes the backend run exit 0 with an empty log); then `node scripts/canonical-backend-verification.mjs run` followed immediately by `... check`. Coverage gate 99/99/99/81 (lines/statements/functions/branches).
2. `bash scripts/ci-local-gates.sh` including the `tsc` gate (ts-jest is transpile-only, so unit tests do not catch deploy-build type errors) and the structural gates (god-file caps: service <= 200 lines, controller <= 150, portal src <= 300, Flutter lib <= 200).
3. OpenAPI freshness: `cd backend && npm run swagger:export`, then regenerate the TypeScript and Dart projections through the pinned scripts and review the whole diff (CI gate `openapi-freshness`).
4. Semgrep invariants ratchet: `bash scripts/semgrep-invariants-ratchet.sh` (finding count may not exceed `.semgrep-baseline`).
5. Portal (when a portal file changes): `pnpm --filter @brightpath/portal test` and the type check of every touched portal file.
6. Specification contract: `python3 -B features/check_specs.py <repo-root> BPA-DURABLE-PROCESS` exits 0.
7. Mutation proof recorded per guard (revert the guard, watch the anchor fail, restore, watch it pass) and the round entry in `scripts/masterpiece/state.json` carries the `spec_clauses` the feature satisfies.

---

## DevSecOps & Supply Chain

**STRIDE per operation**

| Operation | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|-----------|----------|-----------|-------------|------------------------|-------------------|------------------------|
| Mandatory audit write | Forged principal in fact: principal from verified identity | Altering facts: append-only grants, hash chain | Repudiation of an action: audit fact with ids | Payload leakage: minimum fields, redaction | Audit flood: bounded and rate limited | Audit role mutates data: role cannot |
| Job claim / completion | Fake worker: service credential | Stale completion: generation CAS | Dispute over effect: effect id and pre-attempt | Job payload leak: ids only | Stuck jobs: lease expiry, alerts | Worker acts after revocation: authority rechecked |
| File reserve / confirm / scan | Caller impersonation: principal and scope bound to reservation | Object substitution: exact object, byte and type verification | Disputed upload: audit | Path/bucket disclosure: server-assigned, never returned | Quota exhaustion: per-tenant quota | Confirm to usable: only QUARANTINED allowed |
| File attach / read / cleanup | Cross-caller attach: record and caller predicates | Re-pointing an object: lineage and checksum | Disputed read: audit with boundary | Bytes after revocation: next-boundary cutoff, honest residual | Range abuse: bounded ranges | Purge of held object: legal hold |
| Announcement / message edit / retract | Spoofed sender: capability and audience predicate | Silent edits: append-only versions | Retraction dispute: versions retained | Audience expansion via flags: server-derived audience | Publish flood: 10/min | Priority as emergency authority: no effect |
| Release activation transition | Fake signer: signed identities and quorum | Rollback to old manifest: anti-rollback | Unreceipted change: atomic receipt | Manifest leak: digests only | Control-plane outage: denies, not healthy | Plan string or sandbox enables an operation: admission requires authority |

**OWASP mapping**

- ASVS V4 access control, V5 validation (file type/size/name), V8 data protection, V7 logging, V12 files and resources (upload, download, storage), V14 configuration.
- API Top 10 2023: API1 BOLA (file/message ids), API4 unrestricted resource consumption (quota, range), API5 function-level authorization (operator/release routes), API6 sensitive business flows (publish), API8 security misconfiguration (public buckets, RLS), API10 unsafe consumption of APIs (scanner/provider results).

**SAST / DAST / Semgrep**

- Semgrep invariants touched: unchecked-write rule for supabase-js `.insert()/.update()/.rpc()` results, tenant/school predicate rule, no `catch {}` swallow in mandatory audit paths; add rules forbidding persistence of signed URLs in Drift/preferences/queues and forbidding client-chosen storage paths (ratcheted).
- DAST/pentest profile on non-production: public-URL and IDOR probes against the file routes before any enablement; secrets scan includes storage URLs with tokens.

**Secrets, dependencies and release integrity**

- No secret in code, tests, fixtures, logs or OpenAPI examples; test identities are isolated fixtures (INV-SEC rules). Keys and tokens live only in the matching secret store and rotate on the OPS-KEYS-001 cadence; this feature adds no new secret class unless stated in the feature-specific bullets above.
- No new runtime dependency is assumed beyond the existing Supabase storage client; a malware-scanner client or hashing library would need licence, maintenance, CVE review and a pinned lockfile entry, and the scanner is an owner decision (D3-FILE-FORMATS).
- SBOM and signed release: the change ships inside the exact artifact set bound by the release manifest (ADR-007); it adds no unsigned artifact, and a disabled operation is absent from the artifact (LB-06-F15).
- Least privilege: backend `service_role` is used only through tenant/school/resource-scoped queries; any new database role or grant is listed in the migration and reviewed; browser code receives no provider token (ADR-005).

---

## Code Quality & Consistency

**Layering**: controller (thin; DTO validation by class-validator, capability guard, idempotency interceptor, throttler) -> service (business rules, explicit tenant+school+resource predicates, transaction) -> helper (pure or query helpers, uncapped files named `*-helper.ts` / `*.helper.ts` / `*-guard.ts`). Errors are thrown as `DomainException` with a registered `ErrorCode` (DOMAIN.CATEGORY.SPECIFIC) and rendered through the shared exception filter; no ad-hoc error shapes.

**Reuse (do not re-implement)**

- `common/storage-object.ts`, `common/provisioning-saga.helper.ts`, `common/interceptors/idempotency.interceptor.ts`, `common/interceptors/logging.interceptor.ts`, `common/guards/cron-secret.guard.ts`, `common/guards/service-role-bearer.guard.ts`, `common/guards/release-admission.guard.ts`, `common/guards/app-throttler.guard.ts`, `common/ssrf-guard.ts`, `common/pii-mask.util.ts`, `common/natural-key-lock.helper.ts`.
- `events/` (`events.service.ts`, `event-feed-authorization.helper.ts`, `event-feed-cursor.service.ts`, `event-feed-retention.helper.ts`, cron controller) for the durable feed.
- `backend/src/audit` (`AuditService`, controller) as the seam to evolve; `common/errors` (`DomainException`, `ErrorCode`).

**Conventions**

- Names follow the sibling modules; files stay under the god-file caps (extract rather than grow); generated files (`apps/portal/src/integrations/supabase/*`, `supabase/config.toml`, generated OpenAPI clients) are never hand-edited.
- Migrations: `YYYYMMDDHHMMSS_description.sql`, RLS on, `tenant_id` on tenant-scoped tables; no schema change outside `supabase/migrations/`.
- Web uses MUI v7 with `sx` or `styled()` only; Flutter (if ever added) uses Material 3/Cupertino; no cross-surface code sharing beyond generated contracts.
- `common` is shared: keep exported signatures backward compatible; events and common services must stay under the 200-line service cap by extracting helpers.
- The audit module is outside the declared write paths; do not edit it before the write-path reconciliation is recorded.

**Consistency with sibling features**

- Same append-only version pattern as [Feature 10](feature-10-counseling.md) and [Feature 16](feature-16-employment-protected-decisions.md).
- Persistence rules from [Feature 14](feature-14-domain-persistence.md); communication consumers in [Feature 9](feature-09-communication-moderation.md).

---

## UX Content, Design System & Accessibility

Most of this feature is invisible when it works. The visible parts are the audit search for administrators, upload progress when files are enabled, announcement and message history, and the operator release status. Each must be honest about state: "checking" is not "ready", "sent" is not "read", and "retracted" does not mean "unseen".

**Design system and information architecture**

- Navigation: `Settings > Audit log` for administrators; `Platform > Release` for operators; file and announcement entries appear only when their operations are admitted.
- Components: MUI `Table` (paginated), `LinearProgress` with text states, `Stepper` for activation transitions, `Dialog` confirmations, `Alert` for residual-exposure notices; shared theme tokens.
- Patterns: state words carry meaning; forbidden transitions are not shown; confirmations restate effect and reversibility.

**Copy and microcopy** (plain language; every error says what happened and what to do next; never blames the user)

| Situation | Copy |
|-----------|------|
| Upload checking | "We are checking this file. It cannot be used yet." |
| Upload rejected | "This file could not be accepted. Try a different file or ask your administrator." |
| Upload paused | "Upload paused. Reconnect and it will continue." |
| Retract confirm | "Retracting hides this message for people who have not read it. People who already read it still have what they read." |
| Audit empty | "No matching audit entries." |
| Offline | "You are offline. Nothing was saved." |

**Localisation, responsive and low-bandwidth**

- English is the only enabled UI language in the first profile (OWNER-UX-001); strings live in translation keys so that additional locales (including right-to-left Arabic with mirrored layout, Ethiopic and Latin font coverage, plural/number/date formats) are added only with human review (BLUEPRINT.md 12.3). Text expansion of 40% must not clip.
- Responsive from a 360 px phone width to desktop; route-level code splitting; no image or font beyond the shell; list views paginate at 25; the service worker is off for the first profile so no content is cached on the device.

**WCAG 2.2 AA verification** (how each is tested)

| Check | How |
|-------|-----|
| Keyboard operability and visible focus | Vitest + Testing Library keyboard walk; Playwright tab order when e2e exists |
| Screen reader names, roles, live regions | axe checks in Vitest; manual NVDA and TalkBack pass on the main flow |
| Contrast and non-color meaning | token contrast table check; status always has text or icon |
| Touch targets >= 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception) | component spec assertion; manual check on the selected low-end Android phone |
| Text scaling to 200% and reflow at 320 px | Playwright viewport tests |
| Error identification and recovery | scenario tests assert message text and focus placement |

---

## Compliance & Data Governance

- **Data classes and minimisation**: audit facts (principal ids, scope, operation; no payloads), file content (any class depending on purpose; purpose and category are declared at reservation), message and announcement bodies, release metadata. Audit stores the minimum needed to explain an outcome.
- **Lawful basis and consent**: determined per purpose by the LB-08 legal matrix; file purposes that touch health, identity or application documents need their own purpose inventory and retention before enablement.
- **Retention and deletion**: audit, file, message and announcement retention from the approved matrix; legal hold overrides expiry; deletion follows the tombstone ledger (LB-06-F12); backups and restores are covered by the counsel matrix.
- **Subject access and export**: audit facts about a subject are available through the manual rights process in release 1 (LB-08-RIGHTS-INCIDENT); audit export is a separate disabled operation.
- **Cross-border transfer**: storage region and provider per LB-08 transfer analysis; no capability or content leaves the selected regions.
- **Processor obligations**: Supabase (PostgreSQL, Auth, Storage) and Vercel under the data-processing addendum; a malware scanner would be a new subprocessor and needs counsel review.
- **Audit trail**: the audit trail is this feature; reading it is audited by a separate authority.
- **Links**: LB-08, LB-08-SUBPROCESSORS, LB-06-F12, OWNER-FILE-001, D3-FILE-FORMATS, LB-10.

---

## Documentation & Support

Updated in the same change set (a feature is not done while any item is stale):

- `docs/architecture/specs/API_DESIGN_SPEC.md`: storage capability pattern and file states.
- `docs/architecture/ADR/ADR-003-DURABLE-REALTIME-ON-VERCEL.md`: durable events; add reference to idempotency/outbox rules.
- `docs/architecture/ROUTE_CLASSIFICATION.md`: internal routes, operator routes, file routes (unreleased).
- `docs/api/OVERVIEW.md` and `docs/RATE_LIMITING.md`: reservation, read and publish limits.
- `docs/LAUNCH_RUNBOOK.md` and `docs/incident-response.md`: audit divergence, stuck job, wrong file, activation rollback and emergency suspension runbooks.
- `docs/admin-guide.md`: audit log reading guide for school administrators.
- `backend/openapi.json` and the Swagger summaries/descriptions for every operation; error codes listed per operation.
- Release notes entry that states the profile status truthfully (disabled/absent versus enabled) and never claims capability the profile does not enable.

---

## Blueprint Reconciliation

BLUEPRINT.md 2.9 (files and generated documents) and 14.7 define private file objects with separate transfer, quarantine, scan, attach and private-read authorities and forbid provider paths as identity; 2.10 and 14.6 to 15.8 define idempotency, jobs, outbox and audit with atomic commit; 2.8 and chapter 10 define conversations, recipients and durable events; 12.1 and 14.2 describe the proposed publication and release envelope (ADR-007 not accepted). PRODUCT_SPEC converts these into fifteen rows, of which only `BP-AUDIT-WRITE-001` is in FIRST_SCHOOL_PORTAL_V1 list A.

### BLUEPRINT.md spans behind this feature

| Candidate | Requirements | BLUEPRINT.md lines and heading | Reviewed outcome |
|-----------|--------------|--------------------------------|------------------|
| `BP-CAND-0060` | `BP-ANNOUNCEMENT-001`, `BP-MESSAGE-EDIT-001`, `BP-MESSAGE-RETRACT-001` | L501-506 (2.8 Conversations, recipients and durable events) | Availability, delivery and read receipts cannot be conflated. |
| `BP-CAND-0062` | `BP-FILE-ATTACH-001`, `BP-FILE-RESERVE-001` | L514-519 (2.9 Files and generated documents) | Business attachments reference private file objects, not provider paths. |
| `BP-CAND-0063` | `BP-FILE-ATTACH-001`, `BP-FILE-CLEANUP-001`, `BP-FILE-CONFIRM-001`, `BP-FILE-READ-001` … | L520-532 (2.9 Files and generated documents) | Transfer, quarantine, scan, attach and private read remain separate authorities. |
| `BP-CAND-0064` | `BP-FILE-ATTACH-001`, `BP-FILE-CAPABILITY-CUSTODY-001`, `BP-FILE-CONFIRM-001`, `BP-FILE-SCAN-001` | L533-548 (2.9 Files and generated documents) | Legacy file paths cannot masquerade as the required safe lifecycle. |
| `BP-CAND-0067` | `BP-DURABLE-JOB-EFFECT-001` | L562-568 (2.10 Idempotency, jobs, outbox and audit) | Durable jobs carry bounded recoverable effect state. |
| `BP-CAND-0068` | `BP-AUDIT-INTEGRITY-001`, `BP-AUDIT-WRITE-001` | L569-574 (2.10 Idempotency, jobs, outbox and audit) | Required audit cannot be lost while a business transition succeeds. |
| `BP-CAND-0071` | `BP-RELEASE-ACTIVATION-001` | L591-604 (2.12 Candidate-domain boundaries) | Specialist families stay in scope while each gains atomic contracts. |
| `BP-CAND-0074` | `BP-BLUEPRINT-0074-001` | L621-626 (2.14 Persistence acceptance evidence) | Independent adverse fixtures can falsify persistence guarantees. |
| `BP-CAND-0089` | `BP-RELEASE-ACTIVATION-001` | L751-759 (3.6 Entitlement and quota) | Entitlements are checked at effect time, independently of UI locks. |
| `BP-CAND-0137` | `BP-RELEASE-ACTIVATION-001` | L1203-1206 (Protected boundary) | Publication and release gating precede paid effects. |
| `BP-CAND-0140` | `BP-AUDIT-INTEGRITY-001`, `BP-AUDIT-WRITE-001` | L1224-1227 (Protected boundary) | Authorization audit explains outcomes without becoming a data leak. |
| `BP-CAND-0159` | `BP-AUDIT-WRITE-001` | L1401-1405 (4.10 Authentication Security Controls) | Security actions emit durable redacted outcomes with operational recovery. |
| `BP-CAND-0170` | `BP-RELEASE-ACTIVATION-001` | L1446-1450 (5.1 Shared candidate contract) | Prototype or plan presence cannot admit specialist effects. |
| `BP-CAND-0188` | `BP-FILE-READ-001` | L1601-1607 (6.6 Report-card issuance) | Report delivery is independent of publication and respects current recipients. |
| `BP-CAND-0194` | `BP-FILE-ATTACH-001` | L1663-1664 (7.2 Admission state machine) | Applicants submit minimum accessible data and usable file references. |
| `BP-CAND-0214` | `BP-FILE-ATTACH-001`, `BP-FILE-CONFIRM-001`, `BP-FILE-READ-001`, `BP-FILE-SCAN-001` | L1795-1802 (7.7 Privacy, files and acceptance evidence) | Learner documents obey purpose inventory and private-ingest lifecycle. |
| `BP-CAND-0222` | `BP-FILE-ATTACH-001`, `BP-FILE-CONFIRM-001`, `BP-FILE-SCAN-001` | L1847-1851 (8.1 Staff identity, employment and access boundaries) | Employment evidence is private and lifecycle-verified. |
| `BP-CAND-0243` | `BP-FILE-READ-001` | L1971-1981 (8.5 Grievance, safeguarding and exit candidate) | Exit coordinates separate security, custody, payroll and record duties. |
| `BP-CAND-0282` | `BP-ANNOUNCEMENT-001` | L2244-2250 (10.1 Conversation and content contract) | Messages bind server-derived audience, content and purpose. |
| `BP-CAND-0283` | `BP-ANNOUNCEMENT-001`, `BP-MESSAGE-EDIT-001`, `BP-MESSAGE-RETRACT-001` | L2251-2256 (10.1 Conversation and content contract) | Message editing and moderation preserve attributable content history. |
| `BP-CAND-0285` | `BP-ANNOUNCEMENT-001` | L2264-2270 (10.2 Audience and recipient materialization) | Audience snapshots create exact per-recipient channel operations. |
| `BP-CAND-0325` | `BP-FILE-ATTACH-001`, `BP-FILE-CONFIRM-001`, `BP-FILE-RESERVE-001`, `BP-FILE-SCAN-001` | L2500 (11.5 Per-journey activation contract) | Offline file drafts retain selection intent without claiming server custody. |
| `BP-CAND-0327` | `BP-FILE-ATTACH-001`, `BP-FILE-CAPABILITY-CUSTODY-001`, `BP-FILE-CONFIRM-001`, `BP-FILE-RESERVE-001` … | L2508-2518 (11.6 File transfer under unreliable connectivity) | File byte capabilities do not authorize confirmation, scan or attachment. |
| `BP-CAND-0328` | `BP-FILE-CAPABILITY-CUSTODY-001` | L2519-2527 (11.6 File transfer under unreliable connectivity) | File transport support claims follow measured interruption evidence. |
| `BP-CAND-0336` | `BP-RELEASE-ACTIVATION-001` | L2598-2605 (12.1 Proposed versioned profile model) | Profile activation rejects missing, stale or rollback-invalid authority. |
| `BP-CAND-0369` | `BP-FILE-ATTACH-001` | L2915-2922 (13.6 Forms and high-integrity actions) | Long drafts and file controls preserve custody and lifecycle truth. |
| `BP-CAND-0385` | `BP-RELEASE-ACTIVATION-001` | L3065-3082 (14.2 Proposed publication and release envelope (ADR-007 not accepted)) | Require published operation, signed profile, current authority and healthy dependencies before business effects. |
| `BP-CAND-0397` | `BP-FILE-RESERVE-001` | L3184-3189 (14.7 Files and documents) | Reserve exact private file purpose, scope, size, type and quota before transfer. |
| `BP-CAND-0400` | `BP-FILE-CONFIRM-001` | L3200-3203 (14.7 Files and documents) | Confirm exact stored object/version/digest only into quarantine. |
| `BP-CAND-0401` | `BP-FILE-ATTACH-001`, `BP-FILE-CLEANUP-001`, `BP-FILE-SCAN-001` | L3204-3208 (14.7 Files and documents) | Separate scan, usable-object attachment and expired/rejected cleanup transitions. |
| `BP-CAND-0402` | `BP-FILE-ATTACH-001`, `BP-FILE-CAPABILITY-CUSTODY-001`, `BP-FILE-CONFIRM-001`, `BP-FILE-READ-001` … | L3209-3214 (14.7 Files and documents) | Promote verified bytes to a capability-inaccessible immutable version before scan and attachment. |
| `BP-CAND-0403` | `BP-FILE-READ-001` | L3215-3218 (14.7 Files and documents) | Reauthorize exact file versions and declare bounded residual download exposure. |
| `BP-CAND-0404` | `BP-FILE-CLEANUP-001`, `BP-FILE-READ-001` | L3219-3222 (14.7 Files and documents) | Bound content disposition, rendering, range/cache behavior and retention/legal-hold cleanup. |
| `BP-CAND-0431` | `BP-AUDIT-WRITE-001` | L3441-3447 (15.7 Durable audit and observability) | Commit mandatory audit/outbox evidence atomically with internal business state. |
| `BP-CAND-0443` | `BP-RELEASE-ACTIVATION-001` | L3551-3557 (16.1 Provider registry and release gate) | Refuse provider activation from SDK presence, placeholders, sandbox-only evidence or stale profiles. |
| `BP-CAND-0479` | `BP-MESSAGE-EDIT-001`, `BP-MESSAGE-RETRACT-001` | L3870-3874 (17.7 Durable messaging) | Separate moderation, safeguarding and emergency authority from ordinary message priority. |
| `BP-CAND-0480` | `BP-FILE-ATTACH-001`, `BP-FILE-CLEANUP-001`, `BP-FILE-CONFIRM-001`, `BP-FILE-RESERVE-001` … | L3877-3887 (17.8 File and document lifecycle) | Enforce the reserved-to-quarantined-to-usable file state machine with separate attachment authority. |
| `BP-CAND-0481` | `BP-FILE-READ-001` | L3888-3893 (17.8 File and document lifecycle) | State and enforce per-object retrieval authority and irreversible disclosure boundaries. |
| `BP-CAND-0593` | `BP-AUDIT-WRITE-001` | L5472-5475 (Appeal Process) | Retain original and corrected grade provenance in the audit chain. |
| `BP-CAND-0599` | `BP-FILE-ATTACH-001` | L5531-5535 (Postgraduate Research Workflow) | Protect research draft bytes, intellectual property and version lineage without ambient collaborator access. |
| `BP-CAND-0620` | `BP-FILE-ATTACH-001` | L5722-5726 (Attachment Workflow) | Retain attributable versioned placement log attestations without treating timestamps as proof. |
| `BP-CAND-0636` | `BP-FILE-ATTACH-001` | L5979-5999 (assignments) | Validate submission format and attachment policy under effective creator authority. |
| `BP-CAND-0638` | `BP-FILE-ATTACH-001` | L6037-6040 (assignment_submissions) | Accept attachments only through exact usable-object references with quarantine kept separate. |
| `BP-CAND-0654` | `BP-FILE-ATTACH-001` | L6389-6398 (Assignment Workflow) | Submit learner work idempotently and report transfer, quarantine and submission states truthfully. |

### Contradictions and their resolution

| # | BLUEPRINT.md / prototype says | PRODUCT_SPEC / owner decision / profile says | Resolution |
|---|-------------------------------|-----------------------------------------------|------------|
| C1 | Prototype `AuditService.log()` is fire-and-forget ("a dropped audit row is tolerable"); `logAwait()` swallows database failures. | `BP-AUDIT-WRITE-AC-001`: injected audit-write failure rolls back the mutation; `BP-BLUEPRINT-0431`: an unaudited committed mutation is not excusable. | Resolved by this spec for mandatory classes (audit in the business transaction; pre-attempt for external effects). OPEN: the change touches `backend/src/audit`, outside the declared D3 write paths; engineering lead must reconcile the catalogue. |
| C2 | BLUEPRINT.md 2.9 and 0064 note legacy storage, multipart and confirm paths exist, with public URLs, separately persisted capabilities and immediate usable attachment. | `BP-FILE-*` rows and OWNER-FILE-001: no private file operations in release 1; all `BP-FILE-*` rows absent from the build. | Resolved: absent per LB-06-F15; legacy rows labelled and backfilled per D3-FILE-BACKFILL (amended) before any enablement; conformance evidence behind containment is separate. |
| C3 | API_DESIGN_SPEC lines 406 to 431 allow typed Drift to hold an upload checkpoint; the PRODUCT_SPEC source class for `BP-FILE-CAPABILITY-CUSTODY-001` is `CONFLICT_REPAIR_PENDING_SOURCE_RECONCILIATION`. | The row prohibits persisting any bearer capability and allows only an opaque non-authorizing reference plus acknowledged checkpoint. | Resolved by adopting the stricter row text; API_DESIGN_SPEC already says persisting a provider capability would need a future accepted encrypted-custody ADR. OPEN: reconcile remaining native-architecture wording (owner: engineering lead). |
| C4 | LB-07-COMMS: messaging, announcements and push stay disabled and absent in V1; the prototype exposes announcement and messaging routes (`POST /messages` admits every authenticated role via `@SkipRoles`). | `BP-ANNOUNCEMENT-001`, `BP-MESSAGE-EDIT-001`, `BP-MESSAGE-RETRACT-001` describe the target behavior. | Resolved by scope: Release Status is disabled and absent; the unrestricted message route is a defect to fix in whichever profile enables messaging (decision LB-07-COMMS). |
| C5 | BLUEPRINT.md 12.1 and 14.2 present the release envelope as proposed; `BP-RELEASE-ACTIVATION-001` is a control with source class `BLUEPRINT_RISK_DERIVED_PENDING_OWNER_ADR`. | LB-10 decisions and ADR-007 amendments (A1 to A7) are `amended`, not accepted (LB-10-ACCEPT). | OPEN: owner decisions LB-10-D10-1..8 and LB-10-ACCEPT. This spec defines the state machine and receipts only; no production activation is claimed. |
| C6 | Prototype event feed and gateway use process-local assumptions in places. | ADR-003 accepts durable cross-instance events and supersedes process-local SSE and direct client Realtime. | Resolved: events module changes follow ADR-003; durability claims need committed rows. |
| C7 | PRODUCT_SPEC attaches consumer-specific examples to the generic file rows (application and identity documents, bank certificates, assignment attachments, report-card publication and retrieval, payslip access after exit). | The consumer features own their domain wording and policy (purpose inventory, recipients, retention). | Resolved by scope: this feature proves the generic invariant for each example (no attach after confirm alone, no shortcut to usable, current-authority read, honest residual exposure); admissions, academic publication, assessment, employment-exit and payroll features prove their own domain rules. |
| C8 | BLUEPRINT.md 12.4 rejects a "3G" label alone as test evidence and requires measured physical-device and network pressure; the feature template's Non-Functional section asks for 3G-class budgets. | OWNER-UX-001-Q1: a profile no better than Lighthouse "Slow 4G", at most 3 GB RAM device; no numeric budget until measured. | Resolved: NFR targets provisional until LB-24 measurement. |
| C9 | The declared D3 to D5 write paths are `backend/src/common` (114 files) and `backend/src/events` (19 files) plus one portal test; none lists `backend/src/audit`, the file/storage and messaging modules, `supabase/migrations`, `backend/prisma/schema.prisma`, `backend/openapi.json`, `packages/*` or any `apps/flutter` / `packages/dart-sdk` path, yet this spec requires the audit chain, file lifecycle tables, announcement and message-version changes and regenerated clients, and `BP-FILE-CAPABILITY-CUSTODY-AC-001` requires inspecting Drift, preferences, queues and backup-eligible state on a device. | The task catalogue is the graph's authority; D1 cannot rewrite it. | OPEN: write-path reconciliation by the engineering lead (extends C1). Until then every anchor sits in the nearest declared `common` or `events` spec, which is placement and not evidence that existing code satisfies the criterion. The Drift and preference inspection clause cannot be proven by a `JEST-CASE`; it is `N/A` for the online-only first profile and owed as a `DART-CASE` or `DEVICE-CASE` anchor by [Feature 26](feature-26-native-session-custody.md), [Feature 27](feature-27-offline-boundaries.md) and [Feature 28](feature-28-offline-recovery.md) before any native file transfer is enabled. |

---

## Acceptance Criteria (Gherkin)

**Background** (applies to every scenario below)

*   **Given** tenant A as a standalone school S1, and tenant B with a group root and two sibling leaf schools S2 and S3, exist for isolation tests (ADR-006)
*   **And** a school administrator, a teacher, an operator, a release-authority principal with signed identity, a service-role scanner callback and a cron caller are available
*   **And** fault injection is available at each boundary: audit insert, job worker death, scanner timeout, provider response loss, connection loss and process restart
*   **And** every protected mutation writes its audit fact in the same transaction

### US-15.1 — Commit audit facts atomically and keep them tamper-evident

#### Scenario: BP-AUDIT-WRITE-AC-001: Injected audit-write failure at each boundary proves
*   **Covers:** `BP-AUDIT-WRITE-001` / `BP-AUDIT-WRITE-AC-001`
*   **Given** a protected mutation, read, disclosure or external effect is performed with audit failure injected at a boundary
*   **When** an audit-write failure is injected at each boundary: before the business write, between the business write and the outbox, and before and after an external effect is initiated
*   **Then** injected audit-write failure at each boundary proves rollback-before-effect or durable pre-attempt plus restricted reconciliation exactly as `BP-AUDIT-ATOMICITY-001` specifies

#### Scenario: BP-BLUEPRINT-0068-R03-AC-001: Inject audit insertion failure into reversible mutation
*   **Covers:** `BP-AUDIT-WRITE-001` / `BP-BLUEPRINT-0068-R03-AC-001` (owner BP-AUDIT-WRITE-001)
*   **Given** the Background holds and the outcome owned by `BP-AUDIT-WRITE-001` is in scope: commit the minimum required audit fact with one protected mutation/read/disclosure/effect class
*   **When** the verification step is performed: Inject audit insertion failure into reversible mutation
*   **Then** rollback
*   **And** after external initiation retain durable preattempt and reconcile rather than relabeling the effect

#### Scenario: BP-BLUEPRINT-0140-R01-AC-001: Inspect allowed/denied operation audit for category, scope/purpose
*   **Covers:** `BP-AUDIT-WRITE-001` / `BP-BLUEPRINT-0140-R01-AC-001` (owner BP-AUDIT-WRITE-001)
*   **Given** the Background holds and the outcome owned by `BP-AUDIT-WRITE-001` is in scope: commit the minimum required audit fact with one protected mutation/read/disclosure/effect class
*   **When** the verification step is performed: Inspect allowed/denied operation audit for category, scope/purpose and policy version
*   **Then** raw protected payload or use of audit role for operational mutation must fail

#### Scenario: BP-BLUEPRINT-0159-R01-AC-001: Inject audit/telemetry failure across login, invite, recovery
*   **Covers:** `BP-AUDIT-WRITE-001` / `BP-BLUEPRINT-0159-R01-AC-001` (owner BP-AUDIT-WRITE-001)
*   **Given** the Background holds and the outcome owned by `BP-AUDIT-WRITE-001` is in scope: commit the minimum required audit fact with one protected mutation/read/disclosure/effect class
*   **When** the verification step is performed: Inject audit/telemetry failure across login, invite, recovery, factor and elevation
*   **Then** required audit blocks reversible transition and missing operational signal cannot report healthy

#### Scenario: BP-BLUEPRINT-0431-AC-001: For a reversible internal mutation whose audit is mandatory
*   **Covers:** `BP-AUDIT-WRITE-001` / `BP-BLUEPRINT-0431-AC-001` (owner BP-AUDIT-WRITE-001)
*   **Given** the Background holds and the outcome owned by `BP-AUDIT-WRITE-001` is in scope: commit the minimum required audit fact with one protected mutation/read/disclosure/effect class
*   **When** an audit-write failure is injected into a reversible internal mutation whose audit is mandatory, and separately into an external effect before and after initiation, with the response lost
*   **Then** for a reversible internal mutation whose audit is mandatory, injected audit-write failure rolls back the entire business/audit/outbox/idempotency transaction
*   **And** an indeterminate label cannot excuse a committed unaudited mutation
*   **And** separately, an external effect requires a durable pre-attempt fact before initiation
*   **And** response loss after a possible effect retains that original identity and restricted reconciliation without fabricating rollback

#### Scenario: BP-BLUEPRINT-0593-R01-AC-001: Correct a grade and delete the original audit value
*   **Covers:** `BP-AUDIT-WRITE-001` / `BP-BLUEPRINT-0593-R01-AC-001` (owner BP-AUDIT-WRITE-001)
*   **Given** the Background holds and the outcome owned by `BP-AUDIT-WRITE-001` is in scope: commit the minimum required audit fact with one protected mutation/read/disclosure/effect class
*   **When** the verification step is performed: Correct a grade and delete the original audit value
*   **Then** integrity checks fail because original/new values and the reason must remain linked

#### Scenario: BP-AUDIT-EXPORT-AC-001: Integrity verification, stable cohort, redaction, scope
*   **Covers:** `BP-AUDIT-INTEGRITY-001` / `BP-AUDIT-EXPORT-AC-001`
*   **Given** audit facts exist in live storage, an export and a restored backup
*   **When** the audit facts are exported, the export and a backup are restored, and a fact is altered, reordered or truncated in each copy
*   **Then** integrity verification, stable cohort, redaction, scope, chain/checkpoint evidence and `BP-EXPORT-001` lifecycle survive backup/restore and detect alteration/truncation

#### Scenario: BP-BLUEPRINT-0068-R02-AC-001: Inject audit insertion failure into reversible mutation
*   **Covers:** `BP-AUDIT-INTEGRITY-001` / `BP-BLUEPRINT-0068-R02-AC-001` (owner BP-AUDIT-INTEGRITY-001)
*   **Given** the Background holds and the outcome owned by `BP-AUDIT-INTEGRITY-001` is in scope: audit facts are append-only and versioned; correction adds a linked fact
*   **When** the verification step is performed: Inject audit insertion failure into reversible mutation
*   **Then** rollback
*   **And** after external initiation retain durable preattempt and reconcile rather than relabeling the effect

#### Scenario: BP-BLUEPRINT-0140-R02-AC-001: Inspect allowed/denied operation audit for category, scope/purpose
*   **Covers:** `BP-AUDIT-INTEGRITY-001` / `BP-BLUEPRINT-0140-R02-AC-001` (owner BP-AUDIT-INTEGRITY-001)
*   **Given** the Background holds and the outcome owned by `BP-AUDIT-INTEGRITY-001` is in scope: audit facts are append-only and versioned; correction adds a linked fact
*   **When** the verification step is performed: Inspect allowed/denied operation audit for category, scope/purpose and policy version
*   **Then** raw protected payload or use of audit role for operational mutation must fail

---

### US-15.2 — Recover durable jobs without duplicate effects

#### Scenario: BP-DURABLE-JOB-EFFECT-AC-001: After a leased job's worker dies, another instance claims
*   **Covers:** `BP-DURABLE-JOB-EFFECT-001` / `BP-DURABLE-JOB-EFFECT-AC-001`
*   **Given** a durable job holds a lease and its worker dies
*   **When** the worker holding the lease dies mid-effect, a second instance claims the job after expiry, and the original worker's late completion arrives
*   **Then** after a leased job's worker dies, another instance claims only the expired generation, revalidates authority and reconciles the same effect
*   **And** stale worker completion cannot win CAS

#### Scenario: BP-BLUEPRINT-0074-AC-001: Remove each applicable predicate, namespace constraint
*   **Covers:** `BP-BLUEPRINT-0074-001` / `BP-BLUEPRINT-0074-AC-001`
*   **Given** the persistence guarantees of the platform are exercised with independently built two-tenant and sibling-school fixtures
*   **When** the verification step is performed: Remove each applicable predicate, namespace constraint, decimal/date conversion, CAS and history link
*   **Then** independently built two-tenant/sibling-school cases must fail before restoration passes

---

### US-15.3 — Reserve, transfer and confirm a file into quarantine only

#### Scenario: BP-FILE-RESERVE-AC-001: Wrong scope/purpose/type/size, quota, replay/concurrency and expiry
*   **Covers:** `BP-FILE-RESERVE-001` / `BP-FILE-RESERVE-AC-001`
*   **Given** a caller requests an upload reservation for a purpose and scope
*   **When** a caller requests reservations with a wrong scope, purpose, type or size, over quota, replayed, concurrently and after expiry, and supplies its own path
*   **Then** wrong scope/purpose/type/size, quota, replay/concurrency and expiry yield one reservation or refusal without client-chosen path/public access

#### Scenario: BP-BLUEPRINT-0062-R01-AC-001: Submit a public URL or caller bucket/path as attachment identity
*   **Covers:** `BP-FILE-RESERVE-001` / `BP-BLUEPRINT-0062-R01-AC-001` (owner BP-FILE-RESERVE-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-RESERVE-001` is in scope: reserve one bounded object transfer for one authorized caller/purpose/expected byte contract
*   **When** the verification step is performed: Submit a public URL or caller bucket/path as attachment identity
*   **Then** reject
*   **And** reserve/confirm binds scope, expected/detected bytes, checksum, retention and object lineage

#### Scenario: BP-BLUEPRINT-0325-R01-AC-001: A selected local file survives only within approved custody
*   **Covers:** `BP-FILE-RESERVE-001` / `BP-BLUEPRINT-0325-R01-AC-001` (owner BP-FILE-RESERVE-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-RESERVE-001` is in scope: reserve one bounded object transfer for one authorized caller/purpose/expected byte contract
*   **When** a selected local file moves through reserve, transfer, quarantine confirmation and usable scan, and attachment is attempted after each step
*   **Then** a selected local file survives only within approved custody
*   **And** it cannot attach until reserve, transfer, quarantine confirmation and usable scan complete as separate states

#### Scenario: BP-BLUEPRINT-0327-R01-AC-001: A client cannot choose/persist bucket paths or signed capabilities
*   **Covers:** `BP-FILE-RESERVE-001` / `BP-BLUEPRINT-0327-R01-AC-001` (owner BP-FILE-RESERVE-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-RESERVE-001` is in scope: reserve one bounded object transfer for one authorized caller/purpose/expected byte contract
*   **When** the client submits its own bucket path or signed capability, exact bytes are confirmed, a scan fails, and a usable file is attached without a new attachment authorization
*   **Then** a client cannot choose/persist bucket paths or signed capabilities
*   **And** exact bytes confirm only to quarantine, failed scans never become usable, and usable files require a new attachment authorization

#### Scenario: BP-BLUEPRINT-0397-AC-001: Reserve an oversized, over-quota or wrong-purpose file using
*   **Covers:** `BP-FILE-RESERVE-001` / `BP-BLUEPRINT-0397-AC-001` (owner BP-FILE-RESERVE-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-RESERVE-001` is in scope: reserve one bounded object transfer for one authorized caller/purpose/expected byte contract
*   **When** the verification step is performed: Reserve an oversized, over-quota or wrong-purpose file using a caller-selected path
*   **Then** reject it before issuing upload authority and assign paths only on the server

#### Scenario: BP-BLUEPRINT-0480-R01-AC-001: Walk every file edge and attempt RESERVED-to-USABLE
*   **Covers:** `BP-FILE-RESERVE-001` / `BP-BLUEPRINT-0480-R01-AC-001` (owner BP-FILE-RESERVE-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-RESERVE-001` is in scope: reserve one bounded object transfer for one authorized caller/purpose/expected byte contract
*   **When** the verification step is performed: Walk every file edge and attempt RESERVED-to-USABLE or QUARANTINED-to-attached shortcuts
*   **Then** confirmation, scan and attachment remain separately authorized transitions
*   **And** continuing the step: expire an abandoned reservation and reject a scanned upload: each enters its declared cleanup path
*   **And** active references or legal hold deny purge
*   **And** duplicate workers and lost provider responses reconcile the same exact object without false purge or deletion of another object

#### Scenario: BP-FILE-CONFIRM-AC-001: Lost/duplicate/concurrent confirmation, wrong object/size/signature
*   **Covers:** `BP-FILE-CONFIRM-001` / `BP-FILE-CONFIRM-AC-001`
*   **Given** bytes have been transferred to the exact capability for a reservation
*   **When** confirmation is lost, duplicated and run concurrently, and is attempted with a wrong object, size or signature and after the reservation expired or was revoked
*   **Then** lost/duplicate/concurrent confirmation, wrong object/size/signature and expired/revoked reservation produce one quarantined object or refusal—never a usable attachment

#### Scenario: BP-BLUEPRINT-0063-R01-AC-001: Confirm valid bytes and assert QUARANTINED
*   **Covers:** `BP-FILE-CONFIRM-001` / `BP-BLUEPRINT-0063-R01-AC-001` (owner BP-FILE-CONFIRM-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-CONFIRM-001` is in scope: confirm stored bytes into quarantine after exact reservation/object/byte/type verification
*   **When** the verification step is performed: Confirm valid bytes and assert QUARANTINED only
*   **Then** scanner outage cannot make USABLE, rejected objects cannot attach, and cleanup preserves legal-held active references

#### Scenario: BP-BLUEPRINT-0064-R01-AC-001: Inspect every legacy storage/multipart/confirm path and client
*   **Covers:** `BP-FILE-CONFIRM-001` / `BP-BLUEPRINT-0064-R01-AC-001` (owner BP-FILE-CONFIRM-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-CONFIRM-001` is in scope: confirm stored bytes into quarantine after exact reservation/object/byte/type verification
*   **When** the verification step is performed: Inspect every legacy storage/multipart/confirm path and client checkpoint
*   **Then** any public URL, separately persisted capability or immediate usable attachment blocks conformance even behind release containment

#### Scenario: BP-BLUEPRINT-0214-R01-AC-001: An application/health/identity document cannot attach after confirm
*   **Covers:** `BP-FILE-CONFIRM-001` / `BP-BLUEPRINT-0214-R01-AC-001` (owner BP-FILE-CONFIRM-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-CONFIRM-001` is in scope: confirm stored bytes into quarantine after exact reservation/object/byte/type verification
*   **When** an application, health or identity document is confirmed and then attached or read through a separate provider path, and each field and object is inspected for purpose, recipients, retention and read authority
*   **Then** an application/health/identity document cannot attach after confirm alone or expose a separate provider path
*   **And** each field/object has purpose, recipients, retention and current-authority read

#### Scenario: BP-BLUEPRINT-0222-R01-AC-001: Attach a bank certificate or ID only after separate conclusive scan
*   **Covers:** `BP-FILE-CONFIRM-001` / `BP-BLUEPRINT-0222-R01-AC-001` (owner BP-FILE-CONFIRM-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-CONFIRM-001` is in scope: confirm stored bytes into quarantine after exact reservation/object/byte/type verification
*   **When** the verification step is performed: Attach a bank certificate or ID only after separate conclusive scan and authorized attach
*   **Then** generic JSON URL/public link cannot substitute for approved file ID

#### Scenario: BP-BLUEPRINT-0325-R02-AC-001: A selected local file survives only within approved custody
*   **Covers:** `BP-FILE-CONFIRM-001` / `BP-BLUEPRINT-0325-R02-AC-001` (owner BP-FILE-CONFIRM-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-CONFIRM-001` is in scope: confirm stored bytes into quarantine after exact reservation/object/byte/type verification
*   **When** a selected local file moves through reserve, transfer, quarantine confirmation and usable scan, and attachment is attempted after each step
*   **Then** a selected local file survives only within approved custody
*   **And** it cannot attach until reserve, transfer, quarantine confirmation and usable scan complete as separate states

#### Scenario: BP-BLUEPRINT-0327-R03-AC-001: A client cannot choose/persist bucket paths or signed capabilities
*   **Covers:** `BP-FILE-CONFIRM-001` / `BP-BLUEPRINT-0327-R03-AC-001` (owner BP-FILE-CONFIRM-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-CONFIRM-001` is in scope: confirm stored bytes into quarantine after exact reservation/object/byte/type verification
*   **When** the client submits its own bucket path or signed capability, exact bytes are confirmed, a scan fails, and a usable file is attached without a new attachment authorization
*   **Then** a client cannot choose/persist bucket paths or signed capabilities
*   **And** exact bytes confirm only to quarantine, failed scans never become usable, and usable files require a new attachment authorization

#### Scenario: BP-BLUEPRINT-0400-AC-001: Confirm a correct upload and assert the only resulting state
*   **Covers:** `BP-FILE-CONFIRM-001` / `BP-BLUEPRINT-0400-AC-001` (owner BP-FILE-CONFIRM-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-CONFIRM-001` is in scope: confirm stored bytes into quarantine after exact reservation/object/byte/type verification
*   **When** the verification step is performed: Confirm a correct upload
*   **Then** the only resulting state is QUARANTINED with no attachment or USABLE transition

#### Scenario: BP-BLUEPRINT-0480-R03-AC-001: Walk every file edge and attempt RESERVED-to-USABLE
*   **Covers:** `BP-FILE-CONFIRM-001` / `BP-BLUEPRINT-0480-R03-AC-001` (owner BP-FILE-CONFIRM-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-CONFIRM-001` is in scope: confirm stored bytes into quarantine after exact reservation/object/byte/type verification
*   **When** the verification step is performed: Walk every file edge and attempt RESERVED-to-USABLE or QUARANTINED-to-attached shortcuts
*   **Then** confirmation, scan and attachment remain separately authorized transitions
*   **And** continuing the step: expire an abandoned reservation and reject a scanned upload: each enters its declared cleanup path
*   **And** active references or legal hold deny purge
*   **And** duplicate workers and lost provider responses reconcile the same exact object without false purge or deletion of another object

#### Scenario: BP-FILE-CAPABILITY-CUSTODY-AC-001: Upload and private-read tests inspect Drift/preferences, queues
*   **Covers:** `BP-FILE-CAPABILITY-CUSTODY-001` / `BP-FILE-CAPABILITY-CUSTODY-AC-001`
*   **Given** an upload or private read has been issued a bearer capability and the client process is killed
*   **When** the client process is killed mid-upload and mid-read, its stores are inspected before and after, and the client restarts holding only the opaque reference while expiry, revocation, a principal switch and a concurrent offset change occur
*   **Then** upload and private-read tests inspect Drift/preferences, queues, cache, logs, telemetry/crash payloads and backup- eligible state before and after process death and prove that no capability or provider path persists
*   **And** restart from only the opaque non-authorizing reference must reauthenticate and obtain a freshly authorized capability or a typed denial
*   **And** upload reacquisition revalidates caller/purpose/scope/object and current offset
*   **And** read reacquisition revalidates caller/relationship/purpose/scope/object and variant
*   **And** expiry, revocation, tenant/principal switch, concurrent offset change and lost reacquisition response cannot widen access or duplicate confirmation

#### Scenario: BP-BLUEPRINT-0064-R02-AC-001: Inspect every legacy storage/multipart/confirm path and client
*   **Covers:** `BP-FILE-CAPABILITY-CUSTODY-001` / `BP-BLUEPRINT-0064-R02-AC-001` (owner BP-FILE-CAPABILITY-CUSTODY-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-CAPABILITY-CUSTODY-001` is in scope: a direct upload or read bearer capability, including its URL, token and required authorization-bearing headers, is a credential
*   **When** the verification step is performed: Inspect every legacy storage/multipart/confirm path and client checkpoint
*   **Then** any public URL, separately persisted capability or immediate usable attachment blocks conformance even behind release containment

#### Scenario: BP-BLUEPRINT-0327-R06-AC-001: A client cannot choose/persist bucket paths or signed capabilities
*   **Covers:** `BP-FILE-CAPABILITY-CUSTODY-001` / `BP-BLUEPRINT-0327-R06-AC-001` (owner BP-FILE-CAPABILITY-CUSTODY-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-CAPABILITY-CUSTODY-001` is in scope: a direct upload or read bearer capability, including its URL, token and required authorization-bearing headers, is a credential
*   **When** the client submits its own bucket path or signed capability, exact bytes are confirmed, a scan fails, and a usable file is attached without a new attachment authorization
*   **Then** a client cannot choose/persist bucket paths or signed capabilities
*   **And** exact bytes confirm only to quarantine, failed scans never become usable, and usable files require a new attachment authorization

#### Scenario: BP-BLUEPRINT-0328-R02-AC-001: A single PUT success cannot close path/capability custody defects
*   **Covers:** `BP-FILE-CAPABILITY-CUSTODY-001` / `BP-BLUEPRINT-0328-R02-AC-001` (owner BP-FILE-CAPABILITY-CUSTODY-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-CAPABILITY-CUSTODY-001` is in scope: a direct upload or read bearer capability, including its URL, token and required authorization-bearing headers, is a credential
*   **When** a single PUT succeeds and a resumable transfer is claimed without a fresh-process recovery of the acknowledged offset
*   **Then** a single PUT success cannot close path/capability custody defects or imply resumability
*   **And** a resumable claim requires fresh-process acknowledged-offset recovery and one confirmed immutable object

---

### US-15.4 — Scan, attach, read and clean up files as separate authorities

#### Scenario: BP-FILE-SCAN-AC-001: Malicious, unsupported, scanner timeout/outage/error, stale policy
*   **Covers:** `BP-FILE-SCAN-001` / `BP-FILE-SCAN-AC-001`
*   **Given** a quarantined object awaits a scan result
*   **When** the scanner reports malicious, unsupported, timeout, outage, error, stale-policy, duplicate and conflicting results for the quarantined object
*   **Then** malicious, unsupported, scanner timeout/outage/error, stale policy, duplicate result and conflicting scanner evidence remain rejected/quarantined until one authorized conclusive outcome

#### Scenario: BP-BLUEPRINT-0063-R02-AC-001: Confirm valid bytes and assert QUARANTINED
*   **Covers:** `BP-FILE-SCAN-001` / `BP-BLUEPRINT-0063-R02-AC-001` (owner BP-FILE-SCAN-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-SCAN-001` is in scope: reconcile one quarantined object through the approved scan/content-policy version
*   **When** the verification step is performed: Confirm valid bytes and assert QUARANTINED only
*   **Then** scanner outage cannot make USABLE, rejected objects cannot attach, and cleanup preserves legal-held active references

#### Scenario: BP-BLUEPRINT-0064-R03-AC-001: Inspect every legacy storage/multipart/confirm path and client
*   **Covers:** `BP-FILE-SCAN-001` / `BP-BLUEPRINT-0064-R03-AC-001` (owner BP-FILE-SCAN-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-SCAN-001` is in scope: reconcile one quarantined object through the approved scan/content-policy version
*   **When** the verification step is performed: Inspect every legacy storage/multipart/confirm path and client checkpoint
*   **Then** any public URL, separately persisted capability or immediate usable attachment blocks conformance even behind release containment

#### Scenario: BP-BLUEPRINT-0214-R02-AC-001: An application/health/identity document cannot attach after confirm
*   **Covers:** `BP-FILE-SCAN-001` / `BP-BLUEPRINT-0214-R02-AC-001` (owner BP-FILE-SCAN-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-SCAN-001` is in scope: reconcile one quarantined object through the approved scan/content-policy version
*   **When** an application, health or identity document is confirmed and then attached or read through a separate provider path, and each field and object is inspected for purpose, recipients, retention and read authority
*   **Then** an application/health/identity document cannot attach after confirm alone or expose a separate provider path
*   **And** each field/object has purpose, recipients, retention and current-authority read

#### Scenario: BP-BLUEPRINT-0222-R02-AC-001: Attach a bank certificate or ID only after separate conclusive scan
*   **Covers:** `BP-FILE-SCAN-001` / `BP-BLUEPRINT-0222-R02-AC-001` (owner BP-FILE-SCAN-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-SCAN-001` is in scope: reconcile one quarantined object through the approved scan/content-policy version
*   **When** the verification step is performed: Attach a bank certificate or ID only after separate conclusive scan and authorized attach
*   **Then** generic JSON URL/public link cannot substitute for approved file ID

#### Scenario: BP-BLUEPRINT-0325-R03-AC-001: A selected local file survives only within approved custody
*   **Covers:** `BP-FILE-SCAN-001` / `BP-BLUEPRINT-0325-R03-AC-001` (owner BP-FILE-SCAN-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-SCAN-001` is in scope: reconcile one quarantined object through the approved scan/content-policy version
*   **When** a selected local file moves through reserve, transfer, quarantine confirmation and usable scan, and attachment is attempted after each step
*   **Then** a selected local file survives only within approved custody
*   **And** it cannot attach until reserve, transfer, quarantine confirmation and usable scan complete as separate states

#### Scenario: BP-BLUEPRINT-0327-R04-AC-001: A client cannot choose/persist bucket paths or signed capabilities
*   **Covers:** `BP-FILE-SCAN-001` / `BP-BLUEPRINT-0327-R04-AC-001` (owner BP-FILE-SCAN-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-SCAN-001` is in scope: reconcile one quarantined object through the approved scan/content-policy version
*   **When** the client submits its own bucket path or signed capability, exact bytes are confirmed, a scan fails, and a usable file is attached without a new attachment authorization
*   **Then** a client cannot choose/persist bucket paths or signed capabilities
*   **And** exact bytes confirm only to quarantine, failed scans never become usable, and usable files require a new attachment authorization

#### Scenario: BP-BLUEPRINT-0401-R01-AC-001: Timeout the scanner and request attachment, then expire the upload
*   **Covers:** `BP-FILE-SCAN-001` / `BP-BLUEPRINT-0401-R01-AC-001` (owner BP-FILE-SCAN-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-SCAN-001` is in scope: reconcile one quarantined object through the approved scan/content-policy version
*   **When** the verification step is performed: Timeout the scanner and request attachment, then expire the upload
*   **Then** attachment denies while quarantined and cleanup advances only through the declared recovery transitions

#### Scenario: BP-BLUEPRINT-0480-R04-AC-001: Walk every file edge and attempt RESERVED-to-USABLE
*   **Covers:** `BP-FILE-SCAN-001` / `BP-BLUEPRINT-0480-R04-AC-001` (owner BP-FILE-SCAN-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-SCAN-001` is in scope: reconcile one quarantined object through the approved scan/content-policy version
*   **When** the verification step is performed: Walk every file edge and attempt RESERVED-to-USABLE or QUARANTINED-to-attached shortcuts
*   **Then** confirmation, scan and attachment remain separately authorized transitions
*   **And** continuing the step: expire an abandoned reservation and reject a scanned upload: each enters its declared cleanup path
*   **And** active references or legal hold deny purge
*   **And** duplicate workers and lost provider responses reconcile the same exact object without false purge or deletion of another object

#### Scenario: BP-FILE-ATTACH-AC-001: Cross-tenant/caller/record, rejected/quarantined/expired object
*   **Covers:** `BP-FILE-ATTACH-001` / `BP-FILE-ATTACH-AC-001`
*   **Given** an uploaded object exists in some lifecycle state and a business record requests an attachment
*   **When** attachment is requested across tenant, caller and record boundaries, for a rejected, quarantined or expired object, twice, and after the record's access was revoked
*   **Then** cross-tenant/caller/record, rejected/quarantined/expired object, duplicate link and record revocation cannot attach or reveal bytes

#### Scenario: BP-BLUEPRINT-0062-R02-AC-001: Submit a public URL or caller bucket/path as attachment identity
*   **Covers:** `BP-FILE-ATTACH-001` / `BP-BLUEPRINT-0062-R02-AC-001` (owner BP-FILE-ATTACH-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-ATTACH-001` is in scope: link one conclusively usable object to one authorized business record/purpose
*   **When** the verification step is performed: Submit a public URL or caller bucket/path as attachment identity
*   **Then** reject
*   **And** reserve/confirm binds scope, expected/detected bytes, checksum, retention and object lineage

#### Scenario: BP-BLUEPRINT-0063-R03-AC-001: Confirm valid bytes and assert QUARANTINED
*   **Covers:** `BP-FILE-ATTACH-001` / `BP-BLUEPRINT-0063-R03-AC-001` (owner BP-FILE-ATTACH-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-ATTACH-001` is in scope: link one conclusively usable object to one authorized business record/purpose
*   **When** the verification step is performed: Confirm valid bytes and assert QUARANTINED only
*   **Then** scanner outage cannot make USABLE, rejected objects cannot attach, and cleanup preserves legal-held active references

#### Scenario: BP-BLUEPRINT-0064-R04-AC-001: Inspect every legacy storage/multipart/confirm path and client
*   **Covers:** `BP-FILE-ATTACH-001` / `BP-BLUEPRINT-0064-R04-AC-001` (owner BP-FILE-ATTACH-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-ATTACH-001` is in scope: link one conclusively usable object to one authorized business record/purpose
*   **When** the verification step is performed: Inspect every legacy storage/multipart/confirm path and client checkpoint
*   **Then** any public URL, separately persisted capability or immediate usable attachment blocks conformance even behind release containment

#### Scenario: BP-BLUEPRINT-0194-R02-AC-001: Submit localized minimum fields for intended period
*   **Covers:** `BP-FILE-ATTACH-001` / `BP-BLUEPRINT-0194-R02-AC-001` (owner BP-FILE-ATTACH-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-ATTACH-001` is in scope: link one conclusively usable object to one authorized business record/purpose
*   **When** the verification step is performed: Submit localized minimum fields for intended period with a quarantined/wrong-scope file
*   **Then** reject attachment without leaking another application
*   **And** valid USABLE attachment may proceed

#### Scenario: BP-BLUEPRINT-0214-R03-AC-001: An application/health/identity document cannot attach after confirm
*   **Covers:** `BP-FILE-ATTACH-001` / `BP-BLUEPRINT-0214-R03-AC-001` (owner BP-FILE-ATTACH-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-ATTACH-001` is in scope: link one conclusively usable object to one authorized business record/purpose
*   **When** an application, health or identity document is confirmed and then attached or read through a separate provider path, and each field and object is inspected for purpose, recipients, retention and read authority
*   **Then** an application/health/identity document cannot attach after confirm alone or expose a separate provider path
*   **And** each field/object has purpose, recipients, retention and current-authority read

#### Scenario: BP-BLUEPRINT-0222-R03-AC-001: Attach a bank certificate or ID only after separate conclusive scan
*   **Covers:** `BP-FILE-ATTACH-001` / `BP-BLUEPRINT-0222-R03-AC-001` (owner BP-FILE-ATTACH-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-ATTACH-001` is in scope: link one conclusively usable object to one authorized business record/purpose
*   **When** the verification step is performed: Attach a bank certificate or ID only after separate conclusive scan and authorized attach
*   **Then** generic JSON URL/public link cannot substitute for approved file ID

#### Scenario: BP-BLUEPRINT-0325-R04-AC-001: A selected local file survives only within approved custody
*   **Covers:** `BP-FILE-ATTACH-001` / `BP-BLUEPRINT-0325-R04-AC-001` (owner BP-FILE-ATTACH-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-ATTACH-001` is in scope: link one conclusively usable object to one authorized business record/purpose
*   **When** a selected local file moves through reserve, transfer, quarantine confirmation and usable scan, and attachment is attempted after each step
*   **Then** a selected local file survives only within approved custody
*   **And** it cannot attach until reserve, transfer, quarantine confirmation and usable scan complete as separate states

#### Scenario: BP-BLUEPRINT-0327-R05-AC-001: A client cannot choose/persist bucket paths or signed capabilities
*   **Covers:** `BP-FILE-ATTACH-001` / `BP-BLUEPRINT-0327-R05-AC-001` (owner BP-FILE-ATTACH-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-ATTACH-001` is in scope: link one conclusively usable object to one authorized business record/purpose
*   **When** the client submits its own bucket path or signed capability, exact bytes are confirmed, a scan fails, and a usable file is attached without a new attachment authorization
*   **Then** a client cannot choose/persist bucket paths or signed capabilities
*   **And** exact bytes confirm only to quarantine, failed scans never become usable, and usable files require a new attachment authorization

#### Scenario: BP-BLUEPRINT-0369-R02-AC-001: A process restart restores only the promised encrypted partitioned
*   **Covers:** `BP-FILE-ATTACH-001` / `BP-BLUEPRINT-0369-R02-AC-001` (owner BP-FILE-ATTACH-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-ATTACH-001` is in scope: link one conclusively usable object to one authorized business record/purpose
*   **When** the process restarts mid-draft and transfer progress is displayed while quarantine and scan are still pending
*   **Then** a process restart restores only the promised encrypted partitioned draft
*   **And** transfer progress cannot show attached before quarantine/scan/use authorization, and resume appears only for a proven protocol

#### Scenario: BP-BLUEPRINT-0401-R02-AC-001: Timeout the scanner and request attachment, then expire the upload
*   **Covers:** `BP-FILE-ATTACH-001` / `BP-BLUEPRINT-0401-R02-AC-001` (owner BP-FILE-ATTACH-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-ATTACH-001` is in scope: link one conclusively usable object to one authorized business record/purpose
*   **When** the verification step is performed: Timeout the scanner and request attachment, then expire the upload
*   **Then** attachment denies while quarantined and cleanup advances only through the declared recovery transitions

#### Scenario: BP-BLUEPRINT-0480-R05-AC-001: Walk every file edge and attempt RESERVED-to-USABLE
*   **Covers:** `BP-FILE-ATTACH-001` / `BP-BLUEPRINT-0480-R05-AC-001` (owner BP-FILE-ATTACH-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-ATTACH-001` is in scope: link one conclusively usable object to one authorized business record/purpose
*   **When** the verification step is performed: Walk every file edge and attempt RESERVED-to-USABLE or QUARANTINED-to-attached shortcuts
*   **Then** confirmation, scan and attachment remain separately authorized transitions
*   **And** continuing the step: expire an abandoned reservation and reject a scanned upload: each enters its declared cleanup path
*   **And** active references or legal hold deny purge
*   **And** duplicate workers and lost provider responses reconcile the same exact object without false purge or deletion of another object

#### Scenario: BP-BLUEPRINT-0638-AC-001: Submit a confirmed but still quarantined object as an assignment
*   **Covers:** `BP-FILE-ATTACH-001` / `BP-BLUEPRINT-0638-AC-001` (owner BP-FILE-ATTACH-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-ATTACH-001` is in scope: link one conclusively usable object to one authorized business record/purpose
*   **When** the verification step is performed: Submit a confirmed but still quarantined object as an assignment attachment
*   **Then** reject even when the upload and digest were valid

#### Scenario: BP-FILE-READ-AC-001: Current relationship/purpose/scope, issue/renewal, expiry/provider
*   **Covers:** `BP-FILE-READ-001` / `BP-FILE-READ-AC-001`
*   **Given** a caller requests a private object read under a relationship that may change
*   **When** a read is requested, issued and renewed while the relationship changes, the capability expires, the object is substituted, the request is replayed and the response is lost, and the relationship is revoked during a proxied range
*   **Then** current relationship/purpose/scope, issue/renewal, expiry/provider invalidation, object substitution, replay and response loss disclose bytes only under the chosen mode
*   **And** proxy revocation cuts off at the next declared request/range/chunk boundary while already delivered/buffered/in-flight bytes remain explicitly non-recallable

#### Scenario: BP-BLUEPRINT-0063-R05-AC-001: Confirm valid bytes and assert QUARANTINED
*   **Covers:** `BP-FILE-READ-001` / `BP-BLUEPRINT-0063-R05-AC-001` (owner BP-FILE-READ-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-READ-001` is in scope: issue or proxy one bounded authorized private-object read
*   **When** the verification step is performed: Confirm valid bytes and assert QUARANTINED only
*   **Then** scanner outage cannot make USABLE, rejected objects cannot attach, and cleanup preserves legal-held active references

#### Scenario: BP-BLUEPRINT-0188-R02-AC-001: Fail a recipient channel after valid issue and revoke another
*   **Covers:** `BP-FILE-READ-001` / `BP-BLUEPRINT-0188-R02-AC-001` (owner BP-FILE-READ-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-READ-001` is in scope: issue or proxy one bounded authorized private-object read
*   **When** the verification step is performed: Fail a recipient channel after valid issue and revoke another guardian before retrieval
*   **Then** publication stays true, failed delivery stays failed, revoked retrieval denies and no extra rank/GPA fields appear

#### Scenario: BP-BLUEPRINT-0214-R04-AC-001: An application/health/identity document cannot attach after confirm
*   **Covers:** `BP-FILE-READ-001` / `BP-BLUEPRINT-0214-R04-AC-001` (owner BP-FILE-READ-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-READ-001` is in scope: issue or proxy one bounded authorized private-object read
*   **When** an application, health or identity document is confirmed and then attached or read through a separate provider path, and each field and object is inspected for purpose, recipients, retention and read authority
*   **Then** an application/health/identity document cannot attach after confirm alone or expose a separate provider path
*   **And** each field/object has purpose, recipients, retention and current-authority read

#### Scenario: BP-BLUEPRINT-0243-R03-AC-001: At effective exit revoke specified access at next boundary
*   **Covers:** `BP-FILE-READ-001` / `BP-BLUEPRINT-0243-R03-AC-001` (owner BP-FILE-READ-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-READ-001` is in scope: issue or proxy one bounded authorized private-object read
*   **When** the exit takes effect while a payslip read, a payroll recovery and asset, handover and retention work items are in progress, and the work is interrupted
*   **Then** at effective exit revoke specified access at next boundary, preserve authorized payslip access and indeterminate payroll recovery, and report each asset/handover/retention work item separately under interruption

#### Scenario: BP-BLUEPRINT-0403-AC-001: Revoke after a read capability is issued or a proxy range starts
*   **Covers:** `BP-FILE-READ-001` / `BP-BLUEPRINT-0403-AC-001` (owner BP-FILE-READ-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-READ-001` is in scope: issue or proxy one bounded authorized private-object read
*   **When** the verification step is performed: Revoke after a read capability is issued or a proxy range starts
*   **Then** deny at the declared next boundary while reporting residual buffered/in-flight/delivered exposure honestly

#### Scenario: BP-BLUEPRINT-0404-R01-AC-001: Request hostile filenames, executable content, excessive ranges
*   **Covers:** `BP-FILE-READ-001` / `BP-BLUEPRINT-0404-R01-AC-001` (owner BP-FILE-READ-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-READ-001` is in scope: issue or proxy one bounded authorized private-object read
*   **When** the verification step is performed: Request hostile filenames, executable content, excessive ranges and held objects
*   **Then** names/rendering remain safe, transfer bounds hold and legal hold prevents unauthorized purge

#### Scenario: BP-BLUEPRINT-0481-AC-001: Read a withdrawn file through proxy ranges and an issued direct
*   **Covers:** `BP-FILE-READ-001` / `BP-BLUEPRINT-0481-AC-001` (owner BP-FILE-READ-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-READ-001` is in scope: issue or proxy one bounded authorized private-object read
*   **When** the verification step is performed: Read a withdrawn file through proxy ranges and an issued direct capability
*   **Then** honor the declared next-check boundary and report residual delivery exposure accurately

#### Scenario: BP-FILE-CLEANUP-AC-001: Active reference, hold, provider failure, duplicate worker, lost
*   **Covers:** `BP-FILE-CLEANUP-001` / `BP-FILE-CLEANUP-AC-001`
*   **Given** an abandoned, rejected, expired or superseded object is due for cleanup
*   **When** cleanup runs for an object with an active reference, a legal hold, a provider failure, a duplicate worker, a lost response and a restore
*   **Then** active reference, hold, provider failure, duplicate worker, lost response and restore preserve required evidence and never delete another object or report false purge

#### Scenario: BP-BLUEPRINT-0063-R04-AC-001: Confirm valid bytes and assert QUARANTINED
*   **Covers:** `BP-FILE-CLEANUP-001` / `BP-BLUEPRINT-0063-R04-AC-001` (owner BP-FILE-CLEANUP-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-CLEANUP-001` is in scope: reconcile/purge one abandoned/rejected/expired/superseded object under retention/legal hold
*   **When** the verification step is performed: Confirm valid bytes and assert QUARANTINED only
*   **Then** scanner outage cannot make USABLE, rejected objects cannot attach, and cleanup preserves legal-held active references

#### Scenario: BP-BLUEPRINT-0401-R03-AC-001: Timeout the scanner and request attachment, then expire the upload
*   **Covers:** `BP-FILE-CLEANUP-001` / `BP-BLUEPRINT-0401-R03-AC-001` (owner BP-FILE-CLEANUP-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-CLEANUP-001` is in scope: reconcile/purge one abandoned/rejected/expired/superseded object under retention/legal hold
*   **When** the verification step is performed: Timeout the scanner and request attachment, then expire the upload
*   **Then** attachment denies while quarantined and cleanup advances only through the declared recovery transitions

#### Scenario: BP-BLUEPRINT-0404-R02-AC-001: Request hostile filenames, executable content, excessive ranges
*   **Covers:** `BP-FILE-CLEANUP-001` / `BP-BLUEPRINT-0404-R02-AC-001` (owner BP-FILE-CLEANUP-001)
*   **Given** the Background holds and the outcome owned by `BP-FILE-CLEANUP-001` is in scope: reconcile/purge one abandoned/rejected/expired/superseded object under retention/legal hold
*   **When** the verification step is performed: Request hostile filenames, executable content, excessive ranges and held objects
*   **Then** names/rendering remain safe, transfer bounds hold and legal hold prevents unauthorized purge

---

### US-15.5 — Keep one authoritative version of announcements and messages

#### Scenario: BP-ANNOUNCEMENT-AC-001: Author/audience, effective/expiry time, correction, duplicate
*   **Covers:** `BP-ANNOUNCEMENT-001` / `BP-ANNOUNCEMENT-AC-001`
*   **Given** an author publishes an announcement to an approved audience
*   **When** the author publishes, corrects, withdraws and republishes the announcement, a duplicate publication is submitted, the effective and expiry times pass, and the notice fails
*   **Then** author/audience, effective/expiry time, correction, duplicate publication, revocation and notice failure retain one authoritative version without emergency privilege

#### Scenario: BP-BLUEPRINT-0282-R04-AC-001: A caller-supplied parent list, uploaded recipient role or priority
*   **Covers:** `BP-ANNOUNCEMENT-001` / `BP-BLUEPRINT-0282-R04-AC-001` (owner BP-ANNOUNCEMENT-001)
*   **Given** the Background holds and the outcome owned by `BP-ANNOUNCEMENT-001` is in scope: publish/withdraw one ordinary announcement to an approved audience
*   **When** a caller supplies a parent list, an uploaded recipient role or a priority flag with a class message and accepted file identities
*   **Then** a caller-supplied parent list, uploaded recipient role or priority flag cannot expand audience or gain emergency authority
*   **And** a class message binds the current resource and accepted file identities

#### Scenario: BP-BLUEPRINT-0285-R01-AC-001: A partially materialized audience distinguishes estimates
*   **Covers:** `BP-ANNOUNCEMENT-001` / `BP-BLUEPRINT-0285-R01-AC-001` (owner BP-ANNOUNCEMENT-001)
*   **Given** the Background holds and the outcome owned by `BP-ANNOUNCEMENT-001` is in scope: publish/withdraw one ordinary announcement to an approved audience
*   **When** a send is materialized for part of the audience, a CSV count disagrees with the committed recipients, and dispatch is replayed
*   **Then** a partially materialized audience distinguishes estimates, exclusions and committed recipients
*   **And** duplicate dispatch resumes the same recipient/channel operation and cannot trust a CSV count

#### Scenario: BP-MESSAGE-EDIT-AC-001: Editing a message retains prior lawful evidence and accepted
*   **Covers:** `BP-MESSAGE-EDIT-001` / `BP-MESSAGE-EDIT-AC-001`
*   **Given** a sender edits a message that has accepted attachments and an audience
*   **When** the sender edits the message, an unauthorized user edits it, an edit is submitted on a stale base, and an edit tries to add recipients
*   **Then** editing a message retains prior lawful evidence and accepted attachment identities, rejects an unauthorized sender or stale base, and cannot silently broaden the original audience

#### Scenario: BP-MESSAGE-RETRACT-AC-001: A retraction updates the permitted views idempotently while held
*   **Covers:** `BP-MESSAGE-RETRACT-001` / `BP-MESSAGE-RETRACT-AC-001`
*   **Given** a sender retracts a message whose safeguarding evidence may be held
*   **When** the sender retracts twice while safeguarding evidence is held, and tries to delete another participant's copy and to cancel the provider send
*   **Then** a retraction updates the permitted views idempotently while held safeguarding evidence survives
*   **And** the requester cannot delete another participant's record or fabricate provider cancellation

---

### US-15.6 — Activate a release profile only through an audited state machine

#### Scenario: BP-RELEASE-AC-003: Manifest validation rejects missing/duplicate requirements, unknown
*   **Covers:** `BP-RELEASE-ACTIVATION-001` / `BP-RELEASE-AC-003`
*   **Given** a content-addressed manifest version is in some activation state
*   **When** manifests with missing or duplicate requirements, unknown dependencies, stale evidence, the wrong artifact, environment or tenant, expired or revoked authority, bad or unknown signatures, a downgrade or replay, and an unretainable audit receipt are presented, and the activation response is lost
*   **Then** manifest validation rejects missing/duplicate requirements, unknown dependencies, stale evidence/configuration, wrong artifact/environment/ tenant, expired or revoked authority, bad/unknown signatures, downgrade/replay, partial activation and activation whose audit receipt cannot be retained
*   **And** a lost response reconciles to exactly the committed prior/new state without reapplying a transition

#### Scenario: BP-RELEASE-AC-008: Every allowed activation transition and every forbidden edge
*   **Covers:** `BP-RELEASE-ACTIVATION-001` / `BP-RELEASE-AC-008`
*   **Given** a content-addressed manifest version is in some activation state
*   **When** each allowed transition and each forbidden edge is exercised under concurrent writers and at crash and lost-response boundaries, including expiry, revocation or supersession of an admitted manifest that is still `DISABLED`, with the receipt or the artifact rollout failing midway
*   **Then** every allowed activation transition and every forbidden edge in `BP-RELEASE-ACTIVATION-001` is independently tested under concurrent writers and crash/lost-response boundaries, including direct expiry, revocation or supersession of an admitted-but-`DISABLED` manifest that must never be staged/enabled
*   **And** activation and its durable receipt commit atomically
*   **And** a failed receipt or partial artifact rollout retains or restores the last committed catalogue-operation set

#### Scenario: BP-BLUEPRINT-0071-R01-AC-001: For each named specialist prototype enumerate route/sync/job/export
*   **Covers:** `BP-RELEASE-ACTIVATION-001` / `BP-BLUEPRINT-0071-R01-AC-001` (owner BP-RELEASE-ACTIVATION-001)
*   **Given** the Background holds and the outcome owned by `BP-RELEASE-ACTIVATION-001` is in scope: per-profile activation is an independent, audited state machine for one content-addressed manifest version
*   **When** each named specialist prototype's route, sync, job and export dependency is invoked directly under a family label
*   **Then** for each named specialist prototype enumerate route/sync/job/export dependencies and deny unapproved effects
*   **And** a family label cannot authorize columns or operations

#### Scenario: BP-BLUEPRINT-0089-R01-AC-001: Remove entitlement after reservation and before effect
*   **Covers:** `BP-RELEASE-ACTIVATION-001` / `BP-BLUEPRINT-0089-R01-AC-001` (owner BP-RELEASE-ACTIVATION-001)
*   **Given** the Background holds and the outcome owned by `BP-RELEASE-ACTIVATION-001` is in scope: per-profile activation is an independent, audited state machine for one content-addressed manifest version
*   **When** the verification step is performed: Remove entitlement after reservation and before effect
*   **Then** deny new paid/privileged work without fabricating a release-manifest approval

#### Scenario: BP-BLUEPRINT-0137-R02-AC-001: Invoke published but tenant-disabled or metadata-missing operation
*   **Covers:** `BP-RELEASE-ACTIVATION-001` / `BP-BLUEPRINT-0137-R02-AC-001` (owner BP-RELEASE-ACTIVATION-001)
*   **Given** the Background holds and the outcome owned by `BP-RELEASE-ACTIVATION-001` is in scope: per-profile activation is an independent, audited state machine for one content-addressed manifest version
*   **When** the verification step is performed: Invoke published but tenant-disabled or metadata-missing operation and deny
*   **Then** no signed-profile ENABLED claim exists before accepted authority/enforcer

#### Scenario: BP-BLUEPRINT-0170-R01-AC-001: Enable a plan string or route for an unapproved department
*   **Covers:** `BP-RELEASE-ACTIVATION-001` / `BP-BLUEPRINT-0170-R01-AC-001` (owner BP-RELEASE-ACTIVATION-001)
*   **Given** the Background holds and the outcome owned by `BP-RELEASE-ACTIVATION-001` is in scope: per-profile activation is an independent, audited state machine for one content-addressed manifest version
*   **When** the verification step is performed: Enable a plan string or route for an unapproved department and invoke it directly
*   **Then** deny until exact atomic operation and release authority evidence are admitted

#### Scenario: BP-BLUEPRINT-0336-R01-AC-001: Missing/expired/invalidly signed profile and rollback attempts
*   **Covers:** `BP-RELEASE-ACTIVATION-001` / `BP-BLUEPRINT-0336-R01-AC-001` (owner BP-RELEASE-ACTIVATION-001)
*   **Given** the Background holds and the outcome owned by `BP-RELEASE-ACTIVATION-001` is in scope: per-profile activation is an independent, audited state machine for one content-addressed manifest version
*   **When** a missing, an expired and an invalidly signed profile and a rollback attempt are each presented, and a staged recovery is then run
*   **Then** missing/expired/invalidly signed profile and rollback attempts expose no executable operation
*   **And** a staged recovery restores only the intended compatible artifact/profile combination

#### Scenario: BP-BLUEPRINT-0385-R02-AC-001: Revoke an entitlement or provider gate after queueing
*   **Covers:** `BP-RELEASE-ACTIVATION-001` / `BP-BLUEPRINT-0385-R02-AC-001` (owner BP-RELEASE-ACTIVATION-001)
*   **Given** the Background holds and the outcome owned by `BP-RELEASE-ACTIVATION-001` is in scope: per-profile activation is an independent, audited state machine for one content-addressed manifest version
*   **When** the verification step is performed: Revoke an entitlement or provider gate after queueing
*   **Then** the delayed operation denies before effect despite its published route and previously valid profile

#### Scenario: BP-BLUEPRINT-0443-R02-AC-001: Supply only a sandbox PASS or installed SDK secret placeholder
*   **Covers:** `BP-RELEASE-ACTIVATION-001` / `BP-BLUEPRINT-0443-R02-AC-001` (owner BP-RELEASE-ACTIVATION-001)
*   **Given** the Background holds and the outcome owned by `BP-RELEASE-ACTIVATION-001` is in scope: per-profile activation is an independent, audited state machine for one content-addressed manifest version
*   **When** the verification step is performed: Supply only a sandbox PASS or installed SDK secret placeholder
*   **Then** no production ENABLED status or effect can be admitted

---

## Test Coverage Map

One row per ac_map entry of every graph task (78 entries x 5 tasks = 390 rows). Anchors are the machine-readable copy in `features/anchors/BPA-DURABLE-PROCESS.json`. D1 rows are proven by the requirement-trace of this specification; D2 to D5 rows name the Jest or Vitest case that the owning task authors in its declared file. Each name is a target title: the case is added to the existing declared spec (or to a listed new file) and was not matched against titles already in the live repository, so placement in a prototype spec is not evidence that the prototype satisfies the criterion; if the owning task finds an existing test that already proves the criterion it re-titles or re-points to it. New files: `backend/src/common/graph-durable-process-policy-helper.spec.ts`, `apps/portal/src/pages/events/EventAttendeesPage.test.tsx`, `backend/src/common/graph-durable-process-acceptance.spec.ts`. A `VITEST-CASE` anchor (D4) proves only the visible projection of its criterion (what the screen shows, hides, disables and denies); the server-side clauses of the same criterion are proven by that criterion's D3 and D5 `JEST-CASE` anchors, and the criterion is VERIFIED only when all of its anchors pass.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| BP-ANNOUNCEMENT-AC-001: Author/audience, effective/expiry time, correction, duplicate | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-ANNOUNCEMENT-001` | `BP-ANNOUNCEMENT-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0282-R04-AC-001: A caller-supplied parent list, uploaded recipient role or priority | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-ANNOUNCEMENT-001` | `BP-BLUEPRINT-0282-R04-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0285-R01-AC-001: A partially materialized audience distinguishes estimates | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-ANNOUNCEMENT-001` | `BP-BLUEPRINT-0285-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-AUDIT-EXPORT-AC-001: Integrity verification, stable cohort, redaction, scope | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-AUDIT-INTEGRITY-001` | `BP-AUDIT-EXPORT-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0068-R02-AC-001: Inject audit insertion failure into reversible mutation | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-AUDIT-INTEGRITY-001` | `BP-BLUEPRINT-0068-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0140-R02-AC-001: Inspect allowed/denied operation audit for category, scope/purpose | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-AUDIT-INTEGRITY-001` | `BP-BLUEPRINT-0140-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-AUDIT-WRITE-AC-001: Injected audit-write failure at each boundary proves | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-AUDIT-WRITE-001` | `BP-AUDIT-WRITE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0068-R03-AC-001: Inject audit insertion failure into reversible mutation | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-AUDIT-WRITE-001` | `BP-BLUEPRINT-0068-R03-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0140-R01-AC-001: Inspect allowed/denied operation audit for category, scope/purpose | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-AUDIT-WRITE-001` | `BP-BLUEPRINT-0140-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0159-R01-AC-001: Inject audit/telemetry failure across login, invite, recovery | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-AUDIT-WRITE-001` | `BP-BLUEPRINT-0159-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0431-AC-001: For a reversible internal mutation whose audit is mandatory | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-AUDIT-WRITE-001` | `BP-BLUEPRINT-0431-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0593-R01-AC-001: Correct a grade and delete the original audit value | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-AUDIT-WRITE-001` | `BP-BLUEPRINT-0593-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0074-AC-001: Remove each applicable predicate, namespace constraint | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-BLUEPRINT-0074-001` | `BP-BLUEPRINT-0074-AC-001` | `SPEC-CASE requirement-trace` |
| BP-DURABLE-JOB-EFFECT-AC-001: After a leased job's worker dies, another instance claims | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-DURABLE-JOB-EFFECT-001` | `BP-DURABLE-JOB-EFFECT-AC-001` | `SPEC-CASE requirement-trace` |
| BP-FILE-ATTACH-AC-001: Cross-tenant/caller/record, rejected/quarantined/expired object | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-FILE-ATTACH-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0062-R02-AC-001: Submit a public URL or caller bucket/path as attachment identity | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0062-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0063-R03-AC-001: Confirm valid bytes and assert QUARANTINED | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0063-R03-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0064-R04-AC-001: Inspect every legacy storage/multipart/confirm path and client | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0064-R04-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0194-R02-AC-001: Submit localized minimum fields for intended period | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0194-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0214-R03-AC-001: An application/health/identity document cannot attach after confirm | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0214-R03-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0222-R03-AC-001: Attach a bank certificate or ID only after separate conclusive scan | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0222-R03-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0325-R04-AC-001: A selected local file survives only within approved custody | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0325-R04-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0327-R05-AC-001: A client cannot choose/persist bucket paths or signed capabilities | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0327-R05-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0369-R02-AC-001: A process restart restores only the promised encrypted partitioned | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0369-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0401-R02-AC-001: Timeout the scanner and request attachment, then expire the upload | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0401-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0480-R05-AC-001: Walk every file edge and attempt RESERVED-to-USABLE | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0480-R05-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0638-AC-001: Submit a confirmed but still quarantined object as an assignment | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0638-AC-001` | `SPEC-CASE requirement-trace` |
| BP-FILE-CAPABILITY-CUSTODY-AC-001: Upload and private-read tests inspect Drift/preferences, queues | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-CAPABILITY-CUSTODY-001` | `BP-FILE-CAPABILITY-CUSTODY-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0064-R02-AC-001: Inspect every legacy storage/multipart/confirm path and client | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-CAPABILITY-CUSTODY-001` | `BP-BLUEPRINT-0064-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0327-R06-AC-001: A client cannot choose/persist bucket paths or signed capabilities | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-CAPABILITY-CUSTODY-001` | `BP-BLUEPRINT-0327-R06-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0328-R02-AC-001: A single PUT success cannot close path/capability custody defects | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-CAPABILITY-CUSTODY-001` | `BP-BLUEPRINT-0328-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-FILE-CLEANUP-AC-001: Active reference, hold, provider failure, duplicate worker, lost | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-CLEANUP-001` | `BP-FILE-CLEANUP-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0063-R04-AC-001: Confirm valid bytes and assert QUARANTINED | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-CLEANUP-001` | `BP-BLUEPRINT-0063-R04-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0401-R03-AC-001: Timeout the scanner and request attachment, then expire the upload | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-CLEANUP-001` | `BP-BLUEPRINT-0401-R03-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0404-R02-AC-001: Request hostile filenames, executable content, excessive ranges | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-CLEANUP-001` | `BP-BLUEPRINT-0404-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-FILE-CONFIRM-AC-001: Lost/duplicate/concurrent confirmation, wrong object/size/signature | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-FILE-CONFIRM-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0063-R01-AC-001: Confirm valid bytes and assert QUARANTINED | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0063-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0064-R01-AC-001: Inspect every legacy storage/multipart/confirm path and client | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0064-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0214-R01-AC-001: An application/health/identity document cannot attach after confirm | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0214-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0222-R01-AC-001: Attach a bank certificate or ID only after separate conclusive scan | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0222-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0325-R02-AC-001: A selected local file survives only within approved custody | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0325-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0327-R03-AC-001: A client cannot choose/persist bucket paths or signed capabilities | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0327-R03-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0400-AC-001: Confirm a correct upload and assert the only resulting state | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0400-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0480-R03-AC-001: Walk every file edge and attempt RESERVED-to-USABLE | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0480-R03-AC-001` | `SPEC-CASE requirement-trace` |
| BP-FILE-READ-AC-001: Current relationship/purpose/scope, issue/renewal, expiry/provider | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-FILE-READ-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0063-R05-AC-001: Confirm valid bytes and assert QUARANTINED | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0063-R05-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0188-R02-AC-001: Fail a recipient channel after valid issue and revoke another | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0188-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0214-R04-AC-001: An application/health/identity document cannot attach after confirm | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0214-R04-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0243-R03-AC-001: At effective exit revoke specified access at next boundary | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0243-R03-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0403-AC-001: Revoke after a read capability is issued or a proxy range starts | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0403-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0404-R01-AC-001: Request hostile filenames, executable content, excessive ranges | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0404-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0481-AC-001: Read a withdrawn file through proxy ranges and an issued direct | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0481-AC-001` | `SPEC-CASE requirement-trace` |
| BP-FILE-RESERVE-AC-001: Wrong scope/purpose/type/size, quota, replay/concurrency and expiry | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-RESERVE-001` | `BP-FILE-RESERVE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0062-R01-AC-001: Submit a public URL or caller bucket/path as attachment identity | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-RESERVE-001` | `BP-BLUEPRINT-0062-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0325-R01-AC-001: A selected local file survives only within approved custody | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-RESERVE-001` | `BP-BLUEPRINT-0325-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0327-R01-AC-001: A client cannot choose/persist bucket paths or signed capabilities | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-RESERVE-001` | `BP-BLUEPRINT-0327-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0397-AC-001: Reserve an oversized, over-quota or wrong-purpose file using | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-RESERVE-001` | `BP-BLUEPRINT-0397-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0480-R01-AC-001: Walk every file edge and attempt RESERVED-to-USABLE | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-RESERVE-001` | `BP-BLUEPRINT-0480-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-FILE-SCAN-AC-001: Malicious, unsupported, scanner timeout/outage/error, stale policy | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-FILE-SCAN-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0063-R02-AC-001: Confirm valid bytes and assert QUARANTINED | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0063-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0064-R03-AC-001: Inspect every legacy storage/multipart/confirm path and client | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0064-R03-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0214-R02-AC-001: An application/health/identity document cannot attach after confirm | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0214-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0222-R02-AC-001: Attach a bank certificate or ID only after separate conclusive scan | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0222-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0325-R03-AC-001: A selected local file survives only within approved custody | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0325-R03-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0327-R04-AC-001: A client cannot choose/persist bucket paths or signed capabilities | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0327-R04-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0401-R01-AC-001: Timeout the scanner and request attachment, then expire the upload | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0401-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0480-R04-AC-001: Walk every file edge and attempt RESERVED-to-USABLE | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0480-R04-AC-001` | `SPEC-CASE requirement-trace` |
| BP-MESSAGE-EDIT-AC-001: Editing a message retains prior lawful evidence and accepted | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-MESSAGE-EDIT-001` | `BP-MESSAGE-EDIT-AC-001` | `SPEC-CASE requirement-trace` |
| BP-MESSAGE-RETRACT-AC-001: A retraction updates the permitted views idempotently while held | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-MESSAGE-RETRACT-001` | `BP-MESSAGE-RETRACT-AC-001` | `SPEC-CASE requirement-trace` |
| BP-RELEASE-AC-003: Manifest validation rejects missing/duplicate requirements, unknown | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-RELEASE-AC-003` | `SPEC-CASE requirement-trace` |
| BP-RELEASE-AC-008: Every allowed activation transition and every forbidden edge | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-RELEASE-AC-008` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0071-R01-AC-001: For each named specialist prototype enumerate route/sync/job/export | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0071-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0089-R01-AC-001: Remove entitlement after reservation and before effect | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0089-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0137-R02-AC-001: Invoke published but tenant-disabled or metadata-missing operation | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0137-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0170-R01-AC-001: Enable a plan string or route for an unapproved department | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0170-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0336-R01-AC-001: Missing/expired/invalidly signed profile and rollback attempts | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0336-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0385-R02-AC-001: Revoke an entitlement or provider gate after queueing | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0385-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0443-R02-AC-001: Supply only a sandbox PASS or installed SDK secret placeholder | PRODUCT-D1-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0443-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-ANNOUNCEMENT-AC-001: Author/audience, effective/expiry time, correction, duplicate | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-ANNOUNCEMENT-001` | `BP-ANNOUNCEMENT-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-ANNOUNCEMENT-AC-001: Author/audience, effective/expiry time, correction, duplicate` |
| BP-BLUEPRINT-0282-R04-AC-001: A caller-supplied parent list, uploaded recipient role or priority | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-ANNOUNCEMENT-001` | `BP-BLUEPRINT-0282-R04-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0282-R04-AC-001: A caller-supplied parent list, uploaded recipient role or priority` |
| BP-BLUEPRINT-0285-R01-AC-001: A partially materialized audience distinguishes estimates | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-ANNOUNCEMENT-001` | `BP-BLUEPRINT-0285-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0285-R01-AC-001: A partially materialized audience distinguishes estimates` |
| BP-AUDIT-EXPORT-AC-001: Integrity verification, stable cohort, redaction, scope | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-AUDIT-INTEGRITY-001` | `BP-AUDIT-EXPORT-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-AUDIT-EXPORT-AC-001: Integrity verification, stable cohort, redaction, scope` |
| BP-BLUEPRINT-0068-R02-AC-001: Inject audit insertion failure into reversible mutation | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-AUDIT-INTEGRITY-001` | `BP-BLUEPRINT-0068-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0068-R02-AC-001: Inject audit insertion failure into reversible mutation` |
| BP-BLUEPRINT-0140-R02-AC-001: Inspect allowed/denied operation audit for category, scope/purpose | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-AUDIT-INTEGRITY-001` | `BP-BLUEPRINT-0140-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0140-R02-AC-001: Inspect allowed/denied operation audit for category, scope/purpose` |
| BP-AUDIT-WRITE-AC-001: Injected audit-write failure at each boundary proves | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-AUDIT-WRITE-001` | `BP-AUDIT-WRITE-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-AUDIT-WRITE-AC-001: Injected audit-write failure at each boundary proves` |
| BP-BLUEPRINT-0068-R03-AC-001: Inject audit insertion failure into reversible mutation | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-AUDIT-WRITE-001` | `BP-BLUEPRINT-0068-R03-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0068-R03-AC-001: Inject audit insertion failure into reversible mutation` |
| BP-BLUEPRINT-0140-R01-AC-001: Inspect allowed/denied operation audit for category, scope/purpose | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-AUDIT-WRITE-001` | `BP-BLUEPRINT-0140-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0140-R01-AC-001: Inspect allowed/denied operation audit for category, scope/purpose` |
| BP-BLUEPRINT-0159-R01-AC-001: Inject audit/telemetry failure across login, invite, recovery | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-AUDIT-WRITE-001` | `BP-BLUEPRINT-0159-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0159-R01-AC-001: Inject audit/telemetry failure across login, invite, recovery` |
| BP-BLUEPRINT-0431-AC-001: For a reversible internal mutation whose audit is mandatory | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-AUDIT-WRITE-001` | `BP-BLUEPRINT-0431-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0431-AC-001: For a reversible internal mutation whose audit is mandatory` |
| BP-BLUEPRINT-0593-R01-AC-001: Correct a grade and delete the original audit value | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-AUDIT-WRITE-001` | `BP-BLUEPRINT-0593-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0593-R01-AC-001: Correct a grade and delete the original audit value` |
| BP-BLUEPRINT-0074-AC-001: Remove each applicable predicate, namespace constraint | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-BLUEPRINT-0074-001` | `BP-BLUEPRINT-0074-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0074-AC-001: Remove each applicable predicate, namespace constraint` |
| BP-DURABLE-JOB-EFFECT-AC-001: After a leased job's worker dies, another instance claims | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-DURABLE-JOB-EFFECT-001` | `BP-DURABLE-JOB-EFFECT-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-DURABLE-JOB-EFFECT-AC-001: After a leased job's worker dies, another instance claims` |
| BP-FILE-ATTACH-AC-001: Cross-tenant/caller/record, rejected/quarantined/expired object | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-FILE-ATTACH-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-FILE-ATTACH-AC-001: Cross-tenant/caller/record, rejected/quarantined/expired object` |
| BP-BLUEPRINT-0062-R02-AC-001: Submit a public URL or caller bucket/path as attachment identity | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0062-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0062-R02-AC-001: Submit a public URL or caller bucket/path as attachment identity` |
| BP-BLUEPRINT-0063-R03-AC-001: Confirm valid bytes and assert QUARANTINED | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0063-R03-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0063-R03-AC-001: Confirm valid bytes and assert QUARANTINED` |
| BP-BLUEPRINT-0064-R04-AC-001: Inspect every legacy storage/multipart/confirm path and client | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0064-R04-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0064-R04-AC-001: Inspect every legacy storage/multipart/confirm path and client` |
| BP-BLUEPRINT-0194-R02-AC-001: Submit localized minimum fields for intended period | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0194-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0194-R02-AC-001: Submit localized minimum fields for intended period` |
| BP-BLUEPRINT-0214-R03-AC-001: An application/health/identity document cannot attach after confirm | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0214-R03-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0214-R03-AC-001: An application/health/identity document cannot attach after confirm` |
| BP-BLUEPRINT-0222-R03-AC-001: Attach a bank certificate or ID only after separate conclusive scan | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0222-R03-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0222-R03-AC-001: Attach a bank certificate or ID only after separate conclusive scan` |
| BP-BLUEPRINT-0325-R04-AC-001: A selected local file survives only within approved custody | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0325-R04-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0325-R04-AC-001: A selected local file survives only within approved custody` |
| BP-BLUEPRINT-0327-R05-AC-001: A client cannot choose/persist bucket paths or signed capabilities | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0327-R05-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0327-R05-AC-001: A client cannot choose/persist bucket paths or signed capabilities` |
| BP-BLUEPRINT-0369-R02-AC-001: A process restart restores only the promised encrypted partitioned | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0369-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0369-R02-AC-001: A process restart restores only the promised encrypted partitioned` |
| BP-BLUEPRINT-0401-R02-AC-001: Timeout the scanner and request attachment, then expire the upload | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0401-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0401-R02-AC-001: Timeout the scanner and request attachment, then expire the upload` |
| BP-BLUEPRINT-0480-R05-AC-001: Walk every file edge and attempt RESERVED-to-USABLE | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0480-R05-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0480-R05-AC-001: Walk every file edge and attempt RESERVED-to-USABLE` |
| BP-BLUEPRINT-0638-AC-001: Submit a confirmed but still quarantined object as an assignment | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0638-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0638-AC-001: Submit a confirmed but still quarantined object as an assignment` |
| BP-FILE-CAPABILITY-CUSTODY-AC-001: Upload and private-read tests inspect Drift/preferences, queues | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-CAPABILITY-CUSTODY-001` | `BP-FILE-CAPABILITY-CUSTODY-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-FILE-CAPABILITY-CUSTODY-AC-001: Upload and private-read tests inspect Drift/preferences, queues` |
| BP-BLUEPRINT-0064-R02-AC-001: Inspect every legacy storage/multipart/confirm path and client | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-CAPABILITY-CUSTODY-001` | `BP-BLUEPRINT-0064-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0064-R02-AC-001: Inspect every legacy storage/multipart/confirm path and client` |
| BP-BLUEPRINT-0327-R06-AC-001: A client cannot choose/persist bucket paths or signed capabilities | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-CAPABILITY-CUSTODY-001` | `BP-BLUEPRINT-0327-R06-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0327-R06-AC-001: A client cannot choose/persist bucket paths or signed capabilities` |
| BP-BLUEPRINT-0328-R02-AC-001: A single PUT success cannot close path/capability custody defects | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-CAPABILITY-CUSTODY-001` | `BP-BLUEPRINT-0328-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0328-R02-AC-001: A single PUT success cannot close path/capability custody defects` |
| BP-FILE-CLEANUP-AC-001: Active reference, hold, provider failure, duplicate worker, lost | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-CLEANUP-001` | `BP-FILE-CLEANUP-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-FILE-CLEANUP-AC-001: Active reference, hold, provider failure, duplicate worker, lost` |
| BP-BLUEPRINT-0063-R04-AC-001: Confirm valid bytes and assert QUARANTINED | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-CLEANUP-001` | `BP-BLUEPRINT-0063-R04-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0063-R04-AC-001: Confirm valid bytes and assert QUARANTINED` |
| BP-BLUEPRINT-0401-R03-AC-001: Timeout the scanner and request attachment, then expire the upload | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-CLEANUP-001` | `BP-BLUEPRINT-0401-R03-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0401-R03-AC-001: Timeout the scanner and request attachment, then expire the upload` |
| BP-BLUEPRINT-0404-R02-AC-001: Request hostile filenames, executable content, excessive ranges | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-CLEANUP-001` | `BP-BLUEPRINT-0404-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0404-R02-AC-001: Request hostile filenames, executable content, excessive ranges` |
| BP-FILE-CONFIRM-AC-001: Lost/duplicate/concurrent confirmation, wrong object/size/signature | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-FILE-CONFIRM-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-FILE-CONFIRM-AC-001: Lost/duplicate/concurrent confirmation, wrong object/size/signature` |
| BP-BLUEPRINT-0063-R01-AC-001: Confirm valid bytes and assert QUARANTINED | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0063-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0063-R01-AC-001: Confirm valid bytes and assert QUARANTINED` |
| BP-BLUEPRINT-0064-R01-AC-001: Inspect every legacy storage/multipart/confirm path and client | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0064-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0064-R01-AC-001: Inspect every legacy storage/multipart/confirm path and client` |
| BP-BLUEPRINT-0214-R01-AC-001: An application/health/identity document cannot attach after confirm | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0214-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0214-R01-AC-001: An application/health/identity document cannot attach after confirm` |
| BP-BLUEPRINT-0222-R01-AC-001: Attach a bank certificate or ID only after separate conclusive scan | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0222-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0222-R01-AC-001: Attach a bank certificate or ID only after separate conclusive scan` |
| BP-BLUEPRINT-0325-R02-AC-001: A selected local file survives only within approved custody | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0325-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0325-R02-AC-001: A selected local file survives only within approved custody` |
| BP-BLUEPRINT-0327-R03-AC-001: A client cannot choose/persist bucket paths or signed capabilities | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0327-R03-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0327-R03-AC-001: A client cannot choose/persist bucket paths or signed capabilities` |
| BP-BLUEPRINT-0400-AC-001: Confirm a correct upload and assert the only resulting state | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0400-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0400-AC-001: Confirm a correct upload and assert the only resulting state` |
| BP-BLUEPRINT-0480-R03-AC-001: Walk every file edge and attempt RESERVED-to-USABLE | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0480-R03-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0480-R03-AC-001: Walk every file edge and attempt RESERVED-to-USABLE` |
| BP-FILE-READ-AC-001: Current relationship/purpose/scope, issue/renewal, expiry/provider | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-FILE-READ-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-FILE-READ-AC-001: Current relationship/purpose/scope, issue/renewal, expiry/provider` |
| BP-BLUEPRINT-0063-R05-AC-001: Confirm valid bytes and assert QUARANTINED | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0063-R05-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0063-R05-AC-001: Confirm valid bytes and assert QUARANTINED` |
| BP-BLUEPRINT-0188-R02-AC-001: Fail a recipient channel after valid issue and revoke another | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0188-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0188-R02-AC-001: Fail a recipient channel after valid issue and revoke another` |
| BP-BLUEPRINT-0214-R04-AC-001: An application/health/identity document cannot attach after confirm | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0214-R04-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0214-R04-AC-001: An application/health/identity document cannot attach after confirm` |
| BP-BLUEPRINT-0243-R03-AC-001: At effective exit revoke specified access at next boundary | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0243-R03-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0243-R03-AC-001: At effective exit revoke specified access at next boundary` |
| BP-BLUEPRINT-0403-AC-001: Revoke after a read capability is issued or a proxy range starts | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0403-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0403-AC-001: Revoke after a read capability is issued or a proxy range starts` |
| BP-BLUEPRINT-0404-R01-AC-001: Request hostile filenames, executable content, excessive ranges | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0404-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0404-R01-AC-001: Request hostile filenames, executable content, excessive ranges` |
| BP-BLUEPRINT-0481-AC-001: Read a withdrawn file through proxy ranges and an issued direct | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0481-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0481-AC-001: Read a withdrawn file through proxy ranges and an issued direct` |
| BP-FILE-RESERVE-AC-001: Wrong scope/purpose/type/size, quota, replay/concurrency and expiry | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-RESERVE-001` | `BP-FILE-RESERVE-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-FILE-RESERVE-AC-001: Wrong scope/purpose/type/size, quota, replay/concurrency and expiry` |
| BP-BLUEPRINT-0062-R01-AC-001: Submit a public URL or caller bucket/path as attachment identity | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-RESERVE-001` | `BP-BLUEPRINT-0062-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0062-R01-AC-001: Submit a public URL or caller bucket/path as attachment identity` |
| BP-BLUEPRINT-0325-R01-AC-001: A selected local file survives only within approved custody | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-RESERVE-001` | `BP-BLUEPRINT-0325-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0325-R01-AC-001: A selected local file survives only within approved custody` |
| BP-BLUEPRINT-0327-R01-AC-001: A client cannot choose/persist bucket paths or signed capabilities | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-RESERVE-001` | `BP-BLUEPRINT-0327-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0327-R01-AC-001: A client cannot choose/persist bucket paths or signed capabilities` |
| BP-BLUEPRINT-0397-AC-001: Reserve an oversized, over-quota or wrong-purpose file using | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-RESERVE-001` | `BP-BLUEPRINT-0397-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0397-AC-001: Reserve an oversized, over-quota or wrong-purpose file using` |
| BP-BLUEPRINT-0480-R01-AC-001: Walk every file edge and attempt RESERVED-to-USABLE | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-RESERVE-001` | `BP-BLUEPRINT-0480-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0480-R01-AC-001: Walk every file edge and attempt RESERVED-to-USABLE` |
| BP-FILE-SCAN-AC-001: Malicious, unsupported, scanner timeout/outage/error, stale policy | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-FILE-SCAN-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-FILE-SCAN-AC-001: Malicious, unsupported, scanner timeout/outage/error, stale policy` |
| BP-BLUEPRINT-0063-R02-AC-001: Confirm valid bytes and assert QUARANTINED | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0063-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0063-R02-AC-001: Confirm valid bytes and assert QUARANTINED` |
| BP-BLUEPRINT-0064-R03-AC-001: Inspect every legacy storage/multipart/confirm path and client | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0064-R03-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0064-R03-AC-001: Inspect every legacy storage/multipart/confirm path and client` |
| BP-BLUEPRINT-0214-R02-AC-001: An application/health/identity document cannot attach after confirm | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0214-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0214-R02-AC-001: An application/health/identity document cannot attach after confirm` |
| BP-BLUEPRINT-0222-R02-AC-001: Attach a bank certificate or ID only after separate conclusive scan | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0222-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0222-R02-AC-001: Attach a bank certificate or ID only after separate conclusive scan` |
| BP-BLUEPRINT-0325-R03-AC-001: A selected local file survives only within approved custody | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0325-R03-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0325-R03-AC-001: A selected local file survives only within approved custody` |
| BP-BLUEPRINT-0327-R04-AC-001: A client cannot choose/persist bucket paths or signed capabilities | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0327-R04-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0327-R04-AC-001: A client cannot choose/persist bucket paths or signed capabilities` |
| BP-BLUEPRINT-0401-R01-AC-001: Timeout the scanner and request attachment, then expire the upload | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0401-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0401-R01-AC-001: Timeout the scanner and request attachment, then expire the upload` |
| BP-BLUEPRINT-0480-R04-AC-001: Walk every file edge and attempt RESERVED-to-USABLE | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0480-R04-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0480-R04-AC-001: Walk every file edge and attempt RESERVED-to-USABLE` |
| BP-MESSAGE-EDIT-AC-001: Editing a message retains prior lawful evidence and accepted | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-MESSAGE-EDIT-001` | `BP-MESSAGE-EDIT-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-MESSAGE-EDIT-AC-001: Editing a message retains prior lawful evidence and accepted` |
| BP-MESSAGE-RETRACT-AC-001: A retraction updates the permitted views idempotently while held | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-MESSAGE-RETRACT-001` | `BP-MESSAGE-RETRACT-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-MESSAGE-RETRACT-AC-001: A retraction updates the permitted views idempotently while held` |
| BP-RELEASE-AC-003: Manifest validation rejects missing/duplicate requirements, unknown | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-RELEASE-AC-003` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-RELEASE-AC-003: Manifest validation rejects missing/duplicate requirements, unknown` |
| BP-RELEASE-AC-008: Every allowed activation transition and every forbidden edge | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-RELEASE-AC-008` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-RELEASE-AC-008: Every allowed activation transition and every forbidden edge` |
| BP-BLUEPRINT-0071-R01-AC-001: For each named specialist prototype enumerate route/sync/job/export | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0071-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0071-R01-AC-001: For each named specialist prototype enumerate route/sync/job/export` |
| BP-BLUEPRINT-0089-R01-AC-001: Remove entitlement after reservation and before effect | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0089-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0089-R01-AC-001: Remove entitlement after reservation and before effect` |
| BP-BLUEPRINT-0137-R02-AC-001: Invoke published but tenant-disabled or metadata-missing operation | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0137-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0137-R02-AC-001: Invoke published but tenant-disabled or metadata-missing operation` |
| BP-BLUEPRINT-0170-R01-AC-001: Enable a plan string or route for an unapproved department | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0170-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0170-R01-AC-001: Enable a plan string or route for an unapproved department` |
| BP-BLUEPRINT-0336-R01-AC-001: Missing/expired/invalidly signed profile and rollback attempts | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0336-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0336-R01-AC-001: Missing/expired/invalidly signed profile and rollback attempts` |
| BP-BLUEPRINT-0385-R02-AC-001: Revoke an entitlement or provider gate after queueing | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0385-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0385-R02-AC-001: Revoke an entitlement or provider gate after queueing` |
| BP-BLUEPRINT-0443-R02-AC-001: Supply only a sandbox PASS or installed SDK secret placeholder | PRODUCT-D2-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0443-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-policy-helper.spec.ts::graph durable process policy helper BP-BLUEPRINT-0443-R02-AC-001: Supply only a sandbox PASS or installed SDK secret placeholder` |
| BP-ANNOUNCEMENT-AC-001: Author/audience, effective/expiry time, correction, duplicate | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-ANNOUNCEMENT-001` | `BP-ANNOUNCEMENT-AC-001` | `JEST-CASE backend/src/events/events.service.spec.ts::durable process server primitives BP-ANNOUNCEMENT-AC-001: Author/audience, effective/expiry time, correction, duplicate` |
| BP-BLUEPRINT-0282-R04-AC-001: A caller-supplied parent list, uploaded recipient role or priority | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-ANNOUNCEMENT-001` | `BP-BLUEPRINT-0282-R04-AC-001` | `JEST-CASE backend/src/events/events.service.spec.ts::durable process server primitives BP-BLUEPRINT-0282-R04-AC-001: A caller-supplied parent list, uploaded recipient role or priority` |
| BP-BLUEPRINT-0285-R01-AC-001: A partially materialized audience distinguishes estimates | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-ANNOUNCEMENT-001` | `BP-BLUEPRINT-0285-R01-AC-001` | `JEST-CASE backend/src/events/events.service.spec.ts::durable process server primitives BP-BLUEPRINT-0285-R01-AC-001: A partially materialized audience distinguishes estimates` |
| BP-AUDIT-EXPORT-AC-001: Integrity verification, stable cohort, redaction, scope | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-AUDIT-INTEGRITY-001` | `BP-AUDIT-EXPORT-AC-001` | `JEST-CASE backend/src/common/organization-scope.helper.spec.ts::durable process server primitives BP-AUDIT-EXPORT-AC-001: Integrity verification, stable cohort, redaction, scope` |
| BP-BLUEPRINT-0068-R02-AC-001: Inject audit insertion failure into reversible mutation | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-AUDIT-INTEGRITY-001` | `BP-BLUEPRINT-0068-R02-AC-001` | `JEST-CASE backend/src/common/organization-scope.helper.spec.ts::durable process server primitives BP-BLUEPRINT-0068-R02-AC-001: Inject audit insertion failure into reversible mutation` |
| BP-BLUEPRINT-0140-R02-AC-001: Inspect allowed/denied operation audit for category, scope/purpose | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-AUDIT-INTEGRITY-001` | `BP-BLUEPRINT-0140-R02-AC-001` | `JEST-CASE backend/src/common/organization-scope.helper.spec.ts::durable process server primitives BP-BLUEPRINT-0140-R02-AC-001: Inspect allowed/denied operation audit for category, scope/purpose` |
| BP-AUDIT-WRITE-AC-001: Injected audit-write failure at each boundary proves | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-AUDIT-WRITE-001` | `BP-AUDIT-WRITE-AC-001` | `JEST-CASE backend/src/common/provisioning-saga.helper.spec.ts::durable process server primitives BP-AUDIT-WRITE-AC-001: Injected audit-write failure at each boundary proves` |
| BP-BLUEPRINT-0068-R03-AC-001: Inject audit insertion failure into reversible mutation | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-AUDIT-WRITE-001` | `BP-BLUEPRINT-0068-R03-AC-001` | `JEST-CASE backend/src/common/provisioning-saga.helper.spec.ts::durable process server primitives BP-BLUEPRINT-0068-R03-AC-001: Inject audit insertion failure into reversible mutation` |
| BP-BLUEPRINT-0140-R01-AC-001: Inspect allowed/denied operation audit for category, scope/purpose | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-AUDIT-WRITE-001` | `BP-BLUEPRINT-0140-R01-AC-001` | `JEST-CASE backend/src/common/provisioning-saga.helper.spec.ts::durable process server primitives BP-BLUEPRINT-0140-R01-AC-001: Inspect allowed/denied operation audit for category, scope/purpose` |
| BP-BLUEPRINT-0159-R01-AC-001: Inject audit/telemetry failure across login, invite, recovery | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-AUDIT-WRITE-001` | `BP-BLUEPRINT-0159-R01-AC-001` | `JEST-CASE backend/src/common/provisioning-saga.helper.spec.ts::durable process server primitives BP-BLUEPRINT-0159-R01-AC-001: Inject audit/telemetry failure across login, invite, recovery` |
| BP-BLUEPRINT-0431-AC-001: For a reversible internal mutation whose audit is mandatory | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-AUDIT-WRITE-001` | `BP-BLUEPRINT-0431-AC-001` | `JEST-CASE backend/src/common/provisioning-saga.helper.spec.ts::durable process server primitives BP-BLUEPRINT-0431-AC-001: For a reversible internal mutation whose audit is mandatory` |
| BP-BLUEPRINT-0593-R01-AC-001: Correct a grade and delete the original audit value | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-AUDIT-WRITE-001` | `BP-BLUEPRINT-0593-R01-AC-001` | `JEST-CASE backend/src/common/provisioning-saga.helper.spec.ts::durable process server primitives BP-BLUEPRINT-0593-R01-AC-001: Correct a grade and delete the original audit value` |
| BP-BLUEPRINT-0074-AC-001: Remove each applicable predicate, namespace constraint | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-BLUEPRINT-0074-001` | `BP-BLUEPRINT-0074-AC-001` | `JEST-CASE backend/src/common/applied-schema-contract.spec.ts::durable process server primitives BP-BLUEPRINT-0074-AC-001: Remove each applicable predicate, namespace constraint` |
| BP-DURABLE-JOB-EFFECT-AC-001: After a leased job's worker dies, another instance claims | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-DURABLE-JOB-EFFECT-001` | `BP-DURABLE-JOB-EFFECT-AC-001` | `JEST-CASE backend/src/events/events-cron.controller.spec.ts::durable process server primitives BP-DURABLE-JOB-EFFECT-AC-001: After a leased job's worker dies, another instance claims` |
| BP-FILE-ATTACH-AC-001: Cross-tenant/caller/record, rejected/quarantined/expired object | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-FILE-ATTACH-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-FILE-ATTACH-AC-001: Cross-tenant/caller/record, rejected/quarantined/expired object` |
| BP-BLUEPRINT-0062-R02-AC-001: Submit a public URL or caller bucket/path as attachment identity | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0062-R02-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0062-R02-AC-001: Submit a public URL or caller bucket/path as attachment identity` |
| BP-BLUEPRINT-0063-R03-AC-001: Confirm valid bytes and assert QUARANTINED | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0063-R03-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0063-R03-AC-001: Confirm valid bytes and assert QUARANTINED` |
| BP-BLUEPRINT-0064-R04-AC-001: Inspect every legacy storage/multipart/confirm path and client | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0064-R04-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0064-R04-AC-001: Inspect every legacy storage/multipart/confirm path and client` |
| BP-BLUEPRINT-0194-R02-AC-001: Submit localized minimum fields for intended period | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0194-R02-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0194-R02-AC-001: Submit localized minimum fields for intended period` |
| BP-BLUEPRINT-0214-R03-AC-001: An application/health/identity document cannot attach after confirm | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0214-R03-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0214-R03-AC-001: An application/health/identity document cannot attach after confirm` |
| BP-BLUEPRINT-0222-R03-AC-001: Attach a bank certificate or ID only after separate conclusive scan | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0222-R03-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0222-R03-AC-001: Attach a bank certificate or ID only after separate conclusive scan` |
| BP-BLUEPRINT-0325-R04-AC-001: A selected local file survives only within approved custody | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0325-R04-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0325-R04-AC-001: A selected local file survives only within approved custody` |
| BP-BLUEPRINT-0327-R05-AC-001: A client cannot choose/persist bucket paths or signed capabilities | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0327-R05-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0327-R05-AC-001: A client cannot choose/persist bucket paths or signed capabilities` |
| BP-BLUEPRINT-0369-R02-AC-001: A process restart restores only the promised encrypted partitioned | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0369-R02-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0369-R02-AC-001: A process restart restores only the promised encrypted partitioned` |
| BP-BLUEPRINT-0401-R02-AC-001: Timeout the scanner and request attachment, then expire the upload | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0401-R02-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0401-R02-AC-001: Timeout the scanner and request attachment, then expire the upload` |
| BP-BLUEPRINT-0480-R05-AC-001: Walk every file edge and attempt RESERVED-to-USABLE | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0480-R05-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0480-R05-AC-001: Walk every file edge and attempt RESERVED-to-USABLE` |
| BP-BLUEPRINT-0638-AC-001: Submit a confirmed but still quarantined object as an assignment | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0638-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0638-AC-001: Submit a confirmed but still quarantined object as an assignment` |
| BP-FILE-CAPABILITY-CUSTODY-AC-001: Upload and private-read tests inspect Drift/preferences, queues | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-CAPABILITY-CUSTODY-001` | `BP-FILE-CAPABILITY-CUSTODY-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-FILE-CAPABILITY-CUSTODY-AC-001: Upload and private-read tests inspect Drift/preferences, queues` |
| BP-BLUEPRINT-0064-R02-AC-001: Inspect every legacy storage/multipart/confirm path and client | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-CAPABILITY-CUSTODY-001` | `BP-BLUEPRINT-0064-R02-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0064-R02-AC-001: Inspect every legacy storage/multipart/confirm path and client` |
| BP-BLUEPRINT-0327-R06-AC-001: A client cannot choose/persist bucket paths or signed capabilities | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-CAPABILITY-CUSTODY-001` | `BP-BLUEPRINT-0327-R06-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0327-R06-AC-001: A client cannot choose/persist bucket paths or signed capabilities` |
| BP-BLUEPRINT-0328-R02-AC-001: A single PUT success cannot close path/capability custody defects | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-CAPABILITY-CUSTODY-001` | `BP-BLUEPRINT-0328-R02-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0328-R02-AC-001: A single PUT success cannot close path/capability custody defects` |
| BP-FILE-CLEANUP-AC-001: Active reference, hold, provider failure, duplicate worker, lost | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-CLEANUP-001` | `BP-FILE-CLEANUP-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-FILE-CLEANUP-AC-001: Active reference, hold, provider failure, duplicate worker, lost` |
| BP-BLUEPRINT-0063-R04-AC-001: Confirm valid bytes and assert QUARANTINED | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-CLEANUP-001` | `BP-BLUEPRINT-0063-R04-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0063-R04-AC-001: Confirm valid bytes and assert QUARANTINED` |
| BP-BLUEPRINT-0401-R03-AC-001: Timeout the scanner and request attachment, then expire the upload | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-CLEANUP-001` | `BP-BLUEPRINT-0401-R03-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0401-R03-AC-001: Timeout the scanner and request attachment, then expire the upload` |
| BP-BLUEPRINT-0404-R02-AC-001: Request hostile filenames, executable content, excessive ranges | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-CLEANUP-001` | `BP-BLUEPRINT-0404-R02-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0404-R02-AC-001: Request hostile filenames, executable content, excessive ranges` |
| BP-FILE-CONFIRM-AC-001: Lost/duplicate/concurrent confirmation, wrong object/size/signature | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-FILE-CONFIRM-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-FILE-CONFIRM-AC-001: Lost/duplicate/concurrent confirmation, wrong object/size/signature` |
| BP-BLUEPRINT-0063-R01-AC-001: Confirm valid bytes and assert QUARANTINED | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0063-R01-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0063-R01-AC-001: Confirm valid bytes and assert QUARANTINED` |
| BP-BLUEPRINT-0064-R01-AC-001: Inspect every legacy storage/multipart/confirm path and client | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0064-R01-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0064-R01-AC-001: Inspect every legacy storage/multipart/confirm path and client` |
| BP-BLUEPRINT-0214-R01-AC-001: An application/health/identity document cannot attach after confirm | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0214-R01-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0214-R01-AC-001: An application/health/identity document cannot attach after confirm` |
| BP-BLUEPRINT-0222-R01-AC-001: Attach a bank certificate or ID only after separate conclusive scan | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0222-R01-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0222-R01-AC-001: Attach a bank certificate or ID only after separate conclusive scan` |
| BP-BLUEPRINT-0325-R02-AC-001: A selected local file survives only within approved custody | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0325-R02-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0325-R02-AC-001: A selected local file survives only within approved custody` |
| BP-BLUEPRINT-0327-R03-AC-001: A client cannot choose/persist bucket paths or signed capabilities | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0327-R03-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0327-R03-AC-001: A client cannot choose/persist bucket paths or signed capabilities` |
| BP-BLUEPRINT-0400-AC-001: Confirm a correct upload and assert the only resulting state | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0400-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0400-AC-001: Confirm a correct upload and assert the only resulting state` |
| BP-BLUEPRINT-0480-R03-AC-001: Walk every file edge and attempt RESERVED-to-USABLE | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0480-R03-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0480-R03-AC-001: Walk every file edge and attempt RESERVED-to-USABLE` |
| BP-FILE-READ-AC-001: Current relationship/purpose/scope, issue/renewal, expiry/provider | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-FILE-READ-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-FILE-READ-AC-001: Current relationship/purpose/scope, issue/renewal, expiry/provider` |
| BP-BLUEPRINT-0063-R05-AC-001: Confirm valid bytes and assert QUARANTINED | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0063-R05-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0063-R05-AC-001: Confirm valid bytes and assert QUARANTINED` |
| BP-BLUEPRINT-0188-R02-AC-001: Fail a recipient channel after valid issue and revoke another | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0188-R02-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0188-R02-AC-001: Fail a recipient channel after valid issue and revoke another` |
| BP-BLUEPRINT-0214-R04-AC-001: An application/health/identity document cannot attach after confirm | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0214-R04-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0214-R04-AC-001: An application/health/identity document cannot attach after confirm` |
| BP-BLUEPRINT-0243-R03-AC-001: At effective exit revoke specified access at next boundary | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0243-R03-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0243-R03-AC-001: At effective exit revoke specified access at next boundary` |
| BP-BLUEPRINT-0403-AC-001: Revoke after a read capability is issued or a proxy range starts | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0403-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0403-AC-001: Revoke after a read capability is issued or a proxy range starts` |
| BP-BLUEPRINT-0404-R01-AC-001: Request hostile filenames, executable content, excessive ranges | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0404-R01-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0404-R01-AC-001: Request hostile filenames, executable content, excessive ranges` |
| BP-BLUEPRINT-0481-AC-001: Read a withdrawn file through proxy ranges and an issued direct | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0481-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0481-AC-001: Read a withdrawn file through proxy ranges and an issued direct` |
| BP-FILE-RESERVE-AC-001: Wrong scope/purpose/type/size, quota, replay/concurrency and expiry | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-RESERVE-001` | `BP-FILE-RESERVE-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-FILE-RESERVE-AC-001: Wrong scope/purpose/type/size, quota, replay/concurrency and expiry` |
| BP-BLUEPRINT-0062-R01-AC-001: Submit a public URL or caller bucket/path as attachment identity | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-RESERVE-001` | `BP-BLUEPRINT-0062-R01-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0062-R01-AC-001: Submit a public URL or caller bucket/path as attachment identity` |
| BP-BLUEPRINT-0325-R01-AC-001: A selected local file survives only within approved custody | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-RESERVE-001` | `BP-BLUEPRINT-0325-R01-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0325-R01-AC-001: A selected local file survives only within approved custody` |
| BP-BLUEPRINT-0327-R01-AC-001: A client cannot choose/persist bucket paths or signed capabilities | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-RESERVE-001` | `BP-BLUEPRINT-0327-R01-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0327-R01-AC-001: A client cannot choose/persist bucket paths or signed capabilities` |
| BP-BLUEPRINT-0397-AC-001: Reserve an oversized, over-quota or wrong-purpose file using | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-RESERVE-001` | `BP-BLUEPRINT-0397-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0397-AC-001: Reserve an oversized, over-quota or wrong-purpose file using` |
| BP-BLUEPRINT-0480-R01-AC-001: Walk every file edge and attempt RESERVED-to-USABLE | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-RESERVE-001` | `BP-BLUEPRINT-0480-R01-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0480-R01-AC-001: Walk every file edge and attempt RESERVED-to-USABLE` |
| BP-FILE-SCAN-AC-001: Malicious, unsupported, scanner timeout/outage/error, stale policy | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-FILE-SCAN-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-FILE-SCAN-AC-001: Malicious, unsupported, scanner timeout/outage/error, stale policy` |
| BP-BLUEPRINT-0063-R02-AC-001: Confirm valid bytes and assert QUARANTINED | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0063-R02-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0063-R02-AC-001: Confirm valid bytes and assert QUARANTINED` |
| BP-BLUEPRINT-0064-R03-AC-001: Inspect every legacy storage/multipart/confirm path and client | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0064-R03-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0064-R03-AC-001: Inspect every legacy storage/multipart/confirm path and client` |
| BP-BLUEPRINT-0214-R02-AC-001: An application/health/identity document cannot attach after confirm | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0214-R02-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0214-R02-AC-001: An application/health/identity document cannot attach after confirm` |
| BP-BLUEPRINT-0222-R02-AC-001: Attach a bank certificate or ID only after separate conclusive scan | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0222-R02-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0222-R02-AC-001: Attach a bank certificate or ID only after separate conclusive scan` |
| BP-BLUEPRINT-0325-R03-AC-001: A selected local file survives only within approved custody | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0325-R03-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0325-R03-AC-001: A selected local file survives only within approved custody` |
| BP-BLUEPRINT-0327-R04-AC-001: A client cannot choose/persist bucket paths or signed capabilities | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0327-R04-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0327-R04-AC-001: A client cannot choose/persist bucket paths or signed capabilities` |
| BP-BLUEPRINT-0401-R01-AC-001: Timeout the scanner and request attachment, then expire the upload | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0401-R01-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0401-R01-AC-001: Timeout the scanner and request attachment, then expire the upload` |
| BP-BLUEPRINT-0480-R04-AC-001: Walk every file edge and attempt RESERVED-to-USABLE | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0480-R04-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::durable process server primitives BP-BLUEPRINT-0480-R04-AC-001: Walk every file edge and attempt RESERVED-to-USABLE` |
| BP-MESSAGE-EDIT-AC-001: Editing a message retains prior lawful evidence and accepted | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-MESSAGE-EDIT-001` | `BP-MESSAGE-EDIT-AC-001` | `JEST-CASE backend/src/events/event-feed-authorization.helper.spec.ts::durable process server primitives BP-MESSAGE-EDIT-AC-001: Editing a message retains prior lawful evidence and accepted` |
| BP-MESSAGE-RETRACT-AC-001: A retraction updates the permitted views idempotently while held | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-MESSAGE-RETRACT-001` | `BP-MESSAGE-RETRACT-AC-001` | `JEST-CASE backend/src/events/event-feed-authorization.helper.spec.ts::durable process server primitives BP-MESSAGE-RETRACT-AC-001: A retraction updates the permitted views idempotently while held` |
| BP-RELEASE-AC-003: Manifest validation rejects missing/duplicate requirements, unknown | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-RELEASE-AC-003` | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::durable process server primitives BP-RELEASE-AC-003: Manifest validation rejects missing/duplicate requirements, unknown` |
| BP-RELEASE-AC-008: Every allowed activation transition and every forbidden edge | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-RELEASE-AC-008` | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::durable process server primitives BP-RELEASE-AC-008: Every allowed activation transition and every forbidden edge` |
| BP-BLUEPRINT-0071-R01-AC-001: For each named specialist prototype enumerate route/sync/job/export | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0071-R01-AC-001` | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::durable process server primitives BP-BLUEPRINT-0071-R01-AC-001: For each named specialist prototype enumerate route/sync/job/export` |
| BP-BLUEPRINT-0089-R01-AC-001: Remove entitlement after reservation and before effect | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0089-R01-AC-001` | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::durable process server primitives BP-BLUEPRINT-0089-R01-AC-001: Remove entitlement after reservation and before effect` |
| BP-BLUEPRINT-0137-R02-AC-001: Invoke published but tenant-disabled or metadata-missing operation | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0137-R02-AC-001` | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::durable process server primitives BP-BLUEPRINT-0137-R02-AC-001: Invoke published but tenant-disabled or metadata-missing operation` |
| BP-BLUEPRINT-0170-R01-AC-001: Enable a plan string or route for an unapproved department | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0170-R01-AC-001` | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::durable process server primitives BP-BLUEPRINT-0170-R01-AC-001: Enable a plan string or route for an unapproved department` |
| BP-BLUEPRINT-0336-R01-AC-001: Missing/expired/invalidly signed profile and rollback attempts | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0336-R01-AC-001` | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::durable process server primitives BP-BLUEPRINT-0336-R01-AC-001: Missing/expired/invalidly signed profile and rollback attempts` |
| BP-BLUEPRINT-0385-R02-AC-001: Revoke an entitlement or provider gate after queueing | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0385-R02-AC-001` | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::durable process server primitives BP-BLUEPRINT-0385-R02-AC-001: Revoke an entitlement or provider gate after queueing` |
| BP-BLUEPRINT-0443-R02-AC-001: Supply only a sandbox PASS or installed SDK secret placeholder | PRODUCT-D3-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0443-R02-AC-001` | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::durable process server primitives BP-BLUEPRINT-0443-R02-AC-001: Supply only a sandbox PASS or installed SDK secret placeholder` |
| BP-ANNOUNCEMENT-AC-001: Author/audience, effective/expiry time, correction, duplicate | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-ANNOUNCEMENT-001` | `BP-ANNOUNCEMENT-AC-001` | `VITEST-CASE apps/portal/src/pages/events/EventAttendeesPage.test.tsx::EventAttendeesPage durable process journey BP-ANNOUNCEMENT-AC-001: Author/audience, effective/expiry time, correction, duplicate` |
| BP-BLUEPRINT-0282-R04-AC-001: A caller-supplied parent list, uploaded recipient role or priority | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-ANNOUNCEMENT-001` | `BP-BLUEPRINT-0282-R04-AC-001` | `VITEST-CASE apps/portal/src/pages/events/EventAttendeesPage.test.tsx::EventAttendeesPage durable process journey BP-BLUEPRINT-0282-R04-AC-001: A caller-supplied parent list, uploaded recipient role or priority` |
| BP-BLUEPRINT-0285-R01-AC-001: A partially materialized audience distinguishes estimates | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-ANNOUNCEMENT-001` | `BP-BLUEPRINT-0285-R01-AC-001` | `VITEST-CASE apps/portal/src/pages/events/EventAttendeesPage.test.tsx::EventAttendeesPage durable process journey BP-BLUEPRINT-0285-R01-AC-001: A partially materialized audience distinguishes estimates` |
| BP-AUDIT-EXPORT-AC-001: Integrity verification, stable cohort, redaction, scope | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-AUDIT-INTEGRITY-001` | `BP-AUDIT-EXPORT-AC-001` | `JEST-CASE backend/src/common/pii-mask.util.spec.ts::durable process joined journey BP-AUDIT-EXPORT-AC-001: Integrity verification, stable cohort, redaction, scope` |
| BP-BLUEPRINT-0068-R02-AC-001: Inject audit insertion failure into reversible mutation | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-AUDIT-INTEGRITY-001` | `BP-BLUEPRINT-0068-R02-AC-001` | `JEST-CASE backend/src/common/pii-mask.util.spec.ts::durable process joined journey BP-BLUEPRINT-0068-R02-AC-001: Inject audit insertion failure into reversible mutation` |
| BP-BLUEPRINT-0140-R02-AC-001: Inspect allowed/denied operation audit for category, scope/purpose | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-AUDIT-INTEGRITY-001` | `BP-BLUEPRINT-0140-R02-AC-001` | `JEST-CASE backend/src/common/pii-mask.util.spec.ts::durable process joined journey BP-BLUEPRINT-0140-R02-AC-001: Inspect allowed/denied operation audit for category, scope/purpose` |
| BP-AUDIT-WRITE-AC-001: Injected audit-write failure at each boundary proves | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-AUDIT-WRITE-001` | `BP-AUDIT-WRITE-AC-001` | `JEST-CASE backend/src/common/interceptors/logging.interceptor.spec.ts::durable process joined journey BP-AUDIT-WRITE-AC-001: Injected audit-write failure at each boundary proves` |
| BP-BLUEPRINT-0068-R03-AC-001: Inject audit insertion failure into reversible mutation | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-AUDIT-WRITE-001` | `BP-BLUEPRINT-0068-R03-AC-001` | `JEST-CASE backend/src/common/interceptors/logging.interceptor.spec.ts::durable process joined journey BP-BLUEPRINT-0068-R03-AC-001: Inject audit insertion failure into reversible mutation` |
| BP-BLUEPRINT-0140-R01-AC-001: Inspect allowed/denied operation audit for category, scope/purpose | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-AUDIT-WRITE-001` | `BP-BLUEPRINT-0140-R01-AC-001` | `JEST-CASE backend/src/common/interceptors/logging.interceptor.spec.ts::durable process joined journey BP-BLUEPRINT-0140-R01-AC-001: Inspect allowed/denied operation audit for category, scope/purpose` |
| BP-BLUEPRINT-0159-R01-AC-001: Inject audit/telemetry failure across login, invite, recovery | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-AUDIT-WRITE-001` | `BP-BLUEPRINT-0159-R01-AC-001` | `JEST-CASE backend/src/common/interceptors/logging.interceptor.spec.ts::durable process joined journey BP-BLUEPRINT-0159-R01-AC-001: Inject audit/telemetry failure across login, invite, recovery` |
| BP-BLUEPRINT-0431-AC-001: For a reversible internal mutation whose audit is mandatory | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-AUDIT-WRITE-001` | `BP-BLUEPRINT-0431-AC-001` | `JEST-CASE backend/src/common/interceptors/logging.interceptor.spec.ts::durable process joined journey BP-BLUEPRINT-0431-AC-001: For a reversible internal mutation whose audit is mandatory` |
| BP-BLUEPRINT-0593-R01-AC-001: Correct a grade and delete the original audit value | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-AUDIT-WRITE-001` | `BP-BLUEPRINT-0593-R01-AC-001` | `JEST-CASE backend/src/common/interceptors/logging.interceptor.spec.ts::durable process joined journey BP-BLUEPRINT-0593-R01-AC-001: Correct a grade and delete the original audit value` |
| BP-BLUEPRINT-0074-AC-001: Remove each applicable predicate, namespace constraint | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-BLUEPRINT-0074-001` | `BP-BLUEPRINT-0074-AC-001` | `JEST-CASE backend/src/common/organization-tenant-guard.spec.ts::durable process joined journey BP-BLUEPRINT-0074-AC-001: Remove each applicable predicate, namespace constraint` |
| BP-DURABLE-JOB-EFFECT-AC-001: After a leased job's worker dies, another instance claims | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-DURABLE-JOB-EFFECT-001` | `BP-DURABLE-JOB-EFFECT-AC-001` | `JEST-CASE backend/src/common/guards/cron-secret.guard.spec.ts::durable process joined journey BP-DURABLE-JOB-EFFECT-AC-001: After a leased job's worker dies, another instance claims` |
| BP-FILE-ATTACH-AC-001: Cross-tenant/caller/record, rejected/quarantined/expired object | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-FILE-ATTACH-AC-001` | `JEST-CASE backend/src/common/ssrf-guard.spec.ts::durable process joined journey BP-FILE-ATTACH-AC-001: Cross-tenant/caller/record, rejected/quarantined/expired object` |
| BP-BLUEPRINT-0062-R02-AC-001: Submit a public URL or caller bucket/path as attachment identity | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0062-R02-AC-001` | `JEST-CASE backend/src/common/ssrf-guard.spec.ts::durable process joined journey BP-BLUEPRINT-0062-R02-AC-001: Submit a public URL or caller bucket/path as attachment identity` |
| BP-BLUEPRINT-0063-R03-AC-001: Confirm valid bytes and assert QUARANTINED | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0063-R03-AC-001` | `JEST-CASE backend/src/common/ssrf-guard.spec.ts::durable process joined journey BP-BLUEPRINT-0063-R03-AC-001: Confirm valid bytes and assert QUARANTINED` |
| BP-BLUEPRINT-0064-R04-AC-001: Inspect every legacy storage/multipart/confirm path and client | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0064-R04-AC-001` | `JEST-CASE backend/src/common/ssrf-guard.spec.ts::durable process joined journey BP-BLUEPRINT-0064-R04-AC-001: Inspect every legacy storage/multipart/confirm path and client` |
| BP-BLUEPRINT-0194-R02-AC-001: Submit localized minimum fields for intended period | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0194-R02-AC-001` | `JEST-CASE backend/src/common/ssrf-guard.spec.ts::durable process joined journey BP-BLUEPRINT-0194-R02-AC-001: Submit localized minimum fields for intended period` |
| BP-BLUEPRINT-0214-R03-AC-001: An application/health/identity document cannot attach after confirm | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0214-R03-AC-001` | `JEST-CASE backend/src/common/ssrf-guard.spec.ts::durable process joined journey BP-BLUEPRINT-0214-R03-AC-001: An application/health/identity document cannot attach after confirm` |
| BP-BLUEPRINT-0222-R03-AC-001: Attach a bank certificate or ID only after separate conclusive scan | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0222-R03-AC-001` | `JEST-CASE backend/src/common/ssrf-guard.spec.ts::durable process joined journey BP-BLUEPRINT-0222-R03-AC-001: Attach a bank certificate or ID only after separate conclusive scan` |
| BP-BLUEPRINT-0325-R04-AC-001: A selected local file survives only within approved custody | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0325-R04-AC-001` | `JEST-CASE backend/src/common/ssrf-guard.spec.ts::durable process joined journey BP-BLUEPRINT-0325-R04-AC-001: A selected local file survives only within approved custody` |
| BP-BLUEPRINT-0327-R05-AC-001: A client cannot choose/persist bucket paths or signed capabilities | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0327-R05-AC-001` | `JEST-CASE backend/src/common/ssrf-guard.spec.ts::durable process joined journey BP-BLUEPRINT-0327-R05-AC-001: A client cannot choose/persist bucket paths or signed capabilities` |
| BP-BLUEPRINT-0369-R02-AC-001: A process restart restores only the promised encrypted partitioned | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0369-R02-AC-001` | `JEST-CASE backend/src/common/ssrf-guard.spec.ts::durable process joined journey BP-BLUEPRINT-0369-R02-AC-001: A process restart restores only the promised encrypted partitioned` |
| BP-BLUEPRINT-0401-R02-AC-001: Timeout the scanner and request attachment, then expire the upload | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0401-R02-AC-001` | `JEST-CASE backend/src/common/ssrf-guard.spec.ts::durable process joined journey BP-BLUEPRINT-0401-R02-AC-001: Timeout the scanner and request attachment, then expire the upload` |
| BP-BLUEPRINT-0480-R05-AC-001: Walk every file edge and attempt RESERVED-to-USABLE | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0480-R05-AC-001` | `JEST-CASE backend/src/common/ssrf-guard.spec.ts::durable process joined journey BP-BLUEPRINT-0480-R05-AC-001: Walk every file edge and attempt RESERVED-to-USABLE` |
| BP-BLUEPRINT-0638-AC-001: Submit a confirmed but still quarantined object as an assignment | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0638-AC-001` | `JEST-CASE backend/src/common/ssrf-guard.spec.ts::durable process joined journey BP-BLUEPRINT-0638-AC-001: Submit a confirmed but still quarantined object as an assignment` |
| BP-FILE-CAPABILITY-CUSTODY-AC-001: Upload and private-read tests inspect Drift/preferences, queues | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-CAPABILITY-CUSTODY-001` | `BP-FILE-CAPABILITY-CUSTODY-AC-001` | `JEST-CASE backend/src/common/ssrf-guard.spec.ts::durable process joined journey BP-FILE-CAPABILITY-CUSTODY-AC-001: Upload and private-read tests inspect Drift/preferences, queues` |
| BP-BLUEPRINT-0064-R02-AC-001: Inspect every legacy storage/multipart/confirm path and client | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-CAPABILITY-CUSTODY-001` | `BP-BLUEPRINT-0064-R02-AC-001` | `JEST-CASE backend/src/common/ssrf-guard.spec.ts::durable process joined journey BP-BLUEPRINT-0064-R02-AC-001: Inspect every legacy storage/multipart/confirm path and client` |
| BP-BLUEPRINT-0327-R06-AC-001: A client cannot choose/persist bucket paths or signed capabilities | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-CAPABILITY-CUSTODY-001` | `BP-BLUEPRINT-0327-R06-AC-001` | `JEST-CASE backend/src/common/ssrf-guard.spec.ts::durable process joined journey BP-BLUEPRINT-0327-R06-AC-001: A client cannot choose/persist bucket paths or signed capabilities` |
| BP-BLUEPRINT-0328-R02-AC-001: A single PUT success cannot close path/capability custody defects | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-CAPABILITY-CUSTODY-001` | `BP-BLUEPRINT-0328-R02-AC-001` | `JEST-CASE backend/src/common/ssrf-guard.spec.ts::durable process joined journey BP-BLUEPRINT-0328-R02-AC-001: A single PUT success cannot close path/capability custody defects` |
| BP-FILE-CLEANUP-AC-001: Active reference, hold, provider failure, duplicate worker, lost | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-CLEANUP-001` | `BP-FILE-CLEANUP-AC-001` | `JEST-CASE backend/src/events/events-cron.controller.spec.ts::durable process joined journey BP-FILE-CLEANUP-AC-001: Active reference, hold, provider failure, duplicate worker, lost` |
| BP-BLUEPRINT-0063-R04-AC-001: Confirm valid bytes and assert QUARANTINED | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-CLEANUP-001` | `BP-BLUEPRINT-0063-R04-AC-001` | `JEST-CASE backend/src/events/events-cron.controller.spec.ts::durable process joined journey BP-BLUEPRINT-0063-R04-AC-001: Confirm valid bytes and assert QUARANTINED` |
| BP-BLUEPRINT-0401-R03-AC-001: Timeout the scanner and request attachment, then expire the upload | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-CLEANUP-001` | `BP-BLUEPRINT-0401-R03-AC-001` | `JEST-CASE backend/src/events/events-cron.controller.spec.ts::durable process joined journey BP-BLUEPRINT-0401-R03-AC-001: Timeout the scanner and request attachment, then expire the upload` |
| BP-BLUEPRINT-0404-R02-AC-001: Request hostile filenames, executable content, excessive ranges | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-CLEANUP-001` | `BP-BLUEPRINT-0404-R02-AC-001` | `JEST-CASE backend/src/events/events-cron.controller.spec.ts::durable process joined journey BP-BLUEPRINT-0404-R02-AC-001: Request hostile filenames, executable content, excessive ranges` |
| BP-FILE-CONFIRM-AC-001: Lost/duplicate/concurrent confirmation, wrong object/size/signature | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-FILE-CONFIRM-AC-001` | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::durable process joined journey BP-FILE-CONFIRM-AC-001: Lost/duplicate/concurrent confirmation, wrong object/size/signature` |
| BP-BLUEPRINT-0063-R01-AC-001: Confirm valid bytes and assert QUARANTINED | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0063-R01-AC-001` | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::durable process joined journey BP-BLUEPRINT-0063-R01-AC-001: Confirm valid bytes and assert QUARANTINED` |
| BP-BLUEPRINT-0064-R01-AC-001: Inspect every legacy storage/multipart/confirm path and client | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0064-R01-AC-001` | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::durable process joined journey BP-BLUEPRINT-0064-R01-AC-001: Inspect every legacy storage/multipart/confirm path and client` |
| BP-BLUEPRINT-0214-R01-AC-001: An application/health/identity document cannot attach after confirm | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0214-R01-AC-001` | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::durable process joined journey BP-BLUEPRINT-0214-R01-AC-001: An application/health/identity document cannot attach after confirm` |
| BP-BLUEPRINT-0222-R01-AC-001: Attach a bank certificate or ID only after separate conclusive scan | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0222-R01-AC-001` | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::durable process joined journey BP-BLUEPRINT-0222-R01-AC-001: Attach a bank certificate or ID only after separate conclusive scan` |
| BP-BLUEPRINT-0325-R02-AC-001: A selected local file survives only within approved custody | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0325-R02-AC-001` | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::durable process joined journey BP-BLUEPRINT-0325-R02-AC-001: A selected local file survives only within approved custody` |
| BP-BLUEPRINT-0327-R03-AC-001: A client cannot choose/persist bucket paths or signed capabilities | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0327-R03-AC-001` | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::durable process joined journey BP-BLUEPRINT-0327-R03-AC-001: A client cannot choose/persist bucket paths or signed capabilities` |
| BP-BLUEPRINT-0400-AC-001: Confirm a correct upload and assert the only resulting state | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0400-AC-001` | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::durable process joined journey BP-BLUEPRINT-0400-AC-001: Confirm a correct upload and assert the only resulting state` |
| BP-BLUEPRINT-0480-R03-AC-001: Walk every file edge and attempt RESERVED-to-USABLE | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0480-R03-AC-001` | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::durable process joined journey BP-BLUEPRINT-0480-R03-AC-001: Walk every file edge and attempt RESERVED-to-USABLE` |
| BP-FILE-READ-AC-001: Current relationship/purpose/scope, issue/renewal, expiry/provider | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-FILE-READ-AC-001` | `JEST-CASE backend/src/common/controller-contract-invariants.spec.ts::durable process joined journey BP-FILE-READ-AC-001: Current relationship/purpose/scope, issue/renewal, expiry/provider` |
| BP-BLUEPRINT-0063-R05-AC-001: Confirm valid bytes and assert QUARANTINED | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0063-R05-AC-001` | `JEST-CASE backend/src/common/controller-contract-invariants.spec.ts::durable process joined journey BP-BLUEPRINT-0063-R05-AC-001: Confirm valid bytes and assert QUARANTINED` |
| BP-BLUEPRINT-0188-R02-AC-001: Fail a recipient channel after valid issue and revoke another | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0188-R02-AC-001` | `JEST-CASE backend/src/common/controller-contract-invariants.spec.ts::durable process joined journey BP-BLUEPRINT-0188-R02-AC-001: Fail a recipient channel after valid issue and revoke another` |
| BP-BLUEPRINT-0214-R04-AC-001: An application/health/identity document cannot attach after confirm | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0214-R04-AC-001` | `JEST-CASE backend/src/common/controller-contract-invariants.spec.ts::durable process joined journey BP-BLUEPRINT-0214-R04-AC-001: An application/health/identity document cannot attach after confirm` |
| BP-BLUEPRINT-0243-R03-AC-001: At effective exit revoke specified access at next boundary | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0243-R03-AC-001` | `JEST-CASE backend/src/common/controller-contract-invariants.spec.ts::durable process joined journey BP-BLUEPRINT-0243-R03-AC-001: At effective exit revoke specified access at next boundary` |
| BP-BLUEPRINT-0403-AC-001: Revoke after a read capability is issued or a proxy range starts | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0403-AC-001` | `JEST-CASE backend/src/common/controller-contract-invariants.spec.ts::durable process joined journey BP-BLUEPRINT-0403-AC-001: Revoke after a read capability is issued or a proxy range starts` |
| BP-BLUEPRINT-0404-R01-AC-001: Request hostile filenames, executable content, excessive ranges | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0404-R01-AC-001` | `JEST-CASE backend/src/common/controller-contract-invariants.spec.ts::durable process joined journey BP-BLUEPRINT-0404-R01-AC-001: Request hostile filenames, executable content, excessive ranges` |
| BP-BLUEPRINT-0481-AC-001: Read a withdrawn file through proxy ranges and an issued direct | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0481-AC-001` | `JEST-CASE backend/src/common/controller-contract-invariants.spec.ts::durable process joined journey BP-BLUEPRINT-0481-AC-001: Read a withdrawn file through proxy ranges and an issued direct` |
| BP-FILE-RESERVE-AC-001: Wrong scope/purpose/type/size, quota, replay/concurrency and expiry | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-RESERVE-001` | `BP-FILE-RESERVE-AC-001` | `JEST-CASE backend/src/common/guards/app-throttler.guard.spec.ts::durable process joined journey BP-FILE-RESERVE-AC-001: Wrong scope/purpose/type/size, quota, replay/concurrency and expiry` |
| BP-BLUEPRINT-0062-R01-AC-001: Submit a public URL or caller bucket/path as attachment identity | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-RESERVE-001` | `BP-BLUEPRINT-0062-R01-AC-001` | `JEST-CASE backend/src/common/guards/app-throttler.guard.spec.ts::durable process joined journey BP-BLUEPRINT-0062-R01-AC-001: Submit a public URL or caller bucket/path as attachment identity` |
| BP-BLUEPRINT-0325-R01-AC-001: A selected local file survives only within approved custody | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-RESERVE-001` | `BP-BLUEPRINT-0325-R01-AC-001` | `JEST-CASE backend/src/common/guards/app-throttler.guard.spec.ts::durable process joined journey BP-BLUEPRINT-0325-R01-AC-001: A selected local file survives only within approved custody` |
| BP-BLUEPRINT-0327-R01-AC-001: A client cannot choose/persist bucket paths or signed capabilities | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-RESERVE-001` | `BP-BLUEPRINT-0327-R01-AC-001` | `JEST-CASE backend/src/common/guards/app-throttler.guard.spec.ts::durable process joined journey BP-BLUEPRINT-0327-R01-AC-001: A client cannot choose/persist bucket paths or signed capabilities` |
| BP-BLUEPRINT-0397-AC-001: Reserve an oversized, over-quota or wrong-purpose file using | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-RESERVE-001` | `BP-BLUEPRINT-0397-AC-001` | `JEST-CASE backend/src/common/guards/app-throttler.guard.spec.ts::durable process joined journey BP-BLUEPRINT-0397-AC-001: Reserve an oversized, over-quota or wrong-purpose file using` |
| BP-BLUEPRINT-0480-R01-AC-001: Walk every file edge and attempt RESERVED-to-USABLE | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-RESERVE-001` | `BP-BLUEPRINT-0480-R01-AC-001` | `JEST-CASE backend/src/common/guards/app-throttler.guard.spec.ts::durable process joined journey BP-BLUEPRINT-0480-R01-AC-001: Walk every file edge and attempt RESERVED-to-USABLE` |
| BP-FILE-SCAN-AC-001: Malicious, unsupported, scanner timeout/outage/error, stale policy | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-FILE-SCAN-AC-001` | `JEST-CASE backend/src/common/guards/service-role-bearer.guard.spec.ts::durable process joined journey BP-FILE-SCAN-AC-001: Malicious, unsupported, scanner timeout/outage/error, stale policy` |
| BP-BLUEPRINT-0063-R02-AC-001: Confirm valid bytes and assert QUARANTINED | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0063-R02-AC-001` | `JEST-CASE backend/src/common/guards/service-role-bearer.guard.spec.ts::durable process joined journey BP-BLUEPRINT-0063-R02-AC-001: Confirm valid bytes and assert QUARANTINED` |
| BP-BLUEPRINT-0064-R03-AC-001: Inspect every legacy storage/multipart/confirm path and client | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0064-R03-AC-001` | `JEST-CASE backend/src/common/guards/service-role-bearer.guard.spec.ts::durable process joined journey BP-BLUEPRINT-0064-R03-AC-001: Inspect every legacy storage/multipart/confirm path and client` |
| BP-BLUEPRINT-0214-R02-AC-001: An application/health/identity document cannot attach after confirm | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0214-R02-AC-001` | `JEST-CASE backend/src/common/guards/service-role-bearer.guard.spec.ts::durable process joined journey BP-BLUEPRINT-0214-R02-AC-001: An application/health/identity document cannot attach after confirm` |
| BP-BLUEPRINT-0222-R02-AC-001: Attach a bank certificate or ID only after separate conclusive scan | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0222-R02-AC-001` | `JEST-CASE backend/src/common/guards/service-role-bearer.guard.spec.ts::durable process joined journey BP-BLUEPRINT-0222-R02-AC-001: Attach a bank certificate or ID only after separate conclusive scan` |
| BP-BLUEPRINT-0325-R03-AC-001: A selected local file survives only within approved custody | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0325-R03-AC-001` | `JEST-CASE backend/src/common/guards/service-role-bearer.guard.spec.ts::durable process joined journey BP-BLUEPRINT-0325-R03-AC-001: A selected local file survives only within approved custody` |
| BP-BLUEPRINT-0327-R04-AC-001: A client cannot choose/persist bucket paths or signed capabilities | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0327-R04-AC-001` | `JEST-CASE backend/src/common/guards/service-role-bearer.guard.spec.ts::durable process joined journey BP-BLUEPRINT-0327-R04-AC-001: A client cannot choose/persist bucket paths or signed capabilities` |
| BP-BLUEPRINT-0401-R01-AC-001: Timeout the scanner and request attachment, then expire the upload | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0401-R01-AC-001` | `JEST-CASE backend/src/common/guards/service-role-bearer.guard.spec.ts::durable process joined journey BP-BLUEPRINT-0401-R01-AC-001: Timeout the scanner and request attachment, then expire the upload` |
| BP-BLUEPRINT-0480-R04-AC-001: Walk every file edge and attempt RESERVED-to-USABLE | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0480-R04-AC-001` | `JEST-CASE backend/src/common/guards/service-role-bearer.guard.spec.ts::durable process joined journey BP-BLUEPRINT-0480-R04-AC-001: Walk every file edge and attempt RESERVED-to-USABLE` |
| BP-MESSAGE-EDIT-AC-001: Editing a message retains prior lawful evidence and accepted | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-MESSAGE-EDIT-001` | `BP-MESSAGE-EDIT-AC-001` | `JEST-CASE backend/src/events/events.controller.spec.ts::durable process joined journey BP-MESSAGE-EDIT-AC-001: Editing a message retains prior lawful evidence and accepted` |
| BP-MESSAGE-RETRACT-AC-001: A retraction updates the permitted views idempotently while held | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-MESSAGE-RETRACT-001` | `BP-MESSAGE-RETRACT-AC-001` | `JEST-CASE backend/src/events/events.controller.spec.ts::durable process joined journey BP-MESSAGE-RETRACT-AC-001: A retraction updates the permitted views idempotently while held` |
| BP-RELEASE-AC-003: Manifest validation rejects missing/duplicate requirements, unknown | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-RELEASE-AC-003` | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::durable process joined journey BP-RELEASE-AC-003: Manifest validation rejects missing/duplicate requirements, unknown` |
| BP-RELEASE-AC-008: Every allowed activation transition and every forbidden edge | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-RELEASE-AC-008` | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::durable process joined journey BP-RELEASE-AC-008: Every allowed activation transition and every forbidden edge` |
| BP-BLUEPRINT-0071-R01-AC-001: For each named specialist prototype enumerate route/sync/job/export | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0071-R01-AC-001` | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::durable process joined journey BP-BLUEPRINT-0071-R01-AC-001: For each named specialist prototype enumerate route/sync/job/export` |
| BP-BLUEPRINT-0089-R01-AC-001: Remove entitlement after reservation and before effect | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0089-R01-AC-001` | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::durable process joined journey BP-BLUEPRINT-0089-R01-AC-001: Remove entitlement after reservation and before effect` |
| BP-BLUEPRINT-0137-R02-AC-001: Invoke published but tenant-disabled or metadata-missing operation | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0137-R02-AC-001` | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::durable process joined journey BP-BLUEPRINT-0137-R02-AC-001: Invoke published but tenant-disabled or metadata-missing operation` |
| BP-BLUEPRINT-0170-R01-AC-001: Enable a plan string or route for an unapproved department | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0170-R01-AC-001` | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::durable process joined journey BP-BLUEPRINT-0170-R01-AC-001: Enable a plan string or route for an unapproved department` |
| BP-BLUEPRINT-0336-R01-AC-001: Missing/expired/invalidly signed profile and rollback attempts | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0336-R01-AC-001` | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::durable process joined journey BP-BLUEPRINT-0336-R01-AC-001: Missing/expired/invalidly signed profile and rollback attempts` |
| BP-BLUEPRINT-0385-R02-AC-001: Revoke an entitlement or provider gate after queueing | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0385-R02-AC-001` | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::durable process joined journey BP-BLUEPRINT-0385-R02-AC-001: Revoke an entitlement or provider gate after queueing` |
| BP-BLUEPRINT-0443-R02-AC-001: Supply only a sandbox PASS or installed SDK secret placeholder | PRODUCT-D4-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0443-R02-AC-001` | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::durable process joined journey BP-BLUEPRINT-0443-R02-AC-001: Supply only a sandbox PASS or installed SDK secret placeholder` |
| BP-ANNOUNCEMENT-AC-001: Author/audience, effective/expiry time, correction, duplicate | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-ANNOUNCEMENT-001` | `BP-ANNOUNCEMENT-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-ANNOUNCEMENT-AC-001: Author/audience, effective/expiry time, correction, duplicate` |
| BP-BLUEPRINT-0282-R04-AC-001: A caller-supplied parent list, uploaded recipient role or priority | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-ANNOUNCEMENT-001` | `BP-BLUEPRINT-0282-R04-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0282-R04-AC-001: A caller-supplied parent list, uploaded recipient role or priority` |
| BP-BLUEPRINT-0285-R01-AC-001: A partially materialized audience distinguishes estimates | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-ANNOUNCEMENT-001` | `BP-BLUEPRINT-0285-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0285-R01-AC-001: A partially materialized audience distinguishes estimates` |
| BP-AUDIT-EXPORT-AC-001: Integrity verification, stable cohort, redaction, scope | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-AUDIT-INTEGRITY-001` | `BP-AUDIT-EXPORT-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-AUDIT-EXPORT-AC-001: Integrity verification, stable cohort, redaction, scope` |
| BP-BLUEPRINT-0068-R02-AC-001: Inject audit insertion failure into reversible mutation | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-AUDIT-INTEGRITY-001` | `BP-BLUEPRINT-0068-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0068-R02-AC-001: Inject audit insertion failure into reversible mutation` |
| BP-BLUEPRINT-0140-R02-AC-001: Inspect allowed/denied operation audit for category, scope/purpose | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-AUDIT-INTEGRITY-001` | `BP-BLUEPRINT-0140-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0140-R02-AC-001: Inspect allowed/denied operation audit for category, scope/purpose` |
| BP-AUDIT-WRITE-AC-001: Injected audit-write failure at each boundary proves | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-AUDIT-WRITE-001` | `BP-AUDIT-WRITE-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-AUDIT-WRITE-AC-001: Injected audit-write failure at each boundary proves` |
| BP-BLUEPRINT-0068-R03-AC-001: Inject audit insertion failure into reversible mutation | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-AUDIT-WRITE-001` | `BP-BLUEPRINT-0068-R03-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0068-R03-AC-001: Inject audit insertion failure into reversible mutation` |
| BP-BLUEPRINT-0140-R01-AC-001: Inspect allowed/denied operation audit for category, scope/purpose | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-AUDIT-WRITE-001` | `BP-BLUEPRINT-0140-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0140-R01-AC-001: Inspect allowed/denied operation audit for category, scope/purpose` |
| BP-BLUEPRINT-0159-R01-AC-001: Inject audit/telemetry failure across login, invite, recovery | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-AUDIT-WRITE-001` | `BP-BLUEPRINT-0159-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0159-R01-AC-001: Inject audit/telemetry failure across login, invite, recovery` |
| BP-BLUEPRINT-0431-AC-001: For a reversible internal mutation whose audit is mandatory | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-AUDIT-WRITE-001` | `BP-BLUEPRINT-0431-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0431-AC-001: For a reversible internal mutation whose audit is mandatory` |
| BP-BLUEPRINT-0593-R01-AC-001: Correct a grade and delete the original audit value | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-AUDIT-WRITE-001` | `BP-BLUEPRINT-0593-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0593-R01-AC-001: Correct a grade and delete the original audit value` |
| BP-BLUEPRINT-0074-AC-001: Remove each applicable predicate, namespace constraint | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-BLUEPRINT-0074-001` | `BP-BLUEPRINT-0074-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0074-AC-001: Remove each applicable predicate, namespace constraint` |
| BP-DURABLE-JOB-EFFECT-AC-001: After a leased job's worker dies, another instance claims | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-DURABLE-JOB-EFFECT-001` | `BP-DURABLE-JOB-EFFECT-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-DURABLE-JOB-EFFECT-AC-001: After a leased job's worker dies, another instance claims` |
| BP-FILE-ATTACH-AC-001: Cross-tenant/caller/record, rejected/quarantined/expired object | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-FILE-ATTACH-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-FILE-ATTACH-AC-001: Cross-tenant/caller/record, rejected/quarantined/expired object` |
| BP-BLUEPRINT-0062-R02-AC-001: Submit a public URL or caller bucket/path as attachment identity | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0062-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0062-R02-AC-001: Submit a public URL or caller bucket/path as attachment identity` |
| BP-BLUEPRINT-0063-R03-AC-001: Confirm valid bytes and assert QUARANTINED | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0063-R03-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0063-R03-AC-001: Confirm valid bytes and assert QUARANTINED` |
| BP-BLUEPRINT-0064-R04-AC-001: Inspect every legacy storage/multipart/confirm path and client | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0064-R04-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0064-R04-AC-001: Inspect every legacy storage/multipart/confirm path and client` |
| BP-BLUEPRINT-0194-R02-AC-001: Submit localized minimum fields for intended period | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0194-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0194-R02-AC-001: Submit localized minimum fields for intended period` |
| BP-BLUEPRINT-0214-R03-AC-001: An application/health/identity document cannot attach after confirm | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0214-R03-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0214-R03-AC-001: An application/health/identity document cannot attach after confirm` |
| BP-BLUEPRINT-0222-R03-AC-001: Attach a bank certificate or ID only after separate conclusive scan | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0222-R03-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0222-R03-AC-001: Attach a bank certificate or ID only after separate conclusive scan` |
| BP-BLUEPRINT-0325-R04-AC-001: A selected local file survives only within approved custody | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0325-R04-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0325-R04-AC-001: A selected local file survives only within approved custody` |
| BP-BLUEPRINT-0327-R05-AC-001: A client cannot choose/persist bucket paths or signed capabilities | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0327-R05-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0327-R05-AC-001: A client cannot choose/persist bucket paths or signed capabilities` |
| BP-BLUEPRINT-0369-R02-AC-001: A process restart restores only the promised encrypted partitioned | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0369-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0369-R02-AC-001: A process restart restores only the promised encrypted partitioned` |
| BP-BLUEPRINT-0401-R02-AC-001: Timeout the scanner and request attachment, then expire the upload | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0401-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0401-R02-AC-001: Timeout the scanner and request attachment, then expire the upload` |
| BP-BLUEPRINT-0480-R05-AC-001: Walk every file edge and attempt RESERVED-to-USABLE | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0480-R05-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0480-R05-AC-001: Walk every file edge and attempt RESERVED-to-USABLE` |
| BP-BLUEPRINT-0638-AC-001: Submit a confirmed but still quarantined object as an assignment | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-ATTACH-001` | `BP-BLUEPRINT-0638-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0638-AC-001: Submit a confirmed but still quarantined object as an assignment` |
| BP-FILE-CAPABILITY-CUSTODY-AC-001: Upload and private-read tests inspect Drift/preferences, queues | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-CAPABILITY-CUSTODY-001` | `BP-FILE-CAPABILITY-CUSTODY-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-FILE-CAPABILITY-CUSTODY-AC-001: Upload and private-read tests inspect Drift/preferences, queues` |
| BP-BLUEPRINT-0064-R02-AC-001: Inspect every legacy storage/multipart/confirm path and client | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-CAPABILITY-CUSTODY-001` | `BP-BLUEPRINT-0064-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0064-R02-AC-001: Inspect every legacy storage/multipart/confirm path and client` |
| BP-BLUEPRINT-0327-R06-AC-001: A client cannot choose/persist bucket paths or signed capabilities | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-CAPABILITY-CUSTODY-001` | `BP-BLUEPRINT-0327-R06-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0327-R06-AC-001: A client cannot choose/persist bucket paths or signed capabilities` |
| BP-BLUEPRINT-0328-R02-AC-001: A single PUT success cannot close path/capability custody defects | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-CAPABILITY-CUSTODY-001` | `BP-BLUEPRINT-0328-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0328-R02-AC-001: A single PUT success cannot close path/capability custody defects` |
| BP-FILE-CLEANUP-AC-001: Active reference, hold, provider failure, duplicate worker, lost | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-CLEANUP-001` | `BP-FILE-CLEANUP-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-FILE-CLEANUP-AC-001: Active reference, hold, provider failure, duplicate worker, lost` |
| BP-BLUEPRINT-0063-R04-AC-001: Confirm valid bytes and assert QUARANTINED | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-CLEANUP-001` | `BP-BLUEPRINT-0063-R04-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0063-R04-AC-001: Confirm valid bytes and assert QUARANTINED` |
| BP-BLUEPRINT-0401-R03-AC-001: Timeout the scanner and request attachment, then expire the upload | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-CLEANUP-001` | `BP-BLUEPRINT-0401-R03-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0401-R03-AC-001: Timeout the scanner and request attachment, then expire the upload` |
| BP-BLUEPRINT-0404-R02-AC-001: Request hostile filenames, executable content, excessive ranges | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-CLEANUP-001` | `BP-BLUEPRINT-0404-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0404-R02-AC-001: Request hostile filenames, executable content, excessive ranges` |
| BP-FILE-CONFIRM-AC-001: Lost/duplicate/concurrent confirmation, wrong object/size/signature | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-FILE-CONFIRM-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-FILE-CONFIRM-AC-001: Lost/duplicate/concurrent confirmation, wrong object/size/signature` |
| BP-BLUEPRINT-0063-R01-AC-001: Confirm valid bytes and assert QUARANTINED | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0063-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0063-R01-AC-001: Confirm valid bytes and assert QUARANTINED` |
| BP-BLUEPRINT-0064-R01-AC-001: Inspect every legacy storage/multipart/confirm path and client | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0064-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0064-R01-AC-001: Inspect every legacy storage/multipart/confirm path and client` |
| BP-BLUEPRINT-0214-R01-AC-001: An application/health/identity document cannot attach after confirm | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0214-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0214-R01-AC-001: An application/health/identity document cannot attach after confirm` |
| BP-BLUEPRINT-0222-R01-AC-001: Attach a bank certificate or ID only after separate conclusive scan | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0222-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0222-R01-AC-001: Attach a bank certificate or ID only after separate conclusive scan` |
| BP-BLUEPRINT-0325-R02-AC-001: A selected local file survives only within approved custody | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0325-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0325-R02-AC-001: A selected local file survives only within approved custody` |
| BP-BLUEPRINT-0327-R03-AC-001: A client cannot choose/persist bucket paths or signed capabilities | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0327-R03-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0327-R03-AC-001: A client cannot choose/persist bucket paths or signed capabilities` |
| BP-BLUEPRINT-0400-AC-001: Confirm a correct upload and assert the only resulting state | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0400-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0400-AC-001: Confirm a correct upload and assert the only resulting state` |
| BP-BLUEPRINT-0480-R03-AC-001: Walk every file edge and attempt RESERVED-to-USABLE | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-CONFIRM-001` | `BP-BLUEPRINT-0480-R03-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0480-R03-AC-001: Walk every file edge and attempt RESERVED-to-USABLE` |
| BP-FILE-READ-AC-001: Current relationship/purpose/scope, issue/renewal, expiry/provider | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-FILE-READ-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-FILE-READ-AC-001: Current relationship/purpose/scope, issue/renewal, expiry/provider` |
| BP-BLUEPRINT-0063-R05-AC-001: Confirm valid bytes and assert QUARANTINED | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0063-R05-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0063-R05-AC-001: Confirm valid bytes and assert QUARANTINED` |
| BP-BLUEPRINT-0188-R02-AC-001: Fail a recipient channel after valid issue and revoke another | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0188-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0188-R02-AC-001: Fail a recipient channel after valid issue and revoke another` |
| BP-BLUEPRINT-0214-R04-AC-001: An application/health/identity document cannot attach after confirm | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0214-R04-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0214-R04-AC-001: An application/health/identity document cannot attach after confirm` |
| BP-BLUEPRINT-0243-R03-AC-001: At effective exit revoke specified access at next boundary | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0243-R03-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0243-R03-AC-001: At effective exit revoke specified access at next boundary` |
| BP-BLUEPRINT-0403-AC-001: Revoke after a read capability is issued or a proxy range starts | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0403-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0403-AC-001: Revoke after a read capability is issued or a proxy range starts` |
| BP-BLUEPRINT-0404-R01-AC-001: Request hostile filenames, executable content, excessive ranges | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0404-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0404-R01-AC-001: Request hostile filenames, executable content, excessive ranges` |
| BP-BLUEPRINT-0481-AC-001: Read a withdrawn file through proxy ranges and an issued direct | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-READ-001` | `BP-BLUEPRINT-0481-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0481-AC-001: Read a withdrawn file through proxy ranges and an issued direct` |
| BP-FILE-RESERVE-AC-001: Wrong scope/purpose/type/size, quota, replay/concurrency and expiry | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-RESERVE-001` | `BP-FILE-RESERVE-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-FILE-RESERVE-AC-001: Wrong scope/purpose/type/size, quota, replay/concurrency and expiry` |
| BP-BLUEPRINT-0062-R01-AC-001: Submit a public URL or caller bucket/path as attachment identity | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-RESERVE-001` | `BP-BLUEPRINT-0062-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0062-R01-AC-001: Submit a public URL or caller bucket/path as attachment identity` |
| BP-BLUEPRINT-0325-R01-AC-001: A selected local file survives only within approved custody | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-RESERVE-001` | `BP-BLUEPRINT-0325-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0325-R01-AC-001: A selected local file survives only within approved custody` |
| BP-BLUEPRINT-0327-R01-AC-001: A client cannot choose/persist bucket paths or signed capabilities | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-RESERVE-001` | `BP-BLUEPRINT-0327-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0327-R01-AC-001: A client cannot choose/persist bucket paths or signed capabilities` |
| BP-BLUEPRINT-0397-AC-001: Reserve an oversized, over-quota or wrong-purpose file using | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-RESERVE-001` | `BP-BLUEPRINT-0397-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0397-AC-001: Reserve an oversized, over-quota or wrong-purpose file using` |
| BP-BLUEPRINT-0480-R01-AC-001: Walk every file edge and attempt RESERVED-to-USABLE | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-RESERVE-001` | `BP-BLUEPRINT-0480-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0480-R01-AC-001: Walk every file edge and attempt RESERVED-to-USABLE` |
| BP-FILE-SCAN-AC-001: Malicious, unsupported, scanner timeout/outage/error, stale policy | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-FILE-SCAN-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-FILE-SCAN-AC-001: Malicious, unsupported, scanner timeout/outage/error, stale policy` |
| BP-BLUEPRINT-0063-R02-AC-001: Confirm valid bytes and assert QUARANTINED | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0063-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0063-R02-AC-001: Confirm valid bytes and assert QUARANTINED` |
| BP-BLUEPRINT-0064-R03-AC-001: Inspect every legacy storage/multipart/confirm path and client | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0064-R03-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0064-R03-AC-001: Inspect every legacy storage/multipart/confirm path and client` |
| BP-BLUEPRINT-0214-R02-AC-001: An application/health/identity document cannot attach after confirm | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0214-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0214-R02-AC-001: An application/health/identity document cannot attach after confirm` |
| BP-BLUEPRINT-0222-R02-AC-001: Attach a bank certificate or ID only after separate conclusive scan | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0222-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0222-R02-AC-001: Attach a bank certificate or ID only after separate conclusive scan` |
| BP-BLUEPRINT-0325-R03-AC-001: A selected local file survives only within approved custody | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0325-R03-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0325-R03-AC-001: A selected local file survives only within approved custody` |
| BP-BLUEPRINT-0327-R04-AC-001: A client cannot choose/persist bucket paths or signed capabilities | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0327-R04-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0327-R04-AC-001: A client cannot choose/persist bucket paths or signed capabilities` |
| BP-BLUEPRINT-0401-R01-AC-001: Timeout the scanner and request attachment, then expire the upload | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0401-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0401-R01-AC-001: Timeout the scanner and request attachment, then expire the upload` |
| BP-BLUEPRINT-0480-R04-AC-001: Walk every file edge and attempt RESERVED-to-USABLE | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-FILE-SCAN-001` | `BP-BLUEPRINT-0480-R04-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0480-R04-AC-001: Walk every file edge and attempt RESERVED-to-USABLE` |
| BP-MESSAGE-EDIT-AC-001: Editing a message retains prior lawful evidence and accepted | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-MESSAGE-EDIT-001` | `BP-MESSAGE-EDIT-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-MESSAGE-EDIT-AC-001: Editing a message retains prior lawful evidence and accepted` |
| BP-MESSAGE-RETRACT-AC-001: A retraction updates the permitted views idempotently while held | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-MESSAGE-RETRACT-001` | `BP-MESSAGE-RETRACT-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-MESSAGE-RETRACT-AC-001: A retraction updates the permitted views idempotently while held` |
| BP-RELEASE-AC-003: Manifest validation rejects missing/duplicate requirements, unknown | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-RELEASE-AC-003` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-RELEASE-AC-003: Manifest validation rejects missing/duplicate requirements, unknown` |
| BP-RELEASE-AC-008: Every allowed activation transition and every forbidden edge | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-RELEASE-AC-008` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-RELEASE-AC-008: Every allowed activation transition and every forbidden edge` |
| BP-BLUEPRINT-0071-R01-AC-001: For each named specialist prototype enumerate route/sync/job/export | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0071-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0071-R01-AC-001: For each named specialist prototype enumerate route/sync/job/export` |
| BP-BLUEPRINT-0089-R01-AC-001: Remove entitlement after reservation and before effect | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0089-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0089-R01-AC-001: Remove entitlement after reservation and before effect` |
| BP-BLUEPRINT-0137-R02-AC-001: Invoke published but tenant-disabled or metadata-missing operation | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0137-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0137-R02-AC-001: Invoke published but tenant-disabled or metadata-missing operation` |
| BP-BLUEPRINT-0170-R01-AC-001: Enable a plan string or route for an unapproved department | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0170-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0170-R01-AC-001: Enable a plan string or route for an unapproved department` |
| BP-BLUEPRINT-0336-R01-AC-001: Missing/expired/invalidly signed profile and rollback attempts | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0336-R01-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0336-R01-AC-001: Missing/expired/invalidly signed profile and rollback attempts` |
| BP-BLUEPRINT-0385-R02-AC-001: Revoke an entitlement or provider gate after queueing | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0385-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0385-R02-AC-001: Revoke an entitlement or provider gate after queueing` |
| BP-BLUEPRINT-0443-R02-AC-001: Supply only a sandbox PASS or installed SDK secret placeholder | PRODUCT-D5-BPA-DURABLE-PROCESS | `BP-RELEASE-ACTIVATION-001` | `BP-BLUEPRINT-0443-R02-AC-001` | `JEST-CASE backend/src/common/graph-durable-process-acceptance.spec.ts::durable process acceptance BP-BLUEPRINT-0443-R02-AC-001: Supply only a sandbox PASS or installed SDK secret placeholder` |

---

## Agent implementation request

Copy when asking Cursor or Claude Code to implement this feature (`@` this file):

```text
Implement Feature 15 from @features/feature-15-durable-process.md on branch `feature/15-durable-process`.

Graph tasks in order: PRODUCT-D2-BPA-DURABLE-PROCESS (non-activating helpers: audit-fact schema and chain verifier, job-lease/CAS model, file lifecycle state machine and edge table, activation state machine and receipt schema), D3 (server primitives in backend/src/common and backend/src/events), D4 (joined journeys through controllers and the portal), D5 (acceptance, fault injection and mutation proofs). Author or re-point each anchor of @features/anchors/BPA-DURABLE-PROCESS.json in its declared file; new files are listed in the Test Coverage Map.
Layer order: migrations (RLS with WITH CHECK, indexes, restore path, append-only grants, closed control-plane class) -> Prisma -> DTOs with class-validator and Swagger -> services with tenant + school + resource predicates -> controllers (idempotency, throttler, cron/service guards) -> swagger export -> TS and Dart projections -> portal (MUI) -> tests.
Audit atomicity touches backend/src/audit: raise the write-path reconciliation first. Never persist a capability anywhere; assign file paths only on the server; no file state shortcut; awaited committed writes only (Vercel freezes after the response). Respect god-file caps. Run the canonical backend verification and prove each guard by mutation. Do not implement behavior not in this spec.
```

**Reference updates for this feature:** `docs/architecture/specs/API_DESIGN_SPEC.md` (storage capability pattern), `docs/architecture/ADR/ADR-003-DURABLE-REALTIME-ON-VERCEL.md` (events), `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md` (consumed, not edited), `docs/architecture/ROUTE_CLASSIFICATION.md`, `backend/openapi.json`.

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-DURABLE-PROCESS.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-DURABLE-PROCESS`: `backend/src/events/durable-process.controller.ts`, `backend/src/events/durable-process.helper.ts`, `backend/src/events/dto/durable-process.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] the write-path reconciliation for `backend/src/audit`, the file/storage and messaging modules, migrations and the native-client clause (Blueprint Reconciliation C1 and C9) is recorded before D3 starts, or the affected anchors stay labelled as placement in declared files
- [ ] a storage-surface scan test proves no capability or provider path persists after process death
- [ ] a file-state edge-table test covers every allowed edge and every forbidden shortcut
- [ ] an activation-edge test covers every allowed and forbidden transition under concurrent writers and crash boundaries
- [ ] a negative test proves no client-callable route (including the legacy `POST /audit-logs`) can create an `audit_facts` row or extend the chain
- [ ] the legacy file routes (`/files/upload-url`, `/files/confirm`, `GET|DELETE /files/:id`) and the `file-purge` cron are proven denied before any domain read in a FIRST_SCHOOL_PORTAL_V1 build, and no second file API exists beside the reservation contract
- [ ] every limiter proven under burst with a counter shared across two instances; limiter-store failure denies the effect

---

## Out of Scope

- Communication channels, moderation and emergency broadcast: [Feature 9 — Communication Moderation](feature-09-communication-moderation.md).
- Provider custody, webhooks and data exchange: [Feature 73 — Provider Custody](feature-73-provider-custody.md), [Feature 74 — Provider Data Exchange](feature-74-provider-data-exchange.md), [Feature 76 — Provider Webhook Delivery](feature-76-provider-webhook-delivery.md).
- File issuance API contract and cohort export: [Feature 54 — API File Issuance](feature-54-api-file-issuance.md), [Feature 52 — API Cohort Export](feature-52-api-cohort-export.md).
- Offline queues and native recovery: [Feature 27 — Offline Boundaries](feature-27-offline-boundaries.md), [Feature 28 — Offline Recovery](feature-28-offline-recovery.md), [Feature 25 — Native Offline Journeys](feature-25-native-offline-journeys.md).
- Session credential custody: [Feature 34 — Session Custody](feature-34-session-custody.md), [Feature 26 — Native Session Custody](feature-26-native-session-custody.md).
- Security operations and incident handling: [Feature 33 — Security Operations](feature-33-security-operations.md), [Feature 81 — Security Operations Incidents](feature-81-security-operations-incidents.md).
- The audit-export file lifecycle itself (`BP-AUDIT-EXPORT-001`, disabled) and report-card or other exports (OWNER-EXPORT-001); the integrity-verification, stable-cohort, redaction, scope and chain/checkpoint clauses of `BP-AUDIT-EXPORT-AC-001` stay in scope here.
- Accepting ADR-007, key custody and signing identities (owner decisions LB-10).
- Scanner product selection, allowed formats and sizes (owner decisions D3-FILE-FORMATS).

---

## Release Status

| Row | Status in FIRST_SCHOOL_PORTAL_V1 | Notes |
|-----|----------------------------------|-------|
| `BP-AUDIT-WRITE-001` | **List A row 44, proposed ENABLED (draft, unapproved)** | Required audit fact with each protected mutation; depends on `BP-AUDIT-ATOMICITY-001`. |
| `BP-AUDIT-INTEGRITY-001`, `BP-FILE-CAPABILITY-CUSTODY-001` (only if list B enables files or exports), `BP-RELEASE-ACTIVATION-001` | Control prerequisites named in the profile's referenced-controls list; never enabled | Evidence is CI and test gates; activation needs ADR-007 acceptance and owner receipts. |
| `BP-DURABLE-JOB-EFFECT-001`, `BP-BLUEPRINT-0074-001` | Full-scope proposal controls (`FULL_SCOPE_PROPOSAL_UNAPPROVED`); not in list A, B or C and not named in the profile's referenced-controls list; nothing is enabled | Evidence is CI and test gates over every enabled row. |
| `BP-FILE-RESERVE/CONFIRM/SCAN/ATTACH/READ/CLEANUP-001` | **Disabled and absent (list B)** | OWNER-FILE-001: no uploads, downloads, attachments or exports in release 1. |
| `BP-ANNOUNCEMENT-001` | **Disabled and absent (list B)** | LB-07-COMMS. |
| `BP-MESSAGE-EDIT-001`, `BP-MESSAGE-RETRACT-001` | Disabled and absent (full-scope proposal rows) | Messaging stays off (LB-07-COMMS). |
| Waiting on owner decisions | LB-10-D10-1..8 and LB-10-ACCEPT (ADR-007), D3-FILE-FORMATS, D3-FILE-BACKFILL, LB-08 retention | |
| Post-launch | File lifecycle, announcements, messaging, audit export | Separate profile increments with their own acceptance evidence. |

**Activation blockers from the register (generated).** 15 of the 15 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer for this feature: **only for the scope the release profile enables**; every other row ends at `VERIFIED` or `FIXED-NOT-LIVE` with a named owner action, and nothing below manufactures approval, deployment or production evidence.

### 1. Specification integrity

**Evidence that this spec is the correct, current, complete-enough expression of the intended outcome** (read on 2026-10-09 from the working copy):

- PRODUCT_SPEC rows for the fifteen requirements and 78 acceptance criteria, FIRST_SCHOOL_PORTAL_V1 list A row 44 (audit write), list B file and announcement rows, and the control-prerequisite list were read.
- BLUEPRINT.md 2.9, 2.10, 14.6 to 14.9, 15.7 to 15.8, 12.1, 14.2 and chapter 10 spans (44 reconciled candidates, including BP-CAND-0062 to 0068, 0074, 0140, 0159, 0282 to 0285, 0325 to 0328, 0397 to 0404, 0431, 0480 to 0481, 0336, 0385, 0443) were read; API_DESIGN_SPEC section 3 and ADR-003, ADR-005, ADR-007 were read.
- Owner decisions LB-06-F15, OWNER-FILE-001, LB-07-COMMS, D3-FILE-FORMATS, D3-FILE-BACKFILL, LB-10 series, LB-08 and OWNER-OPS-001-TARGETS were read.
- Observed implementation: `AuditService` (fire-and-forget `log`, swallowing `logAwait`), `common/storage-object.ts`, events module and cron controller, release admission guard, idempotency interceptor, and CLAUDE.md recurring invariants (supabase-js resolves with `{ error }`, never throws) were inspected.
- Trace completeness: 15 PRODUCT_SPEC requirements, 78 acceptance criteria and 44 reviewed Blueprint candidates are all reachable from a story, a functional requirement, a Gherkin scenario and five anchor rows (the checker `features/check_specs.py` verifies ids, anchors and write-path membership).
- Status honesty: `canonical_blueprint_admission` is false for every requirement decision and `independent_review` is null in `BLUEPRINT_RECONCILIATION.json`, so this spec is `Draft`; it does not approve the requirements it traces.

**Falsifiers** (evidence that would prove this specification wrong, each with the action it triggers)

- If a mandatory-class mutation can succeed with a failed audit insert in a test, the audit atomicity requirement is not implemented.
- If a restore drill shows the audit chain cannot be verified after restore, the integrity design (hash chain plus checkpoints) is wrong and returns to specification.
- If real upload interruption tests show acknowledged-offset recovery is not achievable with the chosen provider, no resumable claim may be made and the spec keeps single-shot transfer only.
- If measured audit write overhead exceeds the budget on the selected device path, the same-transaction single-insert design must be revisited (for example batching), without weakening atomicity.
- If the reconciled write paths for `backend/src/audit` are refused, the audit anchors cannot be implemented as written and the task catalogue must be corrected.
- Any contradiction row marked OPEN in Blueprint Reconciliation that is resolved against this text returns the work to the earliest affected phase (specification) before any anchor is made green.

### 2. Implementation conformance

Requirement to recovery chain (decision ids from `BLUEPRINT_REQUIREMENT_DECISIONS.json`; signals and recovery controls from the source scenarios in `PRODUCT_DEVELOPMENT_PLAN.md`):

| Requirement | ACs | Decision | Implementation boundary (D3/D4) | Independent evidence (D5 anchor file) | Production signal | Recovery control |
|-------------|-----|----------|----------------------------------|----------------------------------------|-------------------|------------------|
| `BP-ANNOUNCEMENT-001` | 3 | `DECISION::BP-ANNOUNCEMENT-001` | `backend/src/events/events.service.ts` | `backend/src/common/graph-durable-process-acceptance.spec.ts` | contradictory delivery/ack states; Observe recipient-expansion refusals | Reconcile channel outcome and preserve abuse evidence; Retain the authored draft and request an authorized audience refresh |
| `BP-AUDIT-INTEGRITY-001` | 3 | `DECISION::BP-AUDIT-INTEGRITY-001` | `backend/src/common/organization-scope.helper.ts` | `backend/src/common/graph-durable-process-acceptance.spec.ts` | audit/outcome mismatch; missing/redaction-failing audit | Stop new effects and repair append-only chain; Restrict access and repair append-only record |
| `BP-AUDIT-WRITE-001` | 6 | `DECISION::BP-AUDIT-WRITE-001` | `backend/src/common/provisioning-saga.helper.ts` | `backend/src/common/graph-durable-process-acceptance.spec.ts` | audit/outcome mismatch; missing/redaction-failing audit | Stop new effects and repair append-only chain; Restrict access and repair append-only record |
| `BP-BLUEPRINT-0074-001` | 1 | `DECISION::BP-BLUEPRINT-0074-001` | `backend/src/common/applied-schema-contract.spec.ts` | `backend/src/common/graph-durable-process-acceptance.spec.ts` | surviving mutation | Reopen exact control and its dependent trace |
| `BP-DURABLE-JOB-EFFECT-001` | 1 | `DECISION::BP-DURABLE-JOB-EFFECT-001` | `backend/src/events/events-cron.controller.ts` | `backend/src/common/graph-durable-process-acceptance.spec.ts` | expired lease and oldest indeterminate job | Bounded claim recovery without replaying unknown provider effect |
| `BP-FILE-ATTACH-001` | 13 | `DECISION::BP-FILE-ATTACH-001` | `backend/src/common/storage-object.ts` | `backend/src/common/graph-durable-process-acceptance.spec.ts` | invalid object/path reference; illegal lifecycle edge or stranded quarantine | Quarantine and reconcile original reservation; Suspend attachment and reconcile scan/cleanup |
| `BP-FILE-CAPABILITY-CUSTODY-001` | 4 | `DECISION::BP-FILE-CAPABILITY-CUSTODY-001` | `backend/src/common/storage-object.ts` | `backend/src/common/graph-durable-process-acceptance.spec.ts` | legacy path/custody finding; Observe leaked capability persistence and premature read/attach | Keep file activation disabled and plan migration/reacquisition; Quarantine the object and revoke future access while preserving audit evidence |
| `BP-FILE-CLEANUP-001` | 4 | `DECISION::BP-FILE-CLEANUP-001` | `backend/src/common/storage-object.ts` | `backend/src/common/graph-durable-process-acceptance.spec.ts` | illegal lifecycle edge or stranded quarantine; quarantine_age, scan_failure, object_digest_mismatch and attachment_denied counters | Suspend attachment and reconcile scan/cleanup; Keep unknown bytes quarantined; revoke new capabilities, reconcile exact object identity, safely expire/purge under retention and reissue a corrected document with lineage |
| `BP-FILE-CONFIRM-001` | 9 | `DECISION::BP-FILE-CONFIRM-001` | `backend/src/common/storage-object.ts` | `backend/src/common/graph-durable-process-acceptance.spec.ts` | illegal lifecycle edge or stranded quarantine; legacy path/custody finding | Suspend attachment and reconcile scan/cleanup; Keep file activation disabled and plan migration/reacquisition |
| `BP-FILE-READ-001` | 8 | `DECISION::BP-FILE-READ-001` | `backend/src/common/storage-object.ts` | `backend/src/common/graph-durable-process-acceptance.spec.ts` | illegal lifecycle edge or stranded quarantine; per-recipient failure/unauthorized read | Suspend attachment and reconcile scan/cleanup; Reconcile delivery and renew access only under live authority |
| `BP-FILE-RESERVE-001` | 6 | `DECISION::BP-FILE-RESERVE-001` | `backend/src/common/storage-object.ts` | `backend/src/common/graph-durable-process-acceptance.spec.ts` | invalid object/path reference; Show reselect/transfer/quarantine status | Quarantine and reconcile original reservation; Recover the same reservation or require explicit reselection without fabricating upload completion |
| `BP-FILE-SCAN-001` | 9 | `DECISION::BP-FILE-SCAN-001` | `backend/src/common/storage-object.ts` | `backend/src/common/graph-durable-process-acceptance.spec.ts` | illegal lifecycle edge or stranded quarantine; legacy path/custody finding | Suspend attachment and reconcile scan/cleanup; Keep file activation disabled and plan migration/reacquisition |
| `BP-MESSAGE-EDIT-001` | 1 | `DECISION::BP-MESSAGE-EDIT-001` | `backend/src/events/event-feed-authorization.helper.ts` | `backend/src/common/graph-durable-process-acceptance.spec.ts` | contradictory delivery/ack states; Track sanitizer rejection and unexplained version changes | Reconcile channel outcome and preserve abuse evidence; Quarantine unsafe content and restore an authorized prior projection |
| `BP-MESSAGE-RETRACT-001` | 1 | `DECISION::BP-MESSAGE-RETRACT-001` | `backend/src/events/event-feed-authorization.helper.ts` | `backend/src/common/graph-durable-process-acceptance.spec.ts` | contradictory delivery/ack states; Track sanitizer rejection and unexplained version changes | Reconcile channel outcome and preserve abuse evidence; Quarantine unsafe content and restore an authorized prior projection |
| `BP-RELEASE-ACTIVATION-001` | 9 | `DECISION::BP-RELEASE-ACTIVATION-001` | `backend/src/common/guards/release-admission.guard.ts` | `backend/src/common/graph-durable-process-acceptance.spec.ts` | unadmitted specialist discovery; entitlement recheck failures | Contain exact surface while retaining reconciliation backlog; Preserve prior-effect reconciliation |

**Detect, contain, reverse if wrong**

- **Detect**: `audit_write_failed_total{class}`, `audit_integrity_failures_total`, `job_oldest_age_seconds`, `file_quarantine_age_seconds`, `activation_refused_total`, restore verification.
- **Contain**: per-operation profile gate (disabled operations absent); file ingestion and activation kill switches; emergency disable narrower than promotion; lease expiry bounds stuck jobs.
- **Reverse**: roll back the artifact; audit chain continues from the last verified checkpoint; files remain readable only under current authority; activation falls back to the last committed state.
- Mutation proof per guard (revert, watch the anchor fail, restore, watch it pass) is recorded in the round entry of `scripts/masterpiece/state.json` with its `spec_clauses`; a superset check never clears an adverse module on its own.
- Convergence follows the workflow: the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H: ledger integrity, a current Tier A receipt bound to H, and zero open critical-category hypotheses. Repeat counts and zero-finding sweeps are not stopping conditions; learning may change this contract only before the frozen zero anchor.

### 3. Completion path

| State | What makes it true for this feature |
|-------|--------------------------------------|
| IMPLEMENTED | D2 helpers, D3 primitives, D4 journeys merged with declared (and reconciled) files; migrations applied to staging; audit parity verified before read cutover. |
| VERIFIED | All 390 anchors green on the exact tree through the canonical backend battery; fault-injection matrix passes; mutation proofs recorded for every state-machine edge. |
| CODE-CONVERGED | Frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H with no finding in audit, jobs, files, events or activation code. |
| RELEASE-READY | For the first profile: audit atomicity evidence for every list A mutation class, restore drill with audit-chain verification, exact artifact and migrations; file, announcement and activation rows remain not ready until their owner decisions land. |
| PRODUCTION-COMPLETE | Deployed for the first school; audit write and integrity signals healthy through the 28-day observation window; job-age and duplicate-effect signals owned. File, messaging and activation rows are not claimed. |

**Owned follow-ups (nothing is `FIXED-NOT-LIVE` without a named owner action)**

- Engineering lead: reconcile the declared write paths to include `backend/src/audit` (and storage modules) before D3.
- Owner: ADR-007 acceptance, signing identities, key custody, revocation SLO and live activation receipts (LB-10-D10-1..8, LB-10-ACCEPT).
- Owner: file formats, sizes, scanner policy and legacy backfill (D3-FILE-FORMATS, D3-FILE-BACKFILL) before any file operation is enabled.
- Owner/counsel: retention, legal-hold and deletion terms (LB-08, LB-06-F12).
- Owner: Supabase cutover and backup/restore evidence (LB-31, LB-32, OPS-BACKUP-001/002).

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
