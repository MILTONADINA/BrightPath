# Feature: Durable Idempotency and Operation-Specific Replay

**Feature ID:** 56
**BrightPath feature:** BPB-API-REPLAY
**Branch pattern:** `feature/56-api-replay`
**Status:** Draft
**Created:** 2026-10-09
**Input:** A retried, raced or crashed effectful request returns the one existing result or effect, an external effect is reserved before it is attempted and stays reconcilable after revocation, and clients replay only as each operation explicitly allows
**Graph tasks:** PRODUCT-D1-BPB-API-REPLAY (spec) · PRODUCT-D2..D5-BPB-API-REPLAY (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [Feature 51 — API Authority](feature-51-api-authority.md) (principal, tenant and school scope bound into the request identity); [Feature 53 — API DTO Strictness](feature-53-api-dto-errors.md) (the key and intent fields are validated before a reservation); the LB-11 operation catalogue and error registry
**Related:** PRODUCT_SPEC `BP-BLUEPRINT-0391-001`, `BP-BLUEPRINT-0392-001`, `BP-BLUEPRINT-0393-001` and their acceptance criteria; BLUEPRINT.md 14.4, 14.5 and 14.8; BP-GLOBAL-AC-004 and BP-GLOBAL-AC-005; OWNER-API-001; OWNER-PROVIDER-001 (email is the only external effect in V1); ADR-005 (session generation) and ADR-007 (operation catalogue, proposed); INV-CONC-002

---

## User Stories

### US-56.1: One intent, one durable result
**As a** school staff member or API client whose request may be retried, raced or cut off by a crash  
**I want to** the same intent under the same key to observe one durable result, and a different payload under that key to fail without a second effect  
**So that** a double click, a retry from another serverless instance or a process death never duplicates an invoice, a settlement or a grant

**Priority:** P1  
**Independent test:** Fire the same intent twice concurrently, then the same key with a different body; then kill the handler process after commit and retry on a second instance; observe one effect row, one audit fact and the original response  
**Acceptance scenarios:** see ### US-56.1 under Acceptance Criteria

### US-56.2: External effects are reserved first and stay reconcilable
**As a** platform operator and school administrator  
**I want to** headroom and a durable audit fact to be reserved before any provider call, authority to be rechecked at effect time, and an already-initiated effect to remain reconcilable after revocation  
**So that** a revoked actor or disabled profile cannot start a new effect, yet a possible effect is never orphaned or silently repeated

**Priority:** P1  
**Independent test:** Reserve, revoke the actor before the provider boundary and observe denial; separately lose the response after possible provider success, revoke, and observe that only authenticated reconciliation of the original intent is admitted  
**Acceptance scenarios:** see ### US-56.2 under Acceptance Criteria

### US-56.3: Identity is retained beyond the replay window
**As a** operator responsible for recovery and correctness  
**I want to** the semantic identity of a request to be retained strictly longer than the longest configured client, offline or provider replay window  
**So that** cleanup can never turn an old retry into a new effect

**Priority:** P1  
**Independent test:** Configure a replay window; attempt cleanup at and before the boundary (refused) and after it (allowed); replay an old request after cleanup and observe it cannot create a new effect  
**Acceptance scenarios:** see ### US-56.3 under Acceptance Criteria

### US-56.4: Replay follows the operation, not the HTTP method
**As a** client and backend developer  
**I want to** create, replace, append, state-transition, file-transfer and provider operations to each declare their own replay semantics  
**So that** no generic "retry every POST" behavior exists anywhere

**Priority:** P1  
**Independent test:** Replay one create, one replace, one append and one provider effect over POST/PUT; each follows its declared policy and none is retried by method  
**Acceptance scenarios:** see ### US-56.4 under Acceptance Criteria

### US-56.5: Clients retry only as the generated policy says
**As a** portal or native client  
**I want to** to query or replay after a 401 or a timeout only according to the exact generated per-operation policy and an unchanged principal and session generation  
**So that** a refresh or a network retry cannot repeat an effect that already committed

**Priority:** P2  
**Independent test:** Cause a 401 after a committed effect and a timeout before acknowledgement; the client queries the original intent or replays strictly per policy and never blindly resends  
**Acceptance scenarios:** see ### US-56.5 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0391-001): Every effectful operation MUST declare `catalogue_operation_id`, a stable `intent_id`, a bound idempotency key, a versioned canonical semantic request digest, scope (tenant and applicable school/resource), authoritative base or dependency versions, any server-issued `effect_id`, expiry/retention and a replay response; an operation that cannot declare them is not admitted (BLUEPRINT.md 14.5).
- **FR-002** (BP-BLUEPRINT-0391-001): The idempotency record MUST be reserved atomically and durably in PostgreSQL in the same tenant/resource namespace before the handler runs; the key is never a global identity (the stored key is namespaced by tenant), and a process or memory lock is never a correctness mechanism on Vercel.
- **FR-003** (BP-BLUEPRINT-0391-001): The same key with the same semantic digest MUST observe the same in-progress or final result; the same key with a different digest MUST be rejected with a typed conflict and no effect. Semantic identity ignores object-key order and transport noise and respects array order and scalar types (`idempotencyFingerprint`).
- **FR-004** (BP-BLUEPRINT-0391-001): Process death before commit MUST leave no partial business, audit or idempotency state; process death after commit and before the response MUST be recoverable from durable state so that a retry on another instance returns the sole existing result or effect. The completion record MUST be persisted before the response is released.
- **FR-005** (BP-BLUEPRINT-0391-001): An expired pending reservation MUST NOT be taken over as proof that the effect did not run; it becomes `INDETERMINATE` and every retry is refused or routed to reconciliation until the original outcome is established (INV-CONC-002).
- **FR-006** (BP-BLUEPRINT-0391-001): External-effect operations MUST reserve provider headroom and a durable audit fact before initiation, MUST keep an `INDETERMINATE` state until authenticated status or callback reconciliation, and MUST recheck authorization and release-profile admission at effect time, not only at request time.
- **FR-007** (BP-BLUEPRINT-0391-001): Revoking the actor or disabling the exact profile after initial authorization MUST deny a new effect at the external-effect boundary, while a narrowly authorized, authenticated reconciliation of the already-reserved intent MUST remain possible and MUST never initiate a replacement effect.
- **FR-008** (BP-BLUEPRINT-0391-001): Retention of the semantic identity MUST be strictly longer than the explicitly configured maximum client, offline and provider replay window; cleanup at or before that boundary MUST be refused, and after permitted cleanup an old request MUST NOT silently create a new effect; the window MUST be a named configuration value (never an invented constant), and retention and restore MUST be measured against the admitted configuration.
- **FR-009** (BP-BLUEPRINT-0392-001): Each operation MUST declare a typed replay semantic (`CREATE`, `AGGREGATE_REPLACE`, `APPEND`, `STATE_TRANSITION`, `FILE_TRANSFER`, `PROVIDER_EFFECT`) with its own policy for duplicate, retry and reconcile; a generic retry-all-POSTs interceptor or transport MUST NOT exist, and the transport method alone MUST never select a replay behavior.
- **FR-010** (BP-BLUEPRINT-0393-001): The server MUST publish, through OpenAPI and the generated catalogue, a per-operation client replay policy (`NEVER`, `AFTER_REFRESH`, `AFTER_DELAY`, `RECONCILE_BEFORE_RETRY`) and MUST answer a timeout-after-possible-effect with an indeterminate/reconciliation identity, never a generic gateway failure or permission to repeat.
- **FR-011** (BP-BLUEPRINT-0393-001): A refresh-and-replay after 401, or a retry after a timeout, MUST proceed only if the generated policy allows it and the principal, scope, body digest, operation, intent, idempotency binding and session generation are unchanged; otherwise the client queries the original intent and reconciles. The existing generic Axios and Flutter 401/timeout replay is NONCONFORMING and MUST be replaced or fail closed before any effectful client operation is activated (client replacement is tracked under Out of Scope).

### Global acceptance contract (register cells, `BP-GLOBAL-AC-001`..`013`)

PRODUCT_SPEC section 6 makes each `BP-GLOBAL-AC-0NN` cell of `PRODUCT_REQUIREMENT_REGISTER.csv` binding per requirement: `APPLIES` (A) creates an evidence obligation that this feature MUST discharge for that requirement, and `PENDING` (P) blocks approval and activation of the named profile until a competent decision settles applicability. This file asserts no `N/A`; a bare "where applicable" is not traceability (`BP-GLOBAL-AC-013`). Cells are copied from the register and MUST be re-copied if the register changes through a governed rebind.

| Requirement | Kind | Profile | 001 | 002 | 003 | 004 | 005 | 006 | 007 | 008 | 009 | 010 | 011 | 012 | 013 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `BP-BLUEPRINT-0391-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BLUEPRINT-0392-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BLUEPRINT-0393-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |

Where each criterion is discharged in this file (the evidence for every A cell is the named section plus its Test Coverage Map anchors; a requirement is not VERIFIED while any of its A cells lacks evidence):

| Criterion | Discharged in |
|---|---|
| `BP-GLOBAL-AC-001` | API Requirements; Acceptance Criteria |
| `BP-GLOBAL-AC-002` | API Requirements (DTO validation, bounds); Security, Privacy & Offline |
| `BP-GLOBAL-AC-003` | Data Ownership & Isolation; Testing Strategy (security row) |
| `BP-GLOBAL-AC-004` | API Requirements (idempotency); Failure Modes & Recovery |
| `BP-GLOBAL-AC-005` | Security, Privacy & Offline (offline boundary); Screen Requirements |
| `BP-GLOBAL-AC-006` | Non-Functional Requirements (localisation); Data Model Requirements |
| `BP-GLOBAL-AC-007` | Security, Privacy & Offline; Compliance & Data Governance |
| `BP-GLOBAL-AC-008` | UX Content, Design System & Accessibility |
| `BP-GLOBAL-AC-009` | UX Content, Design System & Accessibility (localisation); Non-Functional Requirements |
| `BP-GLOBAL-AC-010` | Rollout, Migration & Feature Flags |
| `BP-GLOBAL-AC-011` | Observability & Operations |
| `BP-GLOBAL-AC-012` | Testing Strategy & Quality Gates (mutation proof) |
| `BP-GLOBAL-AC-013` | this table |

PENDING cells (`BP-GLOBAL-AC-001`, `BP-GLOBAL-AC-002`, `BP-GLOBAL-AC-003`, `BP-GLOBAL-AC-004`, `BP-GLOBAL-AC-005`, `BP-GLOBAL-AC-006`, `BP-GLOBAL-AC-007`, `BP-GLOBAL-AC-008`, `BP-GLOBAL-AC-009`, `BP-GLOBAL-AC-010`, `BP-GLOBAL-AC-011`, `BP-GLOBAL-AC-012`) are recorded as an OPEN item in Dependencies, Risks & Open Questions; no profile may activate an atomic requirement of this feature while one of its cells is PENDING, and a control prerequisite with a PENDING cell cannot be cited as satisfied by any dependent row being activated. PENDING never relaxes implementation: every section named above is still built and tested to its strictest reading, so the evidence exists when the cell is settled.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0391-001`, `BP-BLUEPRINT-0392-001`, `BP-BLUEPRINT-0393-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- The V1 controlled first-school release is portal-only and online-only (FIRST_SCHOOL_PORTAL_V1 section 6); no offline queue is enabled, so the "maximum offline replay window" is zero for V1 and the provider replay window concerns only transactional email (OWNER-PROVIDER-001). These are profile facts to be confirmed by the subset review, not approvals.
- The existing Postgres-backed `idempotency_keys` table and `IdempotencyInterceptor` are the starting point; they already reserve atomically, fail closed on storage errors, promote ambiguous errors to `INDETERMINATE` and bind actor, scope, body, query and params into a fingerprint. This feature extends them with the catalogue identity, `intent_id`, effect-time recheck and window-based retention rather than replacing them.
- The current fixed 24-hour deduplication horizon is an implementation constant, not an approved replay window. No duration is invented here; the window is a configuration value owned by the profile (OPEN, see Blueprint Reconciliation item 4).
- Catalogue operation ids are assigned by LB-09/LB-11; until they exist this feature uses a typed placeholder that cannot activate any route.
- Client transports (`packages/shared`, `packages/dart-sdk`, Flutter interceptor, portal Axios adapters) are not in this feature's D3/D4 write paths; the server-side publication of the policy is in scope, client consumption is not.

## Edge Cases

- Same key, same body, different `Content-Type` charset or key order: same digest, same result.
- Same key, different actor or different school in the same tenant: different identity, rejected as a conflict, never served the other principal's cached response.
- Same key arriving on two instances within the same millisecond: exactly one wins the atomic insert, the other observes in-progress (409/in-progress) or the final result.
- Key vanishes between the insert attempt and the read (expired-row reaper): bounded retry, then fail closed.
- Storage unavailable at reservation: fail closed before the handler (never run without the durable marker).
- Completion persistence fails after the handler committed: do not acknowledge success and do not release the claim; the key stays `INDETERMINATE`.
- Handler returns `undefined` or `null`: stored as an explicit completed envelope and replayed faithfully.
- A COMPLETED row older than the current fixed 24-hour horizon is read by two requests at once: today exactly one takes it over and the other sees the new reservation. This takeover is the legacy behavior and is NONCONFORMING to FR-008 once a replay window is configured: an old key must then be refused or require a fresh intent, never silently create a second effect (Blueprint Reconciliation item 4, OPEN).
- Revocation lands between request authorization and the provider boundary: new effect denied, reconciliation of an already-initiated effect still allowed to the narrowly authorized reconciler only.
- Clock skew between instances: expiry decisions use the database clock.
- Client sends a key but the operation declares no idempotency contract: rejected as unsupported, not silently ignored.

## Success Criteria

- **SC-001**: Racing N identical requests under one key yields exactly one effect row, one audit fact and N identical responses; a differing payload under that key yields a typed conflict and no second effect, in 100% of 1,000 seeded races on the CI database.
- **SC-002**: Killing the process before commit leaves zero partial rows across business, audit and idempotency tables; killing after commit and before response yields the original result on retry from another instance.
- **SC-003**: A revoked actor or disabled profile cannot start a new external effect, and the original intent remains reconcilable by the authorized reconciler with zero replacement effects.
- **SC-004**: Cleanup at or before the configured maximum replay window is refused; after permitted cleanup an old request cannot create a new effect; retention is verified against the admitted configuration with no invented duration.
- **SC-005**: For each replay semantic (create, replace, append, provider) a test shows its own declared policy and no method-wide retry exists in the backend or in the generated policy.
- **SC-006**: Production signals `idempotency_conflict`, `duplicate_suppressed` and `indeterminate_age` exist by operation class, with owner and runbook, and are redacted and low-cardinality.
- **SC-007**: Reverting any one guard (atomic reserve, digest compare, completion-before-response, effect-time recheck, retention floor) fails at least one anchor (mutation proof).

---

## Data Ownership & Isolation

Replay is an authority boundary: a cached result is a disclosure, so identity must bind every scope that decided the first response.

| Rule | Requirement |
|------|-------------|
| **Namespace** | The stored identity is tenant-namespaced (the `key` column is global, so the tenant is part of the stored key and of `tenant_id`); a key reused by another tenant never sees the first tenant's response. |
| **Actor and scope binding** | The fingerprint binds principal (or acting-as principal), tenant, applicable school/leaf and organization scope, role rows that granted the call, method, path template, params, query and body. A replay by a different principal or a narrower grant is a conflict, not a cache hit. |
| **Effect-time authority** | Revocation, role change, subscription lapse or profile disablement after the first authorization is rechecked before the effect; the cached response is not an authorization snapshot. |
| **Reconciliation authority** | Reconciling an initiated effect after revocation is a separate, narrow, audited capability (platform operator or the original tenant's reconciler); it can observe and contain, never initiate. |
| **No cross-tenant read** | Idempotency lookups, reconciliation lookups and indeterminate-age reports predicate tenant (and school/resource where applicable) inside the query; Prisma runs as service_role and bypasses RLS, so RLS cannot repair an unscoped query. |
| **Cleanup** | A cleanup job deletes only rows past `retain_until` for the owning class and tenant; it cannot be parameterised by a caller. |

---

## Key Entities

- **Intent**: the stable logical request (`intent_id`) a user or client means; one intent has at most one effect when the operation cardinality is `ZERO_OR_ONE`.
- **Request attempt**: one transport attempt with its own `request_id`; many attempts, one intent.
- **Idempotency record**: durable reservation (key, tenant, operation, semantic digest and version, state, response envelope, retain_until).
- **Semantic digest**: versioned canonical digest of the effect-defining inputs.
- **Effect**: the business or provider consequence, with a server-issued `effect_id` for external effects.
- **Reconciliation identity**: handle returned for an indeterminate effect, used for authenticated status or callback reconciliation.
- **Replay policy**: per-operation declaration (semantic class, client policy `NEVER`/`AFTER_REFRESH`/`AFTER_DELAY`/`RECONCILE_BEFORE_RETRY`, retention class).
- **Replay window**: configured maximum client, offline and provider replay duration; the retention floor.

---

## API Requirements

No new business endpoint is introduced. The contract applies to every effectful operation of the enabled set.

| Concern | Requirement |
|---------|-------------|
| Request fields | `Idempotency-Key` header (the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`); `intent_id` and `request_id` per the identifier contract; the body is validated by Feature 53 before any reservation. |
| Responses | First execution: operation DTO. Replay of a completed intent: the original status and body, flagged by a response header such as `Idempotent-Replay: true`. In progress: `409` with a typed in-progress code and retry-after. Same key, different digest: `409`/typed conflict code with no detail of the first payload. Indeterminate: typed indeterminate code carrying the reconciliation identity (never a bare 502/504). |
| Error codes | `IDEMPOTENCY.KEY.CONFLICT`, `IDEMPOTENCY.REQUEST.IN_PROGRESS`, `IDEMPOTENCY.EFFECT.INDETERMINATE`, `IDEMPOTENCY.KEY.UNSUPPORTED`, `IDEMPOTENCY.STORAGE.UNAVAILABLE` (registered with LB-11; names OPEN). |
| Reconciliation read | `GET` of an intent/effect status by reconciliation identity, authorized as a narrow reconciliation capability, tenant and resource scoped; returns state only, never a payload not already owned by the caller. |
| Pagination | Any list of indeterminate intents is paginated, at most 100 per page, keyset on (created_at, id), scoped before count. |
| Idempotency | This feature defines it; mutations without a declared contract are rejected. |
| Rate limits | Reservation attempts and reconciliation reads count toward the per-operation abuse budget; a victim identifier cannot be locked out by another party's retries (Feature 55). |
| Authorization predicate | Capability for the operation, tenant and school/resource predicate on every lookup, effect-time recheck; reconciliation capability for status reads. |
| OpenAPI | Each operation publishes its replay policy extension; `backend/openapi.json` and the generated projections are regenerated together. |

