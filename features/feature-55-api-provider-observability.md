# Feature: Provider Callbacks, Abuse Budgets and Artifact-Bound Operation Evidence

**Feature ID:** 55
**BrightPath feature:** BPB-API-PROVIDER-OBSERVABILITY
**Branch pattern:** `feature/55-api-provider-observability`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Every admitted provider callback is authenticated against its exact signed bytes and durably recorded before it is acknowledged, abuse budgets protect expensive and public routes without letting a shared network or a victim identifier be locked out, and an operation counts as complete only when its evidence is bound to the exact artifact and the whole outcome-to-recovery chain exists
**Graph tasks:** PRODUCT-D1-BPB-API-PROVIDER-OBSERVABILITY (spec) · PRODUCT-D2..D5-BPB-API-PROVIDER-OBSERVABILITY (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-19](feature-19-finance-collection.md) `PRODUCT-D3-BPA-FINANCE-COLLECTION` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [Feature 51 — API Authority](feature-51-api-authority.md) (public-route metadata is not release authority), [Feature 56 — API Replay](feature-56-api-replay.md) (callback idempotency and provider reconciliation), [Feature 53 — API DTO Strictness](feature-53-api-dto-errors.md); ADR-007 (artifact binding, proposed); LB-26 telemetry decision
**Related:** PRODUCT_SPEC `BP-BLUEPRINT-0411-PROVIDER-CALLBACK-001`, `BP-BLUEPRINT-0413-001`, `BP-BLUEPRINT-0414-001`, `BP-BLUEPRINT-0415-001` and their acceptance criteria; BLUEPRINT.md 14.10 and 14.11; `BP-INT-PROVIDER-001`, `BP-OPS-TELEMETRY-001`, `BP-OPS-SIGNAL-001`, `BP-AUDIT-ATOMICITY-001`; OWNER-PROVIDER-001 (email only, no payment/SMS/WhatsApp/push provider in release 1), LB-26 (telemetry, DECIDED 2026-10-07), LB-34 (calibration); INV-VERIFY and INV-TRUTH clauses; ADR-005

---

## User Stories

### US-55.1: A provider callback is authentic, routed and durably received before it is acknowledged
**As a** platform operator integrating an admitted provider  
**I want to** each provider callback operation to have its own contract for signed bytes, account and environment routing, replay, idempotency, durable receipt, reconciliation and acknowledgement  
**So that** a forged, misrouted, replayed or half-processed callback never changes money, messages or access, and a retried genuine callback never repeats an effect

**Priority:** P1  
**Independent test:** Send payment and non-payment callbacks with wrong signed bytes, key, account, environment, routing and an invalid replay (all denied before durable acceptance), a genuine duplicate (acknowledged with the retained result, no second effect), and a crash before and after the durable receipt  
**Acceptance scenarios:** see ### US-55.1 under Acceptance Criteria

### US-55.2: Abuse budgets without self-inflicted denial of service
**As a** school staff member behind a shared school network and a user whose identifier an attacker may name  
**I want to** durable, measured budgets that distinguish origin, principal, tenant, operation and opaque identifier  
**So that** many legitimate users behind one carrier NAT keep working and an attacker naming a victim account cannot lock the victim or the network out

**Priority:** P1  
**Independent test:** Run many legitimate users behind one NAT and an attacker repeatedly naming one victim account; amplification is stopped and neither the victim nor the shared network is blanket-locked  
**Acceptance scenarios:** see ### US-55.2 under Acceptance Criteria

### US-55.3: Evidence is bound to the exact artifact and to authorization mutations
**As a** independent reviewer deciding whether an operation is accepted  
**I want to** an operation's acceptance to depend on authorization-mutation evidence and the current artifact binding, with privacy-safe production signals tied to the same artifact  
**So that** an operation whose evidence is stale or whose authorization mutation was removed stays incomplete even if ordinary controller tests pass

**Priority:** P1  
**Independent test:** Remove one authorization mutation, then separately the artifact binding, from an operation's evidence; its acceptance remains incomplete in both cases  
**Acceptance scenarios:** see ### US-55.3 under Acceptance Criteria

### US-55.4: Completion requires the whole outcome-to-recovery chain
**As a** product owner and release authority  
**I want to** an operation to be declared complete only when requirement, acceptance criterion, architecture decision, implementation, independent evidence, production signal and recovery control form one traceable chain  
**So that** a controller that returns 200 is never mistaken for a finished, operable feature

