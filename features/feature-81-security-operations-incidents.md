# Feature: Security Operations, Recovery and Incident Management

**Feature ID:** 81
**BrightPath feature:** BPB-SECURITY-OPERATIONS-INCIDENTS
**Branch pattern:** `feature/81-security-operations-incidents`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Prove that BrightPath can recover, scan, release-gate and manage a suspected privacy/security incident honestly: operation-specific retries and a rehearsed restore with measured RTO/RPO, untrusted device-risk signals, scans that cannot go green on nothing, releases blocked by unowned critical exceptions, and an evidence-first incident lifecycle whose deadlines come from the active jurisdiction, never from a universal number.
**Graph tasks:** PRODUCT-D1-BPB-SECURITY-OPERATIONS-INCIDENTS (spec) · PRODUCT-D2..D5-BPB-SECURITY-OPERATIONS-INCIDENTS (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): None among the feature files (this is a control lane). The incident lifecycle consumes the audit facts and tenant-containment operations of the release-authority lanes; the 0437 device rules consume feature 82 (principal and threat model) and feature 83 (telemetry inventory).
**Related:** PRODUCT_SPEC `BP-BLUEPRINT-0436-001`, `0437-001`, `0438-001`, `0440-001`, `BP-INCIDENT-MANAGE-001`, `BP-PRIVACY-INCIDENT-001`; BLUEPRINT.md sections 15.9, 15.10, 17.12; SECURITY_SPEC sections 2.3 and 3; INV-SEC-009, INV-SEC-017, INV-SEC-019, INV-CONC-014; owner decisions OWNER-OPS-001-ONCALL, OPS-BACKUP-001, OPS-BACKUP-002, LB-08-RIGHTS-INCIDENT, LB-26, LB-06-K11 (N/A groups); release profile FIRST_SCHOOL_PORTAL_V1 sections 3 and 4

---

## User Stories

### US-81.1: Rehearsed recovery with measured RTO and RPO
**As a** platform operator preparing a controlled release  
**I want to** retry only operations that are safe to repeat and rehearse outage, restore and mixed-version recovery against the exact artifact  
**So that** a restore never re-issues a provider effect that already succeeded and the RTO/RPO I claim is measured, not assumed

**Priority:** P1  
**Independent test:** Time out an effect after the provider reports success, restore the prior database snapshot in staging, run reconciliation; the original effect is matched, not re-sent, and the rehearsal receipt records measured RTO and RPO  
**Acceptance scenarios:** see ### US-81.1 under Acceptance Criteria

### US-81.2: Device-risk signals are untrusted inputs
**As a** authenticated staff member (portal today, native later)  
**I want to** my access to follow server-side authorization even if my device claims to be rooted, jailbroken or in debug mode  
**So that** a forged or false-positive device flag neither elevates me nor locks me out of accessible identity recovery or leaks into telemetry

**Priority:** P2  
**Independent test:** Send rooted, not-rooted and debug flags on an otherwise authorized request; authorization, outcome and recovery are identical and no flag reaches a log, analytics or crash payload  
**Acceptance scenarios:** see ### US-81.2 under Acceptance Criteria

### US-81.3: Security verification cannot go green on nothing
**As a** release owner  
**I want to** every security scan or test to bind a real, non-empty target and its true exit status  
**So that** an empty report, a missing target or a suppressed exit is a failure, never a pass

**Priority:** P1  
**Independent test:** Point the scanner policy at an empty or missing target and at a suppressed non-zero exit; the verdict stays FAILED even when a report file exists  
**Acceptance scenarios:** see ### US-81.3 under Acceptance Criteria

### US-81.4: Release blocked by unowned critical threat exceptions
**As a** release owner  
**I want to** an exact artifact to be blocked while any critical threat decision, mutation proof, signal or recovery owner is missing  
**So that** passing ordinary tests cannot certify a release the security record does not support

**Priority:** P1  
**Independent test:** Leave one critical exception without an owner or recovery proof; the exact-artifact release verdict is BLOCKED while all ordinary tests pass  
**Acceptance scenarios:** see ### US-81.4 under Acceptance Criteria

### US-81.5: Manage one suspected incident through evidence, scope and an authority-owned notification decision
**As a** incident handler (the owner as solo operator in V1)  
**I want to** to advance a suspected incident through distinct report, triage, containment, evidence, assessment, notification-decision, recovery and correction states  
**So that** verified facts are preserved, uncertain harm and missing jurisdiction policy are routed to the competent authority, and nothing closes while a clock, scope, evidence, recipient, provider, recovery or exercise item is unresolved

**Priority:** P1  
**Independent test:** Walk a seeded incident with uncertain scope and no jurisdiction policy through the states; every skipped or unverified transition refuses and the unresolved incident stays open  
**Acceptance scenarios:** see ### US-81.5 under Acceptance Criteria

### US-81.6: Incident visibility and least-privilege access
**As a** school administrator or platform operator  
**I want to** suspected versus confirmed state, unknown scope and approaching or missed deadlines to stay visible, with incident access limited to the incident need  
**So that** incident handling never becomes routine platform access to school content

**Priority:** P2  
**Independent test:** Open an incident view as an unrelated operator and as the assigned handler; the former is denied, the latter sees clocks and scope states without school content  
**Acceptance scenarios:** see ### US-81.6 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (`BP-BLUEPRINT-0436-001`; control prerequisite; full-scope proposal, outside the pilot subset): Retry, timeout, circuit and disable behaviour MUST be declared per operation. A generic retry MUST NOT repeat a non-idempotent or possibly completed external effect; a timed-out effect after possible provider success MUST become `INDETERMINATE` and be reconciled against the original idempotency identity (INV-CONC-014).
- **FR-002** (`BP-BLUEPRINT-0436-001`; control prerequisite; full-scope proposal, outside the pilot subset): Backup restore, migration, mixed-version, feature-disable, provider-outage, regional/dependency-failure and manual-operation recovery MUST each have a named measured RTO and RPO, a signal, a runbook and rehearsed evidence recorded against the exact artifact. Planning targets from OWNER-OPS-001-ONCALL (RTO 4 hours, RPO 24 hours) are claimed only while the OPS-BACKUP-002 conditions hold (heartbeat green, real-artifact restore receipt not older than 35 days).
- **FR-003** (`BP-BLUEPRINT-0436-001`; control prerequisite; full-scope proposal, outside the pilot subset): A restore of any tenant data (the existing `POST /backup/restore` ceremony) MUST stay tenant-scoped, allowlisted, FK-guarded, cascade-guarded and locked, MUST refuse an incomplete or cross-tenant export before any destructive work, and MUST report which committed effects it did not and could not undo.
- **FR-004** (`BP-BLUEPRINT-0437-001`; control prerequisite; full-scope proposal, outside the pilot subset): A client-asserted root, jailbreak, emulator, debug or "not rooted" flag MUST be treated as an untrusted risk input: it MUST NOT create privilege, MUST NOT by itself deny an authorized ordinary journey, and MUST NOT strip accessible identity recovery (SECURITY_SPEC section 2.3, SEC-DEVICE-AC-001, INV-SEC-004).
- **FR-005** (`BP-BLUEPRINT-0437-001`; control prerequisite; full-scope proposal, outside the pilot subset): Any policy-specific risk response to a device signal MUST record its own authority (policy id and version), its false-positive path and its accessible or offline-safe recovery before it can change an outcome.
- **FR-006** (`BP-BLUEPRINT-0437-001`; control prerequisite; full-scope proposal, outside the pilot subset): Without an independently approved exact field inventory (feature 83, `BP-OPS-TELEMETRY-001`), no root, debug or device-status field MAY be emitted to analytics, crash or log payloads or retained; the user operation MUST still report its truthful outcome.
- **FR-007** (`BP-BLUEPRINT-0438-001`; control prerequisite; full-scope proposal, outside the pilot subset): A security test or scan MUST bind a real target and a non-empty, parsed result; a missing or empty target, an unreadable result or a suppressed or ignored exit status MUST yield `FAILED`, even if a report file exists. Active DAST MAY target only an explicit allowlisted non-production origin (INV-SEC-019; scanner reachability INV-SEC-017).
- **FR-008** (`BP-BLUEPRINT-0440-001`; control prerequisite; full-scope proposal, outside the pilot subset): Release of an exact artifact and production profile MUST be blocked while any critical threat or privacy decision is unresolved, any control lacks mutation proof, any required signal or recovery path is unavailable, or any exception has no named owner and recovery proof. Security completion MUST bind the artifact digest and profile, not a checklist label.
- **FR-009** (`BP-INCIDENT-MANAGE-001`; atomic requirement; pilot-template row): A suspected incident MUST move only through distinct states: report, triage, containment, evidence, assessment, notification decision, recovery and correction. No transition MAY be skipped, and "notified" MUST NOT be reachable from "reported" on an unverified account.
- **FR-010** (`BP-INCIDENT-MANAGE-001`; atomic requirement; pilot-template row): Clock origin, scope (data classes, subjects, tenants, jurisdictions), evidence integrity, notification threshold and deadline, recipients and content, provider dependency, recovery and exercise status MUST each be tracked independently; any one unresolved or changed item MUST keep the incident open and visible.
- **FR-011** (`BP-INCIDENT-MANAGE-001`; atomic requirement; pilot-template row): Deadlines, thresholds, recipients and content MUST come from the active jurisdiction and data-class profile selected by the competent authority. With uncertain harm or a missing jurisdiction policy the system MUST retain verified facts, route the notification decision to that authority and MUST NOT invent a universal deadline (no 72-hour or 30-day default).
- **FR-012** (`BP-PRIVACY-INCIDENT-001`; control prerequisite; pilot-template row): The lifecycle detect/intake, triage, contain, evidence-preserve, scope/impact assess, authority/deadline decide, notify where required, remediate, restore, observe and close/learn MUST be representable. Suspected and confirmed states, unknown scope and missed or approaching deadlines MUST remain visible; no generic severity MAY decide notification.
- **FR-013** (`BP-PRIVACY-INCIDENT-001`; control prerequisite; pilot-template row): Incident access MUST be least-privilege and time-bounded, MUST be audited, and MUST NOT widen routine platform access to school content. In release 1 the lifecycle runs as a manual, rehearsed runbook with counsel-owned fields left blank until counsel supplies them (LB-08-RIGHTS-INCIDENT); the product operation stays disabled.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0436-001`, `BP-BLUEPRINT-0437-001`, `BP-BLUEPRINT-0438-001`, `BP-BLUEPRINT-0440-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-INCIDENT-MANAGE-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 006..013 | 005 |
| `BP-PRIVACY-INCIDENT-001` | CONTROL_PREREQUISITE / PILOT_TEMPLATE_UNAPPROVED | 007, 010..013 | 001..006, 008..009 |

---

## Assumptions