**Rate-limit contract (SECURITY_SPEC 1.2; applies to every operation above).** Limits are keyed by the verified principal, `tenant_id` and `catalogue_operation_id` (anonymous or pre-principal routes by normalized trusted-proxy IP plus route), never by the caller-controlled `X-BrightPath-Surface` header. Counters are atomic and shared across Vercel instances; a counter-store failure fails closed with `503` and never resets a caller to zero. An exceeded limit answers `429` with `Retry-After` and the shared error envelope, and its body never reveals whether an account, case or resource exists. Numeric values stated in this file are provisional planning values; the enforced numbers are the ones LB-34 calibrates for a school behind one shared NAT and records in the release profile, and a load/abuse test MUST show legitimate catch-up succeeds while one actor cannot exhaust another actor's budget. Each `429` increments a per-operation counter (no identifiers in labels).

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI) only for V1; native screens are post-launch.

- **Action buttons** for effectful operations disable during the request, show a progress state, and after a lost response show **"We could not confirm this action. Checking..."** then either the original result or an explicit **"Still unconfirmed"** state with a reference id; they never re-enable a blind resubmit while the intent is indeterminate.
- **Conflict state**: "This request was already used with different details" with a link to start a new request.
- **Indeterminate list** (administrator, optional): operations awaiting reconciliation with age; empty state "Nothing is waiting for confirmation".
- **States**: loading, empty, error, offline (explicit offline state, nothing saved locally in V1), denied (revoked) are distinct; announcements via polite live region; WCAG 2.2 AA; no information by color alone.
- **Native (post-launch)**: the Drift queue stores only generated allowlisted operation records with durable `intent_id`; explicit `pending`, `committed`, `conflicted`, `rejected` and `indeterminate` states (BP-GLOBAL-AC-005).

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Extension of `idempotency_keys` (migration `YYYYMMDDHHMMSS_idempotency_operation_identity.sql`, expand first):