**Priority:** P1  
**Independent test:** Delete only the production signal, then only the recovery link, from a passing operation's trace; completion is refused each time  
**Acceptance scenarios:** see ### US-55.4 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0411-PROVIDER-CALLBACK-001): Each explicitly admitted provider callback operation MUST have its own catalogue identity and a versioned contract covering canonical request and signature bytes, algorithm and key rotation, timestamp/nonce/replay window, payload bounds, tenant and account routing, environment routing, idempotency, status and reconciliation, late/duplicate/conflicting callbacks, privacy, and disable/recovery. Payment is one instantiation; communication and other callbacks keep separate identities and separate evidence.
- **FR-002** (BP-BLUEPRINT-0411-PROVIDER-CALLBACK-001): Signature verification MUST use the raw bytes where the provider contract requires them, with constant-time, format-strict comparison; wrong signed bytes, key, account, environment, routing or an invalid replay (timestamp outside the window, reused nonce) MUST deny before durable acceptance and MUST NOT reveal which check failed.
- **FR-003** (BP-BLUEPRINT-0411-PROVIDER-CALLBACK-001): A callback MAY be unauthenticated by any BrightPath user while still requiring strong provider authentication; public-route metadata MUST NOT bypass that contract or act as release authority.
- **FR-004** (BP-BLUEPRINT-0411-PROVIDER-CALLBACK-001): The handler MUST durably record (and reconcile where required) the provider event before returning the provider-appropriate acknowledgement; process-local fire-and-forget work is not delivery. A crash before the durable receipt MUST NOT yield a success acknowledgement; a retry after the durable receipt MUST observe the same event and outcome.
- **FR-005** (BP-BLUEPRINT-0411-PROVIDER-CALLBACK-001): A legitimately authenticated duplicate provider event MUST be acknowledged with its retained idempotent result and MUST produce no second effect, according to that provider's contract; a late or conflicting callback MUST be recorded and routed to reconciliation, never applied blindly.
- **FR-006** (BP-BLUEPRINT-0413-001): Public and authentication routes and expensive export, search and provider actions MUST use layered, durable, profile-measured abuse budgets that distinguish origin, principal, tenant, operation and opaque identifier; quota and reservation changes MUST be atomic and MUST survive process restarts and multiple instances.
- **FR-007** (BP-BLUEPRINT-0413-001): Budgets MUST NOT let a shared network (carrier or school NAT) or a named victim identifier become an easy denial-of-service lever: a failed attempt naming a victim MUST NOT lock the victim out or lock the shared origin out; amplification (mail, SMS, provider calls) MUST be bounded per target and per operation.
- **FR-008** (BP-BLUEPRINT-0413-001): Budget numbers MUST come from measurement (LB-33/LB-34) and be versioned configuration; the provisional defaults in the code are not approved limits and MUST NOT be cited as such.
- **FR-009** (BP-BLUEPRINT-0414-001): Each operation's verification MUST include OpenAPI contract tests, DTO tests, authorization and tenant mutation tests, idempotency and concurrency tests, client-generation checks, a production-mode build and a target-environment smoke test in proportion to the operation, and the evidence MUST bind to the exact artifact (tree hash plus catalogue digest, J-C18).
- **FR-010** (BP-BLUEPRINT-0414-001): If an authorization mutation or the current artifact binding is removed from an operation's evidence, its acceptance MUST remain incomplete even when ordinary controller tests pass.
- **FR-011** (BP-BLUEPRINT-0414-001): Production signals MUST cover user outcome, latency, traffic, errors, saturation, queue/cursor/reconciliation age, auth denials and provider state, with redaction, bounded cardinality, a named owner and a runbook; they MUST NOT carry personal data, IPs, tokens, payloads or exception text (LB-26).
- **FR-012** (BP-BLUEPRINT-0415-001): An operation MUST be declared complete only when requirement, acceptance criterion, architecture decision, implementation, independent evidence, production signal and recovery control form one traceable chain; deleting only the production signal or only the recovery link MUST make the operation incomplete.
- **FR-013** (BP-BLUEPRINT-0415-001): Completion MUST be computed by a deterministic evaluator over retained links; a controller returning 200, a green CI run alone or a task marked done MUST NOT declare completion.
- **FR-014** (BP-BLUEPRINT-0414-001): An operation evidence link MUST be written only by the restricted pipeline writer: the collector is a person the school has named for evidence collection, is not the producer, and both are current members of that school; the result comes from the server-owned pipeline validation, never from the caller; the artifact digest MUST equal the current binding; inputs are opaque references validated before any effect. With no collector and pipeline binding the writer refuses with `OPERATION_EVIDENCE_PUBLICATION_NOT_AVAILABLE`; a refused collector gets `OPERATION_EVIDENCE_COLLECTOR_REQUIRED` and the refusal is logged without identifiers.
- **FR-015** (BP-BLUEPRINT-0414-001): Evidence publications MUST be append-only (the database refuses update, delete and truncate, and client database roles cannot read them): a correction supersedes exactly the current publication of its slot; failed and invalid results are retained, recorded as a denied audit fact and returned as errors; the link, its publication and the audit fact commit together or not at all; a retry replays only for the same actor and command; competing writers serialize. A request from another school or tenant MUST NOT replay, supersede or add to a slot a school holds, and writes nothing. (Which school may hold a control-plane operation's slot is OPEN.)
- **FR-016** (BP-BLUEPRINT-0415-001): The completion evaluator MUST count only a publication that passed, is inside its effective window, is not superseded and whose link still matches the digest sealed at publication; a link with no publication, and a superseded success behind a failed correction, count as missing.
- **FR-017** (BP-BLUEPRINT-0414-001): Publication MUST be reachable only through `POST /audit/operation-evidence/publications`, with a validated DTO that takes no tenant, school, actor or time from the caller, and the school's own publications readable only through `GET` on the same path by a named collector, as keyset pages of at most 100 rows of the caller's tenant and school without digests. A refused collector on the route MUST leave a denied audit fact with no target identifier. With no binding both routes refuse.
- **FR-018** (BP-BLUEPRINT-0414-001): When the bound source says the school has named no evidence collector, publication and the list MUST refuse with `OPERATION_EVIDENCE_COLLECTOR_NOT_NAMED`, carrying `prompt: name_approver` and the family, and write no publication.
- **AC-J140 (PROVISIONAL)** (BP-BLUEPRINT-0414-001): While no pipeline is bound (FR-014) the portal operation evidence screen MUST say that publishing is not available and name the missing decision: who owns the server pipeline that supplies the artifact binding and validates a retained result. It offers no publication form. A school-side list of publications for named collectors is not built: no capability id is emitted for a named evidence collector, so it could have no menu entry.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0411-PROVIDER-CALLBACK-001`, `BP-BLUEPRINT-0413-001`, `BP-BLUEPRINT-0414-001`, `BP-BLUEPRINT-0415-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

### GR-07 / GR-06 — governed holds and retention (pending, online only)

- AC1 J163: the school grants `file.evidence_hold.manage` through Permissions. A holder selects a file of the acting school, drafts a hold with purpose and expiry and another holder publishes the exact newest draft. Publication locks the file against cleanup and records the hold atomically. PROVISIONAL: only usable file objects, one active placement per object; no message, legal hold, unconfirmed cleanup or early release of a published hold.
- AC1 J198 and J202: a signed, installed roster must name `ops.webhook_retention.manage` or `ops.job_retention.manage` respectively in addition to live platform standing. A second such operator publishes the outbox/history or completed/terminal periods as the next immutable policy version; no period is supplied by the product. PROVISIONAL: only existing queues, effective at publication for later evaluations, no backdating or retroactive change.
- AC2: refuse support sessions, wrong scope, missing authority or second factor, self-publication and stale versions. PROVISIONAL: withdrawal cancels only one's own newest undecided draft. Correction requires a new version. Preserve actor, reason, timestamps and typed decision history; no policy values are seeded.
- AC-D: check standing before replay and again after locks in the writing transaction. Only a pre-write refusal proves no effect. Keep one intent per normalized content and acting scope across retries, prevent concurrent submission, and isolate pages by scope. Each family has a separate, unpublished operation binding and paged history. No release activation follows from registration.

## Assumptions

- Release 1 has no payment, SMS, WhatsApp or push provider (OWNER-PROVIDER-001 Option A: Resend email only; fees are recorded manually). The callback contract is therefore specified and proven now on fixtures, but no provider callback is enabled in V1; `BP-PAYMENT-CALLBACK-001` and `BP-COMMS-PROVIDER-CHANNEL-001` are disabled (FIRST_SCHOOL_PORTAL_V1 list C).
- Existing provider-specific code (M-Pesa result handling in `financial/` and `finance/`, WhatsApp claim in `settings/`) stays disabled and is not re-specified here; it must satisfy this contract before any profile enables it.
- The V1 telemetry stance is LB-26/J-C13: Vercel logs and metrics (one-day retention, no drain), scrubbed backend Sentry only after a seeded-canary test passes, and synthetic probe results; no portal Sentry, PostHog or replay. Production signals in this feature use only those channels.
- The `integrations` module in the D3 write set manages integration settings, credentials and connection tests; this feature adds the provider-callback contract registry and verification primitive there and the evidence/signal binding in `audit`. Provider-specific callbacks plug into the primitive in their own features.
- Existing abuse controls are provisional: `AppThrottlerGuard` meters per authenticated user when a bearer is present and falls back to client IP otherwise; the numbers are not calibrated for a school behind one NAT (FIRST_SCHOOL_PORTAL_V1 section 9, LB-34).
- The evidence-chain evaluator is a deterministic, nonactivating policy helper (D2); it grants no approval and cannot enable a profile.

## Edge Cases

- Callback signed correctly for another account or environment (sandbox vs production): denied before durable acceptance.
- Valid signature, timestamp outside the replay window: denied; nonce reused inside the window: denied.
- Body re-serialised by a proxy so the parsed JSON matches but the raw bytes do not: denied (raw-byte verification), with a metric for body-mutation suspicion.
- Genuine duplicate delivery (provider retries after a lost acknowledgement): acknowledged with the retained result, one effect.
- Conflicting callback (same provider event id, different content): recorded, routed to reconciliation, not applied.
- Late callback after the intent was cancelled or reconciled by status query: recorded; no resurrection of the effect.
- Process killed after the database commit of the receipt but before the acknowledgement: the provider retries and observes the same event.
- Disabled provider profile receives a callback: authenticated, durably recorded for reconciliation or rejected per contract, never applied as a new effect.
- Thousands of requests from one carrier NAT with distinct valid users: no blanket lock; one abusive principal limited alone.
- Attacker names a victim email on recovery or login endpoints 10,000 times: bounded mail amplification per target; victim can still sign in with correct credentials.
- Budget storage unavailable: public routes degrade to a conservative per-origin cap, never to unlimited.
- Evidence file contains an artifact digest that does not match the current tree: acceptance incomplete.

## Success Criteria

- **SC-001**: For each admitted provider fixture (payment and a non-payment communication fixture), 100% of wrong-bytes, wrong-key, wrong-account, wrong-environment, wrong-routing and invalid-replay variants are denied before any durable acceptance row exists.
- **SC-002**: A genuine duplicate callback yields exactly one effect and an acknowledgement carrying the retained result; a crash before the durable receipt yields no success acknowledgement (fault-injected on the CI database).
- **SC-003**: With 200 distinct legitimate users behind one source address and one attacker naming one victim 10,000 times, legitimate success rate stays at least 99% and the victim's correct sign-in still succeeds; mail amplification per target stays within its configured bound.
- **SC-004**: Removing an authorization mutation, or the artifact binding, from any sample operation's evidence makes its acceptance incomplete (both variants fail the completion evaluator).
- **SC-005**: Deleting only the production signal, or only the recovery link, from a passing trace makes completion refused in 100% of seeded variants.
- **SC-006**: No production signal or log line produced by the anchors contains a token, IP, email, payload or exception message (canary scan).
- **SC-007**: Reverting any one control (raw-byte verification, replay window, durable-before-ack, atomic quota, artifact binding, chain evaluator) fails at least one anchor (mutation proof).

---

## Data Ownership & Isolation

Provider callbacks and budgets are cross-tenant by construction; scope must be server-derived and explicit.

| Rule | Requirement |
|------|-------------|
| **Server-derived routing** | The tenant and account for a callback are resolved from a server-held mapping keyed by provider account and environment, never from a field the sender controls; an unmapped or ambiguous callback is rejected. |
| **Catalogue class** | A public callback is a closed catalogue class with independent authorization/review (CLAUDE.md rule 5): it is not a loophole for a caller-selected or omitted tenant predicate, and every follow-on read or write predicates tenant and applicable school/resource. |
| **Receipt namespace** | Durable receipts are tenant-namespaced and unique on (provider operation, provider event id); another tenant's event id cannot collide or be read. |
| **Reconciliation authority** | Reconciling an event is a narrow capability scoped to the owning tenant (or the platform operator for containment); it cannot initiate a new effect. |
| **Budget keys** | Keys are composed from origin, principal, tenant, operation and an opaque (hashed) identifier; a victim identifier is never used as a lock key that denies the victim's own authenticated requests. |
| **Evidence visibility** | Operation evidence and production signals carry opaque ids only; reviewers see no tenant records. |
| **Backend bypasses RLS** | Prisma runs as service_role; RLS cannot repair an unscoped query, so each lookup carries explicit predicates. |

---

## Key Entities

- **Provider operation contract**: versioned declaration per admitted provider callback (canonical bytes, algorithm, key id, replay window, payload bounds, routing keys, idempotency, reconciliation, acknowledgement).
- **Callback receipt**: durable record (tenant, provider operation, provider event id, raw-body digest, verified-at, state, retained result) committed before acknowledgement.
- **Reconciliation record**: late, duplicate or conflicting event linked to the original intent/effect.
- **Abuse budget**: versioned limit with key dimensions (origin, principal, tenant, operation, opaque identifier), window, burst, and atomic counter.
- **Operation evidence**: set of retained, artifact-bound links for an operation (authorization mutation proof, concurrency proof, contract test, smoke test).
- **Artifact binding**: tree hash plus catalogue digest plus environment identifying the exact build.
- **Production signal**: redacted, bounded-cardinality metric or log class with owner and runbook.
- **Completion chain**: requirement, acceptance criterion, architecture decision, implementation, independent evidence, production signal, recovery control.

---

## API Requirements

| Method | Path (proposed) | Auth | Purpose |
|--------|-----------------|------|---------|
| `POST` | `/integrations/callbacks/:providerOperation` | Provider authentication (not a user session) | Receive a provider callback; verify raw bytes; record receipt; acknowledge per provider contract. One route per catalogue operation, disabled unless admitted |
| `GET` | `/integrations/callbacks/receipts/:id` | Reconciliation capability | Read a receipt state (tenant scoped) |
| `POST` | `/integrations/callbacks/receipts/:id/reconcile` | Reconciliation capability | Record reconciliation outcome; never initiates an effect |
| `GET` | `/audit/operation-evidence` | Catalogued control-plane capability `ops.evidence.read` held by the platform operator or named reviewer; no school-content capability; denied to every tenant role | Paginated operation evidence and completion state (at most 100 per page); rate-limited per principal |
| `GET` | `/ops/signals` (or platform metrics export) | Catalogued control-plane capability `ops.signals.read`; never public, never tenant-visible | Redacted production signal snapshot; rate-limited per principal; returns aggregates only |

Behavior: callbacks use the raw request body (a raw-body parser on those routes only) and constant-time comparison; the response is the provider-appropriate acknowledgement (status and body fixed by the contract), sent only after the receipt commits. Errors are typed and non-revealing (`PROVIDER.CALLBACK.REJECTED` for every verification failure; internal reason code only in the redacted log). Pagination: keyset, at most 100, scoped before count. Idempotency: unique (provider operation, provider account reference, environment, provider event id), so two tenants whose different provider accounts happen to emit the same event id never collide or block each other; duplicates return the retained result (Feature 56). `POST .../reconcile` additionally requires a client `Idempotency-Key` and the receipt `base_version` (409 on stale). Rate limits: layered budgets per origin, provider account and operation; provider IP allow-lists are optional hardening and never the only control. Authorization predicate: provider authentication, then server-derived tenant routing, then tenant/resource predicate. All request and response bodies use DTOs (Feature 53) except the raw callback body, which is verified before parsing.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI), operator and school-administrator screens only; no end-user screen.