- FIRST_SCHOOL_PORTAL_V1 is portal-only and staff-only. `BP-INCIDENT-MANAGE-001` is a list B row decided as a manual runbook with no product operation (LB-08-RIGHTS-INCIDENT); this spec defines the product contract so enabling it later does not re-open the model.
- RTO 4 hours and RPO 24 hours are the DECIDED (AMENDED) evidence-gated targets of OWNER-OPS-001-TARGETS, not unconditional values; they are claimed only under the OPS-BACKUP-002 rule. The numbers in this spec never become defaults in code. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- Root/jailbreak handling (0437) is a native-client concern; for a portal-only profile the native receipt groups are N/A candidates (LB-06-K11) but the server-side rule that a client claim carries no authority applies to every surface today.
- The declared write paths for D3/D4/D5 are the existing `backend/src/backup/**` and `backend/src/security-ops/**` modules. The existing `security-ops` module is the school security officer patrol and campus-incident log (a different bounded context from the privacy/security incident lifecycle) and must not be silently reused for it; new lifecycle logic lives in the D2 policy helper and is consumed through the declared files.
- Counsel supplies thresholds, clock origins, deadlines and recipients (LB-08); until then those fields are blank, never pre-filled.
- All incident, restore and release-gate operations are online ceremonies. No offline queue, cache or replay applies (CLAUDE.md rule 6).

## Edge Cases

- Provider reports success but the response is lost: the effect is `INDETERMINATE`, reconciled by the original idempotency key, never re-issued.
- Restore target snapshot predates committed effects: reconciliation lists the effects restored over and the ones needing manual repair; RPO is measured, not asserted.
- Two operators start a tenant restore at once: the second is refused by the restore lock.
- Mixed-version window (old backend, new schema or the reverse): a rehearsed expand/contract path exists; an un-rehearsed migration is blocked from release.
- Client sends `rooted=false` while server evidence disagrees: the server value (or absence) wins; the claim is ignored.
- A false-positive rooted flag from an accessible device: no denial; identity recovery remains reachable.
- Scanner exits 0 after a crash with a zero-byte report, or the target URL is empty: FAILED. A report from a non-allowlisted origin: FAILED and flagged.
- A threat exception owner leaves the organisation: the exception becomes unowned and blocks release again.
- Incident scope widens after notification: the incident reopens at assessment; prior notification facts are retained, not edited.
- Incident reported with no jurisdiction policy and unknown harm: stays at assessment with an explicit "authority decision pending" state and no deadline shown.
- An incident handler tries to read school content during containment: denied unless the incident grants that exact scoped purpose.
- Two tenants in one incident: each tenant's facts, recipients and clock are separate records.

## Success Criteria

- **SC-001**: Every one of the 10 ac_map entries has a D1 requirement-trace case and a distinct case in each of D2, D3, D4 and D5 named in the Test Coverage Map.
- **SC-002**: A staging restore rehearsal on the production-matching image records measured RTO and RPO and the verdict compared with the planning targets; a missing receipt or a receipt older than 35 days makes the RPO claim unavailable.
- **SC-003**: The seeded timeout-after-provider-success scenario produces exactly one provider effect and one reconciled record after restore, with zero re-issued effects.
- **SC-004**: Forged rooted, not-rooted and debug flags produce byte-identical authorization decisions and zero device-status fields in logs, analytics and crash payloads over the seeded canary set.
- **SC-005**: A scanner run against an empty or missing target or with a suppressed exit yields FAILED in 100 percent of the mutation cases; a mutation proof shows reverting the guard turns the test red.
- **SC-006**: A release verdict for the exact artifact is BLOCKED in 100 percent of cases where a critical exception lacks an owner or recovery proof.
- **SC-007**: The incident lifecycle refuses every skipped transition in a transition-matrix test and never closes an incident with any unresolved tracked item.
- **SC-008**: The breach tabletop of LB-08-RIGHTS-INCIDENT scopes the seeded incident from audit facts alone and scores at or above the existing pass mark.

---

## Data Ownership & Isolation

Incident, recovery and assurance records are control-plane or tenant-affecting records, so every operation declares its class and server-derived scope (CLAUDE.md rules 5 and 8; INV-TENANCY-001, INV-AUTHZ-016).

| Rule | Requirement |
|------|-------------|
| **Tenant restore scope** | `POST /backup/restore` and `/backup/export` act only on the caller's `tenant_id` resolved server-side; a backup envelope naming another tenant is refused before any destructive work. Every guard count carries `tenant_id`. |
| **Authority** | Restore and export require an explicit capability (not only `@Roles(ADMIN, PRINCIPAL)` rank, INV-AUTHZ-001); a stale cached rank is re-validated against the live grant per request (INV-AUTHZ-017, INV-AUTHZ-022). |
| **Incident records** | Platform-scope incident records are control-plane records: closed catalogue class, server-derived scope, independent authorization review. A caller never selects tenant or school scope in the body. |
| **Cross-tenant incident** | One incident touching several tenants holds one scope row per tenant; each tenant sees only its own facts, recipients and deadline. |
| **Least privilege** | The handler grant is time-bounded, purpose-bound and audited; it never implies read access to school content. |
| **Device claims** | Client flags carry no tenant, school, role or capability authority. |
| **Assurance records** | Scan results and threat exceptions bind an artifact digest and profile id; they are not editable by tenant principals. |
| **Existing patrol log** | `security-ops` rounds and incidents keep their reporter-owned, school-scoped rules (replay never overwrites investigation state); the privacy lifecycle is a separate record family. |

---

## Key Entities

- **RecoveryRehearsal**: artifact digest, scenario, start/end instants, measured RTO, measured RPO, effects reconciled, verdict, evidence reference.
- **EffectReconciliation**: operation id, idempotency identity, provider reference, state (`PENDING`, `COMMITTED`, `INDETERMINATE`, `RECONCILED`), never re-issued.
- **DeviceRiskSignal** (input only): claimed flags, source, received-at; never authority and never persisted unless an approved inventory names it.
- **SecurityScanResult**: scanner, target, target-allowlist id, exit status, parsed finding count, report digest, verdict (`PASSED`, `FAILED`).
- **ThreatException**: critical decision id, owner, expiry, recovery proof reference, mutation proof reference, status.
- **ReleaseSecurityVerdict**: artifact digest, profile id, `BLOCKED` or `ELIGIBLE`, blocking reasons.
- **Incident**: id, tenant scopes, suspected/confirmed flag, state, clock origin, deadline basis (policy id or `UNDECIDED`), scope uncertainty flag.
- **IncidentEvidence**: item, custody chain, digest, collected-by, collected-at; append-only.
- **NotificationDecision**: authority, jurisdiction profile version, decision, recipients, content reference, decided-at; owned by the competent authority.

---

## API Requirements

| Operation | Method and path | State | Authorization predicate |
|-----------|-----------------|-------|-------------------------|
| Backup status | `GET /backup/status` | Existing | Tenant admin capability; tenant from session. |
| Tenant export | `POST /backup/export` | Existing; harden | Tenant capability; rate limited; response states completeness. |
| Tenant restore | `POST /backup/restore` | Existing; harden | Tenant capability + typed destructive confirmation (INV-SEC-013); allowlist, FK guard, cascade guard, lock; idempotency key required; typed conflict on replay with different payload. |
| Report patrol round / campus incident | `GET/POST /security-ops/rounds`, `/security-ops/incidents` | Existing (separate context) | Reporter-owned, school-scoped; unchanged by this feature. |
| Privacy/security incident register | `/platform/incidents` family | **Deferred and disabled** in release 1 (manual runbook, LB-08-RIGHTS-INCIDENT); enabled only by a reviewed row change if counsel requires it | Platform-scope control-plane class; least-privilege handler grant; DTO validated; paginated (max 100); idempotency key on every transition. |
| Release security verdict | Build-time gate, not an HTTP route | Gate | Computed by the D2 policy helper over scan results and exceptions; consumed by the release guard. |

Contract rules for any enabled incident operation: every transition is `POST /platform/incidents/:id/transitions` with `{ "to": "<state>", "baseVersion": n }`, an `Idempotency-Key` header, and returns `409 STATE_CONFLICT` for stale `baseVersion`, `422 TRANSITION_NOT_ALLOWED` for a skipped state, `403`/`404` per resource-opacity rules (INV-AUTHZ-025). Lists use cursor pagination with `limit <= 100`. Throttle: authenticated sensitive tier (INV-SEC-014 class). Error bodies follow the canonical typed error contract (SECURITY_SPEC section 4) and carry no protected identifiers.

**Policy functions (D2 helper, pure, no I/O):** `classifyRetry(op)`, `reconcileEffect(timeline)`, `evaluateRecoveryRehearsal(receipt, targets)`, `evaluateDeviceSignal(claims, policy)`, `evaluateScanResult(result, allowlist)`, `evaluateReleaseSecurity(exceptions, proofs, signals)`, `nextIncidentStates(incident)`, `incidentClosable(incident)`.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Release 1 has **no new screen**: incident handling and recovery rehearsal are runbook and staging-evidence activities. If counsel later requires the in-product register, the portal surface is platform-admin only (`/platform/*`, MUI v7, `sx` or `styled()`; never on the native app, CLAUDE.md surface boundaries).

| State | Requirement |
|-------|-------------|
| Loading | Skeleton rows for the incident list; no spinner-only state. |
| Empty | "No incidents recorded." with the runbook link. |
| Error | Typed error alert with a retry action and a correlation id, never a stack trace or protected data. |
| Denied | Route and navigation absent; direct URL returns the non-disclosing denial. |
| Conflict | Stale-version banner that reloads the current state; never overwrites. |
| Online-only | An offline indicator disables transitions with the explanation "Incident changes need a connection". |
| Accessibility | Keyboard-operable transition controls, deadline states conveyed by text as well as colour, `aria-live` for state changes, low-data friendly (no auto-polling faster than 60 s). |

The existing tenant backup/restore admin page keeps a typed-confirmation dialog, shows the export completeness statement and the effects restore cannot undo.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Release 1 adds **no table**. If the incident register is enabled later it requires a migration in `supabase/migrations/` named `YYYYMMDDHHMMSS_description.sql`:

| Table | Notes |
|-------|-------|
| `privacy_incidents` (renamed in the cross-spec pass: the live tenant-scoped `security_incidents` table is the physical-security incident log owned by feature 33) | control-plane class (no `tenant_id` column by design; scope rows below); `state`, `suspected_or_confirmed`, `clock_origin_at`, `deadline_basis`, `version`; RLS enabled, no client policy (service role only). |
| `privacy_incident_scopes` | `incident_id`, `tenant_id`, `organization_id` nullable, `data_classes`, `subject_count_bucket`; unique `(incident_id, tenant_id, organization_id)`; RLS enabled. |
| `privacy_incident_events` | append-only transitions with actor, reason, evidence digest, idempotency key unique per incident. |
| `privacy_incident_evidence` | custody chain; content stored by reference, never inline. |
| `security_exceptions` (owned and defined by feature 80; this feature reads it and adds the recovery-proof reference column through feature 80's migration), `security_scan_results` | owner, expiry, recovery proof reference; artifact digest; verdict. |

Constraints: no `UPDATE` or `DELETE` on event and evidence rows; `deadline_basis` is `UNDECIDED` or a policy-version reference, never a number of hours; dates use `timestamptz` and tenant timezone only for display (INV-TIME-001). The migration must be reversible (down script or documented forward-only expand/contract).

---

## Security, Privacy & Offline

**Threats:** replayed provider effect after restore (double charge or double message); client-forged device flags; scanner false green; unowned exception shipping; incident story accepted unverified; premature or invented notification deadline; incident handler over-reach into school content; evidence tampering; cross-tenant leakage in a multi-tenant incident.

**PII classes:** incident evidence may contain learner and staff personal data (including minors' data); logs and metrics carry opaque ids only (LB-26); no incident payload is ever sent to analytics.

**Audit events:** restore requested/refused/completed with counts; reconciliation outcomes; release verdict with reasons; exception created/owner changed/expired; every incident transition and access grant (who, why, scope, expiry). Audit write is atomic with the mutation it describes (`BP-AUDIT-ATOMICITY-001`); a failed audit write fails the mutation.

**Telemetry:** only operational signals approved by feature 83 (`BP-OPS-SIGNAL-001`): restore duration, reconciliation backlog, heartbeat age, release-gate verdict. Missing signals read as unhealthy, never healthy.

**Offline:** online-only. Reasons: a restore, a release verdict and an incident transition are authoritative ceremonies whose result cannot be queued or replayed safely. The native app shows "needs a connection" and queues nothing.

**Retention:** incident record retention follows counsel (LB-08); deletion periods must exceed the longest backup age-out (14-day Actions artifacts plus OPS-BACKUP-002 weekly copy) or the procedure purges those copies on request.

---

## Non-Functional Requirements

| Area | Requirement |
|------|-------------|
| Latency | `GET /backup/status` p95 <= 500 ms; guarded `POST /backup/export` and `/backup/restore` are long-running ceremonies that return an acknowledged operation identity within 2 s and complete asynchronously with pollable state. Policy functions are pure and run in < 5 ms per call. |
| Data budget | Tenant export streams in pages; a status poll is <= 2 KB; no screen auto-polls faster than 60 s (3G, shared data cost). |
| Scale | Profile hard limits: 1,500 learners and 150 staff for the first school; export and restore are tested at that size plus one order of magnitude of audit rows. |
| Availability, RPO, RTO | Evidence-gated targets RTO 4 hours and RPO 24 hours (OWNER-OPS-001-TARGETS) with a 99.5 percent school-hours availability target to be calibrated in staging; the claim is made only while OPS-BACKUP-002 conditions hold. Restore rehearsal monthly on the production-matching image. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | Operator-facing runbooks and the (deferred) screens are English for release 1 (OWNER-UX-001); all strings are keys so later locales do not change contracts; dates shown in the school timezone, stored as UTC `timestamptz`; no locale supplies a deadline. |
| Accessibility | Any screen meets WCAG 2.2 AA: keyboard operation, text and colour for deadline states, `aria-live` for state changes. |
| Retention | Incident, evidence and audit retention follow counsel (LB-08); logs keep 1 day on the platform (LB-26); backup artifacts 14 days plus the weekly encrypted off-GitHub copy (OPS-BACKUP-002). |

---

## Observability & Operations

- **Plan-declared production signals (PRODUCT_DEVELOPMENT_PLAN, SOURCE-BP-CAND-0436, -0490):** `incident_state_age`, `restore_objective_breach`, `unowned_critical_exception`, `control_operation_denied`, `correction_lag`, `missing_recovery_evidence`; the metrics below realise them.
- **Logs:** structured, redacted request lines with `requestId`, method, route template, status, duration, release SHA and opaque ids only; no client IP, no raw error text, no device-status fields (LB-26).
- **Metrics (bounded labels, no ids as labels):** `restore_duration_seconds`, `restore_refused_total{reason}`, `effect_reconciliation_backlog`, `backup_heartbeat_age_seconds`, `restore_receipt_age_days`, `scan_verdict_total{scanner,verdict}`, `release_security_verdict{verdict}`, `incident_open_total{state}`, `incident_clock_state{state}`.
- **Missing-signal rule:** absence of the heartbeat, the receipt or the scan result raises an alert; it never reads as healthy (`BP-OPS-TELEMETRY-001`).
- **Alerts:** heartbeat older than 26 hours, receipt older than 35 days, release verdict `BLOCKED` on a release branch, an open incident with a passed decision point; owner is the solo on-call; each alert links its runbook entry.
- **Audit events:** see Security, Privacy and Offline; searchable through `BP-AUDIT-SEARCH-001`.
- **Runbooks:** restore rehearsal, effect reconciliation, privacy-incident runbook (fields from SECURITY_SPEC section 3, counsel fields blank), release-block triage, key rotation drill.
- **Support tooling:** none beyond the runbooks in release 1; no ad hoc production queries on school content.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Recovery |
|---------|-----------|------------------------|----------|
| Network loss during restore | Operation state poll fails | "Restore status unknown, check again" - never "done" | Re-poll by operation identity; the lock prevents a second run. |
| Provider outage after restore | Reconciliation backlog metric | Affected effects show "pending provider" | Reconcile against the original identity once the provider returns. |
| Partial write (restore aborted mid-way) | FK/cascade guard and transaction boundary | Operation `FAILED` with the guard reason | Single transaction rolls back; retry only after the cause is fixed. |
| Duplicate request | Idempotency key | Same operation identity returned | None needed. |
| Same key, different payload | Payload hash mismatch | Typed `409 IDEMPOTENCY_CONFLICT` | Caller corrects the request. |
| Concurrent edit of an incident | `baseVersion` mismatch | Stale-version banner | Reload and re-apply on the current version. |
| Lost response on a transition | Idempotent replay | Same transition result | None needed. |
| Revoked handler access mid-incident | Per-request grant check | Denied on next action | Re-grant by the platform authority; audit shows the gap. |
| Scanner crash with exit 0 | Parsed-result check | Verdict `FAILED` | Re-run against the allowlisted target. |
| Backup heartbeat red | Alert | Operations banner | Stop loading real data until a real-artifact restore receipt is current. |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating:** nothing here is a user-enabled operation in FIRST_SCHOOL_PORTAL_V1. The existing tenant backup routes (`GET /backup/status`, `POST /backup/export`, `POST /backup/restore`) are not list A rows: a tenant export is a bulk disclosure of minors' data and OWNER-EXPORT-001 keeps every export disabled, so under the profile these routes have no reachable success path (`BP-RELEASE-AC-001`) and recovery for the first school uses only the operator-run, encrypted nightly dump and real-artifact restore of OPS-BACKUP-001/OPS-BACKUP-002. The hardening in FR-003 is still implemented and tested so the routes are safe when a later profile lists them (OPEN O-81-1). The release guard blocks the artifact on a `BLOCKED` security verdict. Incident register routes are absent in release 1.
- **Migration order:** none in release 1. If the register is enabled later: expand (new tables, RLS on, no client policy) -> deploy code writing and reading them -> backfill nothing -> contract only by a later reviewed migration. Every migration is reversible or documented forward-only.
- **Import from existing systems:** none.
- **Flag and kill switch:** the incident register route family is guarded by the release manifest row (`BP-INCIDENT-MANAGE-001` disabled); the kill switch is the manifest, not an environment flag read by clients.
- **Rollback plan:** Vercel rollback of the backend (crons are not rolled back, ADR-002); schema expand steps stay; a forward fix replaces a faulty contract step. Rehearsed in the pre-go-live rollback drill.

---

## Dependencies, Risks & Open Questions

| Kind | Item | Mitigation or owner |
|------|------|---------------------|
| Upstream | Audit atomicity and tenant-restrict operations from the release-authority lanes | Consumed as written; do not re-implement here. |
| Downstream | Feature 82 consumes the device-signal rule; feature 83 consumes the field inventory | Rule and inventory are specified once, in this feature and feature 83. |
| Risk | Solo operator is a single point of failure | OWNER-OPS-001-ONCALL: paper dual-running, backup contact by 2026-11-06, second responder after the first observation month. |
| Risk | Planning RTO/RPO taken as promises | Claim rule of OPS-BACKUP-002; numbers never enter code. |
| Risk | Reusing the patrol-log module for the privacy lifecycle | Assumption and Blueprint Reconciliation row 6 forbid it. |
| Risk | Scanner family list outruns the profile | Blueprint Reconciliation row 5: record N/A with a receipt. |
| Open question | Does counsel accept the manual rights/incident path? | Owner and counsel, LB-08; due before PROFILE-R1 (2026-11-06). |
| Resolved | Are RTO 4 h / RPO 24 h approved? | Decided as evidence-gated targets (OWNER-OPS-001-TARGETS, AMENDED 2026-10-07); the remaining owner work is producing the evidence (7 green nights and a real-artifact restore receipt) before any statement is made. |
| Open question | Breach tabletop pass mark and date | Owner, by 2026-12-04. |
| Open question | O-81-1: do the tenant-facing `/backup/*` routes enter any profile? Recommended default: no for FIRST_SCHOOL_PORTAL_V1 (denied by release admission, absent from navigation; a D4 case proves a school administrator gets the disabled-operation response); a later profile may list them only with an OWNER-EXPORT-001 purpose, limits, expiry and audit | Owner via OWNER-EXPORT-001; before PROFILE-R1 (2026-11-06) |

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **DC-2** (DECIDED). Consistency-pass change 2: feature 81's security_incidents* tables renamed privacy_incidents*. **Decided value:** Confirmed. Feature 81 uses privacy_incidents* for data-protection incident records; the live security_incidents table remains feature 33's physical-security log and is not repurposed.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-RIGHTS-MANUAL** (DECIDED-PENDING-EVIDENCE). Does counsel accept manual rights and incident handling for release 1 (24, 81, 83)? **Decided value:** Release 1 handles rights requests and incidents manually through the school as controller; BP-RIGHTS-* and BP-INCIDENT-MANAGE-001 stay disabled; the privacy-incident runbook carries the SECURITY_SPEC section 3 fields left blank until counsel fills them. The manual path never ships against counsel's objection. Evidence that changes it: counsel's matrix requiring a BrightPath rights-intake screen (then the BP-PRIVACY-RIGHTS-001 cells reopen under RG-C3).
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **OWNER-EXPORT-FILE-SUCCESSORS** (DECIDED). Successors to OWNER-EXPORT-001 and OWNER-FILE-001 (README), including 15 formats/scanner, 17 contract-proof classes, 23 digital resources, 33 Q7 incident attachments, 52 Q1/54 Q3 shared table, 54 Q1 immutability, 60 Q4 evidence types, 69 API-FILE-002, 73 scanner vendor, 74 Q1, 81 O-81-1. **Decided value:** No successor in release 1: no uploads, downloads, attachments, exports, report cards or tenant-facing /backup/* routes, all absent from the build. Evidence and provenance fields are typed references, not attachments (17 contract proof = typed reference class plus issuer and date; 33 incident evidence and 60 evidence = text plus typed references with custody events). A later profile may add files or exports only after (a) a named scanner/malware policy version or a written sig-v1-only risk acceptance, (b) D3-FILE ingestion finished, (c) the G-23 eTag check, (d) counsel-approved recipients and retention, and (e) its own LB-06 cells. Design for that later profile: one shared artifact store (bytes, digest, expiry, retrieval capability) with separate export and issued-document state machines referencing it (52/54); immutability by promotion to an address the issuing capability cannot write, otherwise the object stays quarantined (54 Q1); API-FILE-002 stays open for every profile until then (69). Report cards (Option B) are considered only under the OWNER-EXPORT-001 trigger.
- **O-81-2** (DECIDED-PENDING-EVIDENCE). Breach tabletop pass mark and date. **Decided value:** Run the breach-variant tabletop (cross-tenant disclosure, compromised administrator, lost backup media) on staging by 2026-12-04, scored on the existing 12-point scale; every abort-criterion and containment item must pass (binding), and the overall pass mark is at least 10 of 12 (provisional planning value); a fail blocks cutover until re-run. Evidence that changes it: the tabletop scoring sheet the owner adopts.
- **O-81-1** (DECIDED). Do the tenant-facing /backup/* routes enter any profile? **Decided value:** No for FIRST_SCHOOL_PORTAL_V1: absent from the release build and navigation; a D4 case proves a school administrator gets the RELEASE.OPERATION.DISABLED 404. A later profile may list them only with an OWNER-EXPORT-001 purpose, limits, expiry and audit.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

**Test pyramid for this feature** (every layer maps to anchors in the Test Coverage Map; D1 cases are requirement-trace, D2 pure policy, D3 domain/service, D4 surface/controller contract, D5 end-to-end acceptance):

| Layer | What it proves | Where |
|-------|----------------|-------|
| Unit | Pure policy functions, DTO validation, guards, helpers | Jest, `backend/src/**/*.spec.ts`; D2 policy-helper spec |
| Integration (real PostgreSQL) | Tenant, school and resource predicates, transactions, constraints, idempotency | Canonical backend verification in Docker |
| Contract | OpenAPI export fresh, generated TypeScript and Dart projections match, error envelope typed | `cd backend && npm run swagger:export`; CI `openapi-freshness`; contract specs |
| End to end | Declared journeys through the portal, PWA fallback excluded unless profile-approved | Playwright (`apps/portal/e2e`) when a screen exists |
| Device | Native flows when the native profile is enabled (N/A for FIRST_SCHOOL_PORTAL_V1) | Flutter `integration_test` (`FLUTTER_SUPPRESS_ANALYTICS=true`) |
| Load / performance | p95 budgets in Non-Functional Requirements on the named low-end Android profile and adverse network | k6 scripts under `k6/` and staging measurement |
| Security | Wrong-tenant, wrong-school, wrong-resource, stale-role, revoked-grant and replay negatives | Per-operation negative cases; mutation proof |

**Quality gates (all must pass before the feature is marked done):**
- `docker info` first (a dead daemon gives a false green); then `node scripts/canonical-backend-verification.mjs run` followed immediately by `check`; coverage gate 99/99/99/81 (lines, statements, functions, branches).
- `bash scripts/ci-local-gates.sh` (includes the `tsc` gate because ts-jest is transpile-only, lint, god-file caps, the semgrep invariants ratchet `scripts/semgrep-invariants-ratchet.sh` and the spec-traceability gate).
- Mutation proof for every new guard: revert the guard, watch the anchor fail, restore, watch it pass (the proof IS the conformance proof, `INV-VERIFY-013`).
- God-file caps: backend `*.service.ts` <= 200 lines, `*.controller.ts` <= 150, portal source <= 300, Flutter lib <= 200; extract to `-helper.ts` or `-guard.ts` when over.
- Generated files untouched (`apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml`, generated OpenAPI clients) except through the pinned generation scripts.
- Edge functions, if touched: `bash scripts/test-edge-functions.sh supabase/functions/<fn>/<test>.ts`.

**Feature-specific expectations:**
- Restore and reconciliation: a Jest scenario times out after a stubbed provider success, restores a snapshot fixture and asserts exactly one provider call and a `RECONCILED` record; the same scenario runs in the staging rehearsal with a measured RTO and RPO recorded in the receipt.
- Scanner verdict: parametrised cases for empty target, missing target, unreadable report, suppressed exit and non-allowlisted origin; a mutation proof removes the target check and the case turns red.
- Release verdict: table-driven cases for each missing item (owner, recovery proof, mutation proof, signal) over one artifact digest; ordinary tests green in every case.
- Incident transitions: a full transition-matrix test (every state pair) plus closure refusal for each of the eight tracked items.
- Device claims: DTO test proving `forbidNonWhitelisted` rejects `rooted`, `jailbroken`, `debug` fields, and a request-level test proving identical decisions with and without them.
- Existing suites to keep green: `security-incidents.service.spec.ts` (R77 replay never reopens or wipes a resolved incident), `backup-restore*.spec.ts` (allowlist, FK guard, cascade guard, lock).

---

## DevSecOps & Supply Chain

**STRIDE per operation**

| Operation or flow | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|-------------------|----------|-----------|-------------|------------------------|-------------------|------------------------|
| `POST /backup/restore` | Caller spoof blocked by session and capability | Payload tampering blocked by envelope validation, allowlist and FK guard | Audit fact for request, refusal and completion | Export bounded; no foreign-tenant rows | Lock and queue limit stop floods | Capability, not rank, and typed confirmation |
| Effect reconciliation | Provider callbacks authenticated | Idempotency identity immutable | Reconciliation log append-only | Opaque ids in logs | Bounded retry budget | No wildcard repair role |
| Release security verdict | Signed artifact digest | Verdict computed from stored evidence, not editable by tenants | Verdict and reasons audited | Reasons contain no secrets | Gate runs in CI, cannot be starved by a tenant | Only the release authority can waive, with owner and expiry |
| Incident transitions (deferred) | Handler identity from session | Append-only events, base-version check | Every transition and access grant audited | Least-privilege, purpose-scoped access | Rate limit on transitions | Time-bound grant, no routine access |

**Standards mapping:** OWASP ASVS V2 (authentication), V3 (session), V4 (access control), V7 (error handling and logging), V8 (data protection), V13 (API); OWASP API Top 10 2023 API1 (object-level authorization), API2 (authentication), API3 (property-level authorization), API4 (resource consumption), API5 (function-level authorization), API6 (sensitive business flows), API8 (misconfiguration), API9 (inventory). Each is exercised by at least one anchor or a recorded N/A reason.

**Scanners and rules:** Semgrep rules live in `.claude/semgrep/brightpath-invariants.yml`; any new invariant check is added there and the ratchet baseline (`.semgrep-baseline`) may only fall. SAST, dependency, secret and licence scans run on push to `main` per the owner CI policy; a scanner with a missing target or suppressed exit is a failure (INV-SEC-017). DAST only against an explicit allowlisted non-production origin (INV-SEC-019).

**Secrets:** never in code, migrations, fixtures or logs (INV-SEC-001, INV-SEC-005); provider keys live in the platform secret store with a rotation owner; verification masks `backend/.env` and admits no application environment; no live Supabase mutation by an agent (owner rule G-18).

**Dependencies:** no new runtime dependency is added unless listed below; any addition needs licence, maintenance, CVE policy and lockfile review (INV-SEC-016) and a frozen `pnpm-lock.yaml`.

**Supply chain and release:** the release artifact is immutable and content-addressed; the exact artifact digest and profile id bind the security verdict (ADR-007, `BP-RELEASE-ARTIFACT-001`); SBOM and signature impact: none added by this feature beyond the standard pipeline.

**Least privilege:** the backend connects as `service_role` and bypasses RLS, so every query carries explicit tenant, school and resource predicates; RLS independently protects non-bypassing roles; no client receives a service key.

**Feature-specific:**
- DAST and active scans are limited to an allowlisted non-production origin; the allowlist is data in the repository and reviewed (INV-SEC-019).
- Backup encryption: the nightly dump is encrypted to a GPG public key held in `BACKUP_GPG_PUBLIC_KEY`; CI never holds a decryption key; the private key lives in two independent places (OPS-BACKUP-002). Nothing in this feature handles that key.
- No new runtime dependency.

---

## Code Quality & Consistency

- **Layering:** controller (thin: auth decorators, DTO, delegate) -> service (orchestration, transactions) -> helper/policy (pure, testable). No business rule in a controller; no Prisma query in a controller.
- **Validation:** every endpoint has a class-validator DTO with `whitelist` and `forbidNonWhitelisted`; unknown fields are rejected, not stripped silently (INV-SEC-008, INV-CONTRACT-011).
- **Error envelope:** the canonical typed error contract (SECURITY_SPEC section 4); new error codes are registered once and reused; no free-text status decisions in clients.
- **Pagination and envelopes:** list endpoints paginate (`limit <= 100`, cursor) and return the standard `{ success, data, meta }` envelope without double nesting.
- **Naming:** files `kebab-case`, `*.service.ts`, `*.controller.ts`, `*-helper.ts`, `*-guard.ts`; DTOs `*.dto.ts`; specs beside the unit; migrations `YYYYMMDDHHMMSS_description.sql`.
- **File-size caps and generated code:** as in Testing Strategy; generated clients and `types.ts` are never hand-edited.
- **Consistency with siblings:** reuse the existing idempotency, audit, pagination and scope helpers rather than adding parallel ones.

**Reuse these existing modules and components:**
- `backend/src/backup/backup-restore-guard.helper.ts`, `backup-restore-fk-guard.ts`, `backup-restore-allowlist.ts`, `backup-restore-lock.helper.ts` for restore safety.
- `backend/src/security-ops/security-record-scope.helper.ts` and `security-round-ownership.guard.ts` for reporter-owned scope patterns (do not extend to the privacy lifecycle).
- The shared audit writer, idempotency helper and organization-scope helper (`backend/src/common/organization-scope.helper.ts`).
- The D2 policy helper `backend/src/common/graph-security-operations-incidents-policy-helper.ts` is the single home for the pure verdict functions; services call it, they do not copy it.

**Feature-specific:**
- Name policy functions after the AC verbs (`reconcileEffect`, `evaluateScanResult`) and keep them free of I/O so mutation proofs are cheap.
- Keep `backup-restore.service.ts` under the 200-line cap by extracting helpers; do not grow it.

---

## UX Content, Design System & Accessibility

- **Design system:** web uses MUI v7 only, styled with `sx` or `styled()`, theme tokens for colour, spacing and typography (no Tailwind in new web code); native uses Material 3 / Cupertino widgets and no WebView.
- **Information architecture:** each view has one primary action, breadcrumbs for nested views, and a visible state banner for denied, stale, conflict, offline and indeterminate cases; navigation absent for unauthorised routes is presentation only.
- **Copy and microcopy:** plain language at roughly grade 8, active voice, errors say what happened and what to do next ("Reload to see the latest version"), never blame the user, never expose codes or identifiers; destructive actions name the effect and require a typed confirmation where the invariants say so.
- **Localisation and RTL readiness:** all strings are message keys with ICU plural and date formats; layouts use logical properties (start/end) so RTL scripts work; English is the only enabled locale at release 1 (OWNER-UX-001) and others are candidates, not claims; school-local dates, times and currency formats come from the tenant profile.
- **Responsive and low bandwidth:** layouts reflow from 360 px; no horizontal page scroll; lists paginate; images are optional; no auto-refresh faster than 60 s; works on a 2-3 GB RAM Android phone over 3G within the data budget.
- **WCAG 2.2 AA:** keyboard operation and visible focus, screen-reader names and landmarks, `aria-live` for async results, contrast >= 4.5:1 text and 3:1 UI, touch targets >= 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception), status never by colour alone, reduced-motion respected. Tested with automated axe checks in Vitest/Playwright and a manual keyboard and screen-reader pass recorded as release evidence.

**Feature-specific:**
- The tenant restore dialog states in plain words what will be replaced, what cannot be undone (previously delivered messages and provider effects) and how long it takes; confirmation is the exact validated literal (INV-SEC-013).
- Export completeness is stated as a sentence ("All 14 tables exported" or "2 tables were not included: ...") never implied.
- Incident view (deferred): deadline states use text ("Decision pending: competent authority", "No deadline set: policy missing") alongside any colour.
- No screen shows device-risk classification to anyone but the affected user's own security page.

---

## Compliance & Data Governance

- **Data classes and minimisation:** only fields the operation needs are read, stored, returned or logged; sensitive classes (health, safeguarding, discipline, finance, minors data, biometrics) are partitioned and disclosed only to their named audience.
- **Lawful basis and consent:** BrightPath does not claim blanket GDPR, POPIA, NDPA/NDPR or pan-African compliance; no country enters a production profile until the counsel-approved legal matrix exists (SECURITY_SPEC section 3, LB-08). Consent is used only where valid, specific, informed, versioned and withdrawable; other lawful bases are separately evidenced inputs.
- **Retention and deletion:** retention triggers and periods come from the matrix, not from code defaults; immutable academic, financial and audit facts are corrected by append, never deleted by a generic request; backups, tombstones and legal holds are enumerated.
- **Subject access and export:** through the rights process (feature 83) and `BP-EXPORT-001`, with third-party redaction and no over-disclosure.
- **Cross-border transfer and processors:** provider, region and transfer mechanism are named by the profile; vendor marketing is not evidence; the sub-processor list is a counsel input (LB-08-SUBPROCESSORS).
- **Audit trail:** each protected mutation writes an audit fact atomically with the change (`BP-AUDIT-ATOMICITY-001`); audit search is authorised (`BP-AUDIT-SEARCH-001`); logs carry opaque ids only.
- **Decision links:** LB-04 (topology and actors), LB-07 (school policy values), LB-08 (legal and privacy matrix), LB-26 (telemetry), OWNER-DOC-001 (approval receipts).

**Feature-specific:**
- Incident thresholds, clock origins, regulator and individual deadlines and content are counsel fields (LB-08); the runbook leaves them blank until filled; no number such as 72 hours is a default.
- Incident evidence is partitioned: evidence digests and custody in the register, content only by reference under the handler grant.
- Backup retention must reconcile with any deletion promise: deletion period longer than the longest backup age-out (14-day Actions artifacts plus the OPS-BACKUP-002 weekly off-GitHub copy), or the procedure purges those copies on request.
- Cross-border: the backup copy location and provider are processor facts for LB-08-SUBPROCESSORS; the new production Supabase region is chosen once from the school's country (OPS-BACKUP-001, J-C06).

---

## Documentation & Support

- **API documentation:** Swagger decorators on every new or changed endpoint; `backend/openapi.json` regenerated through `npm run swagger:export`; generated TypeScript and Dart projections refreshed through the pinned scripts.
- **Living references:** update `docs/architecture/ROUTE_CLASSIFICATION.md` when a route changes surface; `docs/architecture/RBAC.md` when a capability changes; the release profile and `PRODUCT_REQUIREMENT_REGISTER.csv` status through the governed rebind, never by hand-editing receipts.
- **Operator and teacher guides:** a short task-based guide in `docs/` for each affected role, in plain language, with screenshots only when the screen exists.
- **Runbooks:** each new operational failure mode gets an entry under `docs/ops/RUNBOOKS/` with detection, containment and recovery.
- **Release notes:** one entry in `CHANGELOG.md` per shipped behaviour change, naming the release profile and the feature.
- **Training and support routes:** support requests route to the solo operator in release 1 (OWNER-OPS-001); the support macro names the exact journey and the known limits.

**Feature-specific:**
- Replace the stale `docs/incident-response.md` (fixed P0 to P3 table, rotation, PagerDuty) with the manual privacy-incident runbook; keep one document.
- Add the restore rehearsal procedure and receipt template to the operations runbooks (backup restore, effect reconciliation, rollback drill, key rotation drill).
- Release notes name the security verdict mechanism and that scanners cannot pass on empty output.

---

## Blueprint Reconciliation

**BLUEPRINT.md spans behind this feature** (all dispositioned `ACCEPTED`, no `owner_decision`):

| Span | Line | Section | Candidate | Requirement |
|------|------|---------|-----------|-------------|
| BP-SPAN-0684 | 3492 | 15.9 Abuse, availability and recovery | BP-CAND-0436 | `BP-BLUEPRINT-0436-001` |
| BP-SPAN-0685 | 3498 | 15.9 | BP-CAND-0437 | `BP-BLUEPRINT-0437-001` |
| BP-SPAN-0687 | 3504 | 15.10 Verification and incident response | BP-CAND-0438 | `BP-BLUEPRINT-0438-001` |
| BP-SPAN-0688 | 3511 | 15.10 | BP-CAND-0439 | `BP-INCIDENT-MANAGE-001`, `BP-PRIVACY-INCIDENT-001` |
| BP-SPAN-0689 | 3517 | 15.10 | BP-CAND-0440 | `BP-BLUEPRINT-0440-001` |
| BP-SPAN-0770 | 3962 | 17.12 Correction, deletion and incident workflows | BP-CAND-0490 | `BP-INCIDENT-MANAGE-001` |

**Contradictions and resolutions**

| # | Conflict | Resolution |
|---|----------|------------|
| 1 | BLUEPRINT 15.10 and 17.12 describe an incident lifecycle as product behaviour; the release profile and LB-08-RIGHTS-INCIDENT run it as a manual runbook with the product operation disabled. | Resolved: the lifecycle contract in this spec stands; release 1 satisfies it as a rehearsed runbook with the same state names and blank counsel-owned fields. Enabling the product operation needs a reviewed row change. Reverses-if recorded in LB-08-RIGHTS-INCIDENT. |
| 2 | BLUEPRINT 15.9 says "offline and accessibility-safe recovery remains available"; the profile is portal-only and online-only. | Resolved: applies to portal identity recovery now (feature 82); the native/offline half is N/A for this profile under the N/A receipt groups (LB-06-K11) and stays a decision receipt, not a claim. |
| 3 | BLUEPRINT requires "named RTO/RPO"; the only values are planning values decided under delegation (OWNER-OPS-001-ONCALL) and conditional on OPS-BACKUP-002. | Resolved for specification: values are inputs to the rehearsal verdict, not code defaults. OPEN for owner approval of the numbers: decision OWNER-OPS-001 (PROFILE-R1). |
| 4 | `docs/incident-response.md` (December 2025) prescribes a fixed P0 to P3 table, an on-call rotation and a PagerDuty tool; SECURITY_SPEC section 3 supersedes fixed-hour deadlines and the solo-operator decision supersedes the rotation. | Resolved: the stale document is reconciled by the documentation lane (`reconcile-docs`); no severity decides notification. |
| 5 | BLUEPRINT 15.10 lists broad scanner families (fuzzing, mobile static and runtime review) while the profile has no native client. | Resolved: only scanners whose target exists in the profile are required; a scanner whose target is absent is recorded N/A with a receipt, never run against nothing (0438). |
| 6 | The `security-ops` module name suggests the incident lifecycle but implements campus patrol logging. | Resolved: documented as separate; naming collision recorded so D3 does not extend the patrol log into the privacy lifecycle. |

No BLUEPRINT.md contradiction with PRODUCT_SPEC remains OPEN other than row 3.

---

## Acceptance Criteria (Gherkin)

Anchors named in the Test Coverage Map are `JEST-CASE <file>::<describe> <it>` strings (Jest full name = describe path and test name joined by one space). Every scenario below cites its PRODUCT_SPEC acceptance id and requirement id; control prerequisites are written as verification-gate behaviour.

### US-81.1 — Rehearsed recovery with measured RTO and RPO

#### Scenario: Effect timed out after provider success is reconciled after a snapshot restore (BP-BLUEPRINT-0436-AC-001 / BP-BLUEPRINT-0436-001)
*   **Given** a provider call that succeeded at the provider but timed out at BrightPath, leaving the operation `INDETERMINATE`
*   **And** a prior database snapshot taken before the operation committed
*   **When** the snapshot is restored in staging
*   **And** reconciliation runs against the original idempotency identity
*   **Then** the original provider effect is matched and recorded as `RECONCILED`
*   **And** no second provider effect is issued
*   **And** the rehearsal receipt records measured RTO and RPO against the planning targets and the artifact digest

---

### US-81.2 — Device-risk signals are untrusted inputs

#### Scenario: Forged rooted and not-rooted claims neither grant privilege nor remove recovery (BP-BLUEPRINT-0437-AC-001 / BP-BLUEPRINT-0437-001)
*   **Given** an authenticated principal without an elevated grant
*   **And** a request body or header carrying `rooted: true` or `rooted: false`
*   **When** the request is authorized
*   **Then** the decision equals the decision for the same request without the claim
*   **And** no privilege is created by either value
*   **And** the accessible identity recovery path is still offered

#### Scenario: Rooted, not-rooted and debug flags on an ordinary journey do not cause blanket denial (BP-BLUEPRINT-0437-FRESH008-AC-001 / BP-BLUEPRINT-0437-001)
*   **Given** an authorized ordinary journey
*   **And** a flag set of rooted, not-rooted and debug presented in turn
*   **When** a policy-specific risk response is configured, and separately when none is
*   **Then** with no policy the journey completes unchanged
*   **And** with a policy the response records policy id and version, its false-positive path and its accessible or offline-safe recovery
*   **And** the flag alone never denies

#### Scenario: Device-status canaries are never emitted or retained (BP-BLUEPRINT-0437-FRESH008-AC-002 / BP-BLUEPRINT-0437-001)
*   **Given** root, debug and device-status canary values seeded into analytics and crash payload inputs
*   **And** no independently approved field inventory
*   **When** the operation runs and diagnostics are collected
*   **Then** no canary field appears in any emitted or retained payload
*   **And** the user operation keeps its truthful success or failure outcome

---

### US-81.3 — Security verification cannot go green on nothing

#### Scenario: Scanner against an empty target or with a suppressed exit stays failed (BP-BLUEPRINT-0438-AC-001 / BP-BLUEPRINT-0438-001)
*   **Given** a security scan configured against an empty or missing target, or with its exit status suppressed
*   **And** a report file that exists on disk
*   **When** the scan verdict is evaluated
*   **Then** the verdict is `FAILED`
*   **And** the existing report file does not change it
*   **And** a scan against a non-allowlisted origin is also `FAILED`

---

### US-81.4 — Release blocked by unowned critical threat exceptions

#### Scenario: Critical threat exception without owner or recovery proof blocks the exact artifact (BP-BLUEPRINT-0440-AC-001 / BP-BLUEPRINT-0440-001)
*   **Given** all ordinary tests passing for an artifact digest
*   **And** one critical threat exception with no owner or no recovery proof
*   **When** the release security verdict is computed for that artifact and profile
*   **Then** the verdict is `BLOCKED` with the exception named as the reason
*   **And** restoring owner and proof flips it only for that digest and profile

---

### US-81.5 — Manage one suspected incident through evidence, scope and an authority-owned notification decision

#### Scenario: Clock origin, scope, evidence, deadline, recipients, provider, recovery and exercise fail independently (BP-INCIDENT-MANAGE-AC-001 / BP-INCIDENT-MANAGE-001)
*   **Given** an incident with each tracked item unresolved in turn: clock origin, scope, evidence integrity, threshold or deadline, recipients and content, provider dependency, recovery, exercise
*   **When** closure is requested after each single item is left unresolved
*   **Then** closure is refused each time naming exactly that item
*   **And** the incident stays open and visible
*   **And** closure succeeds only when all items are resolved or lawfully excepted

#### Scenario: Uncertain harm and missing jurisdiction policy route the decision without inventing a deadline (BP-BLUEPRINT-0439-AC-001 / BP-INCIDENT-MANAGE-001)
*   **Given** an incident with uncertain harm
*   **And** no active jurisdiction policy for its data class
*   **When** the incident advances through assessment
*   **Then** verified facts are retained
*   **And** the notification decision is routed to the competent authority
*   **And** no deadline, hour count or recipient is invented
*   **And** the deadline basis reads `UNDECIDED`

#### Scenario: Skipping from report to notified on an unverified story is refused (BP-BLUEPRINT-0490-AC-001 / BP-INCIDENT-MANAGE-001)
*   **Given** an incident in the reported state with an unverified account
*   **When** a transition straight to notified is requested
*   **Then** the transition is refused with the typed error `TRANSITION_NOT_ALLOWED`
*   **And** evidence, assessment and an authority-owned notification decision are required as separate states
*   **And** the refusal is audited

---

### US-81.6 — Incident visibility and least-privilege access

#### Scenario: Suspected and confirmed states, unknown scope and deadlines stay visible with least-privilege access (BP-INCIDENT-MANAGE-AC-001 / BP-PRIVACY-INCIDENT-001)
*   **Given** a suspected incident with unknown scope and an approaching decision point
*   **And** an unrelated platform operator and the assigned handler
*   **When** each opens the incident view
*   **Then** the handler sees state, scope uncertainty and deadline state without school content
*   **And** the unrelated operator is denied without learning the incident exists
*   **And** handler access is time-bounded, audited and not routine platform access
*   **And** a missed or approaching deadline and any unresolved clock origin, scope, evidence-integrity, recipient, provider, recovery or exercise item stay visible and keep the incident open

---

## Test Coverage Map

One row per `ac_map` entry of every graph task; machine-readable twin: `features/anchors/BPB-SECURITY-OPERATIONS-INCIDENTS.json`. The graph write-path set is closed: D3 and D4 anchors are cases to be added to the nearest declared spec file, and a new source file outside the declared paths needs a graph amendment rather than an ad hoc file. State: `trace` = requirement-trace specification case; `new` = case to be authored in the declared file. No anchor reuses an existing test, because a reused test must already prove its full AC at the right surface and none does; the existing backup and security-ops tests stay as regression guards, never as AC evidence.

| Scenario | Task | Requirement | AC | Executable anchor | State |
|----------|------|-------------|----|-------------------|-------|
| Effect timed out after provider success is reconciled after a snapshot restore | D1 | `BP-BLUEPRINT-0436-001` | `BP-BLUEPRINT-0436-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Forged rooted and not-rooted claims neither grant privilege nor remove recovery | D1 | `BP-BLUEPRINT-0437-001` | `BP-BLUEPRINT-0437-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Rooted, not-rooted and debug flags on an ordinary journey do not cause blanket denial | D1 | `BP-BLUEPRINT-0437-001` | `BP-BLUEPRINT-0437-FRESH008-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Device-status canaries are never emitted or retained | D1 | `BP-BLUEPRINT-0437-001` | `BP-BLUEPRINT-0437-FRESH008-AC-002` | `SPEC-CASE requirement-trace` | trace |
| Scanner against an empty target or with a suppressed exit stays failed | D1 | `BP-BLUEPRINT-0438-001` | `BP-BLUEPRINT-0438-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Critical threat exception without owner or recovery proof blocks the exact artifact | D1 | `BP-BLUEPRINT-0440-001` | `BP-BLUEPRINT-0440-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Clock origin, scope, evidence, deadline, recipients, provider, recovery and exercise fail independently | D1 | `BP-INCIDENT-MANAGE-001` | `BP-INCIDENT-MANAGE-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Uncertain harm and missing jurisdiction policy route the decision without inventing a deadline | D1 | `BP-INCIDENT-MANAGE-001` | `BP-BLUEPRINT-0439-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Skipping from report to notified on an unverified story is refused | D1 | `BP-INCIDENT-MANAGE-001` | `BP-BLUEPRINT-0490-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Suspected and confirmed states, unknown scope and deadlines stay visible with least-privilege access | D1 | `BP-PRIVACY-INCIDENT-001` | `BP-INCIDENT-MANAGE-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Effect timed out after provider success is reconciled after a snapshot restore | D2 | `BP-BLUEPRINT-0436-001` | `BP-BLUEPRINT-0436-AC-001` | `JEST-CASE backend/src/common/graph-security-operations-incidents-policy-helper.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS policy BP-BLUEPRINT-0436-AC-001 Effect timed out after provider success is reconciled after a snapshot restore` | new |
| Forged rooted and not-rooted claims neither grant privilege nor remove recovery | D2 | `BP-BLUEPRINT-0437-001` | `BP-BLUEPRINT-0437-AC-001` | `JEST-CASE backend/src/common/graph-security-operations-incidents-policy-helper.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS policy BP-BLUEPRINT-0437-AC-001 Forged rooted and not-rooted claims neither grant privilege nor remove recovery` | new |
| Rooted, not-rooted and debug flags on an ordinary journey do not cause blanket denial | D2 | `BP-BLUEPRINT-0437-001` | `BP-BLUEPRINT-0437-FRESH008-AC-001` | `JEST-CASE backend/src/common/graph-security-operations-incidents-policy-helper.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS policy BP-BLUEPRINT-0437-FRESH008-AC-001 Rooted, not-rooted and debug flags on an ordinary journey do not cause blanket denial` | new |
| Device-status canaries are never emitted or retained | D2 | `BP-BLUEPRINT-0437-001` | `BP-BLUEPRINT-0437-FRESH008-AC-002` | `JEST-CASE backend/src/common/graph-security-operations-incidents-policy-helper.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS policy BP-BLUEPRINT-0437-FRESH008-AC-002 Device-status canaries are never emitted or retained` | new |
| Scanner against an empty target or with a suppressed exit stays failed | D2 | `BP-BLUEPRINT-0438-001` | `BP-BLUEPRINT-0438-AC-001` | `JEST-CASE backend/src/common/graph-security-operations-incidents-policy-helper.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS policy BP-BLUEPRINT-0438-AC-001 Scanner against an empty target or with a suppressed exit stays failed` | new |
| Critical threat exception without owner or recovery proof blocks the exact artifact | D2 | `BP-BLUEPRINT-0440-001` | `BP-BLUEPRINT-0440-AC-001` | `JEST-CASE backend/src/common/graph-security-operations-incidents-policy-helper.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS policy BP-BLUEPRINT-0440-AC-001 Critical threat exception without owner or recovery proof blocks the exact artifact` | new |
| Clock origin, scope, evidence, deadline, recipients, provider, recovery and exercise fail independently | D2 | `BP-INCIDENT-MANAGE-001` | `BP-INCIDENT-MANAGE-AC-001` | `JEST-CASE backend/src/common/graph-security-operations-incidents-policy-helper.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS policy BP-INCIDENT-MANAGE-AC-001 Clock origin, scope, evidence, deadline, recipients, provider, recovery and exercise fail independently` | new |
| Uncertain harm and missing jurisdiction policy route the decision without inventing a deadline | D2 | `BP-INCIDENT-MANAGE-001` | `BP-BLUEPRINT-0439-AC-001` | `JEST-CASE backend/src/common/graph-security-operations-incidents-policy-helper.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS policy BP-BLUEPRINT-0439-AC-001 Uncertain harm and missing jurisdiction policy route the decision without inventing a deadline` | new |
| Skipping from report to notified on an unverified story is refused | D2 | `BP-INCIDENT-MANAGE-001` | `BP-BLUEPRINT-0490-AC-001` | `JEST-CASE backend/src/common/graph-security-operations-incidents-policy-helper.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS policy BP-BLUEPRINT-0490-AC-001 Skipping from report to notified on an unverified story is refused` | new |
| Suspected and confirmed states, unknown scope and deadlines stay visible with least-privilege access | D2 | `BP-PRIVACY-INCIDENT-001` | `BP-INCIDENT-MANAGE-AC-001` | `JEST-CASE backend/src/common/graph-security-operations-incidents-policy-helper.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS policy BP-INCIDENT-MANAGE-AC-001 Suspected and confirmed states, unknown scope and deadlines stay visible with least-privilege access` | new |
| Effect timed out after provider success is reconciled after a snapshot restore | D3 | `BP-BLUEPRINT-0436-001` | `BP-BLUEPRINT-0436-AC-001` | `JEST-CASE backend/src/backup/backup-restore.service.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS domain BP-BLUEPRINT-0436-AC-001 Effect timed out after provider success is reconciled after a snapshot restore` | new |
| Forged rooted and not-rooted claims neither grant privilege nor remove recovery | D3 | `BP-BLUEPRINT-0437-001` | `BP-BLUEPRINT-0437-AC-001` | `JEST-CASE backend/src/security-ops/dto/security-ops.dto.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS domain BP-BLUEPRINT-0437-AC-001 Forged rooted and not-rooted claims neither grant privilege nor remove recovery` | new |
| Rooted, not-rooted and debug flags on an ordinary journey do not cause blanket denial | D3 | `BP-BLUEPRINT-0437-001` | `BP-BLUEPRINT-0437-FRESH008-AC-001` | `JEST-CASE backend/src/security-ops/dto/security-ops.dto.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS domain BP-BLUEPRINT-0437-FRESH008-AC-001 Rooted, not-rooted and debug flags on an ordinary journey do not cause blanket denial` | new |
| Device-status canaries are never emitted or retained | D3 | `BP-BLUEPRINT-0437-001` | `BP-BLUEPRINT-0437-FRESH008-AC-002` | `JEST-CASE backend/src/security-ops/dto/security-ops.dto.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS domain BP-BLUEPRINT-0437-FRESH008-AC-002 Device-status canaries are never emitted or retained` | new |
| Scanner against an empty target or with a suppressed exit stays failed | D3 | `BP-BLUEPRINT-0438-001` | `BP-BLUEPRINT-0438-AC-001` | `JEST-CASE backend/src/security-ops/security-rounds.service.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS domain BP-BLUEPRINT-0438-AC-001 Scanner against an empty target or with a suppressed exit stays failed` | new |
| Critical threat exception without owner or recovery proof blocks the exact artifact | D3 | `BP-BLUEPRINT-0440-001` | `BP-BLUEPRINT-0440-AC-001` | `JEST-CASE backend/src/security-ops/security-rounds.service.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS domain BP-BLUEPRINT-0440-AC-001 Critical threat exception without owner or recovery proof blocks the exact artifact` | new |
| Clock origin, scope, evidence, deadline, recipients, provider, recovery and exercise fail independently | D3 | `BP-INCIDENT-MANAGE-001` | `BP-INCIDENT-MANAGE-AC-001` | `JEST-CASE backend/src/security-ops/security-incidents.service.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS domain BP-INCIDENT-MANAGE-AC-001 Clock origin, scope, evidence, deadline, recipients, provider, recovery and exercise fail independently` | new |
| Uncertain harm and missing jurisdiction policy route the decision without inventing a deadline | D3 | `BP-INCIDENT-MANAGE-001` | `BP-BLUEPRINT-0439-AC-001` | `JEST-CASE backend/src/security-ops/security-incidents.service.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS domain BP-BLUEPRINT-0439-AC-001 Uncertain harm and missing jurisdiction policy route the decision without inventing a deadline` | new |
| Skipping from report to notified on an unverified story is refused | D3 | `BP-INCIDENT-MANAGE-001` | `BP-BLUEPRINT-0490-AC-001` | `JEST-CASE backend/src/security-ops/security-incidents.service.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS domain BP-BLUEPRINT-0490-AC-001 Skipping from report to notified on an unverified story is refused` | new |
| Suspected and confirmed states, unknown scope and deadlines stay visible with least-privilege access | D3 | `BP-PRIVACY-INCIDENT-001` | `BP-INCIDENT-MANAGE-AC-001` | `JEST-CASE backend/src/security-ops/security-incidents.service.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS domain BP-INCIDENT-MANAGE-AC-001 Suspected and confirmed states, unknown scope and deadlines stay visible with least-privilege access` | new |
| Effect timed out after provider success is reconciled after a snapshot restore | D4 | `BP-BLUEPRINT-0436-001` | `BP-BLUEPRINT-0436-AC-001` | `JEST-CASE backend/src/backup/backup.controller.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS surface BP-BLUEPRINT-0436-AC-001 Effect timed out after provider success is reconciled after a snapshot restore` | new |
| Forged rooted and not-rooted claims neither grant privilege nor remove recovery | D4 | `BP-BLUEPRINT-0437-001` | `BP-BLUEPRINT-0437-AC-001` | `JEST-CASE backend/src/security-ops/security-ops.controller.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS surface BP-BLUEPRINT-0437-AC-001 Forged rooted and not-rooted claims neither grant privilege nor remove recovery` | new |
| Rooted, not-rooted and debug flags on an ordinary journey do not cause blanket denial | D4 | `BP-BLUEPRINT-0437-001` | `BP-BLUEPRINT-0437-FRESH008-AC-001` | `JEST-CASE backend/src/security-ops/security-ops.controller.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS surface BP-BLUEPRINT-0437-FRESH008-AC-001 Rooted, not-rooted and debug flags on an ordinary journey do not cause blanket denial` | new |
| Device-status canaries are never emitted or retained | D4 | `BP-BLUEPRINT-0437-001` | `BP-BLUEPRINT-0437-FRESH008-AC-002` | `JEST-CASE backend/src/security-ops/security-ops.controller.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS surface BP-BLUEPRINT-0437-FRESH008-AC-002 Device-status canaries are never emitted or retained` | new |
| Scanner against an empty target or with a suppressed exit stays failed | D4 | `BP-BLUEPRINT-0438-001` | `BP-BLUEPRINT-0438-AC-001` | `JEST-CASE backend/src/security-ops/security-ops.controller.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS surface BP-BLUEPRINT-0438-AC-001 Scanner against an empty target or with a suppressed exit stays failed` | new |
| Critical threat exception without owner or recovery proof blocks the exact artifact | D4 | `BP-BLUEPRINT-0440-001` | `BP-BLUEPRINT-0440-AC-001` | `JEST-CASE backend/src/security-ops/security-ops.controller.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS surface BP-BLUEPRINT-0440-AC-001 Critical threat exception without owner or recovery proof blocks the exact artifact` | new |
| Clock origin, scope, evidence, deadline, recipients, provider, recovery and exercise fail independently | D4 | `BP-INCIDENT-MANAGE-001` | `BP-INCIDENT-MANAGE-AC-001` | `JEST-CASE backend/src/security-ops/security-ops.controller.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS surface BP-INCIDENT-MANAGE-AC-001 Clock origin, scope, evidence, deadline, recipients, provider, recovery and exercise fail independently` | new |
| Uncertain harm and missing jurisdiction policy route the decision without inventing a deadline | D4 | `BP-INCIDENT-MANAGE-001` | `BP-BLUEPRINT-0439-AC-001` | `JEST-CASE backend/src/security-ops/security-ops.controller.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS surface BP-BLUEPRINT-0439-AC-001 Uncertain harm and missing jurisdiction policy route the decision without inventing a deadline` | new |
| Skipping from report to notified on an unverified story is refused | D4 | `BP-INCIDENT-MANAGE-001` | `BP-BLUEPRINT-0490-AC-001` | `JEST-CASE backend/src/security-ops/security-ops.controller.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS surface BP-BLUEPRINT-0490-AC-001 Skipping from report to notified on an unverified story is refused` | new |
| Suspected and confirmed states, unknown scope and deadlines stay visible with least-privilege access | D4 | `BP-PRIVACY-INCIDENT-001` | `BP-INCIDENT-MANAGE-AC-001` | `JEST-CASE backend/src/security-ops/security-ops.controller.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS surface BP-INCIDENT-MANAGE-AC-001 Suspected and confirmed states, unknown scope and deadlines stay visible with least-privilege access` | new |
| Effect timed out after provider success is reconciled after a snapshot restore | D5 | `BP-BLUEPRINT-0436-001` | `BP-BLUEPRINT-0436-AC-001` | `JEST-CASE backend/src/common/graph-security-operations-incidents-acceptance.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS acceptance BP-BLUEPRINT-0436-AC-001 Effect timed out after provider success is reconciled after a snapshot restore` | new |
| Forged rooted and not-rooted claims neither grant privilege nor remove recovery | D5 | `BP-BLUEPRINT-0437-001` | `BP-BLUEPRINT-0437-AC-001` | `JEST-CASE backend/src/common/graph-security-operations-incidents-acceptance.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS acceptance BP-BLUEPRINT-0437-AC-001 Forged rooted and not-rooted claims neither grant privilege nor remove recovery` | new |
| Rooted, not-rooted and debug flags on an ordinary journey do not cause blanket denial | D5 | `BP-BLUEPRINT-0437-001` | `BP-BLUEPRINT-0437-FRESH008-AC-001` | `JEST-CASE backend/src/common/graph-security-operations-incidents-acceptance.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS acceptance BP-BLUEPRINT-0437-FRESH008-AC-001 Rooted, not-rooted and debug flags on an ordinary journey do not cause blanket denial` | new |
| Device-status canaries are never emitted or retained | D5 | `BP-BLUEPRINT-0437-001` | `BP-BLUEPRINT-0437-FRESH008-AC-002` | `JEST-CASE backend/src/common/graph-security-operations-incidents-acceptance.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS acceptance BP-BLUEPRINT-0437-FRESH008-AC-002 Device-status canaries are never emitted or retained` | new |
| Scanner against an empty target or with a suppressed exit stays failed | D5 | `BP-BLUEPRINT-0438-001` | `BP-BLUEPRINT-0438-AC-001` | `JEST-CASE backend/src/common/graph-security-operations-incidents-acceptance.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS acceptance BP-BLUEPRINT-0438-AC-001 Scanner against an empty target or with a suppressed exit stays failed` | new |
| Critical threat exception without owner or recovery proof blocks the exact artifact | D5 | `BP-BLUEPRINT-0440-001` | `BP-BLUEPRINT-0440-AC-001` | `JEST-CASE backend/src/common/graph-security-operations-incidents-acceptance.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS acceptance BP-BLUEPRINT-0440-AC-001 Critical threat exception without owner or recovery proof blocks the exact artifact` | new |
| Clock origin, scope, evidence, deadline, recipients, provider, recovery and exercise fail independently | D5 | `BP-INCIDENT-MANAGE-001` | `BP-INCIDENT-MANAGE-AC-001` | `JEST-CASE backend/src/common/graph-security-operations-incidents-acceptance.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS acceptance BP-INCIDENT-MANAGE-AC-001 Clock origin, scope, evidence, deadline, recipients, provider, recovery and exercise fail independently` | new |
| Uncertain harm and missing jurisdiction policy route the decision without inventing a deadline | D5 | `BP-INCIDENT-MANAGE-001` | `BP-BLUEPRINT-0439-AC-001` | `JEST-CASE backend/src/common/graph-security-operations-incidents-acceptance.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS acceptance BP-BLUEPRINT-0439-AC-001 Uncertain harm and missing jurisdiction policy route the decision without inventing a deadline` | new |
| Skipping from report to notified on an unverified story is refused | D5 | `BP-INCIDENT-MANAGE-001` | `BP-BLUEPRINT-0490-AC-001` | `JEST-CASE backend/src/common/graph-security-operations-incidents-acceptance.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS acceptance BP-BLUEPRINT-0490-AC-001 Skipping from report to notified on an unverified story is refused` | new |
| Suspected and confirmed states, unknown scope and deadlines stay visible with least-privilege access | D5 | `BP-PRIVACY-INCIDENT-001` | `BP-INCIDENT-MANAGE-AC-001` | `JEST-CASE backend/src/common/graph-security-operations-incidents-acceptance.spec.ts::BPB-SECURITY-OPERATIONS-INCIDENTS acceptance BP-INCIDENT-MANAGE-AC-001 Suspected and confirmed states, unknown scope and deadlines stay visible with least-privilege access` | new |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 81 (BPB-SECURITY-OPERATIONS-INCIDENTS) from @features/feature-81-security-operations-incidents.md on branch `feature/81-security-operations-incidents` (start from current `dev`; short-lived feature branch; PR to `dev` only).

Read first: CLAUDE.md, docs/architecture/MASTERPIECE_WORKFLOW.md, docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md (clauses cited above), docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md and this file's Release Status section.

Layer order (graph packages): D1 specification trace -> D2 pure policy helper + its spec -> D3 backend operations, DTOs (class-validator), Swagger, migrations, generated-contract refresh -> D4 portal / native surfaces and controller contract tests -> D5 acceptance spec that exercises every scenario end to end.
Map every Gherkin scenario to its anchors in the Test Coverage Map and the machine-readable twin features/anchors/BPB-SECURITY-OPERATIONS-INCIDENTS.json; every anchor must exist under exactly that file and full name. Write each test first, watch it fail, then implement.
Edit only the files declared in the task write_paths. Never hand-edit generated files or supabase/config.toml. Route all business data through NestJS; predicate tenant, school and resource scope explicitly on every Prisma query (service_role bypasses RLS). Keep god-file caps (services 200 lines, controllers 150).
Verification: check `docker info`, then `node scripts/canonical-backend-verification.mjs run` followed immediately by `check`; run `bash scripts/ci-local-gates.sh`; prove each new guard with a mutation (revert, fail, restore, pass).
If routes, payloads, schema or product rules change, update the OpenAPI export, docs/architecture references and the living reference in the same PR.
Complete the Definition of Done. Do not implement behaviour that is not in this spec; where this spec says OPEN, stop at the decision id and ask the owner.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-SECURITY-OPERATIONS-INCIDENTS.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-SECURITY-OPERATIONS-INCIDENTS`: `backend/src/security-ops/security-operations-incidents.controller.ts`, `backend/src/security-ops/security-operations-incidents.helper.ts`, `backend/src/security-ops/dto/security-operations-incidents.dto.ts`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check (`CANONICAL-SPECIFICATION-V1` for D1, `CANONICAL-BACKEND-V1` for D2/D4/D5, `CANONICAL-MULTISURFACE-V1` for D3)
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated through the pinned scripts (`cd backend && npm run swagger:export`), whole diff reviewed
- [ ] isolation / authorization negative tests pass (wrong tenant, wrong school leaf, wrong resource, stale role rank, revoked grant)
- [ ] UX states + accessibility verified (loading, empty, error, denied, conflict, offline/online-only); docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated; no claim beyond the Release Status section

---

## Out of Scope

- Tenant data export formats, rights fulfilment and delivery (feature 83, `BP-PRIVACY-RIGHTS-001`, and the export lanes).
- Principal binding, session rotation, MFA and biometric/native local-auth ceremonies (feature 82).
- Product analytics, crash and replay inventories and consent (feature 83); this feature only forbids device-status fields in them.
- A native root/jailbreak detector, attestation integration or certificate pinning (native profile; N/A for FIRST_SCHOOL_PORTAL_V1).
- Counsel-owned legal matrix values: thresholds, clocks, regulator and individual deadlines and content (LB-08 owner and counsel packet).
- Supabase project creation, backup workflow re-enablement and key custody (owner actions OPS-BACKUP-001 and OPS-BACKUP-002).
- Patrol rounds and campus incident logging behaviour of the existing `security-ops` module (unchanged).
- Public status page and customer communication tooling.

---

## Release Status

| Item | Status in FIRST_SCHOOL_PORTAL_V1 |
|------|----------------------------------|
| `BP-BLUEPRINT-0436-001` recovery rehearsal | `FULL_SCOPE_PROPOSAL_UNAPPROVED` control prerequisite: outside the 141 pilot-template rows and the profile's 31 referenced controls, so no row is enabled; the rehearsal evidence is nevertheless a go-live condition through OPS-BACKUP-002 and OWNER-OPS-001-ONCALL. RTO/RPO claims wait on PROFILE-R1. |
| `BP-BLUEPRINT-0437-001` device signals | `FULL_SCOPE_PROPOSAL_UNAPPROVED`, native in intent: N/A for a portal-only profile (native groups, LB-06-K11); the server rule applies now. |
| `BP-BLUEPRINT-0438-001`, `BP-BLUEPRINT-0440-001` | `FULL_SCOPE_PROPOSAL_UNAPPROVED` control prerequisites; the release guard enforces them for the exact artifact before any release even though no pilot row names them. |
| `BP-INCIDENT-MANAGE-001` | List B, decided manual runbook; product operation disabled (LB-08-RIGHTS-INCIDENT), conditional on counsel accepting the matrix. |
| `BP-PRIVACY-INCIDENT-001` | Pilot-template control prerequisite, referenced and never enabled; breach tabletop required before cutover (owner action by 2026-12-04). |
| Tenant `/backup/*` routes | Not listed in the profile: no reachable success path in FIRST_SCHOOL_PORTAL_V1 (OWNER-EXPORT-001 keeps exports disabled; O-81-1); recovery is operator-run per OPS-BACKUP-001/002. |
| Waiting on owners | OWNER-OPS-001-TARGETS evidence (7 green nights, real-artifact restore receipt) before any RTO/RPO statement, counsel matrix (LB-08), backup contact (by 2026-11-06), tabletop scoring. |
| Post-launch | In-product incident register, second responder, point-in-time recovery, native device-risk policy. |

Allowed claim: none beyond "specified"; no `RELEASE-READY` claim follows from this document.

**Activation blockers from the register (generated).** 6 of the 6 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

**Guiding question:** if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? The answer below is conditional on the owner actions named in Release Status; nothing here may be called FIXED-NOT-LIVE without a named owner action.

### 1. Specification integrity

**Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:**
- Six requirements and ten acceptance criteria were read verbatim from `PRODUCT_SPEC.md` and mapped one-to-one to ac_map entries; every BLUEPRINT.md span (3492, 3498, 3504, 3511, 3517, 3962) carries disposition `ACCEPTED` in `BLUEPRINT_RECONCILIATION.json`.
- Owner decisions OWNER-OPS-001-ONCALL, OPS-BACKUP-001 (corrected by J-U02), OPS-BACKUP-002, LB-08-RIGHTS-INCIDENT and LB-06-K11 were read in `OWNER_DECISIONS_2026-10-07.md`; the live modules (`backup`, `security-ops`) were read to separate what exists from what is required.
- Honest limit: the owner decisions were taken by the same parent session under delegation and are not independently reviewed (LB-06-K14), so this spec is consistent with its sources, not independently approved.

**Falsifiers - evidence that would prove this specification wrong:**
- Counsel requires an in-product incident register or product-enforced rights workflows: the deferred operation must be enabled and the date re-baselined (LB-08 reverses-if).
- A staging rehearsal measures RTO above 4 hours or an RPO above 24 hours, or the breach tabletop scores below pass: the planning values and the runbook are wrong. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- A provider cannot return a stable idempotency identity, so the original effect cannot be matched after restore: reconciliation by identity is not achievable for that provider.
- An approved native policy needs a retained device-status field: the no-emission rule gains an inventory exception.
- A scanner family required by BLUEPRINT 15.10 has a real target in the profile that this spec marked N/A.

### 2. Implementation conformance

Traceability chain (requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control):

| Requirement and AC | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|---|---|---|---|---|---|
| `BP-BLUEPRINT-0436-001` / `0436-AC-001` | OWNER-OPS-001-ONCALL, OPS-BACKUP-001/002 | `backend/src/backup/**`, D2 `reconcileEffect`, rehearsal receipt | D2 + D5 cases `... 0436 ...`; staging rehearsal receipt | `restore_duration_seconds`, `restore_receipt_age_days`, `backup_heartbeat_age_seconds` | Reconciliation runbook; monthly rehearsal; restore lock |
| `BP-BLUEPRINT-0437-001` / `0437-AC-001`, `FRESH008-AC-001`, `FRESH008-AC-002` | SECURITY_SPEC 2.3, LB-26, LB-06-K11 | `security-ops` DTO and controller; D2 `evaluateDeviceSignal` | D2/D5 cases for each AC; canary suite | `authz_denials_total`, canary alert | Remove field at source; ignore claim |
| `BP-BLUEPRINT-0438-001` / `0438-AC-001` | INV-SEC-017, INV-SEC-019 | D2 `evaluateScanResult`, CI gate | mutation proof (empty target, suppressed exit) | `scan_verdict_total{verdict}` | Fail the release; rerun on allowlisted target |
| `BP-BLUEPRINT-0440-001` / `0440-AC-001` | ADR-007, LB-10 trust decisions | D2 `evaluateReleaseSecurity`, release guard | table-driven blocked-verdict cases | `release_security_verdict{BLOCKED}` | Name owner and recovery proof; re-evaluate for the digest |
| `BP-INCIDENT-MANAGE-001` / `INCIDENT-MANAGE-AC-001`, `0439-AC-001`, `0490-AC-001`; `BP-PRIVACY-INCIDENT-001` / `INCIDENT-MANAGE-AC-001` | LB-08-RIGHTS-INCIDENT (manual runbook in release 1) | D2 `nextIncidentStates`, `incidentClosable`; deferred register | transition-matrix and closure cases; breach tabletop score | `incident_open_total{state}`, `incident_clock_state` | Runbook; handler grant expiry; reopen at assessment |

**Detect:** the missing-signal alerts in Observability, the canary suite, the scanner verdict metric and the release verdict gate; a breach tabletop and a restore rehearsal produce retained scores and receipts.

**Contain:** the release manifest row for the incident register (disabled), the restore lock, the release guard returning `BLOCKED`, handler-grant expiry, and removing a telemetry provider key; tenant restriction for any cross-tenant event.

**Reverse:** Vercel rollback; expand/contract migrations with documented down paths; reconciliation of the original effect rather than re-issuing; reopening an incident at assessment when scope widens.

A disabled profile row, release guard or kill switch contains current risk but is not conformance evidence for the code behind it: dormant admitted code stays in audit scope until independently verified, removed from the artifact or placed out of scope by an authorised disposition (current-impact versus activation reachability).

### 3. Completion path

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | All 50 anchors exist in their declared files; D2 helper and D3/D4 hardening are in code. |
| VERIFIED | `node scripts/canonical-backend-verification.mjs run` then `check` pass on the exact tree; every new guard has a mutation proof. |
| CODE-CONVERGED | The frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H cover this feature's paths. |
| RELEASE-READY | Staging restore rehearsal receipt, breach tabletop score, release security verdict `ELIGIBLE` for the exact artifact digest, N/A receipts recorded. |
| PRODUCTION-COMPLETE | After go-live the 28-day observation window shows the heartbeat green, receipt age <= 35 days, no open unowned exception and an owned follow-up list. |

**Owned follow-ups:**
- Owner: produce the OWNER-OPS-001-TARGETS evidence (7 green nights and a real-artifact restore receipt, earliest about 2026-12-01) before any RTO/RPO statement; name the backup contact (by 2026-11-06); run the breach tabletop (by 2026-12-04).
- Counsel: fill the incident threshold, clock origin and deadline fields (LB-08).
- Engineering: decide on the in-product register only if counsel requires it; reconcile `docs/incident-response.md`.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