| Field | Type | Rules |
|-------|------|-------|
| `key` | text PK | Tenant-namespaced; unchanged |
| `tenant_id` | uuid NOT NULL for tenant operations | RLS enabled; backend predicate required regardless |
| `catalogue_operation_id` | text | Required once the catalogue exists |
| `intent_id` | uuid | Stable logical request id |
| `semantic_digest` / `digest_version` | text / smallint | Canonical effect-defining digest |
| `state` | enum `PENDING`, `COMPLETED`, `INDETERMINATE`, `RECONCILED` | Transitions are monotonic except RECONCILED from INDETERMINATE |
| `effect_id` | uuid null | Server-issued for external effects |
| `retain_until` | timestamptz | MUST be at least the configured replay window after last use; replaces the fixed horizon |
| `expires_at` | timestamptz | Lease on the caller only; not evidence that the effect did not run |

Constraints: unique (tenant_id, key); check `retain_until >= created_at`; cleanup index on (retain_until). Verify `@db.Timestamptz` on the correct model. A reversible down-migration drops only the added columns. No `service_role` bypass is assumed to be safe: queries predicate tenant. A global/control-plane class (none expected) would need a closed catalogue class (CLAUDE.md rule 5).

---

## Security, Privacy & Offline

| Threat | Control |
|--------|---------|
| Replay across principals or tenants | Fingerprint binds principal, tenant, scope; namespaced key; conflict on mismatch |
| Key guessing / enumeration | Key is a client UUID bound to tenant and principal; failures do not distinguish absent from foreign |
| Double spend / duplicate grant via race | Atomic insert reservation; effect row uniqueness on `intent_id` |
| Orphaned external effect after revocation | Reserve first, indeterminate state, narrow authenticated reconciliation |
| Cleanup turns an old retry into a new effect | Retention floor above the replay window; cleanup refuses earlier deletion |
| Response disclosure through cache | Stored response is returned only to the same bound identity |
| Storage failure bypass | Fail closed before the handler; never run without the durable marker |

- **PII classes**: stored responses may contain personal data; they inherit the operation's data class, are encrypted at rest by the platform, are bounded by `retain_until` and are not copied to logs or Sentry. Rows holding finance or grant results follow the finance retention policy (LB-08, OPEN).
- **Audit events**: `idempotency.reserved`, `idempotency.replayed`, `idempotency.conflict`, `idempotency.indeterminate`, `idempotency.reconciled`, with opaque ids only; the audit fact commits atomically with the business transition where audit is required (`BP-AUDIT-ATOMICITY-001`).
- **Offline**: V1 is online-only; a lost response retries online with the same `intent_id` (FIRST_SCHOOL_PORTAL_V1 section 6). For any future native offline operation the Drift record carries the generated operation id, `intent_id` and idempotency binding, never arbitrary HTTP; revocation and profile are rechecked on replay.

---

## Non-Functional Requirements

| Dimension | Requirement |
|-----------|-------------|
| Latency | Reservation plus lookup adds at most 15 ms p95 on the database tier for a hot key; a replay hit is faster than first execution. Budgets are provisional until LB-33 measurement. |
| Data budget | The replay header and indeterminate response add under 1 KiB; no client-side payload copy; reconciliation reads return state only. |
| Scale | V1: up to 1,500 learners and 150 staff; key volume is bounded by effectful operations per day plus the retention window; the cleanup job runs in bounded batches. Cold start must not depend on in-memory state. |
| Availability, RPO, RTO | The durable record is as available as the primary database; RPO equals the database RPO (acknowledged commits are durable); loss of the idempotency table on restore must be detected and the retention floor re-established before enabling effectful operations. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | Messages are keys plus safe text; no date or number in an identity; timestamps in UTC with the school timezone applied at the edge (BP-GLOBAL-AC-006). |
| Accessibility | Pending/indeterminate/conflict states are announced and reachable by keyboard (WCAG 2.2 AA). |
| Data retention | `retain_until` is the retention contract; the replay window value is a named configuration, not a constant. |

---

## Observability & Operations

| Concern | Requirement |
|---------|-------------|
| Logs | Redacted: request id, route template, operation class, outcome (`first`, `replayed`, `in_progress`, `conflict`, `indeterminate`), no key, no body, no principal identifier beyond opaque ids (LB-26). |
| Metrics | `idempotency_conflict_total`, `duplicate_suppressed_total`, `indeterminate_age_seconds` (max and p95) by operation class; reservation failure rate; cleanup refusals. |
| Alerts | Any indeterminate age above its class threshold; a spike in conflicts for one class; any reservation storage failure (page: the interceptor fails closed, so failures block effectful operations); any duplicate-effect detection (must be zero; page). Thresholds are set from staging measurement (LB-33); recommended defaults are in Open question (5). |
| SLO impact | Duplicate-effect count target is zero; indeterminate age target is bounded per class. |
| Audit | See Security. |
| Runbook | "Indeterminate effect": observe the original intent, reconcile authenticated provider status, prohibit new initiation until resolved or explicitly contained. "Replay-window change": raise the retention floor first, then the window. |
| Support tooling | Reconciliation read for the platform operator and the school administrator; no tool can force-release an indeterminate claim without a recorded reason and a second authorization. |
| Verification evidence | Concurrent same-key tests, kill-before-commit and kill-after-commit tests, kill-after-provider-initiation test, mutation proofs, retained logs. |

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation | Recovery |
|---------|-----------|------------------------|------------------------------|----------|
| Network loss before response | Client timeout | "Checking..." then original result or "Still unconfirmed" with reference | Retry with the same `intent_id`/key returns the sole result | None beyond waiting |
| Provider outage | Provider error, no callback | Indeterminate state for the intent | Reconcile by authenticated status; no replacement initiation | Operator reconciles; retry only after resolution |
| Partial write | Transaction rollback | No partial business, audit or idempotency state | Retry runs fresh | None |
| Duplicate request | Same key and digest | Original response with replay flag | Suppressed, counted | None |
| Concurrent edit with same key | Atomic insert loses | In-progress or final result | One winner | Retry later |
| Lost response after commit | Completion record exists | Original result on retry | Sole existing effect | None |
| Revoked access mid-flow | Effect-time recheck | Denied; no new effect | Original intent remains reconcilable by narrow capability | Reconcile or contain |
| Process killed before commit | Reservation lapses | Retry allowed only when evidence shows no commit; otherwise indeterminate | Never inferred from lease expiry alone | Reconcile |
| Completion persistence fails | Write error | No success acknowledgement | Claim kept `INDETERMINATE` | Reconcile |
| Cleanup too early | Retention-floor guard | Cleanup refused | Old retry still resolves | Fix configuration |
| Restore from backup missing recent keys | Restore check | Effectful operations stay disabled until floor re-established | Reconcile from business rows | Re-enable after check |

---

## Rollout, Migration & Feature Flags

| Topic | Requirement |
|-------|-------------|
| Release-profile gating | Control prerequisite referenced by every effectful list-A row; not an enabled row. Nothing activates until the ADR-007 envelope, the operation catalogue (LB-09/LB-11) and the owner's receipts exist. |
| Migration order | Expand: add columns nullable and backfill `retain_until` from the existing horizon; ship the interceptor reading both; contract: enforce NOT NULL and the retention floor. Reversible by dropping added columns. |
| Data import | None. Existing rows keep their current semantics until they expire. |
| Flags and kill switch | No flag weakens reservation. The kill switch is the release-admission boundary that disables an operation; disabling does not delete idempotency rows. |
| Order of landing | D2 nonactivating policy-input boundary (replay-class and window declarations), D3 interceptor and sync primitives, D4 joined journeys including effect-time recheck, D5 kill/race/mutation acceptance. |
| Rollback | Revert interceptor changes; the added columns are inert; in-flight `PENDING`/`INDETERMINATE` rows are preserved, never auto-released. |
| Mixed versions | Old and new instances may share the table during rollout; the envelope version field (`__idempotencyVersion`) distinguishes them and an unknown version fails closed. |

---

## Dependencies, Risks & Open Questions

**Upstream.** [Feature 51](feature-51-api-authority.md), [Feature 53](feature-53-api-dto-errors.md), LB-09/LB-11 catalogue and registry, ADR-005 (session generation), ADR-007 (proposed, not accepted), `GRAPH-SETUP`, `BLUEPRINT-SEMANTICS`.

**Downstream.** [Feature 54](feature-54-api-file-issuance.md) (file transfer semantic), [Feature 52](feature-52-api-cohort-export.md) (export generation intent), [Feature 55](feature-55-api-provider-observability.md) (callback idempotency and provider reconciliation), every effectful module (attendance commit, manual settlement, invitations, grants).