- **Integrations page**: provider cards show state (**Not enabled**, **Configured**, **Degraded**, **Disabled**), last verified callback time and reconciliation count; V1 shows email only and the rest as **Not enabled**.
- **Receipts / reconciliation list** (operator): table with event state, age, outcome and a **Reconcile** action requiring a reason; empty state "No events waiting for reconciliation"; error and denied states distinct.
- **Operation evidence view** (reviewer): per operation, chain links with a status per link (**Present**, **Missing**, **Stale**), text labels not color alone, and the reason an operation is incomplete.
- **States**: loading, empty, error, offline (explicit offline; no local queue), denied, provider-degraded are distinct.
- **Accessibility**: WCAG 2.2 AA, sortable tables with keyboard support, live-region announcement of reconcile results, 24 CSS px targets.
- **Native**: none in the portal-only profile.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migrations only; RLS enabled; `tenant_id` on tenant-scoped tables; control-plane tables follow a closed catalogue class.

| Table | Fields and rules |
|-------|------------------|
| `provider_callback_receipts` | id, tenant_id, organization_id (nullable only for tenant-level billing operations, set from the server-held account mapping), provider_operation, provider_account_ref, environment, provider_event_id, raw_body_sha256, key_id, received_at, verified_at, state (`RECEIVED`, `APPLIED`, `DUPLICATE`, `CONFLICT`, `RECONCILED`, `REJECTED_LATE`), retained_result jsonb (allowlisted fields only, no payer name or phone), intent_id/effect_id, version; unique (provider_operation, provider_account_ref, environment, provider_event_id) |
| `provider_operation_contracts` (control plane) | provider_operation, contract_version, algorithm, key_ids, replay_window_seconds, payload_max_bytes, routing keys, enabled flag; changes only by migration/review; no wildcard |
| `abuse_budget_counters` | key hash, window start, count, tenant_id nullable (control-plane class for pre-auth), atomic upsert; retention bounded |
| `operation_evidence_links` | operation id, link kind (requirement, acceptance, decision, implementation, evidence, signal, recovery), artifact digest, recorded_at, tenant_id null (control plane); check evidence kinds required for completion |

Callback receipts hold no raw payload by default (digest plus minimal retained result); retention per LB-08 (OPEN). Down-migrations drop only added objects. Verify `@db.Timestamptz` and decimal serialization on the correct Prisma model before any amount is retained in a result.

---

## Security, Privacy & Offline

| Threat | Control |
|--------|---------|
| Forged callback | Raw-byte signature, key id, constant-time compare, strict format |
| Replay of a genuine callback | Timestamp/nonce window plus unique event id; duplicates acknowledged without effect |
| Cross-account or cross-environment routing | Server-held account/environment mapping; mismatch denied |
| Acknowledge-then-lose | Durable receipt before acknowledgement; process-local work is not delivery |
| Self-inflicted DoS (shared NAT, victim lockout) | Layered keys; victim identifier not a lock for the victim; per-target amplification caps |
| Evidence laundering | Artifact-bound links; removal of a mutation or binding makes acceptance incomplete |
| Signal leakage of personal data | Redaction, bounded cardinality, canary scan, no IP/email/payload in signals |
| Public-route metadata mistaken for authority | Release admission denies product operations unless exactly admitted |

- **PII classes**: callbacks may carry payer names, phone numbers, amounts; retain the minimum result, hash the raw body, never log it. Signals carry opaque ids only.
- **Audit events**: `provider.callback.received`, `.rejected` (reason code, no values), `.duplicate`, `.conflict`, `.reconciled`; audit for protected mutations commits atomically with the transition (`BP-AUDIT-ATOMICITY-001`); the current fire-and-forget `AuditService.log` is not acceptable for these facts (see Blueprint Reconciliation item 5).
- **Offline**: online-only. Callbacks are server-to-server; clients never queue them. Native offline queues carry only allowlisted user operations, never provider callbacks.

---

## Non-Functional Requirements

| Dimension | Requirement |
|-----------|-------------|
| Latency | Callback verify plus durable receipt p95 under 300 ms server time so providers do not time out and retry; budget check p95 under 10 ms; evidence evaluation runs in CI, not on a request path. Provisional until LB-33. |
| Data budget | Receipts store a digest and minimal result; signals are aggregated counters; the operator tables paginate at most 100 rows so a low-end phone or 3G link is not overloaded. |
| Scale | V1 has no provider callbacks. For later profiles: per-tenant callback volume bounded by fees and messages; counters pruned by window; evidence links per operation bounded. |
| Availability, RPO, RTO | Receipts live in the primary database (RPO equals the database RPO); if the database is unavailable the callback returns a retryable failure so the provider redelivers; budget storage outage degrades to a conservative cap. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | Acknowledgement bodies follow the provider contract; operator UI copy is keyed; timestamps UTC with school timezone at the edge (BP-GLOBAL-AC-006). |
| Accessibility | Tables and status chips meet WCAG 2.2 AA. |
| Data retention | Receipts and evidence links retained per LB-08 (OPEN); abuse counters expire with their window; signals follow the one-day platform retention (LB-26). |

---

## Observability & Operations

| Concern | Requirement |
|---------|-------------|
| Logs | Request id, provider operation id, outcome (`applied`, `duplicate`, `conflict`, `rejected`), internal reason code, release SHA; never body, signature, headers, IP or tenant name. |
| Metrics | `provider_callback_total` by operation and outcome, `provider_callback_ack_latency`, `reconciliation_age_seconds`, `abuse_budget_denied_total` by operation class, `quota_store_error_total`, `evidence_incomplete_total` (build-time). Bounded cardinality; ids never used as labels. |
| Alerts | Any rejected-signature spike per account; reconciliation age above class threshold; quota store errors; unacknowledged durable receipts; any canary found in a signal. Final thresholds from LB-33; recommended starting thresholds until then (OPEN question 5; each proven by a synthetic-fault staging test that must fire it): > 10 rejected signatures per provider account in 5 min; any receipt in `RECEIVED` or `CONFLICT` older than 15 min; any `quota_store_error_total` increment sustained over 1 min; any canary hit (page immediately). |
| SLO impact | Callback acknowledgement success and reconciliation age are the provider-state SLIs. |
| Audit | See Security. |
| Runbook | "Callback signature failures", "Reconciliation backlog", "Provider disabled mid-flight", "Budget false positives behind a shared network", "Key rotation". |
| Support tooling | Operator reconcile and contain; no tool replays a callback into an effect; no tool shows raw bodies. |
| Verification evidence | Fixture-based provider tests (payment and non-payment), kill-before-receipt and kill-after-receipt fault injection, mutation proofs, canary scan logs, retained artifact-bound receipts. |

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation | Recovery |
|---------|-----------|------------------------|------------------------------|----------|
| Network loss to provider | Missing callback; status poll | Pending/unconfirmed state | Reconcile by authenticated status query | Poll then resolve |
| Provider outage | Provider health signal | Degraded provider state; new effects denied | Existing intents stay reconcilable | Operator contains; resume on recovery |
| Partial write (receipt stored, effect not applied) | Receipt state not `APPLIED` | Pending | Retry applies exactly once keyed by event id | Reconcile |
| Duplicate callback | Unique event id | Nothing new | Retained result acknowledged | None |
| Concurrent identical callbacks | Unique constraint | One winner | Loser reads winner's result | None |
| Lost acknowledgement | Provider retries | Nothing new | Same receipt observed | None |
| Revoked access / disabled profile mid-flow | Effect-time recheck | Event recorded, not applied | Reconcile only | Containment |
| Signature key rotation gap | Spike in rejects | Genuine events rejected | Provider redelivers after key restored | Restore overlap key |
| Budget store down | Store error metric | Conservative cap; no lockout of victims | Atomic after recovery | Restore store |
| Evidence link deleted | Evaluator | Operation shows incomplete | Not applicable | Restore link or re-run evidence |
| Signal pipeline loss | Missing heartbeat | Alert on silence | Not applicable | Restore drain-free logging (LB-26) |

---

## Rollout, Migration & Feature Flags

| Topic | Requirement |
|-------|-------------|
| Release-profile gating | Control prerequisites; no provider callback row is enabled in FIRST_SCHOOL_PORTAL_V1 (`BP-PAYMENT-CALLBACK-001`, `BP-COMMS-PROVIDER-CHANNEL-001` in list C). `BP-OPS-SIGNAL-001` (list A, row 46) consumes the signal rules here. |
| Migration order | Expand: add receipt, contract, counter and evidence tables; ship verification primitive disabled; contract: remove ad hoc provider callback handlers once each provider passes its fixtures. |
| Data import | None. |
| Flags and kill switch | Each provider operation has an enabled flag in the signed profile, default off; disabling blocks new effects and keeps reconciliation. |
| Order of landing | D2 nonactivating contract and chain-evaluator policy, D3 verification primitive, budget and evidence binding, D4 joined operator journey, D5 fixtures, fault injection and mutation. |
| Rollback | Revert routes; receipts stay; counters expire; no data to undo. |
| Calibration | Budget numbers calibrated in staging for a school behind one NAT (LB-34) before any limit is called approved. |

---

## Dependencies, Risks & Open Questions

**Upstream.** Features 51, 53, 56; ADR-007 (artifact binding, proposed); LB-26 telemetry; LB-33/LB-34 calibration; OWNER-PROVIDER-001; LB-08 retention; `GRAPH-SETUP`, `BLUEPRINT-SEMANTICS`.

**Downstream.** Payment, communication and any later provider features; [Feature 52](feature-52-api-cohort-export.md) (export abuse budgets); the release-authority lane (completion chain).

**Owner decisions.** OWNER-PROVIDER-001 and LB-26 (DECIDED, not owner-signed), LB-06, LB-34. Provider contracts for any payment or SMS provider are OPEN and a separate profile.

| # | Risk | Mitigation |
|---|------|------------|
| R-1 | A future provider callback is wired without the primitive | Route-scan test: every public route either is in the closed catalogue or fails |
| R-2 | Fire-and-forget audit drops a callback fact | Receipt committed in the same transaction; audit atomicity requirement |
| R-3 | Budgets tuned too tight for a shared school NAT | Layered keys and staging calibration; fallback cap |
| R-4 | Evidence evaluator is treated as approval | Nonactivating; cannot enable anything; names no approval |
| R-5 | Signals leak personal data | Canary scan and LB-26 field list |

**Current-state inventory (independent review, read from the live repo 2026-10-09).** Provider callbacks exist today outside this contract: Supabase Edge Functions `supabase/functions/mpesa-webhook`, `mtn-webhook`, `airtel-webhook`, `stripe-webhook` and `whatsapp-webhook`, and the backend route `POST /internal/mobile-money/settle` (`MobileMoneySettlementController`, `ServiceRoleBearerGuard`) that the edge functions call. None is in a closed provider-operation catalogue with a versioned contract. Each MUST either be brought under FR-001..FR-005 (raw-byte verification, durable receipt before acknowledgement, account/environment routing) before any profile enables its operation, or stay undeployed/denied; the route-scan test in R-1 MUST enumerate these six entry points by name.

**Open questions.** (Each is now answered in "Decisions applied 2026-10-09" at the end of this section, which governs over any older open label or recommended default here; owner-only items stay open.) (1) Which non-payment callback fixture represents communication (email delivery status from Resend), owner: product owner. (2) Receipt retention (LB-08); recommended default for the counsel proposal: receipts with their digest and allowlisted retained result kept with the financial record they settle, non-financial receipts 13 months, then purged by a bounded job. (3) Final typed code names (LB-11). (4) PATH-GAP for the Google SSO portal page and portal tests. (5) Starting alert thresholds before LB-33 measurement, owner: operations (OWNER-OPS-001); recommended defaults are listed under Observability (Alerts). (6) Whether the existing edge-function webhooks are migrated into NestJS routes or kept as edge functions that only forward verified bytes to a NestJS durable-receipt operation, owner: engineering lead with Feature 76; recommended default: NestJS owns verification and the durable receipt, edge functions are retired once each provider passes its fixtures. (7) Write boundary: no task in `PRODUCT_DEVELOPMENT_TASKS.json` lists `supabase/migrations/**` or `backend/prisma/schema.prisma`, so the tables in Data Model Requirements cannot be delivered inside the current ceilings; owner: engineering lead, before D3; recommended default: add a migration task for this feature.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-MODULE-PATH-WIDEN** (DECIDED). Per-feature module and test paths outside the declared write sets (PATH-GAP items and 'amend graph write paths' questions): audit, academic, gdpr, hr, mentorship, platform, security/maintenance, attendance pages, sync, scripts/, .github/workflows, vercel.json, portal and Flutter test files. How are they admitted? **Decided value:** Same mechanism as STRUCT-CATALOGUE-REBIND but a separate, per-feature GRAPH-TASKS edit; it is NOT covered by the four-glob rebind and must not be reported as done. Each exact path is added to the owning D2-D5 task before that task starts. Defaults per feature where the spec offers an in-boundary alternative: 02 delivers assessment persistence under feature 01's footprint; 35 keeps manifests and bindings as signed content-addressed files (no table); 37 keeps principal/ anchors as shared-contract proof and records BP-BLUEPRINT-0249-R03, 0274-R04 and 0511-REPORT as unverified at module level; 45 hosts mentorship under backend/src/alumni/** until widened; 75 and 85 deliver pure policy and observe-only admission first; 77 wraps the academic/research-projects prototype through the university facade instead of widening into academic/. Paths to add: 01 backend/src/attendance/** and portal attendance pages; 04 lead route and reviewer screens; 07 clinical-* files and backend/src/sync/* (removal of clinic_visits from ALLOWED_SYNC_TABLES stays a feature 57 obligation); 15 backend/src/audit/** and storage modules; 17 backend/src/hr/** and pages/staff; 24 backend/src/academic/** and backend/src/gdpr/**; 33 backend/src/security/** and backend/src/maintenance/**; 36 platform slug/domain/deletion modules; 46 apps/portal/src/pages/alumni/ operator page; 49, 50, 51, 52, 53, 54, 55, 56 the named portal *.test.tsx and one Flutter widget test path per touched screen; 73 portal OAuth/Bearer files; 76 webhook processor, integrations-webhooks controller/service/DTO and the platform probe/SSRF guard; 78 settings/security/platform audit-read code; 80 scripts/, .github/workflows/, vercel.json and Flutter tests (workflow edits keep the protected-path rules).
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-RETENTION** (DECIDED-PENDING-EVIDENCE). Retention and legal-hold periods across 40+ specs (audit facts, operational logs, files, messages, tickets, membership history, reading history, visitor/round/incident evidence, archived tenants, events, receipts, job rows, error reports, signals, outbox payloads, consumed-invitation hashes). **Decided value:** Counsel sets every period in the LB-08 matrix; no retention period is defaulted in code (convention 14) and nothing is collected for real before the matrix exists. Provisional planning targets handed to counsel as the brief: platform audit facts and denial facts referencing restricted domains never shorter than the longest case retention the matrix sets (feature 10); visitor entries and round observations 12 months, incident evidence per matrix with legal hold (feature 33); non-financial provider receipts 13 months, financial receipts kept with the financial record they settle (feature 55); job rows 30 days completed and 90 days failed/blocked/cancelled with payloads nulled at completion (feature 95); backend error reports at most 30 days (LB-26, feature 83); event feed: no promised horizon, full resync beyond the watermark (feature 26); tertiary signal/evidence per feature 85 NFR; archived-tenant deletion after confirmed data return within counsel's period, with backup age-out shorter than the deletion promise or purge-on-request (LB-06-F12, LB-08-RIGHTS-INCIDENT). Every implementation reads the period from a versioned policy row and refuses to purge or to promise retention when the row is absent. Evidence that changes it: counsel's signed matrix (draft 2026-11-13, final 2026-11-27).
- **OPS-ALERTING-THRESHOLDS** (DECIDED-PENDING-EVIDENCE). Alert thresholds and on-call routes introduced by specs (README item 'alert thresholds under OPS-ALERTING-001'): 03, 05, 09, 16, 23, 28, 29, 33, 36, 38, 55, 56, 63, 64, 66, 68, 73, 78, 82, 83, 86, 91, 93, 95, 96. **Decided value:** Adopt each spec's stated recommended default as the provisional threshold, routed through the OPS-ALERTING-001 stack (Checkly plus Pushover default, Better Stack fallback) to the solo on-call owner. Invariant breaches page at a threshold of one and are never tuned away: publication without consent read or public projection without PUBLISHED record (03), double open loan for one copy (23), any job_effect_duplicate_total increment (95), any admission without a capability owner or impersonation row without expires_at (82), any committed audit-write failure (03). Age/ratio alerts start at the spec defaults (for example 09: 1 h/24 h indeterminate, 10 min outbox, 2 school days untriaged; 56: provider-effect indeterminate ticket 15 min, page 4 h, payment-class 1 h; 95: pending > 10 min, 3 lease losses in 1 h, lag > 2x interval; 96: accept failures > 5 per invitation per hour or 3x trailing rate; 82: cross-scope denials > 5x trailing 7-day hourly mean, minimum 20/h; 28: > 20 denials per class in 15 min or 3x median after a generation change; 38: open uncertain handover 10 min; 63: stale cue 5 school days; 91: conflicted component 10 school days as a rule value). Evidence that changes it: alert volume and false-positive rate over staging and the 28-day observation window (only age/ratio thresholds may move; invariant pages stay at one).
- **LB-11** (DECIDED). Error/identifier registry freeze and final typed code names (25 Q1, 41 c, 51 Q1, 54 Q2, 55 Q3, 56 Q2, 94 Q2). **Decided value:** Freeze the LB-11 registry skeleton at TRUST-R1 (2026-10-30) for list A operations: one registry in backend/src/common/errors/error-codes.ts, DOMAIN.CATEGORY.SPECIFIC names, statuses only from ERROR_STATUS_MAP, VALIDATION.FIELD_REQUIRED and VALIDATION.FIELD_INVALID reused, each entry with retryability and a reconcile instruction. Every SCREAMING_SNAKE or two-part code in a feature spec is a working label that feature 53 registers in that form when the operation is admitted; WORKFLOW.* codes (94) join the same registry, not a second one. Envelope field names follow API_DESIGN_SPEC identifiers (catalogue_operation_id, intent_id, request_id, idempotency_key, effect_id). Generated TypeScript and Dart projections are the only client source.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-55-1** (DECIDED). Which non-payment callback fixture represents communication? **Decided value:** Resend delivery-status webhooks, the only provider in release 1, verified on raw bytes with a durable receipt before acknowledgement.
- **O-55-6** (DECIDED). Existing edge-function webhooks (mpesa, mtn, airtel, stripe, whatsapp) and POST /internal/mobile-money/settle. **Decided value:** NestJS owns raw-byte verification and the durable receipt; no edge function is deployed to the new projects (LB-31 amendment 2) and the settle route is absent from the release build; each provider path is rebuilt under FR-001..FR-005 only when a profile admits it; the route-scan test enumerates the six entry points by name.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