**Owner decisions.** OWNER-API-001 (DECIDED, Option A, list A), OWNER-PROVIDER-001 (email only; no payment provider), LB-33/LB-34 (calibration), LB-06 (independent subset review). The replay-window value is OPEN.

| # | Risk | Mitigation |
|---|------|------------|
| R-1 | Lease expiry misread as "did not run", repeating a payment | Expired pending becomes `INDETERMINATE`; test and mutation proof |
| R-2 | Fixed 24h horizon shorter than a real replay window | Window becomes a named config with a retention floor; OPEN value |
| R-3 | Digest drift between releases causing false conflicts | Versioned digest with namespace; old versions honoured until expiry |
| R-4 | Clients keep generic 401/timeout replay | Server publishes policy; client replacement tracked as a blocker, effectful client operations stay inactive |
| R-5 | Reconciliation capability abused as a back door | Narrow, audited, read-and-contain only, never initiate |

**Open questions.** (Each is now answered in "Decisions applied 2026-10-09" at the end of this section, which governs over any older open label or recommended default here; owner-only items stay open.) (1) Replay-window value and its owner (profile owner with LB-33), due before any effectful operation is admitted; default until decided: keep today's horizon as the floor and admit no operation whose offline or provider replay window could exceed it (V1 is online-only, so the window is the client retry window). (2) Final error-code names (LB-11); due with the LB-09 catalogue freeze; default: the names listed under API Requirements. (3) Whether `intent_id` is client- or server-minted per operation class (OWNER-API-001 follow-up); due before D3; recommended default: client-minted UUID for every operation a client may retry, server-minted only for server-initiated jobs. (4) PATH-GAP for client and UI test files (graph catalogue reconciliation); owner: graph owner; due before D4. (5) Indeterminate-age alert thresholds per class (LB-33 measurement); recommended default until measured: ticket when any `PROVIDER_EFFECT` intent is indeterminate for more than 15 minutes, page at 4 hours or on any indeterminate payment-class intent older than 1 hour, ticket for any other class older than 24 hours; owner: OWNER-OPS-001 on-call owner; due before release-ready.

**Global acceptance applicability (OWNER-ONLY, STRUCT-GLOBAL-AC-PENDING; the disposition rule below is decided and binding, the cell values are owner and independent-review acts):** the register holds PENDING cells for `BP-GLOBAL-AC-001`, `BP-GLOBAL-AC-002`, `BP-GLOBAL-AC-003`, `BP-GLOBAL-AC-004`, `BP-GLOBAL-AC-005`, `BP-GLOBAL-AC-006`, `BP-GLOBAL-AC-007`, `BP-GLOBAL-AC-008`, `BP-GLOBAL-AC-009`, `BP-GLOBAL-AC-010`, `BP-GLOBAL-AC-011`, `BP-GLOBAL-AC-012` on this feature's requirements (see Requirements, Global acceptance contract). Owner: product owner with the competent reviewer per PRODUCT_SPEC section 6. Recommended default: activate no atomic requirement of this feature, and cite no control prerequisite of it as satisfied for a dependent row, until each cell is APPLIES (with evidence) or `N/A:<decision-receipt-ref>`; never infer N/A from a feature being disabled. Due: before any profile proposes enabling a requirement of this feature.