| Layer | What this feature requires |
|-------|----------------------------|
| Unit | Signature verifier (canonical bytes, constant-time compare), replay window, nonce store, routing resolver, budget key composer, completion-chain evaluator. |
| Integration (real PostgreSQL) | Receipt unique constraint, durable-before-ack ordering, atomic counters across parallel clients, tenant-scoped reconciliation reads. |
| Fault injection | Kill before receipt (no success ack) and after receipt (retry sees same event). |
| Contract (OpenAPI / generated clients) | Callback routes documented as provider-authenticated; DTOs for reconcile and evidence; freshness green. |
| End-to-end (Playwright) | Operator reconcile flow. Not anchorable (PATH-GAP; D4 lists only `GoogleSSOSetup.tsx` for the portal). |
| Device (Flutter integration) | None. |
| Load / performance | 200 users behind one address and a victim-naming attacker; ack latency under provider timeout. |
| Security | Wrong bytes/key/account/environment/routing/replay for payment and non-payment fixtures; victim lockout; amplification; canary scan of logs and signals. |
| Mutation proof | Revert raw-byte verification, replay window, durable-before-ack, atomic quota, artifact binding, chain evaluator; each fails an anchor. |

**Gates that must pass:** backend tests with coverage 99/99/99/81, `tsc --noEmit`, lint 0/0, god-file caps (services at most 200 lines, controllers at most 150), `openapi-freshness`, `bash scripts/ci-local-gates.sh`, semgrep ratchet (rule: a controller route marked `@Public()` must also carry a provider-authentication guard or be in the closed bootstrap list), canonical battery (`docker info` first, then `node scripts/canonical-backend-verification.mjs run` and `check`). Edge functions: `bash scripts/test-edge-functions.sh supabase/functions/<fn>/<test>.ts` only if an edge callback source is touched (none deployed in R1).

---

## DevSecOps & Supply Chain

| STRIDE | Threat and control |
|--------|--------------------|
| Spoofing | Provider authentication on raw bytes; key id; account/environment routing. |
| Tampering | Raw-byte digest; body-mutation detection; unique event id. |
| Repudiation | Durable receipts and audit facts; provider event ids retained. |
| Information disclosure | Receipts hold digest and minimal result; signals redacted; non-revealing rejections. |
| Denial of service | Layered budgets; no victim/NAT lockout; bounded amplification. |
| Elevation of privilege | Reconcile cannot initiate; public metadata is not authority; closed catalogue class for public callbacks. |

**OWASP mapping.** API Top 10: API2 Broken Authentication (provider auth), API4 Unrestricted Resource Consumption (budgets), API6 Sensitive Business Flows, API7 SSRF (test-connection actions: keep `common/ssrf-guard`), API10 Unsafe Consumption of APIs. ASVS V13 (API and web service), V7 (logging), V11.

**SAST/DAST/semgrep.** Rules: no `fire-and-forget` async call before a webhook response (no un-awaited promise in a callback handler); `@Public()` routes need a documented authenticator; no logging of `req.body` or `req.headers` in integration code. Count never above `.semgrep-baseline`. DAST: signature fuzzing and replay in staging (LB-34).

**Secrets.** Provider signing secrets and API keys stay in the Vercel secret store, per environment and per consumer, rotated with overlap; credentials saved through `save-credentials.dto` are encrypted at rest (existing credentials service) and never echoed. **Dependencies.** No new dependency expected; any crypto library change is reviewed. **SBOM / signed release.** The provider operation contracts are part of the artifact and the signed release decision (ADR-007, proposed). **Least privilege.** The callback route uses a database role limited to the receipt tables and the narrow apply path.

---

## Code Quality & Consistency

- **Layering.** callback controller (thin, raw body) -> verifier helper -> receipt service -> provider-specific apply handler (in the provider feature); budgets as a guard plus a storage helper; evidence evaluator as a pure helper in `common/` and recorded by `audit`.
- **Error envelope.** One non-revealing typed rejection for callbacks; typed budget outcome (`RATE.BUDGET.EXCEEDED`) with a retry-after.
- **Reuse.** Existing: `integrations/*`, `audit/*`, `common/guards/app-throttler.guard.ts`, `common/ssrf-guard.ts`, `common/monitoring/sentry*.ts`, `common/interceptors/logging.interceptor.ts`, `common/pii-mask.util.ts`, `common/guards/release-admission.guard.ts`.
- **Naming.** `provider-callback-*.helper.ts`, `abuse-budget-*.ts`; operations named by catalogue id once assigned.
- **File-size caps.** Services at most 200 lines, controllers at most 150; `integrations.service.ts` and `integrations-management.service.ts` must not grow, extract.
- **Generated code.** Untouched; OpenAPI regenerated through pinned scripts.
- **Consistency with siblings.** Idempotency vocabulary from [Feature 56](feature-56-api-replay.md); DTO style from [Feature 53](feature-53-api-dto-errors.md); artifact vocabulary from [Feature 52](feature-52-api-cohort-export.md).

---

## UX Content, Design System & Accessibility

- **Components.** Portal (MUI v7): `DataGrid`-free MUI `Table` with `TableSortLabel`, `Chip` with text, `Alert`, `Dialog` for reconcile with a required reason; no Tailwind. Native: none.
- **Information architecture.** Integrations live under platform/admin settings; reconciliation under the integration it belongs to; evidence view under audit/operations.
- **Copy.** "Waiting for confirmation from the provider." "This event was received but not applied. A reviewer must reconcile it." Never expose signatures, raw bodies or account numbers.
- **Localisation and RTL.** Keyed copy, English only in V1; tables use logical alignment for RTL readiness.
- **Responsive and low bandwidth.** Pages of at most 100 rows, server-side sort; no auto-refresh polling faster than the class threshold.
- **WCAG 2.2 AA checks.** Table semantics with headers, keyboard sort and row actions, status as text plus icon, dialog focus trap, 4.5:1 contrast, 24 CSS px targets, live-region result announcement. Tested with axe and screen reader; automated UI anchors wait on PATH-GAP.

---

## Compliance & Data Governance

| Topic | Position |
|-------|----------|
| Data classes and minimisation | Callbacks may carry payer name, phone, amount and reference; store a digest and the minimum result; mobile-money and card data are not collected in V1. |
| Lawful basis and consent | Per provider and purpose (LB-08, OPEN); communication providers need recipient consent rules not decided for V1. |
| Retention and deletion | Receipts per LB-08; counters expire with window; signals one day; evidence links with the release record. |
| Subject access / export | Receipts are operational; rights requests handled manually through the school in V1 (counsel). |
| Cross-border transfer | Email via Resend is the only subprocessor in V1 (counsel review pending); future providers need a transfer analysis before enablement. |
| Processor obligations | Provider as processor or controller per contract; recorded in the provider operation contract. |
| Audit trail | Append-only receipts and facts; disclosure of any retained payer data audited. |
| Links | LB-08, LB-26, OWNER-PROVIDER-001, LB-34. |

---

## Documentation & Support

- **API documentation.** Swagger for operator routes; a provider-callback contract template (bytes, key, window, routing, acknowledgement) in `docs/architecture/specs/API_DESIGN_SPEC.md`; callback routes documented as provider-authenticated.
- **Guides.** "Adding a provider callback operation" checklist; "Reading the operation evidence chain" for reviewers.
- **Runbooks.** Callback failures, reconciliation backlog, provider disabled mid-flight, shared-NAT false positives, key rotation.
- **Release notes.** State that no provider callback is enabled in release 1.
- **Training and support.** Operator training on reconcile-and-contain; support never replays a callback manually.

---

## Blueprint Reconciliation

BLUEPRINT.md spans behind this feature: 14.10 "Providers and webhooks" (`BP-CAND-0411` span `BP-SPAN-0642`, line 3263, and `BP-CAND-0412` span `BP-SPAN-0643`, line 3269, both folded into `BP-BLUEPRINT-0411-PROVIDER-CALLBACK-001`) and 14.11 "Abuse, observability and conformance" (`BP-CAND-0413` span `BP-SPAN-0645`, line 3277, also span `BP-SPAN-0683`, line 3486; `BP-CAND-0414` span `BP-SPAN-0646`, line 3283; `BP-CAND-0415` span `BP-SPAN-0647`, line 3290). All candidates are `ACCEPTED`; the requirements are `APPROVED_REQUIREMENT` under `FULL_SCOPE_PROPOSAL_UNAPPROVED` with all twelve profile cells `PENDING`.

| # | Blueprint statement | Counter-evidence or conflicting source | Resolution |
|---|---------------------|----------------------------------------|------------|
| 1 | "Each provider operation has an accepted contract for canonical request/signature bytes ..." | No provider callback is admitted in release 1 (OWNER-PROVIDER-001 Option A; payment and comms rows disabled) | RESOLVED as a nonactivating specification; proof uses separate payment and non-payment fixtures, not live providers |
| 2 | "The handler durably records/reconciles the provider event before returning the provider-appropriate acknowledgement" | `financial-mpesa-persist.helper.ts` and `finance/subscription-mpesa-provider.helper.ts` exist and must be checked against this rule; `AuditService.log` is explicitly fire-and-forget | OPEN, owner: the provider and finance features; disabled in V1; recorded as a precondition for any profile that enables a callback (decision OWNER-PROVIDER-001 follow-up) |
| 3 | "Layered durable budgets ... Shared NAT/carrier traffic and a target identifier cannot be easy denial-of-service levers" | `AppThrottlerGuard` meters per authenticated user, but anonymous routes fall back to client IP (a school NAT shares one budget) and defaults are uncalibrated | OPEN, decision LB-34 (calibration) and FIRST_SCHOOL_PORTAL_V1 section 9; the key-composition requirement (FR-007) is specified now |
| 4 | "Production signals cover user outcome ... provider state with redaction, bounded cardinality, owner and runbook" | LB-26/J-C13 limits V1 signals to Vercel logs/metrics (one day), scrubbed backend Sentry after a canary test, and synthetic probes; no PostHog, no portal Sentry | RESOLVED in favor of LB-26: signals use only those channels; `BP-OPS-SIGNAL-001` (list A) consumes them |
| 5 | `BP-AUDIT-ATOMICITY-001`: protected mutation and its audit fact commit together; sensitive disclosure fails before disclosure if the receipt cannot be retained | `AuditService.log` is documented as fire-and-forget ("a dropped audit row is tolerable"); `logAwait` awaits the write but swallows database failures, so neither meets the atomic rule | OPEN, owner: audit features; callback receipts are not audit-only and commit in their own transaction (FR-004) |
| 6 | "An operation is not complete because its controller returns 200" | Task completion in the graph creates no approval (plan statement) | RESOLVED: the evaluator is deterministic and nonactivating (FR-012, FR-013) |
| 7 | Artifact binding: evidence must bind to the exact artifact | Owner decision J-C18: evidence identity is the git tree hash plus the catalogue digest | RESOLVED in favor of J-C18 |
| 8 | D4 lists `apps/portal/src/pages/integrations/GoogleSSOSetup.tsx` | OAuth is disabled in V1 (list C: `BP-IDENTITY-OAUTH-001`); no portal test path is declared | OPEN: PATH-GAP, owner: graph catalogue reconciliation; the page must be absent or denied in the V1 build |