**Graph write scope (DECIDED 2026-10-09: STRUCT-CATALOGUE-REBIND for the shared schema, migration, OpenAPI, client-projection and reference-document paths; STRUCT-MODULE-PATH-WIDEN for the exact module and test paths named here; both executed as governed GRAPH-TASKS edits, not by this file, and not yet landed):** `graph_scope_policy.py` admits a product change only when its path is in the task's exact `write_paths` ("proposal exceeds current graph-declared scope"), and those lists name existing files only. Outside them today: no anchor file declared by full path (every `new_paths` anchor file of this feature is already in its task write paths); every new implementation file named under Code Quality & Consistency that is not in a write path; and the `supabase/migrations/<timestamp>_*.sql` files the Data Model Requirements need (no D3 task of any feature declares a migration path). `new_paths` in `features/anchors/BPB-API-REPLAY.json` satisfies `check_specs.py` but does not widen graph scope. Owner: graph owner. Recommended default: a governed GRAPH-TASKS rebind adds each exact path to the owning D2-D5 task before that task starts; until then the task cannot be marked IMPLEMENTED, and no criterion may be satisfied by putting its logic or test into an unrelated existing file. Due: before PRODUCT-D2-BPB-API-REPLAY starts.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-MODULE-PATH-WIDEN** (DECIDED). Per-feature module and test paths outside the declared write sets (PATH-GAP items and 'amend graph write paths' questions): audit, academic, gdpr, hr, mentorship, platform, security/maintenance, attendance pages, sync, scripts/, .github/workflows, vercel.json, portal and Flutter test files. How are they admitted? **Decided value:** Same mechanism as STRUCT-CATALOGUE-REBIND but a separate, per-feature GRAPH-TASKS edit; it is NOT covered by the four-glob rebind and must not be reported as done. Each exact path is added to the owning D2-D5 task before that task starts. Defaults per feature where the spec offers an in-boundary alternative: 02 delivers assessment persistence under feature 01's footprint; 35 keeps manifests and bindings as signed content-addressed files (no table); 37 keeps principal/ anchors as shared-contract proof and records BP-BLUEPRINT-0249-R03, 0274-R04 and 0511-REPORT as unverified at module level; 45 hosts mentorship under backend/src/alumni/** until widened; 75 and 85 deliver pure policy and observe-only admission first; 77 wraps the academic/research-projects prototype through the university facade instead of widening into academic/. Paths to add: 01 backend/src/attendance/** and portal attendance pages; 04 lead route and reviewer screens; 07 clinical-* files and backend/src/sync/* (removal of clinic_visits from ALLOWED_SYNC_TABLES stays a feature 57 obligation); 15 backend/src/audit/** and storage modules; 17 backend/src/hr/** and pages/staff; 24 backend/src/academic/** and backend/src/gdpr/**; 33 backend/src/security/** and backend/src/maintenance/**; 36 platform slug/domain/deletion modules; 46 apps/portal/src/pages/alumni/ operator page; 49, 50, 51, 52, 53, 54, 55, 56 the named portal *.test.tsx and one Flutter widget test path per touched screen; 73 portal OAuth/Bearer files; 76 webhook processor, integrations-webhooks controller/service/DTO and the platform probe/SSRF guard; 78 settings/security/platform audit-read code; 80 scripts/, .github/workflows/, vercel.json and Flutter tests (workflow edits keep the protected-path rules).
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **O-56-1** (DECIDED-PENDING-EVIDENCE). Replay-window value and owner (feature 56 R-2). **Decided value:** The replay window becomes a named configuration value with a floor equal to today's 24 h idempotency horizon; the per-table unique(tenant_id, intent_id) index is the backstop beyond it. No operation is admitted whose offline or provider replay window could exceed the configured window; in release 1 (online-only) the window is the client retry window. Owner: the release-profile owner with LB-33. Evidence that changes it: a native or provider profile whose measured replay window exceeds 24 h.
- **OPS-ALERTING-THRESHOLDS** (DECIDED-PENDING-EVIDENCE). Alert thresholds and on-call routes introduced by specs (README item 'alert thresholds under OPS-ALERTING-001'): 03, 05, 09, 16, 23, 28, 29, 33, 36, 38, 55, 56, 63, 64, 66, 68, 73, 78, 82, 83, 86, 91, 93, 95, 96. **Decided value:** Adopt each spec's stated recommended default as the provisional threshold, routed through the OPS-ALERTING-001 stack (Checkly plus Pushover default, Better Stack fallback) to the solo on-call owner. Invariant breaches page at a threshold of one and are never tuned away: publication without consent read or public projection without PUBLISHED record (03), double open loan for one copy (23), any job_effect_duplicate_total increment (95), any admission without a capability owner or impersonation row without expires_at (82), any committed audit-write failure (03). Age/ratio alerts start at the spec defaults (for example 09: 1 h/24 h indeterminate, 10 min outbox, 2 school days untriaged; 56: provider-effect indeterminate ticket 15 min, page 4 h, payment-class 1 h; 95: pending > 10 min, 3 lease losses in 1 h, lag > 2x interval; 96: accept failures > 5 per invitation per hour or 3x trailing rate; 82: cross-scope denials > 5x trailing 7-day hourly mean, minimum 20/h; 28: > 20 denials per class in 15 min or 3x median after a generation change; 38: open uncertain handover 10 min; 63: stale cue 5 school days; 91: conflicted component 10 school days as a rule value). Evidence that changes it: alert volume and false-positive rate over staging and the 28-day observation window (only age/ratio thresholds may move; invariant pages stay at one).
- **LB-11** (DECIDED). Error/identifier registry freeze and final typed code names (25 Q1, 41 c, 51 Q1, 54 Q2, 55 Q3, 56 Q2, 94 Q2). **Decided value:** Freeze the LB-11 registry skeleton at TRUST-R1 (2026-10-30) for list A operations: one registry in backend/src/common/errors/error-codes.ts, DOMAIN.CATEGORY.SPECIFIC names, statuses only from ERROR_STATUS_MAP, VALIDATION.FIELD_REQUIRED and VALIDATION.FIELD_INVALID reused, each entry with retryability and a reconcile instruction. Every SCREAMING_SNAKE or two-part code in a feature spec is a working label that feature 53 registers in that form when the operation is admitted; WORKFLOW.* codes (94) join the same registry, not a second one. Envelope field names follow API_DESIGN_SPEC identifiers (catalogue_operation_id, intent_id, request_id, idempotency_key, effect_id). Generated TypeScript and Dart projections are the only client source.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-56-3** (DECIDED). Is intent_id client- or server-minted? **Decided value:** Client-minted UUID for every operation a client may retry; server-minted only for server-initiated jobs.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

| Layer | What this feature requires |
|-------|----------------------------|
| Unit | Digest canonicalisation (key order, array order, scalar types, `-0`, `NaN`), state machine transitions (`PENDING`, `COMPLETED`, `INDETERMINATE`, `RECONCILED`), retention-floor validator, replay-class and client-policy declarations. |
| Integration (real PostgreSQL) | Concurrent same-key reservation (at least 50 parallel clients, 1,000 seeded races) yields one winner; completion persisted before response; storage failure fails closed; cleanup refusal at and before the window boundary; tenant-namespaced keys. |
| Fault injection | Kill the process before commit, after commit before response, and after provider initiation (email delivery stub); retry on a second instance each time. Assert one effect, no partial state, and reconciliation instead of resend. |
| Contract (OpenAPI / generated clients) | Per-operation replay-policy extension present and generated into TypeScript and Dart; freshness gate green. |
| End-to-end (Playwright) | Portal action shows "Checking..." then the original result after a dropped response. Not anchorable (PATH-GAP); verified manually. |
| Device (Flutter integration) | Queued intent survives restart with the same `intent_id`. Native, post-launch, not anchorable (PATH-GAP). |
| Load / performance | Reservation plus lookup p95 under 15 ms at the first-school load (LB-33); no hot-key degradation. |
| Security | Different principal, tenant, school or grant under the same key returns a conflict, never the first response; revoked actor cannot start a new effect; reconciliation cannot initiate. |
| Mutation proof | Revert the atomic reserve, digest compare, completion-before-response, effect-time recheck and retention floor one at a time; each must fail an anchor. |

**Gates that must pass:** `pnpm --filter backend test` with coverage 99/99/99/81, `tsc --noEmit`, lint 0/0, god-file caps (backend services at most 200 lines, controllers at most 150; `idempotency.interceptor.ts` is already 594 lines, so new logic goes into extracted `-helper.ts` files rather than growing it), `bash scripts/ci-local-gates.sh`, semgrep ratchet, canonical battery (`docker info` first, then `node scripts/canonical-backend-verification.mjs run` and `check`).

---

## DevSecOps & Supply Chain

| STRIDE | Threat and control |
|--------|--------------------|
| Spoofing | Key bound to principal, tenant and scope; a stolen key under another identity conflicts. |
| Tampering | Semantic digest; same key with a different payload rejected without effect. |
| Repudiation | Audit facts for reserve, replay, conflict, indeterminate, reconciled (opaque ids). |
| Information disclosure | Stored response returned only to the bound identity; no payload in logs. |
| Denial of service | Per-class abuse budgets; bounded cleanup batches; reservation cost bounded; a victim identifier cannot be locked out by another party. |
| Elevation of privilege | Effect-time authority recheck; reconciliation capability is read-and-contain only. |

**OWASP mapping.** API Top 10: API6 Unrestricted Access to Sensitive Business Flows (double submit, replay), API1 Broken Object Level Authorization (cross-tenant key reuse), API10 Unsafe Consumption of APIs (provider response loss). ASVS V11 (business logic), V8 (data protection), V13.

**SAST/DAST/semgrep.** Rule: no `setTimeout`/in-memory `Map` used as a correctness lock in a request path; no retry wrapper keyed on HTTP method. DAST: concurrent replay and kill tests in staging against the list-A effects (LB-34).

**Secrets.** None stored in idempotency rows; provider keys remain in the secret store. **Dependencies.** No new dependency; digest uses Node `crypto` SHA-256. **SBOM / signed release.** No SBOM change; the replay policy is part of the generated operation registry bound to the artifact (ADR-007, proposed). **Least privilege.** The cleanup job and the reconciliation reader use narrowly scoped database paths; cleanup cannot be invoked with caller parameters.

---

## Code Quality & Consistency

- **Layering.** `IdempotencyInterceptor` (transport glue) -> `idempotency-fingerprint.helper.ts` (digest) -> state-transition helper (new, extracted) -> repository; effect-time recheck lives in a guard/helper beside `release-admission.guard.ts`; the sync runners keep their per-table logic in `sync-upsert.runners.ts`.
- **Error envelope.** Replay outcomes use the registered `IDEMPOTENCY.*` codes via `DomainException`; no free-text 409 messages in new code.
- **Reuse.** Existing: `common/interceptors/idempotency.interceptor.ts`, `common/idempotency-fingerprint.helper.ts`, `common/durable-effect-reconciliation.error.ts`, `common/natural-key-lock.helper.ts`, `common/provisioning-saga.helper.ts`, `sync/sync-upsert.service.ts`, `sync/sync-grade-replay-equality.ts`.
- **Naming.** Replay classes in upper snake case; client policies `NEVER|AFTER_REFRESH|AFTER_DELAY|RECONCILE_BEFORE_RETRY`; helper files `-helper.ts`.
- **File-size caps.** Backend services at most 200 lines and controllers at most 150; the interceptor is already large (594 lines), so it should shrink or stay flat and never grow (extract the state machine to a helper).
- **Generated code.** The replay-policy extension is emitted by the OpenAPI export and generation scripts, never hand-written into `packages/*`.
- **Consistency with siblings.** Same code style as [Feature 51](feature-51-api-authority.md) and [Feature 53](feature-53-api-dto-errors.md); same abuse-budget vocabulary as [Feature 55](feature-55-api-provider-observability.md).

---

## UX Content, Design System & Accessibility

- **Components.** Portal (MUI v7): `LoadingButton`-style disabled progress state, `Alert` with `role="status"` for "Checking...", `Alert severity="warning"` for "Still unconfirmed", a reference id with a copy button; native: Material 3 snackbar plus a pending badge.
- **Information architecture.** The pending/indeterminate state is shown on the item affected and on an administrator list "Waiting for confirmation".
- **Copy.** "We could not confirm this action yet. You do not need to repeat it. Reference: <id>." Never offer a blind "Try again" while the intent is indeterminate; the safe action is "Check status".
- **Localisation and RTL.** Keyed messages, English only in V1; reference ids are ASCII and wrap safely in RTL.
- **Responsive and low bandwidth.** Status check is a tiny GET; backoff with jitter bounded by the generated policy; no auto-resend.
- **WCAG 2.2 AA checks.** Live-region announcements for state changes, focus stays on the action, no timeout shorter than the policy without a way to extend, targets at least 24 CSS px / 48dp, not color alone. Tested with axe and a screen-reader pass; automated UI anchors wait on PATH-GAP.

---

## Compliance & Data Governance

| Topic | Position |
|-------|----------|
| Data classes and minimisation | Stored responses inherit the operation's class and may hold personal or financial data; store the minimum envelope, never request bodies beyond the digest. |
| Lawful basis and consent | Per operation (LB-08). Replay does not create a new basis. |
| Retention and deletion | `retain_until` per class, strictly above the replay window; deletion on tenant exit follows the agreement (LB-08 F-12, OPEN); legal hold overrides cleanup. |
| Subject access / export | Idempotency rows are operational and excluded from rights exports unless they hold the only copy of a response; erasure removes the stored response body but may keep the digest and state needed for correctness (OPEN, counsel). |
| Cross-border transfer | Same region as the primary database; no new processor. Email delivery via Resend only (OWNER-PROVIDER-001, subprocessor review pending). |
| Processor obligations | Provider reconciliation data stays within the tenant's agreement. |
| Audit trail | Reserve, replay, conflict, indeterminate and reconciled facts, append-only. |
| Links | LB-08, LB-32 (backup and restore of the table), OWNER-API-001, OWNER-PROVIDER-001. |

---

## Documentation & Support

- **API documentation.** Swagger: key header, replay header, conflict/in-progress/indeterminate responses, per-operation replay class and client policy.
- **Guides.** "Declaring an operation's replay semantic" developer guide; school-facing note "What to do if a save did not confirm".
- **Runbooks.** "Indeterminate effect" and "Replay-window change" (see Observability); incident response entry for suspected duplicate effects.
- **Release notes.** Mention the migration, the new retention floor and that clients must honour the published policy.
- **Training and support.** Support can read an intent's state by reference id; script: never advise "just click again" while the state is indeterminate.

---

## Blueprint Reconciliation

BLUEPRINT.md spans behind this feature: 14.5 "Idempotent mutation contract" (candidates `BP-CAND-0391` span `BP-SPAN-0617`, `BP-CAND-0392` span `BP-SPAN-0618`, `BP-CAND-0393` span `BP-SPAN-0619`, lines 3129-3160), 14.4 (an idempotent replay returns the one existing result; a possible external effect after timeout returns an indeterminate/reconciliation identity), 14.8 (outbound sync accepts only allowlisted operation types). All three candidates are `ACCEPTED`; the requirements are `APPROVED_REQUIREMENT` under `FULL_SCOPE_PROPOSAL_UNAPPROVED` with all twelve profile cells `PENDING`.

| # | Blueprint statement | Counter-evidence or conflicting source | Resolution |
|---|---------------------|----------------------------------------|------------|
| 1 | "Atomically reserve/create the idempotency record in the same tenant/resource namespace" | `idempotency_keys.key` is a global primary key; tenant is folded into the key string and `tenant_id` | RESOLVED by FR-002 and the data model: unique (tenant_id, key) plus predicate on every lookup; the interceptor spec already proves tenant namespacing ("tenant isolation (R7-01)") |
| 2 | "Same key with a different command is rejected without effect" | Existing interceptor binds actor/scope/body/query/params into a fingerprint; no `catalogue_operation_id` or `intent_id` exists in the backend (OWNER-API-001 facts) | RESOLVED for digest binding (existing `replays only the exact actor/scope/body/query/params tuple`); OPEN for the catalogue and intent identity, decision OWNER-API-001 / LB-11 |
| 3 | "Process death before/after internal commit recover from durable state" | Interceptor persists completion before emitting the response and promotes ambiguous errors to `INDETERMINATE` (existing cases) | RESOLVED for the interceptor path; the kill-after-commit-on-another-instance proof is a D5 anchor |
| 4 | "Retention exceeds the maximum client/offline/provider replay window and has a measured cleanup/recovery policy" | The interceptor uses a fixed 24h dedup horizon and takes over COMPLETED rows past it; FIRST_SCHOOL_PORTAL_V1 is online-only so the offline window is zero, but no provider/retry window is named | OPEN, decision OWNER-API-001 follow-up and LB-33: the window must be a named configuration; 24h is not an approved window and must not be cited as one |
| 5 | "Authorization is checked both at request and effect time" | Guards run at request time; no effect-time recheck exists for provider operations (and V1 has no payment provider; email is the only external effect) | OPEN for providers beyond email, decision OWNER-PROVIDER-001 (Option A: Resend only); FR-006/FR-007 apply to the email delivery effect in V1 |
| 6 | "A generic retry-all-POSTs interceptor is prohibited" | No such backend interceptor exists; the client transports do generic replay (see 7) | RESOLVED server-side by FR-009 |
| 7 | Blueprint 14.5 warning: shared Axios transport and Flutter interceptor replay generically after 401 and the first timeout, and the portal supplies browser-visible Supabase adapters (`NONCONFORMING / ACTIVATION BLOCKER`) | The V1 profile uses the ADR-005 BFF with no browser token; the client files are not in this feature's write paths | OPEN, owner: client-transport features (BPA session and web/native credential features) and the generation lane; effectful client operations stay inactive; recorded as a blocker, not as done |
| 8 | PATH-GAP: no client, Dart or portal test file is declared in the D3/D4 write paths | Graph grammar admits an anchor only inside a declared write path | OPEN, owner: graph catalogue reconciliation; D3/D4 anchors are backend cases, client behavior is covered by the Out of Scope hand-off |

No contradiction with owner decisions of 2026-10-07: OWNER-API-001 Option A limits the contract to list-A operations (attendance commit and each manual settlement `ZERO_OR_ONE`, invoice issue a bounded graph, invitation/grant/session/tenant operations `ZERO_OR_ONE`, reads `NONE`), which this feature adopts. Neighbouring existing cases: `idempotency.interceptor.spec.ts` (reservation, 409 on concurrent holder, indeterminate refusal, tenant isolation, storage failure fail-closed), `sync-clinic-replay.spec.ts`, `sync-security-round-race.spec.ts`.

---

## Acceptance Criteria (Gherkin)

### US-56.1 — One intent, one durable result

#### Scenario: Racing identical and different semantic requests under one key (BP-BLUEPRINT-0391-AC-001; requirement BP-BLUEPRINT-0391-001)
*   **Given** an effectful operation in the enabled set with a declared idempotency contract
*   **And** a caller holding a valid key
*   **When** I send two or more identical requests concurrently under the same key
*   **And** I send a request under the same key with a different effect-defining payload
*   **Then** exactly one request wins the atomic reservation and every identical request observes the one durable in-progress or final result
*   **And** the differing payload fails with a typed conflict and no second effect, audit fact or provider call
*   **And** another tenant using the same key string sees no response from the first

#### Scenario: Process killed before and after commit (BP-BLUEPRINT-0391-FRESH002-AC-001; requirement BP-BLUEPRINT-0391-001)
*   **Given** a valid internal command with a bound intent, key and digest
*   **When** I kill the process after the command commits and before the response is sent
*   **And** I retry the same intent, key and digest on another instance
*   **And** separately I kill the process before commit
*   **Then** the retry returns the sole existing result or effect
*   **And** recovery after a kill before commit leaves no partial business, audit or idempotency state
*   **And** the completion record was persisted before any response was released

### US-56.2 — External effects are reserved first and stay reconcilable

#### Scenario: Revocation between authorization and the external-effect boundary (BP-BLUEPRINT-0391-FRESH002-AC-002; requirement BP-BLUEPRINT-0391-001)
*   **Given** an external-effect operation (for V1, transactional email delivery) whose provider headroom and durable audit fact are reserved before initiation
*   **When** I revoke the actor or disable the exact profile after initial authorization but before the external-effect boundary
*   **And** separately I lose the response after possible provider success and then revoke
*   **Then** authority is rechecked at the boundary and the new effect is denied
*   **And** the reserved intent and effect are retained
*   **And** only a narrowly authorized, authenticated reconciliation of the original intent is admitted
*   **And** no replacement initiation is ever started

### US-56.3 — Identity is retained beyond the replay window

#### Scenario: Retention strictly beyond the configured replay window (BP-BLUEPRINT-0391-FRESH002-AC-003; requirement BP-BLUEPRINT-0391-001)
*   **Given** an explicitly configured maximum offline and provider replay window
*   **When** cleanup runs at or before the window boundary
*   **And** cleanup runs after the permitted boundary
*   **And** an old request is replayed after cleanup
*   **Then** cleanup at or before the boundary is refused
*   **And** after permitted cleanup the old request cannot silently create a new effect
*   **And** retention and restore are measured against the admitted configuration and no duration is invented

### US-56.4 — Replay follows the operation, not the HTTP method

#### Scenario: Replay of create, replace, append and provider effects over one transport method (BP-BLUEPRINT-0392-AC-001; requirement BP-BLUEPRINT-0392-001)
*   **Given** operations declaring the CREATE, AGGREGATE_REPLACE, APPEND and PROVIDER_EFFECT semantics, all reachable by the same HTTP method
*   **When** I replay each over the same transport method after a lost response
*   **Then** each follows its own declared semantic policy
*   **And** no method-wide retry of POST occurs
*   **And** a provider effect is reconciled before any retry

### US-56.5 — Clients retry only as the generated policy says

#### Scenario: 401 after a committed effect and timeout before acknowledgement (BP-BLUEPRINT-0393-AC-001; requirement BP-BLUEPRINT-0393-001)
*   **Given** an effectful operation with a published generated replay policy
*   **And** a client holding principal and session generation G
*   **When** the server answers 401 after the effect committed
*   **And** a request times out before acknowledgement
*   **Then** the client queries the original intent or replays only as the exact generated policy allows
*   **And** a replay happens only with unchanged principal, scope, body digest, operation, intent, idempotency binding and session generation G
*   **And** an indeterminate effect returns a reconciliation identity, never a generic gateway failure

---

## Test Coverage Map

One row per ac_map entry of every graph task. Anchors are the graph grammar; the same list is in `features/anchors/BPB-API-REPLAY.json`. D1 is a specification task and uses only `SPEC-CASE requirement-trace`. D2 and D5 use the new files `backend/src/common/graph-api-replay-policy-helper.spec.ts` and `backend/src/common/graph-api-replay-acceptance.spec.ts`; D3 and D4 use files declared in their write paths. The D4 write paths of this feature contain no portal or Flutter file, so the UI behavior in Screen Requirements has no declared implementation or test boundary here and is recorded as PATH-GAP (see Blueprint Reconciliation).

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| Racing identical and different semantic requests under one key | D1 | `BP-BLUEPRINT-0391-001` | `BP-BLUEPRINT-0391-AC-001` | `SPEC-CASE requirement-trace` |
| Process killed before and after commit | D1 | `BP-BLUEPRINT-0391-001` | `BP-BLUEPRINT-0391-FRESH002-AC-001` | `SPEC-CASE requirement-trace` |
| Revocation between authorization and the external-effect boundary | D1 | `BP-BLUEPRINT-0391-001` | `BP-BLUEPRINT-0391-FRESH002-AC-002` | `SPEC-CASE requirement-trace` |
| Retention strictly beyond the configured replay window | D1 | `BP-BLUEPRINT-0391-001` | `BP-BLUEPRINT-0391-FRESH002-AC-003` | `SPEC-CASE requirement-trace` |
| Replay of create, replace, append and provider effects over one transport method | D1 | `BP-BLUEPRINT-0392-001` | `BP-BLUEPRINT-0392-AC-001` | `SPEC-CASE requirement-trace` |
| 401 after a committed effect and timeout before acknowledgement | D1 | `BP-BLUEPRINT-0393-001` | `BP-BLUEPRINT-0393-AC-001` | `SPEC-CASE requirement-trace` |
| Racing identical and different semantic requests under one key | D2 | `BP-BLUEPRINT-0391-001` | `BP-BLUEPRINT-0391-AC-001` | `JEST-CASE backend/src/common/graph-api-replay-policy-helper.spec.ts::BPB-API-REPLAY policy input BP-BLUEPRINT-0391-AC-001 declares an idempotency record shape with catalogue id, intent id, digest version and retention floor` |
| Process killed before and after commit | D2 | `BP-BLUEPRINT-0391-001` | `BP-BLUEPRINT-0391-FRESH002-AC-001` | `JEST-CASE backend/src/common/graph-api-replay-policy-helper.spec.ts::BPB-API-REPLAY policy input BP-BLUEPRINT-0391-FRESH002-AC-001 distinguishes kill-before-commit from kill-after-commit recovery states` |
| Revocation between authorization and the external-effect boundary | D2 | `BP-BLUEPRINT-0391-001` | `BP-BLUEPRINT-0391-FRESH002-AC-002` | `JEST-CASE backend/src/common/graph-api-replay-policy-helper.spec.ts::BPB-API-REPLAY policy input BP-BLUEPRINT-0391-FRESH002-AC-002 requires reserved headroom and audit before an external effect and an effect-time recheck` |
| Retention strictly beyond the configured replay window | D2 | `BP-BLUEPRINT-0391-001` | `BP-BLUEPRINT-0391-FRESH002-AC-003` | `JEST-CASE backend/src/common/graph-api-replay-policy-helper.spec.ts::BPB-API-REPLAY policy input BP-BLUEPRINT-0391-FRESH002-AC-003 rejects a retention policy not strictly longer than the configured replay window and invents no duration` |
| Replay of create, replace, append and provider effects over one transport method | D2 | `BP-BLUEPRINT-0392-001` | `BP-BLUEPRINT-0392-AC-001` | `JEST-CASE backend/src/common/graph-api-replay-policy-helper.spec.ts::BPB-API-REPLAY policy input BP-BLUEPRINT-0392-AC-001 classifies each operation as create, replace, append, state transition, file transfer or provider effect` |
| 401 after a committed effect and timeout before acknowledgement | D2 | `BP-BLUEPRINT-0393-001` | `BP-BLUEPRINT-0393-AC-001` | `JEST-CASE backend/src/common/graph-api-replay-policy-helper.spec.ts::BPB-API-REPLAY policy input BP-BLUEPRINT-0393-AC-001 publishes a per-operation client replay policy NEVER, AFTER_REFRESH, AFTER_DELAY or RECONCILE_BEFORE_RETRY` |
| Racing identical and different semantic requests under one key | D3 | `BP-BLUEPRINT-0391-001` | `BP-BLUEPRINT-0391-AC-001` | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::IdempotencyInterceptor mutation with idempotency key replays only the exact actor/scope/body/query/params tuple` |
| Process killed before and after commit | D3 | `BP-BLUEPRINT-0391-001` | `BP-BLUEPRINT-0391-FRESH002-AC-001` | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::IdempotencyInterceptor mutation with idempotency key returns the cached response and skips the handler when already completed` |
| Revocation between authorization and the external-effect boundary | D3 | `BP-BLUEPRINT-0391-001` | `BP-BLUEPRINT-0391-FRESH002-AC-002` | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::BPB-API-REPLAY primitive BP-BLUEPRINT-0391-FRESH002-AC-002 denies a new effect when the actor is revoked before the external-effect boundary and keeps the reserved intent reconcilable` |
| Retention strictly beyond the configured replay window | D3 | `BP-BLUEPRINT-0391-001` | `BP-BLUEPRINT-0391-FRESH002-AC-003` | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::BPB-API-REPLAY primitive BP-BLUEPRINT-0391-FRESH002-AC-003 refuses cleanup at or before the configured replay window and keeps the semantic identity after permitted cleanup` |
| Replay of create, replace, append and provider effects over one transport method | D3 | `BP-BLUEPRINT-0392-001` | `BP-BLUEPRINT-0392-AC-001` | `JEST-CASE backend/src/sync/sync-upsert.service.spec.ts::BPB-API-REPLAY primitive BP-BLUEPRINT-0392-AC-001 create, replace, append and provider effects each follow their declared replay policy over the same method` |
| 401 after a committed effect and timeout before acknowledgement | D3 | `BP-BLUEPRINT-0393-001` | `BP-BLUEPRINT-0393-AC-001` | `JEST-CASE backend/src/sync/sync-generated-contract.integration.spec.ts::BPB-API-REPLAY primitive BP-BLUEPRINT-0393-AC-001 publishes the generated per-operation replay policy and answers timeout-after-effect with a reconciliation identity` |
| Racing identical and different semantic requests under one key | D4 | `BP-BLUEPRINT-0391-001` | `BP-BLUEPRINT-0391-AC-001` | `JEST-CASE backend/src/sync/sync.controller.spec.ts::BPB-API-REPLAY journey BP-BLUEPRINT-0391-AC-001 two instances racing the same intent through the sync endpoint observe one durable result` |
| Process killed before and after commit | D4 | `BP-BLUEPRINT-0391-001` | `BP-BLUEPRINT-0391-FRESH002-AC-001` | `JEST-CASE backend/src/sync/sync-upsert.service.spec.ts::BPB-API-REPLAY journey BP-BLUEPRINT-0391-FRESH002-AC-001 retry on a second instance after commit returns the sole existing result` |
| Revocation between authorization and the external-effect boundary | D4 | `BP-BLUEPRINT-0391-001` | `BP-BLUEPRINT-0391-FRESH002-AC-002` | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::BPB-API-REPLAY journey BP-BLUEPRINT-0391-FRESH002-AC-002 a profile disabled after authorization denies the new effect but admits narrow reconciliation` |
| Retention strictly beyond the configured replay window | D4 | `BP-BLUEPRINT-0391-001` | `BP-BLUEPRINT-0391-FRESH002-AC-003` | `JEST-CASE backend/src/sync/sync.controller.spec.ts::BPB-API-REPLAY journey BP-BLUEPRINT-0391-FRESH002-AC-003 an old request replayed after permitted cleanup cannot silently create a new effect` |
| Replay of create, replace, append and provider effects over one transport method | D4 | `BP-BLUEPRINT-0392-001` | `BP-BLUEPRINT-0392-AC-001` | `JEST-CASE backend/src/sync/sync-clinic-replay.spec.ts::clinic create replay safety keeps a newer medical correction when the response-lost CREATE replays` |
| 401 after a committed effect and timeout before acknowledgement | D4 | `BP-BLUEPRINT-0393-001` | `BP-BLUEPRINT-0393-AC-001` | `JEST-CASE backend/src/common/filters/http-exception.filter.spec.ts::BPB-API-REPLAY journey BP-BLUEPRINT-0393-AC-001 a timeout after a possible effect maps to an indeterminate reconciliation identity and never to a generic gateway failure or a resend instruction` |
| Racing identical and different semantic requests under one key | D5 | `BP-BLUEPRINT-0391-001` | `BP-BLUEPRINT-0391-AC-001` | `JEST-CASE backend/src/common/graph-api-replay-acceptance.spec.ts::BPB-API-REPLAY acceptance BP-BLUEPRINT-0391-AC-001 1000 seeded same-key races yield one effect and typed conflicts for differing payloads` |
| Process killed before and after commit | D5 | `BP-BLUEPRINT-0391-001` | `BP-BLUEPRINT-0391-FRESH002-AC-001` | `JEST-CASE backend/src/common/graph-api-replay-acceptance.spec.ts::BPB-API-REPLAY acceptance BP-BLUEPRINT-0391-FRESH002-AC-001 kill before commit leaves no partial state and kill after commit returns the original result` |
| Revocation between authorization and the external-effect boundary | D5 | `BP-BLUEPRINT-0391-001` | `BP-BLUEPRINT-0391-FRESH002-AC-002` | `JEST-CASE backend/src/common/graph-api-replay-acceptance.spec.ts::BPB-API-REPLAY acceptance BP-BLUEPRINT-0391-FRESH002-AC-002 lost response then revocation admits only authenticated reconciliation and never a replacement initiation` |
| Retention strictly beyond the configured replay window | D5 | `BP-BLUEPRINT-0391-001` | `BP-BLUEPRINT-0391-FRESH002-AC-003` | `JEST-CASE backend/src/common/graph-api-replay-acceptance.spec.ts::BPB-API-REPLAY acceptance BP-BLUEPRINT-0391-FRESH002-AC-003 retention and restore are measured against the admitted replay window configuration` |
| Replay of create, replace, append and provider effects over one transport method | D5 | `BP-BLUEPRINT-0392-001` | `BP-BLUEPRINT-0392-AC-001` | `JEST-CASE backend/src/common/graph-api-replay-acceptance.spec.ts::BPB-API-REPLAY acceptance BP-BLUEPRINT-0392-AC-001 no method-wide POST retry exists and each class follows its own policy` |
| 401 after a committed effect and timeout before acknowledgement | D5 | `BP-BLUEPRINT-0393-001` | `BP-BLUEPRINT-0393-AC-001` | `JEST-CASE backend/src/common/graph-api-replay-acceptance.spec.ts::BPB-API-REPLAY acceptance BP-BLUEPRINT-0393-AC-001 401 after commit and timeout before acknowledgement are resolved only per the generated policy` |

**Existing cases reused (verified present in the live repository when this spec was written):**

- D3: `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::IdempotencyInterceptor mutation with idempotency key replays only the exact actor/scope/body/query/params tuple`
- D3: `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::IdempotencyInterceptor mutation with idempotency key returns the cached response and skips the handler when already completed`
- D4: `JEST-CASE backend/src/sync/sync-clinic-replay.spec.ts::clinic create replay safety keeps a newer medical correction when the response-lost CREATE replays`

The D4 anchor for `BP-BLUEPRINT-0392-AC-001` reuses the existing CREATE-class replay journey; it proves one of the four replay classes at the sync journey layer, and the all-class proof is carried by the D3 and D5 cases.

All other anchors are new cases to be written; the existing neighbours that cover part of the behavior are cited in the Blueprint Reconciliation section.

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement feature 56 from @features/feature-56-api-replay.md on branch `feature/56-api-replay`.

Work layer by layer in graph order: D2 policy-input boundary (nonactivating), D3 server primitives, D4 joined journey, D5 acceptance. Do not start a phase before its predecessor evidence exists.
Map every Gherkin scenario to its anchors in the Test Coverage Map and in features/anchors/BPB-API-REPLAY.json; every anchor must exist and pass in its canonical check. Reuse the existing cases listed there.
Respect CLAUDE.md: tenant plus school/resource predicates inside the query, DTO validation, OpenAPI regeneration, MUI on web, Flutter native, no direct Supabase calls from clients, no new feature activation without a signed release profile.

Do not implement behavior not in this spec. Anything marked OPEN stays denied or disabled until its decision id is answered.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-API-REPLAY.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- None: every file this feature edits is already a declared write path, and its new tests are listed under `new_paths`.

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
- [ ] the replay window is a named configuration value (not the 24h constant), and the generic client 401/timeout replay stays recorded as a release blocker
- [ ] kill-before-commit, kill-after-commit-before-response and kill-after-provider-initiation tests pass on two instances against real PostgreSQL; cross-tenant and cross-principal replay of the same key returns a conflict, never the first response
- [ ] `bash scripts/ci-local-gates.sh` green and the canonical backend receipt `check` current for the exact tree; every `BP-GLOBAL-AC` A cell has evidence

---

## Out of Scope

- Replacing the generic Axios and Flutter 401/timeout replay in `packages/shared`, `packages/dart-sdk` and `apps/flutter` — owned by the client transport and session-custody features (BPA session and credential features); this feature publishes the server policy they must consume. Effectful client operations stay inactive until that replacement lands.
- Offline queue, sync conflict UX and Drift storage — native offline features; V1 is online-only.
- The operation catalogue, release manifest and error registry themselves (ADR-007, LB-09, LB-11).
- Provider callback signature, routing and acknowledgement — [Feature 55](feature-55-api-provider-observability.md).
- File transfer lifecycle — [Feature 54](feature-54-api-file-issuance.md); export generation lifecycle — [Feature 52](feature-52-api-cohort-export.md).
- Payment, SMS, WhatsApp and push providers — disabled in V1 (OWNER-PROVIDER-001).
- Portal and Flutter UI test files (PATH-GAP).
- Any activation or release claim.
- Typed offline envelope and operation catalogue — [Feature 39](feature-39-typed-offline.md); offline boundaries per surface — [Feature 27](feature-27-offline-boundaries.md); offline recovery — [Feature 28](feature-28-offline-recovery.md); durable process semantics — [Feature 15](feature-15-durable-process.md).

---

## Release Status

| Row / control | Status |
|---------------|--------|
| `BP-BLUEPRINT-0391-001`, `-0392-001`, `-0393-001` (control prerequisites) | Referenced by every effectful list-A row (attendance commit, manual settlement, invoice issue, invitation, grant, session, tenant operations); not themselves enabled rows. All twelve profile cells `PENDING`; wait on LB-06 subset review and owner approval of FIRST_SCHOOL_PORTAL_V1. |
| Replay-window value | Waiting on owner/profile decision (OPEN); required before any effectful operation is admitted. |
| Operation catalogue and error registry | Waiting on LB-09/LB-11 and ADR-007 acceptance. |
| Native offline replay and client transport replacement | Post-launch / blocked on the client features; not part of the portal-only first-school release. |

**Activation blockers from the register (generated).** 3 of the 3 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only when all three parts below hold on the exact artifact; this document alone produces none of them.

### 1. Specification integrity

Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:

- Requirement text is `BP-BLUEPRINT-0391-001`, `-0392-001`, `-0393-001` with the four phase-local acceptance criteria `BP-BLUEPRINT-0391-AC-001` and `BP-BLUEPRINT-0391-FRESH002-AC-001..003`; BLUEPRINT.md 14.5 spans `BP-SPAN-0617` to `BP-SPAN-0619` are quoted in FRs.
- It agrees with OWNER-API-001 (effect cardinalities), OWNER-PROVIDER-001 (email is the only external effect), FIRST_SCHOOL_PORTAL_V1 section 6 (online-only; a lost response retries with the same `intent_id`) and INV-CONC-002 (expired lease is not proof of no effect).
- The starting point was checked against code: `idempotency.interceptor.ts` (tenant-namespaced key, atomic reservation, completion before response, `INDETERMINATE`, 24h horizon) and its 30 existing cases.

Evidence that would prove it wrong (falsifiers):

- Any seeded race that produces two effect rows for one intent falsifies FR-002 to FR-004.
- A retry after a kill-after-commit on another instance that returns a different result or repeats the effect falsifies the recovery claim.
- Cleanup deleting identity inside the configured window, then an old retry creating a new effect, falsifies FR-008.
- Evidence that the portal or Flutter client resends blindly after 401 or timeout falsifies FR-011 for the client side (recorded as an OPEN blocker).
- A decision that the replay window is zero for V1 would reduce, not remove, FR-008; if the profile names a provider with a longer window the retention floor must rise.

### 2. Implementation conformance

Chain per requirement (requirement, acceptance criterion, decision, implementation boundary, independent evidence, production signal, recovery control). Signal, recovery and verification wording is taken from the graph plan for `PRODUCT-D1-BPB-API-REPLAY`:

- **Production signal (plan):** idempotency_conflict, duplicate_suppressed and indeterminate_age by operation class
- **Recovery control (plan):** Observe the original intent; reconcile authenticated provider status; prohibit new effect initiation until the existing effect is resolved or explicitly contained.
- **Verification recipe (plan):** Run same-key same/different payload concurrently and kill before commit, after commit and after provider initiation; assert one intent/effect and no generic auth/timeout resend.

| Requirement | Acceptance criteria | Decision | Implementation boundary | Independent evidence |
|-------------|---------------------|----------|-------------------------|----------------------|
| `BP-BLUEPRINT-0391-001` | `BP-BLUEPRINT-0391-AC-001`, `BP-BLUEPRINT-0391-FRESH002-AC-001`, `BP-BLUEPRINT-0391-FRESH002-AC-002`, `BP-BLUEPRINT-0391-FRESH002-AC-003` | `DECISION::BP-BLUEPRINT-0391-001` | `backend/src/common/**` (interceptor, fingerprint, guards, filters) and `backend/src/sync/**` | `backend/src/common/graph-api-replay-acceptance.spec.ts`; D2 `backend/src/common/graph-api-replay-policy-helper.spec.ts`; D3/D4 cases above |
| `BP-BLUEPRINT-0392-001` | `BP-BLUEPRINT-0392-AC-001` | `DECISION::BP-BLUEPRINT-0392-001` | `backend/src/common/**` (interceptor, fingerprint, guards, filters) and `backend/src/sync/**` | `backend/src/common/graph-api-replay-acceptance.spec.ts`; D2 `backend/src/common/graph-api-replay-policy-helper.spec.ts`; D3/D4 cases above |
| `BP-BLUEPRINT-0393-001` | `BP-BLUEPRINT-0393-AC-001` | `DECISION::BP-BLUEPRINT-0393-001` | `backend/src/common/**` (interceptor, fingerprint, guards, filters) and `backend/src/sync/**` | `backend/src/common/graph-api-replay-acceptance.spec.ts`; D2 `backend/src/common/graph-api-replay-policy-helper.spec.ts`; D3/D4 cases above |

**Detect, contain, reverse.**

- **Detect.** `idempotency_conflict`, `duplicate_suppressed` and `indeterminate_age` by operation class (the plan's production signals); alerts on indeterminate age; duplicate-effect count must be zero.
- **Contain.** Release admission denies the operation; an indeterminate claim stays refused; a tenant can be restricted without deleting records; reconciliation capability observes and contains but never initiates.
- **Reverse.** Revert the interceptor change (added columns are inert); in-flight `PENDING`/`INDETERMINATE` rows are preserved and never auto-released; the retention floor is raised before the window is.

### 3. Completion path

| State | What makes it true for this feature |
|-------|-------------------------------------|
| IMPLEMENTED | Every D2 to D5 anchor in `features/anchors/BPB-API-REPLAY.json` is written and the code has landed through short-lived `feature/56-*` branches into `dev` by pull request; D2 first, then D3, D4 and D5, each from current `dev`. |
| VERIFIED | Every anchor passes in its canonical check on the exact tree: backend battery run then check (Docker daemon verified first), coverage gate 99/99/99/81, `tsc --noEmit`, lint, OpenAPI freshness, the semgrep ratchet, and the retained revert-fail-restore-pass mutation log for each guard named in the Success Criteria. |
| CODE-CONVERGED | The frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H are valid (MASTERPIECE_WORKFLOW); the sweep counter proves this state only. |
| RELEASE-READY | Migration (expand step) applied and reversible, replay-window configuration named and reviewed, operation catalogue and registry present (LB-09/LB-11, ADR-007 accepted), staging fault-injection run (kill before commit, after commit, after provider initiation) green on the exact artifact, runbooks present, restore of the idempotency table rehearsed (LB-32). |
| PRODUCTION-COMPLETE | Reached with the first effectful list-A operation that is actually enabled (today all are proposed ENABLED in a draft, unapproved profile): the artifact is deployed, duplicate-effect count stays zero and indeterminate age stays within class thresholds through the observation window, and follow-ups (client transport replacement, native replay) have named owners. |

**Owned follow-ups and FIXED-NOT-LIVE.** Nothing here may be called FIXED-NOT-LIVE without a named owner action:

- Replay-window value and retention floor: owner Milton Adina with LB-33; required before any effectful operation is admitted.
- Client transport replacement (Axios and Flutter 401/timeout replay): client-transport features; effectful client operations stay inactive until done (FIXED-NOT-LIVE for the client half).
- Operation catalogue and ADR-007 acceptance: release-authority lane, owner receipts TRUST-R1/TRUST-R2.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

## PROVISIONAL holders of the reconciliation routes (the owner confirms before main)

- The intent status read and the effect reconciliation are school duties: the named school capabilities `api.replay.status.read` and `api.replay.effect.reconcile`, held by a stored grant and scoped to the schools where it is held. No role admits.
- The platform-operator reconciliation path of the actor-and-scope table is not built.

### PROVISIONAL acceptance scenarios (no clause id is issued; the owner confirms before main)

- **Indeterminate list.** `GET /api-replay/effects/indeterminate` has its own catalogue row, states its paging mode (`LIVE_KEYSET`), answers at most 100 items and reaches only the school the holder acts in. With no single acting school the read and the reconciliation are refused.

## PROVISIONAL 2027-01-01: reconcile carries an intent and reads the grant again

Pending the owner. It names no new invariant clause. `POST /api-replay/effects/:effectId/reconcile` takes a body `intent_id`. In the writing transaction it locks that intent, reads the session's second factor and the caller's named school grants again, and stores the intent with person, school and effect in the audit log. The same intent from another person, for another school or for another effect answers 409. A grant or proof that ended while the request waited writes nothing and leaves the intent free. No replay screen is added.