No contradiction with FIRST_SCHOOL_PORTAL_V1 (providers none except email; telemetry per LB-26). Neighbouring existing cases: `integrations-test.service.spec.ts`, `integrations-credentials.service.spec.ts`, `audit.service.spec.ts`, `common/guards/app-throttler.guard.spec.ts`, `common/monitoring/sentry*.spec.ts`.

---

## Acceptance Criteria (Gherkin)

### US-55.1 — A provider callback is authentic, routed and durably received before it is acknowledged

#### Scenario: Payment and non-payment callbacks under separate fixtures (BP-BLUEPRINT-0411-PROVIDER-CALLBACK-AC-001; requirement BP-BLUEPRINT-0411-PROVIDER-CALLBACK-001)
*   **Given** an admitted payment callback fixture and an admitted non-payment (communication) callback fixture, each with its own contract
*   **When** I send a callback with wrong signed bytes, key, account, environment or routing
*   **And** I send one with an invalid replay
*   **And** I send a legitimately authenticated duplicate
*   **And** I crash the handler before the durable receipt
*   **And** I retry after the durable receipt
*   **Then** wrong bytes, key, account, environment, routing or invalid replay is denied before durable acceptance
*   **And** the authenticated duplicate is acknowledged with its retained idempotent result and no second effect
*   **And** a crash before the durable receipt yields no success acknowledgement
*   **And** a retry after the durable receipt observes the same event and outcome

### US-55.2 — Abuse budgets without self-inflicted denial of service

#### Scenario: Many legitimate users behind one NAT and an attacker naming a victim (BP-BLUEPRINT-0413-AC-001; requirement BP-BLUEPRINT-0413-001)
*   **Given** many legitimate users sharing one carrier or school NAT address
*   **And** an attacker repeatedly naming one victim account
*   **When** both populations use the public and authentication routes
*   **Then** amplification (mail and provider calls) is bounded per target and per operation
*   **And** the victim is not indiscriminately locked out
*   **And** the shared network is not indiscriminately locked out

### US-55.3 — Evidence is bound to the exact artifact and to authorization mutations

#### Scenario: Authorization mutation or artifact binding removed from operation evidence (BP-BLUEPRINT-0414-AC-001; requirement BP-BLUEPRINT-0414-001)
*   **Given** an operation whose ordinary controller tests pass
*   **When** I remove an authorization mutation from its evidence
*   **And** separately I remove its current artifact binding
*   **Then** acceptance of the operation remains incomplete in each case
*   **And** ordinary controller tests passing does not complete it

### US-55.4 — Completion requires the whole outcome-to-recovery chain

#### Scenario: Production signal or recovery link deleted from a passing trace (BP-BLUEPRINT-0415-AC-001; requirement BP-BLUEPRINT-0415-001)
*   **Given** a passing operation with a full outcome-to-recovery trace
*   **When** I delete only its production signal
*   **And** separately only its recovery link
*   **Then** the operation cannot be declared complete in either case

---

## Test Coverage Map

One row per ac_map entry of every graph task. Anchors are the graph grammar; the same list is in `features/anchors/BPB-API-PROVIDER-OBSERVABILITY.json`. D1 is a specification task and uses only `SPEC-CASE requirement-trace`. D2 and D5 use the new files `backend/src/common/graph-api-provider-observability-policy-helper.spec.ts` and `backend/src/common/graph-api-provider-observability-acceptance.spec.ts`; D3 and D4 use files declared in their write paths. Portal and Flutter UI files in the D4 write paths declare no test file, so no UI-level anchor can be assigned (see Out of Scope and Blueprint Reconciliation, item PATH-GAP).

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| Payment and non-payment callbacks under separate fixtures | D1 | `BP-BLUEPRINT-0411-PROVIDER-CALLBACK-001` | `BP-BLUEPRINT-0411-PROVIDER-CALLBACK-AC-001` | `SPEC-CASE requirement-trace` |
| Many legitimate users behind one NAT and an attacker naming a victim | D1 | `BP-BLUEPRINT-0413-001` | `BP-BLUEPRINT-0413-AC-001` | `SPEC-CASE requirement-trace` |
| Authorization mutation or artifact binding removed from operation evidence | D1 | `BP-BLUEPRINT-0414-001` | `BP-BLUEPRINT-0414-AC-001` | `SPEC-CASE requirement-trace` |
| Production signal or recovery link deleted from a passing trace | D1 | `BP-BLUEPRINT-0415-001` | `BP-BLUEPRINT-0415-AC-001` | `SPEC-CASE requirement-trace` |
| Payment and non-payment callbacks under separate fixtures | D2 | `BP-BLUEPRINT-0411-PROVIDER-CALLBACK-001` | `BP-BLUEPRINT-0411-PROVIDER-CALLBACK-AC-001` | `JEST-CASE backend/src/common/graph-api-provider-observability-policy-helper.spec.ts::BPB-API-PROVIDER-OBSERVABILITY policy input BP-BLUEPRINT-0411-PROVIDER-CALLBACK-AC-001 declares a provider callback contract with canonical bytes, key rotation, replay window, routing and acknowledgement` |
| Many legitimate users behind one NAT and an attacker naming a victim | D2 | `BP-BLUEPRINT-0413-001` | `BP-BLUEPRINT-0413-AC-001` | `JEST-CASE backend/src/common/graph-api-provider-observability-policy-helper.spec.ts::BPB-API-PROVIDER-OBSERVABILITY policy input BP-BLUEPRINT-0413-AC-001 composes budget keys from origin, principal, tenant, operation and opaque identifier without a victim lock` |
| Authorization mutation or artifact binding removed from operation evidence | D2 | `BP-BLUEPRINT-0414-001` | `BP-BLUEPRINT-0414-AC-001` | `JEST-CASE backend/src/common/graph-api-provider-observability-policy-helper.spec.ts::BPB-API-PROVIDER-OBSERVABILITY policy input BP-BLUEPRINT-0414-AC-001 marks an operation incomplete when an authorization mutation or the current artifact binding is absent` |
| Production signal or recovery link deleted from a passing trace | D2 | `BP-BLUEPRINT-0415-001` | `BP-BLUEPRINT-0415-AC-001` | `JEST-CASE backend/src/common/graph-api-provider-observability-policy-helper.spec.ts::BPB-API-PROVIDER-OBSERVABILITY policy input BP-BLUEPRINT-0415-AC-001 evaluates the chain of requirement, acceptance, decision, implementation, evidence, signal and recovery` |
| Payment and non-payment callbacks under separate fixtures | D3 | `BP-BLUEPRINT-0411-PROVIDER-CALLBACK-001` | `BP-BLUEPRINT-0411-PROVIDER-CALLBACK-AC-001` | `JEST-CASE backend/src/integrations/integrations.controller.spec.ts::BPB-API-PROVIDER-OBSERVABILITY primitive BP-BLUEPRINT-0411-PROVIDER-CALLBACK-AC-001 denies wrong bytes, key, account, environment, routing and invalid replay before durable acceptance and acknowledges a duplicate with its retained result` |
| Many legitimate users behind one NAT and an attacker naming a victim | D3 | `BP-BLUEPRINT-0413-001` | `BP-BLUEPRINT-0413-AC-001` | `JEST-CASE backend/src/integrations/integrations-test.service.spec.ts::BPB-API-PROVIDER-OBSERVABILITY primitive BP-BLUEPRINT-0413-AC-001 bounds provider test actions per target and per operation without locking the victim or the shared origin` |
| Authorization mutation or artifact binding removed from operation evidence | D3 | `BP-BLUEPRINT-0414-001` | `BP-BLUEPRINT-0414-AC-001` | `JEST-CASE backend/src/audit/audit.service.spec.ts::BPB-API-PROVIDER-OBSERVABILITY primitive BP-BLUEPRINT-0414-AC-001 keeps acceptance incomplete when an authorization mutation or the artifact binding is removed from operation evidence` |
| Production signal or recovery link deleted from a passing trace | D3 | `BP-BLUEPRINT-0415-001` | `BP-BLUEPRINT-0415-AC-001` | `JEST-CASE backend/src/audit/audit.service.spec.ts::BPB-API-PROVIDER-OBSERVABILITY primitive BP-BLUEPRINT-0415-AC-001 refuses completion when only the production signal or only the recovery link is missing` |
| Payment and non-payment callbacks under separate fixtures | D4 | `BP-BLUEPRINT-0411-PROVIDER-CALLBACK-001` | `BP-BLUEPRINT-0411-PROVIDER-CALLBACK-AC-001` | `JEST-CASE backend/src/integrations/integrations-management.controller.spec.ts::BPB-API-PROVIDER-OBSERVABILITY journey BP-BLUEPRINT-0411-PROVIDER-CALLBACK-AC-001 a crash before the durable receipt gives no success acknowledgement and a retry after it observes the same event` |
| Many legitimate users behind one NAT and an attacker naming a victim | D4 | `BP-BLUEPRINT-0413-001` | `BP-BLUEPRINT-0413-AC-001` | `JEST-CASE backend/src/audit/audit.controller.spec.ts::BPB-API-PROVIDER-OBSERVABILITY journey BP-BLUEPRINT-0413-AC-001 many legitimate users behind one address keep working while an attacker naming a victim is limited alone` |
| Authorization mutation or artifact binding removed from operation evidence | D4 | `BP-BLUEPRINT-0414-001` | `BP-BLUEPRINT-0414-AC-001` | `JEST-CASE backend/src/audit/audit.controller.spec.ts::BPB-API-PROVIDER-OBSERVABILITY journey BP-BLUEPRINT-0414-AC-001 the operation evidence view reports an operation incomplete when its artifact binding is stale` |
| Production signal or recovery link deleted from a passing trace | D4 | `BP-BLUEPRINT-0415-001` | `BP-BLUEPRINT-0415-AC-001` | `JEST-CASE backend/src/audit/audit.module.spec.ts::BPB-API-PROVIDER-OBSERVABILITY journey BP-BLUEPRINT-0415-AC-001 completion is computed only by the deterministic evaluator and never by a controller response` |
| Payment and non-payment callbacks under separate fixtures | D5 | `BP-BLUEPRINT-0411-PROVIDER-CALLBACK-001` | `BP-BLUEPRINT-0411-PROVIDER-CALLBACK-AC-001` | `JEST-CASE backend/src/common/graph-api-provider-observability-acceptance.spec.ts::BPB-API-PROVIDER-OBSERVABILITY acceptance BP-BLUEPRINT-0411-PROVIDER-CALLBACK-AC-001 payment and non-payment fixtures deny every wrong-signature variant before durable acceptance and apply a duplicate once` |
| Many legitimate users behind one NAT and an attacker naming a victim | D5 | `BP-BLUEPRINT-0413-001` | `BP-BLUEPRINT-0413-AC-001` | `JEST-CASE backend/src/common/graph-api-provider-observability-acceptance.spec.ts::BPB-API-PROVIDER-OBSERVABILITY acceptance BP-BLUEPRINT-0413-AC-001 200 users behind one address and a victim-naming attacker keep legitimate success and bound amplification` |
| Authorization mutation or artifact binding removed from operation evidence | D5 | `BP-BLUEPRINT-0414-001` | `BP-BLUEPRINT-0414-AC-001` | `JEST-CASE backend/src/common/graph-api-provider-observability-acceptance.spec.ts::BPB-API-PROVIDER-OBSERVABILITY acceptance BP-BLUEPRINT-0414-AC-001 removing an authorization mutation or the artifact binding leaves acceptance incomplete even when controller tests pass` |
| Production signal or recovery link deleted from a passing trace | D5 | `BP-BLUEPRINT-0415-001` | `BP-BLUEPRINT-0415-AC-001` | `JEST-CASE backend/src/common/graph-api-provider-observability-acceptance.spec.ts::BPB-API-PROVIDER-OBSERVABILITY acceptance BP-BLUEPRINT-0415-AC-001 deleting only the production signal or only the recovery link refuses completion and no signal carries personal data` |

**Existing cases reused (verified present in the live repository when this spec was written):**

- none; every D3/D4 anchor names a new case to be added to a declared spec file

All other anchors are new cases to be written; the existing neighbours that cover part of the behavior are cited in the Blueprint Reconciliation section.

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement feature 55 from @features/feature-55-api-provider-observability.md on branch `feature/55-api-provider-observability`.

Work layer by layer in graph order: D2 policy-input boundary (nonactivating), D3 server primitives, D4 joined journey, D5 acceptance. Do not start a phase before its predecessor evidence exists.
Map every Gherkin scenario to its anchors in the Test Coverage Map and in features/anchors/BPB-API-PROVIDER-OBSERVABILITY.json; every anchor must exist and pass in its canonical check. Reuse the existing cases listed there.
Respect CLAUDE.md: tenant plus school/resource predicates inside the query, DTO validation, OpenAPI regeneration, MUI on web, Flutter native, no direct Supabase calls from clients, no new feature activation without a signed release profile.

Do not implement behavior not in this spec. Anything marked OPEN stays denied or disabled until its decision id is answered.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-API-PROVIDER-OBSERVABILITY.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-API-PROVIDER-OBSERVABILITY`: `backend/src/audit/api-provider-observability.controller.ts`, `backend/src/audit/api-provider-observability.helper.ts`, `backend/src/audit/dto/api-provider-observability.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] every FR (FR-001 to FR-018) is satisfied and every Success Criterion (SC-001 to SC-007) is met, with retained evidence
- [ ] mutation proof (revert, watch fail, restore, watch pass) is retained for each control named in the Success Criteria
- [ ] every OPEN item has a recorded decision id or stays denied/disabled; nothing here is claimed ENABLED or released
- [ ] no provider callback is enabled in the V1 build, signals use only the LB-26 channels, and abuse-budget numbers are cited as provisional until LB-34 calibration
- [ ] the route-scan test enumerates the six existing callback entry points (five edge webhooks plus `POST /internal/mobile-money/settle`) and fails if any is reachable in a profile that has not admitted its operation
- [ ] two tenants with different provider accounts sending the same provider event id each get their own receipt (uniqueness includes account and environment), proven by an integration test against real PostgreSQL

---

## Out of Scope

- Enabling any payment, SMS, WhatsApp, push or other provider callback in release 1 — OWNER-PROVIDER-001 Option A (email only); `BP-PAYMENT-CALLBACK-001` and `BP-COMMS-PROVIDER-CHANNEL-001` stay disabled.
- Provider-specific contract values (M-Pesa, MTN MoMo, Airtel Money, Stripe, SMS gateways) — provider features; named providers are candidates, not availability claims.
- Product analytics, session replay and portal error reporting — kept off by LB-26 (`BP-ANALYTICS-EVENT-001`, `BP-SESSION-REPLAY-CAPTURE-001`).
- Auth-route rate limits for login and recovery ceremonies as such — auth-ceremony features; this feature defines the budget key discipline they must follow.
- The release manifest, ADR-007 acceptance and the signing of evidence — release-authority lane.
- Idempotency semantics — [Feature 56](feature-56-api-replay.md); credential intake — [Feature 51](feature-51-api-authority.md); export and search budgets in detail — [Feature 52](feature-52-api-cohort-export.md).
- Google SSO setup page behavior (OAuth is disabled in V1) and portal test files (PATH-GAP).
- Any activation or release claim.
- Provider webhook delivery, money, messaging and identity operation separation and data exchange — [Feature 76](feature-76-provider-webhook-delivery.md), [Feature 75](feature-75-provider-money-messages-identity.md), [Feature 74](feature-74-provider-data-exchange.md); privacy rights and bounded telemetry — [Feature 83](feature-83-security-privacy-telemetry.md); security audit — [Feature 78](feature-78-security-audit.md).

---

## Release Status

| Row / control | Status |
|---------------|--------|
| `BP-BLUEPRINT-0411-PROVIDER-CALLBACK-001`, `-0413-001`, `-0414-001`, `-0415-001` (control prerequisites) | Referenced controls; not enabled rows. All twelve profile cells `PENDING`; wait on LB-06 and owner approval. `BP-INT-PROVIDER-001` is a referenced control prerequisite. |
| `BP-OPS-SIGNAL-001` (list A, row 46) | Proposed ENABLED in V1; consumes the signal rules (redaction, bounded cardinality, owner, runbook) of this feature; telemetry stance per LB-26. |
| `BP-PAYMENT-CALLBACK-001`, `BP-COMMS-PROVIDER-CHANNEL-001` | Disabled (list C); post-launch, behind a separate profile and provider evidence. |
| Budget numbers | Provisional until LB-33/LB-34 calibration for a school behind one NAT. |
| Evidence binding (tree hash plus catalogue digest) | Waiting on ADR-007 and the release-authority lane. |

**Activation blockers from the register (generated).** 4 of the 4 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only when all three parts below hold on the exact artifact; this document alone produces none of them.

### 1. Specification integrity

Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:

- Requirement text is `BP-BLUEPRINT-0411-PROVIDER-CALLBACK-001`, `-0413-001`, `-0414-001`, `-0415-001`; BLUEPRINT.md 14.10 and 14.11 spans `BP-SPAN-0642` to `BP-SPAN-0647` (and `BP-SPAN-0683`) are quoted.
- It agrees with OWNER-PROVIDER-001 (email only), LB-26 and J-C12/J-C13 (telemetry stance), J-C18 (evidence identity) and FIRST_SCHOOL_PORTAL_V1 (providers none; list A row `BP-OPS-SIGNAL-001`).
- The starting point was checked against code: `AppThrottlerGuard`, `AuditService.log` (fire-and-forget), integrations settings/credentials/test services, M-Pesa helpers in `financial/` and `finance/`.

Evidence that would prove it wrong (falsifiers):

- A forged, misrouted or replayed callback that reaches durable acceptance falsifies FR-001 to FR-003.
- An acknowledgement sent before the durable receipt, or a duplicate producing a second effect, falsifies FR-004 and FR-005.
- Legitimate users behind one address being blocked, or a victim locked out by an attacker, falsifies FR-007.
- An operation reported complete with a missing mutation, artifact binding, production signal or recovery link falsifies FR-010 and FR-013.
- A signal containing a token, IP, email, payload or exception text falsifies FR-011.

### 2. Implementation conformance

Chain per requirement (requirement, acceptance criterion, decision, implementation boundary, independent evidence, production signal, recovery control). Signal, recovery and verification wording is taken from the graph plan for `PRODUCT-D1-BPB-API-PROVIDER-OBSERVABILITY`:

- **Production signal (plan):** callback_auth_denied, quota_conflict, audit_commit_failure and provider_reconciliation_age
- **Recovery control (plan):** Contain only affected provider operations; preserve authentic event/intent evidence, repair durable audit and reconcile before retrying effects.
- **Verification recipe (plan):** Use wrong-account/raw-signature/replayed callbacks, quota races and audit failure; assert durable safe acknowledgement, no unintended effect, actionable signal and a complete operation-to-recovery trace.

| Requirement | Acceptance criteria | Decision | Implementation boundary | Independent evidence |
|-------------|---------------------|----------|-------------------------|----------------------|
| `BP-BLUEPRINT-0411-PROVIDER-CALLBACK-001` | `BP-BLUEPRINT-0411-PROVIDER-CALLBACK-AC-001` | `DECISION::BP-BLUEPRINT-0411-PROVIDER-CALLBACK-001` | `backend/src/integrations/**` (callback contract, verification primitive, budgets) and `backend/src/audit/**` (evidence binding, completion evaluator) | `backend/src/common/graph-api-provider-observability-acceptance.spec.ts`; D2 `backend/src/common/graph-api-provider-observability-policy-helper.spec.ts`; D3/D4 cases above |
| `BP-BLUEPRINT-0413-001` | `BP-BLUEPRINT-0413-AC-001` | `DECISION::BP-BLUEPRINT-0413-001` | `backend/src/integrations/**` (callback contract, verification primitive, budgets) and `backend/src/audit/**` (evidence binding, completion evaluator) | `backend/src/common/graph-api-provider-observability-acceptance.spec.ts`; D2 `backend/src/common/graph-api-provider-observability-policy-helper.spec.ts`; D3/D4 cases above |
| `BP-BLUEPRINT-0414-001` | `BP-BLUEPRINT-0414-AC-001` | `DECISION::BP-BLUEPRINT-0414-001` | `backend/src/integrations/**` (callback contract, verification primitive, budgets) and `backend/src/audit/**` (evidence binding, completion evaluator) | `backend/src/common/graph-api-provider-observability-acceptance.spec.ts`; D2 `backend/src/common/graph-api-provider-observability-policy-helper.spec.ts`; D3/D4 cases above |
| `BP-BLUEPRINT-0415-001` | `BP-BLUEPRINT-0415-AC-001` | `DECISION::BP-BLUEPRINT-0415-001` | `backend/src/integrations/**` (callback contract, verification primitive, budgets) and `backend/src/audit/**` (evidence binding, completion evaluator) | `backend/src/common/graph-api-provider-observability-acceptance.spec.ts`; D2 `backend/src/common/graph-api-provider-observability-policy-helper.spec.ts`; D3/D4 cases above |

**Detect, contain, reverse.**

- **Detect.** `provider_callback_total` by outcome, acknowledgement latency, `reconciliation_age_seconds`, `abuse_budget_denied_total`, evidence-incomplete count at build time, canary scan.
- **Contain.** Per-provider enabled flag in the signed profile (default off); disabling blocks new effects but keeps reconciliation; conservative per-origin cap if the quota store fails.
- **Reverse.** Revert routes; receipts stay; counters expire; budget changes roll back as versioned configuration.

### 3. Completion path

| State | What makes it true for this feature |
|-------|-------------------------------------|
| IMPLEMENTED | Every D2 to D5 anchor in `features/anchors/BPB-API-PROVIDER-OBSERVABILITY.json` is written and the code has landed through short-lived `feature/55-*` branches into `dev` by pull request; D2 first, then D3, D4 and D5, each from current `dev`. |
| VERIFIED | Every anchor passes in its canonical check on the exact tree: backend battery run then check (Docker daemon verified first), coverage gate 99/99/99/81, `tsc --noEmit`, lint, OpenAPI freshness, the semgrep ratchet, and the retained revert-fail-restore-pass mutation log for each guard named in the Success Criteria. |
| CODE-CONVERGED | The frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H are valid (MASTERPIECE_WORKFLOW); the sweep counter proves this state only. |
| RELEASE-READY | Exact artifact bound to evidence (tree hash plus catalogue digest), fixtures for payment and non-payment callbacks green, fault-injection run green, budgets calibrated for a school behind one NAT (LB-34), telemetry configured per LB-26 with the Sentry canary test passed or `SENTRY_DSN` unset, runbooks present. |
| PRODUCTION-COMPLETE | Reached with `BP-OPS-SIGNAL-001` in the first production release: signals healthy and canary-free through the observation window, no provider callback enabled in release 1, and every follow-up owned. A provider callback row reaches this state only in a later profile. |

**Owned follow-ups and FIXED-NOT-LIVE.** Nothing here may be called FIXED-NOT-LIVE without a named owner action:

- Telemetry configuration and canary test (LB-26): owner Milton Adina; Sentry stays unset until the canary passes.
- Budget calibration (LB-33, LB-34) and receipt retention (LB-08): owner with counsel.
- Fire-and-forget audit replacement (`BP-AUDIT-ATOMICITY-001`): audit features; FIXED-NOT-LIVE for any callback until closed.
- ADR-007 acceptance for artifact binding: release-authority lane (TRUST-R1/R2).

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

## PROVISIONAL 2026-12-31: platform request telemetry (J056)

`BP-OPS-SIGNAL-001` operator observability; this section is pending the owner and names no new invariant clause. The measure is deliberately small: counts, server-error counts and handler latency of signed-in tenant requests. It holds no principal, address, parameter, query or body.

- **AC-J056-1 (store):** every request of a session with a tenant that reaches a handler adds to one durable row per tenant, UTC hour, method and route template (`platform_request_telemetry`): request count, server-error (status 500 or above) count, total and maximum latency. The addition is one atomic statement, so instances cannot overwrite each other. A request with no tenant, or with no matched route, is not recorded. A failed write never changes the response.
- **AC-J056-2 (read):** `GET /platform/performance` answers the last 24 hours from that store only, never from a process-local counter: totals, per-hour and per-route figures (at most 100 routes, with a truncation flag). A figure with no sample is `null`, not zero latency. Uptime and latency percentiles are not measured and are not answered.
- **AC-J056-3 (admission, CTO default 23, PROVISIONAL):** platform performance is one platform duty, `ops.platform_performance.read`: a signed operator roster entry naming exactly that duty plus a live `platform_operator` grant (feature 30 FR-091, FR-094). A role label, the grant without the entry, an entry naming another duty, a revoked grant, a tenant principal and a support session are refused. As every operator read, it admits only the roster recorded as the mark (FR-056). The operation is listed on the pending requirement `BP-PLATFORM-PERFORMANCEREAD-001` (ledger BM-242), deny-only, on no release list, and refused in a release-restricted runtime.
- **AC-J056-4 (screen):** the screen is in the menu only for a person the route would admit (`platform.performance.read`, answered by the roster and the stored grant), reads the two routes, and shows a failed or refused read as such, never as zero.
- **AC-J056-5 (database size):** `GET /analytics/performance/metrics` is admitted by the same duty and by no role label (pending requirement `BP-PLATFORM-DATABASESIZEREAD-001`).
- **AC-J056-6 (not measured):** the platform stores no health-check history, no latency distribution and no page-load timing, so uptime, p95, p99 and page loads each read "not measured" with that reason, and an average with no recorded request does too. No figure is estimated.
- **AC-J056-7 (retention, PROVISIONAL):** given hourly rows of any tenant, when the job drain runs, then every row whose `bucket_start` is more than 90 days before the run is removed in batches of at most 1,000 rows, and a row exactly 90 days old or younger stays. One run removes at most 25 batches and starts no batch after 10 seconds; what is left is logged as backlog and removed by a later run. A run with nothing old changes nothing. A failed removal is logged and does not fail the drain. The removal is housekeeping outside the work items the drain declares to the scheduler.
- **AC-J056-8 (roster order, PROVISIONAL):** given nothing has recorded the order of the installed signed roster (a start records it, feature 30 FR-099, as does an operator write), when a rostered operator opens the screen, then the reads are refused and the page says in one sentence that the figures stay refused until the roster has been recorded.

## PROVISIONAL holders of the capability routes (the owner confirms before main)

- `ops.evidence.read` and `ops.signals.read` are platform duties: a signed operator roster entry naming the capability plus a live `platform_operator` grant. No tenant role, tenant administrator or impersonating session is admitted.
- `provider.callback.receipt.read` and `provider.callback.reconcile` are school duties: named school capabilities of the closed catalogue, held by a stored grant and scoped to the schools where it is held.
- A receipt is picked from a paged list; no receipt id is typed or pasted.

### PROVISIONAL acceptance scenarios (no clause id is issued; the owner confirms before main)

- **Receipt list.** Given a holder of `provider.callback.receipt.read`, when they ask for receipts, then at most 100 come back per page, newest first, by a keyset cursor, and only receipts of the school they act in. A person with grants at two schools never sees the other school's receipts until they act there; with no single acting school they are refused.
- **Acting school.** Given a holder at two schools, the receipt read and reconciliation reach only the acting school.
- **Live grant under the lock.** Given a grant revoked after the request was admitted, reconciliation writes nothing and the refusal releases the intent.
- **One intent, one content.** Given an intent already recorded, another person, receipt, outcome or reason under it is refused; the screen keeps one intent per school and content, also after an undone edit.
- **Callback history.** The guarded receipt transitions that reconciliation performs hold on the in-process database carrying the migration chain.

## Operator evidence records (J140, PROVISIONAL: the owner may change these before main)

### US-55.5 — A rostered platform operator records evidence for the running build

- **AC-55.5-1** Given a person with a live platform-operator grant and the signed roster duty `ops.operation_evidence.record`, when they open the screen, then they pick an operation from the catalogue list, see its links by kind and what is missing, and record one. Without the grant, without the roster duty, with a role label only, or in a support session, every read and the write are refused.
- **AC-55.5-2** The build identity is the commit of the running build, read from the deployment's build variable `VERCEL_GIT_COMMIT_SHA` through the configuration service. Missing or malformed: the write is refused, nothing is written and the intent stays free.
- **AC-55.5-3** A result is accepted as its SHA-256 digest and its kind only. No text, file or outside link is accepted or stored. The screen computes the digest from a picked result file; the file never leaves the device.
- **AC-55.5-4** The write needs a fresh step-up, and the grant and the step-up are read again after the lock, in the writing transaction.
- **AC-55.5-5** Links and their records are never changed or deleted. A wrong one is superseded: the write names the current record of the same operation, kind and build, and a stale or unnamed one is refused.
- **AC-55.5-6** The same intent with the same content returns the stored record; with other content it is refused.
